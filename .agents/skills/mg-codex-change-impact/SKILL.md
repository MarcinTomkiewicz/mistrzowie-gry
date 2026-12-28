---
name: mg-codex-change-impact
description: "Before cross-module changes, public interfaces, auth, data, renames/deletions or risky refactors, map actual impact and reconcile final diff."
---

# MG Change Impact

Read the task and current evidence. Trace real imports, call sites, route/config wiring, direct and indirect consumers, i18n keys, generated types, RPC/Edge boundaries and SSR behavior. Record affected files/symbols, why, ownership, what must remain unchanged, and unknowns. Treat directory names as hints, not dependency proof.

For each changed contract name all providers/consumers and how the actual state establishes it; use contract-first. Identify scope expansion before editing and stop if a new decision is needed. A necessary additional file for the same outcome must be registered with GateGuard.

After implementation compare actual diff, deleted/renamed references and existing consumers to planned impact. Report excess paths or irreconcilable evidence; do not quietly accept scope creep. No compatibility aliases or duplicated flows where the project requires a single contract.
