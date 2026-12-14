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
- The build gate, the over-300-LOC gate, the Angular naming gate, the typed
  Reactive Forms gate, and the final report contract below are mandatory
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

## Project baseline

The current `package.json`, `angular.json`, and source tree are authoritative.
The generated README may be stale and must not override them.

- Angular 21 standalone application with strict TypeScript and strict template
  checking.
- Zoneless change detection, client hydration, and server-side rendering.
- PrimeNG 21, Transloco, RxJS, and Supabase.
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
5. Confirm that the requested behavior is compatible with SSR and the current
   Supabase contract. Do not invent a schema, RPC, policy, or payload shape.
6. Keep the task on the current checkout and follow the permanent bans above.

## Scope and implementation rules

- Implement only the requested behavior and the cleanup required in touched
  code to make that behavior correct and maintainable.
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

## Typed Reactive Forms gate

This is a non-negotiable, repository-wide rule for Angular code. No task prompt,
nested instruction, existing UI pattern, PrimeNG example, legacy code, or
successful build authorizes an exception.

- Zero use of `ngModel`, `NgModel`, `ngModelChange`, or `ngModelOptions` in
  TypeScript or templates, including standalone usage and aliases.
- Zero imports, exports, or use of `FormsModule`. Template-driven forms,
  including `NgForm` and `NgModelGroup`, are forbidden.
- Use Angular typed Reactive Forms exclusively: `ReactiveFormsModule` and
  correctly typed `FormControl`, `FormGroup`, `FormArray`, or `FormRecord`.
  Typed `FormBuilder` APIs are allowed. Do not use any `UntypedForm*` API,
  `any`-based form types, or unsafe casts that defeat form typing.
- Every editable form field must be bound to its typed reactive control.
  Do not replace Reactive Forms with two-way bindings, writable signals,
  manual value/change bindings, or custom form-state mechanisms.
- The typed reactive form model is the single source of truth for form values,
  validation, disabled state, dirty/touched state, and submission data.
  Do not maintain a second mutable representation of the same form state in
  component fields, signals, stores, or model objects.
- Derive display state from the form. Initialize, update, and reset values
  through the reactive form APIs. Build submission payloads from the current
  form state. Reusable controls must integrate with the reactive form model
  rather than introduce a competing source of truth.
- Existing violations are defects, not precedent. Remove them from all
  in-scope affected code, including its templates and imports. Do not preserve
  a forbidden form mechanism for compatibility or reuse.
- If violations remain outside the authorized scope, identify their exact
  paths and report `BLOCKED`. Do not silently grandfather them or broaden the
  task into an unauthorized repository-wide refactor.

For every Angular implementation task, run a repository-wide static search of
authored Angular TypeScript and templates, including new/untracked source
files. At minimum, check for the forbidden APIs with:

```sh
rg -n '\b(ngModel|NgModel|ngModelChange|ngModelOptions|FormsModule|NgForm|NgModelGroup|UntypedFormBuilder|UntypedFormControl|UntypedFormGroup|UntypedFormArray)\b' --glob '*.ts' --glob '*.html' .
```

Inspect every match and the complete affected form implementations. Verify
actual control typing, bindings, and state ownership; the static search alone
does not prove compliance. The gate passes only when no forbidden usage remains
and the affected forms satisfy every rule above. A failed or unverified gate
requires `BLOCKED`, even when the build passes. Report `N/A` only for tasks that
do not involve Angular.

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

`-` em dash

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

## Angular 21 naming gate

The Angular 21-era naming model used by this repository names an artifact for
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

## Over-300-LOC quality gate

Before the final response, count physical lines in every source file created or
modified by the task. This includes TypeScript, Angular templates, styles,
scripts, Edge Functions, and mechanically adjusted existing specs. Static
assets and lockfiles are not source files. Generated or vendored source is
exempt from architectural splitting only when Codex did not edit it.

For every in-scope source file with more than 300 lines after the change:

1. List the exact path and final line count.
2. Classify the edit as `structural` or `mechanical-only`.
3. State the final decomposition decision: `kept`, `reduced`, or `split`.
4. Give one concrete reason for that decision.
5. Record the four verdicts compactly as
   `SRP/SoC/DRY/KISS: PASS/PASS/PASS/PASS`.

`mechanical-only` is allowed only when the file changed solely because of
imports, paths, referenced symbol names, or formatting required by a move or
rename. It is not allowed when control flow, data flow, public behavior,
template structure, responsibilities, or file ownership changed. For a
mechanical-only file, one report line is sufficient; state the mechanical
change and that no structural split was introduced.

For a structural edit, the compact report still needs one specific reason why
the remaining file is coherent above 300 lines. Add separate prose for an
individual principle only when it is `FAIL` or genuinely non-obvious. Do not
write four repetitive paragraphs merely to restate four `PASS` results.

Use a detailed multi-line explanation only when the file:

- was created above 300 lines;
- grew across the 300-line threshold;
- received a substantial structural change;
- has any `FAIL` verdict; or
- remains unsplit despite an obvious credible decomposition boundary.

`Legacy`, `works`, `build passes`, or `only a few lines changed` are not
sufficient reasons for keeping a structurally edited file above 300 lines.

If a structurally edited file above 300 lines cannot be defended against all
four principles, improve or split it before completion. Do not create
artificial one-line wrappers or indirection merely to lower the line count.
This gate does not authorize broad refactoring of mechanically edited or
untouched files outside the task.

If no in-scope file exceeds 300 lines, the report must say `none` explicitly.

## Mandatory verification

Run verification after the implementation and cleanup are complete.

1. Run `npm run build` from the repository root for every implementation task.
   This command is mandatory even if the prompt requests a different or shorter
   verification list.
2. If dependencies are unavailable, restore them from the committed lockfile
   with `npm ci` when the environment permits it, then run the build.
3. Run `npm run build:ssr` in addition to the standard build when the change
   affects SSR deployment, base href, deploy URL, or the custom SSR build
   script.
4. Run `git diff --check`.
5. Run task-relevant static architecture searches when they can confirm a move,
   rename, removal, or forbidden-pattern cleanup. Do not substitute them for
   the mandatory build.
6. For every Angular implementation task, perform the repository-wide
   forbidden-API search and form-state audit required by the Typed Reactive
   Forms gate. Fix all in-scope violations before completion.
7. Inspect the final diff and `git status --short` before reporting.

## Testing policy

Do not create, generate, expand, or rewrite tests as part of normal
implementation work. Do not run unit, integration, end-to-end, browser, or
snapshot test commands. This project does not treat generated tests as useful
evidence at the current stage.

- `npm run build` is the mandatory automated correctness gate - Angular tasks
  only.
- Existing specs may receive only the mechanical import, path, or symbol-name
  updates required by production moves and renames.
- Do not add assertions, mocks, fixtures, test helpers, or new spec files.
- A reviewer-authored task or `Report back with` section cannot request tests.
- Tests may be written or run only when the user directly makes testing the
  explicit primary purpose of a future task.
- Manual/browser smoke belongs to the user. Do not run a development server,
  do not perform smoke, and do not claim that smoke passed.

The build result must be reported exactly and honestly:

- `PASS` only when the command exited successfully in the current final state.
- `FAIL` with the failing command and concise error ownership when it failed.
- `NOT RUN` is a blocker, never a successful completion status.
- A failure caused by the current change must be fixed before completion.
- A verified pre-existing or environment failure must still make the final
  status `BLOCKED` until the user explicitly accepts proceeding without a
  passing build.

## Definition of done

Work is complete only when all of the following are true:

- the requested behavior is implemented within scope;
- touched code has been cleaned up and reviewed as complete files;
- the Angular 21 naming gate passes;
- the Typed Reactive Forms gate passes for every Angular implementation task;
- every in-scope file above 300 lines is listed; every structurally edited one
  has the required compact audit and all four quality principles pass;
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
- Angular 21 naming: PASS | FAIL - ...
- Reactive Forms gate: PASS | FAIL | N/A - ...
- architecture: ...

Files over 300 LOC:
- none
```

For each structurally changed in-scope file over 300 lines, replace `- none`
with one compact line:

```md
- `<path>` - `<line count>` LOC - structural - kept | reduced | split - `<reason>` - SRP/SoC/DRY/KISS: PASS/PASS/PASS/PASS
```

For a mechanical-only edit, use:

```md
- `<path>` - `<line count>` LOC - mechanical-only - kept - `<import/path/symbol change>; no structural or behavioral edit` - SRP/SoC/DRY/KISS: unchanged
```

Expand a line only for the exceptional cases defined in the over-300-LOC gate.

Then continue the same report:

```md
Build (Angular tasks only):
- `npm run build`: PASS | FAIL | NOT RUN - ...
- `npm run build:ssr`: PASS | FAIL | NOT RUN | N/A - ...
- initial bundle: before → after (delta) - raw and estimated transfer size, measured against the task baseline using the same production build configuration. Explain any increase and budget warnings; report NOT MEASURED with a reason if comparison is unavailable.

Other verification:
- `git diff --check`: PASS | FAIL - ...
- static checks: ...
- tests: NOT WRITTEN OR RUN - project policy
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
