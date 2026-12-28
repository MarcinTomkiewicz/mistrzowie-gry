---
name: mg-codex-contract-first
description: "Before consuming or changing MG frontend/backend, Supabase RPC, generated types, read models, Edge Function payloads or cross-module contracts."
---

# MG Contract First

Authority is the verified database/RPC or existing Edge/API contract; generated types and checked-in evidence represent it, not assumptions derived from UI. Inspect the existing consumers, RPC signature/payload, read model, field semantics, errors, nullability, role and authorization model. Reuse the canonical project type and established service boundary; do not invent schema, role or response, create a parallel API, or mask missing data.

If the actual authoritative contract is absent, stale or contradicts consumers, stop edits that depend on it. Return one concrete Migrator handoff: affected path, exact required signature, fields/status/nullability, evidence presently available, and what must be verified. Codex does not apply SQL/migrations or mutate remote state.

One contract source of truth. Do not introduce OpenAPI/JSON schema artifacts, versioned RPCs, mocks, compatibility DTOs or generators merely to satisfy this skill. Use existing `scripts/db-contract-*` artifacts only after reading their actual effects and within the user-authorized read-only/local scope. Verify all real consumers and error/state paths after integration.
