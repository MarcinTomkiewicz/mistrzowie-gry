import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const hash = value => createHash('sha256').update(value).digest('hex');
export const git = (root, args) => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (r.error || r.status !== 0) throw Error('Read-only git ' + args[0] + ' failed: ' + (r.error?.message || r.stderr || r.status));
  return r.stdout;
};
export function repo(cwd = process.cwd()) {
  const root = fs.realpathSync(git(cwd, ['rev-parse', '--show-toplevel']).trim());
  if (JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name !== 'mistrzowie-gry') throw Error('Not the Mistrzowie Gry project');
  return root;
}
export function rel(root, input) {
  if (typeof input !== 'string' || !input || /[\x00-\x1f*?<>|:]/.test(input) && !path.isAbsolute(input)) throw Error('Invalid exact path: ' + input);
  const target = path.resolve(root, input);
  const p = path.relative(root, target).split(path.sep).join('/');
  if (!p || p === '..' || p.startsWith('../') || path.isAbsolute(p) || p.split('/').some(s => s.toLowerCase() === '.git' || s.toLowerCase() === 'node_modules')) throw Error('Unsafe path: ' + input);
  let current = root;
  for (const piece of p.split('/')) {
    current = path.join(current, piece);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw Error('Symlink not permitted: ' + p);
  }
  return p;
}
export const file = (root, p) => path.join(root, rel(root, p));
export function snapshot(root) {
  const fields = git(root, ['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0');
  const index = new Map();
  for (const entry of git(root, ['ls-files', '--stage', '-z']).split('\0')) {
    const tab = entry.indexOf('\t');
    if (tab >= 0) index.set(entry.slice(tab + 1), (index.get(entry.slice(tab + 1)) || '') + entry.slice(0, tab));
  }
  const dirty = Object.create(null);
  const add = (name, status) => {
    const p = rel(root, name);
    const abs = file(root, p);
    const digest = fs.existsSync(abs) && fs.statSync(abs).isFile() ? hash(fs.readFileSync(abs)) : 'ABSENT';
    dirty[p] = hash(JSON.stringify([status, digest, index.get(name) || '']));
  };
  for (let i = 0; i < fields.length; i++) {
    const entry = fields[i];
    if (!entry) continue;
    const status = entry.slice(0, 2);
    add(entry.slice(3), status);
    if (/[RC]/.test(status)) add(fields[++i], status + ' origin');
  }
  return Object.fromEntries(Object.entries(dirty).sort(([a],[b]) => a.localeCompare(b)));
}
export const changed = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(p => a[p] !== b[p]).sort();
export const fingerprint = snap => hash(JSON.stringify(snap));
export const tracked = root => [...new Set(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean))].sort();
export function stateDir(root) {
  const base = process.env.LOCALAPPDATA || process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state');
  const key = process.platform === 'win32' ? root.toLowerCase() : root;
  return path.join(base, 'MG-Codex', hash(key).slice(0, 24));
}
export function readJson(p, fallback = null) {
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
export function writeJson(p, value) {
  fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 });
  const temp = p + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, p);
  } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
export function ticketPath(root, ticket) {
  if (!/^[a-f0-9]{24,64}$/.test(ticket || '')) throw Error('Missing or invalid GateGuard ticket');
  return path.join(stateDir(root), 'tickets', ticket + '.json');
}
export const getTicket = (root, t) => readJson(ticketPath(root, t));
export const saveTicket = (root, t, data) => writeJson(ticketPath(root, t), data);
export function observation(root, code) {
  const p = path.join(stateDir(root), 'lessons.json');
  const data = readJson(p, {});
  const record = data[code] || { count: 0 };
  data[code] = { count: record.count + 1, last: new Date().toISOString().slice(0,10) };
  writeJson(p, data);
}
export const lessons = root => readJson(path.join(stateDir(root), 'lessons.json'), {});
export function assertScope(root, state) {
  if (!state?.scope?.length) throw Error('Missing registered GateGuard scope');
  const current = snapshot(root);
  const outside = changed(state.baseline, current).filter(p => !state.scope.includes(p));
  if (outside.length) throw Error('Out-of-scope change: ' + outside.join(', '));
  return current;
}
