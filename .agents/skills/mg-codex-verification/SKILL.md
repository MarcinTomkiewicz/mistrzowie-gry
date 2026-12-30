---
name: mg-codex-verification
description: "Run scoped tools, real builds and registered regression through MG Quality Gate; report only evidence for final tree."
---

# Verification

Audit complete affected files, symbols, callers and owners against scope,
including legacy and removed paths. Report concrete removals, reuse, old/new
LOC and SRP recheck per root. Static PASS never proves semantic correctness.

1. Run `node scripts/mg-quality-gate.mjs format --ticket <ticket>`.
   Existing pinned local Prettier; only changed authorized applicable
   TS/JS/HTML/SCSS/CSS. Never format protected JSON, documents or assets.
   Inspect diff. Lint runs in verify using local ESLint on changed JS/TS and
   Angular templates (including inline), no auto-fix. SCSS/CSS have no
   separate linter. No blanket disables, glob expansion, or package fetch.
2. Run `node scripts/mg-quality-gate.mjs verify --ticket <ticket>`.
   It runs the actual build, registered focused specs and additional SSR
   when required. Add --ssr or --test exact paths only to strengthen
   verification. Check existing npm scripts/lifecycle before execution.
3. For affected forms supply --form-review with actual paths, new/legacy/
   converted/support-only and ownership evidence; --legacy-source exact
   tracked prior path for genuine continued/extracted legacy Reactive Forms;
   --signal-support exact versions, controls and behavior evidence for Signal
   Forms. Inspect all forbidden-API candidates; only non-usage (e.g. comments)
   may be dismissed via paired --non-usage path:line and --reason.
4. For touched Polish JSON supply --i18n-review actual resources, key groups,
   candidates, consumers and owner decisions. Only legitimate distinct
   meanings/forms/placeholder/protected copy may use paired --i18n-distinct
   candidate ID and --i18n-reason naming both actual consumer contexts and
   why reuse is wrong. Historical unrelated debt requires exact approved
   --i18n-debt / --i18n-debt-reason / --i18n-debt-cr evidence per pair
   under mg-codex-i18n. Report retained pairs, reasons and approved CR links.
   Mechanical PASS does not attest semantic relevance or CR authorization.
5. Run `node scripts/mg-quality-gate.mjs receipt --ticket <ticket>`.
   Copy its compact JSON stdout verbatim into one fenced json block in the
   MG quality gate entry of the fixed report, with the actual exit code.
   Keep the semantic ledger, scope, LOC, test and limitation evidence in
   their existing report sections rather than duplicating receipt details.
   `--full` is read-only local diagnostics, not the normal delivery format;
   use it only if specific evidence needs inspection and report that evidence
   in the same report. If asked only to read an existing ticket, do not
   regenerate it or repeat verify. Never export or package evidence.
   Check actual statuses and final git status.
   Changes after verify invalidate receipt; HEAD/policy change requires a
   fresh preflight. No hand editing of state. Required failure means BLOCKED
   with actual cause (code, environment, scope or missing evidence). A
   completed implementation may still be BLOCKED; no acceptance waiver.

Doctor reports local versions/state and observed hook markers; no build/test.
Use doctor --ticket on actual host turns and inspect Stop marker after the
turn if checking hook delivery. No fabricated events or PASS based on a
simulation. Report missing host evidence separately from failed checks.
Use the one fixed root report; no second acceptance template.
