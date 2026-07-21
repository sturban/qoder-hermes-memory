---
name: memory
description: "Persistent memory system. Use memory tools to save and recall user preferences, project conventions, corrections, and important facts across sessions. Activates when the user shares preferences, corrects you, establishes conventions, or when you need to recall prior context."
---

# Persistent Memory

You have access to persistent memory via MCP tools (`mcp__qoder-hermes-memory__*`). Memories survive across sessions.

## When to SAVE memories

- User states a preference ("I prefer TypeScript over JavaScript")
- User corrects you ("No, use pnpm not npm")
- A project convention is established ("We use kebab-case for files")
- An important fact is learned ("The API key is in .env.local")
- A tool quirk is discovered ("git on G: needs longpaths enabled")

## When to SEARCH memories

- Starting a new session on a familiar project
- Before making decisions the user has previously expressed opinions on
- When you recall the user mentioning something before but don't have it in context

## Tools

| Tool | Use for |
|------|---------|
| `memory` (action=add) | Save a new memory |
| `memory` (action=replace) | Update an existing memory |
| `memory` (action=remove) | Delete an outdated memory |
| `memory_search` | Full-text search across all memories |
| `memory_insights` | List everything currently remembered |

## Targets

- **memory** — Agent notes (conventions, tool quirks, insights)
- **user** — User profile (preferences, communication style, expertise)
- **project** — Project-specific notes (only relevant in current project)

## Rules

1. Keep entries concise (1-2 sentences max)
2. Don't store secrets, tokens, or passwords
3. Don't store things already in AGENTS.md or CONTEXT.md
4. Prefer replacing over adding duplicates
5. Remove memories that are no longer true
