const fs = require("node:fs");
const path = require("node:path");
const { Pool } = require("pg");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false } });
(async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, "../migrations/001_initial.sql"), "utf8");
    await pool.query(sql);
    console.log("Database migration 001 applied.");
  } finally { await pool.end(); }
})().catch(error => { console.error("Migration failed:", error.message); process.exit(1); });
