import assert from "node:assert/strict";
import { createServer } from "vite";

const memory = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
};
globalThis.localStorage = memory();
globalThis.sessionStorage = memory();
globalThis.window = {
  location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" },
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  fetch: async () => new Response("{}", { status: 599 }),
};
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const college = A.loadData().listings.find((item) => item.kind === "college");
  const school = A.loadData().listings.find((item) => item.kind === "school");
  assert.ok(college && school);
  assert.equal((await A.inviteInstitutionAccount({ institutionId: college.id, email: "a@example.org", role: "owner" })).ok, false, "inviting without admin access fails");
  assert.equal((await A.createSuperAdmin("admin@saras.test", "PreviewPass123!")).ok, true);

  const invite = await A.inviteInstitutionAccount({ institutionId: college.id, email: "a@example.org", role: "owner" });
  assert.equal(invite.ok, true);
  assert.ok(invite.token.length >= 40, "invitation uses a long random token");
  const account = A.listInstitutionAccounts().find((item) => item.email === "a@example.org");
  assert.ok(account?.inviteExpiresAt);
  const expiresAt = account.inviteExpiresAt;
  account.inviteExpiresAt = "2020-01-01T00:00:00Z";
  assert.match((await A.activateInstitutionAccount(invite.token, "InstitutionPass123!")).error, /expired/i);
  const resent = await A.inviteInstitutionAccount({ institutionId: college.id, email: "a@example.org", role: "owner" });
  assert.equal(resent.ok, true, "an expired invitation can be reissued");
  assert.notEqual(resent.token, invite.token);
  assert.equal((await A.activateInstitutionAccount(invite.token, "InstitutionPass123!")).ok, false, "the old invitation is invalidated");
  assert.equal((await A.activateInstitutionAccount(resent.token, "InstitutionPass123!")).ok, true);
  assert.equal((await A.activateInstitutionAccount(invite.token, "InstitutionPass123!")).ok, false, "activation code is single use");

  const own = A.getInstitutionSession();
  assert.equal(own.institutionId, college.id);
  sessionStorage.setItem("saras:institution:session:v1", JSON.stringify({ ...own, institutionId: school.id }));
  assert.equal(A.getInstitutionSession(), null, "a mismatched account/institution session is rejected");
  assert.equal((await A.institutionLogin("a@example.org", "InstitutionPass123!")).ok, true);

  const before = A.loadData().listings.find((item) => item.id === college.id);
  for (const changes of [
    { status: "published" }, { verification: { status: "verified" } }, { featured: true },
    { institutionId: school.id }, { slug: "other" }, { logo: "https://remote.example/logo.svg" },
  ]) {
    assert.equal(A.submitInstitutionProfileChanges(college.id, changes, "forged@example.org").ok, false, "forbidden profile change rejected");
  }
  const submission = A.submitInstitutionProfileChanges(college.id, { description: "A reviewed description" }, "forged@example.org");
  assert.equal(submission.ok, true);
  const pending = A.listProfileSubmissions("pending")[0];
  assert.equal(pending.submittedBy, "a@example.org", "submitter comes from the account session, not the caller");
  assert.equal(A.loadData().listings.find((item) => item.id === college.id).description, before.description, "submission stays private");
  assert.equal(A.reviewInstitutionSubmission(pending.id, "approved", "Checked").ok, true);
  assert.equal(A.reviewInstitutionSubmission(pending.id, "approved", "Again").ok, false, "review cannot be repeated");
  assert.equal(A.loadData().listings.find((item) => item.id === college.id).description, "A reviewed description");

  const first = A.activateSubscription({ institutionId: college.id, planId: "standard", days: 20 });
  assert.equal(first.ok, true);
  const expiring = A.subscriptionFor(college.id).expiryDate;
  assert.equal(A.computeSubscriptionStatus(A.subscriptionFor(college.id)), "expiring_soon");
  assert.equal(A.renewSubscription({ institutionId: college.id, planId: "medium", days: 365 }).ok, true);
  const expected = new Date(`${expiring}T00:00:00Z`);
  expected.setUTCDate(expected.getUTCDate() + 365);
  assert.equal(A.subscriptionFor(college.id).expiryDate, expected.toISOString().slice(0, 10), "early renewal preserves all 20 remaining days");
  assert.equal(A.subscriptionHistoryFor(college.id)[0].fromPlanId, "standard", "history records the previous plan");
  assert.equal(A.subscriptionHistoryFor(college.id)[0].toPlanId, "medium");
  assert.equal(A.activateSubscription({ institutionId: college.id, planId: "medium", days: Number.NaN }).ok, false, "invalid duration rejected");
  assert.equal(A.activateSubscription({ institutionId: "missing", planId: "medium", days: 30 }).ok, false, "unknown institution rejected");

  A.setInstitutionAccountStatus(account.id, "suspended");
  assert.equal(A.getInstitutionSession(), null, "suspension invalidates an existing session");
  assert.equal(A.saveInstitutionProfileChanges(college.id, { description: "Unauthorized" }).ok, false);
  assert.equal(A.setInstitutionAccountStatus(account.id, "revoked").ok, true);
  const reinvite = await A.inviteInstitutionAccount({ institutionId: college.id, email: "a@example.org", role: "manager" });
  assert.equal(reinvite.ok, true, "a revoked account can be re-invited without duplicate records");
  assert.equal(A.listInstitutionAccounts().filter((item) => item.email === "a@example.org").length, 1);
  assert.equal((await A.activateInstitutionAccount(reinvite.token, "InstitutionPass123!")).ok, true);

  const initialCount = A.loadData().enquiries.length;
  const originalSetItem = localStorage.setItem;
  localStorage.setItem = () => { throw new Error("Storage full"); };
  const failed = A.addEnquiry({ name: "A", email: "a@example.org", phone: "", subject: "Hello", message: "Test", kind: "general" });
  localStorage.setItem = originalSetItem;
  assert.equal(failed.ok, false, "an enquiry is not acknowledged when storage fails");
  assert.equal(A.loadData().enquiries.length, initialCount, "failed enquiry is rolled back");

  console.log("PASS: invitation guards, single use/expiry, session invalidation, submission isolation, early renewal and enquiry failures.");
} finally {
  await server.close();
}