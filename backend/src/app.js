import express from "express";
import cors from "cors";
import { notesRouter } from "./notes/routes.js";

export function createApp({ db, corsOrigin }) {
  const app = express();

  app.use(
    cors({
      origin: corsOrigin,
      credentials: false
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (req, res) => res.json({ ok: true }));
  app.use("/api", notesRouter({ db }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = Number(err.status || 500);
    const message = status >= 500 ? "Internal server error" : err.message;
    const payload = { ok: false, error: { message } };
    if (status < 500 && err.details) payload.error.details = err.details;
    if (status >= 500) console.error(err);
    res.status(status).json(payload);
  });

  return app;
}

