# Antigravity-Specific Instructions

Thin Antigravity-specific layer (`<= 30` lines) complementing the shared SSOT at `~/.agents/AGENTS.md` (loaded via `rules.json`).

## 1. Antigravity Safety & Verification
- Use `ask_question` for irreversible confirmation gates and 3-Strike Circuit Breaker escalation.
- Verify Web UI/DOM/CWV changes with Antigravity's built-in `browser` / `/browser` (or global `chrome-devtools` MCP for deep traces/CWV).
- Keep `GEMINI.md` separate from `AGENTS.md`: never overwrite or rename `~/.gemini/config/GEMINI.md` to `AGENTS.md`, because external tools may manage `AGENTS.md` separately (canonical SSOT stays in `~/.agents/AGENTS.md`).

## 2. Subagent Routing & Scale
- Execute routine work directly in the main thread with zero delegation overhead.
- Delegate selectively: heavy multi-file research to a research subagent; high-impact plan critique to a reviewer agent; parallel decoupled edits to isolated worktrees (cap at 3–5); live Web UI checks to `browser` / `/browser`.
- Use `/plan` + `/grill-me` for non-trivial design; reset cleanly via New Conversation + `TASK.md` at phase boundaries (`/compact <focus>` only at 70–80%).

## 3. Modular On-Demand Rules (`~/.gemini/config/rules/`)
- `~/.gemini/config/rules/mcp-guidelines.md` — MCP selection matrix, CLI-first rule & plugin hygiene.
- `~/.gemini/config/rules/orchestration-guide.md` — multi-agent orchestration modes, context & worktree discipline.
