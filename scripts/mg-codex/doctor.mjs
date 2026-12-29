import fs from 'node:fs';
import { file, hookEvidence, probeState } from './repo.mjs';
import { installedVersion } from './forms-policy.mjs';
import { POLICY_REVISION } from './structure-policy.mjs';

export function doctor(root, ticket) {
  const packages = [
    '@angular/core',
    '@angular/forms',
    'primeng',
    'typescript',
    'prettier',
    'eslint',
    '@typescript-eslint/parser',
    '@typescript-eslint/eslint-plugin',
    '@angular-eslint/template-parser',
    '@angular-eslint/eslint-plugin-template',
  ];
  const versions = Object.fromEntries(
    packages.map((p) => [p, installedVersion(root, p)]),
  );
  const t = ticket;
  const state = probeState(root);
  const hooks = t ? hookEvidence(root, t) : null;
  const manifest = JSON.parse(
    fs.readFileSync(file(root, 'package.json'), 'utf8'),
  );
  const toolsReady =
    packages
      .slice(4)
      .every(
        (p) => !!versions[p] && manifest.devDependencies?.[p] === versions[p],
      ) &&
    fs.existsSync(file(root, 'eslint.config.mjs')) &&
    !!manifest.prettier;
  const frameworkReady = packages
    .slice(0, 4)
    .every(
      (p) =>
        !!versions[p] &&
        (manifest.dependencies?.[p] || manifest.devDependencies?.[p]) ===
          versions[p],
    );
  return {
    state,
    policyRevision: POLICY_REVISION,
    node: process.version,
    versions,
    frameworkReady,
    toolsReady,
    ticket: t || null,
    hooks,
    note: 'State probe and observed markers only; actual host hook delivery and approvals must be observed in a real Codex turn. No app build/test is performed by doctor.',
  };
}
