# Manual Setup & Cross-Platform Pitfalls

Use this guide if you prefer not to run the Agent-First protocol ([AGENT_SETUP.md](../AGENT_SETUP.md)) or need OS-specific troubleshooting.

## Prerequisites

| Tool | Required? | Purpose |
|---|---|---|
| **Node.js `>= 22.1.0`** | **Yes** | Runs `bootstrap.mjs`, `shared-mcp.mjs`, `safety-guard.mjs`, and `node --test` |
| **Git** | Recommended | Cloning the repo and running repository workflows |
| **`uv` / `uvx` + Python 3.12** | Optional | Required only for the local `basic-memory` MCP server |
| **GitHub CLI (`gh`)** | Optional | CLI-first GitHub access without extra MCP schema overhead |
| **Chrome v144+** | Optional | Needed only if attaching `chrome-devtools` MCP (`chrome://inspect/#remote-debugging`) |

## Automated CLI Install (Cross-Platform)

```bash
git clone https://github.com/Gupkagrop/GupkaHarness.git
cd GupkaHarness

# Preview every planned file action (no writes)
node scripts/bootstrap.mjs --dry-run

# Apply safely with backups in ~/.agents/.backups/<timestamp>/
node scripts/bootstrap.mjs --apply --backup

# Optional flags:
#   --target auto|antigravity|codex|all
#   --skip-skills
#   --skip-hooks
#   --force        (overwrite differing files after backing them up)
```

## Fully Manual Steps

If you want to inspect and copy each file by hand:

1. Copy `starter/agents/*` into:
   - Windows: `%USERPROFILE%\.agents\`
   - macOS / Linux: `~/.agents/`
2. Copy `starter/gemini/*` into:
   - Windows: `%USERPROFILE%\.gemini\config\`
   - macOS / Linux: `~/.gemini/config/`
3. Create (or merge into) `~/.gemini/config/hooks.json` with a top-level `"destructive-command-guard"` key pointing `"command"` to `node "<abs-path-with-forward-slashes>/.agents/scripts/safety-guard.mjs"` (always quote the script path in case your home directory contains spaces).
4. Run the syncer and verification suite (Bash / Zsh / PowerShell; on Windows `cmd.exe`, use `%USERPROFILE%` instead of `$HOME`):
   ```bash
   node "$HOME/.agents/shared-mcp.mjs" --apply
   node "$HOME/.agents/shared-mcp.mjs" --check
   node --test "$HOME/.agents/tests/*.test.mjs"
   ```

### Windows PowerShell 5.1 Notes

- Do **not** use `&&` or `||` in Windows PowerShell 5.1; separate commands with `;` and check `$LASTEXITCODE`.
- PowerShell does **not** expand `~` for native binaries like `node` (an unexpanded tilde glob can silently run 0 tests with exit `0`). Always quote `"$HOME/.agents/..."` so the same command works on Windows PowerShell, macOS, and Linux.
- Always write config/skill Markdown files in **UTF-8 without BOM** and **LF (`\n`)** line endings.
- **Never use NTFS junctions or symlinks** inside `~/.agents/skills/` — install skills as real directories so every client discovers them reliably.
- Pin **`--python 3.12`** for Python `uvx` MCP servers (avoids native wheel build failures on newer Python releases).

## Common Pitfalls & Fixes

| Symptom | Cause | Fix |
|---|---|---|
| `Codex already has a personal AGENTS.md` | Existing `~/.codex/AGENTS.md` lacks the generated marker | Move your custom lines into `~/.agents/AGENTS.md`, back up the old file, then re-run `shared-mcp.mjs --apply` |
| `hooks.json` silently ignored in Antigravity | Entries wrapped in `{"hooks": ...}` | Move named hook keys (`"destructive-command-guard"`) to the top level of `~/.gemini/config/hooks.json` |
| Remote HTTP MCP fails to connect | Legacy `"serverUrl"` or `/sse` endpoint | Use Streamable HTTP with the canonical `"url"` field |
| New skills/MCPs don't appear | Client loaded prefix at session start | Reload Antigravity / Codex or open a new conversation |
| `basic-memory` fails to start | `uvx` missing or incompatible Python version | Install `uv` and ensure Python 3.12 is available (`uv python install 3.12`) |

## Rollback / Uninstall

- **Restore backups:** Copy the saved files back from `~/.agents/.backups/<YYYYMMDD-HHMMSS-mmm>/` (`agents/`, `gemini/`, `codex/` subdirectories match `~/.agents/`, `~/.gemini/config/`, and `~/.codex/`).
- **Remove the Antigravity safety hook:** Delete the `"destructive-command-guard"` key from `~/.gemini/config/hooks.json`.
- **Remove Codex managed MCP entries:** Delete the block between `# BEGIN shared Antigravity MCP` and `# END shared Antigravity MCP` (inclusive) from `~/.codex/config.toml`.
- **Detach generated Codex rules:** Remove `~/.codex/AGENTS.md` (or remove only the content after `<!-- Generated from the shared .agents/AGENTS.md. -->` if preserving a leading hook block).
