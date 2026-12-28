---
name: mg-codex-security
description: "For authentication, authorization, roles, data access, user inputs, uploads, sensitive staff/client data, secrets, SSR or Edge boundary changes."
---

# MG Security Review (in scope only)

Trace trust boundary: user identity, real DB role and RPC policy, server vs browser, storage path, input lifecycle, error exposure and logs. Verify authorization from actual trusted context, never a user-controlled role or a hidden UI control. Public read models expose only necessary fields; do not invent DB policy.

Inspect changed paths for accidental credentials, over-broad access, dangerous HTML, unsafe serialization, auth race, SSR leakage and PII. Report locations but do not print secret values or real sensitive records. No remote scanner, secret rotation, deploy, database/Storage mutation, background service or dependency auto-upgrade. Use configured approved local validators and actual contract evidence. Missing authorization/DB evidence blocks affected work; provide single concrete handoff. A static scan is not certification.
