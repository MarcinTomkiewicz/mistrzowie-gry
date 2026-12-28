---
name: mg-codex-format-lint
description: "Apply automatic scoped formatting and lint on actually modified authorized MG source using existing local installed tools; never format unrelated paths."
---

# MG Scoped Format and Lint

Read current package and project config. Use existing pinned, locally installed Prettier/ESLint only when configuration exists. Run:
```text
node scripts/mg-quality-gate.mjs format --ticket <ticket>
```
Formatter receives only existing changed source files in registered scope, not entire directories. The command never fetches a package and does not format i18n JSON/protected documents. Review diff after automatic formatting; no unrelated stylistic churn or semantic rewrites.

Verification performs configured local ESLint on changed applicable files when available, without auto-fix. Fix real in-scope violations using existing conventions. If no tool is installed/configured, report NOT AVAILABLE, not PASS; do not add dependencies or global config unasked. Local script checks remain applicable independently. Never launch an additional AI subprocess to auto-edit; optional native evidence/review subagent can suggest findings only.
