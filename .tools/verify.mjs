import { chromium } from "playwright";
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1440, height: 950 } }); const p = await c.newPage();
const errs=[]; p.on("pageerror", e=>errs.push(e.message.slice(0,140)));
await p.goto("http://localhost:4620/"); await p.waitForTimeout(2500);
// click through: home -> colleges -> a college (exercises the on-demand page loading)
await p.getByRole("link", { name: "Browse colleges" }).first().click(); await p.waitForTimeout(1200);
const h1a = await p.locator("main h1").first().innerText();
await p.locator('main a[href*="/colleges/"]').first().click(); await p.waitForTimeout(1500);
const h1b = await p.locator("main h1").first().innerText();
console.log("click-through:", JSON.stringify(h1a), "->", JSON.stringify(h1b));
await p.goto("http://localhost:4620/#/"); await p.waitForTimeout(1500);
await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await p.waitForTimeout(800);
const guides = await p.evaluate(() => [...document.querySelectorAll("footer a")].map(a => a.innerText).filter(t => /scores|Choosing|Early childhood guide/.test(t)));
console.log("new footer links:", JSON.stringify(guides));
await p.screenshot({ path: "/home/user/sandbox/.shots/14-footer.png" });
await p.goto("http://localhost:4620/#/p/how-saras-scores-institutions"); await p.waitForTimeout(1800);
console.log("guide page h1:", JSON.stringify(await p.locator("main h1").first().innerText()));
await p.screenshot({ path: "/home/user/sandbox/.shots/15-guide.png" });
// the loading design must never get stuck
await p.goto("http://localhost:4620/#/"); await p.waitForTimeout(800);
await p.getByRole("link", { name: "Tools" }).first().click(); await p.waitForTimeout(400);
const skeleton = await p.evaluate(() => Boolean(document.querySelector('[aria-busy="true"]')));
await p.waitForTimeout(1200);
const content = await p.locator("main h1").first().innerText();
console.log("loading design shown during route change:", skeleton, "| then:", JSON.stringify(content));
console.log("page errors:", errs.length ? errs.join(" | ") : "none");
await b.close();
