// Shared by the setup command, the tests and the preview: migrations, backup and restore.
// "db" is anything with query(sql, params) returning rows, plus exec(sql) for whole files.

async function digest(text) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text.replace(/\r\n/g, "\n")));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Applies each migration once, in order, each in its own transaction. */
export async function migrate(db, files, log = () => {}) {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Map((await db.query("SELECT name, checksum FROM schema_migrations")).map((r) => [r.name, r.checksum]));
  let applied = 0;
  for (const { name, sql } of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const checksum = await digest(sql);
    if (done.has(name)) {
      if (done.get(name) !== checksum) throw new Error(`${name} was changed after it had been applied. Put the old file back and add a new migration instead.`);
      continue;
    }
    await db.exec("BEGIN");
    try {
      await db.exec(sql);
      await db.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
      await db.exec("COMMIT");
    } catch (error) {
      await db.exec("ROLLBACK");
      throw new Error(`${name} failed and was undone completely: ${error.message}`);
    }
    applied += 1;
    log(`Applied ${name}`);
  }
  await db.exec("ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY");
  return applied;
}

const SKIP = new Set(["schema_migrations", "admin_sessions", "rate_limits", "preview_files"]);

/** Reads every table in one consistent snapshot. */
export async function backup(db, now = new Date()) {
  await db.exec("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const names = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")).map((r) => r.tablename).filter((t) => !SKIP.has(t));
    const tables = {};
    for (const t of names) tables[t] = (await db.query(`SELECT to_jsonb(x) AS row FROM "${t}" x`)).map((r) => r.row);
    const migrations = (await db.query("SELECT name FROM schema_migrations ORDER BY 1")).map((r) => r.name);
    return { format: "saras-backup-1", createdAt: now.toISOString(), migrations, tables };
  } finally {
    await db.exec("COMMIT");
  }
}

/**
 * Inserts rows exactly as they were saved. A JSON column can hold the JSON value "null", which is
 * not the same as an empty (NULL) field. PostgreSQL's own row converter mixes the two up, so JSON
 * columns are read straight from the saved text instead.
 */
async function insertRows(db, table, rows) {
  const columns = await db.query("SELECT column_name AS name, udt_name AS type, is_nullable = 'YES' AS optional FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position", [table]);
  const values = columns.map(({ name, type, optional }) => {
    if (type !== "jsonb") return `r."${name}"`;
    return optional ? `NULLIF(e.item -> '${name}', 'null'::jsonb)` : `e.item -> '${name}'`;
  });
  await db.query(
    `INSERT INTO "${table}" (${columns.map((c) => `"${c.name}"`).join(", ")})
     SELECT ${values.join(", ")} FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS e(item, n) CROSS JOIN LATERAL jsonb_populate_record(NULL::"${table}", e.item) AS r ORDER BY e.n`,
    [JSON.stringify(rows)],
  );
}

/** Restores a backup into an EMPTY, freshly migrated database. It refuses to touch one that has records. */
export async function restore(db, file) {
  if (file?.format !== "saras-backup-1") throw new Error("This is not a SARAS backup file.");
  const have = (await db.query("SELECT name FROM schema_migrations ORDER BY 1")).map((r) => r.name);
  if (JSON.stringify(have) !== JSON.stringify(file.migrations)) throw new Error("The database and the backup are from different versions. Run the migrations that came with this backup first.");
  const [{ n }] = await db.query("SELECT ((SELECT count(*) FROM institutions) + (SELECT count(*) FROM payments) + (SELECT count(*) FROM admin_users))::int AS n");
  if (n > 0) throw new Error("This database already has records. Restore only into a new, empty database.");
  const links = await db.query("SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace");
  const names = Object.keys(file.tables);
  // Subscriptions and payments point at each other, so that one link is filled in at the end.
  const needs = (t) => links.filter((l) => l.child.replace(/"/g, "") === t && l.parent !== l.child && !(t === "subscriptions" && l.parent === "payments")).map((l) => l.parent.replace(/"/g, ""));
  const order = [];
  const visit = (t) => {
    if (order.includes(t) || !names.includes(t)) return;
    needs(t).forEach(visit);
    order.push(t);
  };
  names.forEach(visit);
  await db.exec("BEGIN");
  try {
    // The reference rows added by the migrations are replaced by the ones in the backup.
    for (const t of [...order].reverse()) if ((await db.query(`SELECT 1 AS x FROM "${t}" LIMIT 1`)).length) await db.query(`DELETE FROM "${t}"`);
    for (const t of order) {
      let rows = file.tables[t];
      if (!rows.length) continue;
      if (t === "subscriptions") rows = rows.map((r) => ({ ...r, activation_payment_id: null }));
      if (["subscriptions", "ad_campaigns"].includes(t)) rows = [...rows].sort((a, b) => a.id - b.id);
      await insertRows(db, t, rows);
    }
    for (const s of file.tables.subscriptions ?? []) if (s.activation_payment_id) await db.query("UPDATE subscriptions SET activation_payment_id = $2 WHERE id = $1", [s.id, s.activation_payment_id]);
    // Continue numbering after the highest restored id.
    for (const { t, c, seq } of await db.query("SELECT table_name AS t, column_name AS c, pg_get_serial_sequence(quote_ident(table_name), column_name) AS seq FROM information_schema.columns WHERE table_schema = 'public' AND column_default LIKE 'nextval(%'")) {
      if (seq) await db.query(`SELECT setval('${seq}', coalesce((SELECT max("${c}") FROM "${t}"), 0) + 1, false)`);
    }
    const shared = ["institutions", "universities", "consultancies", "degrees", "disciplines", "programs", "scholarships", "exams", "short_courses", "vacancies"].map((t) => `(SELECT coalesce(max(id), 0) FROM ${t})`).join(", ");
    await db.query(`SELECT setval('catalogue_id_seq', greatest(100000, ${shared}) + 1, false)`);
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
  return Object.fromEntries(order.map((t) => [t, file.tables[t].length]));
}
