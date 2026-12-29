import fs from 'node:fs';
import { file, git, hash, tracked } from './repo.mjs';

export const isPolishResource = (p) =>
  p.startsWith('public/assets/i18n/pl/') && p.endsWith('.json');

// Comparison only. Never write normalized text into a resource.
export function normalizeCopy(value) {
  return value
    .normalize('NFC')
    .replace(/\[PH\]/gi, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLocaleLowerCase('pl-PL');
}

export function stringEntries(resources) {
  const result = new Map();
  for (const [path, content] of resources) {
    const visit = (value, pointer) => {
      if (typeof value === 'string') {
        result.set(path + '#' + pointer, { path, pointer, value });
      } else if (value !== null && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
          visit(
            child,
            pointer + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1'),
          );
        }
      }
    };
    try {
      visit(JSON.parse(content.replace(/^\uFEFF/, '')), '');
    } catch (error) {
      throw Error(
        'Invalid Polish translation JSON: ' + path + ': ' + error.message,
      );
    }
  }
  return result;
}

export function compareTranslations(previous, current, paths) {
  const touched = new Set(paths);
  const reviewed = [...current.entries()].filter(([, entry]) =>
    touched.has(entry.path),
  );
  const addedOrChanged = reviewed.filter(
    ([id, entry]) => previous.get(id)?.value !== entry.value,
  );
  const removed = [...previous.entries()].filter(
    ([id, entry]) => touched.has(entry.path) && !current.has(id),
  );

  const groups = new Map();
  for (const [id, entry] of current) {
    const normalized = normalizeCopy(entry.value);
    if (!normalized) continue;
    if (!groups.has(normalized)) groups.set(normalized, []);
    groups.get(normalized).push([id, entry]);
  }
  const pairs = new Map();
  // Technical debt in a touched resource is reviewed together with new copy.
  // Pairs entirely outside the scoped resources do not block this task.
  for (const [id, entry] of reviewed) {
    const normalized = normalizeCopy(entry.value);
    if (!normalized) continue;
    for (const [otherId, other] of groups.get(normalized) || []) {
      if (id === otherId) continue;
      const entries = [
        [id, entry],
        [otherId, other],
      ]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, data]) => ({ key, value: data.value }));
      const candidate = hash(JSON.stringify(entries)).slice(0, 24);
      pairs.set(candidate, { candidate, entries });
    }
  }
  return {
    reviewedCount: reviewed.length,
    addedOrChanged: addedOrChanged.map(([key]) => key),
    removed: removed.map(([key]) => key),
    candidates: [...pairs.values()].sort((a, b) =>
      a.candidate.localeCompare(b.candidate),
    ),
  };
}

export function assessTranslations(delta, args) {
  const reasons = args['i18n-reason'] || [];
  const claims = args['i18n-distinct'] || [];
  const reviews = args['i18n-review'] || [];
  if (reasons.length !== claims.length)
    throw Error('One --i18n-reason for every --i18n-distinct');
  if (reviews.length > 1) throw Error('Only one --i18n-review is allowed');
  const review = reviews[0]?.trim() || null;
  const accepted = new Map();
  for (let i = 0; i < claims.length; i++) {
    if (
      !delta.candidates.some((c) => c.candidate === claims[i]) ||
      accepted.has(claims[i]) ||
      !reasons[i].trim()
    )
      throw Error(
        'Unknown, stale, repeated or unjustified i18n candidate: ' + claims[i],
      );
    accepted.set(claims[i], reasons[i]);
  }
  const candidates = delta.candidates.map((c) => ({
    ...c,
    distinctMeaningEvidence: accepted.get(c.candidate) || null,
  }));
  const missingReview = !review;
  const blocked =
    missingReview || candidates.some((c) => !c.distinctMeaningEvidence);
  return {
    ...delta,
    candidates,
    review,
    missingReview,
    status: blocked ? 'FAIL' : 'PASS',
    note: 'Equal-value candidates involving every touched Polish resource; semantic equivalents, ownership, approval and distinct-meaning evidence require independent review.',
  };
}

export function i18nPolicy(root, paths, args) {
  const affected = paths.filter(isPolishResource);
  if (!affected.length) {
    if (args['i18n-review'] || args['i18n-distinct'] || args['i18n-reason'])
      throw Error(
        'Unexpected i18n evidence without scoped Polish resource changes',
      );
    return { status: 'N/A' };
  }

  const headPaths = new Set(
    git(root, [
      'ls-tree',
      '-r',
      '--name-only',
      '-z',
      'HEAD',
      '--',
      'public/assets/i18n/pl',
    ])
      .split('\0')
      .filter(isPolishResource),
  );
  const previous = stringEntries(
    affected
      .filter((p) => headPaths.has(p))
      .map((p) => [p, git(root, ['show', 'HEAD:' + p])]),
  );
  const current = stringEntries(
    tracked(root)
      .filter(isPolishResource)
      .filter((p) => fs.existsSync(file(root, p)))
      .map((p) => [p, fs.readFileSync(file(root, p), 'utf8')]),
  );
  if (!current.size && affected.some((p) => fs.existsSync(file(root, p))))
    throw Error('No string entries discovered in Polish translation resources');
  const result = assessTranslations(
    compareTranslations(previous, current, affected),
    args,
  );
  return { ...result, files: affected, scannedStrings: current.size };
}
