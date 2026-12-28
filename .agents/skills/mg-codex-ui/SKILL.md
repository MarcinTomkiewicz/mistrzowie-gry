---
name: mg-codex-ui
description: "Implement or repair actual MG Angular/PrimeNG UI, pages, tables, dialogs, forms, navigation, SCSS and states using the nearest existing production pattern."
---

# MG Inherit Production Style (UI)

Apply root Existing UI pattern, Forms, copy approval and naming gates. Read the closest production analogue's full TS/HTML/SCSS and parent route/shell. Match semantic responsibility and interaction, not merely visual proximity. Existing forbidden behavior is not a precedent.

Reuse concrete shell/container hierarchy, mg-section/mg-container/RouteTabShell where actually used, mg-responsive-table/mobile overflow, header/CTA/actions, PrimeNG overrides, application-wide styles, loading/error/empty/retry and accessibility. Check shared components and global utilities before adding markup/styles. No new shell or local CSS to repair divergence from an existing layout.

For forms locate the single typed model, exact controls, bindings, initialization, disable, reset, validation and payload. Apply mg-codex-angular and the mandatory Signal Forms standard for new forms. Preserve approved copy exactly. Use i18n skill when touching copy.

Review full final screen code and states, responsive composition, ownership and SSR. Name exact analogue paths and reused constructs under Quality: reuse. Manual browser/smoke remains user-side; never claim it occurred.
