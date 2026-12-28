---
name: mg-codex-verification
description: "Before final MG implementation report or repair handoff, run the real local Quality Gate, build and applicable focused regression; verify receipt corresponds to final tree."
---

# MG Verification Loop + Delivery Gate

Use the preflight ticket from GateGuard. Review actual complete affected files, symbols, callers, error branches, semantic form ownership, reuse, contracts and SRP/SoC/DRY/KISS. Fix only in-scope defects. Apply scoped formatting/lint first. Never substitute AI self-rating for evidence.

Run:
```text
node scripts/mg-quality-gate.mjs verify --ticket <ticket>
```
Changes to root `package.json` or `package-lock.json` require angular kind, including dependency-only changes. For an Angular/PrimeNG framework upgrade, always add `--ssr` to verify both build paths. For other tasks requiring a second SSR build add `--ssr`. Add repeatable `--test <exact.spec.ts>` for applicable focused local regression and `--require-regression` when needed to establish the defect fix. For affected form candidates, add `--form-review "<actual paths, new/legacy/converted/support-only assessment and ownership evidence>"`. When a newly appearing Reactive Forms candidate is a genuine moved/extracted/continued legacy form, also give the existing HEAD legacy source with repeatable `--legacy-source <path>`; never use this to authorize a new Reactive Form. For Signal Forms add `--signal-support "<exact installed versions, control support and behavior evidence>"`. These declarations are not automatic semantic proof. The script runs the real npm build for angular kind, captures statuses, checks forbidden forms candidates, Angular naming (via installed TypeScript), changed source LOC, git diff --check, new file whitespace and scope alignment. It runs only appropriate local focused tests. Local scoped lint/formatter are required on applicable paths; NOT AVAILABLE/NOT RUN or failure blocks the gate. The gate uses real locked tools without network fetch or auto-install. It records hashes of dirty paths; changes after verification invalidate the receipt. No arbitrary commands, remote changes or automatic package installs.

Inspect every reported match (comments/strings can be false positives). If a candidate is proven non-usage, use the exact `--non-usage path:line` with `--reason` and disclose it in the final report; never dismiss actual forbidden use. Locally absent compiler, failure, missing evidence, out-of-scope change or required build not run is BLOCKED. For a required build issue, do not claim PASS with a pre-existing excuse.

Apply fixed AGENTS.md report. List >300 LOC files and the required semantic classification; static checks do not prove architecture, UI, DB behavior or independent acceptance. Logs may be lengthy; report actual status and concise errors. Stop hook checks receipt freshness and report status, requests at most one continuation, never loops; if hooks unsupported/untrusted, report that and rely on explicit verification. When verifying hook integration, use doctor --ticket on the actual host turn and verify Stop from the next turn; synthetic events prove only callback logic. The gate never auto-approves permission requests.
