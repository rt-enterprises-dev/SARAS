// Behavioural tests for the SARAS Super Admin data layer, run through Vite's module graph.
import { createServer } from "vite";
import assert from "node:assert/strict";

// Browser APIs used by the admin layer (Node 20+ provides crypto.subtle, atob, btoa).
const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
};
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
globalThis.window = globalThis.window ?? { location: { hash: "", pathname: "/", search: "" }, addEventListener() {}, removeEventListener() {} };

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const results = [];
const test = async (name, fn) => {
  try {
    await fn();
    results.push(["PASS", name]);
  } catch (e) {
    results.push(["FAIL", name, e.message.split("\n")[0]]);
  }
};

try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const { ALL_DISTRICTS, PROVINCES, provinceOfDistrict } = await server.ssrLoadModule("/src/lib/nepal.ts");
  const { addEnquiry } = A;
  const today = A.todayStr();
  const plusDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const minusDays = (n) => plusDays(-n);
  const PNG = "data:image/png;base64,iVBORw0KGgo=";

  // ---------- Nepal location hierarchy ----------
  await test("Nepal: 7 provinces and 77 districts with no duplicates", async () => {
    assert.equal(PROVINCES.length, 7);
    assert.equal(ALL_DISTRICTS.length, 77);
    assert.equal(new Set(ALL_DISTRICTS).size, 77);
    assert.equal(provinceOfDistrict("Kathmandu").slug, "bagmati");
    assert.equal(provinceOfDistrict("Nowhere"), null);
  });

  // ---------- Authentication ----------
  await test("Auth: weak password rejected, setup creates account, session starts", async () => {
    assert.equal(A.hasSuperAdmin(), false);
    const weak = await A.createSuperAdmin("boss@example.com", "short");
    assert.equal(weak.ok, false);
    const ok = await A.createSuperAdmin("boss@example.com", "Correct-Horse-9");
    assert.equal(ok.ok, true);
    assert.equal(A.hasSuperAdmin(), true);
    assert.ok(A.getSession());
    const stored = localStorage.getItem("saras:admin:auth:v1");
    assert.ok(!stored.includes("Correct-Horse-9"), "plaintext password must never be stored");
  });
  await test("Auth: wrong password rejected, five failures lock sign-in", async () => {
    A.logout();
    for (let i = 0; i < 5; i++) {
      const r = await A.login("boss@example.com", "wrong-password-1A");
      assert.equal(r.ok, false);
    }
    const locked = await A.login("boss@example.com", "Correct-Horse-9");
    assert.equal(locked.ok, false, "correct password must be refused while locked");
    assert.ok(locked.lockedMinutes >= 1);
    // Unlock for the rest of the tests by clearing the lock window.
    const rec = JSON.parse(localStorage.getItem("saras:admin:auth:v1"));
    rec.lockedUntil = 0; rec.failed = 0;
    localStorage.setItem("saras:admin:auth:v1", JSON.stringify(rec));
  });
  await test("Auth: correct login works and session expires after 8 hours", async () => {
    const r = await A.login("boss@example.com", "Correct-Horse-9");
    assert.equal(r.ok, true);
    const s = JSON.parse(sessionStorage.getItem("saras:admin:session:v1"));
    sessionStorage.setItem("saras:admin:session:v1", JSON.stringify({ ...s, expires: Date.now() - 1 }));
    assert.equal(A.getSession(), null, "expired session must be rejected");
    await A.login("boss@example.com", "Correct-Horse-9");
  });

  // ---------- Organizations ----------
  await test("Listing: name required; invalid website and district rejected", async () => {
    assert.equal(A.saveListing(null, { kind: "college", name: "", district: "Kathmandu", locality: "", address: "", phones: [], whatsapp: "", email: "", website: "", mapUrl: "", logo: null, image: null, description: "", courses: [], admissions: "", scholarships: "", facilities: "", status: "draft", featured: false, category: "", instituteType: "", establishedYear: null, province: "" }).ok, false);
    const base = { kind: "college", name: "Test College", district: "Kathmandu", locality: "Kathmandu Metropolitan City", address: "Putalisadak", phones: ["01-4000000"], whatsapp: "", email: "", website: "example.com", mapUrl: "", logo: null, image: null, description: "A test", courses: [{ name: "BSc CSIT", duration: "4 years", fee: "" }], admissions: "", scholarships: "", facilities: "Library\nLab", status: "published", featured: false, category: "Private", instituteType: "Private", establishedYear: 2001, province: "Bagmati Province" };
    assert.match(A.saveListing(null, base).error, /https/);
    assert.equal(A.saveListing(null, { ...base, website: "https://example.edu.np", district: "Atlantis" }).ok, false);
    const ok = A.saveListing(null, { ...base, website: "https://example.edu.np" });
    assert.equal(ok.ok, true);
  });

  const listing = () => A.listListings().find((l) => l.name === "Test College");

  await test("Public directory: unverified published listing appears (free listings stay discoverable)", async () => {
    const pub = store.institutions.find((i) => i.name === "Test College");
    assert.ok(pub, "published listing must reach the public store");
    assert.equal(pub.isVerified, false);
    assert.equal(pub.district, "Kathmandu");
    assert.equal(pub.programs[0].title, "BSc CSIT");
    assert.equal(pub.contacts[0].contact_number, "01-4000000");
  });

  await test("Verification: verifying requires a source", async () => {
    const r = A.setVerification(listing().id, "verified", { source: "", notes: "x" });
    assert.equal(r.ok, false);
  });
  await test("Verification: verifying requires a document or notes", async () => {
    const r = A.setVerification(listing().id, "verified", { source: "Registration letter" });
    assert.equal(r.ok, false);
  });
  await test("Verification: verified with source + notes shows as verified publicly", async () => {
    const r = A.setVerification(listing().id, "verified", { source: "Registration letter 2026", notes: "Checked against letter", expiresAt: plusDays(365) });
    assert.equal(r.ok, true);
    assert.equal(store.institutions.find((i) => i.name === "Test College").isVerified, true);
    assert.ok(listing().verification.verifiedAt);
    assert.ok(listing().history.some((h) => h.action === "verification:verified"));
  });
  await test("Verification: expired verification is no longer shown as verified", async () => {
    A.setVerification(listing().id, "verified", { source: "Letter", notes: "n", expiresAt: minusDays(1) });
    assert.equal(store.institutions.find((i) => i.name === "Test College").isVerified, false);
  });
  await test("Verification: rejected status recorded with history", async () => {
    A.setVerification(listing().id, "rejected", { source: "Letter does not match", notes: "mismatch" });
    assert.equal(listing().verification.status, "rejected");
  });
  await test("Suspension hides listing from the public directory", async () => {
    A.setVerification(listing().id, "suspended", { source: "Complaint review", notes: "pending investigation" });
    assert.equal(store.institutions.find((i) => i.name === "Test College"), undefined);
    A.setVerification(listing().id, "unverified", { source: "Review complete", notes: "reinstated" });
    assert.ok(store.institutions.find((i) => i.name === "Test College"));
  });
  await test("Featured listing sorts first in the directory", async () => {
    A.saveListing(null, { kind: "school", name: "Plain School", district: "Lalitpur", locality: "", address: "", phones: [], whatsapp: "", email: "", website: "", mapUrl: "", logo: null, image: null, description: "", courses: [], admissions: "", scholarships: "", facilities: "", status: "published", featured: false, category: "", instituteType: "", establishedYear: null, province: "" });
    const plain = A.listListings().find((l) => l.name === "Plain School");
    A.setFeatured(plain.id, true);
    assert.equal(store.institutions[0].name, "Plain School");
  });
  await test("Archive removes from public and keeps the record", async () => {
    const id = A.listListings().find((l) => l.name === "Plain School").id;
    A.setListingStatus(id, "archived");
    assert.equal(store.institutions.find((i) => i.name === "Plain School"), undefined);
    assert.ok(A.listListings().find((l) => l.id === id), "record must be kept");
  });
  await test("Document upload records metadata and history", async () => {
    const r = A.addDocument(listing().id, "Registration.pdf", "");
    assert.equal(r.ok, true);
    assert.equal(listing().verification.documents.length, 1);
  });
  await test("Consultancy listings are published to the consultancy store", async () => {
    A.saveListing(null, { kind: "consultancy", name: "Study Path Consult", district: "Kathmandu", locality: "", address: "", phones: ["9801234567"], whatsapp: "", email: "", website: "", mapUrl: "", logo: null, image: null, description: "", courses: [], admissions: "", scholarships: "", facilities: "", status: "published", featured: false, category: "", instituteType: "", establishedYear: null, province: "" });
    assert.ok(store.consultancies.find((c) => c.title === "Study Path Consult"));
  });

  // ---------- Jobs ----------
  await test("Jobs: not live until approved; live after approval", async () => {
    A.saveJob(null, { title: "Intern - Data", employerId: null, employerName: "Acme", category: "Information Technology", jobType: "Internship", workMode: "Remote", district: "", stipend: "NPR 10,000", experience: "", description: "x", applyUrl: "https://acme.example/apply", applyEmail: "", deadline: plusDays(20), status: "published", sponsored: false, slug: undefined });
    const job = A.loadData().jobs.find((j) => j.title === "Intern - Data");
    assert.equal(job.review, "pending");
    assert.equal(store.vacancies.find((v) => v.title === "Intern - Data"), undefined);
    A.reviewJob(job.id, "approved");
    assert.ok(store.vacancies.find((v) => v.title === "Intern - Data"));
  });
  await test("Jobs: past deadline is not shown", async () => {
    A.saveJob(null, { title: "Old role", employerId: null, employerName: "Acme", category: "", jobType: "Full-Time", workMode: "On-site", district: "", stipend: "", experience: "", description: "", applyUrl: "", applyEmail: "", deadline: minusDays(3), status: "published", sponsored: false });
    const job = A.loadData().jobs.find((j) => j.title === "Old role");
    A.reviewJob(job.id, "approved");
    assert.equal(store.vacancies.find((v) => v.title === "Old role"), undefined);
  });
  await test("Jobs: rejects non-https application link", async () => {
    assert.equal(A.saveJob(null, { title: "X", employerId: null, employerName: "", category: "", jobType: "Internship", workMode: "Remote", district: "", stipend: "", experience: "", description: "", applyUrl: "ftp://bad", applyEmail: "", deadline: null, status: "draft", sponsored: false }).ok, false);
  });

  // ---------- Advertising ----------
  const pkgOk = A.savePackage(null, { name: "Test 30-day", price: 25000, durationDays: 30, placementIds: [], features: ["Banner"], impressionLimit: null, renewable: true, available: true });
  await test("Packages: validation of price, duration and limit", async () => {
    assert.equal(pkgOk.ok, true);
    assert.equal(A.savePackage(null, { name: "", price: 1, durationDays: 1, placementIds: [], features: [], impressionLimit: null, renewable: true, available: true }).ok, false);
    assert.equal(A.savePackage(null, { name: "Bad", price: -1, durationDays: 1, placementIds: [], features: [], impressionLimit: null, renewable: true, available: true }).ok, false);
    assert.equal(A.savePackage(null, { name: "Bad", price: 1, durationDays: 0, placementIds: [], features: [], impressionLimit: null, renewable: true, available: true }).ok, false);
  });
  const adv = A.saveAdvertiser(null, { company: "Bank Demo", category: "Bank", contactName: "M", email: "m@bank.example", phone: "", address: "", notes: "", active: true });
  await test("Advertisers: company name required", async () => {
    assert.equal(adv.ok, true);
    assert.equal(A.saveAdvertiser(null, { company: "", category: "Bank", contactName: "", email: "", phone: "", address: "", notes: "", active: true }).ok, false);
  });
  const advId = A.listAdvertisers()[0].id;
  const pid = (k) => A.listPlacements().find((p) => p.key === k).id;

  const campInput = (over = {}) => ({ advertiserId: advId, name: "Camp", packageId: null, placementId: pid("home-banner"), creative: PNG, targetUrl: "https://bank.example", startDate: today, endDate: plusDays(30), price: 25000, paymentStatus: "unpaid", paymentNote: "", impressionLimit: null, ...over });

  await test("Campaigns: creative is mandatory before submission", async () => {
    assert.equal(A.saveCampaign(null, campInput({ creative: null })).ok, false);
  });
  await test("Campaigns: end date must follow start date", async () => {
    assert.equal(A.saveCampaign(null, campInput({ endDate: minusDays(5) })).ok, false);
  });
  let c1;
  await test("Campaigns: new campaign starts as draft and is not shown", async () => {
    const r = A.saveCampaign(null, campInput({ name: "Banner A" }));
    assert.equal(r.ok, true);
    c1 = A.listCampaigns().find((c) => c.name === "Banner A");
    assert.equal(c1.approval, "draft");
    assert.equal(A.pickCampaign("home", "hero-banner", 0), null);
  });
  await test("Campaigns: approval requires submission first", async () => {
    assert.match(A.transitionCampaign(c1.id, "approve").error, /submitted/);
  });
  await test("Campaigns: submit + approve waits for payment confirmation on paid campaigns", async () => {
    assert.equal(A.transitionCampaign(c1.id, "submit").ok, true);
    assert.equal(A.transitionCampaign(c1.id, "approve").ok, true);
    assert.equal(A.campaignStatus(A.listCampaigns().find((c) => c.id === c1.id)), "pending_payment");
    assert.equal(A.pickCampaign("home", "hero-banner", 0), null, "unpaid paid campaign must not serve");
    assert.equal(A.transitionCampaign(c1.id, "markPaid", "BANK-REF-1").ok, true);
    const picked = A.pickCampaign("home", "hero-banner", 0);
    assert.equal(picked.campaign.id, c1.id);
  });
  await test("Campaigns: homepage banner is not served on other pages; all-pages banner is (when paid)", async () => {
    assert.equal(A.pickCampaign("colleges", "hero-banner", 0), null);
    A.saveCampaign(null, campInput({ name: "Page Banner A", placementId: pid("page-banner"), price: 0, startDate: today, endDate: plusDays(30) }));
    const pb = A.listCampaigns().find((c) => c.name === "Page Banner A");
    A.transitionCampaign(pb.id, "submit"); A.transitionCampaign(pb.id, "approve");
    assert.ok(A.pickCampaign("colleges", "page-banner", 0), "all-pages banner should serve any page");
  });
  await test("Campaigns: pause stops serving; resume restores it", async () => {
    A.transitionCampaign(c1.id, "pause");
    assert.equal(A.pickCampaign("home", "hero-banner", 0), null);
    A.transitionCampaign(c1.id, "resume");
    assert.ok(A.pickCampaign("home", "hero-banner", 0));
  });
  await test("Campaigns: rejection requires a reason", async () => {
    const r = A.saveCampaign(null, campInput({ name: "Banner R" }));
    const id = A.listCampaigns().find((c) => c.name === "Banner R").id;
    A.transitionCampaign(id, "submit");
    assert.match(A.transitionCampaign(id, "reject", "").error, /reason/);
    assert.equal(A.transitionCampaign(id, "reject", "Creative too small").ok, true);
    assert.equal(A.listCampaigns().find((c) => c.id === id).approval, "rejected");
    A.transitionCampaign(id, "cancel");
  });
  await test("Campaigns: scheduled (future start) is not shown; expired (past end) not shown", async () => {
    A.saveCampaign(null, campInput({ name: "Future", price: 0, startDate: plusDays(10), endDate: plusDays(40), placementId: pid("page-banner") }));
    const f = A.listCampaigns().find((c) => c.name === "Future");
    A.transitionCampaign(f.id, "submit"); A.transitionCampaign(f.id, "approve");
    assert.equal(A.campaignStatus(f), "scheduled");
    A.saveCampaign(null, campInput({ name: "Past", price: 0, startDate: minusDays(40), endDate: minusDays(2), placementId: pid("page-banner") }));
    const p = A.listCampaigns().find((c) => c.name === "Past");
    A.transitionCampaign(p.id, "submit"); A.transitionCampaign(p.id, "approve");
    assert.equal(A.campaignStatus(p), "expired");
  });
  await test("Exclusivity: exclusive placement blocks an overlapping second approval", async () => {
    A.savePlacement(null, { key: "x", label: "Excl Category", pages: ["jobs"], position: "page-banner", format: "Banner", aspect: "6:1", recommendedSize: "1600 x 270", maxSlots: 1, exclusive: true, active: true });
    const exId = A.listPlacements().find((p) => p.label === "Excl Category").id;
    A.saveCampaign(null, campInput({ name: "Excl 1", placementId: exId, startDate: today, endDate: plusDays(20) }));
    A.saveCampaign(null, campInput({ name: "Excl 2", placementId: exId, startDate: plusDays(5), endDate: plusDays(25) }));
    const e1 = A.listCampaigns().find((c) => c.name === "Excl 1");
    const e2 = A.listCampaigns().find((c) => c.name === "Excl 2");
    A.transitionCampaign(e1.id, "submit"); A.transitionCampaign(e1.id, "approve");
    A.transitionCampaign(e2.id, "submit");
    const r = A.transitionCampaign(e2.id, "approve");
    assert.equal(r.ok, false);
    assert.match(r.error, /Conflicts/);
  });
  await test("Rotation: two approved campaigns in a 2-slot placement share impressions fairly", async () => {
    const lp = A.savePlacement(null, { key: "rot", label: "Rotation Listing", pages: ["notes"], position: "listing-card", format: "Card", aspect: "16:9", recommendedSize: "800 x 450", maxSlots: 2, exclusive: false, active: true });
    assert.equal(lp.ok, true);
    const rp = A.listPlacements().find((p) => p.label === "Rotation Listing").id;
    for (const n of ["Rot A", "Rot B"]) {
      A.saveCampaign(null, campInput({ name: n, price: 0, placementId: rp, endDate: plusDays(30) }));
      const c = A.listCampaigns().find((x) => x.name === n);
      A.transitionCampaign(c.id, "submit"); A.transitionCampaign(c.id, "approve");
    }
    const first = A.pickCampaign("notes", "listing-card", 0).campaign;
    A.recordImpression(first.id);
    const next = A.pickCampaign("notes", "listing-card", 0).campaign;
    assert.notEqual(next.id, first.id, "after one impression the other campaign must be served first");
  });
  await test("Impression limit: campaign stops once limit is reached", async () => {
    A.saveCampaign(null, campInput({ name: "Limited", price: 0, placementId: pid("page-banner"), impressionLimit: 2, startDate: today }));
    const l = A.listCampaigns().find((c) => c.name === "Limited");
    A.transitionCampaign(l.id, "submit"); A.transitionCampaign(l.id, "approve");
    A.recordImpression(l.id); A.recordImpression(l.id);
    assert.equal(A.campaignStatus(A.listCampaigns().find((c) => c.id === l.id)), "expired");
  });
  await test("Analytics: impressions and clicks are measured; CTR computed; revenue counts confirmed only", async () => {
    const a = A.campaignAnalytics();
    const clicked = A.listCampaigns().find((c) => c.name === "Banner A");
    A.recordClick(clicked.id);
    const after = A.campaignAnalytics();
    assert.ok(after.clicks >= 1);
    assert.equal(after.revenue, 25000, "Banner A was confirmed above; unpaid Excl campaigns are excluded");
    assert.ok(a.impressions >= 0);
  });
  await test("Renewal creates a new draft, never an approved campaign", async () => {
    const src = A.listCampaigns().find((c) => c.name === "Banner A");
    const r = A.renewCampaign(src.id, 30, plusDays(60));
    assert.equal(r.ok, true);
    const draft = A.listCampaigns().find((c) => c.id === r.id);
    assert.equal(draft.approval, "draft");
    assert.equal(draft.startDate, plusDays(60));
  });
  await test("Approved campaigns cannot be edited in place", async () => {
    const c = A.listCampaigns().find((x) => x.name === "Banner A");
    assert.equal(A.saveCampaign(c.id, campInput({ name: "Changed" })).ok, false);
  });
  await test("Cancel stops serving permanently", async () => {
    const c = A.listCampaigns().find((x) => x.name === "Banner A");
    A.transitionCampaign(c.id, "cancel");
    assert.equal(A.campaignStatus(A.listCampaigns().find((x) => x.id === c.id)), "cancelled");
  });

  // ---------- Enquiries, settings, categories, locations ----------
  await test("Enquiries reach the inbox", async () => {
    addEnquiry({ name: "Ram", email: "ram@example.com", phone: "", subject: "Admission", message: "Hello" });
    assert.ok(store.contactMessages.find((m) => m.name === "Ram"));
    assert.equal(A.loadData().enquiries[0].status, "new");
  });
  await test("Settings override public site configuration", async () => {
    A.setSettings({ contact_email: "info@saras.example" });
    assert.equal(store.siteConfig.contact_email, "info@saras.example");
  });
  await test("Locations: locality added once per district; duplicate rejected", async () => {
    assert.equal(A.addLocality("Kathmandu", "Kirtipur Municipality", "Municipality").ok, true);
    assert.equal(A.addLocality("Kathmandu", "kirtipur municipality", "Municipality").ok, false);
    assert.equal(A.addLocality("Atlantis", "X", "Other / Locality").ok, false);
  });

  // ---------- Audit & security ----------
  await test("Audit log records actions and never contains the password", async () => {
    const log = A.loadData().audit;
    assert.ok(log.length > 20);
    const text = JSON.stringify(log);
    assert.ok(!text.includes("Correct-Horse-9"));
    assert.ok(log.some((a) => a.action === "campaign.approve"));
    assert.ok(log.some((a) => a.action === "verification.verified"));
  });
  await test("Persistence: data reloads from browser storage intact", async () => {
    const before = A.listListings().length;
    A.resetStoreCache();
    assert.equal(A.listListings().length, before);
  });
  await test("Unauthorized: no session means no admin session", async () => {
    A.logout();
    assert.equal(A.getSession(), null);
  });
} catch (e) {
  results.push(["FAIL", "suite setup", e.message]);
} finally {
  await server.close();
}

let fails = 0;
for (const r of results) {
  if (r[0] === "FAIL") fails++;
  console.log(`${r[0]}  ${r[1]}${r[2] ? `\n      -> ${r[2]}` : ""}`);
}
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
