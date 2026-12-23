// Runs the real website on this computer, with the real database from .env:
//   npm run build:live
//   npm run serve
// Then open http://localhost:4600. It uses the same server code as Cloudflare. Changes you make in
// the admin are real, because they go to the same database.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createServer } from "vite";
import { databaseSettings, root, say, stop } from "./env.mjs";

const { connectionString, ssl } = databaseSettings();
const port = Number(process.argv[2] ?? 4600);
const site = path.join(root, "dist-cloudflare");
if (!fs.existsSync(path.join(site, "index.html"))) stop("Build the website first: npm run build:live");
const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };

const vite = await createServer({ root, configFile: false, resolve: { alias: { "@": path.join(root, "src") } }, server: { middlewareMode: true, watch: null, hmr: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } });
const { handle } = await vite.ssrLoadModule("/server/app.ts");
const { servePage, busyPage } = await vite.ssrLoadModule("/server/pages.ts");
const { connect } = await vite.ssrLoadModule("/server/pg.ts");
const { supabaseFiles } = await vite.ssrLoadModule("/server/media.ts");
const files = process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY ? supabaseFiles(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY) : null;
const shell = async () => fs.readFileSync(path.join(site, "index.html"), "utf8");

async function answer(request) {
  const url = new URL(request.url);
  const file = path.join(site, decodeURIComponent(url.pathname));
  if (url.pathname !== "/" && file.startsWith(site + path.sep) && TYPES[path.extname(file)] && fs.existsSync(file)) return new Response(fs.readFileSync(file), { headers: { "content-type": TYPES[path.extname(file)] } });
  let connection;
  try {
    connection = await connect(connectionString, ssl);
    const options = { db: connection.db, files, ip: "local", cronSecret: process.env.CRON_SECRET };
    return (await handle(request, options)) ?? (await servePage(options, request, shell));
  } catch (error) {
    console.error("Could not answer:", error.message);
    return url.pathname.startsWith("/api/") ? Response.json({ error: "The database could not be reached. Check DATABASE_URL in .env." }, { status: 503 }) : busyPage(shell);
  } finally {
    await connection?.close().catch(() => undefined);
  }
}

http
  .createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const headers = new Headers(Object.entries(req.headers).filter(([k, v]) => typeof v === "string" && !["connection", "transfer-encoding"].includes(k)));
    const response = await answer(new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) }));
    // The strict-https rule is for the live address only. On this computer it would break http pages.
    res.writeHead(response.status, Object.fromEntries([...response.headers].filter(([k]) => k !== "strict-transport-security")));
    res.end(req.method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()));
  })
  .listen(port, "127.0.0.1", () => say(`The website is running at http://localhost:${port}\nThe admin is at http://localhost:${port}/admin\n${files ? "Uploads go to Supabase Storage." : "Uploads are off until SUPABASE_URL and SUPABASE_SECRET_KEY are in .env."}\nPress Ctrl+C to stop.`));
