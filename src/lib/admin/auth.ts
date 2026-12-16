// Phase 6 — admin authentication.
// Passwords are hashed with scrypt; sessions are random opaque tokens stored as
// SHA-256 hashes in `admin_sessions` and sent as an httpOnly cookie.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { adminSessions, adminUsers } from "@/db/schema";

export const SESSION_COOKIE = "saras_admin";
const SESSION_DAYS = 7;

export type AdminUser = { id: number; email: string; name: string; role: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expected] = parts;
  const derived = scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expected, "hex");
  if (expectedBuf.length !== derived.length) return false;
  return timingSafeEqual(derived, expectedBuf);
}

/**
 * Creates the first administrator when the table is empty.
 *
 * Security: there is deliberately no built-in default password. Bootstrap only
 * runs when ADMIN_EMAIL and a strong ADMIN_PASSWORD (12+ characters) are present
 * in the environment. Otherwise no account is created and the login screen
 * explains how to finish setup.
 */
export async function ensureBootstrapAdmin(): Promise<{
  created: boolean;
  email: string;
  reason?: "no_credentials" | "weak_password" | "already_exists";
} | null> {
  try {
    const existing = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
    if (existing.length > 0) return null;

    const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? "";

    if (!email || !password) {
      return { created: false, email, reason: "no_credentials" };
    }
    if (password.length < 12) {
      return { created: false, email, reason: "weak_password" };
    }

    await db.insert(adminUsers).values({
      email,
      name: "SARAS Administrator",
      passwordHash: hashPassword(password),
      role: "super_admin",
    });
    return { created: true, email };
  } catch {
    return null;
  }
}

export async function login(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return { ok: false, error: "Enter your email and password." };

  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, normalized)).limit(1);
  if (!user || !user.isActive) return { ok: false, error: "Those credentials do not match an active account." };
  if (!verifyPassword(password, user.passwordHash)) return { ok: false, error: "Those credentials do not match an active account." };

  // Housekeeping: drop expired sessions.
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(adminSessions).values({ id: hashToken(token), userId: user.id, expiresAt });
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { ok: true };
}

export async function logout(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await db.delete(adminSessions).where(eq(adminSessions.id, hashToken(token)));
    } catch {
      /* ignore */
    }
  }
  store.delete(SESSION_COOKIE);
}

/** Returns the signed-in administrator, or null. Validates the session in the database. */
export async function getAdminUser(): Promise<AdminUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const [row] = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        name: adminUsers.name,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
        expiresAt: adminSessions.expiresAt,
      })
      .from(adminSessions)
      .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
      .where(eq(adminSessions.id, hashToken(token)))
      .limit(1);
    if (!row) return null;
    if (!row.isActive) return null;
    if (new Date(row.expiresAt).getTime() < Date.now()) return null;
    return { id: row.id, email: row.email, name: row.name, role: row.role };
  } catch {
    return null;
  }
}

/** Server-action / page guard: throws (redirects) when there is no session. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login");
  return user;
}
