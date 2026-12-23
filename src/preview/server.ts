// Preview only. Runs the real SARAS server and a real PostgreSQL (PGlite) inside this browser, so
// every screen can be tried without an account or a database. Nothing leaves the visitor's device.
// The live build never includes this file.
import { seedStarter } from "../../database/seed";
import * as tools from "../../database/tools.mjs";
import { handle } from "../../server/app";
import type { Bucket, Db, FileStore } from "../../server/core";
import { wrapPglite } from "../../server/pglite";
import { registerAsset } from "@/lib/local-assets";
import starterText from "../db/starter-catalogue.json?raw";

const VERSION = "0.6.4"; // keep equal to @electric-sql/pglite in package.json
const CDN = `https://cdn.jsdelivr.net/npm/@electric-sql/pglite@${VERSION}/dist`;
const BASE = "https://preview.saras.local";
const SESSION = "saras:preview-session";
const USED = "saras:preview-used";

const migrations = Object.entries(import.meta.glob<string>("../../database/migrations/*.sql", { eager: true, query: "?raw", import: "default" })).map(([path, sql]) => ({ name: path.split("/").pop() as string, sql }));

const keep = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* private window */ } },
};
let token = keep.get(SESSION);
const session = { get: () => token, set: (v: string | null) => { token = v; keep.set(SESSION, v); } };

const toBase64 = (data: Uint8Array) => { let s = ""; for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000)); return btoa(s); };

function previewFiles(db: Db): FileStore {
  const show = (bucket: Bucket, key: string, type: string, data: string) => { if (bucket === "public") registerAsset(`/media/${key}`, `data:${type};base64,${data}`); };
  return {
    async put(bucket, key, data, type) {
      const text = toBase64(data);
      await db.query("INSERT INTO preview_files (bucket, key, type, data) VALUES ($1,$2,$3,$4) ON CONFLICT (bucket, key) DO UPDATE SET data = excluded.data, type = excluded.type", [bucket, key, type, text]);
      show(bucket, key, type, text);
    },
    async get(bucket, key) {
      const [row] = await db.query("SELECT type, data FROM preview_files WHERE bucket = $1 AND key = $2", [bucket, key]);
      return row ? { body: Uint8Array.from(atob(row.data), (ch) => ch.charCodeAt(0)), contentType: row.type } : null;
    },
    async remove(bucket, key) {
      await db.query("DELETE FROM preview_files WHERE bucket = $1 AND key = $2", [bucket, key]);
    },
  };
}

type Running = { db: Db; files: FileStore };
let starting: Promise<Running> | null = null;

async function boot(): Promise<Running> {
  const [{ PGlite }, { pgcrypto }] = await Promise.all([import(/* @vite-ignore */ `${CDN}/index.js`), import(/* @vite-ignore */ `${CDN}/contrib/pgcrypto.js`)]);
  let engine;
  try {
    engine = await PGlite.create("idb://saras-preview", { extensions: { pgcrypto }, relaxedDurability: true });
  } catch {
    engine = await PGlite.create({ extensions: { pgcrypto } }); // storage is blocked, so keep it in memory
  }
  const db = wrapPglite(engine);
  await tools.migrate(db, migrations);
  await db.exec("CREATE TABLE IF NOT EXISTS preview_files (bucket text, key text, type text NOT NULL, data text NOT NULL, PRIMARY KEY (bucket, key))");
  await seedStarter(db, JSON.parse(starterText));
  for (const f of await db.query("SELECT key, type, data FROM preview_files WHERE bucket = 'public'")) registerAsset(`/media/${f.key}`, `data:${f.type};base64,${f.data}`);
  try { localStorage.setItem(USED, "1"); } catch { /* private window */ }
  return { db, files: previewFiles(db) };
}

export async function previewFetch(path: string, init: RequestInit): Promise<Response> {
  starting ??= boot().catch((error) => { starting = null; throw error; });
  const { db, files } = await starting;
  const res = await handle(new Request(`${BASE}${path}`, init), { db, files, previewMode: true, previewSession: session, ip: "preview" });
  return res ?? new Response("Not found", { status: 404 });
}

/** True when this browser has already used the preview database, so its changes should be shown. */
export function previewWasUsed(): boolean {
  try { return localStorage.getItem(USED) === "1"; } catch { return false; }
}

export async function resetPreview(): Promise<void> {
  session.set(null);
  try { localStorage.removeItem(USED); indexedDB.deleteDatabase("/pglite/saras-preview"); } catch { /* nothing to clear */ }
  window.location.hash = "#/";
  window.location.reload();
}
