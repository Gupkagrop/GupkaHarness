# Project Operational Guidelines (AGENTS.md)

Compact, language-agnostic project contract map (`<= 80` lines) for all AI coding agents: exact sensor commands, architecture boundaries, gotchas, and do-not-touch zones.

## 1. Project & Stack
- **Project:** [Project Name]
- **Platform & Stack:** [Target Platform, Language, Runtime & Core Libraries]
- **Package Manager / Build Tool:** [Package Manager or Build Tool]

## 2. Exact Commands (Deterministic Sensors)
- **Install:** `[exact dependency install command]`
- **Build / Typecheck:** `[exact build and static typecheck command]`
- **Dev:** `[exact local run / dev server command]`
- **Parallel Runs (if applicable):** [How each worktree gets its own port, test DB, and temp directory.]
- **Targeted Test:** `[exact single-file or filtered fail-fast test command]`
- **Full Test & Lint:** `[exact full test suite and lint/format verification command]`

## 3. Architecture Boundaries & Docs Map
- **Layers & Dependencies:** `[e.g., ui -> services -> data; no reverse imports]`
- **Deep Specs:** `[e.g., docs/architecture/README.md, TASK.md]` (load on demand; keep this file `<= 80` lines)

## 4. Session Orientation
1. Run `git status` and `git log -n 5 --oneline`.
2. Read `TASK.md` in the repository root (if present).
3. Use targeted search (`rg` / `git grep`) and sliced reads — never dump whole directories.

## 5. Gotchas, Ratchet & Do-Not-Touch
- **Project Gotchas (Earned Rules):** [Add one line whenever an agent hits a recurring project pitfall.]
- **Do-Not-Touch:** [Paths or generated files that must never be edited directly.]

## 6. Pre-Commit Gate
- Never weaken failing test assertions; verify via targeted + affected tests, typecheck, lint, and build.
- Update `TASK.md` and author a Conventional Commit (`feat: ...` / `fix: ...`).
