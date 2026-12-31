import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { file } from './repo.mjs';
import { source, loc } from './checks.mjs';

export const POLICY_REVISION = '1.3.3';
export const SRP_RECHECK_STATUS = 'BLOCKED, RECHECK SRP REQUIRED';

// Spec LOC is reported, not exempt from declaration ownership or semantic review.
const testFile = (p) => /(?:\.spec|\.test)\.[cm]?[jt]sx?$/i.test(p);
const declarationOwner = (p) =>
  /^src\/app\/core\/(?:types|interfaces|enums)\//.test(p) ||
  /^supabase\/functions\/(?:[^/]+\/)+(?:contracts|types|interfaces|enums)\.ts$/.test(
    p,
  ) ||
  /\.d\.ts$/.test(p);

export function structurePolicy(root, paths) {
  const files = loc(root, paths);
  const issues = files
    .filter(({ path: p, lines }) => lines > 300 && !testFile(p))
    .map(({ path: p, lines }) => ({
      rule: 'PRODUCTION_LOC_LIMIT',
      status: SRP_RECHECK_STATUS,
      path: p,
      lines,
      limit: 300,
    }));
  const srpRecheck = issues.length > 0;
  const exceptions = files.filter(
    ({ path: p, lines }) => lines > 300 && testFile(p),
  );
  const tsPaths = paths.filter(
    (p) => source(p) && /\.[cm]?tsx?$/i.test(p) && fs.existsSync(file(root, p)),
  );
  const declarations = [];
  if (tsPaths.length) {
    let ts;
    try {
      ts = createRequire(path.join(root, 'package.json'))('typescript');
    } catch {
      return {
        status: srpRecheck ? SRP_RECHECK_STATUS : 'NOT RUN',
        issues: [...issues, { rule: 'TYPESCRIPT_NOT_AVAILABLE' }],
        files,
        exceptions,
        declarations,
      };
    }
    for (const p of tsPaths) {
      const ast = ts.createSourceFile(
        p,
        fs.readFileSync(file(root, p), 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const diagnostic of ast.parseDiagnostics) {
        issues.push({
          rule: 'AST_PARSE_ERROR',
          path: p,
          line:
            ast.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1,
          code: diagnostic.code,
        });
      }
      function visit(n) {
        if (
          ts.isTypeAliasDeclaration(n) ||
          ts.isInterfaceDeclaration(n) ||
          ts.isEnumDeclaration(n)
        ) {
          const entry = {
            path: p,
            line: ast.getLineAndCharacterOfPosition(n.getStart(ast)).line + 1,
            symbol: n.name.text,
            kind: ts.SyntaxKind[n.kind],
          };
          declarations.push(entry);
          if (!declarationOwner(p))
            issues.push({ rule: 'LOCAL_TYPE_DECLARATION', ...entry });
        }
        ts.forEachChild(n, visit);
      }
      visit(ast);
    }
  }
  return {
    status: srpRecheck ? SRP_RECHECK_STATUS : issues.length ? 'FAIL' : 'PASS',
    files,
    exceptions,
    declarations,
    issues,
  };
}
