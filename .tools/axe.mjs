import { chromium } from "playwright"; import fs from "node:fs"; const axe = fs.readFileSync("/home/user/sandbox/.tools/node_modules/axe-core/axe.min.js", "utf8");
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" }); const p = await c.newPage();
await p.goto("http://localhost:4620/"); await p.waitForTimeout(2500); await p.evaluate(axe);
const run = async (label) => { const v = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }); return r.violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, ex: x.nodes[0].target.join(" ").slice(0,90), msg: (x.nodes[0].any[0]?.message||"").slice(0,150) })); }); console.log(`\n## ${label}`); for (const x of v.sort((a,b)=>b.n-a.n)) console.log(`  ${x.id} [${x.impact}] ${x.n}x\n     ${x.ex}\n     ${x.msg}`); return v; };
const all = {};
for (const [hash, name] of [["/","home"],["/colleges","colleges"],["/colleges/prime-college","profile"],["/search?q=bba","search"],["/tools","tools"],["/contact","contact"],["/register-institution","request"],["/terms-and-conditions","terms"]]) { await p.goto("http://localhost:4620/#"+hash); await p.waitForTimeout(1500); await p.evaluate(axe); for (const x of await run(name)) all[x.id]=(all[x.id]||0)+x.n; }
// admin
await p.goto("http://localhost:4620/#/admin"); await p.waitForTimeout(6000);
if (await p.locator('input[type=email]').first().isVisible().catch(()=>false)) { await p.locator('input[type=email]').fill("owner@example.com"); const pw=p.locator('input[type=password]'); await pw.nth(0).fill("Correct-Horse-42"); await pw.nth(1).fill("Correct-Horse-42"); await p.getByRole("button",{name:/create admin/i}).click(); await p.waitForTimeout(4000); }
for (const [hash, name] of [["#/admin","admin-dashboard"],["#/admin/records/institutions","admin-list"],["#/admin/plans","admin-plans"]]) { await p.goto("http://localhost:4620/"+hash); await p.waitForTimeout(2000); await p.evaluate(axe); for (const x of await run(name)) all[x.id]=(all[x.id]||0)+x.n; }
console.log("\n## TOTAL across 11 screens"); console.log(Object.entries(all).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}=${v}`).join("  "));
await b.close();
