import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { structurePolicy, SRP_RECHECK_STATUS } from './structure-policy.mjs';

test('strict LOC boundary, test exception, full AST ownership including nested and legacy declarations', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-structure-'));
  try {
    const req = createRequire(import.meta.url);
    const tsRoot = path.dirname(req.resolve('typescript/package.json'));
    fs.mkdirSync(path.join(root, 'node_modules'));
    fs.symlinkSync(
      tsRoot,
      path.join(root, 'node_modules/typescript'),
      'junction',
    );
    fs.writeFileSync(path.join(root, 'package.json'), '{}');
    const write = (p, value) => {
      const f = path.join(root, p);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, value);
      return p;
    };
    const exact = write('src/app/feature/exact.html', '<p></p>\n'.repeat(300));
    const big = write('src/app/feature/big.html', '<p></p>\n'.repeat(301));
    const spec = write('src/app/feature/big.spec.ts', '// test\n'.repeat(301));
    const local = write(
      'src/app/feature/bad.ts',
      'type Local = string;\ninterface Shape { name: string }\nfunction f() { type Nested = number; return 1; }\nenum Kind { A }\n',
    );
    const owned = write(
      'src/app/core/types/contracts.ts',
      'export interface Shape { name: string }\nexport type Kind = string;\n',
    );
    const edge = write(
      'supabase/functions/admin-client-contracts/contracts.ts',
      'export type Contract = {id:string};\n',
    );
    const invalid = write('src/app/feature/invalid.ts', 'const x = ;');
    const good = write(
      'src/app/feature/good.ts',
      'import type { Foo } from "./foo";\nconst demo: { id: string } = { id: "x" };\n// type NotADeclaration = string;\n',
    );
    const result = structurePolicy(root, [
      exact,
      big,
      spec,
      local,
      owned,
      edge,
      good,
      invalid,
    ]);
    assert.equal(SRP_RECHECK_STATUS, 'BLOCKED, RECHECK SRP REQUIRED');
    assert.equal(result.status, SRP_RECHECK_STATUS);
    assert.equal(structurePolicy(root, [big]).status, SRP_RECHECK_STATUS);
    assert.equal(structurePolicy(root, [local]).status, 'FAIL');
    assert.equal(
      result.issues.find((x) => x.rule === 'PRODUCTION_LOC_LIMIT').status,
      SRP_RECHECK_STATUS,
    );
    assert.deepEqual(
      result.issues
        .filter((x) => x.rule === 'PRODUCTION_LOC_LIMIT')
        .map((x) => x.path),
      [big],
    );
    assert.equal(result.exceptions[0].path, spec);
    assert.deepEqual(
      result.issues
        .filter((x) => x.rule === 'LOCAL_TYPE_DECLARATION')
        .map((x) => x.symbol),
      ['Local', 'Shape', 'Nested', 'Kind'],
    );
    assert.ok(result.issues.some((x) => x.rule === 'AST_PARSE_ERROR'));
    assert.equal(
      structurePolicy(root, [exact, spec, owned, edge, good]).status,
      'PASS',
    );
    write(big, '<p></p>\n'.repeat(300));
    assert.equal(structurePolicy(root, [big]).status, 'PASS');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
