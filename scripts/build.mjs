// Builds the live website into dist-cloudflare. Cloudflare runs this for you; on your computer:
//   node scripts/build.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root, siteOrigin } from "./env.mjs";

const address = siteOrigin();
if (!address) console.log("Note: SITE_ORIGIN in wrangler.jsonc is not filled in yet. Do that before you put the website online.");
const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit", env: { ...process.env, VITE_SITE_URL: address ?? "" } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run(["scripts/static-pages.mjs"]);
run(["node_modules/vite/bin/vite.js", "build", "--config", "vite.cloudflare.config.ts"]);

const out = path.join(root, "dist-cloudflare");
for (const f of ["_routes.json", "_headers"]) fs.copyFileSync(path.join(root, "cloudflare", f), path.join(out, f));
// The server writes these from the database, so the old fixed copies must not get in the way.
for (const f of ["sitemap.xml", "robots.txt"]) fs.rmSync(path.join(out, f), { force: true });

// Safety check: nothing private and nothing from the preview may reach visitors.
const files = fs.readdirSync(path.join(out, "assets")).filter((f) => f.endsWith(".js"));
const code = files.map((f) => fs.readFileSync(path.join(out, "assets", f), "utf8")).join("\n");
for (const [what, pattern] of [["a Supabase secret key", /sb_secret_|service_role/], ["a database address", /postgres(ql)?:\/\//], ["the preview server", /pglite|saras-preview/i], ["the starter directory", /thames-international-college/]]) {
  if (pattern.test(code)) {
    console.error(`Build stopped: the website files contain ${what}.`);
    process.exit(1);
  }
}
const kb = (f) => Math.round(fs.statSync(path.join(out, "assets", f)).size / 1024);
console.log(`Ready in dist-cloudflare. Scripts: ${files.map((f) => `${f} ${kb(f)} KB`).join(", ")}`);
