# Client Adapters: Antigravity, Codex, Claude Code, Cursor & Gemini CLI

GupkaHarness treats **`~/.agents/`** as the single source of truth and keeps every client-specific config minimal and synchronized.

## Comparison Matrix

| Client | Native Integration | Automated by `shared-mcp.mjs`? | Global Entrypoint |
|---|---|---|---|
| **Google Antigravity** (primary) | `rules.json`, `skills.json`, `mcp_config.json`, `hooks.json`, `rules/*.md` | **Yes** (default) | `~/.gemini/config/` |
| **OpenAI Codex CLI** | Managed `# BEGIN shared Antigravity MCP` block + generated `AGENTS.md` | **Yes** (auto if `~/.codex/config.toml` exists, or `--target codex\|all`) | `~/.codex/` |
| **Claude Code** | Thin pointer in `CLAUDE.md` + optional symlinked skills | No (2-line setup below) | `~/.claude/CLAUDE.md` |
| **Cursor** | Native repo `AGENTS.md` + plain-text User Rules / `<project>/.cursor/rules/*.mdc` | No (2-line setup below) | Settings / `<project>/.cursor/rules/` |
| **Gemini CLI** | Thin pointer in `~/.gemini/GEMINI.md` | No (2-line setup below) | `~/.gemini/GEMINI.md` |

---

## 1. Google Antigravity (First-Class)

`scripts/bootstrap.mjs` configures:
- **`~/.gemini/config/rules.json`** — registers `~/.agents/AGENTS.md` directly (no duplicate copy).
- **`~/.gemini/config/skills.json`** — registers `~/.agents/skills/` directly (must be real directories on Windows, never NTFS junctions).
- **`~/.gemini/config/mcp_config.json`** — synced mirror of `~/.agents/mcp_config.json` (never edit this mirror directly).
- **`~/.gemini/config/GEMINI.md`** — thin Antigravity-only layer (`<= 30` lines). Keep `GEMINI.md` separate from `AGENTS.md`.
- **`~/.gemini/config/rules/`** — modular `trigger: model_decision` rules (`mcp-guidelines.md`, `orchestration-guide.md`) loaded only when relevant.
- **`~/.gemini/config/hooks.json`** — uses **top-level named hook keys** (do **not** wrap entries inside `{"hooks": ...}`):

```json
{
  "destructive-command-guard": {
    "enabled": true,
    "PreToolUse": [
      {
        "matcher": "run_command",
        "hooks": [
          {
            "type": "command",
            "command": "node \"/abs/path/to/.agents/scripts/safety-guard.mjs\"",
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

### Important Antigravity Notes
- **Workspace MCP plugins:** Project-specific MCP servers belong in `<project>/.agents/plugins/<name>/{plugin.json,mcp_config.json}` (a bare `<project>/.agents/mcp_config.json` is not auto-discovered).
- **Streamable HTTP transport:** Remote MCP servers use the canonical `"url"` key (legacy `"serverUrl"` / HTTP+SSE are deprecated).
- **Workspace Trust:** Keep Restricted Mode enabled when inspecting untrusted repositories.

---

## 2. OpenAI Codex CLI (Auto-Synced)

When `~/.codex/config.toml` exists (or when `--target codex` / `--target all` is passed), `shared-mcp.mjs`:
1. Manages **only** the block between `# BEGIN shared Antigravity MCP` and `# END shared Antigravity MCP` inside `~/.codex/config.toml`, leaving all personal settings untouched.
2. Launches stdio MCP servers through `node "$HOME/.agents/shared-mcp.mjs" --launch <name>` so Windows quoting and `npx` resolution remain reliable.
3. Translates `enabledTools` / `disabledTools` into Codex TOML `enabled_tools` / `disabled_tools`.
4. Generates `~/.codex/AGENTS.md` with the marker `<!-- Generated from the shared .agents/AGENTS.md. -->`. It refuses to overwrite a personal `~/.codex/AGENTS.md` that lacks the marker (and safely preserves a leading `DELEGATOR_HOOK` block if present).

---

## 3. Claude Code

Add this thin `@`-import pointer to `~/.claude/CLAUDE.md` (or a repository's `CLAUDE.md`):

```markdown
@~/.agents/AGENTS.md

For project-specific commands and boundaries, follow @AGENTS.md.
```

You can also inspect or copy selected skills from `~/.agents/skills/<name>/` into `~/.claude/skills/<name>/` (or symlink on macOS/Linux).

---

## 4. Cursor

Cursor natively reads a repository's root `AGENTS.md` without extra setup. For global rules, paste a short pointer into **Cursor Settings -> Rules -> User Rules** (stored as plain text in Cursor's app settings):

```text
Follow ~/.agents/AGENTS.md for global engineering practices and the repository AGENTS.md for exact build/test commands, boundaries, and gotchas.
```

For project-scoped rules that need glob matching or YAML frontmatter, create `<project>/.cursor/rules/ssot.mdc` (`.mdc` files are project-only):

```markdown
---
description: Load the shared SSOT and repository AGENTS.md conventions
alwaysApply: true
---
Follow `~/.agents/AGENTS.md` for global engineering practices and the repository `AGENTS.md` for exact build/test commands, boundaries, and gotchas.
```

---

## 5. Gemini CLI

Add a thin pointer in `~/.gemini/GEMINI.md` (separate from Antigravity's `~/.gemini/config/GEMINI.md`):

```markdown
Read `~/.agents/AGENTS.md` for global conventions and the repository `AGENTS.md` for project-specific commands and boundaries.
```
