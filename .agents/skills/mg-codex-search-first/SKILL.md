---
name: mg-codex-search-first
description: "Search existing MG symbols, abstractions, UI patterns and dependencies before creating a helper, new type, component, service, package, translation key or integration."
---

# MG Search First

Work repository-first; read current package/lock, source imports, caller graph and actual feature conventions. Search for name and responsibility (not just filenames). Inspect candidate owner plus its callers and alternatives.

Decide: reuse existing; extend the existing owner; or add the smallest genuinely distinct responsibility with evidence why reuse is wrong. Record actual paths/symbols and intended consumer. Do not wrap a function only to hide it, duplicate a facade/store/read service, invent shadow DTOs, use a fallback, or add an external dependency because it looks convenient.

External research is appropriate only for a real missing capability or version-sensitive API. Prefer official docs for installed versions. Never download, install, or execute arbitrary packages or new MCP tools as a side effect of discovery. If a dependency is necessary outside scope, stop with the exact proposal.
 
Treat translations and their typed accessors as reuse candidates, not incidental strings. Apply mg-codex-i18n before adding/moving any i18n key: search values and concepts across the full current dictionaries including common groups, inspect the real consumer/owner, and decide shared generic vs shared domain vs unique feature by meaning and plausible reuse, not current namespace or consumer count. Correct existing violations in touched resources; retain legitimate distinct meanings/forms and exact approved copy. No unrelated feature-dictionary imports for generic labels.

Before addition, inspect the full existing owner and consumers; ledger KEEP/REUSE/CHANGE/REMOVE for all affected members including legacy. Reuse or replace and remove, not parallel code paths. Local type/interface/enum declarations cannot be added or retained in touched implementation files; use existing canonical declaration owners.

For the AGENTS.md mandatory SRP recheck, search for independent reasons to change and actual owners, not arbitrary candidates for extracting lines. Eliminate superseded implementations first and retain alternatives only with concrete consumer/requirement evidence.
