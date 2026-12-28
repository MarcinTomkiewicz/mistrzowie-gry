import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import {
  repo,
  rel,
  file,
  changed,
  fingerprint,
  getTicket,
  saveTicket,
  assertScope,
  observation,
  lessons,
  hookEvidence,
  probeState,
} from './mg-codex/repo.mjs';
import { forms, naming, whitespace, loc, npm } from './mg-codex/checks.mjs';
import { format, lint } from './mg-codex/scoped-tools.mjs';
import { preflight } from './mg-codex/preflight.mjs';
import { formPolicy, installedVersion } from './mg-codex/forms-policy.mjs';

const print = (data) => console.log(JSON.stringify(data, null, 2));
const unique = (arr) => [...new Set(arr)].sort();
const commands = {
  preflight: [
    'ticket',
    'kind',
    'file',
    'read',
    'ui-analogue',
    'expected-dirty',
    'manifest-stdin',
  ],
  format: ['ticket'],
  verify: [
    'ticket',
    'ssr',
    'test',
    'require-regression',
    'non-usage',
    'reason',
    'signal-support',
    'form-review',
    'legacy-source',
  ],
  lessons: [],
  doctor: ['ticket'],
  receipt: ['ticket'],
};
function parse(argv, allowed) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !allowed.includes(key))
      throw Error('Unexpected option ' + argv[i]);
    if (['ssr', 'require-regression', 'manifest-stdin'].includes(key)) {
      values[key] = [true];
      continue;
    }
    const value = argv[++i];
    if (!value || value.startsWith('--'))
      throw Error('Missing value for --' + key);
    (values[key] ||= []).push(value);
  }
  return values;
}
async function verify(root, args, ticket, state) {
  const before = assertScope(root, state);
  // Include authorized pre-existing dirty files in scope (e.g. review repair).
  const paths = unique(
    [...changed(state.baseline, before), ...Object.keys(before)].filter((p) =>
      state.scope.includes(p),
    ),
  );
  const angular = state.kind === 'angular';
  const realAngular = paths.some(
    (p) =>
      /^(?:src\/|angular\.json$|tsconfig[^/]*\.json$|package(?:-lock)?\.json$)/i.test(
        p,
      ) || p === 'scripts/build-ssr.mjs',
  );
  if (realAngular && !angular)
    throw Error(
      'Angular source/config or root package manifest in scope requires --kind angular',
    );
  const dismissals = new Map();
  const claims = args['non-usage'] || [],
    reasons = args.reason || [];
  if (claims.length !== reasons.length)
    throw Error('One --reason for every --non-usage');
  claims.forEach((claim, i) => {
    const m = /^(.*):(\d+)$/.exec(claim);
    if (!m || !reasons[i].trim()) throw Error('Invalid non-usage claim');
    dismissals.set(rel(root, m[1]) + ':' + m[2], reasons[i]);
  });
  const result = {
    scope: 'PASS',
    changed: paths,
    loc: loc(root, paths),
    whitespace: whitespace(root, paths),
    forms: angular ? forms(root, dismissals) : { status: 'N/A' },
    naming: angular ? naming(root, paths) : { status: 'N/A' },
    formPolicy: angular ? formPolicy(root, paths, args) : { status: 'N/A' },
    format:
      state.format?.fingerprint === fingerprint(before)
        ? state.format.result
        : { status: 'NOT RUN' },
    lint: await lint(root, paths),
    build: { status: 'N/A' },
    ssr: { status: 'N/A' },
    regression: [],
  };
  if (angular) result.build = npm(root, ['run', 'build']);
  const ssrRequired =
    !!args.ssr ||
    paths.some((p) => p === 'scripts/build-ssr.mjs' || p === 'angular.json');
  if (angular && ssrRequired) result.ssr = npm(root, ['run', 'build:ssr']);
  const specs = unique((args.test || []).map((p) => rel(root, p)));
  for (const spec of specs) {
    if (
      !/^[a-zA-Z0-9_./-]+\.spec\.ts$/.test(spec) ||
      !fs.existsSync(file(root, spec))
    )
      throw Error('Expected existing exact spec path, no globs: ' + spec);
    result.regression.push({
      spec,
      ...npm(root, [
        'test',
        '--',
        '--watch=false',
        '--browsers=ChromeHeadless',
        '--include=' + spec,
      ]),
    });
  }
  if (!specs.length && args['require-regression'])
    result.regression.push({
      status: 'NOT RUN',
      reason: 'Required regression not specified',
    });
  const final = assertScope(root, state);
  const stable = fingerprint(before) === fingerprint(final);
  const bad = [
    'FAIL',
    'NOT RUN',
    'NOT AVAILABLE',
    'MANUAL COMPATIBILITY REQUIRED',
  ];
  const required = [
    'whitespace',
    'forms',
    'naming',
    'formPolicy',
    'format',
    'lint',
    'build',
    'ssr',
  ];
  const blocked =
    !stable ||
    required.some((k) => bad.includes(result[k].status)) ||
    result.regression.some((r) => r.status !== 'PASS');
  const receipt = {
    status: blocked ? 'BLOCKED' : 'PASS',
    ticket,
    fingerprint: fingerprint(final),
    verifiedAt: new Date().toISOString(),
    stable,
    ...result,
    semanticReview: 'REQUIRED BY AGENTS.md; not attested by this script',
  };
  state.receipt = receipt;
  saveTicket(root, ticket, state);
  if (blocked) observation(root, 'VERIFICATION_BLOCKED');
  print(receipt);
  if (blocked) process.exitCode = 2;
}
let root;
try {
  const [cmd, ...argv] = process.argv.slice(2);
  if (!Object.hasOwn(commands, cmd))
    throw Error(
      'Usage: preflight|format|verify|receipt|doctor|lessons (see MG-CODEX-PACK.md)',
    );
  const args = parse(argv, commands[cmd]);
  root = repo();
  if (cmd === 'lessons') print(lessons(root));
  else if (cmd === 'doctor') {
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
    const t = args.ticket?.[0];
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
    print({
      state,
      node: process.version,
      versions,
      frameworkReady,
      toolsReady,
      ticket: t || null,
      hooks,
      note: 'State probe and observed markers only; actual host hook delivery and approvals must be observed in a real Codex turn. No app build/test is performed by doctor.',
    });
    if (!toolsReady || !frameworkReady) process.exitCode = 2;
  } else {
    const ticket =
      args.ticket?.[0] ||
      (cmd === 'preflight' ? randomBytes(16).toString('hex') : null);
    if (cmd === 'preflight') print(preflight(root, args, ticket));
    else {
      const state = getTicket(root, ticket);
      const current = assertScope(root, state);
      if (cmd === 'receipt')
        print({
          receipt: state.receipt,
          fresh: state.receipt?.fingerprint === fingerprint(current),
        });
      else if (cmd === 'format') {
        state.receipt = null;
        saveTicket(root, ticket, state);
        const paths = unique(
          [...changed(state.baseline, current), ...Object.keys(current)].filter(
            (p) => state.scope.includes(p),
          ),
        );
        const result = await format(root, paths);
        state.format = {
          result,
          fingerprint: fingerprint(assertScope(root, state)),
        };
        saveTicket(root, ticket, state);
        print({ ticket, ...result });
        if (['FAIL', 'NOT AVAILABLE'].includes(result.status))
          process.exitCode = 2;
      } else {
        state.receipt = null;
        saveTicket(root, ticket, state);
        await verify(root, args, ticket, state);
      }
    }
  }
} catch (e) {
  if (root) {
    try {
      observation(root, 'GATE_ERROR');
    } catch {}
  }
  console.error('MG QUALITY GATE BLOCKED:', e.message);
  process.exitCode = 2;
}
