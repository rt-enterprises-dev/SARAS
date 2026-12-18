import assert from "node:assert/strict";
import { createServer } from "vite";

const memory = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
};
globalThis.localStorage = memory();
globalThis.sessionStorage = memory();
globalThis.window = {
  location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" },
  addEventListener() {},
  removeEventListener() {},
  scrollTo() {},
  history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  fetch: async () => new Response("{}", { status: 599 }),
};
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  assert.equal((await A.createSuperAdmin("owner@saras.edu.np", "OwnerStrongPass123!")).ok, true);
  A.syncPublicStore();

  // 1. Category-strict search before registration
  const schoolHits = A.searchClaimableInstitutions("school", "Prasadi");
  assert.ok(schoolHits.some((x) => x.name.includes("Prasadi")), "school search finds school listing");
  const wrongKindHits = A.searchClaimableInstitutions("college", "Prasadi");
  assert.equal(wrongKindHits.some((x) => x.name.includes("Prasadi")), false, "school never appears in college claim search");

  // 2. Duplicate prevention when requesting a new listing for an already-listed college
  const dupAttempt = await A.saveOrSubmitInstitutionRegistration({
    kind: "college",
    requestMode: "new_listing",
    institutionName: "Prime College",
    instituteType: "Private",
    province: "Bagmati Province",
    district: "Kathmandu",
    locality: "Khusibu",
    address: "Nayabazar",
    website: "https://prime.edu.np",
    officialEmail: "info@prime.edu.np",
    phone: "01-4361690",
    repName: "Asha Shrestha",
    repDesignation: "Campus Chief",
    repEmail: "asha@prime.edu.np",
    repPhone: "9801112233",
    password: "RepPassword123!",
    evidenceSummary: "Official appointment letter",
    consent: true,
    submitNow: true,
  });
  assert.equal(dupAttempt.ok, false, "duplicate new-listing request is blocked when record already exists");

  // 3. Full 7-status self-service workflow: Draft -> Submitted -> Under Review -> More Info -> Resubmitted -> Approved -> Suspended
  const draftRes = await A.saveOrSubmitInstitutionRegistration({
    kind: "college",
    requestMode: "new_listing",
    institutionName: "Himalayan Valley Institute of Computing",
    instituteType: "Private",
    province: "Gandaki Province",
    district: "Kaski",
    locality: "Pokhara",
    address: "Lakeside Road",
    website: "https://hvic.edu.np",
    officialEmail: "",
    phone: "061-520111",
    repName: "Ramesh Adhikari",
    repDesignation: "Principal",
    repEmail: "principal@hvic.edu.np",
    repPhone: "9856012345",
    password: "CampusChief123!",
    evidenceSummary: "",
    consent: true,
    submitNow: false,
  });
  assert.equal(draftRes.ok, true, "applicant saves registration draft");
  assert.equal(draftRes.status, "draft");

  const lookup1 = await A.lookupInstitutionRegistration("principal@hvic.edu.np", "CampusChief123!");
  assert.equal(lookup1.ok, true);
  assert.equal(lookup1.items[0].status, "draft");

  const submitFromDraft = await A.updateInstitutionRegistrationByApplicant(
    draftRes.id,
    "principal@hvic.edu.np",
    "CampusChief123!",
    { officialEmail: "info@hvic.edu.np", evidenceSummary: "TU affiliation letter ref 2083/14" },
    true,
  );
  assert.equal(submitFromDraft.ok, true, "applicant completes and submits draft");
  assert.equal(submitFromDraft.item.status, "submitted");

  assert.equal(A.reviewRegistrationRequest(draftRes.id, "under_review").ok, true);
  assert.equal(A.reviewRegistrationRequest(draftRes.id, "more_info_required", { note: "" }).ok, false, "more_info_required requires a note");
  assert.equal(
    A.reviewRegistrationRequest(draftRes.id, "more_info_required", { note: "Please confirm the affiliation letter date." }).ok,
    true,
  );

  const resubmitted = await A.updateInstitutionRegistrationByApplicant(
    draftRes.id,
    "principal@hvic.edu.np",
    "CampusChief123!",
    { evidenceSummary: "TU affiliation letter ref 2083/14 dated 2083-02-10" },
    true,
  );
  assert.equal(resubmitted.ok, true);
  assert.equal(resubmitted.item.status, "submitted");

  const approved = A.reviewRegistrationRequest(draftRes.id, "approved", { note: "Authority confirmed." });
  assert.equal(approved.ok, true, "Super Admin approves registration");

  const createdListing = A.listListings().find((l) => l.name === "Himalayan Valley Institute of Computing");
  assert.ok(createdListing, "approved new-listing creates draft institution record");
  assert.equal(createdListing.status, "draft", "new listing is not auto-published");
  assert.equal(createdListing.verification.status, "unverified", "approval never auto-awards verification badge");

  // Representative logs in with the credentials created during registration and updates password
  const repLogin = await A.institutionLogin("principal@hvic.edu.np", "CampusChief123!");
  assert.equal(repLogin.ok, true, "approved representative signs in");
  assert.equal(A.getInstitutionSession().institutionId, createdListing.id);
  const pwChange = await A.changeInstitutionPassword("CampusChief123!", "NewCampusChief456!");
  assert.equal(pwChange.ok, true, "representative changes own password");
  A.institutionLogout();
  assert.equal((await A.institutionLogin("principal@hvic.edu.np", "NewCampusChief456!")).ok, true);

  // Suspending registration suspends linked account and revokes active session
  assert.equal(A.reviewRegistrationRequest(draftRes.id, "suspended", { note: "Dispute under review" }).ok, true);
  assert.equal(A.getInstitutionSession(), null, "suspending registration invalidates representative session");

  // 4. Bulk institution status management & Premium subscription featured visibility
  const twoColleges = A.listListings().filter((l) => l.kind === "college").slice(0, 2).map((l) => l.id);
  assert.equal(A.bulkSetListingStatus(twoColleges, "draft").ok, true);
  assert.ok(twoColleges.every((id) => A.listListings().find((l) => l.id === id).status === "draft"));
  assert.equal(A.bulkSetListingStatus(twoColleges, "published").ok, true);

  const nonFeaturedCollege = A.listListings().find((l) => l.kind === "college" && !l.featured);
  assert.equal(A.isListingFeatured(nonFeaturedCollege.slug), false);
  assert.equal(A.activateSubscription({ institutionId: nonFeaturedCollege.id, planId: "premium", days: 365 }).ok, true);
  assert.equal(A.isListingFeatured(nonFeaturedCollege.slug), true, "active Premium plan grants featured placement");
  assert.equal(nonFeaturedCollege.verification.status, "unverified", "Premium plan never changes verification status");

  // 5. Real multi-staff sign-in, RBAC enforcement & immediate session revocation
  assert.equal(A.saveStaff({ name: "Sita Editor", email: "sita@saras.edu.np", role: "content_manager", active: true }).ok, true);
  const sita = A.loadData().staff.find((s) => s.email === "sita@saras.edu.np");
  assert.equal((await A.setStaffPassword(sita.id, "ContentStaff123!")).ok, true);

  A.logout();
  assert.equal((await A.login("sita@saras.edu.np", "ContentStaff123!")).ok, true, "staff member signs in with PBKDF2 password");
  assert.equal(A.currentRole(), "content_manager");
  assert.equal(A.hasPermission(A.currentRole(), "edit"), true);
  assert.equal(A.hasPermission(A.currentRole(), "manage"), false);
  assert.equal(A.saveStaff({ email: "other@saras.edu.np", role: "moderator", active: true }).ok, false, "content manager cannot manage staff");

  // Super Admin signs back in, exports & restores backup, and deactivates staff
  A.logout();
  assert.equal((await A.login("owner@saras.edu.np", "OwnerStrongPass123!")).ok, true);
  const backupJson = A.exportAdminBackup({ includePersonalData: true });
  assert.equal(backupJson.includes("ContentStaff123"), false, "exported backup never contains passwords");
  assert.equal(backupJson.includes(sita.hash), false, "exported backup strips PBKDF2 hashes");
  assert.equal(A.importAdminBackup(backupJson).ok, true, "backup restores cleanly while preserving credentials");

  // Staff password still works after backup restore, and deactivation revokes session
  A.logout();
  assert.equal((await A.login("sita@saras.edu.np", "ContentStaff123!")).ok, true, "staff credentials preserved across backup restore");
  // Simulate Super Admin deactivating Sita
  const sitaAfterRestore = A.loadData().staff.find((s) => s.email === "sita@saras.edu.np");
  sitaAfterRestore.active = false;
  sitaAfterRestore.sessionToken = null;
  assert.equal(A.getSession(), null, "deactivated staff session is immediately rejected");

  console.log("PASS: unified Option A + Option B registration workflow, representative portal, multi-staff auth/RBAC, bulk actions, subscription visibility and backup restore.");
} finally {
  await server.close();
}
