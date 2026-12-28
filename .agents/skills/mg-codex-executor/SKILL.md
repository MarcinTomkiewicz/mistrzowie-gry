---
name: mg-codex-executor
description: "Implement one authorized Mistrzowie Gry task or refactor. Use for ordinary Codex execution; use mg-codex-review-repair for external review corrections."
---

# MG Codex Executor

Read the current root and applicable local AGENTS.md. Treat the user's task as the exact outcome, scope and exclusions. Do not start a later slice, invent requirements, or make reserved operations. Read the actual current checkout; never rely on a prior report.

1. Apply `mg-codex-gateguard`: identify intended behavior, exact files, current owners, callers, existing analogue, data contract and unknowns. Read full relevant files. Use `mg-codex-search-first` before adding anything; `mg-codex-change-impact` if a boundary or responsibility changes.
2. Select only relevant specialist workflows: Angular/UI, contract-first, security, i18n, SEO, regression. Missing authoritative backend data is a blocker; hand off the precise contract to Migrator. No invented frontend DTO, fallback or database write.
3. For a real bug, apply `mg-codex-regression` before changing behavior. For larger tasks, a bounded evidence agent can gather read-only facts; primary implementer owns every edit.
4. Implement exactly the task. Reuse existing owners, remove replaced code in scope, preserve UI/copy/SSR/forms/auth. Do not repair unrelated debt.
5. Apply `mg-codex-format-lint` to changed paths, read complete final affected files and direct consumers, then apply `mg-codex-verification`. A successful mechanical check is not independent review.
6. Use the fixed AGENTS.md final report, including actual gate results, residual blockers and one concrete handoff when needed. Leave working tree for Marcin. Never grant commit approval.

At major phase boundaries or when interrupted, use compact checkpoints from `mg-codex-context`; no full handoff after routine tasks. record only useful lessons through `mg-codex-learning`. Do not modify project rules automatically.
