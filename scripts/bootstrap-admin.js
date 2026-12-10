const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

async function main() {
  const required = ["DATABASE_URL", "SCHOOL_NAME", "SCHOOL_CODE", "ADMIN_NAME", "ADMIN_EMAIL", "ADMIN_PASSWORD"];
  for (const key of required) if (!process.env[key]) throw new Error("Missing required environment variable: " + key);
  if (process.env.ADMIN_PASSWORD.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false } });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const school = await client.query(
        "INSERT INTO schools(name,code) VALUES($1,$2) ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name RETURNING id",
        [process.env.SCHOOL_NAME, process.env.SCHOOL_CODE]
      );
      const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
      await client.query(
        "INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,$2,lower($3),$4,'school_admin') ON CONFLICT(school_id,email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash,active=TRUE",
        [school.rows[0].id, process.env.ADMIN_NAME, process.env.ADMIN_EMAIL, passwordHash]
      );
      await client.query("COMMIT");
      console.log("Initial school administrator created/updated. Remove ADMIN_PASSWORD from the environment after use.");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exit(1); });
