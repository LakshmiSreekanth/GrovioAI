# Markdown Notes App

A full-stack notes application with **real-time Markdown split-screen preview**, built with **React**, **Node.js/Express**, and **SQLite**.

## Live Demo

> Deploy link: _Add after deployment on Render/Vercel_

---

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React.js + `react-markdown` |
| Backend | Node.js + Express.js |
| Database | SQLite (**FTS5** full-text search) |

---

## Features

### Core
- ✅ Create, edit, delete, list notes (CRUD)
- ✅ Markdown editor with **live** split-screen preview
- ✅ Renders: headings, bold/italic, lists, links, inline code (and code blocks supported)
- ✅ Debounced auto-save (**1.2s** after you stop typing)
- ✅ Explicit save button

### Bonus
- ✅ Full-text search (SQLite **FTS5** index)
- ✅ Dark mode toggle (persisted)
- ✅ Word & character count
- ✅ Editor / Preview / Split view toggle
- ✅ Pagination-ready API
- ✅ Version history + restore
- ✅ API test suite (**Jest + Supertest**)

---

## Getting Started

### Prerequisites

- Node.js ≥ 18
- npm ≥ 8

### 1) Backend

```bash
cd backend
npm install
copy .env.example .env
npm run db:init
npm run dev
```

Backend: `http://localhost:4000`

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

---

## Environment Variables

Backend (`backend/.env`):

```env
PORT=4000
DATABASE_PATH=./data/notes.sqlite
CORS_ORIGIN=http://localhost:5173
```

Frontend (`frontend/.env`) (optional):

```env
VITE_API_BASE=
```

Leave it empty for local dev (Vite proxy). Set it to a deployed backend base URL for deployment.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/notes` | List notes (supports `?q=`, `?tag=`, `?page=`, `?pageSize=`) |
| GET | `/api/notes/:id` | Get one note |
| POST | `/api/notes` | Create `{title, content, tags[]}` |
| PUT | `/api/notes/:id` | Update `{title?, content?, tags?}` |
| DELETE | `/api/notes/:id` | Delete |
| GET | `/api/notes/:id/versions` | Version history |
| POST | `/api/notes/:id/restore` | Restore `{versionId}` |
| GET | `/api/tags` | Tag stats |

---

## Running Tests

```bash
cd backend
npm test
```

---

## Demo Video Script (2–3 minutes)

1. Create a note, type Markdown, show **live preview**
2. Stop typing → show **auto-save** after ~1.2s
3. Search (`q=`) and filter by tag
4. Open **Version history** and restore
5. Toggle **Editor/Split/Preview** view + Dark mode
6. 15s code tour: `backend/src/app.js`, `backend/src/notes/repository.js`, `backend/tests/`


