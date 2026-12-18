import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
};
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
globalThis.window = {
  location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" },
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  scrollTo() {}, history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
  fetch: async () => new Response("{}", { status: 599, headers: { "Content-Type": "application/json" } }),
};
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const storeMod = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const { getLandingSections } = await server.ssrLoadModule("/src/lib/landing-cms.ts");
  const site = await server.ssrLoadModule("/src/lib/site.ts");
  storeMod.syncPublicStore();
  const setup = await storeMod.createSuperAdmin("admin@saras.test", "PreviewPass123!");
  assert.equal(setup.ok, true, "test Super Admin account is created");
  assert.ok(storeMod.getSession(), "test session is active");

  const heroTitle = (drafts) => getLandingSections(false, drafts).find((s) => s.key === "hero")?.title;

  const published = heroTitle(false);
  const originalImage = getLandingSections().find((s) => s.key === "hero")?.imageUrl;
  const saveDraft = storeMod.saveLandingSectionDraft({
    key: "hero",
    title: "Draft Title For Preview",
    imageUrl: "/images/edu-classroom.jpg",
    imageAlt: "A bright study hall",
    isVisible: true,
    sortOrder: 10,
    config: { showCrest: true },
  });
  assert.equal(saveDraft.ok, true, "draft saves");
  assert.equal(heroTitle(false), published, "live homepage is unchanged while a draft exists");
  assert.equal(heroTitle(true), "Draft Title For Preview", "preview reads the saved draft");
  assert.equal(getLandingSections().find((s) => s.key === "hero")?.imageUrl, originalImage, "draft photo remains private");
  assert.equal(getLandingSections(false, true).find((s) => s.key === "hero")?.imageAlt, "A bright study hall");

  const discard = storeMod.discardLandingSectionDraft("hero");
  assert.equal(discard.ok, true, "draft discards");
  assert.equal(heroTitle(true), published, "preview falls back to the live section after discard");

  storeMod.saveLandingSectionDraft({ key: "hero", title: "Published Draft Title", imageUrl: "/images/edu-classroom.jpg", isVisible: true, sortOrder: 10, config: {} });
  const publish = storeMod.publishLandingSectionDraft("hero");
  assert.equal(publish.ok, true, "draft publishes");
  assert.equal(heroTitle(false), "Published Draft Title", "publishing replaces the live section");
  assert.equal(getLandingSections().find((s) => s.key === "hero")?.imageUrl, "/images/edu-classroom.jpg", "publishing replaces the live hero photo");
  assert.equal(heroTitle(true), "Published Draft Title", "preview matches live after publishing");
  assert.equal(storeMod.publishLandingSectionDraft("hero").ok, false, "publishing without a draft fails cleanly");

  const nav = site.getNavPrimary({
    nav_primary: JSON.stringify([
      { label: "Home", href: "/" },
      { label: "Unsafe", href: "javascript:alert(1)" },
    ]),
  });
  assert.deepEqual(nav, [{ label: "Home", href: "/" }], "unsafe menu links are rejected");
  assert.ok(site.getNavPrimary({ nav_primary: "not json" }).some((l) => l.label === "Schools"), "built-in menu is the fallback");
  const footer = site.getFooterGroups({
    footer_groups: JSON.stringify([{ header: "Explore", links: [{ title: "Colleges", href: "/colleges" }] }]),
  });
  assert.deepEqual(footer, [{ header: "Explore", links: [{ title: "Colleges", href: "/colleges" }] }]);
  assert.deepEqual(site.seoOverride({ seo_page_colleges_title: "Custom Title", seo_page_colleges_description: "Custom description." }, "colleges"), {
    title: "Custom Title",
    description: "Custom description.",
  });
  assert.deepEqual(site.seoOverride({}, "colleges"), { title: undefined, description: undefined });

  assert.ok(site.SITE.tagline.includes("one trusted education platform"), "new brand statement is the site tagline");
  const brandSource = readFileSync("src/components/brand-showcase.tsx", "utf8");
  assert.ok(!brandSource.includes("Download vector assets"), "download section heading removed");
  assert.ok(!brandSource.includes("Restrained &amp; academic"), "removed heading stays removed");
  assert.ok(!brandSource.includes("DOWNLOADS"), "download asset list removed");
  assert.ok(!/download=\{/.test(brandSource), "no download buttons remain on the brand page");
  assert.ok(brandSource.includes("Inspired by Goddess Saraswati, SARAS connects students"), "official brand statement is presented");
  assert.ok(brandSource.includes("Approved usage"), "approved usage guidance is presented");
  console.log("PASS: landing drafts stay unpublished until published, navigation/footer/SEO overrides apply, brand page presents the official identity without downloads.");
} finally {
  await server.close();
}

