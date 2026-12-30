# Skills & MCP Catalog

GupkaHarness keeps the global starter footprint deliberately small so your system prompt prefix stays lean and KV-cache friendly — and includes **zero paid or rate-limited freemium MCP servers**.

## 1. Bundled Universal Skills (`starter/agents/skills/`)

| Skill | Purpose |
|---|---|
| `project-harness-init` | Scaffold a language-agnostic repo harness (`AGENTS.md`, `TASK.md`, `.gitignore`, `.env.example`, optional hooks) + `references/blueprints.md` |
| `pre-commit-verify` | Deterministic pre-commit gate: targeted tests, static checks, assertion-integrity audit, pragmatic secret hygiene, worktree cleanup |
| `harness-ratchet` | *Ratchet Principle*: convert repeated mistakes into linters, tests, hooks, or concise rules + *Build to Delete* & continuous research |
| `handoff` | Generate a self-contained, recipient-agnostic copy-paste handoff prompt with verified paths and verification commands |
| `find-skills` | Safely discover new skills (verified official repos first, then `skills.sh`) and free/open-source MCP servers (Official MCP Registry) |

## 2. Bundled 100% Free Keyless MCP Servers (`starter/agents/mcp_config.json`)

| Server | Transport | Notes |
|---|---|---|
| `basic-memory` | Stdio (`uvx --python 3.12 basic-memory==1.1.0 mcp`) | Local-first Markdown knowledge graph at `~/.agents/memory/`, trimmed via `enabledTools` to 8 core tools |
| `chrome-devtools` | Stdio (`npx -y chrome-devtools-mcp@1.17.0 --autoConnect`) | Attaches to open Chrome (`chrome://inspect/#remote-debugging`) for traces, CWV & Lighthouse |
| `fetch` | Stdio (`uvx --python 3.12 mcp-server-fetch==2026.12.25`) | Official MIT local HTML-to-Markdown fetcher (1 tool `fetch`), zero API keys and zero rate limits |
| `deepwiki` | Streamable HTTP (`https://mcp.deepwiki.com/mcp`) | Free keyless indexed wikis and architectural Q&A for public GitHub repositories |
| `microsoft-learn` | Streamable HTTP (`https://learn.microsoft.com/api/mcp`) | 100% free official Windows, Win32, PowerShell, .NET, and Azure documentation |

### CLI-First Rule
Before installing another global MCP server, check whether an official CLI already covers the workflow with zero permanent tool-schema cost (e.g., `gh`, `docker`, `psql`, `sqlite3`, cloud vendor CLIs). Install heavy database/cloud/LSP MCPs **per project** (in Antigravity: `<project>/.agents/mcp_config.json`, or `<project>/.agents/plugins/<name>/` when bundling companion skills/rules/hooks).

---

## 3. Recommended External Skills (Links Only — Install What You Need)

These third-party skills are **not** bundled in this repo. Always verify the exact GitHub organization, inspect `SKILL.md` (plus any bundled scripts), and pin a commit SHA before installing into `~/.agents/skills/<name>/` (or `<project>/.agents/skills/<name>/`):

- **GitHub Actions CI Fixing:** `gh-fix-ci` — [`openai/skills`](https://github.com/openai/skills) (`skills/.curated/gh-fix-ci`)
- **Documentation & ADRs:** `documentation-and-adrs` — [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)
- **Debugging:** `systematic-debugging` — [`obra/superpowers`](https://github.com/obra/superpowers)
- **Code Review:** `code-review-and-quality` — [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)
- **Official Anthropic Skills:** [`anthropics/skills`](https://github.com/anthropics/skills)
- **Curated Index:** [`VoltAgent/awesome-agent-skills`](https://github.com/VoltAgent/awesome-agent-skills)
- **Official MCP Registry:** [`https://registry.modelcontextprotocol.io/v0.1/servers`](https://registry.modelcontextprotocol.io/v0.1/servers)

> **Safety reminder:** Do **not** trust raw `skills.sh` Hot/Trending install counts alone (after the December 2026 *LeaderboardCoup* supply-chain campaign flooded public charts with counterfeit `surge.sh` / `-kit` repos). Never run blind `npx skills add -g -y`, and avoid symlinks/junctions inside `~/.agents/skills/` on Windows.
