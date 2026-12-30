import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessTranslations,
  compareTranslations,
  normalizeCopy,
  stringEntries,
} from './i18n-policy.mjs';

const common = 'public/assets/i18n/pl/common.json';
const feature = 'public/assets/i18n/pl/feature.json';
const resources = (a, b) =>
  stringEntries([
    [common, JSON.stringify(a)],
    [feature, JSON.stringify(b)],
  ]);
const review = {
  'i18n-review': ['Reviewed common/actions and feature consumers.'],
};

test('normalizes PH, case, NFC and whitespace without changing raw values', () => {
  assert.equal(normalizeCopy('[PH]  ŁO\u0301DŹ '), 'łódź');
  assert.equal(normalizeCopy('Od {{date}}'), 'od {{date}}');
  assert.notEqual(
    normalizeCopy('Liczba {{count}}'),
    normalizeCopy('Liczba {{total}}'),
  );
});

test('flags new cross-namespace, within-namespace and concurrently introduced pairs', () => {
  const before = resources({ actions: { save: 'Zapisz' } }, {});
  const after = resources(
    { actions: { save: 'Zapisz' } },
    { save: '[PH] ZAPISZ', another: 'Zapisz' },
  );
  const result = compareTranslations(before, after, [feature]);
  assert.equal(result.candidates.length, 3);
  assert.equal(assessTranslations(result, review).status, 'FAIL');
});

test('blocks historical duplicates when a resource is touched; ignores wholly unrelated pairs', () => {
  const before = resources(
    { save: 'Zapisz', close: 'Zamknij', closeAnother: 'Zamknij' },
    { oldSave: 'Zapisz' },
  );
  const after = resources(
    { save: 'Zapisz', close: 'Zamknij', closeAnother: 'Zamknij' },
    { oldSave: 'Zapisz', unique: 'Numer realizacji' },
  );
  const result = compareTranslations(before, after, [feature]);
  assert.equal(result.candidates.length, 1);
  assert.equal(assessTranslations(result, review).status, 'FAIL');
  assert.equal(assessTranslations(result, {}).status, 'FAIL');
});
test('clean touched dictionaries need concrete ownership review even with no matches', () => {
  const before = resources({ save: 'Zapisz' }, {});
  const after = resources({ save: 'Zapisz' }, { unique: 'Numer realizacji' });
  const result = compareTranslations(before, after, [feature]);
  assert.equal(result.candidates.length, 0);
  assert.equal(assessTranslations(result, review).status, 'PASS');
  assert.equal(assessTranslations(result, {}).status, 'FAIL');
});

test('allows real relocation with old key removed; no normalized text rewrite', () => {
  const before = resources({}, { save: 'Zapisz' });
  const after = resources({ save: 'Zapisz' }, {});
  const result = compareTranslations(before, after, [common, feature]);
  assert.equal(result.candidates.length, 0);
  assert.equal(result.removed.length, 1);
  assert.equal(assessTranslations(result, review).status, 'PASS');
});

test('flags changed value creating a duplicate and requires exact candidate evidence', () => {
  const before = resources({ name: 'Nazwa' }, { label: 'Opis' });
  const after = resources({ name: 'Nazwa' }, { label: 'Nazwa' });
  const result = compareTranslations(before, after, [feature]);
  assert.equal(result.candidates.length, 1);
  assert.equal(assessTranslations(result, review).status, 'FAIL');
  const candidate = result.candidates[0].candidate;
  assert.equal(
    assessTranslations(result, {
      ...review,
      'i18n-distinct': [candidate],
      'i18n-reason': ['Distinct label semantics with documented consumers.'],
    }).status,
    'PASS',
  );
  assert.throws(
    () =>
      assessTranslations(result, {
        ...review,
        'i18n-distinct': ['other'],
        'i18n-reason': ['reason'],
      }),
    /Unknown/,
  );
  assert.throws(
    () =>
      assessTranslations(result, { ...review, 'i18n-distinct': [candidate] }),
    /One/,
  );
});

test('case/PH-only changes to historical duplicate require resolution and semantic review', () => {
  const before = resources({ from: 'Od' }, { from: '[PH] od' });
  const after = resources({ from: 'Od' }, { from: 'od' });
  const result = compareTranslations(before, after, [feature]);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.addedOrChanged.length, 1);
  assert.equal(assessTranslations(result, {}).status, 'FAIL');
});

test('invalid resource is not silently discarded and pointer identities are unambiguous', () => {
  assert.throws(
    () => stringEntries([[feature, '{bad']]),
    /Invalid Polish translation JSON/,
  );
  const entries = resources({}, { 'a/b': 'x', a: { b: 'y' }, 'a.b': 'z' });
  assert.equal(entries.size, 3);
});

const approvedCr =
  'https://trello.com/c/Example1#comment-0123456789abcdef01234567';
const debt = (id) => ({
  ...review,
  'i18n-debt': [id],
  'i18n-debt-reason': [
    'Both exact endpoints unchanged; unrelated consumers; PO-approved CR.',
  ],
  'i18n-debt-cr': [approvedCr],
});

test('historical debt needs both unchanged full-HEAD endpoints and individual CR evidence', () => {
  const before = resources({ save: 'Zapisz' }, { oldSave: 'Zapisz' });
  const after = resources(
    { save: 'Zapisz' },
    { oldSave: 'Zapisz', unique: 'Numer' },
  );
  const result = compareTranslations(before, after, [feature]);
  const candidate = result.candidates[0];
  assert.equal(candidate.historical, true);
  assert.equal(assessTranslations(result, review).status, 'FAIL');
  assert.equal(
    assessTranslations(result, debt(candidate.candidate)).status,
    'PASS',
  );
  const evidence = assessTranslations(result, debt(candidate.candidate))
    .candidates[0];
  assert.equal(evidence.historicalDebtEvidence.crComment, approvedCr);
  assert.equal(evidence.distinctMeaningEvidence, null);
  assert.equal(
    assessTranslations(result, {
      ...debt(candidate.candidate),
      'i18n-review': [],
    }).status,
    'FAIL',
  );
  for (const bad of [
    { 'i18n-debt-cr': [] },
    { 'i18n-debt-cr': ['https://trello.com/c/Example1'] },
    { 'i18n-debt-reason': [' '] },
    { 'i18n-debt': ['stale'] },
    {
      'i18n-debt': [candidate.candidate, candidate.candidate],
      'i18n-debt-reason': ['a', 'b'],
      'i18n-debt-cr': [approvedCr, approvedCr],
    },
    {
      'i18n-distinct': [candidate.candidate],
      'i18n-reason': ['claimed distinct'],
    },
  ])
    assert.throws(
      () =>
        assessTranslations(result, { ...debt(candidate.candidate), ...bad }),
      /historical debt|One --i18n-debt-reason/,
    );
});

test('new, edited, case/PH-changed and relocated duplicate endpoints cannot be deferred', () => {
  const before = resources({ save: 'Zapisz' }, { oldSave: '[PH] Zapisz' });
  for (const [a, b] of [
    [{ save: 'Zapisz' }, { newSave: 'Zapisz' }],
    [{ save: 'Zapisz' }, { oldSave: 'Zapisz' }],
    [{ save: 'Zapisz' }, { oldSave: '[PH] ZAPISZ' }],
    [{ renamed: 'Zapisz' }, { oldSave: '[PH] Zapisz' }],
  ]) {
    const result = compareTranslations(before, resources(a, b), [
      common,
      feature,
    ]);
    assert.equal(result.candidates.length, 1);
    assert.equal(result.candidates[0].historical, false);
    assert.throws(
      () => assessTranslations(result, debt(result.candidates[0].candidate)),
      /historical debt/,
    );
  }
});
