import dotenv from "dotenv";
import { openDb } from "./db/connection.js";
import { createApp } from "./app.js";

dotenv.config();

const PORT = Number(process.env.PORT || 4000);
const DATABASE_PATH = process.env.DATABASE_PATH || "./data/notes.sqlite";
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

const db = openDb(DATABASE_PATH);

const app = createApp({ db, corsOrigin: CORS_ORIGIN });

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  console.log(`DB: ${DATABASE_PATH}`);
});

