---
name: mg-codex-gateguard
description: "Before editing, register exact MG scope, baseline, evidence and required verification. Stop on missing authority or unreviewable scope."
---

# Preflight

Run read-only git status; establish task outcome, non-goals, complete files,
owners, consumers and specialist evidence. Unexpected dirty paths require user
acceptance, never overwrite. Identify independent outcomes and ask PO for a
cohesive split before editing if required. Apply Search First and architecture
gate, including legacy, before adding code.

Apply the root Baseline and code boundaries rule before registration: verify
the actual local HEAD and accepted predecessor, not equality with origin.
An accepted clean local commit ahead of origin is valid. For a conditional
trigger verify the explicit prerequisites, including Marcin's evidence of any
required manual push/deployment. Missing required evidence blocks editing;
an optional or deferred push/deployment does not. Never perform remote or
Git-write operations to satisfy a prerequisite. Authorized review repairs
continue to use the exact expected-dirty procedure below.

Register exact relative path for every changed/new/deleted file and rename
endpoint, actual read files (root AGENTS and each applicable skill included),
UI analogue if applicable, and verification plan:
```text
node scripts/mg-quality-gate.mjs preflight --kind angular --file src/app/example.ts --read AGENTS.md --read src/app/example.ts --regression required --test src/app/example.spec.ts
```
Add repeatable --read flags for actual skill paths (see gate error if missing).
For a task with no applicable focused regression, use
`--regression none --regression-reason "<specific reason>"`.
Use required for reproducible defects and materially changed domain/contract
behavior with a testable failure mode. If required but test cannot run, stay
BLOCKED; do not choose none to evade it. Repeat --test for exact planned
existing/new specs; no globs. Add --ssr when required. Non-Angular kind is
other. A hook ticket if supplied must be passed with --ticket; otherwise use
the explicit preflight's generated ticket. Never fabricate a hook ticket.
Read-only work needs no preflight. No edit route may evade the hook.

Use --expected-dirty only for exact user-accepted existing paths. New necessary
path within the same outcome: repeat full scope and evidence on same ticket;
checks may only increase (no dropping required tests or SSR).
For larger exact lists, pass UTF-8 JSON by stdin, not a long command line or
temporary manifest. Input arrays: file, read, ui-analogue, expected-dirty.
Do not mix path flags with manifest; kind, ticket and verification flags
remain on CLI. PowerShell:
```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@{file=@($fileScope); read=@($readEvidence)} | ConvertTo-Json -Compress -Depth 4 | node scripts/mg-quality-gate.mjs preflight --kind angular --manifest-stdin --regression none --regression-reason "Specific non-logic change"
```

A path/hash receipt is not proof of reading or permission. At major checkpoints
run structure --ticket <ticket>; follow root SRP recheck at 301+ LOC.
If hooks are unavailable, explicit gate remains mandatory; if an actually
running hook denies an edit, resolve its real cause; never work around it.
