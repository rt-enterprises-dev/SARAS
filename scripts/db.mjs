// Database commands. They read DATABASE_URL from the .env file in the project folder.
//   node scripts/db.mjs status         what is in the database
//   node scripts/db.mjs migrate        create or update the tables
//   node scripts/db.mjs seed           add the starter directory (only to an empty database)
//   node scripts/db.mjs create-admin   create the Super Admin, or set a new password
//   node scripts/db.mjs backup         save everything to the backups folder
//   node scripts/db.mjs restore FILE   load a backup into a new, empty database
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import pg from "pg";
import { backup, migrate, restore } from "../database/tools.mjs";
import { databaseSettings, root, say, stop } from "./env.mjs";

pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1082, (v) => v);
const client = new pg.Client({ ...databaseSettings(), connectionTimeoutMillis: 15_000 });
const db = { query: async (sql, params) => (await client.query(sql, params)).rows, exec: (sql) => client.query(sql), tx: async (fn) => { await client.query("BEGIN"); try { const r = await fn(db); await client.query("COMMIT"); return r; } catch (e) { await client.query("ROLLBACK"); throw e; } } };

function ask(question, hidden = false) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  if (hidden && process.stdin.isTTY) rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(question); };
  return new Promise((done) => rl.question(question, (a) => { rl.close(); if (hidden && process.stdin.isTTY) say(); done(a.trim()); }));
}
const files = () => fs.readdirSync(path.join(root, "database/migrations")).filter((f) => f.endsWith(".sql")).map((name) => ({ name, sql: fs.readFileSync(path.join(root, "database/migrations", name), "utf8") }));

const commands = {
  async status() {
    const has = (await db.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ok"))[0].ok;
    if (!has) return say("Connected. The database is empty. Next: node scripts/db.mjs migrate");
    const done = (await db.query("SELECT name FROM schema_migrations ORDER BY 1")).map((r) => r.name);
    const waiting = files().filter((f) => !done.includes(f.name));
    const [n] = await db.query("SELECT (SELECT count(*) FROM institutions)::int AS institutions, (SELECT count(*) FROM admin_users)::int AS admins, (SELECT count(*) FROM payments)::int AS payments, (SELECT count(*) FROM contact_messages)::int AS messages, pg_size_pretty(pg_database_size(current_database())) AS size");
    say(`Connected. ${done.length} migrations applied, ${waiting.length} waiting.`);
    say(`Institutions: ${n.institutions}. Admins: ${n.admins}. Payments: ${n.payments}. Messages: ${n.messages}. Size: ${n.size}.`);
  },
  async migrate() {
    const n = await migrate(db, files(), say);
    say(n ? "The database is up to date." : "Nothing to do. The database was already up to date.");
  },
  async seed() {
    const { createServer } = await import("vite");
    const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } });
    const { seedStarter } = await vite.ssrLoadModule("/database/seed.ts");
    const r = await seedStarter(db, JSON.parse(fs.readFileSync(path.join(root, "src/db/starter-catalogue.json"), "utf8")));
    await vite.close();
    say(r.skipped ? "This database already has records, so nothing was added." : `Added the starter directory with ${r.institutions} schools and colleges. All of it is marked Unverified.`);
  },
  async "create-admin"() {
    const email = (process.env.ADMIN_EMAIL || (await ask("Admin email: "))).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) stop("That is not a valid email address.");
    const password = process.env.ADMIN_PASSWORD || (await ask("New password (12 or more characters): ", true));
    if (password.length < 12 || Buffer.byteLength(password) > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) stop("Use 12 to 72 characters with upper case, lower case and a number.");
    if (!process.env.ADMIN_PASSWORD && (await ask("Repeat the password: ", true)) !== password) stop("The passwords do not match.");
    const [other] = await db.query("SELECT email FROM admin_users WHERE email <> $1 LIMIT 1", [email]);
    if (other) stop(`There is already a Super Admin (${other.email}). SARAS starts with one admin. Use that email to set a new password.`);
    await db.query("INSERT INTO admin_users (email, name, password_hash, role) VALUES ($1, 'Super Admin', crypt($2, gen_salt('bf', 11)), 'super_admin') ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, role = 'super_admin', is_active = true, failed_attempts = 0, locked_until = NULL, password_changed_at = now()", [email, password]);
    await db.query("DELETE FROM admin_sessions");
    await db.query("INSERT INTO audit_logs (action, entity, summary, actor_email) VALUES ('auth.password_set', 'admin', 'Admin password set from the command line', $1)", [email]);
    say(`Done. Sign in at /admin with ${email}.`);
  },
  async backup() {
    const data = await backup(db);
    const dir = path.join(root, "backups");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `saras-${data.createdAt.slice(0, 19).replace(/[:T]/g, "-")}.json`);
    fs.writeFileSync(file, JSON.stringify(data));
    say(`Saved ${Object.values(data.tables).reduce((n, t) => n + t.length, 0)} records to ${path.relative(root, file)}.`);
    say("This file contains personal and payment details. Keep it private and copy it somewhere safe. Uploaded pictures are not inside it.");
  },
  async restore() {
    const file = process.argv[3];
    if (!file || !fs.existsSync(file)) stop("Write the backup file after the command, for example:\n  node scripts/db.mjs restore backups/saras-2026-12-22-10-00-00.json");
    const counts = await restore(db, JSON.parse(fs.readFileSync(file, "utf8")));
    say(`Restored ${Object.values(counts).reduce((a, b) => a + b, 0)} records. Check with: node scripts/db.mjs status`);
  },
};

const command = commands[process.argv[2]];
if (!command) stop(`Choose a command: ${Object.keys(commands).join(", ")}`);
try {
  await client.connect();
} catch (error) {
  stop(`Could not connect to the database: ${error.message}\nCheck DATABASE_URL in .env. On Supabase use the "Session pooler" connection string.`);
}
try {
  await command();
} catch (error) {
  stop(error.message);
} finally {
  await client.end();
}
