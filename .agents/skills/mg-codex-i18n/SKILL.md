---
name: mg-codex-i18n
description: "Change or move MG Transloco keys, UI copy, labels/error messages or translation accessors without changing unapproved or protected text."
---

# MG Copy and i18n

Read root Copy approval and punctuation gates. Find each key in source resources and actual consumers. Use the existing typed accessor and namespace convention. Identify exact keys/values explicitly approved for change; move approved values byte-for-byte, preserve placeholders/markup/interpolations and protected source text. Do not paraphrase, add [PH] to approved copy, or replace a legitimate source merely because a UI is moved.

New or modified Polish copy uses ASCII hyphen and straight quotes except exact protected wording. Validate changed JSON parse and key/consumer references; avoid global rewrites, translation engines, autofill or invented terminology. The user owns approval. Flag unapproved proposed wording without quietly altering approved text.

## Search & Ownership Gate - before edit and again before delivery

1. Read all keys in every affected resource, not just added lines. Search across the complete current Polish dictionary for matching values (normalize [PH], case, NFC and whitespace for comparison only), and for meaningful equivalents, paraphrases, inflections and analogous concepts. Inspect typed accessors and actual consumers. Treat an already existing concept as reuse-first regardless of key name or screen.
2. Choose the canonical owner per concept: generic reusable action, label, CTA, message or value belongs to the appropriate shared common group; terminology shared by real domain consumers belongs to that domain; feature-specific contextual wording belongs locally. Judge natural future reuse even for a single current consumer, without speculative abstractions. Do not import an unrelated feature dictionary for individual words. Check duplicates across groups inside common too.
3. Correct unnecessary keys/incorrect ownership in the touched resources, including old entries; remove replaced keys and update exact required consumers/accessors after checking the complete caller graph. Different meaning, grammatical form, placeholder contract or protected wording may justify distinct keys even with identical surface strings; preserve approved values and [PH], do not alter wording as a dedup shortcut. Never delete an apparently unused dynamic key without proof. If repair needs a broad change, stop for PO scope/split; no global refactor or silent deferral.
4. Before finalizing, repeat search and ownership review against the final tree. For changed Polish resources use the local verify i18n checks and give --i18n-review concrete evidence (resource/key groups, existing candidates, consumers and ownership decisions). Any unresolved normalized-value match involving touched resources blocks delivery. Only genuinely distinct meanings/forms/placeholder or protected-copy requirements may be declared via exact --i18n-distinct candidate ID and paired --i18n-reason naming both actual consumer contexts and why canonical reuse would be incorrect. No blanket exceptions, no alias for duplicates. Disclose all evidence in the existing report; independent Reviewer checks it. Different-wording semantic duplicates and ownership are manual checks, not proven by a mechanical PASS.
