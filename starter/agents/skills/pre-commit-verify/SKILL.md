---
name: pre-commit-verify
description: Run the deterministic pre-commit and pre-handoff verification gate (targeted and affected tests, typecheck, lint, build, test-diff assertion audit, pragmatic secret check, worktree cleanup, and TASK.md + Conventional Commit draft). Use before committing or declaring any coding task done.
---

# Pre-Commit & Handoff Verification Gate

Unified finishing checklist before committing or handing off work: deterministic sensors, test-diff integrity audit, pragmatic hygiene, and worktree cleanup.

## 1. Deterministic Sensors (Fast -> Full)
1. Run targeted tests for modified modules first (fail-fast flags such as `--bail` / `-x`).
2. Run static checks defined in the project `AGENTS.md` (`typecheck`, `lint`, `build`) and affected unit/integration tests.
3. Optional focused code-review or minimal-diff pass only on newly added/modified code, followed by re-running affected tests.
4. For web UI changes, verify live rendering, console errors, and layout via browser checks (`browser` / `/browser`, `chrome-devtools` MCP `--autoConnect`, or the project's E2E suite).
5. For migrations, parsers, or behavioral API refactors, run differential / golden-fixture verification where available so passing unit tests do not mask production mismatches.

## 2. Test Integrity & Anti-Shortcut Audit ("Never Weaken Assertions")
1. Inspect `git diff` specifically for modified test files (`*test*`, `*spec*`, `tests/`).
2. Reject deleted assertions, loosened tolerances, skipped tests (`skip`/`xfail`), or mock-bypasses added solely to force a green run.
3. Audit production diffs for shortcuts that mimic expected outputs without fixing root logic.
4. If an unrelated test fails, diagnose and report it explicitly rather than silencing it.

## 3. Pragmatic Hygiene & Worktree Cleanup
1. Check `git status` and `git diff --cached` to ensure no `.env` files, hardcoded tokens/keys, personal absolute paths (in public repos), or leftover debug prints are staged.
2. If the project already defines a fast local security/lint check in `AGENTS.md`, run it; do not invent extra ceremony when none is configured.
3. Check `git worktree list`: remove and prune finished temporary agent worktrees (`git worktree remove` + `git worktree prune`).

## 4. Continuity & Commit Draft
1. Update `TASK.md` in the repository root (if present) with completed items and next steps.
2. Draft a concise Conventional Commit message (`feat: ...`, `fix: ...`, `refactor: ...`, `chore: ...`) in the repository's configured language.
