---
name: mg-codex-regression
description: "Write and run small focused MG regressions for a reproducible defect or materially changed domain/contract behavior; not blanket TDD or feature coverage."
---

# MG Focused Regression

Identify the precise failure, input, expected observable outcome and affected existing spec. Read angular.json, installed test runner and established tests. On current baseline use Karma/Jasmine and closest spec. Avoid network, live DB, real credentials or deployed services.

Where feasible add exactly the smallest meaningful failing regression before changing production behavior. Run the exact local focused spec (e.g. `npm test -- --watch=false --browsers=ChromeHeadless --include=src/app/.../name.spec.ts`, only after verifying runner and browser availability). Observe real fail, implement fix, then rerun the same regression via the verification receipt (the gate supplies workspace-local temporary/cache paths for the child process). Never weaken the browser or host sandbox to run a test. If work already exists, do not revert the user’s changes to reproduce. Demonstrate the failure from actual evidence and state the limitation.

Assert domain/observable behavior, not incidental implementation details, existence of code, duplicate code or trivial mocked truth. Use real existing fixture and boundary when appropriate, minimal mocks only for unavailable external boundary. No generated mass tests, coverage target, snapshots, speculative tests, test helpers or new frameworks without explicit scope. A small new spec is allowed if no existing one fits. Never alter production behavior merely to make a test green.

During dependency/framework migration, preserve existing meaningful specs and adapt them only as necessary to the changed contracts; do not generate missing specs or expand coverage. If an existing spec tests only construction, trivial mocked truth, or outdated behavior, simplify/remove it only when expressly within the authorized scope, with a specific reason. New focused specs must test real TS/domain behavior with representative inputs and expected results (including meaningful boundary/error cases); not mechanical accessors, visual layout or UX. Verify UI/UX visually through the separate manual smoke process rather than mass unit specs.

If genuine regression cannot be run, report BLOCKED when the regression is required; state the exact reason. Manual browser smoke remains Marcin's responsibility.
