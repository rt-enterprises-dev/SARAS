
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

try {
  const result = await pool.query(
    "SELECT id, email, name, role, is_active FROM admin_users"
  );

  console.table(result.rows);
} catch (error) {
  console.error("Database error:", error.message);
} finally {
  await pool.end();
}

