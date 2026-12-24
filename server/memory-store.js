import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { join } from "node:path";

const DELIMITER = "\n§\n";
const META_RE = /\s*<!--\s*created=(\d{4}-\d{2}-\d{2}),\s*last=(\d{4}-\d{2}-\d{2})(?:,\s*category=(\w+))?\s*-->/;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function parseEntries(raw) {
  if (!raw.trim()) return [];
  return raw.replace(/\r\n/g, "\n").split(DELIMITER).filter(Boolean).map((block) => {
    const match = block.match(META_RE);
    const text = block.replace(META_RE, "").replace(/<!--[\s\S]*?-->/g, "").trim();
    return {
      text,
      created: match?.[1] || today(),
      last: match?.[2] || today(),
      category: match?.[3] || null,
    };
  });
}

function serializeEntry(text, category, created) {
  const meta = `<!-- created=${created || today()}, last=${today()}${category ? `, category=${category}` : ""} -->`;
  return `${text} ${meta}`;
}

export class MemoryStore {
  constructor(dir, charLimit = 5000) {
    this.dir = dir;
    this.charLimit = charLimit;
    this.files = {
      memory: join(dir, "MEMORY.md"),
      user: join(dir, "USER.md"),
    };
  }

  _read(target) {
    const file = this.files[target];
    if (!existsSync(file)) return [];
    return parseEntries(readFileSync(file, "utf8"));
  }

  _write(target, entries) {
    const file = this.files[target];
    const content = entries
      .map((e) => serializeEntry(e.text, e.category, e.created))
      .join(DELIMITER);
    const tmp = file + ".tmp";
    writeFileSync(tmp, content + "\n", "utf8");
    renameSync(tmp, file);
  }

  _totalChars(entries) {
    return entries.reduce((sum, e) => sum + e.text.length, 0);
  }

  list(target) {
    return this._read(target);
  }

  add(target, content, category) {
    const entries = this._read(target);
    const duplicate = entries.find(
      (e) => e.text.toLowerCase() === content.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: "Duplicate memory already exists." };
    }

    const newEntries = [...entries, { text: content, created: today(), last: today(), category }];
    if (this._totalChars(newEntries) > this.charLimit) {
      return {
        ok: false,
        error: `Memory full (${this._totalChars(newEntries)}/${this.charLimit} chars). Remove or replace existing entries first.`,
      };
    }

    this._write(target, newEntries);
    return { ok: true };
  }

  replace(target, oldText, newContent, category) {
    const entries = this._read(target);
    const idx = entries.findIndex((e) =>
      e.text.toLowerCase().includes(oldText.toLowerCase())
    );
    if (idx === -1) {
      return { ok: false, error: `No memory matching "${oldText.slice(0, 50)}"` };
    }

    entries[idx] = {
      text: newContent,
      created: entries[idx].created,
      last: today(),
      category: category || entries[idx].category,
    };
    this._write(target, entries);
    return { ok: true };
  }

  remove(target, oldText) {
    const entries = this._read(target);
    const idx = entries.findIndex((e) =>
      e.text.toLowerCase().includes(oldText.toLowerCase())
    );
    if (idx === -1) {
      return { ok: false, error: `No memory matching "${oldText.slice(0, 50)}"` };
    }

    entries.splice(idx, 1);
    this._write(target, entries);
    return { ok: true };
  }
}
