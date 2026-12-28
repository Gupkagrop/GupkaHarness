---
name: harness-ratchet
description: Apply the Ratchet Principle after fixing a subtle bug, non-obvious environment pitfall, or repeated agent mistake: encode permanent prevention into the project or shared harness (linter, regression test, hook, AGENTS.md, or shared basic-memory vault). Use whenever an issue required multiple attempts or revealed a standing project/tooling gotcha.
---

# Harness Ratchet ("Fix the Environment, Not Just the Code")

Turns a one-off bug fix or pitfall into permanent deterministic harness protection.

## 1. Escalation Hierarchy (Most Deterministic First)
When an agent makes a repeatable mistake or uncovers a non-obvious trap, encode the prevention at the **highest deterministic layer** that fits:
1. **Static Check / Linter Rule** (compiler flag, lint/architecture boundary rule) — zero model tokens, catches 100% of future violations. Write remediation-first error messages explaining *what* broke, *why* the invariant exists, and the *exact fix*.
2. **Regression Test** (focused unit/integration test reproducing the exact failure mode).
3. **Lifecycle Hook.** Antigravity uses `.agents/hooks.json` in a project and `~/.gemini/config/hooks.json` globally (top-level named hook keys, NOT wrapped in `{"hooks": ...}`; `PreToolUse` stdin payload uses `{"toolCall":{"args":{"CommandLine":"..."}}}`). Codex uses `.codex/hooks.json` / `~/.codex/hooks.json`.
4. **Project `AGENTS.md` Gotcha** (1 concise line under `Gotchas` — only if no automated check can express it; keep `AGENTS.md <= 80` lines).
5. **Cross-Project Memory** (MCP `basic-memory` at `~/.agents/memory/`): record **only SSOT notes** by default (`symptom -> cause -> fix`); if an important project-specific note must be saved, name it `<ProjectName>-<Purpose>` and index it in `INDEX.md`.

## 2. Anti-Bloat Rules
- Never dump long postmortems into `AGENTS.md` or `GEMINI.md` (prevents context decay).
- If a recurring workflow spans >10 steps, extract it into a `SKILL.md` rather than an `always_on` rule.

## 3. Build to Delete (Harness & Prefix Pruning Protocol)
1. **Mandatory Provenance:** Every non-trivial rule or workaround added to a skill/harness records: (a) its root cause, and (b) a linked deterministic test, linter rule, or reproducible scenario.
2. **Zero-Regression Gate:** Removing an obsolete rule/workaround is allowed only when re-running its linked scenario produces **0 regressions**.
3. **Global Prefix Hygiene:** Periodically audit global MCP servers and skills (`~/.agents/mcp_config.json`, `~/.agents/skills/`); demote rarely used or project-specific tools to project-local scope so the static prefix stays lean and KV-cache friendly.
4. **Protected Invariants:** Security rules, secret protection, and explicit user invariants are never deleted automatically without owner approval.

## 4. Governed Offline Evolution & Memory Consolidation
Treat harness/skill/memory edits as a governed offline loop (**Propose -> Verify against deterministic checks -> Promote**), never silently self-mutating rules mid-task. When consolidating memory:
1. Review recent session transcripts alongside `~/.agents/memory/INDEX.md`.
2. Verify notes against current reality (files, CLI versions, active configs) — delete or fix outdated claims.
3. Convert relative dates ("today", "yesterday") to absolute ISO dates (`YYYY-MM-DD`), merge duplicates, and keep `INDEX.md` concise.

## 5. Continuous Research & Ecosystem Tracking
During periodic harness audits (or after major model releases), check primary engineering sources rather than relying on stale workarounds:
- **Primary sources:** Anthropic Engineering (`anthropic.com/engineering`), OpenAI Engineering & `AGENTS.md` (`openai.com`, `agentsmd.io`), Google Antigravity Docs (`antigravity.google`), Martin Fowler / Thoughtworks (`martinfowler.com`), and the Model Context Protocol spec & registry (`modelcontextprotocol.io`).
- **Focus areas:** Context hygiene, lifecycle hooks, Streamable HTTP MCP transport/tool filtering, generator-vs-evaluator verification, and multi-agent safety boundaries.
- **Pair upgrades with pruning:** Check every newly adopted practice for redundancy with existing prose rules — delete obsolete workarounds under Section 3 (*Build to Delete*) once verified with zero regressions.
