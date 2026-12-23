// Starts the real server code on a real PostgreSQL engine, with a clock the tests can move.
// By default this uses PGlite, so nothing has to be installed. To use a PostgreSQL server:
//   TEST_DATABASE_URL=postgresql://user:password@127.0.0.1:5432/postgres node tests/run.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "vite";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const ORIGIN = "https://saras.test";
export const ADMIN = { email: "owner@example.com", password: "Correct-Horse-42" };

export const migrationFiles = () => fs.readdirSync(path.join(root, "database/migrations")).filter((f) => f.endsWith(".sql")).map((name) => ({ name, sql: fs.readFileSync(path.join(root, "database/migrations", name), "utf8") }));
export const starter = () => JSON.parse(fs.readFileSync(path.join(root, "src/db/starter-catalogue.json"), "utf8"));

export async function database(load) {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    const pg = (await import("pg")).default;
    const { wrap } = await load("/server/pg.ts");
    const name = `saras_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
    const boss = new pg.Client({ connectionString: url });
    await boss.connect();
    await boss.query(`CREATE DATABASE ${name}`);
    const client = new pg.Client({ connectionString: url.replace(/\/[^/?]*(\?|$)/, `/${name}$1`) });
    await client.connect();
    const db = { ...wrap(client), exec: (sql) => client.query(sql) };
    // Each request gets its own connection, exactly as it does on Cloudflare.
    const { connect } = await load("/server/pg.ts");
    const perRequest = () => connect(url.replace(/\/[^/?]*(\?|$)/, `/${name}$1`));
    return { db, perRequest, engine: "PostgreSQL", close: async () => { await client.end(); await boss.query(`DROP DATABASE ${name} WITH (FORCE)`); await boss.end(); } };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
  const { wrapPglite } = await load("/server/pglite.ts");
  const engine = new PGlite({ extensions: { pgcrypto } });
  return { db: wrapPglite(engine), engine: "PGlite", close: () => engine.close() };
}

export function memoryFiles() {
  const saved = new Map();
  return {
    saved,
    put: async (b, k, data, contentType) => void saved.set(`${b}/${k}`, { body: data, contentType }),
    get: async (b, k) => saved.get(`${b}/${k}`) ?? null,
    remove: async (b, k) => void saved.delete(`${b}/${k}`),
  };
}

export async function start({ seed = true, now = "2026-03-10T06:00:00Z" } = {}) {
  const vite = await createServer({ root, configFile: false, resolve: { alias: { "@": path.join(root, "src") } }, server: { middlewareMode: true, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } });
  const load = (p) => vite.ssrLoadModule(p);
  const tools = await import(pathToFileURL(path.join(root, "database/tools.mjs")).href);
  const { db, engine, close, perRequest } = await database(load);
  await tools.migrate(db, migrationFiles());
  if (seed) await (await load("/database/seed.ts")).seedStarter(db, starter());
  await db.query("INSERT INTO admin_users (email, name, password_hash, role) VALUES ($1, 'Owner', crypt($2, gen_salt('bf', 6)), 'super_admin')", [ADMIN.email, ADMIN.password]);
  const { handle, runDaily } = await load("/server/app.ts");
  const files = memoryFiles();
  const state = { now: new Date(now) };

  const visitor = (ip = "203.0.113.5") => {
    let cookie = "";
    const call = async (method, url, body, extra = {}) => {
      const headers = { "user-agent": "tests", ...(cookie ? { cookie } : {}), ...(method === "GET" ? {} : { origin: ORIGIN, "x-saras": "admin" }), ...extra.headers };
      const form = body instanceof FormData;
      if (body !== undefined && !form) headers["content-type"] ??= "application/json";
      for (const k of Object.keys(headers)) if (headers[k] === null) delete headers[k];
      const own = perRequest ? await perRequest() : null;
      const res = await handle(new Request(ORIGIN + url, { method, headers, body: body === undefined ? undefined : form ? body : typeof body === "string" ? body : JSON.stringify(body) }), { db: own?.db ?? db, files: extra.files === undefined ? files : extra.files, ip, now: state.now, siteOrigin: ORIGIN, cronSecret: "a-long-secret-for-the-nightly-job", ...extra.options });
      await own?.close();
      const set = res?.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
      const type = res?.headers.get("content-type") ?? "";
      return { status: res?.status, headers: res?.headers, body: res && type.includes("json") ? await res.json() : res ? await res.text() : null, cookie: set };
    };
    return { call, get: (u, x) => call("GET", u, undefined, x), post: (u, b = {}, x) => call("POST", u, b, x), put: (u, b, x) => call("PUT", u, b, x), del: (u, x) => call("DELETE", u, undefined, x), cookie: () => cookie, setCookie: (v) => (cookie = v) };
  };
  const signIn = async (ip) => {
    const v = visitor(ip);
    const r = await v.post("/api/admin/login", ADMIN);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return v;
  };
  return { db, engine, files, load, tools, visitor, signIn, state, handle, runDaily, setNow: (iso) => (state.now = new Date(iso)), stop: async () => { await close(); await vite.close(); } };
}

/* A very small test runner, so the project needs no extra packages. */
export async function suite(title, body) {
  const results = [];
  const test = async (name, fn) => {
    try {
      await fn();
      results.push([true, name]);
    } catch (error) {
      results.push([false, name, error]);
    }
  };
  let crash = null;
  try {
    await body(test);
  } catch (error) {
    crash = error;
  }
  const failed = results.filter(([ok]) => !ok);
  console.log(`\n${title}`);
  for (const [ok, name, error] of results) console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `\n        ${String(error?.message ?? error).split("\n").slice(0, 6).join("\n        ")}`}`);
  if (crash) console.log(`  CRASH ${crash.stack?.split("\n").slice(0, 5).join("\n        ")}`);
  console.log(`  ${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length || crash ? 1 : 0);
}

export const ok = (r, status = 200) => {
  assert.equal(r.status, status, `expected ${status}, got ${r.status}: ${JSON.stringify(r.body)?.slice(0, 300)}`);
  return r.body;
};
export const refused = (r, status, pattern) => {
  assert.equal(r.status, status, `expected a refusal with ${status}, got ${r.status}: ${JSON.stringify(r.body)?.slice(0, 300)}`);
  if (pattern) assert.match(r.body.error, pattern);
};
export { assert };
