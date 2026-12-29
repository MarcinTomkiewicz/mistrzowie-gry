---
name: mg-codex-review-repair
description: "Repair only a current package following an independent MG Reviewer comment or DO ZMIANY / DO USUNIĘCIA list. Not a new epic or autonomous review."
---

# MG Review Repair

Treat Comment for Codex as a closed, exact correction list, not a new task. Read root/local AGENTS.md, the latest working tree and the actual source, not a stale diff. Apply gateguard with the expected existing dirty paths; do not overwrite unrelated changes.

- Map each correction to the exact file, symbol, template and expected resulting behavior. Accepted items stay accepted unless a hard project rule in the same scope fails.
- If a referenced object no longer exists or an authoritative contract is missing, identify the real blocker. Do not invent a substitute or silently broaden scope.
- Remove the cause, replaced paths and redundant workarounds. Correct concrete debt in touched files; if that requires a larger scope, request a bounded PO decision. Apply mg-codex-i18n and Search First before changing translations, including cleanup of duplicate keys in touched dictionaries. Use existing architecture and UI analogues. Apply focused regression only to genuine defects per project policy.
- Review all changed production files and affected direct consumers. Apply formatter/lint only to authorized changed paths, then run verification on the final state.
- Return the one fixed AGENTS.md report, not a second review report. Never grant ACCEPT, commit, stage or push; independent acceptance belongs to the separate Reviewer and Marcin.

Architecture & removal gate applies to every touched file including unchanged legacy content: evidence-led deletion first, real responsibility split second. Any production file over 300 LOC or local type/interface/enum declaration blocks completion; test LOC exception only. No added wrapper that retains superseded code.

Classify each remaining oversized production path as BLOCKED, RECHECK SRP REQUIRED. Recheck every member/section, consumer, change reason and owner according to AGENTS.md; remove/reuse before decomposing. Supply the recheck evidence even when the path is reduced below the limit; the count is not evidence of SRP.
