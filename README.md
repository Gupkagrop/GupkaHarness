<div align="center">

# 🧭 GupkaHarness

**Universal Agentic SSOT & Harness Kit for Antigravity, Codex, Claude Code & Cursor — Agent-First Deploy**

[English](README.md) · [Русский](README.ru.md)

[![CI](https://github.com/Gupkagrop/GupkaHarness/actions/workflows/ci.yml/badge.svg)](https://github.com/Gupkagrop/GupkaHarness/actions/workflows/ci.yml)
[![Node.js >=22.1](https://img.shields.io/badge/Node.js-%3E%3D22.1-339933?logo=node.js&logoColor=white)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue)](package.json)
[![Cross-Platform](https://img.shields.io/badge/OS-Windows%20%7C%20macOS%20%7C%20Linux-4B5563)](docs/manual-setup.md)
[![Antigravity-First](https://img.shields.io/badge/primary-Google%20Antigravity-4285F4)](docs/agent-adapters.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

</div>

---

## 🚀 Deploy With Your AI Agent (Recommended)

Send this prompt to **Google Antigravity**, **Codex CLI**, **Claude Code**, or **Cursor** — the agent will inspect your machine, preview every change with `--dry-run`, ask for confirmation before touching existing files, install with automatic backups, and verify everything via tests:

```text
Clone https://github.com/Gupkagrop/GupkaHarness (or inspect it locally) and read AGENT_SETUP.md strictly from top to bottom.
Run environment checks and `node scripts/bootstrap.mjs --dry-run` first, show me the planned CREATE / SKIP / MERGE actions, and wait for my confirmation before running `--apply --backup`.
After installation, verify `node "$HOME/.agents/shared-mcp.mjs" --check` and `node --test "$HOME/.agents/tests/*.test.mjs"`.
```

See the full machine-readable deployment protocol in [AGENT_SETUP.md](AGENT_SETUP.md).

---

## Why GupkaHarness?

Modern agentic engineering boils down to **`Agent = Model + Harness`**: raw model capability only translates into reliable software when paired with a lean **Single Source of Truth (SSOT)**, deterministic feedback loops (**Guides + Sensors**), mechanical guardrails, and clean context hygiene.

GupkaHarness eliminates config drift between coding agents by storing everything once in `~/.agents/` and wiring thin client adapters:

```mermaid
flowchart LR
    Repo["GupkaHarness"] -->|"bootstrap.mjs"| SSOT["~/.agents/ (SSOT)\nAGENTS.md · mcp_config.json\nskills/ · templates/ · scripts/ · memory/"]
    SSOT -->|"shared-mcp.mjs --apply"| AG["~/.gemini/config/ (Antigravity)\nGEMINI.md · rules/ · hooks.json\nrules.json · skills.json · mcp_config.json"]
    SSOT -->|"auto-sync if installed"| CX["~/.codex/ (Codex CLI)\nconfig.toml managed block\nAGENTS.md generated mirror"]
    SSOT -.->|"thin pointers (docs)"| Others["Claude Code · Cursor · Gemini CLI"]
```

- **Zero drift:** Edit `~/.agents/AGENTS.md` or `~/.agents/mcp_config.json` once, run `shared-mcp.mjs --apply`.
- **Lean context prefix:** Strict line budgets (`AGENTS.md <= 80` lines, `GEMINI.md <= 30` lines), lazy-loaded `SKILL.md` skills, and MCP tool allowlists keep KV caches warm and token spend low.
- **Deterministic safety:** Mechanical `PreToolUse` hook (`safety-guard.mjs`) forces confirmation on irreversible commands (`git push --force`, `git reset --hard`, `git clean -f`, `DROP`/`TRUNCATE`) without adding friction to routine edits or local cleanups.
- **Language-agnostic:** Prescribes zero default programming languages — adapts cleanly to any stack.

---

## What's Inside

| Layer | Component | Purpose |
|---|---|---|
| **Core SSOT** | `starter/agents/AGENTS.md` | Lean global rules (`<= 80` lines): Guides + Sensors, Ratchet, Build to Delete, context hygiene |
| **MCP Registry** | `starter/agents/mcp_config.json` | 5 genuinely free keyless MCPs with pinned versions (`basic-memory` trimmed to 8 tools, `chrome-devtools`, `fetch`, `deepwiki`, `microsoft-learn`) |
| **Sync Engine** | `starter/agents/shared-mcp.mjs` | Zero-deps atomic syncer for Antigravity and Codex (`--target auto\|antigravity\|codex\|all`, rollback on error) |
| **Safety Hook** | `starter/agents/scripts/safety-guard.mjs` | Cross-platform Antigravity `PreToolUse` guard (low-friction git/SQL guard, fail-safe `force_ask` on parse error) |
| **5 Bundled Skills** | `starter/agents/skills/` | `project-harness-init`, `pre-commit-verify`, `harness-ratchet`, `handoff`, `find-skills` |
| **8 Templates** | `starter/agents/templates/` | `AGENTS.md`, `TASK.md`, `CONTINUITY.md`, `.gitignore`, `.antigravityignore`, `.repomixignore`, hook templates |
| **Memory Policy** | `starter/agents/memory/INDEX.md` | Strict SSOT-first `basic-memory` indexing policy (`<ProjectName>-<Purpose>` for rare project notes) |
| **Thin Client Layer** | `starter/gemini/` | Antigravity `GEMINI.md` (`<= 30` lines) + `model_decision` rules (`mcp-guidelines.md`, `orchestration-guide.md`) |
| **Installer** | `scripts/bootstrap.mjs` | Safe `--dry-run` default, automatic backups, non-destructive `hooks.json` merge |
| **Test Suite** | `tests/` + `starter/agents/tests/` | Bootstrap e2e, sync, safety guard, integrity checks, and public-repo sanitization gate |

---

## CLI Quick Start

```bash
git clone https://github.com/Gupkagrop/GupkaHarness.git
cd GupkaHarness

# 1. Preview changes (writes nothing to disk)
npm run dry-run

# 2. Install safely with automatic backups
npm run install:ssot

# 3. Verify the repository test suite
npm test

# 4. Verify your installed SSOT
node "$HOME/.agents/shared-mcp.mjs" --check
node --test "$HOME/.agents/tests/*.test.mjs"
```

Prefer manual installation or OS-specific tips (Windows PowerShell 5.1/7, macOS, Linux)? Follow [docs/manual-setup.md](docs/manual-setup.md).

---

## 📚 Keep Your Harness Sharp (Continuous Learning)

Frontier models evolve fast — **an agent harness is a living system, not a one-time setup**. Workarounds that prevented mistakes six months ago often turn into wasted tokens and unnecessary friction once newer models ship. Meanwhile, new standards (Streamable HTTP MCP, tool allowlists, lifecycle hooks, generator-vs-evaluator loops) unlock major reliability gains.

Regularly review primary engineering research from **Anthropic Engineering**, **OpenAI Engineering / `AGENTS.md`**, **Google Antigravity Docs**, **Martin Fowler / Thoughtworks**, and the **Model Context Protocol** spec — and apply **Build to Delete** whenever a workaround is no longer needed.

👉 Read the full cadence, primary-source reading list, and a ready-to-use **monthly SSOT audit prompt** in [docs/staying-current.md](docs/staying-current.md).

---

## Documentation

- [AGENT_SETUP.md](AGENT_SETUP.md) — Step-by-step protocol for AI agents executing deployment
- [docs/architecture.md](docs/architecture.md) — Harness Engineering, 3-layer SSOT, Guides vs. Sensors, KV-cache & context economics
- [docs/agent-adapters.md](docs/agent-adapters.md) — Google Antigravity (first-class), Codex CLI auto-sync, Claude Code, Cursor & Gemini CLI adapters
- [docs/manual-setup.md](docs/manual-setup.md) — Manual installation across Windows, macOS, and Linux + common pitfalls
- [docs/skills-and-mcp-catalog.md](docs/skills-and-mcp-catalog.md) — Bundled skills/MCPs, CLI-first rule, and curated external links
- [docs/staying-current.md](docs/staying-current.md) — Keeping your harness sharp with fresh agentic engineering research

---

## Repository Structure

```text
GupkaHarness/
├── AGENT_SETUP.md              # Agent-First deployment protocol
├── AGENTS.md                   # Repo operational map (dogfooding the standard)
├── README.md                   # English overview (primary)
├── README.ru.md                # Russian overview (secondary)
├── package.json                # Zero-deps scripts (Node.js >=22.1)
├── docs/                       # Architecture, adapters, manual setup, catalog, research guide
├── scripts/
│   └── bootstrap.mjs           # Cross-platform installer (--dry-run, backup, merge)
├── starter/
│   ├── agents/                 # Portable ~/.agents/ SSOT payload
│   └── gemini/                 # Thin Antigravity ~/.gemini/config/ layer
└── tests/                      # Automated tests + privacy sanitization gate
```

## License

Released under the [MIT License](LICENSE).
