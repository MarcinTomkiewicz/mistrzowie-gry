---
name: mg-codex-i18n
description: "Change or move MG Transloco keys, UI copy, labels/error messages or translation accessors without changing unapproved or protected text."
---

# MG Copy and i18n

Use current typed Transloco accessors and actual consumers. Validate changed
JSON and key references. Apply the copy approval and punctuation rules below;
no translation engines, autofill or invented terminology.

## Search & Ownership Gate - before edit and again before delivery

1. Read all keys in every affected resource, not just added lines. Search across the complete current Polish dictionary for matching values (normalize [PH], case, NFC and whitespace for comparison only), and for meaningful equivalents, paraphrases, inflections and analogous concepts. Inspect typed accessors and actual consumers. Treat an already existing concept as reuse-first regardless of key name or screen.
2. Choose the canonical owner per concept: generic reusable action, label, CTA, message or value belongs to the appropriate shared common group; terminology shared by real domain consumers belongs to that domain; feature-specific contextual wording belongs locally. Judge natural future reuse even for a single current consumer, without speculative abstractions. Do not import an unrelated feature dictionary for individual words. Check duplicates across groups inside common too.
3. Correct unnecessary keys/incorrect ownership in the touched resources, including old entries; remove replaced keys and update exact required consumers/accessors after checking the complete caller graph. Different meaning, grammatical form, placeholder contract or protected wording may justify distinct keys even with identical surface strings; preserve approved values and [PH], do not alter wording as a dedup shortcut. Never delete an apparently unused dynamic key without proof. If repair needs a broad change, stop for PO scope/split; no global refactor or silent deferral.
4. Before finalizing, repeat search and ownership review against the final tree. For changed Polish resources use the local verify i18n checks and give --i18n-review concrete evidence (resource/key groups, existing candidates, consumers and ownership decisions). Any unresolved normalized-value match involving touched resources blocks delivery. Only genuinely distinct meanings/forms/placeholder or protected-copy requirements may be declared via exact --i18n-distinct candidate ID and paired --i18n-reason naming both actual consumer contexts and why canonical reuse would be incorrect. No blanket exceptions, no alias for duplicates. Disclose all evidence in the existing report; independent Reviewer checks it. Different-wording semantic duplicates and ownership are manual checks, not proven by a mechanical PASS.

## User-visible punctuation gate

For Polish user-visible UI copy authored or modified in this repository, use
the ASCII hyphen:

`-`

Do not introduce:

`–` en dash

or:

`—` em dash

Use ordinary straight ASCII double quotes where quotation marks are required
for newly authored Polish copy. Preserve protected/approved source text.

This rule applies to user-visible text including:

- Transloco resources;
- labels;
- headings;
- descriptions;
- hints;
- validation messages;
- button copy;
- table copy;
- date and value ranges;
- textual separators rendered by templates.

When a touched user-visible string already contains an en dash or em dash and
the copy is not protected or explicitly approved in that exact form, normalize
that punctuation to the ASCII hyphen as part of the touched change.

Do not rewrite arbitrary user data, backend-provided values, imported content,
or protected/approved source text merely to apply this punctuation rule.

The Copy approval contract remains authoritative. If approved or protected
source copy explicitly contains an en dash or em dash, preserve it unless the
current task explicitly authorizes changing that exact copy.

## Copy approval contract

- `[PH]` marks only work-in-progress copy that the user has not approved.
- Copy without `[PH]` is approved. Do not add `[PH]` to it, restore an earlier
  placeholder, paraphrase it, or otherwise change its wording without an
  explicit instruction in the current task.
- An instruction may change approved copy only when it identifies the specific
  key or text and provides the replacement wording, or explicitly requires
  synchronization with a protected source.
- `docs/attachments/Kwestionariusz-osobowy-zleceniobiorcy (2).pdf` is the
  protected source for questionnaire section names, labels, HR/accounting
  terminology, contractor declaration copy, and substantive ordering unless a
  task states an explicit UX exception. Preserve source-derived copy literally;
  do not paraphrase it or mark it with `[PH]`.
- Refactoring i18n does not authorize wording changes. Moving a key between
  namespaces must preserve its value byte-for-byte unless the current task
  explicitly changes that copy.
- Do not introduce `[APPROVED]`, `[OK]`, or any other approval marker into
  rendered copy. Approval is represented by the absence of `[PH]`.
