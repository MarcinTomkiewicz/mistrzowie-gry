import fs from 'node:fs';
import {
  rel,
  file,
  hash,
  snapshot,
  getTicket,
  saveTicket,
  assertScope,
} from './repo.mjs';

import {
  checkout,
  planVerification,
  assertIdentity,
} from './delivery-policy.mjs';
import { POLICY_REVISION, structurePolicy } from './structure-policy.mjs';

const unique = (arr) => [...new Set(arr)].sort();
// Large exact-path lists are data, not command-line arguments. Only the four
// existing list options are accepted through stdin; ticket and kind stay on CLI.
function withPreflightManifest(args) {
  if (!args['manifest-stdin']) return args;
  const keys = ['file', 'read', 'ui-analogue', 'expected-dirty'];
  if (keys.some((key) => Object.hasOwn(args, key)))
    throw Error('Do not mix manifest lists with CLI path options');
  const input = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    throw Error('Expected a JSON object on stdin');
  const merged = { ...args };
  for (const key of Object.keys(input)) {
    if (!keys.includes(key)) throw Error('Unexpected manifest key: ' + key);
    if (!Array.isArray(input[key]))
      throw Error('Manifest ' + key + ' must be a path array');
    for (const p of input[key]) {
      if (
        typeof p !== 'string' ||
        !p ||
        p.trim() !== p ||
        /[\x00-\x1f*?<>|:]/.test(p) ||
        p.split(/[\\/]/).some((part) => !part || part === '.' || part === '..')
      ) {
        throw Error(
          'Manifest requires exact repository-relative file paths: ' +
            JSON.stringify(p),
        );
      }
    }
    merged[key] = input[key];
  }
  return merged;
}
export function preflight(root, args, ticket) {
  args = withPreflightManifest(args);
  const current = snapshot(root);
  const old = getTicket(root, ticket);
  if (old?.scope) assertIdentity(root, old);
  if (old?.head && old.head !== checkout(root))
    throw Error('Checkout changed since hook baseline');
  const baseline = old?.baseline || current;
  const kind = args.kind?.[0];
  if (!['angular', 'other'].includes(kind))
    throw Error('--kind angular|other required');
  if (old?.kind && old.kind !== kind)
    throw Error('Cannot change task kind mid-turn');
  const scope = unique((args.file || []).map((p) => rel(root, p)));
  if (!scope.length) throw Error('Register each exact --file');
  for (const p of scope)
    if (fs.existsSync(file(root, p)) && !fs.statSync(file(root, p)).isFile())
      throw Error('Not an exact file: ' + p);
  if (old?.scope?.some((p) => !scope.includes(p)))
    throw Error('Repeat the full original scope plus necessary new paths');
  const accepted = unique([
    ...(old?.accepted || []),
    ...(args['expected-dirty'] || []).map((p) => rel(root, p)),
  ]);
  const unexpected = Object.keys(baseline).filter((p) => !accepted.includes(p));
  if (unexpected.length)
    throw Error(
      'Pre-existing dirty paths require user acceptance: ' +
        unexpected.join(', '),
    );
  const evidence = Object.create(null);
  for (const p of unique([
    ...(args.read || []),
    ...(args['ui-analogue'] || []),
  ]).map((p) => rel(root, p))) {
    const f = file(root, p);
    if (!fs.existsSync(f) || !fs.statSync(f).isFile())
      throw Error('Evidence file missing: ' + p);
    evidence[p] = hash(fs.readFileSync(f));
  }
  if (!Object.keys(evidence).length)
    throw Error('Register actual read evidence with --read');
  const mandatory = [
    'AGENTS.md',
    ...[
      'executor',
      'gateguard',
      'search-first',
      'verification',
      ...(kind === 'angular' ? ['angular'] : []),
      ...(scope.some((p) => p.startsWith('public/assets/i18n/pl/'))
        ? ['i18n']
        : []),
      ...(scope.some((p) =>
        /^(?:src\/scss\/|src\/app\/.*\.(?:html|scss|css)$)/.test(p),
      )
        ? ['ui']
        : []),
    ].map((name) => '.agents/skills/mg-codex-' + name + '/SKILL.md'),
  ];
  const missing = unique([
    ...mandatory,
    ...scope.filter((p) => fs.existsSync(file(root, p))),
  ]).filter((p) => !Object.hasOwn(evidence, p));
  if (missing.length)
    throw Error('Register actual read evidence for: ' + missing.join(', '));
  const verification = planVerification(root, args, old?.verification);
  const next = {
    policyRevision: POLICY_REVISION,
    head: checkout(root),
    verification,
    baseline,
    scope,
    kind,
    accepted,
    evidence,
    format: null,
    receipt: null,
    started: old?.started || new Date().toISOString(),
  };
  assertScope(root, next);
  saveTicket(root, ticket, next);
  return {
    status: 'PREFLIGHT REGISTERED',
    ticket,
    kind,
    verification,
    scope,
    evidence: Object.keys(evidence),
    accepted,
    initialStructure: structurePolicy(root, scope),
    warning:
      'Path/evidence receipt is not semantic authorization or proof of reading.',
  };
}
