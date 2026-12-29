---
name: mg-codex-gateguard
description: "Before the first local edit and any added affected path in MG, gather concrete code/contract evidence, declare exact file scope and obtain the per-turn GateGuard receipt."
---

# MG GateGuard - facts before editing

Start with read-only git status and relevant current instructions. Establish the user's exact outcome and non-goals, not a role's guesses. Inspect actual files, imports/callers, current service/facade/store/type ownership, existing analogue and contracts. A new file needs a known consumer and evidence no existing owner serves its purpose. A UI task needs the closest production TS/HTML/SCSS and parent. A data-bound task must use the authoritative RPC/Edge/generated contract or stop.

Declare exact repository-relative file paths (including planned new paths, deletion and rename endpoints); no wildcard directories. List real files read. If dirty paths were already present, explain which belong to this package, and obtain explicit authority before accepting unrelated dirty paths. Do not assume a prior change is yours. Register the preflight (repeat flags per file):

```text
node scripts/mg-quality-gate.mjs preflight --kind angular --file src/app/feature/example.ts --read src/app/feature/example.ts --read AGENTS.md
```

For a large, already reviewed scope, do not place hundreds of path arguments or a giant JSON literal in the process command line. Send the exact lists as UTF-8 JSON via stdin. Example for PowerShell, with `$fileScope` and `$readEvidence` containing only previously established and read exact repo-relative paths:

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@{ file = @($fileScope); read = @($readEvidence) } | ConvertTo-Json -Compress -Depth 4 | node scripts/mg-quality-gate.mjs preflight --kind angular --manifest-stdin
```

Include the hook's `--ticket` if provided. Optional manifest arrays are `ui-analogue` and `expected-dirty` (only user-accepted paths). Both `file` and `read` evidence are required as for ordinary CLI use; `ui-analogue` may provide evidence. Do not mix path flags with manifest lists; no ticket/kind, wildcards, directories, guessed paths or authorization in the JSON. Do not automate widening scope from search results. The same normalizer, path checks, prior-scope retention, baseline, dirty checks, evidence hashing and receipt apply. Pass the manifest through stdin; no temporary manifest files, shell redirection or external scratch writes. The local gate stores its ticket under the ignored repository .mg-codex-state directory. The state directory is not an allowed source-edit path.

If Codex's hook supplies a ticket, include `--ticket <ticket>`. Use `--kind other` for non-Angular. Include `--ui-analogue <path>` for actual UI analogue, or describe why no credible analogue exists in the task notes; use `--expected-dirty <exact-path>` only when explicitly accepted by the user. The command records existing evidence file hashes and exact scope, not semantic proof or permission. For a necessary new path within the same outcome, repeat preflight with the complete original scope plus that path and concrete evidence; never add a new functional goal. Hook denies apply_patch outside registered paths and rejects recognized reserved operations. Do not bypass hook via shell, alternative tool, agent or script. If no hook is supported/trusted, still use explicit preflight and verification ticket. Use node scripts/mg-quality-gate.mjs doctor for actual state/installation diagnostics and --ticket <ticket> for observed hook markers. Never bypass approvals or edit marker/receipt JSON.

If unable to establish facts, report BLOCKED with one concrete missing input/handoff. A path existing or grep matching is not a substitute for reading and understanding it.

Before registering scope, prove the task is a single reviewable outcome. If independent outcomes or major legacy debt require broader work, report SPLIT REQUIRED to PO. At every major checkpoint run node scripts/mg-quality-gate.mjs structure --ticket <ticket>; violations require correction in scope before proceeding.

Use the AGENTS.md SRP definition before scope approval: inspect independent reasons to change and ownership for the whole file. 301+ production LOC means BLOCKED, RECHECK SRP REQUIRED; stop feature additions, complete the documented recheck or ask PO for a bounded repair/split. A structure PASS confirms only the mechanical criteria.
