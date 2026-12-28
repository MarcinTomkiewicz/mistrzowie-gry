import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { file } from './repo.mjs';
import { authored } from './checks.mjs';

// Exact paths from the registered scope; never expand globs or directories.
const existing = (root, p) =>
  authored(p) &&
  fs.existsSync(file(root, p)) &&
  fs.statSync(file(root, p)).isFile();
const sourceFormat = (p) => /\.(?:[cm]?[jt]sx?|html|scss|css)$/i.test(p);
const sourceLint = (p) =>
  /\.(?:[cm]?[jt]sx?)$/i.test(p) || /^src\/app\/.+\.html$/i.test(p);
function loadLocal(root, pkg) {
  const req = createRequire(path.join(root, 'package.json'));
  // Missing installed package is NOT AVAILABLE, not a fallback to global tools.
  const installed = path.join(root, 'node_modules', pkg, 'package.json');
  if (!fs.existsSync(installed)) return null;
  const expected = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
  ).devDependencies?.[pkg];
  const actual = JSON.parse(fs.readFileSync(installed, 'utf8')).version;
  if (!expected || expected !== actual)
    throw Error(
      'Installed tool differs from locked package: ' +
        pkg +
        ' expected ' +
        expected +
        ' got ' +
        actual,
    );
  return req(pkg);
}
function errorResult(e, files) {
  return { status: 'FAIL', error: e.message, files };
}
export async function format(root, paths) {
  const list = paths.filter((p) => sourceFormat(p) && existing(root, p));
  if (!list.length) return { status: 'N/A', files: [] };
  const config = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
  ).prettier;
  const prettier = loadLocal(root, 'prettier');
  if (!config || !prettier) return { status: 'NOT AVAILABLE', files: list };
  const updates = [];
  try {
    for (const p of list) {
      const abs = file(root, p);
      const opts = await prettier.resolveConfig(abs, { editorconfig: true });
      const ignorePath = ['.gitignore', '.prettierignore']
        .map((n) => path.join(root, n))
        .filter((n) => fs.existsSync(n));
      const info = await prettier.getFileInfo(abs, {
        ignorePath,
        resolveConfig: true,
      });
      if (!opts || info.ignored || (!info.inferredParser && !opts.parser))
        throw Error('Applicable file not covered by Prettier: ' + p);
      const before = fs.readFileSync(abs, 'utf8');
      const options = { ...opts, filepath: abs };
      const after = await prettier.format(before, options);
      if (!(await prettier.check(after, options)))
        throw Error('Prettier output is not stable: ' + p);
      if (before !== after) updates.push({ p, before, after });
    }
    // Parse/check every file before changing any; check it again before writing.
    for (const u of updates)
      if (fs.readFileSync(file(root, u.p), 'utf8') !== u.before)
        throw Error('File changed during format: ' + u.p);
    for (const u of updates) fs.writeFileSync(file(root, u.p), u.after, 'utf8');
    return { status: 'PASS', files: list, formatted: updates.map((u) => u.p) };
  } catch (e) {
    return errorResult(e, list);
  }
}
export async function lint(root, paths) {
  const list = paths.filter((p) => sourceLint(p) && existing(root, p));
  if (!list.length) return { status: 'N/A', files: [] };
  const lib = loadLocal(root, 'eslint');
  for (const name of [
    '@typescript-eslint/parser',
    '@typescript-eslint/eslint-plugin',
    '@angular-eslint/template-parser',
    '@angular-eslint/eslint-plugin-template',
  ]) {
    if (!loadLocal(root, name))
      return { status: 'NOT AVAILABLE', files: list, error: 'Missing ' + name };
  }
  const config = path.join(root, 'eslint.config.mjs');
  if (!lib || !fs.existsSync(config))
    return { status: 'NOT AVAILABLE', files: list };
  try {
    const engine = new lib.ESLint({
      cwd: root,
      overrideConfigFile: config,
      fix: false,
      globInputPaths: false,
      allowInlineConfig: false,
      warnIgnored: true,
    });
    const abs = list.map((p) => file(root, p));
    for (const p of abs)
      if (await engine.isPathIgnored(p))
        throw Error('Applicable file ignored by ESLint: ' + p);
    const results = await engine.lintFiles(abs);
    const actual = new Set(results.map((r) => path.resolve(r.filePath)));
    if (
      actual.size !== abs.length ||
      abs.some((p) => !actual.has(path.resolve(p)))
    )
      throw Error('ESLint did not cover the exact applicable path list');
    const errors = results.reduce((n, r) => n + r.errorCount, 0);
    const warnings = results.reduce((n, r) => n + r.warningCount, 0);
    const formatter = await engine.loadFormatter('stylish');
    const message = await formatter.format(results);
    if (message.trim()) console.error(message);
    return {
      status: errors || warnings ? 'FAIL' : 'PASS',
      files: list,
      errors,
      warnings,
    };
  } catch (e) {
    return errorResult(e, list);
  }
}
