import Database from "better-sqlite3";

export class SearchIndex {
  constructor(dbPath) {
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project TEXT,
        target TEXT NOT NULL,
        category TEXT,
        content TEXT NOT NULL,
        created TEXT DEFAULT (date('now')),
        last_referenced TEXT DEFAULT (date('now'))
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
        content,
        content='memories',
        content_rowid='id'
      );
      CREATE TRIGGER IF NOT EXISTS memories_ai AFTER INSERT ON memories BEGIN
        INSERT INTO memory_fts(rowid, content) VALUES (new.id, new.content);
      END;
      CREATE TRIGGER IF NOT EXISTS memories_ad AFTER DELETE ON memories BEGIN
        INSERT INTO memory_fts(memory_fts, rowid, content) VALUES ('delete', old.id, old.content);
      END;
      CREATE TRIGGER IF NOT EXISTS memories_au AFTER UPDATE ON memories BEGIN
        INSERT INTO memory_fts(memory_fts, rowid, content) VALUES ('delete', old.id, old.content);
        INSERT INTO memory_fts(rowid, content) VALUES (new.id, new.content);
      END;
    `);

    this._insert = this.db.prepare(
      "INSERT INTO memories (project, target, category, content) VALUES (?, ?, ?, ?)"
    );
    this._deleteByContent = this.db.prepare(
      "DELETE FROM memories WHERE target = ? AND content LIKE ?"
    );
    this._search = this.db.prepare(`
      SELECT m.id, m.project, m.target, m.category, m.content, m.created
      FROM memory_fts f
      JOIN memories m ON m.id = f.rowid
      WHERE memory_fts MATCH ?
      ORDER BY rank
      LIMIT ?
    `);
    this._searchFallback = this.db.prepare(`
      SELECT id, project, target, category, content, created
      FROM memories
      WHERE content LIKE ?
      ORDER BY last_referenced DESC
      LIMIT ?
    `);
  }

  clearAll() {
    this.db.exec("DELETE FROM memories");
  }

  indexMemory(project, target, content, category) {
    this._insert.run(project, target, category || null, content);
  }

  removeMemory(target, contentSubstring) {
    this._deleteByContent.run(target, `%${contentSubstring}%`);
  }

  search(query, { project = null, target = null, limit = 10 } = {}) {
    const ftsQuery = query
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => `"${w.replace(/"/g, '""')}"`)
      .join(" ");

    let results;
    try {
      results = this._search.all(ftsQuery, limit);
    } catch {
      results = this._searchFallback.all(`%${query}%`, limit);
    }

    if (project) results = results.filter((r) => r.project === project);
    if (target) results = results.filter((r) => r.target === target);

    return results;
  }

  close() {
    this.db.close();
  }
}
