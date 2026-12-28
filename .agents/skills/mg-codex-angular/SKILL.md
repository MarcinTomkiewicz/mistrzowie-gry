---
name: mg-codex-angular
description: "Angular/PrimeNG/Transloco work in MG: forms compatibility, strict types, standalone, zoneless, signals, SSR, framework API choice and naming."
---

# MG Angular Developer

Read package.json, package-lock.json and angular.json; use installed versions and production conventions. Read the root Forms gate in full. Follow official docs matching actual versions, not latest snippets.

- Current baseline Angular 21/PrimeNG 21: strictly typed Reactive Forms. Angular 21 Signal Forms are experimental; PrimeNG 21 has no verified official full support. Do not upgrade packages or invent a compatibility shim to force adoption.
- For future new forms only after stable Angular Signal Forms and official support for each exact installed PrimeNG control are evidenced, prefer typed Signal Forms. Validate type/nullability, value, disabled, validation, touched/dirty, reset, submit and real strict build. Existing Reactive Forms remain valid. Incidental conversion must preserve behavior and stay in scope.
- No template-driven forms, ngModel, FormsModule, UntypedForm*, $any or competing mutable form-state. The form system is the sole owner.
- Standalone, typed inputs/outputs, appropriate signals/computed for derived display state and RxJS at existing async boundaries. Do not duplicate domain state via effects. Keep SSR-safe browser APIs behind existing abstractions.
- Use project naming (domain class name and matching kebab-case file), existing facade/controller + backend boundary, PrimeNG and Transloco. Use mg-codex-ui for layout. No new framework, design system or CSS utility system.
- Verify complete affected TS and HTML, not only changed lines. A passing build is not proof of correct semantics.
