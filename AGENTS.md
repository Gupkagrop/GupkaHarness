# Project Operational Guidelines (AGENTS.md)

## 1. Project & Stack
- **Project:** GupkaHarness — Universal Agentic SSOT & Harness Starter Kit
- **Runtime:** Node.js `>= 20.11.0` (ESM, zero runtime/dev dependencies)
- **Platforms:** Windows, macOS, Linux

## 2. Exact Commands (Deterministic Sensors)
- **Full Test Suite:** `npm test` (runs `node --test tests/*.test.mjs`)
- **Dry-Run Preview:** `npm run dry-run`
- **Bootstrap Install:** `npm run install:ssot`
- **Targeted Test:** `node --test tests/<name>.test.mjs`

## 3. Architecture Boundaries & Map
- `starter/agents/` — portable `~/.agents/` SSOT payload (`AGENTS.md`, `mcp_config.json`, `shared-mcp.mjs`, `scripts/`, `skills/`, `templates/`, `memory/`, `tests/`).
- `starter/gemini/` — thin Antigravity layer (`GEMINI.md`, `rules/*.md`).
- `scripts/bootstrap.mjs` — zero-deps cross-platform installer with `--dry-run`, backup, and safe `hooks.json` merge.
- `docs/` — architecture, client adapters, manual setup, skills/MCP catalog, and continuous-research guide.
- `tests/` — bootstrap e2e, `shared-mcp`, `safety-guard`, and strict privacy/sanitization gate.

## 4. Invariants & Do-Not-Touch
- **Zero Personal Leaks:** Never commit personal home paths, real tokens, private plugins, or user-specific greetings; `tests/repo-sanitization.test.mjs` enforces this.
- **Line Budgets:** Keep `starter/agents/AGENTS.md` `<= 80` lines and `starter/gemini/GEMINI.md` `<= 30` lines.
- **Language-Agnostic:** Do not prescribe a fixed list of programming languages in starter rules or templates.
- **Encoding:** Write UTF-8 without BOM and LF (`\n`) line endings.
- **Safe Editing:** Never weaken failing assertions; run `npm test` after any edit.
