---
name: mg-codex-context
description: "For long MG Codex work, approaching context compaction, pause/handoff, or resuming a task, preserve decisions and precise current evidence without bloating context."
---

# MG Context and Handoff

Use the actual native context meter where available; do not infer tokens from disk sizes. Keep one task at a time. At major phase boundaries only, capture a compact checkpoint: task ID/goal, completed stage and decisions, scope/evidence, ticket and verification state, blocker and next action. A few lines suffice; no full handoff after routine tasks, no raw transcript or speculative future work. The fixed final report is still required for each task. Use a full handoff only for a real pause, thread/role transition or context compaction requiring it.

Do not compact in the middle of dependent edits unless necessary. Before moving to a fresh thread or after compaction, read current AGENTS and relevant source and inspect actual working tree again. Never treat summarized claims or an old PASS as current evidence. A new turn requires a new GateGuard ticket; identify existing dirty work as expected only where user authorized. A handoff is not acceptance, commit or deployment.
