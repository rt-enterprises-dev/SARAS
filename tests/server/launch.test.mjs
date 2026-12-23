import { assert, database, migrationFiles, ok, ORIGIN, refused, start, suite } from "./harness.mjs";

await suite("Launch: backups, speed limits, sharing, search help, new details", async (test) => {
  const s = await start();
  const a = await s.signIn();
  const { servePage } = await s.load("/server/pages.ts");
  const read = async () => ok(await s.visitor().get("/api/public/catalogue"));
  /** Answers one request and counts the trips to the database. */
  const counted = async (url, headers = {}) => {
    let trips = 0;
    const db = { ...s.db, query: (...args) => (trips++, s.db.query(...args)) };
    const options = { db, files: null, siteOrigin: ORIGIN, now: s.state.now, ip: "192.0.2.1" };
    const request = new Request(ORIGIN + url, { headers });
    const response = (await s.handle(request, options)) ?? (await servePage(options, request, async () => '<html><head><title>x</title><link rel="canonical" href=""><meta property="og:image" content=""></head><body><div id="root"></div></body></html>'));
    return { trips, status: response.status, headers: response.headers, text: await response.text() };
  };

  await test("a backup restores completely into a new database, and new records continue after it", async () => {
    // One of everything that is hard to restore: payments, receipts, refunds, renewals, JSON nulls.
    ok(await a.post("/api/admin/plans/premium/prices", { duration: "monthly", amount: "2500.50" }));
    const sub = ok(await a.post("/api/admin/subscriptions", { ownerType: "institution", ownerId: 7, planId: "premium", duration: "monthly" }));
    ok(await a.post(`/api/admin/payments/${sub.paymentId}/verify`, { checkedAccount: true, method: "QR", transactionReference: "B-1", paidOn: "2026-03-10", checkedWhere: "Bank", amountReceived: "2500.50" }));
    ok(await a.post(`/api/admin/subscriptions/${sub.id}/activate`));
    ok(await a.post(`/api/admin/payments/${sub.paymentId}/refund`, { amount: "100", reason: "Goodwill" }));
    ok(await a.post("/api/admin/subscriptions", { ownerType: "institution", ownerId: 7, planId: "premium", duration: "monthly", renewsId: sub.id }));
    ok(await s.visitor("192.0.2.30").post("/api/public/requests", { kind: "general", name: "Asha “Q”", email: "a@example.com", message: "नमस्ते", consent: true }), 201);
    const saved = JSON.parse(JSON.stringify(await s.tools.backup(s.db)));
    assert.ok(saved.tables.admin_settings.some((r) => r.value === null), "the test must include a JSON null");
    const fresh = await database(s.load);
    try {
      await s.tools.migrate(fresh.db, migrationFiles());
      await s.tools.restore(fresh.db, saved);
      const again = JSON.parse(JSON.stringify(await s.tools.backup(fresh.db)));
      const sorted = (t) => Object.fromEntries(Object.entries(t).map(([k, rows]) => [k, rows.map((r) => JSON.stringify(r)).sort()]));
      assert.deepEqual(sorted(again.tables), sorted(saved.tables));
      const [added] = await fresh.db.query("INSERT INTO institutions (slug, name) VALUES ('after-restore', 'After restore') RETURNING id");
      assert.ok(added.id > 100000);
      await fresh.db.query("INSERT INTO contact_messages (name, email, message) VALUES ('x', 'x@example.com', 'x')");
      await assert.rejects(fresh.db.query("DELETE FROM receipts"), /permanent/, "protection must still work after a restore");
      await assert.rejects(s.tools.restore(fresh.db, saved), /already has records/);
    } finally {
      await fresh.close();
    }
  });

  await test("the public directory needs one database trip, and an unchanged copy is not sent again", async () => {
    const first = await counted("/api/public/catalogue");
    assert.equal(first.trips, 1);
    const tag = first.headers.get("etag");
    for (const asked of [tag, `W/${tag}`, `"other", W/${tag}`]) assert.equal((await counted("/api/public/catalogue", { "if-none-match": asked })).status, 304, asked);
    ok(await a.put("/api/admin/records/institutions/7", { record: { street: "New Road" } }));
    assert.equal((await counted("/api/public/catalogue", { "if-none-match": tag })).status, 200);
  });
  await test("pages and the sitemap stay light", async () => {
    for (const [url, most] of [["/", 1], ["/colleges", 1], ["/colleges/prime-college", 1], ["/notes/newtons-laws-of-motion", 2], ["/sitemap.xml", 2]]) assert.ok((await counted(url)).trips <= most, url);
  });
  await test("the public directory never contains private columns", async () => {
    await s.db.query("UPDATE institutions SET reviewer_notes = 'PRIVATE-NOTE' WHERE id = 7");
    await s.db.query("INSERT INTO content_drafts VALUES ('config', 'contact_phone', '\"PRIVATE-DRAFT\"')");
    const { text } = await counted("/api/public/catalogue?preview=1");
    assert.doesNotMatch(text, /PRIVATE-NOTE|PRIVATE-DRAFT|updatedBy|reviewerNotes|agreed_amount/);
    await s.db.query("DELETE FROM content_drafts");
  });

  await test("every page has its own sharing picture", async () => {
    const picture = async (url) => /og:image" content="([^"]*)"/.exec((await counted(url)).text)?.[1];
    assert.equal(await picture("/"), `${ORIGIN}/images/hero-campus.jpg`);
    assert.notEqual(await picture("/jobs"), await picture("/"));
    assert.equal(await picture("/exams/ioe-entrance-examination"), await picture("/exams"));
    await s.db.query("UPDATE institutions SET featured_img = '/media/2026/03/photo.webp' WHERE id = 7");
    assert.equal(await picture("/colleges/prime-college"), `${ORIGIN}/media/2026/03/photo.webp`);
    await s.db.query("UPDATE institutions SET featured_img = '//evil.example/x.png' WHERE id = 7");
    assert.equal(await picture("/colleges/prime-college"), await picture("/colleges"));
  });

  await test("details written in the admin reach the public scholarship and job pages", async () => {
    const id = 1;
    ok(await a.put(`/api/admin/records/scholarships/${id}`, { record: { provider: "Ministry of Education", eligibility: "Grade 12 passed", education_level: "Bachelor's", opens_on: "2026-03-01", deadline_on: "2026-03-20", application_url: "https://example.gov.np/apply" } }));
    const x = (await read()).store.scholarships.find((r) => r.id === id);
    assert.deepEqual([x.provider, x.educationLevel, x.opensOn, x.deadlineOn, x.applicationDeadline, x.applicationUrl], ["Ministry of Education", "Bachelor's", "2026-03-01", "2026-03-20", "2026-03-20", "https://example.gov.np/apply"]);
    assert.match(x.eligibility, /Grade 12/);
    const job = ok(await a.post("/api/admin/records/jobs", { record: { title: "Lab assistant", organization: "Test Lab", job_type: "Part-Time", work_mode: "On-site", description: "Help in the lab", eligibility: "Second-year science students who can work on Saturdays", deadline_on: "2026-03-12" } }));
    assert.equal((await read()).store.vacancies.some((v) => v.id === job.id), false, "a new job starts hidden");
    ok(await a.post("/api/admin/records/jobs/publish", { ids: [job.id], status: "published" }));
    assert.match((await read()).meta.jobs["lab-assistant"].experience, /Saturdays/);
    s.setNow("2026-03-12T18:20:00Z"); // 13 March in Nepal
    assert.equal((await read()).store.vacancies.some((v) => v.id === job.id), false, "it disappears after the deadline");
    s.setNow("2026-03-10T06:00:00Z");
  });

  await test("the site notice is checked and can be published", async () => {
    const send = (values) => a.post("/api/admin/site", { entity: "config", mode: "publish", values });
    refused(await send({ site_notice_link: "javascript:alert(1)" }), 400, /must start/);
    refused(await send({ site_notice_link: "//evil.example" }), 400);
    refused(await send({ site_notice_until: "soon" }), 400, /valid date/);
    refused(await send({ site_notice_text: "x".repeat(241) }), 400, /too long/);
    ok(await send({ site_notice_text: "Office closed for Dashain", site_notice_link: "/contact", site_notice_until: "2026-03-12" }));
    assert.equal((await read()).store.siteConfig.site_notice_text, "Office closed for Dashain");
  });

  await test("a misspelled search suggests a word that really gives results, and nothing otherwise", async () => {
    const { suggestSearch, searchWithFacets } = await s.load("/src/lib/queries.ts");
    for (const [typed, expected] of [["enginering", "engineering"], ["kathmadnu", "kathmandu"], ["Pulchok", "pulchowk"], ["nursng college", "nursing college"], ["busines", "business"]]) {
      const got = suggestSearch(typed);
      assert.equal(got, expected);
      assert.ok(Object.values(searchWithFacets(got)).some((g) => Array.isArray(g) && g.length), got);
    }
    for (const typed of ["engineering", "zzzzqq", "qwertyuiop", "", "bba", "x".repeat(80), "<script>"]) assert.equal(suggestSearch(typed), null, typed);
  });
  await s.stop();
});
