#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MemoryStore } from "./memory-store.js";
import { SearchIndex } from "./search-index.js";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";

const MEMORY_DIR =
  process.env.HERMES_MEMORY_DIR ||
  join(homedir(), ".qoder", "hermes-memory");
const PROJECT_DIR = process.cwd();
const PROJECT_NAME = PROJECT_DIR.split(/[\\/]/).pop() || "default";

mkdirSync(MEMORY_DIR, { recursive: true });
mkdirSync(join(MEMORY_DIR, "projects", PROJECT_NAME), { recursive: true });

const globalStore = new MemoryStore(MEMORY_DIR, 5000);
const projectStore = new MemoryStore(
  join(MEMORY_DIR, "projects", PROJECT_NAME),
  5000
);
const searchIndex = new SearchIndex(join(MEMORY_DIR, "memory.db"));

// Rebuild search index from markdown (source of truth) on startup
searchIndex.clearAll();
for (const [store, project] of [[globalStore, null], [projectStore, PROJECT_NAME]]) {
  for (const target of ["memory", "user"]) {
    const entries = store.list(target);
    for (const entry of entries) {
      searchIndex.indexMemory(project, target, entry.text, entry.category);
    }
  }
}

const server = new McpServer({
  name: "qoder-hermes-memory",
  version: "0.1.0",
});

server.tool(
  "memory",
  "Add, replace, or remove persistent memories. Use to save user preferences, project conventions, corrections, and important facts across sessions.",
  {
    action: z.enum(["add", "replace", "remove"]).describe("Operation to perform"),
    target: z.enum(["memory", "user", "project"]).describe("memory=agent notes, user=user profile/preferences, project=project-specific notes"),
    content: z.string().describe("The memory content to add (or new content for replace)"),
    old_text: z.string().optional().describe("Substring to match for replace/remove"),
    category: z.enum(["preference", "convention", "correction", "insight", "tool-quirk", "failure"]).optional().describe("Category for the memory"),
  },
  async ({ action, target, content, old_text, category }) => {
    const store = target === "project" ? projectStore : globalStore;
    const storeTarget = target === "project" ? "memory" : target;

    if (action === "add") {
      const result = store.add(storeTarget, content, category);
      if (result.ok) {
        searchIndex.indexMemory(
          target === "project" ? PROJECT_NAME : null,
          storeTarget,
          content,
          category
        );
      }
      return { content: [{ type: "text", text: result.ok ? `Added to ${target}: "${content.slice(0, 80)}..."` : result.error }] };
    }

    if (action === "replace") {
      if (!old_text) return { content: [{ type: "text", text: "Error: old_text required for replace" }] };
      const result = store.replace(storeTarget, old_text, content, category);
      if (result.ok) {
        searchIndex.removeMemory(storeTarget, old_text);
        searchIndex.indexMemory(
          target === "project" ? PROJECT_NAME : null,
          storeTarget,
          content,
          category
        );
      }
      return { content: [{ type: "text", text: result.ok ? `Replaced in ${target}` : result.error }] };
    }

    if (action === "remove") {
      if (!old_text) return { content: [{ type: "text", text: "Error: old_text required for remove" }] };
      const result = store.remove(storeTarget, old_text);
      if (result.ok) searchIndex.removeMemory(storeTarget, old_text);
      return { content: [{ type: "text", text: result.ok ? `Removed from ${target}` : result.error }] };
    }

    return { content: [{ type: "text", text: "Unknown action" }] };
  }
);

server.tool(
  "memory_search",
  "Search persistent memories using full-text search. Use when you need to recall user preferences, past corrections, project conventions, or previously saved facts.",
  {
    query: z.string().describe("Search query (natural language)"),
    target: z.enum(["memory", "user", "project", "all"]).optional().describe("Filter by target (default: all)"),
    limit: z.number().optional().describe("Max results (default: 10, max: 20)"),
  },
  async ({ query, target, limit }) => {
    const project = target === "project" ? PROJECT_NAME : null;
    const filterTarget = target === "all" || !target ? null : target === "project" ? "memory" : target;
    const results = searchIndex.search(query, {
      project,
      target: filterTarget,
      limit: Math.min(limit || 10, 20),
    });

    if (results.length === 0) {
      return { content: [{ type: "text", text: "No memories found matching query." }] };
    }

    const formatted = results
      .map((r, i) => `${i + 1}. [${r.target}${r.project ? ` (${r.project})` : ""}] ${r.content}`)
      .join("\n");
    return { content: [{ type: "text", text: formatted }] };
  }
);

server.tool(
  "memory_insights",
  "List all current memories (global + project). Shows what the agent currently remembers.",
  {},
  async () => {
    const sections = [];

    for (const [label, store] of [["Global", globalStore], [`Project (${PROJECT_NAME})`, projectStore]]) {
      const memories = store.list("memory");
      const user = store.list("user");
      if (memories.length || user.length) {
        sections.push(`## ${label}`);
        if (memories.length) {
          sections.push("### Agent Notes");
          memories.forEach((m, i) => sections.push(`${i + 1}. ${m.text.slice(0, 120)}`));
        }
        if (user.length) {
          sections.push("### User Profile");
          user.forEach((m, i) => sections.push(`${i + 1}. ${m.text.slice(0, 120)}`));
        }
      }
    }

    return {
      content: [{ type: "text", text: sections.length ? sections.join("\n") : "No memories stored yet." }],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
