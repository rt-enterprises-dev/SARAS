#!/usr/bin/env node
/**
 * SARAS asset & configuration verifier.
 *
 * Fails (exit 1) when:
 *  • a /images/*, /logos/* or /uploads/* path referenced in src/ is missing on disk
 *  • a file listed in docs/IMAGE-CREDITS.md is absent
 *  • .env.example or the drizzle config is missing
 *
 * Run:  node scripts/verify-assets.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const publicDir = path.join(root, "public");
const failures = [];
const notes = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(tsx?|jsx?|mjs|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function existsInPublic(webPath) {
  const clean = webPath.split(/[?#]/)[0];
  const disk = path.join(publicDir, clean.replace(/^\//, ""));
  return fs.existsSync(disk);
}

const files = walk(path.join(root, "src"));
const referenced = new Map();

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const matches = text.matchAll(/["'`](\/(?:images|logos|uploads)\/[^"'`\s)]+)["'`]/g);
  for (const m of matches) {
    const target = m[1];
    if (target.includes("${")) continue; // runtime-built path
    if (!referenced.has(target)) referenced.set(target, new Set());
    referenced.get(target).add(path.relative(root, file));
  }
}

for (const [target, sources] of referenced) {
  if (!existsInPublic(target)) {
    // Directory-style references such as /uploads/logos are allowed.
    const asDir = path.join(publicDir, target.replace(/^\//, ""));
    if (fs.existsSync(asDir) && fs.statSync(asDir).isDirectory()) continue;
    failures.push(`MISSING ${target}  ← ${[...sources].join(", ")}`);
  }
}

// Files promised by the credits document.
const creditsPath = path.join(root, "docs", "IMAGE-CREDITS.md");
if (fs.existsSync(creditsPath)) {
  const credits = fs.readFileSync(creditsPath, "utf8");
  const promised = new Set([...credits.matchAll(/`([a-z0-9-]+\.jpg)`/g)].map((m) => m[1]));
  for (const name of promised) {
    if (!fs.existsSync(path.join(publicDir, "images", name))) {
      failures.push(`MISSING public/images/${name} (promised in docs/IMAGE-CREDITS.md)`);
    }
  }
  notes.push(`image credits promise ${promised.size} photographs`);
}

for (const required of [".env.example", "drizzle.config.ts", "README.md", ".gitignore"]) {
  if (!fs.existsSync(path.join(root, required))) failures.push(`MISSING required file: ${required}`);
}
if (fs.existsSync(path.join(root, "drizzle.config.json"))) {
  failures.push("drizzle.config.json still present — credentials must come from DATABASE_URL only");
}
if (fs.existsSync(path.join(root, "drizzle"))) notes.push("versioned migrations present in /drizzle");

const jpgs = fs.existsSync(path.join(publicDir, "images"))
  ? fs.readdirSync(path.join(publicDir, "images")).filter((f) => f.endsWith(".jpg")).length
  : 0;
const svgs = fs.existsSync(path.join(publicDir, "images"))
  ? fs.readdirSync(path.join(publicDir, "images")).filter((f) => f.endsWith(".svg")).length
  : 0;

console.log(`Checked ${referenced.size} public asset references across ${files.length} source files.`);
console.log(`public/images contains ${jpgs} JPG photographs and ${svgs} brand SVGs.`);
for (const n of notes) console.log(`• ${n}`);

if (failures.length) {
  console.error(`\n${failures.length} problem(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log("\nAll referenced assets and configuration files are present.");
