---
name: pre-commit-verify
description: Run the deterministic pre-commit and pre-handoff verification gate (targeted and affected tests, typecheck, lint, build, test-diff assertion audit, secret scan, worktree cleanup check, and TASK.md + Conventional Commit draft). Use before committing or declaring any coding task done.
---

# Pre-Commit & Handoff Verification Gate

Unified finishing checklist before committing or handing off work: deterministic sensors, test-diff integrity audit, secret scan, and worktree cleanup.

## 1. Deterministic Sensors (Fast -> Full)
1. Run targeted tests for modified modules first (fail-fast flags such as `--bail` / `-x`).
2. Run static checks defined in the project `AGENTS.md` (`typecheck`, `lint`, `build`) and affected unit/integration tests.
3. Optional focused code-review or minimal-diff pass only on newly added/modified code, followed by re-running affected tests.
4. For web UI changes, verify live rendering, console errors, and layout via browser checks (`browser` / `/browser`, `chrome-devtools` MCP `--autoConnect`, or the project's E2E suite).
5. For migrations, parsers, or behavioral API refactors, run differential / golden-fixture verification where available so passing unit tests do not mask production mismatches.

## 2. Test Integrity & Anti-Shortcut Audit ("Never Weaken Assertions")
1. Inspect `git diff` specifically for modified test files (`*test*`, `*spec*`, `tests/`).
2. Reject deleted assertions, loosened tolerances, skipped tests (`skip`/`xfail`), or mock-bypasses added solely to force a green run.
3. Audit production diffs for metric-gaming or destructive shortcuts (hardcoded test-case branches, swallowed errors, bypassed invariants).
4. If an unrelated test fails, diagnose and report it explicitly rather than silencing it.

## 3. Security, Cleanliness & Worktree Hygiene (NUL-delimited `-z`)
1. Collect changed paths safely with `-z` (never space-split paths):
   - `git diff --cached --name-only -z --diff-filter=ACMR` (staged)
   - `git diff --name-only -z --diff-filter=ACMR` (unstaged)
   - `git ls-files --others --exclude-standard -z` (untracked)
   - `git diff --name-only -z --diff-filter=D` (deleted in working tree only)
2. Scan exact snapshots (mask any detected secrets in logs):
   - `staged-only` / `rename` / `deleted-from-WT`: scan `git show :<path>`.
   - `unstaged-only` / `untracked`: scan the working-tree file.
   - `staged+unstaged`: scan **both** `git show :<path>` and the working-tree file.
3. Check for insecure defaults, `.env` leaks, or debug prints. Distinguish scanner (`semgrep` / `gitleaks`) outcomes: exit `0` (clean), findings (blocker), missing binary (`SKIP` + manual review), or parser error (report failure).
4. Check `git worktree list`: remove and prune finished temporary agent worktrees (`git worktree remove` + `git worktree prune`).

## 4. Continuity & Commit Draft
1. Update `TASK.md` in the repository root (if present) with completed items and next steps.
2. Draft a concise Conventional Commit message (`feat: ...`, `fix: ...`, `refactor: ...`, `chore: ...`) in the repository's configured language.
