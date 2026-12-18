import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k,v) => m.set(k,String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
globalThis.window = { location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), scrollTo() {}, history: { pushState() {}, replaceState() {}, back() {}, forward() {} }, fetch: async () => new Response("{}", { status: 599, headers: { "Content-Type": "application/json" } }) };
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  assert.equal((await A.createSuperAdmin("admin@saras.test", "PreviewPass123!")).ok, true);
  A.syncPublicStore();
  const list = A.listListings().find(l => l.kind === "college");
  const photo = { id: "photo_1", url: "data:image/png;base64,iVBORw0KGgo=", caption: "Campus entrance", alt: "Students entering the campus", category: "Campus", featured: true };
  const media = A.saveProfileMedia(list.id, { bannerImage: "data:image/png;base64,iVBORw0KGgo=", bannerAlt: "Campus view", gallery: [photo], accreditation: "Verified by the university" });
  assert.equal(media.ok, true, "profile media saves");
  const updated = A.listListings().find(l => l.id === list.id);
  assert.equal(updated.bannerImage, "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(updated.gallery.length, 1);
  assert.equal(updated.gallery[0].caption, "Campus entrance");
  A.syncPublicStore();
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const publicRow = store.institutions.find(i => i.slug === updated.slug) || store.universities.find(u => u.slug === updated.slug);
  assert.ok(publicRow, "profile remains public after media save");
  assert.equal(publicRow.gallery.length, 1, "gallery is available to the public profile");
  assert.equal(publicRow.gallery[0].caption, "Campus entrance");

  const uploaded = A.addMediaItem({ name: "Library", url: "data:image/png;base64,iVBORw0KGgo=", category: "Library", alt: "Reading room", mimeType: "image/png", sizeBytes: 100 });
  assert.equal(uploaded.ok, true, "media library upload saves");
  assert.equal(A.loadData().mediaLibrary.length, 1);
  const mediaId = A.loadData().mediaLibrary[0].id;
  assert.equal(A.removeMediaItem(mediaId).ok, true, "Super Admin removes media");
  assert.equal(A.loadData().mediaLibrary.length, 0);

  const staff = A.saveStaff({ email: "editor@saras.test", role: "content_manager", active: true });
  assert.equal(staff.ok, true, "staff account saves");
  assert.equal(A.loadData().staff.length, 1);
  const staffId = A.loadData().staff[0].id;
  assert.equal(A.setStaffStatus(staffId, false).ok, true, "staff status saves");
  assert.equal(A.hasPermission("moderator", "view"), true);
  assert.equal(A.hasPermission("moderator", "edit"), false);
  assert.equal(A.hasPermission("content_manager", "edit"), true);
  assert.equal(A.hasPermission("content_manager", "approve"), false);
  assert.equal(A.hasPermission("admin", "approve"), true);
  assert.equal(A.hasPermission("admin", "manage"), false);
  assert.equal(A.hasPermission("super_admin", "manage"), true);

  const adminSource = readFileSync("src/components/admin/AdminConsole.tsx", "utf8");
  for (const label of ['label: "Colleges"', 'label: "Schools"', 'label: "Media library"', 'label: "Users & staff"']) {
    assert.ok(adminSource.includes(label), `admin navigation includes ${label}`);
  }
  const profileSource = readFileSync("src/pages/section-detail.tsx", "utf8");
  assert.ok(profileSource.includes("banner\n"), "institution hero supports the cover banner");
  assert.equal(profileSource.split("Photos &amp; Gallery").length - 1 + profileSource.split('title="Photos & Gallery"').length - 1, 2, "gallery appears on both institution and university profiles");
  const gallerySource = readFileSync("src/components/institution-gallery.tsx", "utf8");
  assert.ok(gallerySource.includes("ArrowRight") && gallerySource.includes("ArrowLeft"), "gallery viewer has next/previous navigation");
  console.log("PASS: profile cover/gallery persistence, media library, staff roles, dashboard routes and public profile wiring.");
} finally { await server.close(); }
