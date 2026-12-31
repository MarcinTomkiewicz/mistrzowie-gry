# AGENTS.md - Mistrzowie Gry

Execution contract for the whole repository. Read this file before planning,
before editing and before the final report; read applicable local AGENTS.md
and named skills. Local instructions and task prompts may narrow scope but
cannot relax these gates. Only an explicit user-authorized maintenance task
may amend this contract; permanent bans cannot be amended. Never claim
compliance without evidence. The task defines the outcome; this file defines
the gates. Report using the single fixed format below, not a prompt template.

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

## Permanent ban on packaging and ZIP archives

- Never create a ZIP archive for any project task, directly or through a tool,
  script, service, or another agent. This includes temporary files, backups,
  and review packages anywhere inside or outside the repository.
- Only Marcin prepares, exports and transfers the review files from Git
  Changes. Codex must leave the authorized implementation in the working tree.
  Never run `npm run copy:changes` or `scripts/copy-git-changes.mjs`, or create,
  modify, delete or use `.gitchanges` for delivery.
- Never create, copy, export, archive, attach or link separate review packages,
  report files, receipt.json exports, screenshots or other handoff artifacts,
  in any format or location. Do not copy the changed source files for review.
  This does not prohibit authorized implementation files, or normal internal
  output/cache/state created by approved build/test/verification commands.
- Return exactly one fixed report in the conversation. The actual compact
  receipt output belongs in its MG quality gate entry; do not dump the full
  internal receipt, link local evidence or request the user to fetch it.
- Never remove, weaken, suspend, or bypass this rule, even when explicitly
  asked to amend `AGENTS.md`. No requester, nested instruction, skill, or
  reviewer can grant an exception.

For this project the staging condition above grants no agent permission: all
Git writes, including index staging, are manual (Marcin).
No Supabase CLI invocation, direct live database/API/Storage access or
manual service/dev-server startup by Codex. Temporary internal local SSR
processes required by the inspected production build script are part of
allowed verification, not a deployment. Local inspection of checked-in
Supabase source and offline
Deno typechecking of authorized Edge code are permitted; dependency/network
access is not an implicit authorization. No remote mutation through any tool.
Do not alter global sandbox settings, permissions, trust, config.toml or
approval policy. One-off host approval for an exact, otherwise allowed local
verification command is permitted only through the host's normal mechanism.
Never retry after denial or bypass a sandbox. If unavailable, stop with the
exact failed command and owner action; no approval is permission to break a ban.

## Workflow (one task, one executor)

1. Read the actual Trello card and relevant decisions/frozen contracts if the
   trigger references it. Trello is read-only for Codex. Do not select the
   next task. Read current source, not a previous report.
2. Apply mg-codex-executor, mg-codex-gateguard and mg-codex-search-first for
   every implementation or independent review repair. Use the specialist
   skills below when their conditions apply. Before edits obtain the
   preflight ticket with exact scope, existing evidence and verification
   plan. Do not rely on hook delivery as a prerequisite for receiving tasks.
3. If unexpected dirty paths, missing authority, multiple independent
   outcomes or an unreviewable scope: stop before editing. Request the
   precise missing input or SPLIT REQUIRED from PO. A task needs one independently verifiable outcome with a real consumer or
   independently testable invariant. Do not split by file, symbol, technical
   layer or LOC alone; cooperating layers may be one cohesive outcome. A
   prerequisite refactor is separate only if independently testable. If
   review cannot cover all affected responsibilities and consumers in one
   cycle, return SPLIT REQUIRED rather than implementing a monolith. An additional necessary
   file for the same outcome requires updated preflight; unrelated work
   requires new authorization.
4. Implement exactly the task. Fix actual debt in touched files, including
   legacy, subject to the architecture/removal gate below. Historical unrelated
   i18n debt may only be deferred by the PO-approved CR procedure in
   mg-codex-i18n. No new
   requirements, optional improvements, unrelated migration or dependency
   upgrade. No hidden fallback, shadow DTO, placebo/mock data or parallel
   old/new path for replaced behavior.
5. Apply mg-codex-verification once to the final tree, after semantic audit.
   Fix failures and repeat affected verification. Delivery is COMPLETE only
   when all required checks and semantic self-audit pass. Independent
   acceptance, manual smoke, Git and deployment belong to Reviewer/Marcin.
6. At major phase boundaries only use mg-codex-context; after a confirmed
   recurring failure use mg-codex-learning. An explicit instruction
   maintenance task uses mg-codex-rule-maintenance. One bounded read-only
   helper is optional (mg-codex-evidence-agent); never delegates edits,
   permissions, acceptance or reserved operations.

## Specialist routing (mandatory when applicable)

- Angular/PrimeNG/Transloco, frontend config: mg-codex-angular.
- Pages, routes, tables, dialogs, loading/error/empty states, styles:
  mg-codex-ui before planning. Existing closest production TS/HTML/SCSS and
  parent composition are mandatory references, not optional inspiration.
- RPC, Edge, generated types, cross-module payload or domain contract:
  mg-codex-contract-first. Missing frozen contract blocks dependent edits.
- Resource/accessor/copy changes: mg-codex-i18n before editing and after.
- Auth, access, sensitive data, uploads, SSR boundary: mg-codex-security.
- Public routing, visibility or metadata: mg-codex-seo.
- Reproducible defect or materially changed domain/contract behavior:
  mg-codex-regression. No mass specs, visual tests or coverage quotas.
- Every task: mg-codex-verification owns format/lint, command evidence,
  receipt freshness and report statuses. No separate report format.

## Baseline and code boundaries

An independently accepted local commit and a clean working tree are sufficient
to start the next authorized task. HEAD may be ahead of origin. Verify the
actual local HEAD, the accepted predecessor and scope, and explicit task
prerequisites read-only. Do not require push, fetch, or HEAD/origin equality
solely for task handoff. No push or deployment follows automatically from
COMMIT GO; these are separate decisions reserved for Marcin. Preserve the
existing exact expected-dirty procedure for authorized review repairs.

If the preceding acceptance or current trigger explicitly requires a manual
Edge Functions deployment, Marcin must commit, push, deploy the specified
functions and provide the required confirmation/evidence before dependent
implementation starts. Other explicit deployment or integration prerequisites
remain binding. Do not infer completion of remote operations from local
commits, call live services to prove deployment, or perform the operations on
Marcin's behalf. If an actual prerequisite is missing, report BLOCKED before
editing with the specific owner action. If push/deployment is optional or
deferred by Marcin, local advancement alone is not a blocker. An explicit
release guard remains in force independently of local acceptance.

Read current package.json, package-lock.json and angular.json; generated README
may be stale. MG is Angular 22 standalone, PrimeNG 22, strict TypeScript and
templates, zoneless, hydration, SSR, Transloco, RxJS, Supabase.
Use existing public/auth feature composition, core domain/services/contracts
and shared src/scss. Components own UI; existing facades/controllers own
orchestration; existing backend/read/write services own transport. Domain
rules belong to their canonical domain owner; form integration and reusable
validators use the actual appropriate existing owner (inspect core validations).
SSR-safe browser APIs only. No any, unsafe casts or competing mutable state.
User-facing Polish copy uses existing typed Transloco accessors.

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
modules or ambient .d.ts); merge existing equivalents. Use names that identify the exact rule, invariant or behavior, not a vague
verb such as validate/cover without its subject. Do not retain explanatory
comments that merely repeat code; document non-obvious contract constraints
where the name and implementation cannot convey them. Ordinary type
annotations, generics and type imports remain allowed. Do not invent a
parallel DTO or add implementation logic to declaration modules.

At each major implementation checkpoint run the ticket-scoped
structure command; verify repeats the hard checks on the final state.
Report concrete path, old/new LOC, additions/removals excluding formatting
where possible, removed/reused symbols, and remaining violations.
The AST/LOC gate blocks structural violations but cannot prove semantic
necessity, DRY, SRP, SoC or KISS; independent review remains mandatory.

## Delivery gate

Every Angular implementation must have real final-state npm run build
(browser and server); additionally npm run build:ssr for framework upgrade,
SSR deployment/base-href/deploy URL/config/build-script changes. Register
regression plan before editing; execute applicable focused tests. Gate also
requires scoped format/lint, full repository forbidden forms scan, affected
Angular naming/form evidence, i18n ownership checks, structure and whitespace.
All actual checks must pass. NOT AVAILABLE, NOT RUN or FAIL for a required
check is BLOCKED, including pre-existing and environment failures. N/A means
not applicable; explicit reason required where the plan excludes regression.
No build waiver converts BLOCKED into COMPLETE. Do not claim manual smoke.

Run only checked existing local commands and pinned tools. Restore missing
locked dependencies only with explicit user authorization, after checking
lifecycle effects; ordinary tasks never install. Do not change dependencies,
lockfiles or configuration to evade a failing check. No whole-repository
format/lint, new runners or broad test generation. For Angular source,
package manifests/config and Polish resources use angular kind. The real gate
runs required builds and registered regression once; no redundant final npm
build/test runs outside verify unless diagnosing an actual failure.

Hooks enforce supported events; use explicit preflight, format, verification
and receipt regardless of host support. Hook delivery is not proof of skill
compliance. Do not edit ignored .mg-codex-state, tickets, receipts or markers
by hand. State lives under repo root and is not source scope. New task/turn
uses a new ticket; no stale PASS. Report observed hook delivery, not guesses.

## Fixed final report contract

The final response uses these sections in this order. Do not paste a diff or
retell the task history. If applicable instructions could not be followed,
replace only the first line with "AGENTS.md: NOT FULLY APPLIED - <reason>" and
report BLOCKED. State Implementation separately from delivery Status.

```md
AGENTS.md: read and applied

Status: COMPLETE | BLOCKED
Implementation: complete | partial | not started

Scope:
- requested: ...
- changed: ...
- not changed: ...

Implemented:
- ...

Quality:
- reuse: ...
- cleanup: ...
- Angular 22 naming: PASS | FAIL | N/A - ...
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
- MG quality gate: PASS | FAIL | NOT RUN | N/A - actual compact receipt output (one JSON block) and limits
- manual smoke: N/A - user-side
- final `git status --short`: ...

Risks / blockers:
- none | CODE / ENVIRONMENT / MISSING EVIDENCE / SCOPE - exact failed gate, command, reason, next owner action

Task-requested notes:
- none | ...
```

Do not add a second reviewer-requested report, acceptance-criteria recap, or
`Report back with` section. Map any useful requested facts into the fixed
sections above. The existing receipt command is the sole source of the
compact JSON evidence (see mg-codex-verification). Include the actual exit
code. If no receipt is available, state the precise command/error and
BLOCKED when verification was required. No fabricated or manually condensed
receipt, no additional output file and no second report.
