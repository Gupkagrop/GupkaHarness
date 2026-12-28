# Staying Current: Evolving Your Agent Harness With Fresh Research

An agent harness is **never "done."** Because frontier models improve rapidly, a harness encodes temporary assumptions about what today's models struggle with — and new protocols continuously reshape what is possible.

## Why Studying Fresh Articles Matters

1. **Old workarounds become dead weight:** Elaborate prompt reminders written for older models (e.g., forced step-by-step checklists or aggressive context resets) waste tokens and reduce flexibility once newer models handle those behaviors natively.
2. **Protocol shifts break stale configs:** MCP evolved from legacy HTTP+SSE to Streamable HTTP with `enabledTools` allowlists; clients like Antigravity standardized `hooks.json` schemas and lazy-loaded `SKILL.md` directories.
3. **Reliability patterns compound:** Ideas like *Guides vs. Sensors*, *Generator vs. Evaluator*, *Build to Delete*, and *KV-cache prefix hygiene* came straight from published engineering postmortems — adopting them early beats rediscovering the same failure modes by trial and error.

---

## Primary Sources Worth Checking Regularly

Prefer primary engineering blogs and official specs over SEO rewrites:

| Source | Canonical Link | Key Topics / Articles to Watch |
|---|---|---|
| **Anthropic Engineering** | https://www.anthropic.com/engineering | *Building Effective Agents*, *Effective Context Engineering for AI Agents*, *Effective Harnesses for Long-Running Agents* |
| **OpenAI Engineering & `AGENTS.md`** | https://openai.com/ · https://agentsmd.io/ | *Harness Engineering*, Codex harness architecture, `AGENTS.md` conventions |
| **Google Antigravity Docs** | https://antigravity.google/ | Skills (`SKILL.md`), Lifecycle Hooks, Streamable HTTP MCP, Workspace Trust, Security Oversight |
| **Martin Fowler / Thoughtworks** | https://martinfowler.com/ | *Context Engineering for Coding Agents*, *Harness Engineering for Coding Agent Users* (*Guides vs. Sensors*) |
| **Model Context Protocol** | https://modelcontextprotocol.io/ | Transport spec, tool filtering, MCP Apps, security guidance |

---

## Monthly / Model-Upgrade Audit Cadence

Run this lightweight 15-minute loop once a month or whenever you switch to a newer model family:

1. **Scan primary sources** for new articles or spec updates published since your last audit.
2. **Audit your global prefix:** check `~/.agents/AGENTS.md` (`<= 80` lines), `~/.gemini/config/GEMINI.md` (`<= 30` lines), `~/.agents/mcp_config.json`, and `~/.agents/skills/`.
3. **Move soft rules to CPU sensors:** convert repeated agent mistakes into linters, regression tests, or `hooks.json` checks (see `harness-ratchet`).
4. **Apply *Build to Delete*:** test removing rules or MCP servers you haven't used in 30+ days; keep only what still prevents measurable regressions.
5. **Re-run deterministic checks:**
   ```bash
   node "$HOME/.agents/shared-mcp.mjs" --check
   node --test "$HOME/.agents/tests/*.test.mjs"
   ```

---

## Copy-Paste Audit Prompt for Your AI Agent

Paste this into your agent once a month to review your SSOT against recent primary research:

```text
Audit my global agent SSOT (~/.agents/ and ~/.gemini/config/) against the latest primary engineering research from Anthropic Engineering (anthropic.com/engineering), OpenAI / AGENTS.md (openai.com, agentsmd.io), Google Antigravity Docs (antigravity.google), Martin Fowler / Thoughtworks (martinfowler.com), and Model Context Protocol (modelcontextprotocol.io).

Do not edit any files yet. Return:
1. New high-signal practices worth adopting (with source links and dates).
2. Existing rules, skills, or MCP servers that look redundant or obsolete under Build to Delete.
3. Concrete, minimal diffs ranked by deterministic impact (CPU sensors > hooks > concise rules).
4. Note any security or context-budget risks (line budgets, unpinned versions, bloated toolsets).
```
