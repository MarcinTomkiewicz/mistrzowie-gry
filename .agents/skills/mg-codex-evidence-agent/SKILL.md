---
name: mg-codex-evidence-agent
description: "When a complex MG task benefits from a bounded parallel read-only evidence or focused self-review pass, use native subagents only if available."
---

# MG Bounded Evidence Agents

For multi-file/cross-boundary tasks where a second read saves time, choose one native `mg_evidence` or `mg_quality_reader` agent. Provide a narrow question, exact allowed read scope, relevant task facts and required path/symbol evidence; do not delegate implementation, external review, database mutation or a reserved operation. One primary implementer owns all changes. No recursive/indefinite agents, new providers, external API subprocesses, or broad multi-agent workflow. Simple tasks stay single-agent.

Agent results are hypotheses until checked against exact files and project authority. A focused self-review is not the independent human/ChatGPT Reviewer or acceptance. Native agent roles inherit parent permissions; instructions and hooks are guardrails, not a separate security sandbox. If unavailable, do inline evidence gathering and do not claim another model reviewed the work.
