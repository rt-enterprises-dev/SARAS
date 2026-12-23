import { assert, ok, refused, start, suite } from "./harness.mjs";

const verify = (over = {}) => ({ checkedAccount: true, method: "Fonepay QR", transactionReference: "TXN-1", paidOn: "2026-03-10", checkedWhere: "Business bank account statement", amountReceived: "2500", ...over });

await suite("Business: plans, subscriptions, payments, receipts, reports, advertising", async (test) => {
  const s = await start();
  let a = await s.signIn();
  const at = async (iso) => { s.setNow(iso); a = await s.signIn(`10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`); };
  const price = (plan, duration, amount) => a.post(`/api/admin/plans/${plan}/prices`, { duration, amount });
  const create = async (over = {}) => ok(await a.post("/api/admin/subscriptions", { ownerType: "institution", ownerId: 7, planId: "premium", duration: "monthly", ...over }));
  const sub = async (id) => ok(await a.get(`/api/admin/subscriptions/${id}`));
  const pay = async (id, ref, over = {}) => ok(await a.post(`/api/admin/payments/${id}/verify`, verify({ transactionReference: ref, ...over })));
  const publicOf = async (slug = "prime-college") => { const c = ok(await s.visitor().get("/api/public/catalogue")); return { row: c.store.institutions.find((i) => i.slug === slug), meta: c.meta.listings[`institution:${slug}`], all: c }; };
  const { addMonth } = await s.load("/server/core.ts");
  const { periodEnd } = await s.load("/server/memberships.ts");

  await test("weekly is 7 days, yearly is 365 days, monthly is one calendar month", async () => {
    assert.equal(periodEnd("2026-03-01", "weekly"), "2026-03-08");
    assert.equal(periodEnd("2026-03-01", "yearly"), "2027-03-01");
    assert.equal(periodEnd("2027-03-01", "yearly"), "2028-02-29"); // 365 days, across a leap year
    assert.equal(periodEnd("2026-01-31", "monthly"), "2026-02-28");
    assert.equal(periodEnd("2028-01-31", "monthly"), "2028-02-29");
    assert.equal(periodEnd("2026-12-31", "monthly"), "2027-01-31");
  });
  await test("the month rule agrees with PostgreSQL for every day of six years", async () => {
    const rows = await s.db.query("SELECT d::date AS a, (d + interval '1 month')::date AS b FROM generate_series('2024-01-01'::date, '2029-12-31'::date, interval '1 day') d");
    assert.equal(rows.length, 2192);
    for (const r of rows) assert.equal(addMonth(r.a), r.b, r.a);
  });

  await test("no plan has a price until the owner sets one", async () => {
    assert.equal(ok(await a.get("/api/admin/plans")).prices.length, 0);
    refused(await a.post("/api/admin/subscriptions", { ownerType: "institution", ownerId: 7, planId: "premium", duration: "monthly" }), 400, /no NPR price/);
  });
  await test("prices keep their history and cannot be rewritten", async () => {
    ok(await price("premium", "monthly", "2000"));
    ok(await price("premium", "monthly", "2,500.00"));
    ok(await price("premium", "weekly", "700"));
    ok(await price("medium", "monthly", "1200.50"));
    refused(await price("medium", "monthly", "1200.50"), 400, /already/);
    for (const bad of ["-5", "12.345", "abc", "1e9"]) refused(await price("medium", "yearly", bad), 400);
    const all = ok(await a.get("/api/admin/plans")).prices.filter((p) => p.plan_id === "premium" && p.duration === "monthly");
    assert.deepEqual(all.map((p) => [p.amount_minor, p.effective_to === null]), [[250000, true], [200000, false]]);
    await assert.rejects(s.db.query("UPDATE plan_prices SET amount_minor = 1"), /rewritten/);
    await assert.rejects(s.db.query("DELETE FROM plan_prices"), /rewritten/);
  });

  let first;
  await test("a subscription waits for a verified payment", async () => {
    first = await create();
    const d = await sub(first.id);
    assert.equal(d.subscription.status, "pending"); assert.equal(d.subscription.agreed_amount_minor, 250000); assert.equal(d.payments[0].status, "awaiting_payment");
    refused(await a.post(`/api/admin/subscriptions/${first.id}/activate`), 409, /no verified payment/);
    ok(await a.post(`/api/admin/payments/${first.paymentId}/status`, { status: "payment_reported" }));
    refused(await a.post(`/api/admin/subscriptions/${first.id}/activate`), 409, /no verified payment/);
    const r = ok(await a.get("/api/admin/report"));
    assert.equal(r.totals.gross, 0); assert.equal(r.pending.amount, 250000);
  });
  await test("verifying needs a real check, the right amount and a real date", async () => {
    const u = `/api/admin/payments/${first.paymentId}/verify`;
    refused(await a.post(u, verify({ checkedAccount: false })), 400, /screenshot is not proof/);
    refused(await a.post(u, verify({ checkedWhere: "" })), 400);
    refused(await a.post(u, verify({ transactionReference: "" })), 400);
    refused(await a.post(u, verify({ amountReceived: "2400" })), 400, /does not match/);
    refused(await a.post(u, verify({ paidOn: "2026-03-11" })), 400, /future/);
    refused(await a.post(u, verify({ paidOn: "2026-02-30" })), 400, /valid date/);
  });
  await test("two clicks at once verify a payment only once and make one receipt", async () => {
    const u = `/api/admin/payments/${first.paymentId}/verify`;
    const [x, y] = await Promise.all([a.post(u, verify()), a.post(u, verify())]);
    assert.deepEqual([x.status, y.status].sort(), [200, 409]);
    assert.equal((await s.db.query("SELECT count(*)::int AS n FROM receipts"))[0].n, 1);
    const good = x.status === 200 ? x.body : y.body;
    assert.equal(good.receiptNumber, "RCT-2026-00001");
    const { receipt } = ok(await a.get(`/api/admin/receipts/${good.receiptId}`));
    assert.equal(receipt.details.payer, "Prime College"); assert.equal(receipt.details.amount_minor, 250000); assert.equal(receipt.details.plan, "Premium"); assert.equal(receipt.details.transaction_reference, "TXN-1");
  });
  await test("a verified payment is locked", async () => {
    refused(await a.put(`/api/admin/payments/${first.paymentId}`, { amount: "1" }), 409, /closed/);
    refused(await a.post(`/api/admin/payments/${first.paymentId}/status`, { status: "cancelled" }), 409);
    await assert.rejects(s.db.query("UPDATE payments SET amount_minor = 1 WHERE id = $1", [first.paymentId]), /cannot be edited/);
    await assert.rejects(s.db.query("UPDATE payments SET status = 'awaiting_payment' WHERE id = $1", [first.paymentId]), /cannot be edited/);
    await assert.rejects(s.db.query("DELETE FROM payments WHERE id = $1", [first.paymentId]), /cannot be deleted/);
  });
  await test("the plan starts today and shows its benefits only after the owner switches them on", async () => {
    const r = ok(await a.post(`/api/admin/subscriptions/${first.id}/activate`));
    assert.deepEqual([r.startsOn, r.expiresOn], ["2026-03-10", "2026-04-10"]);
    refused(await a.post(`/api/admin/subscriptions/${first.id}/activate`), 409, /already active/);
    assert.equal((await publicOf()).meta.featured, false);
    ok(await a.put("/api/admin/plans/premium/features", { features: [{ key: "featured_badge", enabled: true }, { key: "gallery_photos", enabled: true, limit: 6 }] }));
    assert.equal((await publicOf()).meta.featured, true);
    assert.equal((await publicOf("islington-college")).meta.featured, false);
  });
  await test("paid plans never change the order of colleges", async () => {
    const paid = (await publicOf()).all.store.institutions.map((i) => i.id);
    const plain = (await s.db.query("SELECT id FROM institutions WHERE publish_status = 'published' ORDER BY order_no NULLS LAST, name")).map((i) => i.id);
    assert.deepEqual(paid, plain);
  });
  await test("a price change does not touch a subscription that was already sold", async () => {
    ok(await price("premium", "monthly", "9999"));
    assert.equal((await sub(first.id)).subscription.agreed_amount_minor, 250000);
    ok(await price("premium", "monthly", "2500"));
  });
  await test("the same bank transaction cannot pay for two things", async () => {
    const other = await create({ ownerId: 8 });
    refused(await a.post(`/api/admin/payments/${other.paymentId}/verify`, verify({ method: " fonepay qr", transactionReference: "txn-1 " })), 409, /already verified/);
    await assert.rejects(s.db.query("UPDATE subscriptions SET activation_payment_id = $1 WHERE id = $2", [first.paymentId, other.id]), /unique|duplicate/i);
    ok(await a.post(`/api/admin/subscriptions/${other.id}/change`, { action: "cancel", note: "Test" }));
  });
  await test("a listing cannot hold two plans for the same days", async () => {
    const extra = await create({ planId: "medium" });
    await pay(extra.paymentId, "TXN-2", { amountReceived: "1200.50" });
    refused(await a.post(`/api/admin/subscriptions/${extra.id}/activate`), 409, /already has SUB-2026-00001/);
    ok(await a.post(`/api/admin/subscriptions/${extra.id}/change`, { action: "cancel", note: "Bought by mistake" }));
  });

  await test("benefits stop exactly at midnight in Nepal, even if the nightly job never ran", async () => {
    s.setNow("2026-04-09T18:14:00Z"); // 23:59 on 9 April in Kathmandu
    assert.equal((await publicOf()).meta.featured, true);
    s.setNow("2026-04-09T18:15:00Z"); // 00:00 on 10 April in Kathmandu
    assert.equal((await publicOf()).meta.featured, false);
    assert.equal((await s.db.query("SELECT status FROM subscriptions WHERE id = $1", [first.id]))[0].status, "active");
  });
  await test("the nightly job marks it expired once and keeps the listing and its history", async () => {
    await at("2026-04-10T01:00:00Z");
    assert.equal((await s.runDaily({ db: s.db, now: s.state.now })).expired, 1);
    assert.equal((await s.runDaily({ db: s.db, now: s.state.now })).expired, 0);
    const d = await sub(first.id);
    assert.equal(d.subscription.status, "expired"); assert.equal(d.events.filter((e) => e.action === "expired").length, 1); assert.equal(d.events[0].actor_email, "system");
    assert.equal((await publicOf()).row.name, "Prime College"); assert.equal(d.payments.length, 1);
    refused(await a.post(`/api/admin/subscriptions/${first.id}/change`, { action: "extend", days: 5, note: "x" }), 409, /Renew/);
  });
  await test("a renewal continues from the last paid day", async () => {
    const x = await create({ ownerId: 9 }); await pay(x.paymentId, "TXN-3", { paidOn: "2026-04-10" }); ok(await a.post(`/api/admin/subscriptions/${x.id}/activate`));
    await at("2026-05-01T06:00:00Z");
    const y = await create({ ownerId: 9, renewsId: x.id }); await pay(y.paymentId, "TXN-4", { paidOn: "2026-05-01" });
    assert.deepEqual(ok(await a.post(`/api/admin/subscriptions/${y.id}/activate`)), { ok: true, startsOn: "2026-05-10", expiresOn: "2026-06-10" });
    // Pausing the first one for 3 days moves the renewal as well, so no paid day is lost.
    ok(await a.post(`/api/admin/subscriptions/${x.id}/change`, { action: "pause", note: "Requested" }));
    assert.equal((await publicOf((await s.db.query("SELECT slug FROM institutions WHERE id = 9"))[0].slug)).meta.featured, false);
    await at("2026-05-04T06:00:00Z");
    ok(await a.post(`/api/admin/subscriptions/${x.id}/change`, { action: "resume", note: "Back" }));
    assert.equal((await sub(x.id)).subscription.expires_on, "2026-05-13");
    assert.deepEqual([(await sub(y.id)).subscription.starts_on, (await sub(y.id)).subscription.expires_on], ["2026-05-13", "2026-06-13"]);
  });
  await test("extend, upgrade, downgrade and custom dates are recorded with who and why", async () => {
    const x = await create({ ownerId: 10, planId: "medium" }); await pay(x.paymentId, "TXN-5", { amountReceived: "1200.5", paidOn: "2026-05-04" }); ok(await a.post(`/api/admin/subscriptions/${x.id}/activate`));
    const change = (b) => a.post(`/api/admin/subscriptions/${x.id}/change`, b);
    refused(await change({ action: "extend", days: 5 }), 400, /Reason/);
    ok(await change({ action: "extend", days: 5, note: "Apology for downtime" }));
    ok(await change({ action: "change_plan", planId: "premium", note: "Upgrade" }));
    ok(await change({ action: "change_plan", planId: "standard", note: "Downgrade" }));
    ok(await change({ action: "set_dates", startsOn: "2026-05-01", expiresOn: "2026-07-01", note: "Agreed by email" }));
    refused(await change({ action: "set_dates", startsOn: "2026-05-01", expiresOn: "2026-04-01", note: "x" }), 400);
    const d = await sub(x.id);
    assert.deepEqual(d.events.map((e) => e.action), ["dates_changed", "downgraded", "upgraded", "extended", "activated", "created"]);
    assert.ok(d.events.every((e) => e.actor_email === "owner@example.com")); assert.equal(d.subscription.expires_on, "2026-07-01");
  });
  await test("a free plan needs a written reason, and universities can subscribe too", async () => {
    const x = ok(await a.post("/api/admin/subscriptions", { ownerType: "university", ownerId: 1, planId: "premium", duration: "custom", startsOn: "2026-05-04", expiresOn: "2026-05-20", amount: "0" }));
    assert.equal(x.paymentId, null);
    refused(await a.post(`/api/admin/subscriptions/${x.id}/activate`), 400, /reason/i);
    ok(await a.post(`/api/admin/subscriptions/${x.id}/activate`, { note: "Launch partner" }));
    assert.equal(ok(await s.visitor().get("/api/public/catalogue")).meta.listings["university:tribhuvan-university"].featured, true);
  });
  await test("offers apply only on their dates, and the best one wins", async () => {
    ok(await a.post("/api/admin/offers", { name: "Ten percent", discountType: "percent", discountValue: 10, startsOn: "2026-05-01", endsOn: "2026-05-31" }));
    ok(await a.post("/api/admin/offers", { name: "Four hundred off", planId: "premium", duration: "monthly", discountType: "amount", discountValue: "400", startsOn: "2026-05-01", endsOn: "2026-05-31" }));
    const q = ok(await a.get("/api/admin/quote?plan=premium&duration=monthly")).price;
    assert.equal(q.amount, 210000); assert.equal(q.offer.name, "Four hundred off");
    await at("2026-06-01T06:00:00Z");
    assert.equal(ok(await a.get("/api/admin/quote?plan=premium&duration=monthly")).price.amount, 250000);
  });

  await test("refunds cannot exceed the payment and lower the revenue", async () => {
    const id = first.paymentId;
    refused(await a.post(`/api/admin/payments/${id}/refund`, { amount: "2500.01", reason: "x" }), 400, /At most NPR 2,500/);
    assert.equal(ok(await a.post(`/api/admin/payments/${id}/refund`, { amount: "500", reason: "Partial" })).status, "partially_refunded");
    refused(await a.post(`/api/admin/payments/${id}/refund`, { amount: "2000.01", reason: "x" }), 400, /At most NPR 2,000/);
    assert.equal(ok(await a.post(`/api/admin/payments/${id}/refund`, { amount: "2000", reason: "Rest" })).status, "refunded");
    refused(await a.post(`/api/admin/payments/${id}/refund`, { amount: "1", reason: "x" }), 409);
  });
  await test("the report adds up to the last paisa", async () => {
    ok(await a.post("/api/admin/expenses", { description: "Domain", category: "Hosting", amount: "1500.75", spentOn: "2026-06-01" }));
    const wrong = ok(await a.post("/api/admin/expenses", { description: "Typo", category: "Hosting", amount: "99999", spentOn: "2026-06-01" }));
    ok(await a.post(`/api/admin/expenses/${wrong.id}/void`, { reason: "Entered twice" }));
    refused(await a.put(`/api/admin/expenses/${wrong.id}`, { description: "x", category: "y", amount: "1", spentOn: "2026-06-01" }), 409);
    ok(await a.post("/api/admin/adjustments", { description: "Bank fee", amount: "100", adjustedOn: "2026-06-01" }));
    ok(await a.post("/api/admin/adjustments", { description: "Interest", amount: "-40.25", adjustedOn: "2026-06-01" }));
    const r = ok(await a.get("/api/admin/report?from=2026-01-01&to=2026-12-31"));
    // Verified: 2500 + 1200.50 + 2500 + 2500 + 1200.50 = 9901.00
    assert.deepEqual(r.totals, { gross: 990100, refunds: 250000, net: 740100, expenses: 150075, adjustments: 5975, profit: 584050 });
    assert.equal(r.periods.reduce((n, p) => n + p.profit, 0), r.totals.profit);
    assert.equal(r.byPlan.reduce((n, p) => n + p.amount, 0), r.totals.gross);
    const [db] = await s.db.query("SELECT (SELECT sum(amount_minor) FROM payments WHERE status IN ('verified','partially_refunded','refunded'))::bigint AS g");
    assert.equal(db.g, r.totals.gross);
    const day = ok(await a.get("/api/admin/report?from=2026-03-10&to=2026-03-10&group=day"));
    assert.equal(day.totals.gross, 370050); assert.equal(day.periods[0].period, "2026-03-10");
  });
  await test("rejected and cancelled payments never count", async () => {
    const before = ok(await a.get("/api/admin/report")).totals.gross;
    const p = ok(await a.post("/api/admin/payments", { purpose: "other", payerName: "=HYPERLINK(\"http://x\")", serviceLabel: "Logo design", amount: "777" }));
    refused(await a.post(`/api/admin/payments/${p.id}/status`, { status: "rejected" }), 400, /why/);
    ok(await a.post(`/api/admin/payments/${p.id}/status`, { status: "payment_reported" }));
    ok(await a.post(`/api/admin/payments/${p.id}/status`, { status: "rejected", reason: "Never arrived" }));
    refused(await a.post(`/api/admin/payments/${p.id}/verify`, verify({ amountReceived: "777", transactionReference: "Z" })), 409);
    assert.equal(ok(await a.get("/api/admin/report")).totals.gross, before);
  });
  await test("the spreadsheet export is correct and cannot run formulas", async () => {
    const r = await a.get("/api/admin/report/csv?type=payments&from=2026-01-01&to=2026-12-31");
    assert.equal(r.status, 200); assert.match(r.headers.get("content-disposition"), /saras-payments-2026-01-01/);
    assert.match(r.body, /"1200\.50"/); assert.match(r.body, /"'=HYPERLINK/); assert.doesNotMatch(r.body, /,"=HYPERLINK/);
    for (const t of ["refunds", "expenses", "adjustments", "subscriptions", "advertising"]) assert.equal((await a.get(`/api/admin/report/csv?type=${t}`)).status, 200, t);
  });

  await test("an advert shows only when approved, paid, running and labelled", async () => {
    const ad = ok(await a.post("/api/admin/records/advertisers", { record: { company: "Himal Books", email: "ads@example.com", is_active: true } }));
    const [place] = await s.db.query("SELECT id FROM ad_placements WHERE key = 'home-banner'");
    const base = { advertiserId: ad.id, placementId: place.id, name: "Back to school", label: "Advertisement", imageUrl: "/images/edu-campus-life.jpg", targetUrl: "https://example.com", startsOn: "2026-06-01", endsOn: "2026-06-30", amount: "5000" };
    refused(await a.post("/api/admin/campaigns", { ...base, imageUrl: "https://evil.example/x.png" }), 400, /media library/);
    refused(await a.post("/api/admin/campaigns", { ...base, targetUrl: "javascript:alert(1)" }), 400);
    const x = ok(await a.post("/api/admin/campaigns", base));
    const live = async () => ok(await s.visitor().get("/api/public/catalogue")).ads.map((v) => v.id);
    const act = (action, more) => a.post(`/api/admin/campaigns/${x.id}/action`, { action, ...more });
    assert.deepEqual(await live(), []);
    ok(await act("submit")); ok(await act("approve"));
    assert.equal(ok(await a.get(`/api/admin/campaigns/${x.id}`)).campaign.state, "awaiting_payment"); assert.deepEqual(await live(), []);
    const p = ok(await a.post("/api/admin/payments", { purpose: "advertising", campaignId: x.id, amount: "5000" }));
    await pay(p.id, "AD-1", { amountReceived: "5000", paidOn: "2026-06-01" });
    assert.deepEqual(await live(), [x.id]);
    refused(await a.put(`/api/admin/campaigns/${x.id}`, { ...base, amount: "1" }), 409, /price is fixed/);
    const v = s.visitor("192.0.2.50");
    ok(await v.post("/api/public/ad-events", { id: x.id, type: "view" })); ok(await v.post("/api/public/ad-events", { id: x.id, type: "view" })); ok(await v.post("/api/public/ad-events", { id: x.id, type: "click" })); ok(await v.post("/api/public/ad-events", { id: 9999, type: "click" }));
    const c = ok(await a.get(`/api/admin/campaigns/${x.id}`)).campaign; assert.deepEqual([c.views, c.clicks], [1, 1]);
    ok(await act("pause")); assert.deepEqual(await live(), []); ok(await act("resume"));
    // Changing what people see needs approval again.
    assert.equal(ok(await a.put(`/api/admin/campaigns/${x.id}`, { ...base, name: "New text" })).needsApproval, true); assert.deepEqual(await live(), []);
    ok(await act("approve")); assert.deepEqual(await live(), [x.id]);
    s.setNow("2026-06-30T18:20:00Z"); assert.deepEqual(await live(), []); // 1 July in Nepal
    const adverts = ok(await (await s.signIn("10.9.9.9")).get("/api/admin/report?from=2026-06-01&to=2026-07-01")).byPurpose.find((q) => q.label === "advertising");
    assert.equal(adverts.amount, 500000);
  });
  await test("a full advertising place refuses another campaign", async () => {
    await at("2026-06-02T06:00:00Z");
    const [place] = await s.db.query("SELECT id FROM ad_placements WHERE key = 'home-banner'"); const [ad] = await s.db.query("SELECT id FROM advertisers LIMIT 1");
    ok(await a.put(`/api/admin/records/ad-placements/${place.id}`, { record: { is_exclusive: true } }));
    const x = ok(await a.post("/api/admin/campaigns", { advertiserId: ad.id, placementId: place.id, name: "Second", imageUrl: "/images/edu-abroad.jpg", startsOn: "2026-06-30", endsOn: "2026-07-10" }));
    refused(await a.post(`/api/admin/campaigns/${x.id}/action`, { action: "approve" }), 409, /already full/);
  });
  await test("the dashboard counts match the records", async () => {
    const d = ok(await a.get("/api/admin/dashboard"));
    const [db] = await s.db.query("SELECT (SELECT count(*) FROM institutions)::int AS i, (SELECT count(*) FROM payments WHERE status IN ('verified','partially_refunded','refunded'))::int AS p");
    assert.equal(d.counts.institutions, db.i); assert.equal(d.counts.verified_payments, db.p); assert.equal(d.counts.colleges, 42); assert.equal(d.counts.schools, 25);
    assert.equal(d.money.revenue, 1490100); assert.equal(d.money.profit, 1490100 - 250000 - 150075 - 5975);
  });
  await test("changing the currency never relabels old money", async () => {
    ok(await a.put("/api/admin/settings", { values: { currency: "usd" } }));
    const r = ok(await a.get("/api/admin/report")); assert.equal(r.currency, "USD"); assert.equal(r.totals.gross, 0); assert.deepEqual(r.otherCurrencies, ["NPR"]);
    refused(await a.post("/api/admin/subscriptions", { ownerType: "institution", ownerId: 12, planId: "premium", duration: "monthly" }), 400, /no USD price/);
    ok(await a.put("/api/admin/settings", { values: { currency: "NPR" } }));
    refused(await a.put("/api/admin/settings", { values: { timezone: "Mars/Base" } }), 400, /not known/);
  });
  await s.stop();
});
