---
name: handoff
description: Generate a self-contained, recipient-agnostic copy-paste handoff prompt from the current agent's first-person perspective for another AI agent with scope, verified plan/file paths, recommended skills/MCP/CLI tools, verification commands, and an optional return-prompt contract (only when explicitly requested). Don't use for routine user replies or direct in-session edits.
---

# Cross-Agent Handoff Prompt

Generate a self-contained copy-paste prompt from your first-person perspective for any other AI coding agent without naming the receiving tool.

## 1. Pre-Flight Checks (Before Drafting)
1. **Verify paths on disk:** Confirm every plan file, `TASK.md`, `.agent/CONTINUITY.md`, or source file path you cite actually exists. Never invent paths.
2. **Determine mode:**
   - **Execution mode** (implement an approved plan / fix / feature; allowed to edit files and run tests), or
   - **Read-only review / audit mode** (inspect and critique only; zero file edits, zero commits, zero external writes).
3. **Strip secrets:** Never include API keys, tokens, passwords, or raw `.env` contents. Reference only variable names or `.env.example` paths.
4. **Keep it recipient-agnostic:** Do **not** name the receiving agent ("Codex", "Antigravity", "Claude", etc.). Write cleanly from your own first-person perspective.
5. **Check for explicit return-prompt request:** Include Section 7 ("Return Handoff") **only** if the user explicitly asked for a return/reverse prompt. Otherwise omit Section 7 completely.

## 2. Required Prompt Structure (Single Copy-Paste Block)
Output the final handoff prompt in the user's preferred language inside **one** fenced ` ```text ` code block containing these 6 required concise sections (plus optional Section 7 only when explicitly requested):

1. **Mode & Goal:** Explicit mode (`Execution` or `Read-only review`), 2–4 sentences summarizing what is being built/checked and why, plus explicit out-of-scope boundaries ("Do NOT touch").
2. **Source Materials:** Exact verified absolute paths to the approved plan, `TASK.md` / `.agent/CONTINUITY.md`, target files, and relevant tests/logs.
3. **Approach & Constraints:** Ordered steps, agreed architectural decisions, and invariants (e.g., minimal diff, UTF-8 without BOM, timeout guardrails).
4. **Recommended Tools (Skills, MCP, CLI):** Only tools genuinely useful for this task, each with a 1-line fallback in case the receiving agent lacks it.
5. **Done Criteria & Verification:** Exact deterministic commands (targeted tests, typecheck, lint, build, smoke checks) and expected outputs.
6. **Safety Guardrails:** Confirmation gates before irreversible actions, no weakening test assertions, no secrets in output.
7. **Return Handoff (OPTIONAL — only if explicitly requested):** Ask the receiving agent to finish with status per step (`DONE / PARTIAL / BLOCKED` or `PASS / WARN / FAIL`), changed files (or findings with file/line refs), exact commands run and actual results, and remaining risks/blockers.

## 3. Quality Bar
- Target `25–55` lines; avoid pasting full file contents the receiving agent can read from disk.
- Do not add commentary inside the fenced ` ```text ` block so the user can copy-paste in one click.
