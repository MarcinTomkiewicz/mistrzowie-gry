import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const git = (root, args) => {
  const r = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (r.error || r.status !== 0)
    throw Error(
      'Read-only git ' +
        args[0] +
        ' failed: ' +
        (r.error?.message || r.stderr || r.status),
    );
  return r.stdout;
};
export function repo(cwd = process.cwd()) {
  const root = fs.realpathSync(
    git(cwd, ['rev-parse', '--show-toplevel']).trim(),
  );
  if (
    JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
      .name !== 'mistrzowie-gry'
  )
    throw Error('Not the Mistrzowie Gry project');
  return root;
}
export function rel(root, input) {
  if (
    typeof input !== 'string' ||
    !input ||
    (/[\x00-\x1f*?<>|:]/.test(input) && !path.isAbsolute(input))
  )
    throw Error('Invalid exact path: ' + input);
  const target = path.resolve(root, input);
  const p = path.relative(root, target).split(path.sep).join('/');
  if (p.split('/')[0].toLowerCase() === '.gitchanges')
    throw Error('Review export is reserved for Marcin: ' + p);
  if (p.split('/')[0].toLowerCase() === '.mg-codex-state')
    throw Error('Gate state is not a source-edit path: ' + p);
  if (
    !p ||
    p === '..' ||
    p.startsWith('../') ||
    path.isAbsolute(p) ||
    p
      .split('/')
      .some(
        (s) => s.toLowerCase() === '.git' || s.toLowerCase() === 'node_modules',
      )
  )
    throw Error('Unsafe path: ' + input);
  let current = root;
  for (const piece of p.split('/')) {
    current = path.join(current, piece);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink())
      throw Error('Symlink not permitted: ' + p);
  }
  return p;
}
export const file = (root, p) => path.join(root, rel(root, p));
export function snapshot(root) {
  const fields = git(root, [
    '-c',
    'core.quotepath=false',
    'status',
    '--porcelain=v1',
    '-z',
    '--untracked-files=all',
  ]).split('\0');
  const index = new Map();
  for (const entry of git(root, ['ls-files', '--stage', '-z']).split('\0')) {
    const tab = entry.indexOf('\t');
    if (tab >= 0)
      index.set(
        entry.slice(tab + 1),
        (index.get(entry.slice(tab + 1)) || '') + entry.slice(0, tab),
      );
  }
  const dirty = Object.create(null);
  const add = (name, status) => {
    const p = rel(root, name);
    const abs = file(root, p);
    const digest =
      fs.existsSync(abs) && fs.statSync(abs).isFile()
        ? hash(fs.readFileSync(abs))
        : 'ABSENT';
    dirty[p] = hash(JSON.stringify([status, digest, index.get(name) || '']));
  };
  for (let i = 0; i < fields.length; i++) {
    const entry = fields[i];
    if (!entry) continue;
    const status = entry.slice(0, 2);
    add(entry.slice(3), status);
    if (/[RC]/.test(status)) add(fields[++i], status + ' origin');
  }
  return Object.fromEntries(
    Object.entries(dirty).sort(([a], [b]) => a.localeCompare(b)),
  );
}
export const changed = (a, b) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((p) => a[p] !== b[p])
    .sort();
export const fingerprint = (snap) => hash(JSON.stringify(snap));
export const tracked = (root) =>
  [
    ...new Set(
      git(root, [
        'ls-files',
        '-z',
        '--cached',
        '--others',
        '--exclude-standard',
      ])
        .split('\0')
        .filter(Boolean),
    ),
  ].sort();
const stateRoots = new Map();
// State lives only in this ignored workspace directory; never a source scope.
export function stateDir(root) {
  const name = '.mg-codex-state';
  if (!stateRoots.has(root)) {
    if (git(root, ['ls-files', '--', name]).trim())
      throw Error('Gate state must not be tracked');
    try {
      git(root, ['check-ignore', '--no-index', '--', name + '/probe']);
    } catch {
      throw Error(
        'Gate state directory is not ignored; install the MG pack .gitignore first',
      );
    }
    stateRoots.set(root, path.join(root, name));
  }
  const dir = stateRoots.get(root);
  checkLocalPath(dir, true);
  return dir;
}
function checkLocalPath(p, directory) {
  try {
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink() || (directory ? !st.isDirectory() : !st.isFile()))
      throw Error('Unsafe local gate state path: ' + p);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}
function statePath(root, parts, directory = false) {
  let p = stateDir(root);
  for (let i = 0; i < parts.length; i++) {
    if (!/^[a-zA-Z0-9._-]+$/.test(parts[i]) || ['.', '..'].includes(parts[i]))
      throw Error('Unsafe local state name');
    p = path.join(p, parts[i]);
    checkLocalPath(p, directory || i < parts.length - 1);
  }
  return p;
}
export function readJson(p, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}
export function writeJson(p, value) {
  fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 });
  const temp = p + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n', {
      mode: 0o600,
      flag: 'wx',
    });
    fs.renameSync(temp, p);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}
function validTicket(ticket) {
  if (!/^[a-f0-9]{24,64}$/.test(ticket || ''))
    throw Error('Missing or invalid GateGuard ticket');
  return ticket;
}
export const ticketPath = (root, t) =>
  statePath(root, ['tickets', validTicket(t) + '.json']);
export const getTicket = (root, t) => readJson(ticketPath(root, t));
export const saveTicket = (root, t, data) =>
  writeJson(ticketPath(root, t), data);
export function observation(root, code) {
  const p = statePath(root, ['lessons.json']);
  const data = readJson(p, {});
  const record = data[code] || { count: 0 };
  data[code] = {
    count: record.count + 1,
    last: new Date().toISOString().slice(0, 10),
  };
  writeJson(p, data);
}
export const lessons = (root) =>
  readJson(statePath(root, ['lessons.json']), {});
const events = ['UserPromptSubmit', 'PreToolUse', 'Stop'];
export function markHook(root, ticket, event) {
  if (!events.includes(event)) throw Error('Unknown hook evidence event');
  const p = statePath(root, ['hooks', validTicket(ticket), event + '.json']);
  if (!fs.existsSync(p)) writeJson(p, { event, at: new Date().toISOString() });
}
export function hookEvidence(root, ticket) {
  return Object.fromEntries(
    events.map((event) => [
      event,
      readJson(
        statePath(root, ['hooks', validTicket(ticket), event + '.json']),
      ),
    ]),
  );
}
function localDirectory(root, name) {
  const p = statePath(root, [name], true);
  fs.mkdirSync(p, { recursive: true, mode: 0o700 });
  return p;
}
// Keep routine child-process transient writes within workspace-write.
// No change to sandbox, browser sandbox, network permissions or global config.
export function executionEnv(root) {
  const tmp = localDirectory(root, 'tmp');
  const cache = localDirectory(root, 'npm-cache');
  const set = {
    TMP: tmp,
    TEMP: tmp,
    TMPDIR: tmp,
    npm_config_cache: cache,
    npm_config_update_notifier: 'false',
  };
  const names = new Set(Object.keys(set).map((k) => k.toLowerCase()));
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !names.has(k.toLowerCase())),
  );
  return { ...inherited, ...set };
}
export function probeState(root) {
  const tmp = localDirectory(root, 'tmp');
  const p = path.join(tmp, 'probe-' + randomUUID() + '.json');
  try {
    writeJson(p, { ok: true });
    if (readJson(p)?.ok !== true) throw Error('Gate state readback failed');
  } finally {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  return { status: 'PASS', path: stateDir(root), temp: tmp };
}
export function assertScope(root, state) {
  if (!state?.scope?.length) throw Error('Missing registered GateGuard scope');
  const current = snapshot(root);
  const outside = changed(state.baseline, current).filter(
    (p) => !state.scope.includes(p),
  );
  if (outside.length) throw Error('Out-of-scope change: ' + outside.join(', '));
  return current;
}
