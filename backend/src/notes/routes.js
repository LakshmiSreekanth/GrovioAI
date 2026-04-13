import express from "express";
import { asyncHandler, badRequest, notFound } from "../lib/http.js";
import {
  createNote,
  deleteNote,
  getNote,
  listNotes,
  listTags,
  listVersions,
  restoreVersion,
  updateNote
} from "./repository.js";

export function notesRouter({ db }) {
  const router = express.Router();

  router.get(
    "/notes",
    asyncHandler(async (req, res) => {
      const { q, tag, page, pageSize } = req.query;
      const data = await listNotes(db, { q, tag, page, pageSize });
      res.json({ ok: true, data });
    })
  );

  router.post(
    "/notes",
    asyncHandler(async (req, res) => {
      const { title, content, tags } = req.body ?? {};
      if (title === undefined && content === undefined) {
        throw badRequest("title or content is required");
      }
      const note = await createNote(db, { title, content, tags });
      res.status(201).json({ ok: true, data: note });
    })
  );

  router.get(
    "/notes/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw badRequest("Invalid note id");
      const note = await getNote(db, id);
      if (!note) throw notFound("Note not found");
      res.json({ ok: true, data: note });
    })
  );

  router.put(
    "/notes/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw badRequest("Invalid note id");
      const { title, content, tags } = req.body ?? {};
      if (title === undefined && content === undefined && tags === undefined) {
        throw badRequest("Nothing to update");
      }
      const note = await updateNote(db, id, { title, content, tags });
      if (!note) throw notFound("Note not found");
      res.json({ ok: true, data: note });
    })
  );

  router.delete(
    "/notes/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw badRequest("Invalid note id");
      const deleted = await deleteNote(db, id);
      if (!deleted) throw notFound("Note not found");
      res.status(204).send();
    })
  );

  router.get(
    "/notes/:id/versions",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw badRequest("Invalid note id");
      const note = await getNote(db, id);
      if (!note) throw notFound("Note not found");
      const versions = await listVersions(db, id);
      res.json({ ok: true, data: versions });
    })
  );

  router.post(
    "/notes/:id/restore",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw badRequest("Invalid note id");
      const { versionId } = req.body ?? {};
      const vId = Number(versionId);
      if (!Number.isFinite(vId)) throw badRequest("Invalid versionId");
      const restored = await restoreVersion(db, id, vId);
      if (!restored) throw notFound("Version not found");
      res.json({ ok: true, data: restored });
    })
  );

  router.get(
    "/tags",
    asyncHandler(async (req, res) => {
      const tags = await listTags(db);
      res.json({ ok: true, data: tags });
    })
  );

  return router;
}

