import { chromium } from "playwright";
const b = await chromium.launch();
const shot = async (p, name) => { await p.screenshot({ path: `/home/user/sandbox/.shots/${name}.png`, fullPage: false }); console.log("saved", name); };
const c = await b.newContext({ viewport: { width: 1440, height: 950 } }); const p = await c.newPage();
const errs=[]; p.on("pageerror", e=>errs.push(e.message.slice(0,160)));
await p.goto("http://localhost:4620/"); await p.waitForTimeout(2500); await shot(p, "01-home");
await p.goto("http://localhost:4620/#/admin"); await p.waitForTimeout(6000);
if (await p.locator('input[type=email]').first().isVisible().catch(()=>false)) {
  await p.locator('input[type=email]').fill("owner@example.com");
  const pw = p.locator('input[type=password]'); await pw.nth(0).fill("Correct-Horse-42"); await pw.nth(1).fill("Correct-Horse-42");
  await shot(p, "02-admin-setup");
  await p.getByRole("button", { name: /create admin/i }).click(); await p.waitForTimeout(4000);
}
await shot(p, "03-dashboard");
for (const [hash, name, wait] of [["#/admin/records/institutions","04-listings",2500],["#/admin/records/institutions/7","05-listing-editor",2500],["#/admin/requests","06-inbox",2500],["#/admin/plans","07-plans",2500],["#/admin/payments","08-payments",2500],["#/admin/reports","09-reports",3000],["#/admin/site","10-site",2500],["#/admin/campaigns","11-campaigns",2500]]) {
  await p.goto("http://localhost:4620/" + hash); await p.waitForTimeout(wait); await shot(p, name);
}
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const q = await m.newPage();
await q.goto("http://localhost:4620/"); await q.waitForTimeout(2500); await shot(q, "12-home-mobile");
await q.goto("http://localhost:4620/#/register-institution"); await q.waitForTimeout(2000); await shot(q, "13-request-mobile");
console.log("page errors:", errs.length ? errs.join(" | ") : "none");
await b.close();
