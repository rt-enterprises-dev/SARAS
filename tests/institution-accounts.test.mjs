import assert from "node:assert/strict";
import { createServer } from "vite";

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k,v) => m.set(k,String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
globalThis.window = { location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), scrollTo() {}, history: { pushState() {}, replaceState() {}, back() {}, forward() {} }, fetch: async () => new Response("{}", { status: 599, headers: { "Content-Type": "application/json" } }) };
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };

const addDaysFromToday = (days) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  assert.equal((await A.createSuperAdmin("admin@saras.test", "PreviewPass123!")).ok, true);
  A.syncPublicStore();

  const d = A.loadData();
  const college = d.listings.find((l) => l.kind === "college");
  const school = d.listings.find((l) => l.kind === "school");
  assert.ok(college && school);

  // ---- Institution account invitation and activation ----
  const invite = await A.inviteInstitutionAccount({ institutionId: college.id, email: "principal@college.edu.np", role: "owner" });
  assert.equal(invite.ok, true, "invitation created");
  assert.ok(invite.token, "invitation token returned");
  const dup = await A.inviteInstitutionAccount({ institutionId: college.id, email: "principal@college.edu.np", role: "manager" });
  assert.equal(dup.ok, false, "duplicate invitation blocked");
  const bad = await A.inviteInstitutionAccount({ institutionId: college.id, email: "not-an-email", role: "manager" });
  assert.equal(bad.ok, false, "invalid email rejected");

  const weak = await A.activateInstitutionAccount(invite.token, "short");
  assert.equal(weak.ok, false, "weak password rejected");
  const activated = await A.activateInstitutionAccount(invite.token, "InstitutionPass123!");
  assert.equal(activated.ok, true, "invitation activated");
  const session = A.getInstitutionSession();
  assert.ok(session, "institution session created");
  assert.equal(session.institutionId, college.id, "session is bound to its own institution");

  // ---- Cross-institution isolation ----
  const otherWrite = A.saveInstitutionProfileChanges(school.id, { name: "Hijacked" });
  assert.equal(otherWrite.ok, false, "cannot edit another institution");
  assert.ok(otherWrite.error.includes("signed in for"), "isolation error is explicit");

  // ---- Subscription plan assignment and renewal maths ----
  const sub = A.activateSubscription({ institutionId: college.id, planId: "standard", days: 365, priceNpr: 0 });
  assert.equal(sub.ok, true, "subscription activated");
  const first = A.subscriptionFor(college.id);
  assert.ok(first, "subscription exists");
  assert.equal(first.days, 365);
  const firstExpiry = first.expiryDate;
  const firstStart = first.startDate;

  // Renewing before expiry adds to the existing expiry, keeping remaining days.
  const renewed = A.renewSubscription({ institutionId: college.id, planId: "standard", days: 365 });
  assert.equal(renewed.ok, true, "renewal saved");
  const afterRenew = A.subscriptionFor(college.id);
  const expectedExpiry = new Date(`${firstExpiry}T00:00:00Z`);
  expectedExpiry.setUTCDate(expectedExpiry.getUTCDate() + 365);
  assert.equal(afterRenew.expiryDate, expectedExpiry.toISOString().slice(0, 10), "renewal extends from the existing expiry date");
  assert.equal(A.daysBetween(afterRenew.startDate, afterRenew.expiryDate), 730, "total period is the sum of both durations");
  assert.equal(afterRenew.startDate, firstStart, "renewal keeps the original start date");
  const afterRenewExpiry = afterRenew.expiryDate;
  const history = A.subscriptionHistoryFor(college.id);
  assert.equal(history[0].action, "renewed", "renewal is recorded in history");
  assert.equal(history[0].actor, "admin@saras.test", "history records the responsible administrator");

  // A shorter renewal adds only its own days.
  const shortRenew = A.renewSubscription({ institutionId: college.id, planId: "standard", days: 90 });
  assert.equal(shortRenew.ok, true, "short renewal saved");
  const afterShort = A.subscriptionFor(college.id);
  const expectedShort = new Date(`${afterRenewExpiry}T00:00:00Z`);
  expectedShort.setUTCDate(expectedShort.getUTCDate() + 90);
  assert.equal(afterShort.expiryDate, expectedShort.toISOString().slice(0, 10), "renewal duration is respected");

  // Expired subscription restarts from today.
  const expired = A.activateSubscription({ institutionId: school.id, planId: "medium", days: 10 });
  assert.equal(expired.ok, true);
  A.adjustSubscriptionExpiry(school.id, "2020-01-01");
  const expiredSub = A.subscriptionFor(school.id);
  assert.equal(A.computeSubscriptionStatus(expiredSub), "expired", "status recomputes from dates");
  const restart = A.renewSubscription({ institutionId: school.id, planId: "medium", days: 30 });
  assert.equal(restart.ok, true, "expired subscription can renew");
  const restarted = A.subscriptionFor(school.id);
  const restartedExpiry = restarted.expiryDate;
  assert.equal(restarted.startDate, new Date().toISOString().slice(0, 10), "expired renewal starts from today");
  assert.equal(A.daysBetween(restarted.startDate, restartedExpiry), 30, "expired renewal uses the new duration");

  // Plan change, suspension, cancellation and manual expiry.
  assert.equal(A.changeSubscriptionPlan(college.id, "premium", "upgrade").ok, true);
  assert.equal(A.subscriptionFor(college.id).planId, "premium");
  assert.equal(A.setSubscriptionStatus(college.id, "suspended", "payment review").ok, true);
  assert.equal(A.computeSubscriptionStatus(A.subscriptionFor(college.id)), "suspended");
  assert.equal(A.setSubscriptionStatus(college.id, "active", "cleared").ok, true);
  assert.equal(A.adjustSubscriptionExpiry(college.id, "2027-06-30", "manual").ok, true);
  assert.equal(A.subscriptionFor(college.id).expiryDate, "2027-06-30");
  assert.equal(A.setSubscriptionStatus(college.id, "cancelled", "withdrawn").ok, true);

  // Remaining days and status labels.
  const otherSchool = d.listings.find((l) => l.kind === "school" && l.id !== school.id);
  assert.ok(otherSchool);
  const active = A.activateSubscription({ institutionId: otherSchool.id, planId: "standard", days: 40 });
  assert.equal(active.ok, true);
  const remaining = A.subscriptionRemainingDays(A.subscriptionFor(otherSchool.id));
  assert.ok(remaining >= 39 && remaining <= 40, `remaining days measured: ${remaining}`);
  assert.equal(A.computeSubscriptionStatus(A.subscriptionFor(otherSchool.id)), "active", "a 40 day period is active");
  const soon = A.adjustSubscriptionExpiry(otherSchool.id, addDaysFromToday(20), "shorten for test");
  assert.equal(soon.ok, true);
  assert.equal(A.computeSubscriptionStatus(A.subscriptionFor(otherSchool.id)), "expiring_soon", "within 30 days is expiring soon");

  // ---- Plan limits are enforced on institution edits ----
  A.activateSubscription({ institutionId: college.id, planId: "standard", days: 30 });
  const limits = A.institutionPlanLimits(college.id);
  assert.equal(limits.galleryPhotos, 4, "standard plan limits gallery photos");
  const tooMany = A.saveInstitutionProfileChanges(college.id, { gallery: Array.from({ length: 9 }, () => ({ url: "data:image/png;base64,x" })) });
  assert.equal(tooMany.ok, false, "gallery beyond the plan limit is rejected");
  assert.ok(tooMany.error.includes("up to 4"), "limit message is explicit");

  // ---- Profile submission workflow ----
  const submission = A.submitInstitutionProfileChanges(college.id, { description: "Updated by the institution" }, "principal@college.edu.np");
  assert.equal(submission.ok, true, "institution submits changes");
  const pending = A.listProfileSubmissions("pending");
  assert.ok(pending.length >= 1, "submission queued for approval");
  const approved = A.reviewInstitutionSubmission(pending[0].id, "approved", "Checked with the college");
  assert.equal(approved.ok, true, "submission approved");
  assert.equal(A.loadData().listings.find((l) => l.id === college.id).description, "Updated by the institution", "approved change applied");

  // ---- Account suspension blocks sign-in ----
  const account = A.listInstitutionAccounts().find((a) => a.email === "principal@college.edu.np");
  assert.equal(A.setInstitutionAccountStatus(account.id, "suspended").ok, true);
  A.institutionLogout();
  const blocked = await A.institutionLogin("principal@college.edu.np", "InstitutionPass123!");
  assert.equal(blocked.ok, false, "suspended account cannot sign in");
  assert.ok(blocked.error.includes("suspended"), "suspension reason is shown");

  console.log("PASS: institution accounts, isolation, subscription activation, renewal maths, plan limits, submissions and suspension.");
} finally { await server.close(); }
