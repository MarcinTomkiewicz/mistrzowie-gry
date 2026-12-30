---
name: mg-codex-ui
description: "Implement or repair actual MG UI using the closest existing production pattern before editing."
---

# Inherit Production Style

Inspect the complete TS/HTML/SCSS and parent shell of the closest production
analogue by responsibility and interaction, not convenience. For top-level
page/route use the established hierarchy (mg-section, mg-container,
RouteTabShell or actual sibling shell). Do not build a parallel generic shell.

For list/table reuse outer structure, width/overflow, PrimeNG wrapping,
mg-responsive-table/mobile behavior, header/CTA, action column and all
loading/error/retry/empty states. For editor/form reuse sibling shell, section
hierarchy, layout, footer, widths and global PrimeNG/SCSS conventions.
Inspect shared components/utilities/tokens before new markup or CSS.
Reuse of isolated utility classes does not establish composition parity.
Do not add local SCSS to compensate for a wrong shell. If no credible analogue,
document why before introducing a pattern.

Review accessibility, responsive behavior, state boundaries and SSR in final
complete screen. Report exact reused analogue paths and constructs. For form
and copy apply Angular and i18n specialists. Actual browser smoke is user-side.
