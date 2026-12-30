---
name: find-skills
description: Search verified official skill repositories and the open skills.sh ecosystem (with VoltAgent/awesome-agent-skills fallback) for installable agent skills, or discover verified free/open-source MCP servers via the Official MCP Registry, when the user explicitly asks to find, discover, or install a skill or MCP server and the need is not already covered by installed global or built-in skills. Don't use for routine coding questions or repo code search.
---

# Find Skills & MCP Servers

Safe cross-agent discovery of skills from verified official repositories / `skills.sh` and free/open-source MCP servers via the Official MCP Registry v0.1, enforcing CLI-first checks and provenance auditing.

## 1. Scope & Routing Priority
1. **Check local options first:** Reuse already installed global skills (`~/.agents/skills/`) or global MCPs (`~/.agents/mcp_config.json`) before searching externally.
2. **Official plugins / marketplaces:** Check your client's built-in plugin marketplace when looking for an official platform integration.
3. **CLI-First Gate for MCP requests:** Before searching MCP registries, check whether an official CLI (`gh`, `supabase`, `stripe`, `psql`, `docker`, `aws`, etc.) already solves the task with zero permanent tool-schema overhead.
4. **Free / Open-Source Preference:** Prefer 100% free, local open-source, or official vendor keyless MCP servers; label paid or rate-limited freemium SaaS tiers clearly.

## 2. Skills Search Workflow (Trusted Repos First, Timeout-Safe)
**Important (LeaderboardCoup, Dec 2026):** Do **not** trust raw `skills.sh` Hot/Trending install counts alone — public leaderboard metrics have been poisoned by counterfeit skills hosted on `surge.sh` and throwaway `-kit` GitHub repos.

1. **Check verified official repos first via `gh api`:** `anthropics/skills`, `openai/skills` (`skills/.curated/`), `vercel-labs/agent-skills`, `addyosmani/agent-skills`, `obra/superpowers`.
2. **Query `skills.sh` with `--owner` or specific keywords** — **never** run bare `npx skills find` without arguments (it enters an interactive TUI and hangs agent shells):

```bash
NO_COLOR=1 npx --yes --ignore-scripts skills find "<specific keywords>"
```

- Enforce an explicit command timeout (`<= 45s`) and use specific queries (e.g., `"react testing"`, `"docker ci"`, `"openapi"`).
- Fallback curated index via `gh`:
  ```bash
  gh api repos/VoltAgent/awesome-agent-skills/readme -H "Accept: application/vnd.github.raw"
  ```

## 3. MCP Server Discovery Workflow (Official Registry v0.1)
Query the unauthenticated Official MCP Registry REST API (`<= 15s` timeout):

```bash
curl -fsSL --max-time 15 "https://registry.modelcontextprotocol.io/v0.1/servers?search=<query>&version=latest&limit=10"
```

- Prioritize verified vendor reverse-DNS namespaces (`com.<vendor>/*`, `ai.<vendor>/*`, `dev.<vendor>/*`) and official `modelcontextprotocol/servers`; require a valid `repository.url`.
- Prefer `Stdio` (pinned version) or `Streamable HTTP` (`"url"`). Flag legacy HTTP+SSE (`/sse`) as unsupported natively in Antigravity.
- Verify pricing/auth terms directly before recommending.

## 4. Quality & Provenance Audit (Mandatory Before Recommending)
1. **For Skills:** Verify the exact GitHub owner namespace and pin a commit SHA. Reject `surge.sh` links, throwaway `-kit` clones, or instructions that auto-run uninspected remote setup scripts. Inspect `SKILL.md` and any bundled scripts before recommending.
2. **For MCP Servers:** Audit via `gh repo view <owner>/<repo> --json stargazerCount,pushedAt,isArchived,licenseInfo`. Inspect required env vars/scopes, OSS license, and tool count.

## 5. Present Options & Safe Installation Gate
Present the top 1–3 verified matches concisely and **wait for explicit user confirmation** before installing (never run blind `npx skills add -g -y`):
- **Skills:** Copy audited files from a pinned commit SHA into a **real directory** (no Windows NTFS junctions, UTF-8 without BOM, LF) under `<project>/.agents/skills/<name>/` (default) or `~/.agents/skills/<name>/` (cross-project), then run `node --test "$HOME/.agents/tests/*.test.mjs"`.
- **MCP Servers:** Default to **project-local** scope (Antigravity: `<project>/.agents/mcp_config.json`, or `<project>/.agents/plugins/<name>/` when bundling companion skills/rules/hooks; Codex: `<project>/.codex/config.toml`). For cross-project 100% free servers, edit `~/.agents/mcp_config.json`, run `node "$HOME/.agents/shared-mcp.mjs" --apply` and `--check`, pin exact versions (`--python 3.12` for Python `uvx`), use canonical `"url"`, never hardcode tokens, and prefer `enabledTools` allowlists.
