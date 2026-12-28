import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { repo, rel, file, hash, snapshot, changed, fingerprint, getTicket, saveTicket, assertScope, observation, lessons } from './mg-codex/repo.mjs';
import { forms, naming, signalCompatibility, whitespace, loc, format, lint, npm } from './mg-codex/checks.mjs';

const print = data => console.log(JSON.stringify(data, null, 2));
const unique = arr => [...new Set(arr)].sort();
const commands = {
  preflight: ['ticket','kind','file','read','ui-analogue','expected-dirty','manifest-stdin'],
  format: ['ticket'],
  verify: ['ticket','ssr','test','require-regression','non-usage','reason','signal-support'],
  lessons: [],
  receipt: ['ticket']
};
function parse(argv, allowed) {
  const values = {};
  for (let i=0; i<argv.length; i++) {
    const key = argv[i].replace(/^--/,'');
    if (!argv[i].startsWith('--') || !allowed.includes(key)) throw Error('Unexpected option ' + argv[i]);
    if (['ssr','require-regression','manifest-stdin'].includes(key)) { values[key] = [true]; continue; }
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw Error('Missing value for --' + key);
    (values[key] ||= []).push(value);
  }
  return values;
}
// Large exact-path lists are data, not command-line arguments. Only the four
// existing list options are accepted through stdin; ticket and kind stay on CLI.
function withPreflightManifest(args) {
  if (!args['manifest-stdin']) return args;
  const keys = ['file','read','ui-analogue','expected-dirty'];
  if (keys.some(key => Object.hasOwn(args, key))) throw Error('Do not mix manifest lists with CLI path options');
  const input = JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw Error('Expected a JSON object on stdin');
  const merged = {...args};
  for (const key of Object.keys(input)) {
    if (!keys.includes(key)) throw Error('Unexpected manifest key: ' + key);
    if (!Array.isArray(input[key])) throw Error('Manifest ' + key + ' must be a path array');
    for (const p of input[key]) {
      if (typeof p !== 'string' || !p || p.trim() !== p || /[\x00-\x1f*?<>|:]/.test(p) || p.split(/[\\/]/).some(part => !part || part === '.' || part === '..')) {
        throw Error('Manifest requires exact repository-relative file paths: ' + JSON.stringify(p));
      }
    }
    merged[key] = input[key];
  }
  return merged;
}
function preflight(root, args, ticket) {
  args = withPreflightManifest(args);
  const current = snapshot(root);
  const old = getTicket(root,ticket);
  const baseline = old?.baseline || current;
  const kind = args.kind?.[0];
  if (!['angular','other'].includes(kind)) throw Error('--kind angular|other required');
  if (old?.kind && old.kind !== kind) throw Error('Cannot change task kind mid-turn');
  const scope = unique((args.file || []).map(p=>rel(root,p)));
  if (!scope.length) throw Error('Register each exact --file');
  for (const p of scope) if (fs.existsSync(file(root,p)) && !fs.statSync(file(root,p)).isFile()) throw Error('Not an exact file: ' + p);
  if (old?.scope?.some(p=>!scope.includes(p))) throw Error('Repeat the full original scope plus necessary new paths');
  const accepted = unique([...(old?.accepted || []), ...(args['expected-dirty'] || []).map(p=>rel(root,p))]);
  const unexpected = Object.keys(baseline).filter(p=>!accepted.includes(p));
  if (unexpected.length) throw Error('Pre-existing dirty paths require user acceptance: ' + unexpected.join(', '));
  const evidence = Object.create(null);
  for (const p of unique([...(args.read || []), ...(args['ui-analogue'] || [])]).map(p=>rel(root,p))) {
    const f = file(root,p);
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) throw Error('Evidence file missing: '+p);
    evidence[p] = hash(fs.readFileSync(f));
  }
  if (!Object.keys(evidence).length) throw Error('Register actual read evidence with --read');
  const next = { baseline, scope, kind, accepted, evidence, format: null, receipt: null, started: old?.started || new Date().toISOString() };
  assertScope(root,next);
  saveTicket(root,ticket,next);
  print({ status:'PREFLIGHT REGISTERED', ticket, kind, scope, evidence:Object.keys(evidence), accepted, warning:'Path/evidence receipt is not semantic authorization or proof of reading.' });
}
function verify(root, args, ticket, state) {
  const before = assertScope(root,state);
  // Include authorized pre-existing dirty files in scope (e.g. review repair).
  const paths = unique([...changed(state.baseline,before), ...Object.keys(before)].filter(p => state.scope.includes(p)));
  const angular = state.kind === 'angular';
  const realAngular = paths.some(p => /^(?:src\/|angular\.json$|tsconfig[^/]*\.json$|package(?:-lock)?\.json$)/i.test(p) || p === 'scripts/build-ssr.mjs');
  if (realAngular && !angular) throw Error('Angular source/config or root package manifest in scope requires --kind angular');
  const dismissals = new Map();
  const claims = args['non-usage'] || [], reasons = args.reason || [];
  if (claims.length !== reasons.length) throw Error('One --reason for every --non-usage');
  claims.forEach((claim,i) => {
    const m = /^(.*):(\d+)$/.exec(claim);
    if (!m || !reasons[i].trim()) throw Error('Invalid non-usage claim');
    dismissals.set(rel(root,m[1])+':'+m[2], reasons[i]);
  });
  const result = {
    scope: 'PASS', changed: paths, loc: loc(root,paths), whitespace: whitespace(root,paths),
    forms: angular ? forms(root,dismissals) : {status:'N/A'},
    naming: angular ? naming(root,paths) : {status:'N/A'},
    signalForms: angular ? signalCompatibility(root,paths) : {status:'N/A'},
    format: state.format?.fingerprint === fingerprint(before) ? state.format.result : {status:'NOT RUN'},
    lint: lint(root,paths), build: {status:'N/A'}, ssr: {status:'N/A'}, regression: []
  };
  if (result.signalForms.status === 'MANUAL COMPATIBILITY REQUIRED' && args['signal-support']?.[0]?.trim()) {
    result.signalForms.status = 'MANUAL EVIDENCE DECLARED';
    result.signalForms.evidence = args['signal-support'][0];
  }
  if (angular) result.build = npm(root,['run','build']);
  const ssrRequired = !!args.ssr || paths.some(p => p === 'scripts/build-ssr.mjs' || p === 'angular.json');
  if (angular && ssrRequired) result.ssr = npm(root,['run','build:ssr']);
  const specs = unique((args.test || []).map(p=>rel(root,p)));
  for (const spec of specs) {
    if (!/^[a-zA-Z0-9_./-]+\.spec\.ts$/.test(spec) || !fs.existsSync(file(root,spec))) throw Error('Expected existing exact spec path, no globs: '+spec);
    result.regression.push({spec,...npm(root,['test','--','--watch=false','--browsers=ChromeHeadless','--include='+spec])});
  }
  if (!specs.length && args['require-regression']) result.regression.push({status:'NOT RUN', reason:'Required regression not specified'});
  const final = assertScope(root,state);
  const stable = fingerprint(before) === fingerprint(final);
  const bad = ['FAIL','NOT RUN','MANUAL COMPATIBILITY REQUIRED'];
  // An optional missing formatter/linter remains visible, not a purported PASS.
  const required = ['whitespace','forms','naming','signalForms','lint','build','ssr'];
  const blocked = !stable || required.some(k=>bad.includes(result[k].status)) ||
    result.format.status === 'FAIL' || result.format.status === 'NOT RUN' ||
    result.regression.some(r=>r.status !== 'PASS');
  const receipt = { status:blocked?'BLOCKED':'PASS', ticket, fingerprint:fingerprint(final), verifiedAt:new Date().toISOString(), stable, ...result,
    semanticReview:'REQUIRED BY AGENTS.md; not attested by this script' };
  state.receipt=receipt;
  saveTicket(root,ticket,state);
  if (blocked) observation(root,'VERIFICATION_BLOCKED');
  print(receipt);
  if (blocked) process.exitCode=2;
}
let root;
try {
  const [cmd, ...argv] = process.argv.slice(2);
  if (!Object.hasOwn(commands,cmd)) throw Error('Usage: preflight|format|verify|receipt|lessons (see MG-CODEX-PACK.md)');
  const args=parse(argv,commands[cmd]);
  root=repo();
  if (cmd==='lessons') print(lessons(root));
  else {
    const ticket=args.ticket?.[0] || (cmd==='preflight'?randomBytes(16).toString('hex'):null);
    if (cmd==='preflight') preflight(root,args,ticket);
    else {
      const state=getTicket(root,ticket);
      const current=assertScope(root,state);
      if (cmd==='receipt') print({receipt:state.receipt, fresh:state.receipt?.fingerprint===fingerprint(current)});
      else if (cmd==='format') {
        state.receipt=null;
        saveTicket(root,ticket,state);
        const paths=unique([...changed(state.baseline,current),...Object.keys(current)].filter(p=>state.scope.includes(p)));
        const result=format(root,paths);
        state.format={result,fingerprint:fingerprint(assertScope(root,state))};
        saveTicket(root,ticket,state);
        print({ticket, ...result});
        if (result.status==='FAIL') process.exitCode=2;
      } else {
        state.receipt=null;
        saveTicket(root,ticket,state);
        verify(root,args,ticket,state);
      }
    }
  }
} catch (e) {
  if (root) { try { observation(root,'GATE_ERROR'); } catch {} }
  console.error('MG QUALITY GATE BLOCKED:',e.message);
  process.exitCode=2;
}
