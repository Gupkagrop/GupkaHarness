---
name: project-harness-init
description: Initialize or upgrade a repository with a modern, language-agnostic agentic harness (lean AGENTS.md map, TASK.md continuity, .gitignore/.repomixignore, .env.example, deterministic lint/typecheck/test sensors, and optional .agents/hooks.json) and apply architectural principles for Desktop, Web, Backend API, or CLI projects (references/blueprints.md). Use when scaffolding a new project or standardizing an existing repository for Antigravity, Codex, or other coding agents.
---

# Project Harness Initialization

Universal skill for deploying a lean project-level harness (`AGENTS.md`, `TASK.md`, stack blueprints in `./references/blueprints.md`, deterministic checks, and optional hooks).

## 1. Discovery & Stack Blueprints Before Scaffolding
1. Inspect the repository root (`git status`, project manifest/lockfiles, existing `AGENTS.md` / `TASK.md`).
2. When scaffolding a new project or setting up architectural baselines (Desktop, Web, Backend API, CLI), read `./references/blueprints.md` for language-agnostic principles and baseline checklists.
3. Never overwrite an existing non-empty `AGENTS.md` or `TASK.md` blindly; merge missing sections instead.

## 2. Core Harness Files (from `~/.agents/templates/`)
1. **`AGENTS.md`** (copy/adapt `AGENTS.template.md`, keep **`<= 80` lines**):
   - Exact install, build, typecheck, targeted test, full test, and lint commands.
   - Explicit architecture layer boundaries (`ui -> services -> data`) and `docs/` map.
   - Do-not-touch zones and project gotchas ("earned rules" only).
2. **`TASK.md`** (copy/adapt `TASK.template.md`):
   - Living continuity state for session handoffs across chats and agents.
   - For mid-task phase resets via New Conversation (`/clear` in `agy` CLI, `/new` in Codex; not loaded automatically at session start), optionally use `.agent/CONTINUITY.md` (`CONTINUITY.md.template`, `<= 120` lines).
3. **Hygiene & Secrets**:
   - Ensure `.gitignore` (from `.gitignore.template`) ignores `.env`, `repomix-output.*`, build artifacts, and worktree/cache dirs.
   - Ensure `.antigravityignore` (from `.antigravityignore.template`), `.repomixignore` (from `.repomixignore.template`), and `.env.example` exist when applicable.
4. **Deterministic Sensors**:
   - Verify at least one fast local test runner and linter/typechecker for the chosen toolchain work end-to-end; for migrations, parsers, or API refactors, include golden-fixture / differential replay checks against real inputs.
   - Keep project-specific MCPs/skills local (`.agents/mcp_config.json`, `.agents/skills/`, or `.agents/plugins/` when bundling companion skills/rules/hooks) rather than polluting the global prefix.
   - Prefer custom lint/boundary rules whose error messages include remediation instructions for agents.
   - For optional post-edit hooks, substitute the repository's verified fast lint/typecheck command into `hooks.antigravity.template.json` -> `.agents/hooks.json` (set `"enabled": true` only after verifying the command) or `hooks.codex.template.json` -> `.codex/hooks.json`. Skip hooks if no fast verified command exists.

## 3. Verification
- Run the documented build, lint, and smoke test commands from `AGENTS.md` and confirm green exit codes before reporting ready.
