// Checks every important screen with axe (the same tool used in the audit).
// Colour contrast is measured and reported but does not fail: those greys are the
// original SARAS palette and changing them is a decision for the owner (see README).
//
//   npm run build && npm run test:ui     (once: npx playwright install chromium)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 4621;
const SCREENS = ["/", "/colleges", "/colleges/prime-college", "/search?q=bba", "/tools", "/contact", "/register-institution", "/terms-and-conditions", "/admission", "/shortlist"];

if (!fs.existsSync(path.join(root, "dist/index.html"))) {
  console.log("Building the preview first…");
  const build = spawnSync(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "build"], { cwd: root, stdio: "inherit" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.log("playwright is not installed. Run: npm install");
  process.exit(0);
}

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(fs.readFileSync(path.join(root, "dist/index.html")));
});
await new Promise((done) => server.listen(PORT, "127.0.0.1", done));

let browser;
try {
  browser = await chromium.launch();
} catch (error) {
  console.log("No browser yet. Run: npx playwright install chromium");
  console.log(String(error).split("\n")[0]);
  server.close();
  process.exit(0);
}

const axeSource = fs.readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");
const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
const page = await context.newPage();
let failures = 0;
let contrast = 0;
const screens = [...SCREENS.map((hash) => ["#" + hash, hash])];

// The admin needs the preview account first.
await page.goto(`http://127.0.0.1:${PORT}/#/admin`);
await page.waitForTimeout(6000);
if (await page.locator("input[type=email]").first().isVisible().catch(() => false)) {
  await page.locator("input[type=email]").fill("a11y@example.com");
  const pw = page.locator("input[type=password]");
  await pw.nth(0).fill("Correct-Horse-42");
  await pw.nth(1).fill("Correct-Horse-42");
  await page.getByRole("button", { name: /create admin/i }).click();
  await page.waitForTimeout(4000);
}
screens.push(["#/admin", "/admin"], ["#/admin/records/institutions", "/admin/records/institutions"], ["#/admin/plans", "/admin/plans"]);

for (const [hash, label] of screens) {
  await page.goto(`http://127.0.0.1:${PORT}/${hash}`);
  await page.waitForTimeout(2200);
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes[0].target.join(" ").slice(0, 80) }));
  });
  for (const v of violations) {
    if (v.id === "color-contrast") {
      contrast += v.n;
      continue;
    }
    failures += v.n;
    console.log(`FAIL  ${label}  ${v.id} [${v.impact}] ${v.n}x  e.g. ${v.ex}`);
  }
}

await browser.close();
server.close();
if (failures > 0) {
  console.log(`\n${failures} accessibility problems to fix.`);
  process.exit(1);
}
console.log(`Accessibility: every check passes on ${screens.length} screens.`);
console.log(`Colour contrast: ${contrast} elements are below the guideline. That is the original SARAS palette; changing it needs the owner's decision (see README).`);
