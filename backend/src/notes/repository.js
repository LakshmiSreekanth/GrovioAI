import { all, get, run } from "../db/connection.js";

function normalizeTags(tags) {
  const list = Array.isArray(tags) ? tags : [];
  const cleaned = list
    .map((t) => String(t).trim())
    .filter(Boolean)
    .map((t) => t.toLowerCase());
  return Array.from(new Set(cleaned)).slice(0, 20);
}

export async function listNotes(db, { q, tag, page, pageSize }) {
  const safePage = Math.max(1, Number(page || 1));
  const safePageSize = Math.min(50, Math.max(1, Number(pageSize || 20)));
  const offset = (safePage - 1) * safePageSize;

  const where = [];
  const params = [];

  if (q) {
    // Use SQLite FTS5 for fast search. Prefix query for partial matching.
    // Example: "hello world" => "hello* world*"
    const ftsQuery = String(q)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `${t.replaceAll('"', "")}*`)
      .join(" ");

    where.push(
      "EXISTS (SELECT 1 FROM notes_fts f WHERE f.rowid = n.id AND notes_fts MATCH ?)"
    );
    params.push(ftsQuery || String(q).trim());
  }

  if (tag) {
    where.push(
      "EXISTS (SELECT 1 FROM note_tags nt WHERE nt.note_id = n.id AND nt.tag = ?)"
    );
    params.push(String(tag).toLowerCase());
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = await get(
    db,
    `SELECT COUNT(*) as total FROM notes n ${whereSql}`,
    params
  );

  const rows = await all(
    db,
    `
    SELECT
      n.id, n.title, n.content, n.created_at, n.updated_at,
      (SELECT GROUP_CONCAT(tag, ',') FROM note_tags nt WHERE nt.note_id = n.id) AS tags_csv
    FROM notes n
    ${whereSql}
    ORDER BY datetime(n.updated_at) DESC
    LIMIT ? OFFSET ?
    `,
    [...params, safePageSize, offset]
  );

  return {
    page: safePage,
    pageSize: safePageSize,
    total: totalRow?.total ?? 0,
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      tags: r.tags_csv ? r.tags_csv.split(",").filter(Boolean) : [],
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }))
  };
}

export async function getNote(db, id) {
  const note = await get(
    db,
    `
    SELECT
      n.id, n.title, n.content, n.created_at, n.updated_at,
      (SELECT GROUP_CONCAT(tag, ',') FROM note_tags nt WHERE nt.note_id = n.id) AS tags_csv
    FROM notes n
    WHERE n.id = ?
    `,
    [id]
  );
  if (!note) return null;
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    tags: note.tags_csv ? note.tags_csv.split(",").filter(Boolean) : [],
    createdAt: note.created_at,
    updatedAt: note.updated_at
  };
}

export async function createNote(db, { title, content, tags }) {
  const safeTitle = String(title ?? "").trim().slice(0, 200);
  const safeContent = String(content ?? "");
  const safeTags = normalizeTags(tags);

  const inserted = await run(
    db,
    `INSERT INTO notes (title, content) VALUES (?, ?)`,
    [safeTitle, safeContent]
  );

  const noteId = inserted.lastID;
  await upsertTags(db, noteId, safeTags);
  await createVersion(db, noteId, safeTitle, safeContent);
  return getNote(db, noteId);
}

export async function updateNote(db, id, { title, content, tags }) {
  const existing = await getNote(db, id);
  if (!existing) return null;

  const safeTitle =
    title === undefined ? existing.title : String(title).trim().slice(0, 200);
  const safeContent = content === undefined ? existing.content : String(content);
  const safeTags = tags === undefined ? existing.tags : normalizeTags(tags);

  await run(
    db,
    `
    UPDATE notes
    SET title = ?, content = ?, updated_at = datetime('now')
    WHERE id = ?
    `,
    [safeTitle, safeContent, id]
  );

  await upsertTags(db, id, safeTags);

  // Keep a version snapshot if content/title changed
  if (safeTitle !== existing.title || safeContent !== existing.content) {
    await createVersion(db, id, safeTitle, safeContent);
  }

  return getNote(db, id);
}

export async function deleteNote(db, id) {
  const res = await run(db, `DELETE FROM notes WHERE id = ?`, [id]);
  return res.changes > 0;
}

export async function listTags(db) {
  const rows = await all(
    db,
    `SELECT tag, COUNT(*) as count FROM note_tags GROUP BY tag ORDER BY count DESC, tag ASC`
  );
  return rows.map((r) => ({ tag: r.tag, count: r.count }));
}

export async function listVersions(db, noteId) {
  const rows = await all(
    db,
    `
    SELECT id, note_id, title, content, created_at
    FROM note_versions
    WHERE note_id = ?
    ORDER BY datetime(created_at) DESC
    LIMIT 50
    `,
    [noteId]
  );
  return rows.map((r) => ({
    id: r.id,
    noteId: r.note_id,
    title: r.title,
    content: r.content,
    createdAt: r.created_at
  }));
}

export async function restoreVersion(db, noteId, versionId) {
  const version = await get(
    db,
    `SELECT id, note_id, title, content FROM note_versions WHERE id = ? AND note_id = ?`,
    [versionId, noteId]
  );
  if (!version) return null;

  await run(
    db,
    `UPDATE notes SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?`,
    [version.title, version.content, noteId]
  );
  await createVersion(db, noteId, version.title, version.content);
  return getNote(db, noteId);
}

async function upsertTags(db, noteId, tags) {
  await run(db, `DELETE FROM note_tags WHERE note_id = ?`, [noteId]);
  for (const tag of tags) {
    await run(db, `INSERT INTO note_tags (note_id, tag) VALUES (?, ?)`, [
      noteId,
      tag
    ]);
  }
}

async function createVersion(db, noteId, title, content) {
  await run(
    db,
    `INSERT INTO note_versions (note_id, title, content) VALUES (?, ?, ?)`,
    [noteId, title, content]
  );
}

