# Skills & MCP Catalog

GupkaHarness keeps the global starter footprint deliberately small so your system prompt prefix stays lean and KV-cache friendly.

## 1. Bundled Universal Skills (`starter/agents/skills/`)

| Skill | Purpose |
|---|---|
| `project-harness-init` | Scaffold a language-agnostic repo harness (`AGENTS.md`, `TASK.md`, `.gitignore`, `.env.example`, optional hooks) + `references/blueprints.md` |
| `pre-commit-verify` | Deterministic pre-commit gate: targeted tests, static checks, assertion-integrity audit, NUL-safe secret scan, worktree cleanup |
| `harness-ratchet` | *Ratchet Principle*: convert repeated mistakes into linters, tests, hooks, or concise rules + *Build to Delete* & continuous research |
| `handoff` | Generate a self-contained, recipient-agnostic copy-paste handoff prompt with verified paths and verification commands |
| `find-skills` | Safely discover new skills (`skills.sh`) and verified MCP servers (Official MCP Registry) with CLI-first and security audit gates |

## 2. Bundled Free Keyless MCP Servers (`starter/agents/mcp_config.json`)

| Server | Transport | Notes |
|---|---|---|
| `basic-memory` | Stdio (`uvx --python 3.12 basic-memory==1.1.0 mcp`) | Local-first Markdown knowledge graph at `~/.agents/memory/` |
| `chrome-devtools` | Stdio (`npx -y chrome-devtools-mcp@1.17.0 --autoConnect`) | Attaches to open Chrome (`chrome://inspect/#remote-debugging`) for traces, CWV & Lighthouse |
| `exa` | Streamable HTTP (`https://mcp.exa.ai/mcp?...`) | Web search, clean Markdown fetching, and library code context |
| `deepwiki` | Streamable HTTP (`https://mcp.deepwiki.com/mcp`) | Indexed wikis and architectural Q&A for public GitHub repositories |
| `microsoft-learn` | Streamable HTTP (`https://learn.microsoft.com/api/mcp`) | Windows, Win32, PowerShell, .NET, and Azure documentation |
| `screenrove` | Streamable HTTP (`https://screenrove.com/mcp`) | Trimmed via `enabledTools` to 6 core UI tools (`search_screens`, `get_design`, `get_screen_image`, `get_flow`, `search_motion`, `check_my_ui`) |

### CLI-First Rule
Before installing another global MCP server, check whether an official CLI already covers the workflow with zero permanent tool-schema cost (e.g., `gh`, `docker`, `psql`, `sqlite3`, cloud vendor CLIs). Install heavy database/cloud/LSP MCPs **per project** (in Antigravity: `<project>/.agents/plugins/<name>/`).

---

## 3. Recommended External Skills (Links Only — Install What You Need)

These third-party skills are **not** bundled in this repo. Audit each upstream `SKILL.md` and pin a commit SHA before installing into `~/.agents/skills/<name>/` (or `<project>/.agents/skills/<name>/`):

- **Debugging:** `systematic-debugging` — [`obra/superpowers`](https://github.com/obra/superpowers)
- **Code Review:** `code-review-and-quality` — [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)
- **Browser / DevTools:** `chrome-devtools` — [`ChromeDevTools/chrome-devtools-mcp`](https://github.com/ChromeDevTools/chrome-devtools-mcp)
- **Authoring Skills:** `skill-creator` — [`google-gemini/gemini-cli`](https://github.com/google-gemini/gemini-cli)
- **Open Skill Directory:** [`skills.sh`](https://skills.sh/) (search safely with `npx --yes --ignore-scripts skills find "<keywords>"`)
- **Curated Index:** [`VoltAgent/awesome-agent-skills`](https://github.com/VoltAgent/awesome-agent-skills)
- **Official MCP Registry:** [`https://registry.modelcontextprotocol.io/v0.1/servers`](https://registry.modelcontextprotocol.io/v0.1/servers) (visual health view: [`glama.ai/mcp/servers`](https://glama.ai/mcp/servers))

> **Safety reminder:** Never run blind `npx skills add -g -y` without inspecting the target `SKILL.md`, checking owner reputation/stars, and pinning a commit SHA. Avoid symlinks/junctions inside `~/.agents/skills/` on Windows.
