import { assert, ok, start, suite } from "./harness.mjs";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { createServer } from "vite";


const root = path.resolve(import.meta.dirname, "../..");
const ORIGIN = "https://saras.test";


/** Pages that exist because the database says so, as /colleges/prime-college and so on. */
const detailPaths = (tables) =>
  Object.entries({
    colleges: tables.institutions.filter((i) => i.levels.includes("College")).map((i) => i.slug),
    schools: tables.institutions.filter((i) => i.levels.includes("School") || i.levels.includes("Early Childhood")).map((i) => i.slug),
    universities: tables.universities.map((u) => u.slug),
    degree: tables.degrees.map((d) => d.slug),
    disciplines: tables.disciplines.map((d) => d.slug),
    programs: tables.programs.map((d) => d.slug),
    scholarship: tables.scholarships.map((d) => d.slug),
    consultancy: tables.consultancies.map((d) => d.slug),
    "short-term-courses": tables.shortCourses.map((d) => d.slug),
    exams: tables.exams.map((d) => d.slug),
    vacancies: tables.vacancies.filter((v) => !v.isSample).map((d) => d.slug),
    notes: tables.studyNotes.map((d) => d.slug),
    "past-papers": tables.examPapers.map((d) => d.slug),
    p: tables.cmsPages.map((d) => d.slug),
  }).flatMap(([section, slugs]) => slugs.map((s) => `/${section}/${s}`));

await suite("Website: addresses, short summaries, sitemap, wording", async (test) => {
  const preview = await start(); // the build shown in the preview, with its hash addresses
  const { servePage } = await preview.load("/server/pages.ts");
  /** Builds again when the source is newer, so these tests can never pass on an old build. */
  const newest = (dir) => Math.max(...fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => fs.statSync(path.join(e.parentPath ?? e.path, e.name)).mtimeMs));
  const changed = Math.max(newest(path.join(root, "src")), newest(path.join(root, "public")), fs.statSync(path.join(root, "index.html")).mtimeMs, fs.statSync(path.join(root, "vite.cloudflare.config.ts")).mtimeMs);
  const build = (file, ...args) => {
    if (fs.existsSync(path.join(root, file)) && fs.statSync(path.join(root, file)).mtimeMs > changed) return;
    const r = spawnSync(process.execPath, args.map((x, i) => (i === 0 ? path.join(root, x) : x)), { cwd: root, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  build("dist-cloudflare/index.html", "scripts/build.mjs");
  build("dist/index.html", "node_modules/vite/bin/vite.js", "build");
  const liveHtml = () => fs.readFileSync(path.join(root, "dist-cloudflare/index.html"), "utf8");
  const shell = async () => liveHtml();
  const live = await createServer({ root, configFile: path.join(root, "vite.cloudflare.config.ts"), resolve: { alias: { "@": path.join(root, "src") } }, server: { middlewareMode: true, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } });
  const app = await live.ssrLoadModule("/server/app.ts");
  const seo = await live.ssrLoadModule("/server/seo.ts");
  const main = await preview.load("/src/App.tsx");
  const S = await preview.load("/src/lib/site.ts");
  const { handle, runDaily } = app;
  const options = { db: preview.db, files: preview.files, siteOrigin: ORIGIN, cronSecret: "a-long-secret-for-the-nightly-job", ip: "192.0.2.7", now: new Date("2026-03-10T06:00:00Z") };
  const call = async (method, url, extra = {}) => {
    const req = new Request(ORIGIN + url, { method, headers: { origin: ORIGIN, ...extra.headers } });
    const opts = { ...options, ...extra.options };
    // Pages go through the same code Cloudflare uses.
    return (await handle(req, opts)) ?? (await servePage(opts, req, shell));
  };
  const page = async (url) => { const r = await call("GET", url); return { status: r.status, text: r.status === 404 ? "" : await r.text(), headers: r.headers }; };
  const tables = preview.db ? { institutions: await preview.db.query("SELECT * FROM institutions WHERE publish_status='published'"), universities: await preview.db.query("SELECT * FROM universities WHERE publish_status='published'"), degrees: await preview.db.query("SELECT * FROM degrees WHERE publish_status='published'"), disciplines: await preview.db.query("SELECT * FROM disciplines WHERE publish_status='published'"), programs: await preview.db.query("SELECT * FROM programs WHERE publish_status='published'"), scholarships: await preview.db.query("SELECT * FROM scholarships WHERE publish_status='published'"), consultancies: await preview.db.query("SELECT * FROM consultancies WHERE publish_status='published'"), shortCourses: await preview.db.query("SELECT * FROM short_courses WHERE publish_status='published'"), exams: await preview.db.query("SELECT * FROM exams WHERE publish_status='published'"), vacancies: await preview.db.query("SELECT * FROM vacancies WHERE publish_status='published'"), studyNotes: await preview.db.query("SELECT * FROM study_notes WHERE status='published'"), examPapers: await preview.db.query("SELECT * FROM exam_papers WHERE status='published'"), cmsPages: await preview.db.query("SELECT * FROM cms_pages WHERE status='published'") } : null;

  await test("the home page is a normal page, and old hash links still work", async () => {
    const home = await page("/");
    assert.equal(home.status, 200);
    assert.match(home.text, /Find the right college/);
    assert.match(home.text, /id="root"/);
    const fromHash = await page("/#/colleges"); // a link somebody saved before
    assert.equal(fromHash.status, 200);
    assert.match(fromHash.text, /id="root"/);
  });
  await test("every address the website itself links to exists, on the server and in the browser", async () => {
    const { DEFAULT_LANDING_SECTIONS } = await preview.load("/src/lib/landing-cms.ts");
    const config = await preview.db.query("SELECT value FROM site_config");
    const texts = [...config.map((r) => r.value), ...tables.cmsPages.map((r) => JSON.stringify(r.blocks) + (r.content ?? "")), JSON.stringify(DEFAULT_LANDING_SECTIONS)].join("\n");
    const links = new Set([
      "/",
      ...[S.LIST_PAGES, S.STATIC_PAGES, S.TOOL_PAGES, S.LEGAL_PAGES].flatMap((pages) => Object.keys(pages).filter((k) => !S.RETIRED_SECTIONS.has(k)).map((k) => `/${k}`)),
      ...S.NAV_PRIMARY.map((l) => l.href),
      ...S.NAV_MORE.map((l) => l.href),
      ...S.FOOTER_GROUPS.flatMap((g) => g.links.map((l) => l.href)),
      ...[...texts.matchAll(/(?:href|Href)\\?["']?\s*[=:]\s*\\?["'](\/[^"'\\#]*)/g)].map((m) => m[1]),
    ]);
    assert.ok(links.size > 50, `only ${links.size} links were found`);
    const missing = [];
    for (const link of links) {
      const p = link.split("?")[0];
      const answer = await page(p);
      const status = answer.status === 301 ? (await page(new URL(answer.headers.get("location")).pathname)).status : answer.status;
      if (status !== 200) missing.push(`server: ${link}`);
      const { meta } = await main.resolveRoute(p, {});
      if (/not found/i.test(String(meta?.title))) missing.push(`browser: ${link}`);
    }
    assert.deepEqual(missing, []);
  });
  await test("every listing page and detail page exists on the live build", async () => {
    const paths = detailPaths(tables);
    assert.ok(paths.length > 150, `only ${paths.length} detail pages`);
    const broken = [];
    for (let i = 0; i < paths.length; i += 20) for (const p of paths.slice(i, i + 20)) { const r = await call("GET", p); if (r.status !== 200) broken.push(`${p} -> ${r.status}`); }
    assert.deepEqual(broken.slice(0, 5), []);
  });
  await test("unknown addresses and retired sections are a real 404", async () => {
    for (const p of ["/nonsense", "/colleges/does-not-exist", "/schools/none", "/blogs", "/news", "/events", "/watch", "/materials"]) {
      assert.equal((await page(p)).status, 404, p);
    }
    const r = await call("GET", "/nonsense");
    assert.equal(r.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(r.headers.get("cache-control"), "no-store");
  });
  await test("each address shows its own title, description and a short summary in the HTML", async () => {
    const prime = await page("/colleges/prime-college");
    assert.equal(prime.status, 200);
    assert.match(prime.text, /<title>Prime College \| SARAS<\/title>/);
    assert.match(prime.text, /<link rel="canonical" href="https:\/\/saras\.test\/colleges\/prime-college"/);
    assert.match(prime.text, /<meta\s+name="description"\s+content="[^"]+"/);
    const heading = prime.text.match(/data-server-summary[\s\S]*?<h1[^>]*>([^<]+)<\/h1>/)?.[1];
    assert.equal(heading, "Prime College");
    assert.match(prime.text, /<div id="root"><div class="container" data-server-summary/);
    assert.match(prime.text, /<meta name="robots" content="index, follow"/);
    // Before the domain is switched on, the temporary address must not compete in search results.
    const devOpts = { ...options, siteOrigin: "https://saras.edu.np" };
    const devReq = new Request("https://saras-test.pages.dev/colleges/prime-college");
    const dev = (await handle(devReq, devOpts)) ?? (await servePage(devOpts, devReq, shell));
    assert.match(await dev.text(), /<meta name="robots" content="noindex/);
    const home = await page("/");
    assert.match(home.text, /<title>SARAS \| Schools, Colleges, Universities &amp; Student Jobs in Nepal<\/title>/);
  });
  await test("the same setting gives the same text in the browser and in the HTML", async () => {
    for (const p of ["/", "/colleges", "/universities", "/jobs", "/membership", "/terms-and-conditions"]) {
      const { meta } = await main.resolveRoute(p, {});
      const info = await seo.describe({ ...options, url: new URL(ORIGIN + p), params: {}, admin: null });
      assert.equal(info.status, 200, p);
      const title = typeof meta?.title === "string" ? `${meta.title} | SARAS` : meta?.title?.absolute ?? meta?.title?.default;
      assert.equal(info.title, title, `${p} title`);
      assert.equal(info.description, String(meta?.description ?? S.SITE.description), `${p} description`);
    }
  });
  await test("every page has its own title, and the browser and the server agree on it", async () => {
    const xml = (await page("/sitemap.xml")).text;
    const seen = new Map();
    for (const [, address] of xml.matchAll(/<loc>([^<]+)/g)) {
      const p = new URL(address).pathname;
      const { title } = await seo.describe({ ...options, url: new URL(address), params: {}, admin: null });
      assert.equal(main.formatTitle((await main.resolveRoute(p, {})).meta), title, p);
      assert.ok(!seen.has(title), `${p} and ${seen.get(title)} share the title "${title}"`);
      seen.set(title, p);
    }
  });
  await test("second addresses and stray slashes lead to the one real page", async () => {
    for (const [from, to] of [["/top-colleges", "/suggested-colleges"], ["/institution", "/register-institution"], ["/index.html", "/"], ["/colleges/?page=2", "/colleges?page=2"], ["/notes///", "/notes"]]) {
      const r = await page(from);
      assert.equal(r.status, 301, from);
      assert.equal(r.headers.get("location"), ORIGIN + to);
    }
  });
  await test("the sitemap lists the pages that exist and nothing else", async () => {
    const res = await page("/sitemap.xml");
    assert.equal(res.status, 200);
    const urls = [...res.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.ok(urls.length > 100, `${urls.length} urls`);
    const paths = urls.map((u) => new URL(u).pathname);
    for (const hidden of ["/admin", "/search", "/shortlist", "/institution", "/nonsense"]) assert.ok(!paths.includes(hidden), hidden);
    const broken = [];
    for (let i = 0; i < paths.length; i += 20) for (const p of paths.slice(i, i + 20)) { const r = await call("GET", p); if (r.status !== 200) broken.push(p); }
    assert.deepEqual(broken.slice(0, 5), []);
    const robots = await page("/robots.txt");
    assert.equal(robots.status, 200);
    assert.match(robots.text, /Disallow: \/admin/);
    assert.match(robots.text, /Disallow: \/search/);
    assert.match(robots.text, new RegExp(`Sitemap: ${ORIGIN}/sitemap.xml`));
  });
  await test("the data the homepage reads carries its sections, buttons and settings", async () => {
    // The homepage merges these rows over its built-in text, so a row here changes the real page.
    await preview.db.query("INSERT INTO landing_sections (key, label, title, subtitle, primary_cta_label, primary_cta_href, is_visible, sort_order) VALUES ('hero', 'Hero Banner', 'Find the right college.', 'Schools, colleges, universities, scholarships, and student jobs across Nepal.', 'Browse colleges', '/colleges', true, 10)");
    const payload = await call("GET", "/api/public/catalogue").then((r) => r.json());
    const hero = payload.store.landingSections.find((x) => x.key === "hero");
    assert.ok(hero, "the hero section is in the directory");
    assert.equal(hero.primaryCtaLabel, "Browse colleges");
    assert.equal(hero.isVisible, true);
    assert.ok(payload.store.siteConfig.contact_email, "contact details are published");
    assert.ok(payload.store.popularSearches.length >= 5, "popular searches are published");
    const home = await page("/");
    assert.match(home.text, /<h1[^>]*>Find the right college\. Without the guesswork\.<\/h1>/);
    await preview.db.query("DELETE FROM landing_sections WHERE key = 'hero'");
  });
  await test("wording stays honest: practice papers are never called past papers, and sample jobs are labelled", async () => {
    for (const p of ["/past-papers", ...tables.examPapers.map((x) => `/past-papers/${x.slug}`)]) {
      const html = await page(p);
      assert.doesNotMatch(html.text, /Genuine previous-year papers/, p);
    }
    for (const slug of tables.vacancies.map((v) => v.slug)) {
      const html = await page(`/vacancies/${slug}`);
      assert.match(html.text, /Preview/, slug);
    }
    assert.ok(tables.examPapers.every((x) => x.paper_kind !== "past_paper"), "a real past paper needs a source, so none is seeded");
    assert.ok(tables.vacancies.every((v) => v.is_sample), "every seeded job is marked as a sample");
  });
  await test("the nightly job keeps its secrets out of the response", async () => {
    const res = await call("POST", "/api/cron/daily", { headers: { authorization: "Bearer a-long-secret-for-the-nightly-job", origin: null } });
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.doesNotMatch(body, /postgres|supabase/i);
    assert.equal(runDaily, app.runDaily);
  });
  await test("the live build has no secrets, no practice server and no starter directory", async () => {
    const dir = path.join(root, "dist-cloudflare/assets");
    const code = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
    assert.doesNotMatch(code, /sb_secret_|service_role|postgres(ql)?:\/\//i, "a secret or a database address");
    assert.doesNotMatch(code, /saras-preview|pglite/i, "the practice server");
    assert.doesNotMatch(code, /thames-international-college/, "starter directory data");
    assert.match(code, /\/api\/public\/catalogue/, "the live build fetches the directory from its server");
    assert.ok(fs.existsSync(path.join(root, "dist-cloudflare/_routes.json")));
    assert.ok(fs.existsSync(path.join(root, "dist-cloudflare/images/hero-campus.jpg")));
    // The admin is its own download, so visitors never pay for it.
    const html = fs.readFileSync(path.join(root, "dist-cloudflare/index.html"), "utf8");
    assert.doesNotMatch(html, /AdminConsole/);
    assert.ok(html.includes("/assets/"));
  });
  await test("the preview build has the practice server and the bundled pictures", async () => {
    const html = fs.readFileSync(path.join(root, "dist/index.html"), "utf8");
    assert.match(html, /data:image\/webp;base64/, "pictures are inside the file");
    assert.doesNotMatch(html, /vite_saras_server":"1"/);
    assert.ok(fs.existsSync(path.join(root, "dist/sitemap.xml")), "the preview has a fixed sitemap because it has no server");
  });
  await preview.stop();
  await live.close();
});
