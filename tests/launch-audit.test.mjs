// Comprehensive launch-inspection regression & security test suite for SARAS.
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const mem = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
};
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
const setLoc = (hash) => {
  globalThis.window = {
    location: { hash, pathname: "/", search: "", href: "http://localhost/" + hash },
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    scrollTo() {},
    history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
    fetch: async () => new Response("{}", { status: 599 }),
  };
  globalThis.document = {
    title: "",
    querySelector: () => null,
    getElementById: () => null,
    addEventListener() {},
    removeEventListener() {},
  };
};
setLoc("#/");

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
let fails = 0;
let passed = 0;
const test = async (name, fn) => {
  try {
    await fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (e) {
    fails++;
    console.log(`FAIL  ${name}\n      -> ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
  }
};

try {
  const Site = await server.ssrLoadModule("/src/lib/site.ts");
  const Media = await server.ssrLoadModule("/src/lib/media.ts");
  const Q = await server.ssrLoadModule("/src/lib/queries.ts");
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const { installRuntimeShims } = await server.ssrLoadModule("/src/shims/api.ts");
  const { default: App } = await server.ssrLoadModule("/src/App.tsx");
  const Section = await server.ssrLoadModule("/src/pages/section.tsx");

  A.syncPublicStore();
  installRuntimeShims();
  const apiFetch = globalThis.window.fetch;
  const render = (hash) => {
    setLoc(hash);
    return renderToString(React.createElement(App));
  };
  const PNG = "data:image/png;base64,iVBORw0KGgo=";
  const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

  // 1. XSS sanitizer & URL safety
  await test("Security: sanitizeHtml neutralizes XSS vectors and demotes h1 -> h2", () => {
    const payloads = [
      `<img src=x onerror=alert(1)>`,
      `<img src="/images/hero-campus.jpg" onerror='alert(1)' onload=alert(2)>`,
      `<a href='javascript:alert(1)'>click</a>`,
      `<a href="&#106;avascript:alert(1)">click</a>`,
      `<a href="java\tscript:alert(1)">click</a>`,
      `<a href="data:text/html,<script>alert(1)</script>">x</a>`,
      `<svg onload=alert(1)><circle/></svg>`,
      `<iframe src="https://evil.example"></iframe>`,
      `<object data="javascript:alert(1)"></object>`,
      `<script>alert(1)</script><p>safe</p>`,
      `<script>alert(1)`,
      `<img src="data:image/svg+xml;base64,PHN2Zz4=">`,
      `<math><mi xlink:href="javascript:alert(1)">x</mi></math>`,
      `<form action="https://evil.example"><input name=p></form>`,
      `<p style="background:url(javascript:alert(1))">hi</p>`,
    ];
    for (const p of payloads) {
      const out = Site.sanitizeHtml(p);
      assert.ok(!/onerror|onload|javascript:|data:text|data:image\/svg|<script|<svg|<iframe|<object|<math|<form|<input|style=/i.test(out), `Unsafe output for ${p}: ${out}`);
    }
    const clean = Site.sanitizeHtml(`<h1>Title</h1><p>Hello <a href="https://example.com" target="_blank">link</a> &amp; <a href="/contact">contact</a></p>`);
    assert.ok(clean.includes("<h2>Title</h2>"));
    assert.ok(!clean.includes("<h1"));
    assert.ok(clean.includes('rel="noopener noreferrer"'));
    assert.ok(clean.includes('href="/contact"'));
  });

  await test("Security: imageSrc allows local paths & raster base64, rejects SVG/remote/traversal", () => {
    assert.equal(Site.imageSrc("/images/hero-campus.jpg"), "/images/hero-campus.jpg");
    assert.equal(Site.imageSrc(PNG), PNG);
    assert.equal(Site.imageSrc("data:image/svg+xml;base64,PHN2Zz4="), undefined);
    assert.equal(Site.imageSrc("https://evil.example/a.jpg"), undefined);
    assert.equal(Site.imageSrc("//evil.example/a.jpg"), undefined);
    assert.equal(Site.imageSrc("/images/../secret.jpg"), undefined);
    assert.equal(Media.institutionCover("Test", "college", PNG).illustrative, false);
    assert.equal(Media.institutionCover("Test", "college", PNG).src, PNG);
  });

  await test("Security: safeHref & safeHttpUrl block dangerous schemes", () => {
    assert.equal(Site.safeHref("javascript:alert(1)"), undefined);
    assert.equal(Site.safeHref("data:text/html,hi"), undefined);
    assert.equal(Site.safeHref("//evil.example"), undefined);
    assert.equal(Site.safeHref("/colleges"), "/colleges");
    assert.equal(Site.safeHref("mailto:hello@saras.edu.np"), "mailto:hello@saras.edu.np");
    assert.equal(Site.safeHttpUrl("https://saras.edu.np"), "https://saras.edu.np/");
    assert.equal(Site.safeHttpUrl("ftp://bad.example"), undefined);
    assert.equal(Site.safeHttpUrl("/uploads/papers/a.pdf", { allowRelative: true }), "/uploads/papers/a.pdf");
    assert.equal(Site.safeHttpUrl("/uploads/../etc/passwd", { allowRelative: true }), undefined);
  });

  // 2. qsHref, formatting & CSS fixes
  await test("Bugfix: qsHref preserves id=1 filters while dropping page=1", () => {
    assert.equal(Site.qsHref("/colleges", { degree: "1", university: 1, page: 1 }), "/colleges?degree=1&university=1");
    assert.equal(Site.qsHref("/degree", { discipline: "1", page: 2 }), "/degree?discipline=1&page=2");
    assert.equal(Site.qsHref("/colleges", { page: "1" }), "/colleges");
  });

  await test("Bugfix: formatPriceLabel, formatDateLabel, dedupeParts", () => {
    assert.equal(Site.formatPriceLabel("Confirm with provider"), "Confirm with provider");
    assert.equal(Site.formatPriceLabel("NPR 15,000"), "NPR 15,000");
    assert.equal(Site.formatPriceLabel("15,000"), "NPR 15,000");
    assert.equal(Site.formatDateLabel("Official date to be confirmed", "Exam"), "Official date to be confirmed");
    assert.match(Site.formatDateLabel("2026-09-15", "Exam"), /^Exam Sep 15, 2026$/);
    assert.deepEqual(Site.dedupeParts(["Kathmandu", "kathmandu", "Nepal", ""]), ["Kathmandu", "Nepal"]);
  });

  await test("Bugfix: src/index.css .group:hover .zoom-img is intact and no MeroUni comment", () => {
    const css = readFileSync("src/index.css", "utf8");
    assert.ok(css.includes(".group:hover .zoom-img {"));
    assert.ok(!/MeroUni/i.test(css));
  });

  await test("Bugfix: inferInstitutionKind does not misclassify K-12 schools as early-only", () => {
    assert.equal(Media.inferInstitutionKind(["School"], ["Pre-Primary", "Primary", "Secondary"]), "school");
    assert.equal(Media.inferInstitutionKind(["School"], ["Playgroup", "Nursery"]), "early");
  });

  // 3. Search & popular searches & compare presets & match quiz
  await test("Bugfix: all 8 popular searches return real results", () => {
    for (const term of Q.popularSearches()) {
      const r = Q.searchWithFacets(term);
      const total = Object.values(r).reduce((n, arr) => n + arr.length, 0);
      assert.ok(total > 0, `Popular search "${term}" returned 0 results`);
    }
    const bba = Q.searchWithFacets("BBA colleges");
    assert.ok(bba.institutions.length > 0);
    for (const term of ["BSc CSIT colleges", "Frontend internships", "Scholarships after SEE", "Physics notes"]) {
      const r = Q.searchWithFacets(term);
      const total = Object.values(r).reduce((n, arr) => n + arr.length, 0);
      assert.ok(total > 0, `Hero suggestion "${term}" returned 0 results`);
    }
    const mbaKtm = Q.searchWithFacets("MBA in Kathmandu");
    assert.ok(mbaKtm.institutions.length > 0 && mbaKtm.institutions.every((i) => i.district === "Kathmandu" || i.name.includes("Kathmandu")));
    const plus2 = Q.searchWithFacets("+2 Science schools");
    assert.ok(plus2.institutions.length > 0);
    const uni = Q.searchAll("Tribhuvan");
    assert.ok(uni.universities.some((u) => u.fullname.includes("Tribhuvan")));
  });

  await test("Bugfix: all /compare quick-compare preset slugs exist in the catalogue", async () => {
    const src = readFileSync("src/components/compare-client.tsx", "utf8");
    const block = src.match(/const PRESETS = \[([\s\S]*?)\];/)?.[1] ?? "";
    const slugs = [...block.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]).filter((s) => s.includes("-"));
    assert.equal(slugs.length, 9);
    for (const sl of slugs) {
      assert.ok(Q.getInstitution(sl), `Missing compare preset slug: ${sl}`);
    }
    const res = await (await apiFetch(`/api/compare?slugs=${slugs.slice(0, 3).join(",")}`)).json();
    assert.equal(res.items.length, 3);
  });

  await test("Bugfix: /api/match school level excludes preschool-only and /api/contact handles null JSON", async () => {
    const schoolRes = await (await apiFetch("/api/match?level=school&location=any&type=any&priority=ranked")).json();
    assert.ok(schoolRes.matches.length > 0);
    assert.ok(!schoolRes.matches.some((m) => /EuroKids|Kidzee|Kinderworld/i.test(m.name)));
    const bad = await apiFetch("/api/contact", { method: "POST", body: "null" });
    assert.equal(bad.status, 400);
    const badArr = await apiFetch("/api/contact", { method: "POST", body: "[]" });
    assert.equal(badArr.status, 400);
  });

  await test("Bugfix: St. Xavier's dual-level profile has related institutions", () => {
    const sxc = Q.getInstitution("st-xavier-s-college");
    assert.ok(sxc && sxc.related.length > 0);
  });

  // 4. Rendered page checks
  await test("Bugfix: /search chips are not dark-on-white; /short-term-courses & /exams & /jobs clean", () => {
    const searchHtml = render("#/search?q=Kathmandu");
    assert.ok(!searchHtml.includes("chip-dark"), "/search rendered invisible chip-dark on light hero");
    const scHtml = render("#/short-term-courses");
    assert.ok(!scHtml.includes("NPR Confirm"), "short courses still shows NPR Confirm");
    const scDetail = render("#/short-term-courses/web-development-fundamentals");
    assert.ok(!scDetail.includes("NPR Confirm"));
    assert.ok(!scDetail.includes('"price":"Confirm with provider"'));
    const homeHtml = render("#/");
    assert.ok(!homeHtml.includes("Exam Official date"), "home still shows Exam Official date");
    assert.ok(!homeHtml.includes("Top colleges by course in Nepal"));
    const jobsHtml = render("#/jobs");
    assert.ok(!jobsHtml.includes('"@type":"JobPosting"'), "preview jobs must not emit JobPosting JSON-LD");
    assert.ok(jobsHtml.includes("View preview"));
    const vacHtml = render("#/vacancies/preview-frontend-development-intern");
    assert.ok(!vacHtml.includes('"@type":"JobPosting"'));
    assert.ok(vacHtml.includes("not a live vacancy"));
    const careerHtml = render("#/career");
    assert.ok(!careerHtml.includes("Preview: Frontend Development Intern"));
    const faqHtml = render("#/faqs");
    assert.ok(faqHtml.includes('"@type":"FAQPage"'));
    const consHtml = render("#/consultancy/idp-education-nepal");
    assert.ok(!consHtml.includes("Kathmandu, Kathmandu"));
    const topMeta = Section.generateMetadata({ params: { section: "top-colleges" } });
    assert.ok(String(topMeta.alternates?.canonical).endsWith("/suggested-colleges"));
  });

  await test("Bugfix: SEO meta descriptions contain no stale legacy counts", () => {
    const all = JSON.stringify(Site.LIST_PAGES) + JSON.stringify(Site.STATIC_PAGES);
    for (const stale of ["85+", "49 universities", "149 bachelor", "282 university", "thousands of Nepali students"]) {
      assert.ok(!all.includes(stale), `Stale claim found: ${stale}`);
    }
  });

  await test("SEO: robots.txt, manifest.webmanifest, sitemap.xml exist and exclude private/retired routes", () => {
    assert.ok(existsSync("public/robots.txt"));
    assert.ok(existsSync("public/manifest.webmanifest"));
    assert.ok(existsSync("public/sitemap.xml"));
    const sm = readFileSync("public/sitemap.xml", "utf8");
    for (const forbidden of ["/admin", "/search", "/shortlist", "/top-colleges", "/blogs", "/news", "/events", "/watch", "/materials", "preview-"]) {
      assert.ok(!sm.includes(`<loc>https://saras.edu.np${forbidden}`), `sitemap contains forbidden ${forbidden}`);
    }
    assert.ok(!sm.includes("/vacancies/preview-"));
  });

  // 5. Full crawl of EVERY sitemap URL + key routes (404, H1, duplicate IDs, JSON-LD, bad strings)
  await test("Full SSR crawl: every sitemap URL renders 1 H1, valid JSON-LD, 0 dup IDs, 0 404s", () => {
    const sm = readFileSync("public/sitemap.xml", "utf8");
    const locs = [...sm.matchAll(/<loc>https:\/\/saras\.edu\.np([^<]*)<\/loc>/g)].map((m) => `#${m[1] || "/"}`);
    const extra = ["#/search", "#/search?q=BBA%20colleges", "#/shortlist", "#/top-colleges", "#/vacancies", "#/colleges?degree=1", "#/degree?discipline=1", "#/schools?stage=Montessori", "#/tools?tab=deadlines"];
    const all = [...new Set([...locs, ...extra])];
    const errs = [];
    for (const h of all) {
      const html = render(h);
      if (html.includes("Error 404") || html.includes("gap year")) errs.push(`${h}: 404`);
      if (html.includes("This page could not be displayed")) errs.push(`${h}: error boundary`);
      const h1s = [...html.matchAll(/<h1\b[^>]*>/g)].length;
      if (h1s !== 1) errs.push(`${h}: h1=${h1s}`);
      if (/\[object Object\]|>\s*undefined\s*<|Lalitpur, Lalitpur|Kathmandu, Kathmandu|4 years programme|NPR Confirm|Exam Official date|exam on Official date/.test(html)) {
        errs.push(`${h}: bad text artifact`);
      }
      if (/<ul\b[^>]*>\s*<div\b/.test(html)) errs.push(`${h}: div directly inside ul`);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      if (new Set(ids).size !== ids.length) errs.push(`${h}: duplicate DOM id`);
      for (const jm of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        try {
          JSON.parse(jm[1]);
        } catch {
          errs.push(`${h}: invalid JSON-LD`);
        }
      }
      // Check aria-hidden marquee duplicate links have tabindex="-1"
      for (const mm of html.matchAll(/<div class="flex shrink-0 items-center gap-2\.5 pr-2\.5" aria-hidden="true">([\s\S]*?)<\/div>/g)) {
        const anchors = [...mm[1].matchAll(/<a\b[^>]*>/g)].map((x) => x[0]);
        if (anchors.some((a) => !a.includes('tabindex="-1"'))) errs.push(`${h}: focusable link inside aria-hidden marquee`);
      }
    }
    assert.equal(errs.length, 0, `${errs.length} issues across ${all.length} routes: ${errs.slice(0, 5).join("; ")}`);
    console.log(`      (verified ${all.length} unique routes)`);
  });

  // 6. Admin auth, mutation guard, data-sync & workflow bugfixes
  await test("Security: forged sessionStorage without token rejected; unauthenticated mutations blocked", async () => {
    await A.createSuperAdmin("owner@saras.edu.np", "Strong-Pass-2026");
    A.logout();
    sessionStorage.setItem("saras:admin:session:v1", JSON.stringify({ email: "owner@saras.edu.np", expires: Date.now() + 9999999 }));
    assert.equal(A.getSession(), null);
    const blocked = A.setSettings({ contact_phone: "01-9999999" });
    assert.equal(blocked.ok, false);
    assert.equal((await A.login("owner@saras.edu.np", "Strong-Pass-2026")).ok, true);
  });

  await test("Bugfix: editing a job preserves its slug & syncs sponsored/applyUrl/experience", () => {
    assert.equal(A.saveJob(null, { title: "QA Intern", employerId: null, employerName: "Real Co", category: "Information Technology", jobType: "Contract", workMode: "Remote", district: "", stipend: "NPR 15,000", experience: "Fresher", description: "Test apps", applyUrl: "https://realco.example/apply", applyEmail: "hr@realco.example", deadline: plus(15), status: "published", sponsored: true }).ok, true);
    const j = A.loadData().jobs.find((x) => x.title === "QA Intern");
    const origSlug = j.slug;
    assert.equal(A.saveJob(j.id, { ...j, title: "QA Intern (Updated)", slug: undefined }).ok, true);
    const updated = A.loadData().jobs.find((x) => x.id === j.id);
    assert.equal(updated.slug, origSlug, "slug must not be wiped to undefined");
    A.reviewJob(j.id, "approved");
    const html = render(`#/vacancies/${origSlug}`);
    assert.ok(html.includes("Sponsored"));
    assert.ok(html.includes("https://realco.example/apply"));
    assert.ok(html.includes('"@type":"JobPosting"'));
    // Reject http:// (non-https) applyUrl
    assert.equal(A.saveJob(null, { ...j, title: "Bad", applyUrl: "http://insecure.example" }).ok, false);
  });

  await test("Bugfix: university contact keys, clearing settings, shortCourse review gate, starter slug rename", () => {
    const tu = A.listListings().find((l) => l.slug === "tribhuvan-university");
    assert.equal(A.saveListing(tu.id, { ...tu, phones: ["01-4330433"], website: "https://tu.edu.np", email: "info@tu.example" }).ok, true);
    const tuHtml = render("#/universities/tribhuvan-university");
    assert.ok(tuHtml.includes("01-4330433") && tuHtml.includes("https://tu.edu.np/"));

    A.setSettings({ contact_phone: "01-5555555" });
    assert.equal(store.siteConfig.contact_phone, "01-5555555");
    A.setSettings({ contact_phone: "" });
    assert.equal(store.siteConfig.contact_phone, undefined, "clearing contact_phone must remove it from siteConfig");

    assert.equal(A.saveShortCourse(null, { title: "Draft Gate", courseType: "IT", duration: "4w", price: "", institutionName: "", location: "", description: "x", content: "", isFeatured: false, sourceReference: "Src", reviewStatus: "draft", status: "published" }).ok, false);

    const beforeCount = A.listListings().length;
    const prime = A.listListings().find((l) => l.slug === "prime-college");
    const primePubId = A.publicIdForListing(prime);
    assert.equal(A.saveListing(prime.id, { ...prime, slug: "prime-college-ktm" }).ok, true);
    A.resetStoreCache();
    assert.equal(A.listListings().length, beforeCount, "renaming starter slug must not resurrect duplicate");
    assert.equal(A.publicIdForListing(A.listListings().find((l) => l.id === prime.id)), primePubId);
  });

  await test("Bugfix: expired consultancy licence never displays as Licence verified", () => {
    const idp = A.listListings().find((l) => l.slug === "idp-education-nepal");
    assert.equal(A.saveConsultancyEvidence(idp.id, { licenceVerified: true, licenceNumber: "L-1", licenceAuthority: "MOEST", licenceNote: "Checked", licenceValidUntil: plus(-2) }).ok, true);
    const html = render("#/consultancy/idp-education-nepal");
    assert.ok(!html.includes(">Licence verified<"));
    assert.ok(html.includes("Licence expired"));
  });

  await test("Bugfix: campaign 0->paid edit cannot bypass payment; cancelled is immutable; renew validates date", () => {
    A.saveAdvertiser(null, { company: "Test Adv", category: "Bank", contactName: "A", email: "a@t.example", phone: "", address: "", notes: "", active: true });
    const adv = A.listAdvertisers()[0];
    const pl = A.listPlacements()[0];
    const cr = A.saveCampaign(null, { advertiserId: adv.id, name: "Free First", packageId: null, placementId: pl.id, creative: PNG, targetUrl: "https://t.example", startDate: plus(0), endDate: plus(10), price: 0, paymentStatus: "unpaid", paymentNote: "", impressionLimit: null });
    assert.equal(cr.ok, true);
    assert.equal(A.saveCampaign(cr.id, { advertiserId: adv.id, name: "Now Paid", packageId: null, placementId: pl.id, creative: PNG, targetUrl: "https://t.example", startDate: plus(0), endDate: plus(10), price: 40000, paymentStatus: "confirmed", paymentNote: "", impressionLimit: null }).ok, true);
    const c = A.listCampaigns().find((x) => x.id === cr.id);
    assert.equal(c.paymentStatus, "unpaid", "cannot bypass payment by editing 0 -> paid");
    assert.ok(A.listPayments().some((p) => p.campaignId === cr.id && p.agreedPrice === 40000));
    assert.equal(A.renewCampaign(cr.id, 30, "not-a-date").ok, false);
    assert.equal(A.transitionCampaign(cr.id, "cancel").ok, true);
    assert.equal(A.transitionCampaign(cr.id, "submit").ok, false);
    assert.equal(A.businessReport().outstandingPaymentsTotal, 0, "cancelled campaign excluded from outstanding");
  });

  await test("Bugfix: note pdfUrl & institutionId sync, deleteEnquiry & PII-free backup export, admin invalid edit 404", () => {
    const nr = A.saveStudyNote(null, {
      title: "Linked Note", educationLevel: "Bachelor's", academicYear: "Year 1", subject: "Physics",
      chapterNumber: 1, chapterTitle: "Intro", noteType: "chapter_note", summary: "s", content: "<p>c</p>",
      keyConcepts: [], formulas: [], questions: [], sourceReference: "Syllabus", sourceUrl: "https://example.edu.np",
      pdfUrl: "https://example.edu.np/note.pdf", institutionId: 1, reviewStatus: "pending_review", reviewerName: "", status: "published",
    });
    assert.equal(nr.ok, true);
    assert.equal(Q.getStudyNote("linked-note").pdfUrl, "https://example.edu.np/note.pdf");
    assert.ok(Q.institutionStudyResources(1).notes.some((n) => n.slug === "linked-note"));

    A.addEnquiry({ name: "Private Student", email: "priv@example.com", phone: "9800000000", subject: "Hi", message: "Secret" });
    const redacted = A.exportAdminBackup({ includePersonalData: false });
    assert.ok(!redacted.includes("priv@example.com") && !redacted.includes("Private Student"));
    const enqId = A.loadData().enquiries[0].id;
    assert.equal(A.deleteEnquiry(enqId).ok, true);
    assert.equal(A.loadData().enquiries.length, 0);

    assert.ok(render("#/admin/organizations/does-not-exist/edit").includes("Admin page not found"));
    assert.ok(render("#/admin/login").includes("Dashboard"));
    // Check 0 duplicate DOM IDs on admin routes
    for (const ar of ["#/admin", "#/admin/organizations/new", "#/admin/content", "#/admin/resources", "#/admin/settings", "#/admin/advertising/calendar"]) {
      const h = render(ar);
      const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(new Set(ids).size, ids.length, `Duplicate DOM id on ${ar}`);
    }
  });
} finally {
  await server.close();
}

console.log(`\n${passed}/${passed + fails} passed`);
process.exit(fails ? 1 : 0);
