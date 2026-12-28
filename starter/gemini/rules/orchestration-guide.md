---
trigger: model_decision
description: "Apply when choosing between single-thread execution, /boost, /swarm, /run-workflow, or /teamwork, coordinating parallel git worktrees, downscaling UI screenshots, or managing New Conversation resets and compaction."
---

# Multi-Agent Orchestration, Context & Worktree Discipline

Modular on-demand rule for choosing execution modes, isolating parallel worktrees, and keeping context clean.

## 1. Orchestration Modes
- **Main Thread (Default):** Everyday features, bug fixes, and refactors with minimal coordination overhead.
- **`/boost`:** Hard, tightly coupled problems (race conditions, deadlocks, tricky algorithms, subtle refactors).
- **`/swarm`:** Broad tasks splitting cleanly across independent files or packages; pin verifier roles to a distinct model on critical diffs for independent review.
- **`/run-workflow`:** Scripted fan-out/pipelines with structured JSON outputs that keep the main conversation lean.
- **`/teamwork`:** Long-horizon, multi-milestone campaigns in a dedicated workspace with fresh handoffs between milestones.

## 2. Parallel Git Worktrees & Anti-Bureaucracy
- Cap concurrent parallel agents/worktrees at **3 to 5** with strictly orthogonal file ownership.
- Isolate runtime ports, test databases, and temp dirs per worktree so parallel test runs never collide.
- Batch external API calls instead of letting parallel workers hammer shared rate limits independently.
- Remove worktrees immediately after merge or discard (`git worktree remove` + `git worktree prune`).

## 3. Living Specs, Context Hygiene & Generator vs. Evaluator
- Treat specs as living artifacts anchored by runnable tests (`/grill-me` -> `/plan` -> iterate from test feedback).
- Never weaken or delete failing assertions; validate critical diffs with `pre-commit-verify` and record recurring pitfalls via `harness-ratchet`.
- For UI debugging, prefer multimodal evidence (screenshots via `browser` / `/browser` or `chrome-devtools` MCP) downscaled to `<= 1280–1568 px` on the long edge.
- Avoid early `/compact` at 40–50%: reset cleanly at phase boundaries via New Conversation + `TASK.md` (or `.agent/CONTINUITY.md` loaded manually), and reserve targeted `/compact <focus>` for 70–80%.
- **Generator vs. Evaluator:** On high-impact diffs, separate the implementation agent from the reviewer/verifier and audit diffs against destructive shortcuts or metric-gaming workarounds.
- **Skill Directory Integrity:** Always install skills as real directories inside `~/.agents/skills/` (never NTFS junctions on Windows).
