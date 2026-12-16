
import { Pool } from "pg";
import {
  randomBytes,
  scryptSync,
} from "node:crypto";
import readline from "node:readline/promises";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const email = "admin@saras.edu.np";
const password = await rl.question("Enter your new admin password (12+ characters): ");

if (password.length < 12) {
  console.error("Password must be at least 12 characters.");
  rl.close();
  process.exit(1);
}

const salt = randomBytes(16).toString("hex");
const derived = scryptSync(password, salt, 64).toString("hex");
const passwordHash = `scrypt$${salt}$${derived}`;

rl.close();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

try {
  const result = await pool.query(
    `UPDATE admin_users
     SET password_hash = $1
     WHERE email = $2
     RETURNING id, email`,
    [passwordHash, email]
  );

  if (result.rowCount === 0) {
    console.log("No existing admin account found. No changes made.");
  } else {
    console.log("Admin password successfully updated for:", result.rows[0].email);
  }
} catch (error) {
  console.error("Password reset failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
