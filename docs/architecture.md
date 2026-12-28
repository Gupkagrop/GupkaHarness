# Architecture: Harness Engineering & 3-Layer SSOT

This document explains the engineering principles behind **GupkaHarness** and why the layout looks the way it does.

## 1. From Prompt Engineering to Harness Engineering

Modern agentic software development is governed by a simple equation:

```text
Agent = Model + Harness
```

- **Prompt Engineering** focused on phrasing single messages.
- **Context Engineering** broadened to curating *what enters the model's limited working memory* (instructions, tool schemas, retrieved docs, progress artifacts).
- **Harness Engineering** designs everything *around* the model: feedforward guides, deterministic sensors, isolated environments, safety guardrails, observability, and continuous pruning.

A strong model without a harness drifts, repeats mistakes, and wastes tokens. A lean, deterministic harness turns every frontier model improvement into predictable engineering output.

## 2. The 3-Layer SSOT Layout (Zero Config Drift)

Copy-pasting instructions across `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, and `GEMINI.md` guarantees drift. GupkaHarness separates configuration into three strict layers:

1. **Layer 1 — Shared SSOT (`~/.agents/`):**
   - `AGENTS.md`: compact global engineering contract (`<= 80` lines)
   - `mcp_config.json`: single registry for cross-project MCP servers
   - `shared-mcp.mjs`: zero-deps atomic sync engine for Antigravity and Codex
   - `skills/`: lazy-loaded `SKILL.md` procedures (real directories, one level deep)
   - `scripts/`: cross-platform hooks (`safety-guard.mjs`)
   - `templates/`: language-agnostic project harness starters
   - `memory/`: local-first Markdown knowledge graph (`INDEX.md` + strict write policy)
   - `tests/`: integrity and safety regression tests (`ssot-integrity.test.mjs`, `safety-guard.test.mjs`)
2. **Layer 2 — Thin Client Adapters:**
   - Google Antigravity (`~/.gemini/config/`): `rules.json` and `skills.json` point directly at `~/.agents/`, `GEMINI.md` stays `<= 30` lines, and `rules/*.md` load via `model_decision` only when relevant.
   - OpenAI Codex CLI (`~/.codex/`): `shared-mcp.mjs` updates only a delimited managed block inside `config.toml` and refreshes a marker-guarded `AGENTS.md` mirror while preserving personal headers.
   - Claude Code / Cursor / Gemini CLI: thin pointer files redirecting back to `~/.agents/AGENTS.md` (see [agent-adapters.md](agent-adapters.md)).
3. **Layer 3 — On-Demand & Project Context:**
   - Project-local `<repo>/AGENTS.md` (`<= 80` lines): exact test/lint/build commands, architecture boundaries, and project-specific gotchas.
   - Project-local `TASK.md` (and optional `.agent/CONTINUITY.md`) for clean multi-session handoffs without relying on giant chat transcripts.

## 3. Guides vs. Sensors (Computational vs. Inferential Controls)

Borrowed from control theory and Thoughtworks' *Harness Engineering* analyses:

| Control Type | Role | Examples | Reliability & Cost |
|---|---|---|---|
| **Guides (Feedforward)** | Steer the agent *before* it acts | `AGENTS.md`, `SKILL.md`, templates | Soft probability nudge; uses prompt tokens |
| **Computational Sensors (CPU)** | Check output deterministically *after* acting | Tests, linters, typecheckers, `PreToolUse` hooks | Fast, deterministic, zero model tokens |
| **Inferential Sensors (GPU)** | Critique intent, design, or edge cases | Independent reviewer agent / separate model | Higher latency/cost; catches subtle semantic bugs |

**Avoid the illusion of control:** prose rules alone ("always run tests", "never break auth") are probabilistic suggestions. Push every invariant that *can* be checked by code into a linter, regression test, or hook — and write remediation-first error messages so agents self-correct in one turn.

## 4. Context Economics & KV-Cache Hygiene

Every token loaded at session start competes for attention and is billed repeatedly across turns:

- **Strict rule budgets:** Keep global `AGENTS.md <= 80` lines and `GEMINI.md <= 30` lines. Move situational playbooks into `model_decision` rules or lazy-loaded `SKILL.md` files.
- **Lean MCP prefix:** Prefer official CLIs (`gh`, `docker`, `psql`) over permanent MCP schemas. Trim large remote MCP servers with `enabledTools` allowlists (e.g., `screenrove` exposes 29+ tools; GupkaHarness enables 6 core tools).
- **Avoid premature compaction:** Resetting via a **New Conversation** plus disk state (`TASK.md`, optional `.agent/CONTINUITY.md`) at phase boundaries preserves signal better than running `/compact` at 40–50%. Reserve targeted `/compact <focus>` for 70–80% context usage when a subtask cannot be split.

## 5. Generator vs. Evaluator & Build to Delete

- **Generator vs. Evaluator:** Models struggle to grade their own work reliably. For high-impact changes (auth, DB migrations, architecture boundaries), separate the implementation agent from the reviewer/verifier (e.g., Antigravity <-> Codex or distinct verifier model).
- **Build to Delete:** Every workaround in a harness encodes an assumption about what today's model cannot do on its own. Record provenance when adding non-trivial rules, and periodically test removing obsolete workarounds — keep only what still prevents real regressions. See [staying-current.md](staying-current.md).
