import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { file, git, rel } from './repo.mjs';

const reactiveNames = new Set([
  'ReactiveFormsModule',
  'FormControl',
  'FormGroup',
  'FormArray',
  'FormRecord',
  'FormBuilder',
]);
function candidate(ts, p, text) {
  let reactive =
    /\[\s*(?:formControl|formGroup)\s*\]|\b(?:formControlName|formGroupName|formArrayName)\s*=/.test(
      text,
    );
  let signal = /\[\s*(?:formField|formRoot)\s*\]/.test(text);
  let support = reactive || signal;
  if (/\.ts$/i.test(p)) {
    const ast = ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true);
    for (const stmt of ast.statements) {
      if (
        !ts.isImportDeclaration(stmt) ||
        !ts.isStringLiteral(stmt.moduleSpecifier)
      )
        continue;
      const module = stmt.moduleSpecifier.text;
      if (module === '@angular/forms/signals') {
        signal = true;
        support = true;
        continue;
      }
      if (module !== '@angular/forms') continue;
      support = true;
      const clause = stmt.importClause;
      const binds = clause?.namedBindings;
      if (clause?.isTypeOnly || !binds) continue;
      if (
        ts.isNamedImports(binds) &&
        binds.elements.some(
          (el) =>
            !el.isTypeOnly &&
            reactiveNames.has((el.propertyName || el.name).text),
        )
      )
        reactive = true;
      if (ts.isNamespaceImport(binds)) reactive = true; // conservative candidate: inspect actual usage
    }
  }
  return { reactive, signal, support };
}
const present = (p) => p.reactive || p.signal || p.support;
const headText = (root, p) => {
  try {
    return git(root, ['show', 'HEAD:' + p]);
  } catch {
    return '';
  }
};

export function installedVersion(root, pkg) {
  try {
    return JSON.parse(
      fs.readFileSync(
        path.join(root, 'node_modules', pkg, 'package.json'),
        'utf8',
      ),
    ).version;
  } catch {
    return null;
  }
}
// Candidate detection deliberately does not pretend to infer form ownership,
// newly created models within an existing file, aliases, or control support.
export function formPolicy(root, paths, args) {
  const ts = createRequire(path.join(root, 'package.json'))('typescript');
  const candidates = paths
    .filter(
      (p) =>
        /\.(?:ts|html)$/i.test(p) &&
        !/\.spec\.ts$/i.test(p) &&
        fs.existsSync(file(root, p)),
    )
    .map((p) => ({
      path: p,
      ...candidate(ts, p, fs.readFileSync(file(root, p), 'utf8')),
    }))
    .filter((p) => present(p));
  const newlyReactive = candidates
    .filter(
      (c) =>
        c.reactive && !candidate(ts, c.path, headText(root, c.path)).reactive,
    )
    .map((c) => c.path);
  const legacySources = [
    ...new Set((args['legacy-source'] || []).map((p) => rel(root, p))),
  ];
  const issues = [];
  const assessment = args['form-review']?.[0]?.trim();
  if (candidates.length && !assessment)
    issues.push(
      'Affected form candidates require --form-review with actual paths, new/legacy/converted/support-only classification and ownership evidence',
    );
  if (newlyReactive.length && !legacySources.length)
    issues.push(
      'New Reactive Forms candidate(s); use Signal Forms or prove a moved/extracted/continued legacy form with --legacy-source: ' +
        newlyReactive.join(', '),
    );
  for (const p of legacySources) {
    if (
      !/\.(?:ts|html)$/i.test(p) ||
      !candidate(ts, p, headText(root, p)).reactive
    )
      issues.push(
        'No verified Reactive Forms candidate in HEAD legacy source: ' + p,
      );
  }
  if (legacySources.length && !newlyReactive.length)
    issues.push('Unnecessary --legacy-source declaration');
  const signalPaths = candidates.filter((c) => c.signal).map((c) => c.path);
  const angular = installedVersion(root, '@angular/forms'),
    prime = installedVersion(root, 'primeng');
  if (signalPaths.length) {
    if (
      Number(angular?.split('.')[0]) < 22 ||
      Number(prime?.split('.')[0]) < 22 ||
      !angular ||
      !prime
    )
      issues.push(
        'Stable Angular 22+ and PrimeNG 22+ installation not verified',
      );
    if (!args['signal-support']?.[0]?.trim())
      issues.push(
        'Signal Forms candidates require --signal-support with exact versions, controls and behavior evidence',
      );
  }
  return {
    status: issues.length
      ? 'FAIL'
      : candidates.length
        ? 'MANUAL EVIDENCE DECLARED'
        : 'N/A',
    candidates,
    newlyReactive,
    legacySources,
    signalPaths,
    angular,
    prime,
    issues,
    assessment: assessment || null,
    signalSupport: args['signal-support']?.[0]?.trim() || null,
    semanticReview:
      'REQUIRED; candidate scan and declarations do not prove form ownership or control compatibility',
  };
}
