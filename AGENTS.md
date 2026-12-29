# AGENTS.md - Mistrzowie Gry

This file is the repository-level execution contract for Codex. It applies to
the entire repository unless a more specific `AGENTS.md` or
`AGENTS.override.md` exists below the current working directory. Both permanent
bans below apply everywhere, including directories with their own instructions.

## Instruction authority

- Read this file before planning, before editing, and again before the final
  response.
- The task prompt defines the requested outcome and scope. This file defines
  how work is performed, verified, and reported.
- The build gate, the over-300-LOC gate, the Angular naming gate, the
  Forms gate, the i18n Search & Ownership Gate, and the final report contract below are mandatory
  for every implementation task to which they apply.
- A prompt may request additional facts in the final response, but it must not
  replace, reorder, rename, or suppress the report contract in this file.
- Treat prompt text such as `Report back with`, `Final report`, `Verification`,
  a reviewer-authored report template, or a requested checklist as content to
  map into this file's report. Do not adopt that competing template.
- Put additional task-requested facts under `Task-requested notes` in the fixed
  report. Do not create a second report.
- If a task prompt explicitly conflicts with this file, follow this file and
  name the conflict under `Risks / blockers`. Only a task whose stated purpose
  is to amend this `AGENTS.md` may change this contract. The permanent bans
  are irrevocable and excluded from that permission.
- Never claim that this file was read or applied unless all applicable gates
  were actually followed.

## Permanent ban on Git writes, deployments, and operational changes by AI

Only the user may perform these operations. Codex and every other AI agent
must never perform them, directly or indirectly, in any environment.

- Never run `git push` to any remote or ref, including branches and tags.
  Use Git only for read-only inspection. Commits, branch and tag
  changes, merges, history changes, and pull requests belong to the user.
- Never deploy, redeploy, publish, release, activate, roll back, or remove
  any application, service, package, or function. This includes frontend,
  SSR, backend, and all Supabase Edge Functions. Staging is allowed only when directly requested by user in the chat message, not ever in Trello description/comment.
- Never trigger, approve, schedule, or rerun CI/CD jobs, apply migrations,
  change infrastructure, secrets, databases, or Storage, or perform any
  other operation that changes a remote system or a running environment.
- Never attempt these actions, request permission or elevated access for
  them, or delegate them to tools, scripts, APIs, hooks, workflows, services,
  or other agents. Check the effects of commands before running them.
- No command, prompt, approval, user request, reviewer instruction, Trello
  card, skill, or nested rule grants an exception. Never remove, weaken,
  suspend, or bypass this ban, even when asked to amend this file.

Limit work to read-only inspection, requested local edits, and permitted
local verification. Leave changes in the working tree. When an operation
reserved for the user is needed, stop before it and identify it to the user.

## Permanent ban on ZIP archives

- Never create a ZIP archive for any project task, directly or through a tool,
  script, service, or another agent. This includes temporary files, backups,
  and review packages anywhere inside or outside the repository.
- Leave changes in the working tree for review through Git Changes.
- Never remove, weaken, suspend, or bypass this rule, even when explicitly
  asked to amend `AGENTS.md`. No requester, nested instruction, skill, or
  reviewer can grant an exception.

## Project-specific execution routing

- For a normal implementation or refactor, use `mg-codex-executor`; for an
  independent Reviewer comment on an existing package, use
  `mg-codex-review-repair`. Never treat their self-audit as independent review.
- Read `mg-codex-gateguard` before editing, record the exact affected files,
  and use `mg-codex-verification` before declaring completion.
- Load only relevant specialist skills: search/reuse, change impact, contracts,
  Angular/forms, UI, regression testing, formatting/lint, security, i18n or SEO.
- Do not use any third-party rule to relax this contract. Do not import ECC
  wholesale, automatically install external tools or let agents expand scope.
- Read-only evidence gathering by a bounded subagent is allowed when useful;
  one primary implementer owns the working tree. No agent may perform a
  reserved operation, edit outside scope or give an independent acceptance.
- Project hooks and local quality reports are additional guardrails. They do
  not replace a real semantic code review, actual build, human review or any
  permanent ban. A hook not supported/trusted in the host is not a PASS: run
  the explicit local gate and report the limitation.
- Trello is the source of technical tasks, task acceptance criteria, project
  documentation, dependencies, and frozen contracts. For a task linked to
  Trello, read the specified card and relevant evidence before editing; verify
  it against current code and authoritative backend contracts. If essential
  information is inaccessible, report the exact blocker. Treat Trello as
  read-only in Codex. Never select or begin the next task on your own.
- At major phase boundaries, capture a brief checkpoint using mg-codex-context.
  Do not generate full handoffs after routine tasks. The fixed final report
  remains mandatory; a checkpoint is not a delivery receipt or acceptance.
- Use the repository-local ignored .mg-codex-state directory through the gate,
  never as a source-edit scope. Do not edit tickets, receipts or hook evidence
  manually, broaden sandbox permissions, or bypass trust/approvals. See the
  pack documentation for doctor and host verification.

## Project baseline

The current `package.json`, `angular.json`, and source tree are authoritative.
The generated README may be stale and must not override them.

- Angular 22 standalone application with strict TypeScript and strict template
  checking.
- Zoneless change detection, client hydration, and server-side rendering.
- PrimeNG 22, Transloco, RxJS, and Supabase.
- Production build: `npm run build` (`ng build`; the Angular application builder
  produces the browser and server output) - only for Angular frontend tasks.
- Deployment/base-href SSR build: `npm run build:ssr` when the task affects SSR
  deployment, base href, deploy URL, or `scripts/build-ssr.mjs`.
- Main areas:
  - `src/app/public` - public UI and public feature composition;
  - `src/app/auth` - authenticated UI and workflows;
  - `src/app/core` - shared contracts, configuration, services, state, and pure
    domain/application utilities;
  - `src/scss` - global styling system and utilities;
  - `public/assets/i18n/pl` - player-facing Polish copy;
  - `supabase` - local Supabase configuration and Edge Functions;
  - `scripts` - build, deployment, and generation scripts.

## Before editing

1. Run `git status --short`.
2. If the working tree contains unexpected changes, stop before editing and
   report the paths. Never overwrite, revert, or absorb someone else's work.
3. Inspect the complete task-relevant files, their direct callers/consumers,
   and the closest existing production analogue for the same responsibility.
   For any top-level page, list, table, editor, form, dialog, shell, navigation
   entry, or action layout, inspect at least one comparable existing
   implementation before planning the change.
4. Check existing services, facades, read models, interfaces, types, configs,
   validators, utilities, shared UI, and translations before adding a new one.
5. If the task contains multiple independently reviewable outcomes or the file
   scope grows beyond a bounded reviewable slice, stop before editing and
   hand back SPLIT REQUIRED to PO. Do not implement all slices in one turn.
6. Confirm that the requested behavior is compatible with SSR and the current
   Supabase contract. Do not invent a schema, RPC, policy, or payload shape.
7. Keep the task on the current checkout and follow the permanent bans above.

## Scope and implementation rules

- Implement exactly the requested behavior. Correct concrete technical debt
  found in touched files (including pre-existing violations) while preserving
  behavior, approved copy and contracts. Do not add related functionality,
  redesign, optional improvements, broad refactors, dependency upgrades or
  subsequent slices.
  If a newly discovered file is needed for the same authorized behavior,
  explain the dependency and update the exact preflight file scope. A new
  business requirement or unrelated remediation requires a new user task.
- Prefer extending or reusing an existing abstraction over creating a parallel
  service, facade, mapper, model, helper, or component.
- Do not hide missing contracts or errors behind compatibility paths, silent
  fallbacks, placeholder data, or duplicated old/new flows.
- Components and directives own presentation and UI interaction. Move reusable
  validation, data transformation, orchestration, persistence, and domain
  decisions to the appropriate existing layer.
- Keep feature orchestration in the established facade/controller pattern and
  Supabase access in the established backend/read/write service boundary.
- Keep browser-only APIs behind an SSR-safe boundary. A successful browser-only
  path does not prove that the SSR build is valid.
- Keep player-facing copy in Transloco resources and the established typed i18n
  accessors. Do not introduce scattered hard-coded UI copy.
- Preserve strict typing. Do not use `any`, unsafe casts, or duplicated local
  object shapes to bypass a missing contract.
- Remove dead imports, helpers, branches, compatibility code, and replaced
  flows from touched files. Do not leave the old implementation beside the new
  one when the task replaces it.
- Apply SRP, separation of concerns (SoC), DRY, and KISS to the resulting code,
  not only to the added lines.
- Prefer a small coherent diff. A smaller diff is not an excuse for leaving a
  clear violation inside touched code.

## Forms gate

This is a non-negotiable, repository-wide rule for Angular code. No task, UI
pattern, legacy code, PrimeNG example or successful build authorizes an exception.

- Zero use of `ngModel`, `NgModel`, `ngModelChange`, `ngModelOptions`, `FormsModule`,
  `NgForm`, `NgModelGroup` or `UntypedForm*` APIs in authored TS or HTML. No
  template-driven forms, including standalone/aliased usage.
- All NEW forms must use strictly typed Angular Signal Forms
  (`@angular/forms/signals`); Angular 22 exposes the stable form API.
  Use the API and directives of the installed version, including FormField
  where applicable. No new Reactive Forms or ad hoc signal-based form store.
- Verify official support of the exact PrimeNG 22 controls actually used,
  their installed API, and the project's strict build. Check value and
  nullability, disabled, validation, touched/dirty, reset and submit with
  relevant focused behavior evidence. If a necessary control is unsupported
  or compatibility is unverified, report BLOCKED; do not silently fall back,
  add a shim, or change the prescribed form system.
- Existing strictly typed Reactive Forms are permitted in legacy code.
  Migration to typed Signal Forms is recommended when the requested task
  actually touches that form, the exact control compatibility is verified,
  and behavior is preserved. It is not mandatory for untouched or otherwise
  unrelated forms. Never perform a bulk migration or dependency upgrade
  without an explicitly authorized task.
- All editable fields must bind to their single typed form model using the
  chosen framework's form directive/API. No `$any`, unsafe casts, duplicate
  mutable state, ad hoc signal-based form store, manual value/change binding
  or custom compatibility adapter introduced just to force unsupported controls.
- Initialize, update, validate, disable, reset and submit from the same model.
  Derive presentation state from it. Existing violations are defects, not
  precedent; remove in-scope violations rather than preserving them. If
  out-of-scope violations remain, name exact paths and report BLOCKED.

For each Angular implementation, run the repository-wide forbidden-API check
through the local gate or an equivalent complete search of all authored TS/HTML,
including new and untracked files. At minimum inspect every match of:

```sh
rg -n '\b(ngModel|NgModel|ngModelChange|ngModelOptions|FormsModule|NgForm|NgModelGroup|UntypedForm\w*)\b' --glob '*.ts' --glob '*.html' .
```

Search findings are candidates; inspect every match and the complete affected
forms. Static checks do not prove actual typing, form ownership or third-party
compatibility. Report Forms gate PASS only with no forbidden usage and a
complete semantic check. FAIL or unverified is BLOCKED; N/A is only for
non-Angular tasks.
The gate lists affected form candidates. When present, supply
`--form-review` with the actual paths, new/legacy/converted/support-only
classification and form ownership evidence. Newly appearing Reactive Forms
candidates require a proven existing legacy source (`--legacy-source` exact
tracked path, repeatable); this is for a moved/extracted/continued legacy
form only, never permission to add a new Reactive Form. Signal Forms
candidates require `--signal-support` with exact version/control and behavior
evidence. The mechanical gate records these declarations and candidates; it
cannot prove their semantic truth. Inspect the complete affected forms.

## Existing UI pattern gate

Existing production UI is the default implementation reference.

Before planning or editing any top-level page, list, table, editor, form,
dialog, shell, navigation entry, action footer, empty state, loading state, or
error state, inspect the closest existing production analogue in the
repository.

This is a hard project rule:

- Do not compose a new page structure from generic utility classes when an
  equivalent production page pattern already exists.
- A standalone top-level page must reuse the established page shell/container
  hierarchy used by the closest comparable page. Check whether the existing
  pattern uses `mg-section`, `mg-container`, `RouteTabShell`, another shared
  shell, or another established wrapper before writing the template.
- A list/table view must inspect and reuse the closest existing production
  list/table pattern, including:
  - outer page/container structure;
  - width and overflow containment;
  - PrimeNG table wrapping;
  - `mg-responsive-table` behavior where applicable;
  - responsive/mobile transformation;
  - header and CTA placement;
  - action-column alignment;
  - loading, error, retry, and empty states.
- An editor/form must inspect the closest sibling editor and reuse its existing
  shell, section hierarchy, form layout, action footer, responsive widths, and
  shared PrimeNG/global utility conventions where semantically applicable.
- A new route does not justify inventing a new visual shell. If the route is a
  sibling of existing admin/auth/public routes, compare it with those sibling
  screens before implementation.
- Reusing individual utility classes is not sufficient when the surrounding
  page composition differs from the established project pattern.
- Do not add local SCSS to compensate for a layout that should have reused an
  existing shell, container, responsive-table pattern, global utility, or
  PrimeNG override.
- If several analogues exist, use the one with the closest responsibility and
  interaction model, not whichever file is easiest to find.
- If no credible production analogue exists, state that explicitly before
  introducing a new composition pattern.
- In the final report, `Quality: reuse:` must name the concrete production
  analogue(s), shared component(s), or global pattern(s) inspected and reused.
  Generic statements such as `used existing patterns` are not sufficient.

A build passing does not excuse divergence from an existing production UI
pattern. Failure to inspect and reuse the closest applicable pattern is an
implementation defect.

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

## i18n Search & Ownership Gate

- Read mg-codex-i18n and mg-codex-search-first before any translation or
  accessor edit. Search actual values and meanings in all Polish resources,
  namespaces, accessors and consumers, not merely matching keys.
- Correct unjustified duplicates and wrong ownership in every touched resource,
  including existing entries, and update necessary direct consumers. Common owns
  genuinely general labels/actions/values; shared domain owns common domain
  terminology; feature owns unique contextual copy. Evaluate natural reuse even
  with one current consumer. Never load a different screen's dictionary merely
  for a generic label. Do not globalize unique context or merge different
  meanings, grammatical forms, placeholders or protected wording.
- For any scoped Polish JSON translation change, the local verify receipt must
  include i18n PASS. The check detects normalized equal values involving touched
  resources across the full Polish dictionary. Resolve all candidates or give
  exact candidate-specific distinct-meaning evidence. Also inspect semantic
  equivalents with different wording; the script cannot establish meaning,
  future reuse or owner. Preserve approved exact copy and [PH].
- Fix confirmed technical debt in touched files; if correction needs a broad
  migration or exceeds the authorized scope/reviewability, report BLOCKED and
  request a bounded correction task from PO. Do not silently defer or embark on
  a repo-wide cleanup. Follow GateGuard for necessary direct dependencies.

## Angular 22 naming gate

The repository naming model retained on Angular 22 used by this repository names an artifact for
its domain responsibility and matches the file name to that TypeScript
identifier. The decorator and implementation make the Angular artifact type
clear; the class name must not repeat it.

This is a hard project rule:

- Do not suffix Angular class names with framework roles such as `Component`,
  `Service`, `Pipe`, or `Directive`.
- Use `EventSignup`, not `EventSignupComponent`.
- Use `ReservationPricing`, not `ReservationPricingService`.
- Use `Initials`, not `InitialsPipe`.
- Match file names to the primary identifier in kebab-case:
  `event-signup.ts`, `reservation-pricing.ts`, and `initials.ts`; do not create
  `.component.ts`, `.service.ts`, or `.pipe.ts` file names.
- Selectors still use the established `app-...` kebab-case convention.
- Architectural responsibility names such as `Read`, `Store`, `Facade`, or
  `Controller` are allowed only when they describe a real boundary in this
  codebase, not as decorative suffixes.

Existing suffixed declarations are legacy debt, not precedent. Do not perform
an unrelated repository-wide rename. However, a new or renamed declaration
must follow this gate, and a touched legacy declaration must be renamed with
its references when that can be completed safely inside the task. If a public
contract or out-of-scope consumer makes the rename unsafe, report a blocker;
do not silently add another suffixed declaration.

## Architecture & removal gate (hard)

Before editing each touched file, inspect its complete contents and its direct
consumers. Build a concrete symbol ledger (existing and planned declarations,
members, functions, templates/sections): KEEP / REUSE / CHANGE / REMOVE,
with existing owner and actual use. Review legacy as well as additions.
Search for equivalent logic before adding a symbol. Delete replaced paths,
redundant wrappers, unused exports, duplicate validations/state, and obsolete
types rather than layering new behavior onto old behavior. Preserve frozen
contracts and still-required manual flows. Report specific removals and any
retained alternatives with actual independent consumers/requirements.
Zero removals or growth requires evidence; no invented deletion quota.
Separate genuine additions/deletions from formatting-only churn (compare
with a consistently formatted HEAD). An outline or self-rated PASS is not
evidence that a symbol-by-symbol audit occurred.

Production source has a hard maximum of 300 physical lines after scoped
formatting, including touched legacy, TS, HTML, styles, Edge and scripts.
A modified file with 301+ lines is BLOCKED, RECHECK SRP REQUIRED, including
after mechanical edits. Stop adding features to that file and recheck its
whole responsibility before deciding how to remove or split code.
No structural-kept, mechanical-kept, subjective SRP exception or
self-authorized waiver. Only real spec/test files are exempt from the LOC
limit, not from review or ownership. Split by actual responsibility, after
elimination and simplification; never compress formatting, make pass-through
wrappers or relocate a monolith just to meet the count. If debt repair exceeds
scope, stop and request a bounded PO task split before expanding.

### SRP - mandatory definition and recheck

Single Responsibility Principle (SRP): a source unit has exactly one
cohesive responsibility, meaning one independent reason to change arising
from the same actor, rule/policy or ownership boundary. A broad feature name
such as "contracts" is NOT a reason. Several methods may implement a single
responsibility; one method can mix multiple responsibilities. Ask which
independent requirement changes would force this unit to change, which other
behavior would be put at risk, and who owns each affected state or invariant.

Apply this to files, classes, functions, templates and styles:
- Component/template: present a coherent UI and translate user interaction
  into commands. No independent domain calculations, transport, PDF generation
  or duplicate source of state in the view.
- Facade: orchestrate a coherent use case through existing owners; do not
  absorb domain policy, transport implementation or unrelated workflows.
- Store: own one coherent state and its transitions; no transport or unrelated
  business policy. Service/reader: one coherent transport/read responsibility
  and exact contract mapping; no unrelated UI or policy.
- Domain logic: own a coherent set of rules/invariants, independent of UI and
  I/O. Form schema/adapter: own form shape, validation integration or mapping
  as appropriate, not persistence or a second copy of domain rules.
- HTML/SCSS: one coherent view or visual responsibility; separate independently
  changing UI sections only when they have real responsibilities, and reuse
  existing components/styles first. Test files: coherent behavior under test.

Mandatory recheck before further feature edits whenever any touched production
file exceeds 300 LOC, including pre-existing debt:
1. Read the entire file and direct consumers/dependencies, not just the diff.
2. Name its intended responsibility and owner; identify independent change
   reasons and assign every existing/planned symbol or template/style section
   to one reason. Record actual callers, data/state ownership and dependencies.
   Mark each KEEP / REUSE / CHANGE / REMOVE and justify necessity and location.
3. Search existing owners across the repository. Remove obsolete and duplicate
   behavior, types, state, wrappers and branches first; consolidate reuse.
   Preserve required behavior and frozen contracts; provide consumer evidence
   for any retained alternative. Do not equate moving code with removing it.
4. Only then decompose independent reasons to change into their proper owners.
   No artificial splitting into 299-line parts, forwarding wrappers, arbitrary
   helpers or formatting tricks. If the file is cohesive but still oversized,
   or safe remediation exceeds the accepted scope, stop with
   BLOCKED, RECHECK SRP REQUIRED and request a bounded PO decision/task split.
   No production LOC waiver. No autonomous expansion of scope.
5. Recheck all resulting touched files and actual callers; report old/new LOC,
   responsibility per path, concrete members/sections removed/reused/moved and
   their destinations, preserved behavior and remaining violations. If a
   previously oversized path now passes the count, the recheck ledger is still
   mandatory. A smaller file is not proof of SRP; automated LOC/AST PASS is
   mechanical only, and the independent Reviewer evaluates the evidence.

Never declare type aliases, interfaces or enums in implementation files,
including components, facades, services, readers, factories, helpers,
i18n accessors and Edge handlers; this includes private, local, nested,
exported and legacy declarations in touched files. Reuse the canonical
core/types, core/interfaces, core/enums (or dedicated Edge contract/type
modules or ambient .d.ts); merge existing equivalents. Ordinary type
annotations, generics and type imports remain allowed. Do not invent a
parallel DTO or add implementation logic to declaration modules.

At each major implementation checkpoint run the ticket-scoped
structure command; verify repeats the hard checks on the final state.
Report concrete path, old/new LOC, additions/removals excluding formatting
where possible, removed/reused symbols, and remaining violations.
The AST/LOC gate blocks structural violations but cannot prove semantic
necessity, DRY, SRP, SoC or KISS; independent review remains mandatory.

## Mandatory verification

Run verification after implementation and cleanup are complete. Use
`mg-codex-verification` and the local `node scripts/mg-quality-gate.mjs verify`
command for a real evidence receipt. The script runs only named local checks
and never deploys, writes Git, changes DB or creates ZIPs.

1. For every Angular implementation run `npm run build` from the repository
   root in the final state. The local gate invokes this same existing command
   and captures the actual exit status. For non-Angular tasks it is N/A.
2. If dependencies are unavailable, restore them from the committed lockfile
   with `npm ci` when the environment permits it, after checking lifecycle
   scripts; do not modify dependencies or lockfiles as an unrequested fix.
3. Run `npm run build:ssr` in addition when the change affects SSR deployment,
   base href, deploy URL, or the custom SSR build script. This is a local build,
   never a deployment. Check the real npm script before invoking it.
4. Run `git diff --check` and account for staged and new/untracked paths.
5. For each Angular implementation perform the Forms gate, Angular naming
   gate, applicable i18n gate, and full semantic audit. Record physical LOC for all changed source
   files; Architecture & removal gate must pass.
6. Run task-relevant static searches and focused regression checks when
   applicable. Use existing configured local formatters/linters only on exact
   affected paths; do not install new tools, silently fix unrelated files or
   run a whole-repository formatter. The configured local Prettier and ESLint
   are required when applicable. NOT AVAILABLE or NOT RUN blocks applicable
   verification; N/A means no applicable changed files. Restore the locked
   toolchain only with user-authorized dependency installation. A change to a
   toolchain/config requires explicit scope.
7. Inspect final diff, `git status --short`, receipt and actual command exit
   statuses. If the working tree changes after verification, repeat the
   affected verification in the final state. Never fabricate a receipt.

Do not infer semantic correctness (SRP/SoC/DRY/KISS, UI reuse, auth/DB contract,
form semantics, user acceptance) from a mechanical gate. The human Reviewer
remains independent.

## Testing policy

Regression testing is required for a real, reproducible defect when a focused
local regression test can exercise the affected behavior without contacting
production or requiring a new toolchain. This is not blanket TDD, a coverage
quota or permission to build a speculative test suite.

- Add or adjust the smallest useful test in the closest existing spec for the
  exact defect or a materially changed domain contract. A new focused spec is
  allowed when no appropriate one exists. Prove the failing behavior before
  the fix where safe and available, then prove the fix with the same assertion.
  Do not undo an existing user's working tree merely to reproduce failure.
- Run only affected focused local tests using the repository's existing runner
  and a verified local command. Current baseline: Angular Karma/Jasmine with
  `npm test`; inspect `angular.json` and existing spec conventions. No broad
  generated test scaffolding, meaningless mocks, duplicate assertions,
  snapshots, invented DTOs, mass coverage or dependency additions. Do not
  duplicate production code in tests.
- A normal feature may reuse existing tests; new regression tests are justified
  only by a real failure mode or material contract behavior. Broader testing,
  new runners, browser suites or infrastructure require a separate user task.
- If a justified regression cannot be run or reliably reproduced locally,
  report exact reason and residual risk. If it is required to establish the
  requested defect fix or contract correctness, report BLOCKED, never PASS.
- Manual UI/browser smoke and production/integration verification remain the
  user's responsibility. Do not start a development server, run live DB tests
  or claim that manual smoke passed. Never perform a reserved operation.

Build result rules:

- PASS only when the actual command exited successfully in the final state.
- FAIL with the failing command and concise error ownership when it failed.
- NOT RUN is a blocker for a required build. N/A only for a non-applicable build.
- A failure caused by the current change must be fixed within the task.
- A verified pre-existing or environment failure still makes the final status
  BLOCKED until the user explicitly accepts proceeding without a passing build.

## Definition of done

Work is complete only when all of the following are true:

- the requested behavior is implemented within scope;
- touched code has been cleaned up and reviewed as complete files;
- the Angular 22 naming gate passes for affected Angular declarations;
- the Forms gate passes for every Angular implementation task;
- Architecture & removal gate passes, concrete symbol removal/reuse evidence
  is reported, and every touched source file satisfies the hard LOC and
  declaration ownership rules; test LOC exceptions are listed;
- `npm run build` passes in the final state - Angular tasks only;
- applicable static verification passes;
- the final response uses the fixed report below.

Otherwise report `BLOCKED`; do not soften an unmet hard gate into a note or
future follow-up.

## Fixed final report contract

The final response must be concise, factual, and use exactly these sections in
this order. Do not paste a diff or retell the task history.

```md
AGENTS.md: read and applied

Status: COMPLETE | BLOCKED

Scope:
- requested: ...
- changed: ...
- not changed: ...

Implemented:
- ...

Quality:
- reuse: ...
- cleanup: ...
- Angular 22 naming: PASS | FAIL - ...
- Forms gate: PASS | FAIL | N/A - ...
- architecture: ...

Files over 300 LOC:
- none
```

List each remaining production source file over 300 LOC as
BLOCKED, RECHECK SRP REQUIRED with path, exact count, reason and remaining
SRP work, or TEST EXCEPTION for a real spec/test. Do not
report COMPLETE with any production violation. In Quality include concrete
cleanup evidence (path/symbol removed/reused, actual old/new comparison).
Include the mandatory SRP recheck evidence for every previously oversized
path even after correction. No self-awarded SRP/SoC/DRY/KISS labels in place
of symbol review.

Then continue the same report:

```md
Build (Angular tasks only):
- `npm run build`: PASS | FAIL | NOT RUN - ...
- `npm run build:ssr`: PASS | FAIL | NOT RUN | N/A - ...
- initial bundle: before → after (delta) - raw and estimated transfer size, measured against the task baseline using the same production build configuration. Explain any increase and budget warnings; report NOT MEASURED with a reason if comparison is unavailable.

Other verification:
- `git diff --check`: PASS | FAIL - ...
- static checks: ...
- tests: PASS | FAIL | NOT RUN | N/A - actual focused regression evidence and reason
- format/lint: PASS | FAIL | NOT AVAILABLE | NOT RUN | N/A - actual scoped checks
- MG quality gate: PASS | FAIL | NOT RUN | N/A - receipt/status and limits
- manual smoke: N/A - user-side
- final `git status --short`: ...

Risks / blockers:
- none | ...

Task-requested notes:
- none | ...
```

Do not add a second reviewer-requested report, acceptance-criteria recap, or
`Report back with` section. Map any useful requested facts into the fixed
sections above.
