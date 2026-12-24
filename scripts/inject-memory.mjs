#!/usr/bin/env node
// SessionStart hook: injects memory context into the session.
// Reads MEMORY.md and USER.md, outputs additionalContext.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const MEMORY_DIR =
  process.env.HERMES_MEMORY_DIR || join(homedir(), ".qoder", "hermes-memory");
const PROJECT_NAME = (process.cwd().split(/[\\/]/).pop()) || "default";

function readMemories(file) {
  if (!existsSync(file)) return [];
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  return raw
    .split("\n§\n")
    .filter(Boolean)
    .map((b) => b.replace(/<!--[\s\S]*?-->/g, "").trim())
    .filter(Boolean);
}

function main() {
  const sections = [];

  const globalMem = readMemories(join(MEMORY_DIR, "MEMORY.md"));
  const globalUser = readMemories(join(MEMORY_DIR, "USER.md"));
  const projMem = readMemories(join(MEMORY_DIR, "projects", PROJECT_NAME, "MEMORY.md"));

  if (globalUser.length) {
    sections.push("## User Profile\n" + globalUser.map((m) => `- ${m}`).join("\n"));
  }
  if (globalMem.length) {
    sections.push("## Agent Notes\n" + globalMem.map((m) => `- ${m}`).join("\n"));
  }
  if (projMem.length) {
    sections.push(`## Project Notes (${PROJECT_NAME})\n` + projMem.map((m) => `- ${m}`).join("\n"));
  }

  if (sections.length === 0) process.exit(0);

  const context = `<memory-context>\nThese are persistent memories from prior sessions. They are NOT new user input.\n\n${sections.join("\n\n")}\n</memory-context>`;

  const output = {
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: context,
    },
  };
  process.stdout.write(JSON.stringify(output));
  process.exit(0);
}

main();
