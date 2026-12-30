---
trigger: model_decision
description: "Apply when selecting MCP servers (basic-memory, chrome-devtools, fetch, deepwiki, microsoft-learn), connecting project-local MCPs, managing plugin context hygiene, or editing mcp_config.json."
---

# Model Context Protocol (MCP) & Ecosystem Hygiene

Modular on-demand rule for choosing 100% free/open-source MCP servers vs. official CLIs and keeping the global tool prefix lean.

## 1. Tool Selection Decision Matrix

| Purpose / Scenario | Primary Tool / MCP | Fallback / Alternative |
|---|---|---|
| **Web Browser Testing & Audits** | Built-in `browser` / `/browser` | Global `chrome-devtools` MCP or existing project E2E suite |
| **Cross-Session Memory & Learned Fixes** | `basic-memory` (`bm_read`, `bm_write`, `bm_edit`, `bm_search`, `bm_context`, `bm_recent`, `bm_list`) | Project `TASK.md` |
| **Web Search & Static Page Extraction** | Native web search + local `fetch` MCP (`mcp-server-fetch`) | `browser` / `/browser` |
| **Library Docs & Open-Source Repo Architecture** | `deepwiki` (`read_wiki_structure`, `read_wiki_contents`, `ask_wiki_question`) + `fetch` | `gh` CLI / official docs |
| **Windows / .NET / Win32 / PowerShell Docs** | `microsoft-learn` (`microsoft_docs_search`, `microsoft_code_sample_search`) | `fetch` / official docs |
| **SQL Databases** | Project ORM / local DB CLI (`psql` / `sqlite3`) | Project-local DB MCP on demand |
| **GitHub PRs, Issues & CI Runs** | `gh` CLI (`gh issue\|pr\|search\|run\|api ... --json --jq`) | `git` CLI |

## 2. MCP Hygiene & Layer Boundaries
- **Single registry:** Edit only `~/.agents/mcp_config.json` and run `node "$HOME/.agents/shared-mcp.mjs" --apply`. Never edit `~/.gemini/config/mcp_config.json` directly and never hardcode tokens (use OS env vars, OAuth, or `env_http_headers`).
- **No paid/freemium global MCPs:** Keep global SSOT restricted to 100% free local OSS or keyless official servers (`basic-memory`, `chrome-devtools`, `fetch`, `deepwiki`, `microsoft-learn`).
- **Streamable HTTP:** Use the canonical `"url"` key for remote MCP servers (MCP `2026-07-28` standardized stateless Streamable HTTP + `server/discover`; legacy HTTP+SSE is deprecated).
- **Lean prefix:** Prefer official CLIs (`gh`, `docker`, `psql`, cloud CLIs) over permanent MCP schemas; use `enabledTools` allowlists when a server exposes many tools (e.g., `basic-memory` trimmed to 8 core tools).
- **Project-local scope:** In Antigravity, put project-specific MCPs in `<project>/.agents/mcp_config.json` (natively supported across App/CLI/IDE after Workspace Trust; wrap in `<project>/.agents/plugins/<name>/` only when bundling companion skills/rules/hooks).
- **Discovery:** Use the `find-skills` skill (Official MCP Registry v0.1 + repo audit) before adding new servers.
- **Skills vs. MCP:** Keep MCP servers thin and strictly functional (live APIs, DBs). Store domain procedures in lazy-loaded `SKILL.md` skills.
