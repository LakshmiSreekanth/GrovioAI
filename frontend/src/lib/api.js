const BASE = import.meta.env?.VITE_API_BASE || "";

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.error?.message || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data?.data ?? data;
}

export const api = {
  listNotes: ({ q, tag, page, pageSize }) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (tag) params.set("tag", tag);
    if (page) params.set("page", String(page));
    if (pageSize) params.set("pageSize", String(pageSize));
    const qs = params.toString();
    return request(`/api/notes${qs ? `?${qs}` : ""}`);
  },
  getNote: (id) => request(`/api/notes/${id}`),
  createNote: (payload) => request(`/api/notes`, { method: "POST", body: payload }),
  updateNote: (id, payload) =>
    request(`/api/notes/${id}`, { method: "PUT", body: payload }),
  deleteNote: (id) => request(`/api/notes/${id}`, { method: "DELETE" }),
  listTags: () => request(`/api/tags`),
  listVersions: (id) => request(`/api/notes/${id}/versions`),
  restoreVersion: (id, versionId) =>
    request(`/api/notes/${id}/restore`, { method: "POST", body: { versionId } })
};

