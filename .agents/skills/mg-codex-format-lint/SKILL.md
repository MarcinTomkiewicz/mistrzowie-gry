---
name: mg-codex-format-lint
description: "Apply automatic scoped formatting and lint on actually modified authorized MG source using existing local installed tools; never format unrelated paths."
---

# MG Scoped Format and Lint

Read current package and project config. Use the committed, pinned local Prettier and ESLint (TS/JS plus Angular templates) through the real gate. Run:
```text
node scripts/mg-quality-gate.mjs format --ticket <ticket>
```
Formatter receives only existing, applicable changed source files in registered scope, never directory or glob expansion. It uses the project Prettier config; it never fetches packages or formats i18n JSON/protected documents, generated or vendor assets. Review diff; preserve project style and do not accept semantic/UI regressions.

Verification performs configured local ESLint on exactly changed JS/TS and Angular templates (including inline templates) without auto-fix. SCSS/CSS are formatted; no generic CSS lint claim. Applicable checks must actually run; missing tool/config is NOT AVAILABLE and BLOCKED, never PASS. N/A only when no applicable paths exist. Fix real violations in scope, no blanket lint disables, no dependency installs or global config changes unasked. Never launch an additional AI subprocess to auto-edit; optional native evidence/review subagent can suggest findings only.
