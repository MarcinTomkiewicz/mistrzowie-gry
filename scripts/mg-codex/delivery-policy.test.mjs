import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  planVerification,
  verificationRequirements,
  requiresSsr,
  freshReceipt,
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
      { receipt: { status: 'PASS', policyRevision: '1.2.3' } },
      {},
    ),
    false,
  );
});
