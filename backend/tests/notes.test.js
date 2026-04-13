import request from "supertest";
import dotenv from "dotenv";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { openDb } from "../src/db/connection.js";
import { createApp } from "../src/app.js";

dotenv.config();

function initSchema(db) {
  const schemaPath = path.resolve(process.cwd(), "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  return new Promise((resolve, reject) => {
    db.exec(schema, (err) => (err ? reject(err) : resolve()));
  });
}

describe("Notes API", () => {
  let db;
  let app;
  let createdId;

  beforeAll(async () => {
    const dbPath = path.join(os.tmpdir(), `mn_test_${Date.now()}.sqlite`);
    db = openDb(dbPath);
    await initSchema(db);
    app = createApp({ db, corsOrigin: "*" });
  });

  afterAll(async () => {
    await new Promise((resolve) => db.close(resolve));
  });

  test("GET /api/notes returns notes array with pagination", async () => {
    const res = await request(app).get("/api/notes?page=1&pageSize=10");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data).toHaveProperty("items");
    expect(Array.isArray(res.body.data.items)).toBe(true);
    expect(res.body.data).toHaveProperty("total");
  });

  test("POST /api/notes creates a new note", async () => {
    const res = await request(app)
      .post("/api/notes")
      .send({ title: "Test Note", content: "# Hello World", tags: ["test"] });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.title).toBe("Test Note");
    expect(res.body.data.id).toBeDefined();
    createdId = res.body.data.id;
  });

  test("GET /api/notes/:id fetches single note", async () => {
    const res = await request(app).get(`/api/notes/${createdId}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.id).toBe(createdId);
  });

  test("PUT /api/notes/:id updates the note", async () => {
    const res = await request(app)
      .put(`/api/notes/${createdId}`)
      .send({ title: "Updated Title", content: "## Updated" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.title).toBe("Updated Title");
  });

  test("GET /api/notes with search filters results (FTS)", async () => {
    const res = await request(app).get("/api/notes?q=Updated");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.items.some((n) => n.title === "Updated Title")).toBe(true);
  });

  test("DELETE /api/notes/:id deletes note", async () => {
    const res = await request(app).delete(`/api/notes/${createdId}`);
    expect(res.status).toBe(204);
  });

  test("GET /api/notes/:id returns 404 after deletion", async () => {
    const res = await request(app).get(`/api/notes/${createdId}`);
    expect(res.status).toBe(404);
    expect(res.body.ok).toBe(false);
  });
});

