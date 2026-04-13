import React, { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { api } from "./lib/api";
import { debounce } from "./lib/debounce";
import { useLocalStorage } from "./lib/useLocalStorage";

const EMPTY_NOTE = { title: "", content: "", tags: [] };

function parseTags(input) {
  return Array.from(
    new Set(
      input
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 20);
}

export default function App() {
  const [theme, setTheme] = useLocalStorage("mn_theme", "dark");
  const [view, setView] = useLocalStorage("mn_view", "split"); // split | editor | preview
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);

  const [notes, setNotes] = useState([]);
  const [total, setTotal] = useState(0);
  const [tags, setTags] = useState([]);

  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState(EMPTY_NOTE);
  const [status, setStatus] = useState({ kind: "idle", text: "" });
  const [banner, setBanner] = useState(null);

  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  async function refreshTags() {
    const data = await api.listTags();
    setTags(data);
  }

  async function refreshList({ keepSelection = true } = {}) {
    const data = await api.listNotes({ q: query, tag, page, pageSize });
    setNotes(data.items);
    setTotal(data.total);

    const ids = new Set(data.items.map((n) => n.id));
    if (keepSelection && activeId && ids.has(activeId)) return;
    setActiveId(data.items[0]?.id ?? null);
  }

  useEffect(() => {
    setPage(1);
  }, [query, tag]);

  useEffect(() => {
    Promise.all([refreshList({ keepSelection: true }), refreshTags()]).catch((e) =>
      setBanner(e.message)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, tag, page, pageSize]);

  useEffect(() => {
    if (!activeId) {
      setDraft(EMPTY_NOTE);
      return;
    }
    setStatus({ kind: "loading", text: "Loading note…" });
    api
      .getNote(activeId)
      .then((note) => {
        setDraft({
          title: note.title ?? "",
          content: note.content ?? "",
          tags: note.tags ?? []
        });
        setStatus({ kind: "idle", text: "" });
      })
      .catch((e) => setBanner(e.message));
  }, [activeId]);

  const debouncedSave = useMemo(
    () =>
      debounce(async (nextDraft) => {
        if (!activeId) return;
        setStatus({ kind: "saving", text: "Saving…" });
        try {
          await api.updateNote(activeId, nextDraft);
          setStatus({ kind: "saved", text: "Saved" });
          await refreshList({ keepSelection: true });
          await refreshTags();
        } catch (e) {
          setBanner(e.message);
        }
      }, 1200),
    [activeId]
  );

  function onDraftChange(next) {
    setDraft(next);
    if (activeId) debouncedSave(next);
  }

  async function onCreate() {
    setStatus({ kind: "saving", text: "Creating…" });
    try {
      const created = await api.createNote({
        title: "Untitled",
        content: "",
        tags: []
      });
      await refreshList({ keepSelection: false });
      setActiveId(created.id);
      setVersionsOpen(false);
      setStatus({ kind: "saved", text: "Created" });
    } catch (e) {
      setBanner(e.message);
    }
  }

  async function onDelete(id) {
    if (!id) return;
    setStatus({ kind: "saving", text: "Deleting…" });
    try {
      await api.deleteNote(id);
      setVersionsOpen(false);
      setActiveId(null);
      await refreshList({ keepSelection: false });
      await refreshTags();
      setStatus({ kind: "saved", text: "Deleted" });
    } catch (e) {
      setBanner(e.message);
    }
  }

  async function onSaveNow() {
    if (!activeId) return;
    setStatus({ kind: "saving", text: "Saving…" });
    try {
      await api.updateNote(activeId, draft);
      await refreshList({ keepSelection: true });
      await refreshTags();
      setStatus({ kind: "saved", text: "Saved" });
    } catch (e) {
      setBanner(e.message);
    }
  }

  async function openVersions() {
    if (!activeId) return;
    setVersionsOpen(true);
    try {
      const v = await api.listVersions(activeId);
      setVersions(v);
    } catch (e) {
      setBanner(e.message);
    }
  }

  async function restore(versionId) {
    if (!activeId) return;
    setStatus({ kind: "saving", text: "Restoring…" });
    try {
      const restored = await api.restoreVersion(activeId, versionId);
      setDraft({
        title: restored.title ?? "",
        content: restored.content ?? "",
        tags: restored.tags ?? []
      });
      await refreshList({ keepSelection: true });
      await openVersions();
      setStatus({ kind: "saved", text: "Restored" });
    } catch (e) {
      setBanner(e.message);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeNote = notes.find((n) => n.id === activeId);
  const charCount = draft.content?.length ?? 0;
  const wordCount =
    (draft.content || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length || 0;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            M
          </div>
          <div>
            <div className="title">Markdown Notes</div>
            <div className="subtle">Split preview • Auto-save • Versions</div>
          </div>
        </div>

        <div className="topbarActions">
          <button className="btn" onClick={onCreate}>
            New note
          </button>
          <button className="btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? "Light" : "Dark"} mode
          </button>
        </div>
      </header>

      {banner ? (
        <div className="banner" role="alert">
          <div className="bannerText">{banner}</div>
          <div className="bannerActions">
            <button
              className="btnGhost"
              type="button"
              onClick={() => {
                setBanner(null);
                Promise.all([refreshList({ keepSelection: true }), refreshTags()]).catch((e) =>
                  setBanner(e.message)
                );
              }}
            >
              Retry
            </button>
            <button className="btnGhost" type="button" onClick={() => setBanner(null)}>
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <div className="layout">
        <aside className="sidebar">
          <div className="filters">
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes…"
            />

            <select className="select" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t.tag} value={t.tag}>
                  {t.tag} ({t.count})
                </option>
              ))}
            </select>
          </div>

          <div className="noteList">
            {notes.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`noteRow ${n.id === activeId ? "active" : ""}`}
                onClick={() => {
                  setVersionsOpen(false);
                  setActiveId(n.id);
                }}
              >
                <div className="noteRowTitle">{n.title || "Untitled"}</div>
                <div className="noteRowMeta">
                  <span>{new Date(n.updatedAt).toLocaleString()}</span>
                  {n.tags?.length ? <span>• {n.tags.join(", ")}</span> : null}
                </div>
              </button>
            ))}
            {!notes.length ? <div className="empty">No notes found.</div> : null}
          </div>

          <div className="pager">
            <button className="btnGhost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Prev
            </button>
            <div className="pagerText">
              Page {page} / {totalPages}
            </div>
            <button
              className="btnGhost"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </aside>

        <main className="main">
          <div className="toolbar">
            <div className="left">
              <div className="chip">
                {activeNote ? `Note #${activeNote.id}` : "No note selected"}
              </div>
              <div className={`status ${status.kind}`}>{status.text}</div>
            </div>
            <div className="right">
              <div className="segmented" role="tablist" aria-label="View">
                <button
                  className={`segBtn ${view === "editor" ? "active" : ""}`}
                  type="button"
                  onClick={() => setView("editor")}
                  disabled={!activeId}
                >
                  Editor
                </button>
                <button
                  className={`segBtn ${view === "split" ? "active" : ""}`}
                  type="button"
                  onClick={() => setView("split")}
                  disabled={!activeId}
                >
                  Split
                </button>
                <button
                  className={`segBtn ${view === "preview" ? "active" : ""}`}
                  type="button"
                  onClick={() => setView("preview")}
                  disabled={!activeId}
                >
                  Preview
                </button>
              </div>

              {activeId ? (
                <div className="counts" title="Word and character count">
                  {wordCount} words • {charCount} chars
                </div>
              ) : null}

              <button className="btnGhost" disabled={!activeId} onClick={openVersions}>
                Version history
              </button>
              <button className="btn" disabled={!activeId} onClick={onSaveNow}>
                Save
              </button>
              <button className="btnDanger" disabled={!activeId} onClick={() => onDelete(activeId)}>
                Delete
              </button>
            </div>
          </div>

          {!activeId ? (
            <div className="heroEmpty">
              <div className="heroCard">
                <div className="heroTitle">Create your first note</div>
                <div className="subtle">
                  Notes support Markdown, live preview, tags, search, and version history.
                </div>
                <div className="heroActions">
                  <button className="btn" type="button" onClick={onCreate}>
                    New note
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className={`editorGrid ${view}`}>
            {view !== "preview" ? (
              <section className="panel">
                <div className="panelHeader">Editor</div>
                <div className="panelBody">
                  <input
                    className="input titleInput"
                    value={draft.title}
                    onChange={(e) => onDraftChange({ ...draft, title: e.target.value })}
                    placeholder="Title"
                    disabled={!activeId}
                  />

                  <input
                    className="input"
                    value={draft.tags.join(", ")}
                    onChange={(e) => onDraftChange({ ...draft, tags: parseTags(e.target.value) })}
                    placeholder="Tags (comma separated)"
                    disabled={!activeId}
                  />

                  <textarea
                    className="textarea"
                    value={draft.content}
                    onChange={(e) => onDraftChange({ ...draft, content: e.target.value })}
                    placeholder="Write Markdown here…"
                    disabled={!activeId}
                  />
                </div>
              </section>
            ) : null}

            {view !== "editor" ? (
              <section className="panel">
                <div className="panelHeader">Preview</div>
                <div className="panelBody preview">
                  {activeId ? (
                    <ReactMarkdown>{draft.content || "_Nothing to preview yet._"}</ReactMarkdown>
                  ) : (
                    <div className="empty">Create or select a note to begin.</div>
                  )}
                </div>
              </section>
            ) : null}
          </div>

          {versionsOpen ? (
            <div className="drawer">
              <div className="drawerHeader">
                <div className="drawerTitle">Version history</div>
                <button className="btnGhost" onClick={() => setVersionsOpen(false)}>
                  Close
                </button>
              </div>
              <div className="drawerBody">
                {versions.length ? (
                  versions.map((v) => (
                    <div key={v.id} className="versionRow">
                      <div className="versionMeta">
                        <div className="versionTitle">{v.title || "Untitled"}</div>
                        <div className="subtle">{new Date(v.createdAt).toLocaleString()}</div>
                      </div>
                      <button className="btn" onClick={() => restore(v.id)}>
                        Restore
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="empty">No versions yet.</div>
                )}
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

