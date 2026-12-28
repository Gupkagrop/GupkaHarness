# Adaptive Project Scaffolding & Language-Agnostic Blueprints

Language-agnostic scaffolding checklist and architectural principles by project type (Desktop, Web, Backend API, CLI), with no fixed default list of programming languages or frameworks.

## 1. Adaptive Project Scaffolding Standard
1. **Scoping & Interview:** Clarify product goals, target platform, constraints, and preferred language/runtime with the user before coding. Choose the stack that best fits the task rather than prescribing a fixed list.
2. **Official Ecosystem Generators:** Initialize the project with the chosen ecosystem's official CLI generator and lockfile instead of hand-crafting boilerplate configs.
3. **Mandatory Production Baseline Checklist:**
   - **Strict Typing & Static Checks:** Enable the strictest practical compiler/type-checker settings for the chosen language.
   - **Linting & Formatting:** Configure deterministic formatter and linter scripts as runnable project commands.
   - **Git Hygiene:** Comprehensive `.gitignore` (ignoring `.env`, `repomix-output.*`, build/cache outputs, and local worktree dirs).
   - **Security:** `.env.example` documenting all required configuration keys; zero hardcoded secrets.
   - **Automated Verification:** At least one green smoke test verifying the baseline setup.
   - **Context & Harness Initialization:** Create lean `AGENTS.md` (`~/.agents/templates/AGENTS.template.md`), `TASK.md` (`~/.agents/templates/TASK.template.md`), and optional `.agents/hooks.json` / `.codex/hooks.json` for fast post-edit feedback.
4. Proceed with feature implementation only after the baseline passes build, lint, and smoke tests.

## 2. Project-Type Architectural Principles (Language-Agnostic)
- **Desktop Applications:** Clean separation between UI presentation, application state/services, and persistence/OS integration; respect native theme detection, DPI scaling, and single-instance locking; verify via unit tests plus a real launch check.
- **Web Applications & Sites:** Clear component/state/data separation, modern web standards and accessibility, Core Web Vitals awareness, and real rendered verification via browser checks (`browser` / `/browser`, `chrome-devtools` MCP, or project E2E suite).
- **Backend & API Services:** Explicit contracts/schemas, consistent error formats, pagination, idempotency, input validation, auth/session boundaries, query-plan checks, and automated integration tests against real schemas.
- **CLI Tools & Standalone Utilities:** Single-responsibility command structure with early returns, deterministic exit codes, clear `--help` output, and strict `stdout`/`stderr` separation.

## 3. Cross-Platform Guardrails
- Global SSOT MCPs live in `~/.agents/mcp_config.json`, and shared skills live in `~/.agents/skills/` (use `find-skills` when a project needs additional tools).
- Write UTF-8 without BOM and LF line endings across config/Markdown files.
- Never use NTFS junctions inside `~/.agents/skills/` on Windows; pin `--python 3.12` for Python `uvx` MCP servers.
