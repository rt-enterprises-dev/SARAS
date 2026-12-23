// Super Admin sign-in. Ported from the earlier server version of SARAS and hardened:
// random session tokens are stored only as SHA-256 hashes and sent as an httpOnly cookie.
// Password hashing (bcrypt) runs inside PostgreSQL, because Cloudflare's free plan
// allows a request only 10 ms of its own processing time.
import { actor, audit, bad, email as parseEmail, HttpError, json, limit, randomToken, readJson, sha256, type Admin, type Ctx } from "./core";

const SESSION_HOURS = 8;
const IDLE_HOURS = 2;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const isHttps = (c: Ctx) => c.url.protocol === "https:";
const cookieName = (c: Ctx) => (isHttps(c) ? "__Host-saras_admin" : "saras_admin");
function cookie(c: Ctx, value: string, maxAge: number): Record<string, string> {
  if (c.previewMode && c.previewSession) {
    c.previewSession.set(value || null);
    return {};
  }
  return { "set-cookie": `${cookieName(c)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(c) ? "; Secure" : ""}` };
}

function readCookie(c: Ctx): string | null {
  const name = `${cookieName(c)}=`;
  const found = (c.req.headers.get("cookie") ?? "").split(";").map((s) => s.trim()).find((s) => s.startsWith(name));
  const token = (c.previewMode ? c.previewSession?.get() : found?.slice(name.length)) ?? "";
  return /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export function checkPassword(password: unknown): string {
  if (typeof password !== "string") throw bad("Enter a password.");
  if (password.length < 12) throw bad("Use at least 12 characters.");
  if (new TextEncoder().encode(password).length > 72) throw bad("Use at most 72 characters.");
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) throw bad("Use upper case letters, lower case letters and at least one number.");
  return password;
}

export async function currentAdmin(c: Ctx): Promise<Admin | null> {
  const token = readCookie(c);
  if (!token) return null;
  const id = await sha256(token);
  const [row] = await c.db.query(
    `SELECT u.id, u.email, u.name, s.last_seen_at FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.id = $1 AND u.is_active AND u.role = 'super_admin' AND s.expires_at > $2::timestamptz AND s.last_seen_at > $2::timestamptz - make_interval(hours => $3::int)`,
    [id, c.now.toISOString(), IDLE_HOURS],
  );
  if (!row) return null;
  if (c.now.getTime() - new Date(row.last_seen_at).getTime() > 5 * 60_000) await c.db.query("UPDATE admin_sessions SET last_seen_at = $2 WHERE id = $1", [id, c.now.toISOString()]);
  return { id: row.id, email: row.email, name: row.name, sessionId: id };
}

async function startSession(c: Ctx, userId: number): Promise<string> {
  const token = randomToken();
  await c.db.query("DELETE FROM admin_sessions WHERE expires_at < $1", [c.now.toISOString()]);
  await c.db.query("INSERT INTO admin_sessions (id, user_id, expires_at, last_seen_at, user_agent) VALUES ($1, $2, $3, $4, $5)", [
    await sha256(token),
    userId,
    new Date(c.now.getTime() + SESSION_HOURS * 3_600_000).toISOString(),
    c.now.toISOString(),
    (c.req.headers.get("user-agent") ?? "").slice(0, 200),
  ]);
  return token;
}

export async function login(c: Ctx): Promise<Response> {
  await limit(c, "login", c.ip, 20, 900);
  const body = await readJson(c.req, 4_000);
  const address = parseEmail(body.email, "Email", true) as string;
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  const wrong = new HttpError(401, "The email or password is not correct.");

  const [user] = await c.db.query("SELECT id, email, name, locked_until FROM admin_users WHERE email = $1 AND is_active AND role = 'super_admin'", [address]);
  if (!user) {
    // Do the same amount of work, so response time does not reveal which emails exist.
    await c.db.query("SELECT crypt($1, gen_salt('bf', 11))", [password || "x"]);
    throw wrong;
  }
  if (user.locked_until && new Date(user.locked_until) > c.now) {
    const minutes = Math.ceil((new Date(user.locked_until).getTime() - c.now.getTime()) / 60_000);
    throw new HttpError(429, `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
  const [check] = await c.db.query<{ ok: boolean }>("SELECT (password_hash LIKE '$2%' AND password_hash = crypt($2, CASE WHEN password_hash LIKE '$2%' THEN password_hash ELSE gen_salt('bf', 11) END)) AS ok FROM admin_users WHERE id = $1", [user.id, password]);
  if (!check?.ok) {
    const [after] = await c.db.query(
      `UPDATE admin_users SET failed_attempts = CASE WHEN failed_attempts + 1 >= $2::int THEN 0 ELSE failed_attempts + 1 END,
         locked_until = CASE WHEN failed_attempts + 1 >= $2::int THEN $3::timestamptz ELSE NULL END WHERE id = $1 RETURNING locked_until`,
      [user.id, MAX_FAILURES, new Date(c.now.getTime() + LOCK_MINUTES * 60_000).toISOString()],
    );
    await audit(c.db, { id: user.id, email: user.email }, { action: after.locked_until ? "auth.locked" : "auth.failed", entity: "admin", id: user.id, summary: after.locked_until ? `Sign-in locked for ${LOCK_MINUTES} minutes after repeated wrong passwords` : "Wrong password" });
    throw wrong;
  }

  await c.db.query("UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = $2 WHERE id = $1", [user.id, c.now.toISOString()]);
  const token = await startSession(c, user.id);
  await audit(c.db, { id: user.id, email: user.email }, { action: "auth.login", entity: "admin", id: user.id, summary: "Signed in" });
  return json({ email: user.email, name: user.name }, 200, cookie(c, token, SESSION_HOURS * 3600));
}

export async function logout(c: Ctx): Promise<Response> {
  if (c.admin) {
    await c.db.query("DELETE FROM admin_sessions WHERE id = $1", [c.admin.sessionId]);
    await audit(c.db, c.admin, { action: "auth.logout", entity: "admin", id: c.admin.id, summary: "Signed out" });
  }
  return json({ ok: true }, 200, cookie(c, "", 0));
}

export async function session(c: Ctx) {
  if (c.admin) return { signedIn: true, email: c.admin.email, name: c.admin.name, preview: Boolean(c.previewMode) };
  const [row] = await c.db.query<{ n: number }>("SELECT count(*)::int AS n FROM admin_users");
  // Outside the preview, the first admin is created with a command, never from the website.
  return { signedIn: false, needsSetup: row.n === 0, preview: Boolean(c.previewMode) };
}

export async function changePassword(c: Ctx): Promise<unknown> {
  const me = actor(c);
  await limit(c, "password", String(me.id), 10, 900);
  const body = await readJson(c.req, 4_000);
  const next = checkPassword(body.next);
  const [check] = await c.db.query<{ ok: boolean }>("SELECT password_hash = crypt($2, password_hash) AS ok FROM admin_users WHERE id = $1", [me.id, String(body.current ?? "").slice(0, 200)]);
  if (!check?.ok) throw bad("Your current password is not correct.");
  await c.db.tx(async (db) => {
    await db.query("UPDATE admin_users SET password_hash = crypt($2, gen_salt('bf', 11)), password_changed_at = $3, updated_at = $3 WHERE id = $1", [me.id, next, c.now.toISOString()]);
    await db.query("DELETE FROM admin_sessions WHERE user_id = $1 AND id <> $2", [me.id, me.sessionId]);
    await audit(db, me, { action: "auth.password_changed", entity: "admin", id: me.id, summary: "Password changed. Other sessions were signed out." });
  });
  return { ok: true };
}

/** Preview only: creates the demo admin inside the visitor's own browser database. */
export async function previewSetup(c: Ctx): Promise<Response> {
  if (!c.previewMode) throw new HttpError(404, "Not found.");
  const body = await readJson(c.req, 4_000);
  const address = parseEmail(body.email, "Email", true) as string;
  const password = checkPassword(body.password);
  const [user] = await c.db.query(
    "INSERT INTO admin_users (email, name, password_hash, role) SELECT $1, 'Super Admin', crypt($2, gen_salt('bf', 8)), 'super_admin' WHERE NOT EXISTS (SELECT 1 FROM admin_users) RETURNING id, email, name",
    [address, password],
  );
  if (!user) throw new HttpError(409, "An admin already exists. Sign in instead.");
  await audit(c.db, user as Admin, { action: "auth.created", entity: "admin", id: user.id, summary: "Preview admin created" });
  const token = await startSession(c, user.id);
  return json({ email: user.email, name: user.name }, 201, cookie(c, token, SESSION_HOURS * 3600));
}
