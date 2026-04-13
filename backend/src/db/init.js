import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { openDb } from "./connection.js";

dotenv.config();

const DATABASE_PATH = process.env.DATABASE_PATH || "./data/notes.sqlite";
const schemaPath = path.resolve("schema.sql");

if (!fs.existsSync(schemaPath)) {
  // allow running from any cwd
  throw new Error(`schema.sql not found at: ${schemaPath}`);
}

const schema = fs.readFileSync(schemaPath, "utf8");
const db = openDb(DATABASE_PATH);

db.exec(schema, (err) => {
  if (err) {
    console.error("Failed to initialize database:", err);
    process.exitCode = 1;
  } else {
    console.log("Database initialized at", path.resolve(DATABASE_PATH));
  }
  db.close();
});

