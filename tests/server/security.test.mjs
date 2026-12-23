import { ADMIN, assert, ok, ORIGIN, refused, start, suite } from "./harness.mjs";

const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC", "base64"));
const formWith = (bytes, name, fields = {}) => {
  const f = new FormData();
  f.set("file", new File([bytes], name));
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const request = (more = {}) => ({ kind: "general", name: "Asha", email: "asha@example.com", message: "Hello SARAS", consent: true, elapsedMs: 5000, ...more });

await suite("Security: sign-in, permissions, forms, files", async (test) => {
  const s = await start();
  const admin = await s.signIn();
  console.log(`(running on ${s.engine})`);

  await test("every admin address refuses visitors", async () => {
    const guest = s.visitor("198.51.100.1");
    for (const [m, u] of [["GET", "/api/admin/dashboard"], ["GET", "/api/admin/payments"], ["GET", "/api/admin/requests"], ["GET", "/api/admin/export"], ["GET", "/api/admin/audit"], ["GET", "/api/admin/settings"], ["GET", "/api/admin/media/1/file"], ["GET", "/api/admin/report/csv?type=payments"], ["POST", "/api/admin/payments/1/verify"], ["POST", "/api/admin/subscriptions"], ["PUT", "/api/admin/records/institutions/1"], ["DELETE", "/api/admin/records/institutions/1"], ["POST", "/api/admin/site"], ["POST", "/api/admin/media"]]) refused(await guest.call(m, u, m === "GET" ? undefined : {}), 401);
  });
  await test("a made-up or tampered session is refused", async () => {
    const guest = s.visitor("198.51.100.2");
    for (const c of ["__Host-saras_admin=" + "a".repeat(64), "__Host-saras_admin=' OR 1=1 --", "saras_admin=" + "b".repeat(64)]) {
      guest.setCookie(c);
      refused(await guest.get("/api/admin/dashboard"), 401);
    }
  });
  await test("the session cookie is hidden from scripts and other websites, and only its hash is stored", async () => {
    const v = s.visitor("198.51.100.3");
    const r = await v.post("/api/admin/login", ADMIN);
    assert.match(r.cookie, /^__Host-saras_admin=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=28800; Secure$/);
    const token = v.cookie().split("=")[1];
    assert.equal((await s.db.query("SELECT 1 AS x FROM admin_sessions WHERE id = $1", [token])).length, 0);
    ok(await v.post("/api/admin/logout"));
  });
  await test("signing out ends the session on the server", async () => {
    const v = await s.signIn("198.51.100.4");
    const cookie = v.cookie();
    ok(await v.get("/api/admin/dashboard"));
    ok(await v.post("/api/admin/logout"));
    v.setCookie(cookie);
    refused(await v.get("/api/admin/dashboard"), 401);
  });
  await test("sessions end after 2 idle hours and after 8 hours in total", async () => {
    const v = await s.signIn("198.51.100.5");
    s.setNow("2026-03-10T07:59:00Z"); ok(await v.get("/api/admin/dashboard"));
    s.setNow("2026-03-10T10:00:00Z"); refused(await v.get("/api/admin/dashboard"), 401);
    s.setNow("2026-03-10T06:00:00Z");
    const w = await s.signIn("198.51.100.6");
    for (const t of ["07:30", "09:00", "10:30", "12:00", "13:30"]) { s.setNow(`2026-03-10T${t}:00Z`); ok(await w.get("/api/admin/dashboard")); }
    s.setNow("2026-03-10T14:01:00Z"); refused(await w.get("/api/admin/dashboard"), 401);
    s.setNow("2026-03-10T06:00:00Z");
  });
  await test("five wrong passwords lock sign-in for 15 minutes, even with the right password", async () => {
    const v = s.visitor("198.51.100.7");
    for (let i = 0; i < 5; i++) refused(await v.post("/api/admin/login", { ...ADMIN, password: "Wrong-Password-1" }), 401, /not correct/);
    refused(await v.post("/api/admin/login", ADMIN), 429, /15 minutes/);
    s.setNow("2026-03-10T06:16:00Z"); ok(await v.post("/api/admin/login", ADMIN)); s.setNow("2026-03-10T06:00:00Z");
  });
  await test("an unknown email gives the same answer as a wrong password", async () => {
    const v = s.visitor("198.51.100.8");
    const a = await v.post("/api/admin/login", { email: "nobody@example.com", password: "Wrong-Password-1" });
    const b = await v.post("/api/admin/login", { ...ADMIN, password: "Wrong-Password-1" });
    assert.deepEqual([a.status, a.body], [b.status, b.body]);
  });
  await test("one address cannot keep guessing", async () => {
    const v = s.visitor("198.51.100.9");
    let last;
    for (let i = 0; i < 21; i++) last = await v.post("/api/admin/login", { email: `x${i}@example.com`, password: "Wrong-Password-1" });
    refused(last, 429);
  });
  await test("other websites cannot act for a signed-in admin", async () => {
    refused(await admin.post("/api/admin/logout", {}, { headers: { origin: "https://evil.example" } }), 403);
    refused(await admin.post("/api/admin/logout", {}, { headers: { origin: null } }), 403);
    refused(await admin.post("/api/admin/logout", {}, { headers: { "x-saras": null } }), 403);
    ok(await admin.get("/api/admin/dashboard"));
  });
  await test("nobody can create an admin from the website", async () => {
    refused(await s.visitor("198.51.100.10").post("/api/admin/setup", ADMIN), 404);
    const guest = await s.visitor("198.51.100.10").get("/api/admin/session");
    assert.equal(ok(guest).signedIn, false);
  });
  await test("changing the password signs out other devices and needs the old password", async () => {
    const other = await s.signIn("198.51.100.11");
    const me = await s.signIn("198.51.100.12");
    refused(await me.post("/api/admin/password", { current: "nope", next: "Another-Good-Pass-9" }), 400, /current password/);
    refused(await me.post("/api/admin/password", { current: ADMIN.password, next: "short" }), 400, /12 characters/);
    ok(await me.post("/api/admin/password", { current: ADMIN.password, next: "Another-Good-Pass-9" }));
    refused(await other.get("/api/admin/dashboard"), 401);
    ok(await me.get("/api/admin/dashboard"));
    ok(await me.post("/api/admin/password", { current: "Another-Good-Pass-9", next: ADMIN.password }));
  });
  await test("the nightly job needs its secret", async () => {
    const v = s.visitor("198.51.100.13");
    refused(await v.post("/api/cron/daily"), 401);
    refused(await v.post("/api/cron/daily", {}, { headers: { authorization: "Bearer wrong" } }), 401);
    refused(await v.post("/api/cron/daily", {}, { headers: { authorization: "Bearer undefined" }, options: { cronSecret: undefined } }), 401);
    ok(await v.post("/api/cron/daily", {}, { headers: { authorization: "Bearer a-long-secret-for-the-nightly-job", origin: null } }));
  });

  const owner = await s.signIn("198.51.100.20");
  await test("a public message is stored and only the admin can read it", async () => {
    const guest = s.visitor("192.0.2.1");
    const sent = ok(await guest.post("/api/public/requests", request({ message: "<script>alert(1)</script> please call", details: { source: "https://x.example", secret: "ignored" } })), 201);
    assert.match(sent.reference, /^REQ-[2-9A-Z]{8}$/);
    const [row] = await s.db.query("SELECT * FROM contact_messages WHERE reference = $1", [sent.reference]);
    assert.equal(row.status, "new"); assert.deepEqual(row.details, { source: "https://x.example" });
    assert.equal(ok(await owner.get("/api/admin/requests")).items[0].reference, sent.reference);
    const status = ok(await guest.post("/api/public/requests/status", { reference: sent.reference.toLowerCase(), email: "ASHA@example.com" }));
    assert.match(status.status, /Received/);
    refused(await guest.post("/api/public/requests/status", { reference: sent.reference, email: "other@example.com" }), 404);
  });
  await test("bad form input is refused with a clear reason", async () => {
    const g = s.visitor("192.0.2.2");
    refused(await g.post("/api/public/requests", request({ email: "not-an-email" })), 400, /email/i);
    refused(await g.post("/api/public/requests", request({ name: "" })), 400, /Name is required/);
    refused(await g.post("/api/public/requests", request({ message: "x".repeat(4001) })), 400, /too long/);
    refused(await g.post("/api/public/requests", request({ consent: false })), 400, /Privacy/);
    refused(await g.post("/api/public/requests", request({ name: { a: 1 } })), 400, /must be text/);
    refused(await g.post("/api/public/requests", "[]"), 400);
    refused(await g.post("/api/public/requests", "{bad"), 400);
    refused(await g.post("/api/public/requests", "a=1", { headers: { "content-type": "text/plain" } }), 415);
    refused(await g.post("/api/public/requests", `{"x":"${"y".repeat(50_000)}"}`), 413);
  });
  await test("bots get a polite answer and nothing is saved", async () => {
    const before = (await s.db.query("SELECT count(*)::int AS n FROM contact_messages"))[0].n;
    const g = s.visitor("192.0.2.3");
    ok(await g.post("/api/public/requests", request({ website_hp: "http://spam" })), 201);
    ok(await g.post("/api/public/requests", request({ elapsedMs: 50 })), 201);
    assert.equal((await s.db.query("SELECT count(*)::int AS n FROM contact_messages"))[0].n, before);
  });
  await test("one visitor can send 5 messages in 10 minutes, then has to wait", async () => {
    const g = s.visitor("192.0.2.4");
    for (let i = 0; i < 5; i++) ok(await g.post("/api/public/requests", request({ email: `p${i}@example.com` })), 201);
    refused(await g.post("/api/public/requests", request()), 429, /few minutes/);
    ok(await s.visitor("192.0.2.5").post("/api/public/requests", request()), 201);
  });
  await test("SQL in search boxes is treated as plain text", async () => {
    for (const q of ["'; DROP TABLE payments; --", "%", "_", "\\", "' OR '1'='1"]) for (const u of ["records/institutions", "payments", "requests", "subscriptions", "campaigns", "media", "audit", "expenses"]) ok(await owner.get(`/api/admin/${u}?q=${encodeURIComponent(q)}`));
    assert.equal(ok(await owner.get(`/api/admin/records/institutions?q=${encodeURIComponent("%")}`)).total, 0);
    assert.equal((await s.db.query("SELECT count(*)::int AS n FROM institutions"))[0].n, 66);
  });

  await test("uploads are judged by their bytes, not their name", async () => {
    refused(await owner.post("/api/admin/media", formWith(new TextEncoder().encode("<script>alert(1)</script>"), "photo.png")), 400, /Only JPG/);
    refused(await owner.post("/api/admin/media", formWith(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), "logo.svg")), 400);
    refused(await owner.post("/api/admin/media", formWith(new TextEncoder().encode("MZ\x90\x00 program"), "a.jpg")), 400);
    const huge = new Uint8Array(4 * 1_048_576); huge.set(PNG);
    refused(await owner.post("/api/admin/media", formWith(huge, "big.png")), 413, /3 MB/);
    const good = ok(await owner.post("/api/admin/media", formWith(PNG, "../../etc/My Photo.exe", { visibility: "public", alt: "Campus" })));
    assert.match(good.url, /^\/media\/2026\/03\/[0-9a-f]{16}-[a-z0-9-]+\.png$/);
    assert.deepEqual([good.width, good.height, good.mime_type], [10, 10, "image/png"]);
    const open = await s.visitor("192.0.2.9").get(good.url);
    assert.equal(open.status, 200); assert.match(open.headers.get("content-security-policy"), /sandbox/);
  });
  await test("private files are only for the signed-in admin", async () => {
    refused(await owner.post("/api/admin/media", formWith(PNG, "receipt.png", { visibility: "public", category: "payment" })), 400, /always private/);
    const f = ok(await owner.post("/api/admin/media", formWith(PNG, "receipt.png", { visibility: "private", category: "payment" })));
    assert.equal(f.url, null);
    const guest = s.visitor("192.0.2.10");
    refused(await guest.get(`/media/${f.storage_key}`), 404);
    refused(await guest.get(`/api/admin/media/${f.id}/file`), 401);
    const mine = await owner.get(`/api/admin/media/${f.id}/file`);
    assert.equal(mine.status, 200); assert.equal(mine.headers.get("cache-control"), "private, no-store");
    ok(await owner.del(`/api/admin/media/${f.id}`));
    assert.equal([...s.files.saved.keys()].some((k) => k.includes("receipt")), false);
  });
  await test("without file storage the admin gets a clear message", async () => refused(await owner.post("/api/admin/media", formWith(PNG, "a.png"), { files: null }), 503, /not set up/));

  await test("the audit log and money history cannot be edited, even with direct database access", async () => {
    for (const sql of ["UPDATE audit_logs SET summary = 'x'", "DELETE FROM audit_logs", "TRUNCATE audit_logs", "DELETE FROM subscription_events", "UPDATE receipts SET number = 'x'", "DELETE FROM refunds"]) await assert.rejects(s.db.query(sql), /permanent/, sql);
  });
  await test("Supabase's public data API can read nothing", async () => {
    const [n] = await s.db.query("SELECT count(*)::int AS open FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity");
    assert.equal(n.open, 0);
    const [p] = await s.db.query("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public'");
    assert.equal(p.n, 0);
  });
  await test("exports leave out passwords and sessions", async () => {
    const all = JSON.stringify(ok(await owner.get("/api/admin/export")));
    assert.doesNotMatch(all, /password_hash|\$2[ab]\$|admin_sessions/);
  });
  await test("errors never show internals", async () => {
    const broken = { db: { query: async () => { throw new Error("password authentication failed for user postgres at db.secret.supabase.co"); }, tx: async () => {} } };
    const log = console.error; console.error = () => {};
    const r = await s.handle(new Request(`${ORIGIN}/api/public/catalogue`), { ...broken, files: null });
    console.error = log;
    assert.equal(r.status, 500); assert.doesNotMatch(await r.text(), /supabase|postgres|password/i);
  });
  await test("unknown addresses and methods are refused", async () => {
    refused(await owner.get("/api/nothing"), 404);
    refused(await owner.get("/api/public/requests"), 405);
    refused(await owner.get("/api/admin/records/admin_users"), 404);
  });
  await s.stop();
});
