---
name: mg-codex-executor
description: "Implement one authorized Mistrzowie Gry task or refactor. Use for ordinary Codex execution; use mg-codex-review-repair for external review corrections."
---

# MG Codex Executor

Read the current root and applicable local AGENTS.md. Treat the user's task as the exact outcome, scope and exclusions. Do not start a later slice, invent requirements, or make reserved operations. Read the actual current checkout; never rely on a prior report.

1. Apply `mg-codex-gateguard`: identify intended behavior, exact files, current owners, callers, existing analogue, data contract and unknowns. Read full relevant files. Enforce Architecture & removal gate; before editing classify all symbols in touched files and identify deletions/owners. If scope has multiple independent outcomes or becomes unreviewable, return SPLIT REQUIRED without implementing the larger task. Use `mg-codex-search-first` before adding anything; `mg-codex-change-impact` if a boundary or responsibility changes.
2. Select only relevant specialist workflows: Angular/UI, contract-first, security, i18n, SEO, regression. i18n Search & Ownership Gate is mandatory before any resource/accessor edit and again before delivery. Missing authoritative backend data is a blocker; hand off the precise contract to Migrator. No invented frontend DTO, fallback or database write.
3. For a real bug, apply `mg-codex-regression` before changing behavior. For larger tasks, a bounded evidence agent can gather read-only facts; primary implementer owns every edit.
4. Implement exactly the task. Reuse existing owners, remove replaced code in scope, preserve UI/copy/SSR/forms/auth. Correct actual technical debt in touched files, including old violations; do not extend the task to unrelated files or a large migration. Ask PO for a bounded correction/split if necessary.
5. Apply `mg-codex-format-lint` to changed paths, read complete final affected files and direct consumers, then apply `mg-codex-verification`. A successful mechanical check is not independent review.
6. Use the fixed AGENTS.md final report, including actual gate results, residual blockers and one concrete handoff when needed. Leave working tree for Marcin. Never grant commit approval.

At major phase boundaries or when interrupted, use compact checkpoints from `mg-codex-context`; no full handoff after routine tasks. record only useful lessons through `mg-codex-learning`. Do not modify project rules automatically.

For any touched 301+ LOC production file, stop feature additions and apply the mandatory SRP recheck defined in AGENTS.md (full file, consumers, independent change reasons, state ownership, symbol ledger, actual removal/reuse, then decomposition). Report BLOCKED, RECHECK SRP REQUIRED until the violation is resolved with evidence. If safe correction exceeds accepted scope, return to PO for a bounded split; never claim an exception.
