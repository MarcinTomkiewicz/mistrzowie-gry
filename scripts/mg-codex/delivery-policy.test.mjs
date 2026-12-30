import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rel } from './repo.mjs';
import {
  planVerification,
  verificationRequirements,
  requiresSsr,
  freshReceipt,
  compactReceipt,
  hasCompactReceipt,
} from './delivery-policy.mjs';

const root = os.tmpdir();
const spec = 'src/app/example.spec.ts';
const other = 'src/app/other.spec.ts';
const required = { regression: ['required'], test: [spec] };
const none = {
  regression: ['none'],
  'regression-reason': ['CSS-only cursor change'],
};
test('preflight needs explicit regression decision and exact evidence', () => {
  assert.throws(() => planVerification(root, {}, null), /Register/);
  assert.throws(
    () => planVerification(root, { regression: ['required'] }, null),
    /exact/,
  );
  assert.throws(
    () => planVerification(root, { regression: ['none'] }, null),
    /specific reason/,
  );
  assert.throws(
    () => planVerification(root, { ...none, test: [spec] }, null),
    /no --test/,
  );
  assert.throws(
    () =>
      planVerification(root, { ...required, test: ['../bad.spec.ts'] }, null),
    /Unsafe path/,
  );
  assert.throws(
    () =>
      planVerification(root, { ...required, test: ['src/**/*.spec.ts'] }, null),
    /Invalid exact path/,
  );
  assert.equal(planVerification(root, none, null).regression, 'none');
});
test('existing requirements cannot be removed or downgraded during scope expansion', () => {
  const prior = planVerification(root, { ...required, ssr: [true] }, null);
  assert.throws(() => planVerification(root, none, prior), /Cannot remove/);
  assert.throws(
    () => planVerification(root, { ...required, test: [other] }, prior),
    /Cannot remove/,
  );
  const expanded = planVerification(
    root,
    { ...required, test: [spec, other] },
    prior,
  );
  assert.equal(expanded.ssr, true);
  assert.deepEqual(expanded.specs, [spec, other]);
});
test('final verify inherits registered regression and rejects unverified changed specs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-delivery-'));
  try {
    fs.mkdirSync(path.join(dir, 'src/app'), { recursive: true });
    fs.writeFileSync(path.join(dir, spec), '// fixture\n');
    fs.writeFileSync(path.join(dir, other), '// fixture\n');
    const state = {
      kind: 'angular',
      verification: planVerification(dir, required, null),
    };
    assert.deepEqual(verificationRequirements(dir, state, [spec], {}).specs, [
      spec,
    ]);
    assert.throws(
      () => verificationRequirements(dir, state, [other], {}),
      /Changed spec/,
    );
    const strengthened = verificationRequirements(dir, state, [other], {
      test: [other],
    });
    assert.deepEqual(strengthened.specs, [spec, other]);
    fs.unlinkSync(path.join(dir, spec));
    assert.throws(
      () => verificationRequirements(dir, state, [], {}),
      /Required existing spec missing/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('configuration and explicit SSR requirements cannot be silently omitted', () => {
  assert.equal(requiresSsr(root, ['angular.json'], {}, {}), true);
  assert.equal(requiresSsr(root, ['scripts/build-ssr.mjs'], {}, {}), true);
  assert.equal(requiresSsr(root, [], { ssr: true }, {}), true);
  assert.equal(requiresSsr(root, [], { ssr: false }, { ssr: [true] }), true);
  assert.equal(requiresSsr(root, ['src/app/example.ts'], {}, {}), false);
});
test('missing, old or blocked receipt is never fresh', () => {
  assert.equal(freshReceipt(root, null, {}), false);
  assert.equal(
    freshReceipt(root, { receipt: { status: 'BLOCKED' } }, {}),
    false,
  );
  assert.equal(
    freshReceipt(
      root,
      { receipt: { status: 'PASS', policyRevision: '1.3' } },
      {},
    ),
    false,
  );
});

test('review export is never accepted as a registered source path', () => {
  assert.throws(
    () => rel(root, '.gitchanges/receipt.json'),
    /reserved for Marcin/,
  );
  assert.throws(
    () => rel(root, '.GITCHANGES/nested/source.ts'),
    /reserved for Marcin/,
  );
  assert.equal(rel(root, 'src/app/example.ts'), 'src/app/example.ts');
});
test('compact evidence preserves statuses, identity and freshness but not full ledgers', () => {
  const receipt = {
    status: 'PASS',
    policyRevision: '1.3.1',
    ticket: 'ticket',
    fingerprint: 'fingerprint',
    identity: 'identity',
    verifiedAt: 'time',
    stable: true,
    changed: ['src/a.ts'],
    structure: { status: 'PASS', files: ['long ledger'] },
    i18n: { status: 'PASS', candidates: ['long ledger'] },
    build: { status: 'PASS', exitCode: 0 },
    ssr: { status: 'N/A' },
    verificationPlan: { specs: ['src/a.spec.ts'], regression: 'required' },
    regression: [{ status: 'PASS', spec: 'src/a.spec.ts', exitCode: 0 }],
  };
  const summary = compactReceipt(receipt, true);
  assert.equal(summary.changed, 1);
  assert.equal(summary.fresh, true);
  assert.equal(summary.checks.structure, 'PASS');
  assert.equal(summary.checks.i18n, 'PASS');
  assert.equal(summary.buildExit, 0);
  assert.equal(summary.regression.pass, 1);
  assert.equal(JSON.stringify(summary).includes('long ledger'), false);
  assert.equal(compactReceipt(receipt, false).fresh, false);
  assert.equal(compactReceipt(null, false).receiptAvailable, false);
  const wrap = (value) =>
    'Other verification:\n- MG quality gate:\n```json\n' +
    JSON.stringify(value) +
    '\n```\nRisks / blockers:';
  assert.equal(hasCompactReceipt(wrap(summary), receipt, true), true);
  assert.equal(
    hasCompactReceipt(wrap({ receipt, fresh: true }), receipt, true),
    false,
  );
  assert.equal(
    hasCompactReceipt(wrap({ ...summary, fresh: false }), receipt, true),
    false,
  );
  assert.equal(
    hasCompactReceipt(
      wrap({ ...summary, fingerprint: 'wrong' }),
      receipt,
      true,
    ),
    false,
  );
  assert.equal(hasCompactReceipt(wrap(summary), receipt, false), false);
  assert.equal(
    hasCompactReceipt(
      'Other verification:\nlocal receipt.json\nRisks / blockers:',
      receipt,
      true,
    ),
    false,
  );
  assert.equal(
    hasCompactReceipt(
      wrap(summary).replace('Risks / blockers:', wrap(summary)),
      receipt,
      true,
    ),
    false,
  );
  assert.equal(
    hasCompactReceipt(
      wrap(summary) +
        '\n```json\n' +
        JSON.stringify({ receipt, fresh: true }) +
        '\n```',
      receipt,
      true,
    ),
    false,
  );
});
