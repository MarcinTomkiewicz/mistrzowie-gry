---
name: mg-codex-angular
description: "Angular/PrimeNG/Transloco work in MG: forms compatibility, strict types, standalone, zoneless, signals, SSR, framework API choice and naming."
---

# MG Angular Developer

Read package.json, package-lock.json and angular.json; use installed versions and production conventions. Read the root Forms gate in full. Follow official docs matching actual versions, not latest snippets.

- Current baseline Angular 22/PrimeNG 22: all NEW forms must use strictly typed Signal Forms from the installed stable Angular API. No new Reactive Forms or ad hoc form state.
- Verify the official support and installed API of each exact PrimeNG control, type/nullability, value, disabled, validation, touched/dirty, reset, submit and real strict build. Unsupported/unverified controls BLOCK the new form; no silent Reactive Forms fallback or compatibility shim. Existing typed Reactive Forms remain valid in legacy. Conversion is recommended when that form is touched, compatible and regression-free, not a bulk migration.
- No template-driven forms, ngModel, FormsModule, UntypedForm*, $any or competing mutable form-state. The form system is the sole owner.
- Standalone, typed inputs/outputs, appropriate signals/computed for derived display state and RxJS at existing async boundaries. Do not duplicate domain state via effects. Keep SSR-safe browser APIs behind existing abstractions.
- Use project naming (domain class name and matching kebab-case file), existing facade/controller + backend boundary, PrimeNG and Transloco. Use mg-codex-ui for layout. No new framework, design system or CSS utility system.
- Verify complete affected TS and HTML, not only changed lines. A passing build is not proof of correct semantics.

- Hard Architecture & removal gate: maximum 300 physical lines per touched production TS/HTML/styles file. No local type/interface/enum declarations in implementation (including factories, readers and facades); reuse canonical type owners. Remove duplicate/replaced logic; do not extend a monolith or extract pass-through wrappers merely to reduce LOC.

Follow the canonical SRP definition and mandatory recheck in AGENTS.md. A touched production file above 300 LOC is BLOCKED, RECHECK SRP REQUIRED; review every member/section and real consumer, identify independent reasons to change, remove/reuse before decomposing. No automatic SRP PASS after merely reducing LOC.
