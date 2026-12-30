import fs from 'node:fs';
import { file, git, hash, rel, fingerprint, tracked } from './repo.mjs';
import { toolchain } from './doctor.mjs';
import { POLICY_REVISION } from './structure-policy.mjs';

export const checkout = (root) => git(root, ['rev-parse', 'HEAD']).trim();
const unique = (values) => [...new Set(values)].sort();
const exactSpec = (root, p) => {
  const relative = rel(root, p);
  if (!/^[a-zA-Z0-9_./-]+\.spec\.ts$/.test(relative))
    throw Error('Expected exact local .spec.ts path: ' + p);
  return relative;
};

export function planVerification(root, args, previous) {
  const mode = args.regression?.[0];
  const reason = args['regression-reason']?.[0]?.trim();
  if (args.regression?.length !== 1 || !['none', 'required'].includes(mode))
    throw Error('Register --regression required|none during preflight');
  const specs = unique((args.test || []).map((p) => exactSpec(root, p)));
  if (mode === 'required' && !specs.length)
    throw Error('Required regression needs exact --test path(s)');
  if (mode === 'none' && (!reason || specs.length))
    throw Error('No regression requires specific reason and no --test');
  if (
    previous?.regression === 'required' &&
    (mode !== 'required' || previous.specs.some((p) => !specs.includes(p)))
  )
    throw Error('Cannot remove registered required regression');
  return {
    regression: mode,
    reason: mode === 'none' ? reason : null,
    specs,
    ssr: !!previous?.ssr || !!args.ssr,
  };
}

export function assertIdentity(root, state) {
  if (
    !state ||
    state.policyRevision !== POLICY_REVISION ||
    state.head !== checkout(root) ||
    !state.verification
  )
    throw Error(
      'Stale or incomplete ticket; register a new 1.3 preflight on current checkout',
    );
}

// SSR follows the actual changed framework dependency or configuration,
// independently of agent-supplied flags. Root package/lock changes with
// unavailable comparison are conservatively SSR-required.
function frameworkVersions(json, lock) {
  if (lock) {
    if (!json.packages || typeof json.packages !== 'object')
      throw Error('Missing lock packages');
    return Object.fromEntries(
      Object.entries(json.packages)
        .filter(([p]) =>
          /(?:^|\/)node_modules\/(?:@angular\/[^/]+|primeng|@primeng\/[^/]+)$/.test(
            p,
          ),
        )
        .map(([p, info]) => [p, info.version || null])
        .sort(),
    );
  }
  return Object.fromEntries(
    Object.entries({
      ...json.dependencies,
      ...json.devDependencies,
    })
      .filter(([p]) => /^(?:@angular\/|primeng$|@primeng\/)/.test(p))
      .sort(),
  );
}
export function requiresSsr(root, paths, plan, args) {
  if (
    plan.ssr ||
    args.ssr ||
    paths.includes('angular.json') ||
    paths.includes('scripts/build-ssr.mjs')
  )
    return true;
  return ['package.json', 'package-lock.json'].some((p) => {
    if (!paths.includes(p)) return false;
    try {
      const lock = p === 'package-lock.json';
      const before = JSON.parse(git(root, ['show', 'HEAD:' + p]));
      const after = JSON.parse(fs.readFileSync(file(root, p), 'utf8'));
      return (
        JSON.stringify(frameworkVersions(before, lock)) !==
        JSON.stringify(frameworkVersions(after, lock))
      );
    } catch {
      return true;
    }
  });
}
export function verificationRequirements(root, state, paths, args) {
  const plan = state.verification;
  const specs = unique([
    ...plan.specs,
    ...(args.test || []).map((p) => exactSpec(root, p)),
  ]);
  if (
    (plan.regression === 'required' || args['require-regression']) &&
    !specs.length
  )
    throw Error('Required regression not registered');
  for (const p of paths.filter(
    (p) => p.endsWith('.spec.ts') && fs.existsSync(file(root, p)),
  ))
    if (!specs.includes(p))
      throw Error('Changed spec must be included in verification: ' + p);
  for (const spec of specs)
    if (!fs.existsSync(file(root, spec)))
      throw Error('Required existing spec missing: ' + spec);
  return {
    specs,
    ssr: requiresSsr(root, paths, plan, args),
    regression: specs.length ? 'required' : 'none',
    reason: specs.length ? null : plan.reason,
  };
}

// Include tool versions and effective policy/configuration identity, in
// addition to the complete tracked/non-ignored dirty snapshot and HEAD.
export function receiptIdentity(root, state, snap) {
  assertIdentity(root, state);
  const config = [
    'package.json',
    'package-lock.json',
    'angular.json',
    'eslint.config.mjs',
    'AGENTS.md',
    'scripts/mg-quality-gate.mjs',
    '.codex/hooks.json',
    '.codex/hooks/mg-hook.mjs',
  ];
  const policyPaths = tracked(root).filter((p) =>
    /^(?:scripts\/mg-codex\/|\.agents\/skills\/mg-codex-|\.codex\/hooks\/)/.test(
      p,
    ),
  );
  const digests = unique([...config, ...policyPaths]).map((p) => [
    p,
    fs.existsSync(file(root, p))
      ? hash(fs.readFileSync(file(root, p)))
      : 'ABSENT',
  ]);
  const installed = toolchain(root).versions;
  return hash(
    JSON.stringify([
      state.head,
      POLICY_REVISION,
      state.verification,
      fingerprint(snap),
      digests,
      process.version,
      installed,
    ]),
  );
}
export function freshReceipt(root, state, snap) {
  try {
    return (
      state.receipt?.status === 'PASS' &&
      state.receipt.policyRevision === POLICY_REVISION &&
      state.receipt.structure?.status === 'PASS' &&
      state.receipt.stable === true &&
      state.receipt.fingerprint === fingerprint(snap) &&
      state.receipt.identity === receiptIdentity(root, state, snap)
    );
  } catch {
    return false;
  }
}
