import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { file, tracked, git, executionEnv } from './repo.mjs';

export const source = (p) =>
  /\.(?:[cm]?[jt]sx?|html|scss|sass|css|sql)$/i.test(p);
const generated = (p) =>
  /^(?:node_modules|dist|\.angular|coverage|vendor|\.mg-codex-state)\//i.test(
    p,
  );
export const authored = (p) => !generated(p);
const banned =
  /\b(?:ngModel|NgModel|ngModelChange|ngModelOptions|FormsModule|NgForm|NgModelGroup|UntypedForm\w*)\b/g;
export function forms(root, dismissals) {
  const issues = [],
    dismissed = [];
  for (const p of tracked(root).filter(
    (p) => authored(p) && /\.(ts|html)$/i.test(p),
  )) {
    const f = file(root, p);
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
    fs.readFileSync(f, 'utf8')
      .split(/\r?\n/)
      .forEach((line, i) => {
        if (!line.match(banned)) return;
        const key = p + ':' + (i + 1);
        const reason = dismissals.get(key);
        if (reason) dismissed.push({ match: key, reason });
        else issues.push(key);
      });
  }
  for (const [key] of dismissals)
    if (!dismissed.some((x) => x.match === key))
      issues.push('Unmatched non-usage claim: ' + key);
  return {
    status: issues.length ? 'FAIL' : 'PASS_CANDIDATE_SCAN',
    issues,
    dismissed,
  };
}
const kebab = (s) =>
  s
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase();
export function naming(root, paths) {
  const req = createRequire(path.join(root, 'package.json'));
  let ts;
  try {
    ts = req('typescript');
  } catch {
    return { status: 'NOT RUN', issues: ['Local TypeScript not installed'] };
  }
  const roles = new Set(['Component', 'Directive', 'Pipe', 'Injectable']);
  const issues = [];
  for (const p of paths.filter(
    (p) => /\.ts$/i.test(p) && !/\.spec\.ts$/i.test(p),
  )) {
    const f = file(root, p);
    if (!fs.existsSync(f)) continue;
    const ast = ts.createSourceFile(
      p,
      fs.readFileSync(f, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const aliases = new Set(),
      namespaces = new Set();
    for (const st of ast.statements)
      if (
        ts.isImportDeclaration(st) &&
        st.moduleSpecifier.text === '@angular/core'
      ) {
        const binds = st.importClause?.namedBindings;
        if (binds && ts.isNamedImports(binds)) {
          for (const el of binds.elements)
            if (roles.has((el.propertyName || el.name).text))
              aliases.add(el.name.text);
        }
        if (binds && ts.isNamespaceImport(binds))
          namespaces.add(binds.name.text);
      }
    const names = [];
    for (const st of ast.statements)
      if (ts.isClassDeclaration(st)) {
        const decorated = (ts.getDecorators(st) || []).some((d) => {
          const e = ts.isCallExpression(d.expression)
            ? d.expression.expression
            : d.expression;
          return ts.isIdentifier(e)
            ? aliases.has(e.text)
            : ts.isPropertyAccessExpression(e) &&
                namespaces.has(e.expression.getText(ast)) &&
                roles.has(e.name.text);
        });
        if (!decorated) continue;
        const name = st.name?.text || '';
        names.push(name);
        if (!name || /(?:Component|Service|Pipe|Directive)$/.test(name))
          issues.push(p + ': banned or missing class name ' + name);
      }
    if (
      names.length &&
      !names.some((n) => path.basename(p) === kebab(n) + '.ts')
    )
      issues.push(
        p + ': filename does not match decorated class ' + names.join(', '),
      );
    if (names.length && /\.(component|service|pipe|directive)\.ts$/i.test(p))
      issues.push(p + ': legacy filename suffix');
  }
  return { status: issues.length ? 'FAIL' : 'PASS', issues };
}
export function whitespace(root, paths) {
  const issues = [];
  for (const args of [
    ['diff', '--check'],
    ['diff', '--cached', '--check'],
  ]) {
    try {
      git(root, args);
    } catch (e) {
      issues.push(e.message);
    }
  }
  const newPaths = new Set(
    git(root, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0'),
  );
  for (const p of paths.filter((p) => newPaths.has(p) && source(p))) {
    const f = file(root, p);
    if (!fs.existsSync(f)) continue;
    fs.readFileSync(f, 'utf8')
      .split(/\r?\n/)
      .forEach((line, i) => {
        if (/[ \t]+$/.test(line))
          issues.push(p + ':' + (i + 1) + ': trailing whitespace');
      });
  }
  return { status: issues.length ? 'FAIL' : 'PASS', issues };
}
export function loc(root, paths) {
  return paths
    .filter((p) => source(p) && fs.existsSync(file(root, p)))
    .map((p) => {
      const s = fs.readFileSync(file(root, p), 'utf8');
      return {
        path: p,
        lines: s ? s.split(/\r?\n/).length - Number(/\n$/.test(s)) : 0,
      };
    });
}
function run(root, command, args) {
  console.error('RUN:', command, ...args);
  const r = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
    env: executionEnv(root),
  });
  return {
    status: r.status === 0 && !r.error ? 'PASS' : 'FAIL',
    exitCode: r.status,
    ...(r.error ? { error: r.error.message } : {}),
  };
}
export function npm(root, args) {
  // All arguments are fixed tokens or strictly validated relative spec paths.
  if (process.platform === 'win32') {
    if (args.some((a) => !/^[a-zA-Z0-9_./:=\-]+$/.test(a)))
      throw Error('Unsafe Windows npm argument');
    return run(root, process.env.ComSpec || 'cmd.exe', [
      '/d',
      '/s',
      '/c',
      'npm.cmd ' + args.join(' '),
    ]);
  }
  return run(root, 'npm', args);
}
