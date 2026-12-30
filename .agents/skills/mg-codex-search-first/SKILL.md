---
name: mg-codex-search-first
description: "Find source ownership and trace change impact before any new or changed code or translation."
---

# Search First / Change Impact

Search the actual repository by responsibility and name. Inspect complete
candidate owners, imports, references, callers and current package/lock/API.
Include services, facades, state, contracts/types, validators, utils, shared
UI, global styles and translations. Decide KEEP/REUSE/CHANGE/REMOVE for
existing and proposed symbols using root architecture gate. Add only when no
existing owner can perform the same responsibility; give exact paths and
consumers. No forwarding wrappers or parallel DTOs.

Trace providers and consumers, renamed/deleted references, route/config wiring,
state ownership, i18n accessors, RPC/Edge and SSR effects where relevant. Check
whether validation is form integration, a reusable validation primitive or
domain invariant (name/place accordingly); search core validations and
existing domain/utils before creating one. Verify full consumer graph, not
just touched snippets. A changed public contract invokes Contract First.

After edits reconcile actual paths and used/removed symbols with intended
impact. If an authoritative input or larger decision is missing, stop.
Use external official docs only for a real missing/version-sensitive API;
no automatic download/install/execute of arbitrary tools. For translations
use i18n's distinct ownership procedure.
