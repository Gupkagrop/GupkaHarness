<div align="center">

# 🧭 GupkaHarness

**Универсальный агентный SSOT и Starter Kit для Antigravity, Codex, Claude Code и Cursor — Agent-First развёртывание**

[English](README.md) · [Русский](README.ru.md)

[![CI](https://github.com/Gupkagrop/GupkaHarness/actions/workflows/ci.yml/badge.svg)](https://github.com/Gupkagrop/GupkaHarness/actions/workflows/ci.yml)
[![Node.js >=22.1](https://img.shields.io/badge/Node.js-%3E%3D22.1-339933?logo=node.js&logoColor=white)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue)](package.json)
[![Cross-Platform](https://img.shields.io/badge/OS-Windows%20%7C%20macOS%20%7C%20Linux-4B5563)](docs/manual-setup.md)
[![Antigravity-First](https://img.shields.io/badge/primary-Google%20Antigravity-4285F4)](docs/agent-adapters.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

</div>

---

## 🚀 Разверни через своего ИИ-агента (рекомендуемый способ)

Отправь этот промпт в **Google Antigravity**, **Codex CLI**, **Claude Code** или **Cursor** — агент сам проверит систему, покажет план изменений через `--dry-run`, запросит подтверждение перед перезаписью существующих файлов, сделает резервные копии и прогонит автотесты:

```text
Клонируй https://github.com/Gupkagrop/GupkaHarness (или изучи локально) и строго выполни инструкцию из AGENT_SETUP.md.
Сначала проверь окружение и запусти `node scripts/bootstrap.mjs --dry-run`, покажи мне список CREATE / SKIP / MERGE и дождись подтверждения перед запуском `--apply --backup`.
После установки проверь `node "$HOME/.agents/shared-mcp.mjs" --check` и `node --test "$HOME/.agents/tests/*.test.mjs"`.
```

Полный машиночитаемый протокол находится в [AGENT_SETUP.md](AGENT_SETUP.md) (на английском — для максимальной точности любого агента).

---

## Зачем нужен GupkaHarness?

Современная агентная разработка строится на формуле **`Agent = Model + Harness`**: сила модели превращается в надёжный код только вместе с компактным **единым источником правды (SSOT)**, детерминированными проверками (**Guides + Sensors**), механической защитой и гигиеной контекста.

GupkaHarness устраняет рассинхрон конфигов между средами: всё хранится в одном месте (`~/.agents/`), а клиенты подключаются тонкими адаптерами:

```mermaid
flowchart LR
    Repo["GupkaHarness"] -->|"bootstrap.mjs"| SSOT["~/.agents/ (SSOT)\nAGENTS.md · mcp_config.json\nskills/ · templates/ · scripts/ · memory/"]
    SSOT -->|"shared-mcp.mjs --apply"| AG["~/.gemini/config/ (Antigravity)\nGEMINI.md · rules/ · hooks.json\nrules.json · skills.json · mcp_config.json"]
    SSOT -->|"автосинхронизация если найден"| CX["~/.codex/ (Codex CLI)\nconfig.toml managed block\nAGENTS.md зеркало правил"]
    SSOT -.->|"тонкие указатели (docs)"| Others["Claude Code · Cursor · Gemini CLI"]
```

- **Ноль дрейфа:** меняешь `~/.agents/AGENTS.md` или `~/.agents/mcp_config.json` один раз и запускаешь `shared-mcp.mjs --apply`.
- **Экономия контекста и KV-кэша:** строгие лимиты (`AGENTS.md <= 80` строк, `GEMINI.md <= 30` строк), ленивые `SKILL.md` и фильтрация инструментов MCP (`enabledTools`).
- **Механическая безопасность без лишнего трения:** `PreToolUse`-хук (`safety-guard.mjs`) запрашивает подтверждение только для необратимых команд (`git push --force`, `git reset --hard`, `git clean -f`, `DROP`/`TRUNCATE`), не мешая обычной работе и очистке локальных папок.
- **Без привязки к языкам:** никаких жёстких списков языков программирования — подходит под любой стек.

---

## Что внутри

| Слой | Компонент | Назначение |
|---|---|---|
| **Ядро SSOT** | `starter/agents/AGENTS.md` | Компактные общие правила (`<= 80` строк): Guides + Sensors, Ratchet, Build to Delete, гигиена контекста |
| **Реестр MCP** | `starter/agents/mcp_config.json` | 5 полностью бесплатных keyless MCP с закреплёнными версиями (`basic-memory` — 8 тулов, `chrome-devtools`, `fetch`, `deepwiki`, `microsoft-learn`) |
| **Синхронизатор** | `starter/agents/shared-mcp.mjs` | Zero-deps атомарный sync для Antigravity и Codex (`--target auto\|antigravity\|codex\|all`, откат при ошибке) |
| **Хук безопасности** | `starter/agents/scripts/safety-guard.mjs` | Кроссплатформенный `PreToolUse`-охранник для Antigravity (git/SQL-защита без перегибов, fail-safe `force_ask` при ошибке парсинга) |
| **5 скилов** | `starter/agents/skills/` | `project-harness-init`, `pre-commit-verify`, `harness-ratchet`, `handoff`, `find-skills` |
| **8 шаблонов** | `starter/agents/templates/` | `AGENTS.md`, `TASK.md`, `CONTINUITY.md`, `.gitignore`, `.antigravityignore`, `.repomixignore`, шаблоны хуков |
| **Политика памяти** | `starter/agents/memory/INDEX.md` | Строгий регламент `basic-memory`: по умолчанию только SSOT (`<ProjectName>-<Purpose>` для редких проектных заметок) |
| **Тонкий слой IDE** | `starter/gemini/` | Antigravity `GEMINI.md` (`<= 30` строк) + модульные `model_decision` правила (`mcp-guidelines.md`, `orchestration-guide.md`) |
| **Установщик** | `scripts/bootstrap.mjs` | Безопасный `--dry-run` по умолчанию, бэкапы, аккуратный merge `hooks.json` |
| **Тесты** | `tests/` + `starter/agents/tests/` | e2e-установка, синхронизация, защита команд, целостность SSOT и аудит отсутствия личных данных |

---

## Быстрый старт через CLI

```bash
git clone https://github.com/Gupkagrop/GupkaHarness.git
cd GupkaHarness

# 1. Предпросмотр (ничего не записывает на диск)
npm run dry-run

# 2. Безопасная установка с резервными копиями
npm run install:ssot

# 3. Запуск автотестов репозитория
npm test

# 4. Проверка развёрнутого SSOT
node "$HOME/.agents/shared-mcp.mjs" --check
node --test "$HOME/.agents/tests/*.test.mjs"
```

Для ручного развёртывания и особенностей Windows (PowerShell 5.1/7), macOS и Linux см. [docs/manual-setup.md](docs/manual-setup.md).

---

## 📚 Почему важно регулярно читать свежие статьи по агентной разработке

Фронтирные модели быстро меняются — **харнесс нельзя настроить один раз и забыть**. Вчерашние «костыли» в промптах начинают просто сжигать токены и мешать новым моделям, а свежие протоколы (Streamable HTTP MCP, `enabledTools`, lifecycle hooks, паттерн Generator vs. Evaluator) заметно повышают надёжность агента.

Периодически сверяй свой `~/.agents/` с первоисточниками: **Anthropic Engineering**, **OpenAI Engineering / `AGENTS.md`**, **Google Antigravity Docs**, **Martin Fowler / Thoughtworks** и спецификацией **Model Context Protocol** — и регулярно удаляй устаревшие правила по принципу **Build to Delete**.

👉 Регламент ревизии, список первоисточников и готовый промпт для аудита SSOT лежат в [docs/staying-current.md](docs/staying-current.md).

---

## Документация

- [AGENT_SETUP.md](AGENT_SETUP.md) — пошаговый протокол развёртывания для ИИ-агента
- [docs/architecture.md](docs/architecture.md) — Harness Engineering, 3-слойный SSOT, Guides vs. Sensors, KV-кэш
- [docs/agent-adapters.md](docs/agent-adapters.md) — Google Antigravity, автосинхронизация Codex CLI, Claude Code, Cursor, Gemini CLI
- [docs/manual-setup.md](docs/manual-setup.md) — ручная установка на Windows / macOS / Linux и частые грабли
- [docs/skills-and-mcp-catalog.md](docs/skills-and-mcp-catalog.md) — встроенные скилы/MCP, принцип CLI-First и ссылки на внешние скилы
- [docs/staying-current.md](docs/staying-current.md) — как держать харнесс актуальным по свежим исследованиям

---

## Структура репозитория

```text
GupkaHarness/
├── AGENT_SETUP.md              # Agent-First протокол развёртывания
├── AGENTS.md                   # Карта репозитория (dogfooding стандарта)
├── README.md                   # Английский обзор (основной)
├── README.ru.md                # Русский обзор
├── package.json                # Zero-deps скрипты (Node.js >=22.1)
├── docs/                       # Архитектура, адаптеры, ручная установка, каталог, гид по исследованиям
├── scripts/
│   └── bootstrap.mjs           # Кроссплатформенный установщик (--dry-run, backup, merge)
├── starter/
│   ├── agents/                 # Портативный SSOT ~/.agents/
│   └── gemini/                 # Тонкий слой Antigravity ~/.gemini/config/
└── tests/                      # Автотесты + проверка отсутствия личных данных
```

## Лицензия

Проект распространяется под лицензией [MIT](LICENSE).
