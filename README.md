# qoder-hermes-memory

Persistent memory for [Qoder CLI](https://qoder.com), ported from [pi-hermes-memory](https://www.npmjs.com/package/pi-hermes-memory). Saves user preferences, project conventions, corrections, and facts across sessions using markdown-backed storage with FTS5 search.

## Features

- **Persistent memory** — survives across sessions (markdown files in `~/.qoder/hermes-memory/`)
- **Full-text search** — SQLite FTS5 index for fast recall
- **Three targets** — agent notes, user profile, project-specific
- **Session injection** — memories auto-injected at session start via hook
- **MCP tools** — `memory`, `memory_search`, `memory_insights`

## Requirements

- [Qoder CLI](https://qoder.com)
- Node.js >= 20

## Installation

```bash
qodercli plugins install github:sturban/qoder-hermes-memory
```

Or from a local clone:

```bash
cd qoder-hermes-memory && npm install --silent
qodercli plugins install .
```

Then `/plugins reload` or restart.

## Usage

The agent automatically:
- Saves memories when you express preferences or correct it
- Recalls memories at session start
- Searches memories when prior context is relevant

Manual commands:
- `/memory-insights` — show all stored memories
- `/memory-search` — search memories by keyword

## Storage

```
~/.qoder/hermes-memory/
├── MEMORY.md          # Agent notes (global)
├── USER.md            # User profile (global)
├── memory.db          # SQLite FTS5 search index
└── projects/
    └── <project>/
        └── MEMORY.md  # Project-specific notes
```

Override location with `HERMES_MEMORY_DIR` env var.

## Architecture

```
qoder-hermes-memory/
├── .qoder-plugin/plugin.json   # Plugin manifest
├── .mcp.json                   # MCP server declaration
├── server/
│   ├── index.js                # MCP server (tools)
│   ├── memory-store.js         # Markdown CRUD (§-delimited)
│   └── search-index.js         # SQLite FTS5
├── skills/memory/SKILL.md      # Agent skill (when to save/recall)
├── hooks/hooks.json            # SessionStart injection
├── scripts/inject-memory.mjs   # Hook script
└── commands/                   # /memory-insights, /memory-search
```

## Roadmap

- [ ] Auto-consolidation when memory is full (LLM-driven merge)
- [ ] Background review (extract memories from conversation)
- [ ] Correction detection (detect when user corrects agent)
- [ ] Session search (index Qoder session history)
- [ ] Procedural skills (save learned workflows as SKILL.md)

## License

MIT
