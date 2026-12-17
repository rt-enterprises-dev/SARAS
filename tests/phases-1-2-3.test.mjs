// Verification suite for SARAS Next Development Milestone (Phases 1, 2 & 3).
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
import assert from "node:assert/strict";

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
    fetch: async () => new Response("{}", { status: 599, headers: { "Content-Type": "application/json" } }),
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
const results = [];
const test = async (name, fn) => {
  try {
    await fn();
    results.push(["PASS", name]);
  } catch (e) {
    fails++;
    results.push(["FAIL", name, e.message.split("\n")[0]]);
  }
};

try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const Q = await server.ssrLoadModule("/src/lib/queries.ts");
  const CMS = await server.ssrLoadModule("/src/lib/landing-cms.ts");
  const { installRuntimeShims } = await server.ssrLoadModule("/src/shims/api.ts");
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const { default: App } = await server.ssrLoadModule("/src/App.tsx");

  A.syncPublicStore();
  installRuntimeShims();
  const firstWindowFetch = globalThis.window.fetch;
  const render = (hash) => { setLoc(hash); return renderToString(React.createElement(App)); };
  const today = A.todayStr();
  const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const PNG = "data:image/png;base64,iVBORw0KGgo=";

  // 1. Starter record preservation & bug fixes
  await test("Phase 2.1: all 91 starter records preserved and default to unverified", async () => {
    assert.equal(A.listListings().length, 91);
    assert.ok(A.listListings().every((l) => l.verification.status === "unverified"));
  });
  await test("Phase 2.1: St. Xavier's preserves dual College + School levels after sync", async () => {
    const sxc = store.institutions.find((i) => i.slug === "st-xavier-s-college");
    assert.ok(sxc);
    assert.deepEqual(sxc.levels.sort(), ["College", "School"]);
  });
  await test("Phase 2.1: Consultancy destination is preserved after sync", async () => {
    const idp = store.consultancies.find((c) => c.slug === "idp-education-nepal");
    assert.ok(idp?.destination?.includes("Australia"));
  });

  // 2. Unauthorized access across new admin routes
  await A.createSuperAdmin("owner@saras.edu.np", "Strong-Pass-2026");
  A.logout();
  for (const r of [
    "#/admin/catalogue",
    "#/admin/resources",
    "#/admin/content",
    "#/admin/advertising/calendar",
    "#/admin/advertising/payments",
    "#/admin/advertising/report",
  ]) {
    await test(`Security: unauthenticated ${r} redirects/renders sign-in only`, async () => {
      const html = render(r);
      assert.ok(html.includes("Super Admin sign in"));
      assert.ok(!html.includes("Tribhuvan University"));
    });
  }
  await A.login("owner@saras.edu.np", "Strong-Pass-2026");

  // 3. All 11 exact admin navigation sections render
  await test("Phase 1.5: admin console displays exact 11 requested sections", async () => {
    const html = render("#/admin");
    for (const label of [
      "Dashboard",
      "Organizations",
      "Academic catalogue",
      "Resources",
      "Jobs",
      "Advertising",
      "Enquiries",
      "Website content",
      "Locations",
      "Settings",
      "Audit log",
    ]) {
      assert.ok(html.includes(`<span>${label}</span>`), `missing nav item ${label}`);
    }
    assert.ok(!html.includes("<span>Categories</span>"), "Categories moved into Website content");
  });

  for (const r of [
    ["#/admin/catalogue", "Academic catalogue"],
    ["#/admin/resources", "Resources"],
    ["#/admin/content", "Website content"],
    ["#/admin/advertising/calendar", "Advertising calendar"],
    ["#/admin/advertising/payments", "Manual payments"],
    ["#/admin/advertising/report", "Business report"],
  ]) {
    await test(`Admin ${r[0]} renders "${r[1]}"`, async () => {
      const html = render(r[0]);
      assert.ok(html.includes(r[1]));
      assert.ok(!/\[object Object\]/.test(html));
    });
  }

  // 4. Phase 1.2: Academic catalogue CRUD & structured relationships
  await test("Phase 1.2: create discipline, degree, programme and link a brand-new college", async () => {
    const disc = A.saveDiscipline(null, { title: "Climate & Earth Studies", description: "Earth systems.", content: "<p>Earth.</p>", orderNo: 99 });
    assert.equal(disc.ok, true);
    const deg = A.saveDegree(null, { title: "Bachelor of Climate Science", shortName: "BCS", description: "Climate.", content: "", orderNo: 99, disciplineIds: [disc.id] });
    assert.equal(deg.ok, true);
    assert.equal(A.deleteDiscipline(disc.id).ok, false, "cannot delete discipline while degree is linked");

    const tu = store.universities.find((u) => u.slug === "tribhuvan-university");
    assert.ok(tu);
    const prog = A.saveProgram(null, {
      title: "BSc Climate Science Programme",
      code: "BCS",
      duration: "4 years",
      credits: "120",
      language: "English",
      eligibilityCriteria: "Confirm notice",
      fee: "Confirm",
      curriculum: "",
      learningOutcomes: "",
      deliveryType: "Semester",
      deliveryMode: "On campus",
      careers: "Research",
      levelName: "Bachelor's",
      degreeIds: [deg.id],
      universityIds: [tu.id],
    });
    assert.equal(prog.ok, true);

    const col = A.saveListing(null, {
      kind: "college",
      name: "Himalaya Climate College",
      category: "Science",
      instituteType: "Public",
      establishedYear: 2020,
      province: "Gandaki Province",
      district: "Kaski",
      locality: "Pokhara",
      address: "Lakeside",
      phones: ["061-500000"],
      whatsapp: "9800000000",
      email: "info@hcc.example",
      website: "https://hcc.example",
      mapUrl: "",
      logo: null,
      image: null,
      description: "Test structured relationship college.",
      courses: [],
      admissions: "",
      scholarships: "",
      facilities: "Lab\nLibrary",
      status: "published",
      featured: false,
      universityIds: [tu.id],
      degreeIds: [deg.id],
      programIds: [prog.id],
    });
    assert.equal(col.ok, true);

    assert.equal(A.deleteDegree(deg.id).ok, false, "cannot delete degree while college is linked");
    assert.ok(Q.getUniversity("tribhuvan-university").colleges.some((c) => c.name === "Himalaya Climate College"));
    assert.ok(Q.getDegree("bachelor-of-climate-science").colleges.some((c) => c.name === "Himalaya Climate College"));
    const groups = Q.topCollegesByCourse({ courses: ["Bachelor of Climate Science"], maxCourses: 1 });
    assert.equal(groups[0].colleges[0].name, "Himalaya Climate College");
  });

  // 5. Phase 1.3: Resource publication gates
  await test("Phase 1.3: study note requires source and non-draft review status to publish", async () => {
    assert.equal(
      A.saveStudyNote(null, {
        title: "Unsourced Note",
        educationLevel: "Secondary",
        academicYear: "Class 10",
        subject: "Physics",
        chapterNumber: 1,
        chapterTitle: "Ch 1",
        noteType: "chapter_note",
        summary: "x",
        content: "<p>x</p>",
        keyConcepts: [],
        formulas: [],
        questions: [],
        sourceReference: "",
        sourceUrl: "",
        reviewStatus: "pending_review",
        reviewerName: "",
        status: "published",
      }).ok,
      false,
    );
    assert.equal(
      A.saveStudyNote(null, {
        title: "Class 12 CS Syllabus",
        educationLevel: "Higher Secondary (+2)",
        academicYear: "Class 12",
        subject: "Computer Science",
        chapterNumber: null,
        chapterTitle: "Full Syllabus",
        noteType: "syllabus",
        summary: "NEB syllabus",
        content: "<p>Topics</p>",
        keyConcepts: [],
        formulas: [],
        questions: [],
        sourceReference: "NEB Curriculum 2082",
        sourceUrl: "",
        reviewStatus: "pending_review",
        reviewerName: "",
        status: "published",
      }).ok,
      true,
    );
    assert.ok(Q.getStudyNote("class-12-cs-syllabus"));
  });

  await test("Phase 1.3: past_paper blocked without authenticityVerified & verificationNote", async () => {
    const blocked = A.saveExamPaper(null, {
      title: "NEB Physics 2081",
      paperKind: "past_paper",
      educationLevel: "Higher Secondary (+2)",
      boardOrBody: "NEB",
      subject: "Physics",
      examYear: 2024,
      examYearBs: "2081 BS",
      examCycle: "Annual",
      fullMarks: 75,
      passMarks: 27,
      durationMinutes: 180,
      questionsContent: "<p>Q1</p>",
      hasSolution: false,
      solutionContent: "",
      solutionVerified: false,
      sourceName: "NEB booklet",
      sourceUrl: "",
      authenticityVerified: false,
      verificationNote: "",
      status: "published",
    });
    assert.equal(blocked.ok, false);

    const model = A.saveExamPaper(null, {
      title: "NEB Physics Model 2083",
      paperKind: "model_paper",
      educationLevel: "Higher Secondary (+2)",
      boardOrBody: "NEB",
      subject: "Physics",
      examYear: 2026,
      examYearBs: "2083 BS",
      examCycle: "Practice",
      fullMarks: 75,
      passMarks: 27,
      durationMinutes: 180,
      questionsContent: "<p>Q1</p>",
      hasSolution: true,
      solutionContent: "<p>A1</p>",
      solutionVerified: false,
      sourceName: "SARAS Editorial",
      sourceUrl: "",
      authenticityVerified: true, // must be forced false for model_paper
      verificationNote: "Original practice set",
      status: "published",
    });
    assert.equal(model.ok, true);
    assert.equal(Q.getExamPaper("neb-physics-model-2083").authenticityVerified, false);
  });

  // 6. Phase 1.4: Homepage & CMS management
  await test("Phase 1.4: toggle featured_universities and update FAQs", async () => {
    const def = CMS.DEFAULT_LANDING_SECTIONS.find((s) => s.key === "featured_universities");
    assert.equal(def.isVisible, false, "hidden by default to preserve homepage layout");
    A.saveLandingSection({ ...def, isVisible: true, sortOrder: 55, config: { limit: 3 } });
    assert.ok(CMS.getLandingSections(false).some((s) => s.key === "featured_universities"));
    A.saveFaqs([{ question: "Is SARAS free?", answer: "<p>Yes.</p>" }]);
    assert.ok(Q.getSiteConfig().site_faq.includes("Is SARAS free?"));
  });

  // 7. Phase 2.2 & 2.3: Sample status, consultancy licence gate, objective score & ranking protection
  await test("Phase 2.1/2.3: sample status excludes college from Suggested Colleges by Course", async () => {
    const hcc = A.listListings().find((l) => l.name === "Himalaya Climate College");
    assert.equal(A.setVerification(hcc.id, "sample", { source: "Demo" }).ok, true);
    assert.equal(Q.topCollegesByCourse({ courses: ["Bachelor of Climate Science"] }).length, 0);
  });

  await test("Phase 2.2: consultancy licence cannot be verified without number, authority & evidence", async () => {
    const idp = A.listListings().find((l) => l.slug === "idp-education-nepal");
    assert.equal(A.saveConsultancyEvidence(idp.id, { licenceVerified: true, licenceNumber: "", licenceAuthority: "" }).ok, false);
    assert.equal(A.saveConsultancyEvidence(idp.id, { licenceVerified: true, licenceNumber: "LIC-1", licenceAuthority: "MOEST", licenceNote: "" }).ok, false);
    assert.equal(A.saveConsultancyEvidence(idp.id, { licenceVerified: true, licenceNumber: "LIC-1", licenceAuthority: "MOEST", licenceNote: "Checked on portal" }).ok, true);
    const rep = A.addConsultancyRepresentation(idp.id, { universityName: "Example Uni", country: "Australia", claimSource: "Consultancy email", evidenceNote: "" });
    assert.equal(rep.ok, true);
    const html = render("#/consultancy/idp-education-nepal");
    assert.ok(html.includes("Licence verified"));
    assert.ok(html.includes("Consultancy claim — unverified"));
    assert.ok(html.includes("does not provide counselling"));
  });

  await test("Phase 2.3: objective score computes weighted average of verified criteria only", async () => {
    const pulchowk = A.listListings().find((l) => l.slug === "institute-of-engineering-pulchowk-campus");
    const pid = A.publicIdForListing(pulchowk);
    assert.equal(A.saveObjectiveScore("institution", pid, { academicPerformance: { score: 80, verified: true, note: "", source: "" } }).ok, false);
    assert.equal(A.saveObjectiveScore("institution", pid, { academicPerformance: { score: 80, verified: true, note: "Verified", source: "IOE report" } }).ok, true);
    const row = Q.getScoreRow(pid, "institution");
    assert.equal(row.overallScore, 80);
    assert.equal(row.verifiedCriteriaCount, 1);
  });

  await test("Phase 2.3: public pages remove unsupported Top 10 / Top pick / SARAS score labels", async () => {
    const home = render("#/");
    assert.ok(home.includes("Suggested Colleges by Course"));
    assert.ok(!home.includes("Top Colleges by Course"));
    assert.ok(home.includes("Profile score"));
    const cols = render("#/colleges");
    assert.ok(!cols.includes("Top pick"));
    const sug = render("#/suggested-colleges");
    assert.ok(sug.includes("Suggested colleges by course"));
    assert.ok(sug.includes("not a ranking"));
  });

  // 8. Phase 2.4: All 8 legal & trust pages render
  const legalSlugs = [
    ["#/terms-and-conditions", "Terms and Conditions"],
    ["#/privacy-policy", "Privacy Policy"],
    ["#/disclaimer", "Disclaimer"],
    ["#/advertising-policy", "Advertising Policy"],
    ["#/sponsored-content-disclosure", "Sponsored Content Disclosure"],
    ["#/listing-and-verification-policy", "Listing and Verification Policy"],
    ["#/content-correction-and-removal-policy", "Content Correction and Removal Policy"],
    ["#/contact-and-complaints-policy", "Contact and Complaints Policy"],
  ];
  for (const [slug, heading] of legalSlugs) {
    await test(`Phase 2.4: ${slug} renders "${heading}" with draft notice`, async () => {
      const html = render(slug);
      assert.ok(html.includes(heading));
      assert.ok(html.includes("Draft policy notice"));
    });
  }

  // 9. Phase 2.5: Enquiry privacy, consent, honeypot, rate limiting
  await test("Phase 2.5: /api/contact enforces consent, drops honeypot, rate limits", async () => {
    sessionStorage.removeItem("saras:contact:rate:v1");
    setLoc("#/");
    installRuntimeShims();
    // Re-run via freshly patched fetch on globalThis.window
    const apiMod = await server.ssrLoadModule("/src/shims/api.ts");
    // Reset installed flag indirectly: fetch was bound to previous window, so call on current via native module or direct check
    void apiMod;
    // Test via initial window saved before setLoc
    const noConsent = await fetchTest({ name: "Sita", email: "sita@example.com", message: "Hi" });
    assert.equal(noConsent.status, 400);
    const before = A.loadData().enquiries.length;
    const spam = await fetchTest({ name: "Bot", email: "bot@example.com", message: "Buy now", consent: true, website_hp: "http://spam" });
    assert.equal(spam.status, 201);
    assert.equal(A.loadData().enquiries.length, before, "honeypot submission must not be stored");
    const ok = await fetchTest({ name: "Sita", email: "sita@example.com", message: "Hello", consent: true, organizationName: "Prime College", kind: "institution" });
    assert.equal(ok.status, 201);
    assert.equal(A.loadData().enquiries[0].organizationName, "Prime College");
    assert.ok(A.loadData().enquiries[0].consentAt);
    const tooFast = await fetchTest({ name: "Sita", email: "sita@example.com", message: "Again", consent: true });
    assert.equal(tooFast.status, 429);
  });

  // 10. Search type filtering & province filter & newest sort
  await test("Phase 3.7: searchWithFacets type chip filters result groups accurately", async () => {
    const notesOnly = Q.searchWithFacets("Physics", { type: "notes" });
    assert.ok(notesOnly.notes.length > 0);
    assert.equal(notesOnly.institutions.length, 0);
    assert.equal(notesOnly.papers.length, 0);
    const instOnly = Q.searchWithFacets("Kathmandu", { type: "institution" });
    assert.ok(instOnly.institutions.length > 0);
    assert.equal(instOnly.notes.length, 0);
  });
  await test("Phase 3.7: province filter returns only colleges in that province", async () => {
    const res = Q.listInstitutions("College", { province: "gandaki" });
    assert.ok(res.items.length > 0);
    assert.ok(res.items.every((i) => ["Kaski", "Nawalpur"].includes(i.district)));
  });

  // 11. Tools degree links no longer 404
  await test("Phase 3.7: all /degree/ links in tools-client.tsx resolve to real degrees", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("src/components/tools-client.tsx", "utf8");
    const matches = [...src.matchAll(/href:\s*"\/degree\/([^"]+)"/g)].map((m) => m[1]);
    assert.ok(matches.length >= 5);
    for (const sl of matches) assert.ok(Q.getDegree(sl), `broken degree link: /degree/${sl}`);
  });

  // 12. Phase 3.3 & 3.4: Advertising calendar, reservations, manual payment verification gate
  await test("Phase 3.3: manual reservation blocks overlapping exclusive booking & shows in calendar", async () => {
    A.saveAdvertiser(null, { company: "Nabil Demo", category: "Bank", contactName: "A", email: "a@nabil.example", phone: "", address: "", notes: "", active: true });
    const adv = A.listAdvertisers()[0];
    const pl = A.listPlacements().find((p) => p.key === "home-banner");
    const r = A.saveReservation(null, { placementId: pl.id, advertiserId: adv.id, advertiserName: adv.company, label: "Exclusive Hold", startDate: today, endDate: plus(10), exclusive: true, notes: "Hold" });
    assert.equal(r.ok, true);
    const clash = A.saveReservation(null, { placementId: pl.id, advertiserId: null, advertiserName: "Other", label: "Overlap", startDate: plus(2), endDate: plus(8), exclusive: true, notes: "" });
    assert.equal(clash.ok, false);
    const cal = A.getAdvertisingCalendar(today, plus(30)).find((x) => x.placement.id === pl.id);
    assert.equal(cal.reservations.length, 1);
    assert.equal(cal.availableSlots, 0);
    assert.equal(A.releaseReservation(r.id).ok, true);
    const calAfter = A.getAdvertisingCalendar(today, plus(30)).find((x) => x.placement.id === pl.id);
    assert.equal(calAfter.availableSlots, 1);
  });

  await test("Phase 3.4 & 3.6: proof screenshot never auto-confirms; payment gate protects paid ad", async () => {
    const adv = A.listAdvertisers()[0];
    const pl = A.listPlacements().find((p) => p.key === "home-banner");
    const cmp = A.saveCampaign(null, {
      advertiserId: adv.id,
      name: "Paid Banner",
      packageId: null,
      placementId: pl.id,
      creative: PNG,
      targetUrl: "https://nabil.example",
      startDate: today,
      endDate: plus(15),
      price: 50000,
      paymentStatus: "confirmed", // must be rejected/downgraded on create
      paymentNote: "",
      impressionLimit: null,
    });
    assert.equal(cmp.ok, true);
    const cObj = A.listCampaigns().find((c) => c.id === cmp.id);
    assert.equal(cObj.paymentStatus, "unpaid", "cannot bypass payment verification on campaign creation");
    A.transitionCampaign(cmp.id, "submit");
    A.transitionCampaign(cmp.id, "approve");
    assert.equal(A.campaignStatus(A.listCampaigns().find((c) => c.id === cmp.id)), "pending_payment");
    assert.equal(A.pickCampaign("home", "hero-banner", 0), null);

    const pay = A.listPayments().find((p) => p.campaignId === cmp.id);
    assert.ok(pay);
    // Upload proof screenshot -> status becomes proof_submitted, NOT confirmed
    assert.equal(
      A.savePaymentRecord(pay.id, {
        campaignId: cmp.id,
        agreedPrice: 50000,
        paymentMethod: "Bank transfer",
        transactionRef: "",
        paymentDate: today,
        paymentProofName: "slip.png",
        paymentProofUrl: PNG,
        adminNotes: "Screenshot received",
        status: "confirmed",
      }).ok,
      true,
    );
    assert.equal(A.listPayments().find((p) => p.id === pay.id).status, "proof_submitted");
    assert.equal(A.pickCampaign("home", "hero-banner", 0), null, "proof screenshot alone must not activate paid ad");

    // Confirm without ref/receipt fails
    assert.equal(A.verifyPayment(pay.id, "confirmed", { transactionRef: "", receiptNumber: "" }).ok, false);
    // Confirm with ref + receipt succeeds and activates campaign
    assert.equal(A.verifyPayment(pay.id, "confirmed", { transactionRef: "TXN-99", receiptNumber: "SARAS-001", paymentDate: today, adminNotes: "Verified in bank statement" }).ok, true);
    assert.equal(A.campaignStatus(A.listCampaigns().find((c) => c.id === cmp.id)), "active");
    assert.ok(A.pickCampaign("home", "hero-banner", 0));

    const rep = A.businessReport();
    assert.equal(rep.basis, "measured");
    assert.equal(rep.confirmedPaymentsTotal, 50000);
    assert.equal(rep.advertisingRevenue, 50000);
  });

  await test("Security: JSON backup export excludes passwords and hashes", async () => {
    const dump = A.exportAdminBackup();
    assert.ok(!dump.includes("Strong-Pass-2026"));
    assert.ok(!dump.includes("saras:admin:auth"));
    assert.ok(!dump.includes("PBKDF2"));
  });

  async function fetchTest(payload) {
    // Call shim's installed fetch by importing it once before setLoc overwrites window.
    const { store: _s } = await server.ssrLoadModule("/src/db/store.ts");
    void _s;
    return firstWindowFetch("/api/contact", { method: "POST", body: JSON.stringify(payload) });
  }
} catch (e) {
  fails++;
  results.push(["FAIL", "suite", e.stack?.split("\n").slice(0, 3).join(" | ") ?? String(e)]);
} finally {
  await server.close();
}

for (const r of results) console.log(`${r[0]}  ${r[1]}${r[2] ? `\n      -> ${r[2]}` : ""}`);
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
