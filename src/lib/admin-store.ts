// SARAS Super Admin data layer (browser-side prototype : NOT a production backend).
//
// IMPORTANT SECURITY NOTE
//  This layer keeps records in the browser's localStorage. Anyone with access to the browser
//  profile can read or change it, so it is NOT acceptable for production security. Production
//  must run every write, file upload, audit entry, and authorization check on the Next.js
//  server against PostgreSQL (see docs/LAUNCH-READINESS-AND-COSTS.md and drizzle/0001_*.sql).
//  The password is stored only as a PBKDF2-SHA-256 hash; it is never logged or exported.
import {
  INITIAL_SITE_CONFIG,
  store,
  type CmsPageRow,
  type ConsultancyRow,
  type DegreeRow,
  type DisciplineRow,
  type DistrictRow,
  type ExamPaperRow,
  type ExamRow,
  type InstitutionRow,
  type InstitutionScoreRow,
  type LandingSectionRow,
  type ProgramRow,
  type ScholarshipRow,
  type ShortCourseRow,
  type StudyNoteRow,
  type UniversityRow,
  type VacancyRow,
} from "@/db/store";
import { BASE_CONSULTANCIES, BASE_INSTITUTIONS, BASE_UNIVERSITIES, BASE_VACANCIES } from "@/db/catalog-seed";
import { emptyAdminData, mergeAndMigrateAdminData } from "@/lib/admin-seed";
import { ALL_DISTRICTS } from "@/lib/nepal";
import {
  VERIFICATION_LABEL,
  emptyConsultancyEvidence,
  normalizePaymentStatus,
  type AdminCmsPage,
  type AdminData,
  type AdminDegree,
  type AdminDiscipline,
  type AdminExam,
  type AdminExamPaper,
  type AdminProgram,
  type AdminScholarship,
  type AdminScoreEntry,
  type AdminScoreRecord,
  type AdminShortCourse,
  type AdminStudyNote,
  type Advertiser,
  type Campaign,
  type CampaignStatus,
  type ConsultancyEvidence,
  type Enquiry,
  type Job,
  type LandingSectionOverride,
  type Listing,
  type OrgKind,
  type Package,
  type PaymentRecord,
  type PaymentStatus,
  type Placement,
  type Reservation,
  type VerificationStatus,
} from "@/lib/admin-types";
import { SCORE_CRITERIA } from "@/lib/scoring";
import { excerpt, imageSrc, safeHttpUrl } from "@/lib/site";

export * from "@/lib/admin-types";
import type {
  GalleryImage,
  InstitutionAccount,
  InstitutionAccountRole,
  InstitutionRegistrationRequest,
  InstitutionRegistrationStatus,
  MediaItem,
  ProfileSubmission,
  StaffRole,
  Subscription,
  SubscriptionHistoryEntry,
  SubscriptionPlan,
  SubscriptionPlanId,
  SubscriptionStatus,
} from "@/lib/admin-types";

/* ------------------------------------------------------------------ */
/* Keys, constants & helpers                                            */
/* ------------------------------------------------------------------ */
const DATA_KEY = "saras:admin:data:v1";
const AUTH_KEY = "saras:admin:auth:v1";
const SESSION_KEY = "saras:admin:session:v1";
const SESSION_MS = 8 * 60 * 60 * 1000;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;
const PBKDF2_ITER = 210000;

export const LIMITS = {
  creativeBytes: 350 * 1024,
  imageBytes: 350 * 1024,
  logoBytes: 150 * 1024,
  documentBytes: 1024 * 1024,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HTTP_RE = /^https?:\/\//i;
const HTTPS_RE = /^https:\/\//i;
const PHONE_RE = /^[+0-9 ()-]{6,20}$/;

function isValidResourceUrl(raw: string | undefined): boolean {
  if (!raw || !raw.trim()) return true;
  return Boolean(safeHttpUrl(raw.trim(), { allowRelative: true }));
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

const nowIso = () => new Date().toISOString();
export const todayStr = () => new Date().toISOString().slice(0, 10);

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const uid = (prefix: string) => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${rand}${Date.now().toString(36)}`;
};

function overlaps(a: { startDate: string; endDate: string }, b: { startDate: string; endDate: string }): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

function nextNumericId(rows: { id: number }[], floor = 1000): number {
  let max = floor;
  for (const r of rows) if (r.id >= max) max = r.id;
  return max + 1;
}

/* ------------------------------------------------------------------ */
/* Persistence & reactivity                                             */
/* ------------------------------------------------------------------ */
let cache: AdminData | null = null;
let storeVersion = 0;
const listeners = new Set<() => void>();

export function subscribeAdmin(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAdminVersion(): number {
  return storeVersion;
}

function notify() {
  storeVersion += 1;
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* ignore subscriber errors */
    }
  }
}

export function loadData(): AdminData {
  if (cache) return cache;
  const fresh = emptyAdminData();
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(DATA_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdminData>;
      cache = {
        ...fresh,
        ...parsed,
        placements: parsed.placements && parsed.placements.length ? parsed.placements : fresh.placements,
        categories: parsed.categories ?? fresh.categories,
      };
    } else {
      cache = fresh;
    }
  } catch {
    cache = fresh;
  }
  cache = mergeAndMigrateAdminData(cache);
  return cache;
}

export class StorageError extends Error {}

function persist(): void {
  if (!cache) return;
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(cache));
  } catch {
    throw new StorageError(
      "Browser storage is full or unavailable. Remove large images or payment proof uploads and try again. Production storage must use the server file store.",
    );
  }
}

const ROLE_LEVEL: Record<StaffRole, number> = {
  super_admin: 100,
  admin: 80,
  finance_manager: 65,
  content_manager: 60,
  institution_manager: 50,
  moderator: 40,
  support_staff: 40,
};

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrator",
  institution_manager: "Institution Manager",
  content_manager: "Content Manager",
  finance_manager: "Finance Manager",
  moderator: "Moderator",
  support_staff: "Support Staff",
};

/** Role required for an action: view=moderator, edit=content_manager, approve=admin, manage=super_admin. */
export function hasPermission(role: StaffRole | undefined, action: "view" | "edit" | "approve" | "manage"): boolean {
  const level = ROLE_LEVEL[role ?? "super_admin"];
  const required = { view: 40, edit: 60, approve: 80, manage: 100 }[action];
  return level >= required;
}

/** Domain-aware permission check for specialized staff roles. */
export function canPerformDomainAction(
  role: StaffRole | undefined,
  domain: "institutions" | "content" | "finance" | "support" | "system",
  action: "view" | "edit" | "approve" | "manage" = "edit",
): boolean {
  const r = role ?? "super_admin";
  if (r === "super_admin") return true;
  if (action === "manage" || domain === "system") return false;
  if (r === "admin") return true;
  if (action === "view") return true;
  if (domain === "institutions") return r === "institution_manager";
  if (domain === "content") return r === "content_manager";
  if (domain === "finance") return r === "finance_manager";
  if (domain === "support") return r === "moderator" || r === "support_staff";
  return false;
}

export function currentRole(): StaffRole {
  const session = getSession();
  if (!session) return "super_admin";
  const auth = readAuth();
  if (auth && timingSafeEqualStr(session.email.toLowerCase(), auth.email.toLowerCase())) return "super_admin";
  const account = loadData().staff.find((s) => s.email.toLowerCase() === session.email.toLowerCase());
  return account?.active ? account.role : "moderator";
}

export function requireRole(action: "view" | "edit" | "approve" | "manage"): void {
  if (!getSession()) throw new Error("Please sign in as Super Admin to continue.");
  if (!hasPermission(currentRole(), action)) throw new Error(`Your role cannot ${action} this content.`);
}

function commit(mutator: (d: AdminData) => void): void {
  if (!getSession()) {
    throw new Error("Please sign in as Super Admin to make changes.");
  }
  const d = loadData();
  const snapshot = JSON.stringify(d);
  try {
    mutator(d);
    persist();
  } catch (err) {
    cache = JSON.parse(snapshot) as AdminData;
    throw err;
  }
  syncPublicStore();
  notify();
}

export type Result = { ok: boolean; error?: string; id?: string | number };

function attempt(fn: () => string | number | void): Result {
  try {
    const id = fn();
    return id !== undefined ? { ok: true, id } : { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The action could not be completed." };
  }
}

export function exportAdminBackup(opts?: { includePersonalData?: boolean }): string {
  const d = loadData();
  const includePii = opts?.includePersonalData !== false;
  const sanitizedBase: AdminData = {
    ...d,
    staff: (d.staff ?? []).map((s) => ({ ...s, salt: null, hash: null, sessionToken: null })),
    institutionAccounts: includePii
      ? (d.institutionAccounts ?? []).map((a) => ({ ...a, salt: null, hash: null, inviteToken: null }))
      : [],
    registrationRequests: includePii
      ? (d.registrationRequests ?? []).map((r) => ({ ...r, salt: "", hash: "", evidenceDocDataUrl: null }))
      : [],
    profileSubmissions: includePii ? (d.profileSubmissions ?? []) : [],
  };
  const payload: AdminData = includePii
    ? sanitizedBase
    : {
        ...sanitizedBase,
        enquiries: [],
        payments: d.payments.map((p) => ({ ...p, paymentProofUrl: null, adminNotes: "" })),
        advertisers: d.advertisers.map((a) => ({ ...a, email: "", phone: "", contactName: "", notes: "" })),
        audit: [],
      };
  return JSON.stringify(
    {
      exportedAt: nowIso(),
      includesPersonalData: includePii,
      schemaNote: includePii
        ? "SARAS full administrative backup. Excludes authentication credentials and password hashes. Contains enquiries and payment records: store securely."
        : "SARAS catalogue backup. Excludes authentication credentials, password hashes, enquiries, registration requests, payment proof images, advertiser contacts, and audit logs.",
      data: payload,
    },
    null,
    2,
  );
}

/** Restores a previously exported SARAS JSON backup while preserving existing credential hashes. */
export function importAdminBackup(rawJson: string): Result {
  return attempt(() => {
    requireRole("manage");
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error("The selected file is not valid JSON.");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid backup file structure.");
    }
    const envelope = parsed as { data?: unknown; listings?: unknown };
    const candidate = (envelope.data && typeof envelope.data === "object" && !Array.isArray(envelope.data)
      ? envelope.data
      : envelope) as Partial<AdminData>;
    if (!Array.isArray(candidate.listings)) {
      throw new Error("Backup file does not contain a valid SARAS listings array.");
    }
    const existing = loadData();
    const prevStaffByEmail = new Map((existing.staff ?? []).map((s) => [s.email.toLowerCase(), s]));
    const prevAcctByEmail = new Map((existing.institutionAccounts ?? []).map((a) => [a.email.toLowerCase(), a]));
    const prevRegById = new Map((existing.registrationRequests ?? []).map((r) => [r.id, r]));

    const fresh = emptyAdminData();
    const merged: AdminData = mergeAndMigrateAdminData({
      ...fresh,
      ...candidate,
      placements: Array.isArray(candidate.placements) && candidate.placements.length ? candidate.placements : fresh.placements,
      categories: candidate.categories ?? fresh.categories,
    });

    merged.staff = (merged.staff ?? []).map((s) => {
      const prev = prevStaffByEmail.get(s.email.toLowerCase());
      return {
        ...s,
        salt: s.salt || prev?.salt || null,
        hash: s.hash || prev?.hash || null,
        iter: s.iter || prev?.iter || PBKDF2_ITER,
        sessionToken: prev?.sessionToken ?? null,
      };
    });
    merged.institutionAccounts = (merged.institutionAccounts ?? []).map((a) => {
      const prev = prevAcctByEmail.get(a.email.toLowerCase());
      return {
        ...a,
        salt: a.salt || prev?.salt || null,
        hash: a.hash || prev?.hash || null,
        iter: a.iter || prev?.iter || PBKDF2_ITER,
        inviteToken: a.inviteToken || prev?.inviteToken || null,
      };
    });
    merged.registrationRequests = (merged.registrationRequests ?? []).map((r) => {
      const prev = prevRegById.get(r.id);
      return {
        ...r,
        salt: r.salt || prev?.salt || "",
        hash: r.hash || prev?.hash || "",
        iter: r.iter || prev?.iter || PBKDF2_ITER,
        evidenceDocDataUrl: r.evidenceDocDataUrl || prev?.evidenceDocDataUrl || null,
      };
    });

    audit(merged, "backup.restored", "settings", `Restored backup (${merged.listings.length} organizations)`);
    cache = merged;
    persist();
    syncPublicStore();
    notify();
  });
}

/* ------------------------------------------------------------------ */
/* Audit                                                                */
/* ------------------------------------------------------------------ */
function currentActor(): string {
  return getSession()?.email ?? "system";
}

function audit(d: AdminData, action: string, entity: string, summary: string): void {
  d.audit.unshift({ at: nowIso(), actor: currentActor(), action, entity, summary });
  if (d.audit.length > 2000) d.audit.length = 2000;
}

/* ------------------------------------------------------------------ */
/* Super Admin authentication (browser prototype only)                  */
/* ------------------------------------------------------------------ */
type AuthRecord = { email: string; salt: string; hash: string; iter: number; createdAt: string; failed: number; lockedUntil: number; sessionToken?: string | null };

function b64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveHash(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter }, key, 256);
  return b64(bits);
}

function readAuth(): AuthRecord | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthRecord) : null;
  } catch {
    return null;
  }
}

export function hasSuperAdmin(): boolean {
  return readAuth() !== null;
}

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Use upper-case, lower-case and a number.";
  return null;
}

export async function createSuperAdmin(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (hasSuperAdmin()) return { ok: false, error: "A Super Admin account already exists." };
  const e = email.trim().toLowerCase();
  if (!EMAIL_RE.test(e)) return { ok: false, error: "Enter a valid email address." };
  const weak = validatePasswordStrength(password);
  if (weak) return { ok: false, error: weak };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(password, salt, PBKDF2_ITER);
  const rec: AuthRecord = { email: e, salt: b64(salt), hash, iter: PBKDF2_ITER, createdAt: nowIso(), failed: 0, lockedUntil: 0 };
  localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
  startSession(e);
  return { ok: true };
}

export async function login(email: string, password: string): Promise<{ ok: boolean; error?: string; lockedMinutes?: number }> {
  const rec = readAuth();
  if (!rec) return { ok: false, error: "No Super Admin account exists yet." };
  const now = Date.now();
  const e = email.trim().toLowerCase();
  const d = loadData();
  const staffAcct = (d.staff ?? []).find((s) => s.email.toLowerCase() === e);

  if (staffAcct && !timingSafeEqualStr(e, rec.email)) {
    if (!staffAcct.active) return { ok: false, error: "This staff account has been deactivated." };
    if ((staffAcct.lockedUntil ?? 0) > now) {
      return {
        ok: false,
        error: "Too many failed attempts. Try again later.",
        lockedMinutes: Math.ceil(((staffAcct.lockedUntil ?? 0) - now) / 60000),
      };
    }
    if (!staffAcct.salt || !staffAcct.hash) {
      return { ok: false, error: "No password has been set for this staff account yet. Ask the Super Admin to set a password." };
    }
    const staffHash = await deriveHash(password, unb64(staffAcct.salt), staffAcct.iter ?? PBKDF2_ITER);
    if (!timingSafeEqualStr(staffHash, staffAcct.hash)) {
      staffAcct.failed = (staffAcct.failed ?? 0) + 1;
      if (staffAcct.failed >= LOCK_AFTER) {
        staffAcct.failed = 0;
        staffAcct.lockedUntil = now + LOCK_MS;
      }
      audit(d, "staff.login_failed", "auth", `Failed staff sign-in (${e})`);
      try {
        persist();
      } catch {
        /* ignore */
      }
      return { ok: false, error: "Those credentials do not match this staff account." };
    }
    const token = b64(crypto.getRandomValues(new Uint8Array(32)));
    staffAcct.failed = 0;
    staffAcct.lockedUntil = 0;
    staffAcct.lastLoginAt = nowIso();
    staffAcct.sessionToken = token;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: staffAcct.email, token, expires: now + SESSION_MS, kind: "staff" }));
    audit(d, "staff.login", "auth", `${staffAcct.email} (${staffAcct.role}) signed in`);
    try {
      persist();
    } catch {
      /* ignore */
    }
    notify();
    return { ok: true };
  }

  if (rec.lockedUntil > now) {
    return { ok: false, error: "Too many failed attempts. Try again later.", lockedMinutes: Math.ceil((rec.lockedUntil - now) / 60000) };
  }
  const hash = await deriveHash(password, unb64(rec.salt), rec.iter);
  const match = timingSafeEqualStr(e, rec.email) && timingSafeEqualStr(hash, rec.hash);
  if (!match) {
    rec.failed += 1;
    if (rec.failed >= LOCK_AFTER) {
      rec.failed = 0;
      rec.lockedUntil = now + LOCK_MS;
    }
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    audit(d, "login.failed", "auth", `Failed sign-in attempt (${e || "blank email"})`);
    try {
      persist();
    } catch {
      /* ignore */
    }
    return { ok: false, error: "Those credentials do not match the Super Admin account." };
  }
  rec.failed = 0;
  rec.lockedUntil = 0;
  localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
  startSession(rec.email);
  return { ok: true };
}

export async function changePassword(current: string, next: string): Promise<{ ok: boolean; error?: string }> {
  const session = getSession();
  if (!session) return { ok: false, error: "Please sign in first." };
  const rec = readAuth();
  const weak = validatePasswordStrength(next);
  if (weak) return { ok: false, error: weak };

  if (rec && timingSafeEqualStr(session.email.toLowerCase(), rec.email.toLowerCase())) {
    const hash = await deriveHash(current, unb64(rec.salt), rec.iter);
    if (!timingSafeEqualStr(hash, rec.hash)) return { ok: false, error: "Current password is incorrect." };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const nextToken = b64(crypto.getRandomValues(new Uint8Array(32)));
    rec.salt = b64(salt);
    rec.hash = await deriveHash(next, salt, PBKDF2_ITER);
    rec.iter = PBKDF2_ITER;
    rec.sessionToken = nextToken;
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: rec.email, token: nextToken, expires: Date.now() + SESSION_MS }));
    commit((d) => audit(d, "password.changed", "auth", "Super Admin password changed"));
    return { ok: true };
  }

  const d = loadData();
  const staffAcct = (d.staff ?? []).find((s) => s.email.toLowerCase() === session.email.toLowerCase() && s.active);
  if (!staffAcct || !staffAcct.salt || !staffAcct.hash) return { ok: false, error: "Staff account not found." };
  const curHash = await deriveHash(current, unb64(staffAcct.salt), staffAcct.iter ?? PBKDF2_ITER);
  if (!timingSafeEqualStr(curHash, staffAcct.hash)) return { ok: false, error: "Current password is incorrect." };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const nextToken = b64(crypto.getRandomValues(new Uint8Array(32)));
  staffAcct.salt = b64(salt);
  staffAcct.hash = await deriveHash(next, salt, PBKDF2_ITER);
  staffAcct.iter = PBKDF2_ITER;
  staffAcct.sessionToken = nextToken;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: staffAcct.email, token: nextToken, expires: Date.now() + SESSION_MS, kind: "staff" }));
  audit(d, "staff.password_changed", "auth", `${staffAcct.email} changed password`);
  try {
    persist();
  } catch {
    return { ok: false, error: "Could not save new password." };
  }
  notify();
  return { ok: true };
}

function startSession(email: string) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32)));
  const rec = readAuth();
  if (rec) {
    rec.sessionToken = token;
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email, token, expires: Date.now() + SESSION_MS }));
  const d = loadData();
  audit(d, "login", "auth", "Super Admin signed in");
  try {
    persist();
  } catch {
    /* ignore */
  }
  notify();
}

export function getSession(): { email: string; expires: number; role?: StaffRole } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { email?: unknown; token?: unknown; expires?: unknown; kind?: unknown };
    if (
      typeof s.email !== "string" ||
      typeof s.token !== "string" ||
      typeof s.expires !== "number" ||
      !Number.isFinite(s.expires) ||
      s.expires < Date.now()
    ) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    const rec = readAuth();
    if (s.kind === "staff") {
      const staffAcct = (loadData().staff ?? []).find((st) => st.email.toLowerCase() === String(s.email).toLowerCase());
      if (!staffAcct || !staffAcct.active || !staffAcct.sessionToken || !timingSafeEqualStr(s.token, staffAcct.sessionToken)) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return { email: staffAcct.email, expires: s.expires, role: staffAcct.role };
    }
    if (
      !rec ||
      !rec.sessionToken ||
      !timingSafeEqualStr(s.email, rec.email) ||
      !timingSafeEqualStr(s.token, rec.sessionToken)
    ) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { email: s.email, expires: s.expires, role: "super_admin" };
  } catch {
    return null;
  }
}

export function logout(): void {
  const cur = getSession();
  const d = loadData();
  audit(d, "logout", "auth", `${cur?.email ?? "Administrator"} signed out`);
  if (cur) {
    const staffAcct = (d.staff ?? []).find((st) => st.email.toLowerCase() === cur.email.toLowerCase());
    if (staffAcct) staffAcct.sessionToken = null;
  }
  try {
    persist();
  } catch {
    /* ignore */
  }
  const rec = readAuth();
  if (rec && (!cur || timingSafeEqualStr(cur.email.toLowerCase(), rec.email.toLowerCase()))) {
    rec.sessionToken = null;
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    } catch {
      /* ignore */
    }
  }
  sessionStorage.removeItem(SESSION_KEY);
  notify();
}

export function lockoutState(): { failed: number; lockedUntil: number } {
  const r = readAuth();
  return { failed: r?.failed ?? 0, lockedUntil: r?.lockedUntil ?? 0 };
}

/* ------------------------------------------------------------------ */
/* Organization listings (Phase 1.1, 2.1, 2.2)                          */
/* ------------------------------------------------------------------ */
export type ListingInput = Omit<Listing, "id" | "num" | "slug" | "history" | "createdAt" | "updatedAt" | "verification"> & {
  slug?: string;
};

export function listListings(): Listing[] {
  return loadData().listings;
}

function starterNumericId(id: string, prefix: string): number | null {
  if (!id.startsWith(prefix)) return null;
  const n = Number.parseInt(id.slice(prefix.length), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function publicIdForListing(l: Listing): number {
  if (l.kind === "university") {
    return starterNumericId(l.id, "starter-university-") ?? BASE_UNIVERSITIES.find((r) => r.slug === l.slug)?.id ?? 100000 + l.num;
  }
  if (l.kind === "consultancy") {
    return starterNumericId(l.id, "starter-consultancy-") ?? BASE_CONSULTANCIES.find((r) => r.slug === l.slug)?.id ?? 100000 + l.num;
  }
  return starterNumericId(l.id, "starter-org-") ?? BASE_INSTITUTIONS.find((r) => r.slug === l.slug)?.id ?? 100000 + l.num;
}

function uniqueSlug(d: AdminData, base: string, selfId?: string): string {
  const root = slugify(base) || "listing";
  let slug = root;
  let n = 2;
  const taken = new Set([
    ...d.listings.filter((l) => l.id !== selfId).map((l) => l.slug),
    ...d.jobs.filter((j) => j.id !== selfId).map((j) => j.slug),
  ]);
  while (taken.has(slug)) slug = `${root}-${n++}`;
  return slug;
}

function validateListing(input: ListingInput): string | null {
  if (!input.name.trim()) return "Name is required.";
  if (input.district && !ALL_DISTRICTS.includes(input.district)) return "Choose a valid district.";
  if (input.website && !HTTP_RE.test(input.website)) return "Website must start with https:// or http://.";
  if (input.mapUrl && !HTTP_RE.test(input.mapUrl)) return "Map link must start with https://.";
  if (input.email && !EMAIL_RE.test(input.email)) return "Enter a valid email address.";
  if (
    input.establishedYear !== null &&
    (!Number.isInteger(input.establishedYear) || input.establishedYear < 1800 || input.establishedYear > new Date().getFullYear())
  ) {
    return "Established year is out of range.";
  }
  for (const p of input.phones) if (p && !PHONE_RE.test(p)) return `Phone number "${p}" is not valid.`;
  if (input.whatsapp && !PHONE_RE.test(input.whatsapp)) return "WhatsApp number is not valid.";
  return null;
}

export function saveListing(id: string | null, input: ListingInput): { ok: boolean; error?: string; id?: string } {
  const err = validateListing(input);
  if (err) return { ok: false, error: err };
  let outId = id ?? "";
  try {
    commit((d) => {
      const now = nowIso();
      if (id) {
        const cur = d.listings.find((l) => l.id === id);
        if (!cur) throw new Error("Listing not found.");
        const slug = input.slug ? uniqueSlug(d, input.slug, id) : cur.slug;
        const preservedCons = cur.consultancy;
        Object.assign(cur, input, {
          slug,
          updatedAt: now,
          universityIds: input.universityIds ?? cur.universityIds ?? [],
          degreeIds: input.degreeIds ?? cur.degreeIds ?? [],
          programIds: input.programIds ?? cur.programIds ?? [],
          consultancy: input.kind === "consultancy" ? (input.consultancy ?? preservedCons ?? emptyConsultancyEvidence()) : cur.consultancy,
        });
        cur.history.unshift({ at: now, actor: currentActor(), action: "edited", note: "Profile updated" });
        audit(d, "listing.updated", "listing", cur.name);
      } else {
        const slug = uniqueSlug(d, input.slug || input.name);
        const num = d.seq++;
        outId = uid("org");
        const listing: Listing = {
          ...input,
          id: outId,
          num,
          slug,
          universityIds: input.universityIds ?? [],
          degreeIds: input.degreeIds ?? [],
          programIds: input.programIds ?? [],
          consultancy: input.kind === "consultancy" ? (input.consultancy ?? emptyConsultancyEvidence()) : undefined,
          verification: {
            status: "unverified",
            source: "",
            sourceUrl: "",
            verifiedAt: null,
            lastReviewedAt: null,
            expiresAt: null,
            notes: "",
            documents: [],
          },
          history: [{ at: now, actor: currentActor(), action: "created", note: "Listing created" }],
          createdAt: now,
          updatedAt: now,
        };
        d.listings.unshift(listing);
        audit(d, "listing.created", "listing", listing.name);
      }
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
  return { ok: true, id: outId };
}

export function setListingRelationships(
  id: string,
  rels: { universityIds?: number[]; degreeIds?: number[]; programIds?: number[] },
): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      if (rels.universityIds !== undefined) l.universityIds = [...new Set(rels.universityIds.filter(Number.isFinite))];
      if (rels.degreeIds !== undefined) l.degreeIds = [...new Set(rels.degreeIds.filter(Number.isFinite))];
      if (rels.programIds !== undefined) l.programIds = [...new Set(rels.programIds.filter(Number.isFinite))];
      l.updatedAt = nowIso();
      l.history.unshift({
        at: l.updatedAt,
        actor: currentActor(),
        action: "relationships.updated",
        note: `Academic links updated (${l.universityIds?.length ?? 0} universities, ${l.degreeIds?.length ?? 0} degrees, ${l.programIds?.length ?? 0} programmes)`,
      });
      audit(d, "listing.relationships", "listing", l.name);
    }),
  );
}

export function setListingStatus(id: string, status: Listing["status"]): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      l.status = status;
      l.updatedAt = nowIso();
      l.history.unshift({ at: l.updatedAt, actor: currentActor(), action: `status:${status}`, note: `Listing ${status}` });
      audit(d, `listing.${status}`, "listing", l.name);
    }),
  );
}

export function bulkSetListingStatus(ids: string[], status: Listing["status"]): Result {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (uniqueIds.length === 0) return { ok: false, error: "Select at least one institution first." };
  return attempt(() =>
    requireRole("edit") ?? commit((d) => {
      const now = nowIso();
      let updated = 0;
      for (const id of uniqueIds) {
        const l = d.listings.find((x) => x.id === id);
        if (!l || l.status === status) continue;
        l.status = status;
        l.updatedAt = now;
        l.history.unshift({ at: now, actor: currentActor(), action: `status:${status}`, note: `Bulk status set to ${status}` });
        updated += 1;
      }
      if (updated === 0) throw new Error("Selected records already have that status.");
      audit(d, `listing.bulk_${status}`, "listing", `${updated} organization(s) set to ${status}`);
    }),
  );
}

export function setFeatured(id: string, featured: boolean): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      l.featured = featured;
      l.updatedAt = nowIso();
      l.history.unshift({
        at: l.updatedAt,
        actor: currentActor(),
        action: featured ? "featured" : "unfeatured",
        note: featured ? "Featured directory highlight enabled (does not alter verification or scores)" : "Featured highlight removed",
      });
      audit(d, featured ? "listing.featured" : "listing.unfeatured", "listing", l.name);
    }),
  );
}

export function setVerification(
  id: string,
  status: VerificationStatus,
  details: { source?: string; sourceUrl?: string; expiresAt?: string | null; lastReviewedAt?: string | null; notes?: string },
): { ok: boolean; error?: string } {
  const existing = loadData().listings.find((l) => l.id === id);
  const sourceVal = (details.source ?? existing?.verification.source ?? "").trim();
  const notesVal = (details.notes ?? "").trim();
  const sourceUrlVal = (details.sourceUrl ?? existing?.verification.sourceUrl ?? "").trim();

  if (sourceUrlVal && !HTTP_RE.test(sourceUrlVal)) {
    return { ok: false, error: "Source URL must start with https:// or http://." };
  }
  if (status === "verified" && !sourceVal) {
    return { ok: false, error: "Verification requires a source (for example: official letter, registration certificate, website confirmation)." };
  }
  if (status === "verified" && !(existing?.verification.documents.length) && !notesVal) {
    return { ok: false, error: "Attach at least one supporting document or add verification notes before verifying." };
  }
  try {
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      const now = nowIso();
      l.verification = {
        ...l.verification,
        status,
        source: details.source !== undefined ? details.source.trim() : l.verification.source,
        sourceUrl: details.sourceUrl !== undefined ? details.sourceUrl.trim() : (l.verification.sourceUrl ?? ""),
        notes: details.notes !== undefined ? details.notes.trim() : l.verification.notes,
        verifiedAt: status === "verified" ? now : l.verification.verifiedAt,
        lastReviewedAt: details.lastReviewedAt !== undefined ? details.lastReviewedAt : now,
        expiresAt: details.expiresAt !== undefined ? details.expiresAt : l.verification.expiresAt,
      };
      l.updatedAt = now;
      l.history.unshift({
        at: now,
        actor: currentActor(),
        action: `verification:${status}`,
        note: `${VERIFICATION_LABEL[status]}${sourceVal ? ` · source: ${sourceVal}` : ""}${notesVal ? ` · ${notesVal}` : ""}`,
      });
      audit(d, `verification.${status}`, "listing", l.name);
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not update verification." };
  }
  return { ok: true };
}

export function addDocument(id: string, name: string, dataUrl: string, kind = "Supporting document", note = ""): { ok: boolean; error?: string } {
  if (!name.trim()) return { ok: false, error: "Document name is required." };
  if (dataUrl.length > LIMITS.documentBytes * 1.37) return { ok: false, error: "Document is larger than 1 MB." };
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      l.verification.documents.push({ name: name.trim(), kind: kind.trim() || undefined, note: note.trim() || undefined, addedAt: nowIso() });
      l.history.unshift({ at: nowIso(), actor: currentActor(), action: "document", note: `Supporting document recorded: ${name.trim()}` });
      audit(d, "verification.document", "listing", `${l.name}: ${name.trim()}`);
    }),
  );
}

export function saveConsultancyEvidence(
  id: string,
  patch: Partial<Omit<ConsultancyEvidence, "representations" | "licenceVerifiedAt">>,
): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l) throw new Error("Listing not found.");
      if (l.kind !== "consultancy") throw new Error("Consultancy evidence applies only to study-abroad consultancies.");
      const cur = l.consultancy ?? emptyConsultancyEvidence();
      const next: ConsultancyEvidence = {
        ...cur,
        ...patch,
        registrationNumber: (patch.registrationNumber ?? cur.registrationNumber).trim(),
        licenceNumber: (patch.licenceNumber ?? cur.licenceNumber).trim(),
        licenceAuthority: (patch.licenceAuthority ?? cur.licenceAuthority).trim(),
        licenceNote: (patch.licenceNote ?? cur.licenceNote).trim(),
        licenceValidUntil: patch.licenceValidUntil !== undefined ? patch.licenceValidUntil : cur.licenceValidUntil,
        destinations: patch.destinations ? patch.destinations.map((s) => s.trim()).filter(Boolean) : cur.destinations,
        licenceVerified: patch.licenceVerified ?? cur.licenceVerified,
        licenceVerifiedAt: cur.licenceVerifiedAt,
      };
      if (next.licenceVerified) {
        if (!next.licenceNumber || !next.licenceAuthority) {
          throw new Error("A licence cannot be marked verified without both the licence number and issuing authority.");
        }
        if (!next.licenceNote && l.verification.documents.length === 0) {
          throw new Error("Record a supporting licence document or reviewer note before marking the licence verified.");
        }
        if (!cur.licenceVerified) next.licenceVerifiedAt = nowIso();
      } else {
        next.licenceVerifiedAt = null;
      }
      l.consultancy = next;
      l.verification.lastReviewedAt = nowIso();
      l.updatedAt = nowIso();
      l.history.unshift({
        at: l.updatedAt,
        actor: currentActor(),
        action: next.licenceVerified ? "consultancy.licence_verified" : "consultancy.evidence_updated",
        note: `Consultancy registration/licence record updated (${next.licenceVerified ? "licence verified" : "licence not verified"})`,
      });
      audit(d, "consultancy.evidence", "listing", l.name);
    }),
  );
}

export function addConsultancyRepresentation(
  id: string,
  input: { universityName: string; country: string; claimSource: string; evidenceNote: string },
): Result {
  if (!input.universityName.trim()) return { ok: false, error: "University name is required." };
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l || l.kind !== "consultancy") throw new Error("Consultancy not found.");
      const cur = l.consultancy ?? emptyConsultancyEvidence();
      cur.representations.push({
        id: uid("rep"),
        universityName: input.universityName.trim(),
        country: input.country.trim(),
        claimSource: input.claimSource.trim() || "Consultancy-provided claim",
        evidenceNote: input.evidenceNote.trim(),
        verified: false,
        checkedAt: null,
      });
      l.consultancy = cur;
      l.updatedAt = nowIso();
      audit(d, "consultancy.rep_added", "listing", `${l.name}: ${input.universityName.trim()}`);
    }),
  );
}

export function setConsultancyRepresentationVerified(id: string, repId: string, verified: boolean, evidenceNote?: string): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l?.consultancy) throw new Error("Consultancy not found.");
      const rep = l.consultancy.representations.find((r) => r.id === repId);
      if (!rep) throw new Error("Representation claim not found.");
      const note = (evidenceNote ?? rep.evidenceNote).trim();
      if (verified && !note && l.verification.documents.length === 0) {
        throw new Error("Record evidence notes or a supporting document before marking university representation verified.");
      }
      rep.evidenceNote = note;
      rep.verified = verified;
      rep.checkedAt = nowIso();
      l.updatedAt = nowIso();
      audit(d, verified ? "consultancy.rep_verified" : "consultancy.rep_unverified", "listing", `${l.name}: ${rep.universityName}`);
    }),
  );
}

export function removeConsultancyRepresentation(id: string, repId: string): Result {
  return attempt(() =>
    commit((d) => {
      const l = d.listings.find((x) => x.id === id);
      if (!l?.consultancy) throw new Error("Consultancy not found.");
      l.consultancy.representations = l.consultancy.representations.filter((r) => r.id !== repId);
      l.updatedAt = nowIso();
      audit(d, "consultancy.rep_removed", "listing", l.name);
    }),
  );
}

export function getConsultancyEvidence(slug: string): ConsultancyEvidence | null {
  return loadData().listings.find((l) => l.kind === "consultancy" && l.slug === slug)?.consultancy ?? null;
}

export function getListingVerificationMeta(slug: string) {
  const l = loadData().listings.find((x) => x.slug === slug);
  if (!l) return null;
  return {
    verification: l.verification,
    featured: l.featured || institutionPlanLimits(l.id).featuredPlacement,
    whatsapp: l.whatsapp,
    email: l.email,
    studentSupport: l.studentSupport ?? "",
  };
}

/* ------------------------------------------------------------------ */
/* 7-criterion objective institutional scores (Phase 2.3)               */
/* ------------------------------------------------------------------ */
export function saveObjectiveScore(
  entityType: "institution" | "university",
  entityId: number,
  criteria: Record<string, AdminScoreEntry>,
): Result {
  return attempt(() =>
    commit((d) => {
      let weightedSum = 0;
      let weightTotal = 0;
      let verifiedCount = 0;
      const clean: Record<string, AdminScoreEntry> = {};

      for (const c of SCORE_CRITERIA) {
        const entry = criteria[c.key] ?? { score: null, verified: false, note: "", source: "" };
        const score = entry.score === null || Number.isNaN(Number(entry.score)) ? null : Math.max(0, Math.min(100, Math.round(Number(entry.score))));
        const verified = Boolean(entry.verified);
        const source = (entry.source ?? "").trim();
        const note = (entry.note ?? "").trim();
        if (verified) {
          if (score === null) throw new Error(`Enter a score (0–100) for "${c.label}" before marking it verified.`);
          if (!source) throw new Error(`Enter a source for "${c.label}" before marking it verified.`);
          weightedSum += score * c.weight;
          weightTotal += c.weight;
          verifiedCount += 1;
        }
        clean[c.key] = { score, verified, note, source };
      }

      const overallScore = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : null;
      const now = nowIso();
      const idx = d.scores.findIndex((s) => s.entityType === entityType && s.entityId === entityId);
      const rec: AdminScoreRecord = {
        entityType,
        entityId,
        criteria: clean,
        overallScore,
        verifiedCriteriaCount: verifiedCount,
        lastVerifiedAt: verifiedCount > 0 ? now : null,
      };
      if (idx >= 0) d.scores[idx] = rec;
      else d.scores.push(rec);
      audit(d, "score.updated", "score", `${entityType}#${entityId}: ${verifiedCount}/7 verified (${overallScore ?? "pending"})`);
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Academic catalogue (Phase 1.2)                                       */
/* ------------------------------------------------------------------ */
export function saveDiscipline(id: number | null, input: Omit<AdminDiscipline, "id" | "slug"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Discipline title is required." };
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const slug = slugify(input.slug || input.title) || "discipline";
      if (d.disciplines.some((x) => x.slug === slug && x.id !== id)) throw new Error("A discipline with this slug already exists.");
      if (id !== null) {
        const cur = d.disciplines.find((x) => x.id === id);
        if (!cur) throw new Error("Discipline not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), slug });
        audit(d, "discipline.updated", "discipline", cur.title);
      } else {
        outId = nextNumericId(d.disciplines, 50);
        d.disciplines.push({ ...input, id: outId, title: input.title.trim(), slug });
        audit(d, "discipline.created", "discipline", input.title.trim());
      }
    });
    return outId;
  });
}

export function deleteDiscipline(id: number): Result {
  return attempt(() =>
    commit((d) => {
      const cur = d.disciplines.find((x) => x.id === id);
      if (!cur) throw new Error("Discipline not found.");
      const linked = d.degrees.filter((deg) => deg.disciplineIds.includes(id));
      if (linked.length > 0) throw new Error(`Cannot delete: ${linked.length} degree(s) are still linked to "${cur.title}".`);
      d.disciplines = d.disciplines.filter((x) => x.id !== id);
      audit(d, "discipline.deleted", "discipline", cur.title);
    }),
  );
}

export function saveDegree(id: number | null, input: Omit<AdminDegree, "id" | "slug"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Degree title is required." };
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const slug = slugify(input.slug || input.title) || "degree";
      if (d.degrees.some((x) => x.slug === slug && x.id !== id)) throw new Error("A degree with this slug already exists.");
      const disciplineIds = [...new Set(input.disciplineIds.filter(Number.isFinite))];
      if (id !== null) {
        const cur = d.degrees.find((x) => x.id === id);
        if (!cur) throw new Error("Degree not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), shortName: input.shortName.trim(), slug, disciplineIds });
        audit(d, "degree.updated", "degree", cur.title);
      } else {
        outId = nextNumericId(d.degrees, 200);
        d.degrees.push({ ...input, id: outId, title: input.title.trim(), shortName: input.shortName.trim(), slug, disciplineIds });
        audit(d, "degree.created", "degree", input.title.trim());
      }
    });
    return outId;
  });
}

export function deleteDegree(id: number): Result {
  return attempt(() =>
    commit((d) => {
      const cur = d.degrees.find((x) => x.id === id);
      if (!cur) throw new Error("Degree not found.");
      const usedByOrgs = d.listings.filter((l) => (l.degreeIds ?? []).includes(id)).length;
      if (usedByOrgs > 0) throw new Error(`Cannot delete: ${usedByOrgs} college(s) are still linked to "${cur.title}".`);
      d.degrees = d.degrees.filter((x) => x.id !== id);
      for (const p of d.programs) p.degreeIds = p.degreeIds.filter((x) => x !== id);
      audit(d, "degree.deleted", "degree", cur.title);
    }),
  );
}

export function saveProgram(id: number | null, input: Omit<AdminProgram, "id" | "slug"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Programme title is required." };
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const slug = slugify(input.slug || `${input.title}-program`) || "program";
      if (d.programs.some((x) => x.slug === slug && x.id !== id)) throw new Error("A programme with this slug already exists.");
      const degreeIds = [...new Set(input.degreeIds.filter(Number.isFinite))];
      const universityIds = [...new Set(input.universityIds.filter(Number.isFinite))];
      if (id !== null) {
        const cur = d.programs.find((x) => x.id === id);
        if (!cur) throw new Error("Programme not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), code: input.code.trim(), slug, degreeIds, universityIds });
        audit(d, "program.updated", "program", cur.title);
      } else {
        outId = nextNumericId(d.programs, 300);
        d.programs.push({ ...input, id: outId, title: input.title.trim(), code: input.code.trim(), slug, degreeIds, universityIds });
        audit(d, "program.created", "program", input.title.trim());
      }
    });
    return outId;
  });
}

export function deleteProgram(id: number): Result {
  return attempt(() =>
    commit((d) => {
      const cur = d.programs.find((x) => x.id === id);
      if (!cur) throw new Error("Programme not found.");
      d.programs = d.programs.filter((x) => x.id !== id);
      for (const l of d.listings) if (l.programIds) l.programIds = l.programIds.filter((x) => x !== id);
      audit(d, "program.deleted", "program", cur.title);
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Academic resources (Phase 1.3 : source & review gates)               */
/* ------------------------------------------------------------------ */
export function setSubjects(items: string[]): Result {
  const clean = [...new Set(items.map((s) => s.trim()).filter(Boolean))].sort();
  return attempt(() =>
    commit((d) => {
      d.subjects = clean;
      audit(d, "subjects.updated", "resource", `${clean.length} subjects`);
    }),
  );
}

export function saveStudyNote(id: number | null, input: Omit<AdminStudyNote, "id" | "slug" | "updatedAt" | "isVerified"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Note title is required." };
  if (!input.subject.trim()) return { ok: false, error: "Subject is required." };
  if (input.sourceUrl && !HTTP_RE.test(input.sourceUrl)) return { ok: false, error: "Source URL must start with https:// or http://." };
  if (!isValidResourceUrl(input.pdfUrl)) return { ok: false, error: "PDF URL must be a valid https:// link or local / path." };
  if (input.status === "published") {
    if (!input.sourceReference.trim()) return { ok: false, error: "A curriculum or source reference is required before publishing." };
    if (input.reviewStatus === "draft") return { ok: false, error: "Set review status to 'Pending review' or 'Reviewed' before publishing." };
  }
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.studyNotes.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "note" : existing?.slug ?? (slugify(input.title) || "note");
      if (d.studyNotes.some((x) => x.slug === slug && x.id !== id)) throw new Error("A note with this slug already exists.");
      const isVerified = input.reviewStatus === "reviewed";
      const record: Omit<AdminStudyNote, "id"> = {
        ...input,
        title: input.title.trim(),
        subject: input.subject.trim(),
        sourceReference: input.sourceReference.trim(),
        sourceUrl: input.sourceUrl.trim(),
        reviewerName: isVerified ? input.reviewerName.trim() : "",
        slug,
        isVerified,
        updatedAt: nowIso(),
      };
      if (id !== null) {
        const cur = d.studyNotes.find((x) => x.id === id);
        if (!cur) throw new Error("Note not found.");
        Object.assign(cur, record);
        audit(d, "note.updated", "resource", cur.title);
      } else {
        outId = nextNumericId(d.studyNotes, 400);
        d.studyNotes.unshift({ ...record, id: outId });
        audit(d, "note.created", "resource", record.title);
      }
      if (!d.subjects.includes(record.subject)) d.subjects = [...d.subjects, record.subject].sort();
    });
    return outId;
  });
}

export function saveExamPaper(id: number | null, input: Omit<AdminExamPaper, "id" | "slug" | "updatedAt"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Paper title is required." };
  if (!input.subject.trim()) return { ok: false, error: "Subject is required." };
  if (!input.examYear || input.examYear < 1990 || input.examYear > 2100) return { ok: false, error: "Enter a valid examination year (AD)." };
  if (!input.sourceName.trim()) return { ok: false, error: "Source name is required for every examination paper or model set." };
  if (input.sourceUrl && !HTTP_RE.test(input.sourceUrl)) return { ok: false, error: "Source URL must start with https:// or http://." };
  if (!isValidResourceUrl(input.pdfUrl)) return { ok: false, error: "Paper PDF URL must be a valid https:// link or local / path." };
  if (!isValidResourceUrl(input.solutionPdfUrl)) return { ok: false, error: "Solution PDF URL must be a valid https:// link or local / path." };
  if (input.paperKind === "past_paper" && input.status === "published") {
    if (!input.authenticityVerified) {
      return { ok: false, error: "Authentic past examination papers cannot be published until authenticity is explicitly confirmed." };
    }
    if (!input.verificationNote.trim()) {
      return { ok: false, error: "Record a verification note explaining how this past paper's authenticity and year were confirmed." };
    }
  }
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.examPapers.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "paper" : existing?.slug ?? (slugify(input.title) || "paper");
      if (d.examPapers.some((x) => x.slug === slug && x.id !== id)) throw new Error("A paper with this slug already exists.");
      const authenticityVerified = input.paperKind === "past_paper" ? Boolean(input.authenticityVerified) : false;
      const record: Omit<AdminExamPaper, "id"> = {
        ...input,
        title: input.title.trim(),
        subject: input.subject.trim(),
        sourceName: input.sourceName.trim(),
        sourceUrl: input.sourceUrl.trim(),
        verificationNote: input.verificationNote.trim(),
        authenticityVerified,
        slug,
        updatedAt: nowIso(),
      };
      if (id !== null) {
        const cur = d.examPapers.find((x) => x.id === id);
        if (!cur) throw new Error("Paper not found.");
        Object.assign(cur, record);
        audit(d, "paper.updated", "resource", `${cur.title} (${cur.paperKind})`);
      } else {
        outId = nextNumericId(d.examPapers, 400);
        d.examPapers.unshift({ ...record, id: outId });
        audit(d, "paper.created", "resource", `${record.title} (${record.paperKind})`);
      }
      if (!d.subjects.includes(record.subject)) d.subjects = [...d.subjects, record.subject].sort();
    });
    return outId;
  });
}

export function saveScholarship(id: number | null, input: Omit<AdminScholarship, "id" | "slug"> & { slug?: string }): Result {
  if (!input.name.trim()) return { ok: false, error: "Scholarship name is required." };
  if (input.sourceUrl && !HTTP_RE.test(input.sourceUrl)) return { ok: false, error: "Source URL must start with https://." };
  if (input.status === "published") {
    if (!input.sourceReference.trim()) return { ok: false, error: "Record the official notice or source before publishing a scholarship." };
    if (input.reviewStatus === "draft") return { ok: false, error: "Set review status to 'Pending review' or 'Reviewed' before publishing." };
  }
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.scholarships.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "scholarship" : existing?.slug ?? (slugify(input.name) || "scholarship");
      if (d.scholarships.some((x) => x.slug === slug && x.id !== id)) throw new Error("A scholarship with this slug already exists.");
      if (id !== null) {
        const cur = d.scholarships.find((x) => x.id === id);
        if (!cur) throw new Error("Scholarship not found.");
        Object.assign(cur, { ...input, name: input.name.trim(), slug });
        audit(d, "scholarship.updated", "resource", cur.name);
      } else {
        outId = nextNumericId(d.scholarships, 200);
        d.scholarships.unshift({ ...input, id: outId, name: input.name.trim(), slug });
        audit(d, "scholarship.created", "resource", input.name.trim());
      }
    });
    return outId;
  });
}

export function saveExam(id: number | null, input: Omit<AdminExam, "id" | "slug"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Examination title is required." };
  if (input.sourceUrl && !HTTP_RE.test(input.sourceUrl)) return { ok: false, error: "Source URL must start with https://." };
  if (input.status === "published") {
    if (!input.sourceReference.trim()) return { ok: false, error: "Record the conducting body notice or source before publishing an examination." };
    if (input.reviewStatus === "draft") return { ok: false, error: "Set review status to 'Pending review' or 'Reviewed' before publishing." };
  }
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.exams.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "exam" : existing?.slug ?? (slugify(input.title) || "exam");
      if (d.exams.some((x) => x.slug === slug && x.id !== id)) throw new Error("An examination with this slug already exists.");
      if (id !== null) {
        const cur = d.exams.find((x) => x.id === id);
        if (!cur) throw new Error("Examination not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), slug });
        audit(d, "exam.updated", "resource", cur.title);
      } else {
        outId = nextNumericId(d.exams, 200);
        d.exams.unshift({ ...input, id: outId, title: input.title.trim(), slug });
        audit(d, "exam.created", "resource", input.title.trim());
      }
    });
    return outId;
  });
}

export function saveShortCourse(id: number | null, input: Omit<AdminShortCourse, "id" | "slug"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Course title is required." };
  if (input.status === "published") {
    if (!input.sourceReference.trim()) {
      return { ok: false, error: "Record a provider or editorial source before publishing a short course." };
    }
    if (input.reviewStatus === "draft") {
      return { ok: false, error: "Set review status to 'Pending review' or 'Reviewed' before publishing." };
    }
  }
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.shortCourses.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "course" : existing?.slug ?? (slugify(input.title) || "course");
      if (d.shortCourses.some((x) => x.slug === slug && x.id !== id)) throw new Error("A short course with this slug already exists.");
      if (id !== null) {
        const cur = d.shortCourses.find((x) => x.id === id);
        if (!cur) throw new Error("Short course not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), slug });
        audit(d, "short_course.updated", "resource", cur.title);
      } else {
        outId = nextNumericId(d.shortCourses, 200);
        d.shortCourses.unshift({ ...input, id: outId, title: input.title.trim(), slug });
        audit(d, "short_course.created", "resource", input.title.trim());
      }
    });
    return outId;
  });
}

/* ------------------------------------------------------------------ */
/* Institution accounts, subscriptions and profile submissions            */
const INSTITUTION_SESSION_KEY = "saras:institution:session:v1";
const INSTITUTION_SESSION_MS = 8 * 60 * 60 * 1000;
const INVITATION_MS = 48 * 60 * 60 * 1000;

export type InstitutionSession = { email: string; accountId: string; institutionId: string; expires: number };

function readInstitutionSession(): InstitutionSession | null {
  try {
    const raw = sessionStorage.getItem(INSTITUTION_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InstitutionSession;
    const account = (loadData().institutionAccounts ?? []).find((item) => item.id === parsed.accountId);
    if (
      !parsed?.expires || parsed.expires < Date.now() || !account || account.status !== "active" ||
      account.institutionId !== parsed.institutionId || account.email !== parsed.email
    ) {
      sessionStorage.removeItem(INSTITUTION_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeInstitutionSession(session: InstitutionSession | null): void {
  try {
    if (session) sessionStorage.setItem(INSTITUTION_SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(INSTITUTION_SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function getInstitutionSession(): InstitutionSession | null {
  return readInstitutionSession();
}

export function listInstitutionAccounts(): InstitutionAccount[] {
  return loadData().institutionAccounts ?? [];
}

/** Accounts that may act for a given institution (active, not revoked). */
export function accountsForInstitution(institutionId: string): InstitutionAccount[] {
  return listInstitutionAccounts().filter((a) => a.institutionId === institutionId && a.status === "active");
}

export async function inviteInstitutionAccount(input: {
  institutionId: string;
  email: string;
  role: InstitutionAccountRole;
}): Promise<{ ok: boolean; error?: string; token?: string; email?: string }> {
  try {
    requireRole("manage");
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Administrator access required." };
  }
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid official email address." };
  const d = loadData();
  const listing = d.listings.find((l) => l.id === input.institutionId);
  if (!listing || !["college", "school", "preschool", "university"].includes(listing.kind)) {
    return { ok: false, error: "Choose a college, school, preschool or university." };
  }
  if (input.role !== "owner" && input.role !== "manager") return { ok: false, error: "Choose an account role." };
  if (!d.institutionAccounts) d.institutionAccounts = [];
  const existing = d.institutionAccounts.find((a) => a.email === email);
  const canReinvite = existing && (existing.status === "revoked" ||
    (existing.status === "invited" && (!existing.inviteExpiresAt || Date.parse(existing.inviteExpiresAt) < Date.now())));
  if (existing && !canReinvite) {
    return { ok: false, error: "This email already has an account or a pending invitation." };
  }
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  const account: InstitutionAccount = {
    id: existing?.id ?? uid("acct"),
    institutionId: input.institutionId,
    email,
    role: input.role,
    status: "invited",
    inviteToken: token,
    invitedAt: nowIso(),
    inviteExpiresAt: new Date(Date.now() + INVITATION_MS).toISOString(),
    activatedAt: null,
    lastLoginAt: null,
    salt: null,
    hash: null,
    iter: 0,
  };
  const previous = existing ? { ...existing } : null;
  if (existing) Object.assign(existing, account);
  else d.institutionAccounts.push(account);
  audit(d, canReinvite ? "institution.reinvited" : "institution.invited", "institution_account", `${email} for ${listing.name}`);
  try {
    persist();
  } catch {
    if (existing && previous) Object.assign(existing, previous);
    else d.institutionAccounts.pop();
    d.audit.shift();
    return { ok: false, error: "Could not save the invitation. Browser storage may be full." };
  }
  notify();
  return { ok: true, token, email };
}

export async function activateInstitutionAccount(token: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const d = loadData();
  const account = (d.institutionAccounts ?? []).find((a) => a.inviteToken && a.inviteToken === token);
  if (!account) return { ok: false, error: "This invitation link is not valid. Ask the SARAS administrator to resend it." };
  if (account.status !== "invited") return { ok: false, error: "This invitation is no longer available. Contact SARAS." };
  if (Date.parse(account.inviteExpiresAt ?? new Date(Date.parse(account.invitedAt) + INVITATION_MS).toISOString()) < Date.now()) {
    return { ok: false, error: "This invitation expired. Ask SARAS for a new one." };
  }
  const weak = validatePasswordStrength(password);
  if (weak) return { ok: false, error: weak };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(password, salt, PBKDF2_ITER);
  const previous = { ...account };
  account.salt = b64(salt);
  account.hash = hash;
  account.iter = PBKDF2_ITER;
  account.status = "active";
  account.activatedAt = nowIso();
  account.inviteToken = null;
  audit(d, "institution.activated", "institution_account", account.email);
  try {
    persist();
  } catch {
    Object.assign(account, previous);
    d.audit.shift();
    return { ok: false, error: "Could not save the account. Browser storage may be full." };
  }
  notify();
  startInstitutionSession(account);
  return { ok: true };
}

export async function institutionLogin(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const d = loadData();
  const account = (d.institutionAccounts ?? []).find((a) => a.email === email.trim().toLowerCase());
  if (!account) return { ok: false, error: "No institution account uses this email address." };
  if (account.status === "revoked") return { ok: false, error: "This account has been revoked by the SARAS administrator." };
  if (account.status === "suspended") return { ok: false, error: "This account is suspended. Contact the SARAS administrator." };
  if (account.status === "invited") return { ok: false, error: "This invitation has not been activated yet. Use the setup link sent to your email." };
  if (!account.salt || !account.hash) return { ok: false, error: "This account has no password set. Ask the administrator to resend the invitation." };
  const hash = await deriveHash(password, unb64(account.salt), account.iter);
  if (!timingSafeEqualStr(hash, account.hash)) return { ok: false, error: "The password is not correct." };
  const previousLogin = account.lastLoginAt;
  account.lastLoginAt = nowIso();
  audit(d, "institution.login", "institution_account", account.email);
  try {
    persist();
  } catch {
    account.lastLoginAt = previousLogin;
    d.audit.shift();
    return { ok: false, error: "Sign-in could not be stored in this browser. Please try again." };
  }
  notify();
  startInstitutionSession(account);
  return { ok: true };
}

function startInstitutionSession(account: InstitutionAccount): void {
  writeInstitutionSession({
    email: account.email,
    accountId: account.id,
    institutionId: account.institutionId,
    expires: Date.now() + INSTITUTION_SESSION_MS,
  });
}

export function institutionLogout(): void {
  writeInstitutionSession(null);
}

export async function changeInstitutionPassword(currentPassword: string, nextPassword: string): Promise<Result> {
  const session = readInstitutionSession();
  if (!session) return { ok: false, error: "Sign in to your institution account first." };
  const d = loadData();
  const account = (d.institutionAccounts ?? []).find((a) => a.id === session.accountId && a.status === "active");
  if (!account || !account.salt || !account.hash) return { ok: false, error: "Institution account not found." };
  const curHash = await deriveHash(currentPassword, unb64(account.salt), account.iter || PBKDF2_ITER);
  if (!timingSafeEqualStr(curHash, account.hash)) return { ok: false, error: "Current password is not correct." };
  const weak = validatePasswordStrength(nextPassword);
  if (weak) return { ok: false, error: weak };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const nextHash = await deriveHash(nextPassword, salt, PBKDF2_ITER);
  const prev = { salt: account.salt, hash: account.hash, iter: account.iter };
  account.salt = b64(salt);
  account.hash = nextHash;
  account.iter = PBKDF2_ITER;
  audit(d, "institution.password_changed", "institution_account", account.email);
  try {
    persist();
  } catch {
    account.salt = prev.salt;
    account.hash = prev.hash;
    account.iter = prev.iter;
    d.audit.shift();
    return { ok: false, error: "Could not save the new password." };
  }
  notify();
  return { ok: true };
}

/* --------------- Self-service Institution Registration ----------------- */
export const REGISTRATION_STATUS_LABEL: Record<InstitutionRegistrationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  more_info_required: "More Information Required",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export type ClaimableInstitutionSummary = {
  id: string;
  name: string;
  slug: string;
  kind: "school" | "college" | "university" | "preschool";
  district: string;
  locality: string;
  instituteType: string;
  hasActiveOwner: boolean;
  hasPendingClaim: boolean;
};

/** Category-strict directory search used before an institution submits a registration request. */
export function searchClaimableInstitutions(
  kind: "school" | "college" | "university" | "preschool",
  query: string,
): ClaimableInstitutionSummary[] {
  const d = loadData();
  const q = query.trim().toLowerCase();
  const activeAccounts = new Set(
    (d.institutionAccounts ?? [])
      .filter((a) => a.status === "active" || a.status === "invited")
      .map((a) => a.institutionId),
  );
  const pendingClaims = new Set(
    (d.registrationRequests ?? [])
      .filter((r) => r.targetListingId && ["submitted", "under_review", "more_info_required"].includes(r.status))
      .map((r) => r.targetListingId as string),
  );

  return d.listings
    .filter((l) => l.kind === kind && l.status !== "archived" && l.verification.status !== "sample")
    .filter((l) => !q || `${l.name} ${l.district} ${l.locality}`.toLowerCase().includes(q))
    .slice(0, 12)
    .map((l) => ({
      id: l.id,
      name: l.name,
      slug: l.slug,
      kind,
      district: l.district,
      locality: l.locality,
      instituteType: l.instituteType,
      hasActiveOwner: activeAccounts.has(l.id),
      hasPendingClaim: pendingClaims.has(l.id),
    }));
}

export type PublicRegistrationInput = {
  kind: "school" | "college" | "university" | "preschool";
  requestMode: "claim_existing" | "new_listing";
  targetListingId?: string | null;
  institutionName: string;
  instituteType: string;
  province: string;
  district: string;
  locality: string;
  address: string;
  website: string;
  officialEmail: string;
  phone: string;
  repName: string;
  repDesignation: string;
  repEmail: string;
  repPhone: string;
  password: string;
  evidenceSummary: string;
  evidenceDocName?: string;
  evidenceDocDataUrl?: string | null;
  consent: boolean;
  submitNow: boolean;
};

export type SanitizedRegistrationView = Omit<InstitutionRegistrationRequest, "salt" | "hash" | "iter">;

function stripRegSecret(r: InstitutionRegistrationRequest): SanitizedRegistrationView {
  const { salt: _s, hash: _h, iter: _i, ...safe } = r;
  return safe;
}

export async function saveOrSubmitInstitutionRegistration(
  input: PublicRegistrationInput,
): Promise<{ ok: boolean; error?: string; id?: string; status?: InstitutionRegistrationStatus }> {
  if (!["school", "college", "university", "preschool"].includes(input.kind)) {
    return { ok: false, error: "Select School, College, University or Preschool." };
  }
  const repEmail = input.repEmail.trim().toLowerCase();
  const officialEmail = input.officialEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(repEmail)) return { ok: false, error: "Enter a valid email address for the authorized representative." };
  if (officialEmail && !EMAIL_RE.test(officialEmail)) return { ok: false, error: "Enter a valid official institution email address." };
  const weak = validatePasswordStrength(input.password);
  if (weak) return { ok: false, error: weak };
  if (!input.repName.trim() || !input.repDesignation.trim()) {
    return { ok: false, error: "Enter the representative's full name and designation." };
  }
  if (input.phone.trim() && !PHONE_RE.test(input.phone.trim())) return { ok: false, error: "Enter a valid institution phone number." };
  if (input.repPhone.trim() && !PHONE_RE.test(input.repPhone.trim())) return { ok: false, error: "Enter a valid representative phone number." };
  if (input.website.trim() && !HTTP_RE.test(input.website.trim())) return { ok: false, error: "Official website must start with https:// or http://." };
  if (input.district && !ALL_DISTRICTS.includes(input.district)) return { ok: false, error: "Choose a valid district in Nepal." };
  if (!input.consent) return { ok: false, error: "Accept the Terms & Conditions and Privacy Policy before saving." };

  const d = loadData();
  if (!d.registrationRequests) d.registrationRequests = [];

  if ((d.institutionAccounts ?? []).some((a) => a.email === repEmail && a.status !== "revoked")) {
    return { ok: false, error: "An institution account already exists for this representative email. Sign in at the Institution Portal." };
  }
  if (d.registrationRequests.some((r) => r.repEmail === repEmail && !["rejected", "approved"].includes(r.status))) {
    return { ok: false, error: "An active or draft registration already exists for this email. Use Check Application Status to view or update it." };
  }

  let resolvedInstitutionName = input.institutionName.trim();
  const targetId = input.requestMode === "claim_existing" ? (input.targetListingId?.trim() || null) : null;

  if (input.requestMode === "claim_existing") {
    if (!targetId) return { ok: false, error: "Select the existing SARAS institution listing you are requesting access to." };
    const target = d.listings.find((l) => l.id === targetId && l.kind === input.kind);
    if (!target) return { ok: false, error: "Selected institution does not match the chosen category." };
    resolvedInstitutionName = target.name;
    if ((d.institutionAccounts ?? []).some((a) => a.institutionId === target.id && (a.status === "active" || a.status === "invited"))) {
      return { ok: false, error: "This institution already has an assigned account. Contact SARAS support if leadership has changed." };
    }
    if (d.registrationRequests.some((r) => r.targetListingId === target.id && ["submitted", "under_review", "more_info_required"].includes(r.status))) {
      return { ok: false, error: "A claim for this institution is already awaiting Super Admin review." };
    }
  } else {
    if (!resolvedInstitutionName) return { ok: false, error: "Institution name is required." };
    if (!input.district) return { ok: false, error: "Select the district where the institution is located." };
    const dupListing = d.listings.find(
      (l) =>
        l.kind === input.kind &&
        l.name.trim().toLowerCase() === resolvedInstitutionName.toLowerCase() &&
        (!l.district || l.district.toLowerCase() === input.district.toLowerCase()),
    );
    if (dupListing) {
      return {
        ok: false,
        error: `"${dupListing.name}" is already listed on SARAS. Switch to "Claim existing listing" instead of creating a duplicate.`,
      };
    }
    const dupReq = d.registrationRequests.find(
      (r) =>
        r.requestMode === "new_listing" &&
        r.kind === input.kind &&
        r.institutionName.trim().toLowerCase() === resolvedInstitutionName.toLowerCase() &&
        r.district.toLowerCase() === input.district.toLowerCase() &&
        ["submitted", "under_review", "more_info_required"].includes(r.status),
    );
    if (dupReq) {
      return { ok: false, error: "A registration request for this institution is already under review." };
    }
  }

  if (input.submitNow) {
    if (!officialEmail) return { ok: false, error: "Official institution email is required before submitting for review." };
    if (!input.evidenceSummary.trim() && !input.evidenceDocDataUrl) {
      return { ok: false, error: "Provide authorization evidence (reference details or uploaded authorization letter) before submitting." };
    }
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(input.password, salt, PBKDF2_ITER);
  const now = nowIso();
  const status: InstitutionRegistrationStatus = input.submitNow ? "submitted" : "draft";
  const regId = `REG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const rec: InstitutionRegistrationRequest = {
    id: regId,
    kind: input.kind,
    requestMode: input.requestMode,
    targetListingId: targetId,
    institutionName: resolvedInstitutionName,
    instituteType: input.instituteType.trim(),
    province: input.province.trim(),
    district: input.district.trim(),
    locality: input.locality.trim(),
    address: input.address.trim(),
    website: input.website.trim(),
    officialEmail,
    phone: input.phone.trim(),
    repName: input.repName.trim(),
    repDesignation: input.repDesignation.trim(),
    repEmail,
    repPhone: input.repPhone.trim(),
    salt: b64(salt),
    hash,
    iter: PBKDF2_ITER,
    evidenceSummary: input.evidenceSummary.trim(),
    evidenceDocName: (input.evidenceDocName ?? "").trim(),
    evidenceDocDataUrl: input.evidenceDocDataUrl ?? null,
    termsAcceptedAt: now,
    status,
    adminNote: "",
    assignedAccountId: null,
    history: [
      {
        at: now,
        actor: repEmail,
        status,
        note: status === "submitted" ? "Application submitted for Super Admin review" : "Application saved as draft",
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  d.registrationRequests.unshift(rec);
  audit(d, `registration.${status}`, "institution_registration", `${resolvedInstitutionName} (${repEmail})`);
  try {
    persist();
  } catch {
    d.registrationRequests.shift();
    d.audit.shift();
    return { ok: false, error: "Could not store registration. Remove large attachments and try again." };
  }
  notify();
  return { ok: true, id: regId, status };
}

export async function lookupInstitutionRegistration(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; items?: SanitizedRegistrationView[] }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail) || !password) return { ok: false, error: "Enter your representative email and password." };
  const matches = (loadData().registrationRequests ?? []).filter((r) => r.repEmail === cleanEmail);
  if (matches.length === 0) return { ok: false, error: "No registration application was found for that email address." };
  const verified: SanitizedRegistrationView[] = [];
  for (const r of matches) {
    if (!r.salt || !r.hash) continue;
    const h = await deriveHash(password, unb64(r.salt), r.iter || PBKDF2_ITER);
    if (timingSafeEqualStr(h, r.hash)) verified.push(stripRegSecret(r));
  }
  if (verified.length === 0) return { ok: false, error: "Incorrect password for this registration application." };
  return { ok: true, items: verified };
}

export async function updateInstitutionRegistrationByApplicant(
  id: string,
  email: string,
  password: string,
  patch: {
    website?: string;
    officialEmail?: string;
    phone?: string;
    address?: string;
    locality?: string;
    repName?: string;
    repDesignation?: string;
    repPhone?: string;
    evidenceSummary?: string;
    evidenceDocName?: string;
    evidenceDocDataUrl?: string | null;
  },
  submitNow: boolean,
): Promise<{ ok: boolean; error?: string; item?: SanitizedRegistrationView }> {
  const d = loadData();
  const req = (d.registrationRequests ?? []).find((r) => r.id === id && r.repEmail === email.trim().toLowerCase());
  if (!req || !req.salt || !req.hash) return { ok: false, error: "Registration application not found." };
  const h = await deriveHash(password, unb64(req.salt), req.iter || PBKDF2_ITER);
  if (!timingSafeEqualStr(h, req.hash)) return { ok: false, error: "Password verification failed." };
  if (req.status !== "draft" && req.status !== "more_info_required") {
    return { ok: false, error: `Applications in "${REGISTRATION_STATUS_LABEL[req.status]}" status cannot be edited.` };
  }
  if (patch.website !== undefined && patch.website.trim() && !HTTP_RE.test(patch.website.trim())) {
    return { ok: false, error: "Official website must start with https:// or http://." };
  }
  if (patch.officialEmail !== undefined && patch.officialEmail.trim() && !EMAIL_RE.test(patch.officialEmail.trim())) {
    return { ok: false, error: "Enter a valid official email address." };
  }

  const nextOfficialEmail = patch.officialEmail !== undefined ? patch.officialEmail.trim().toLowerCase() : req.officialEmail;
  const nextEvidence = patch.evidenceSummary !== undefined ? patch.evidenceSummary.trim() : req.evidenceSummary;
  const nextDoc = patch.evidenceDocDataUrl !== undefined ? patch.evidenceDocDataUrl : req.evidenceDocDataUrl;

  if (submitNow) {
    if (!nextOfficialEmail) return { ok: false, error: "Official institution email is required before submitting." };
    if (!nextEvidence && !nextDoc) return { ok: false, error: "Provide authorization evidence before submitting." };
  }

  const snapshot = { ...req, history: [...req.history] };
  if (patch.website !== undefined) req.website = patch.website.trim();
  req.officialEmail = nextOfficialEmail;
  if (patch.phone !== undefined) req.phone = patch.phone.trim();
  if (patch.address !== undefined) req.address = patch.address.trim();
  if (patch.locality !== undefined) req.locality = patch.locality.trim();
  if (patch.repName !== undefined && patch.repName.trim()) req.repName = patch.repName.trim();
  if (patch.repDesignation !== undefined && patch.repDesignation.trim()) req.repDesignation = patch.repDesignation.trim();
  if (patch.repPhone !== undefined) req.repPhone = patch.repPhone.trim();
  req.evidenceSummary = nextEvidence;
  if (patch.evidenceDocName !== undefined) req.evidenceDocName = patch.evidenceDocName.trim();
  req.evidenceDocDataUrl = nextDoc;

  const nextStatus: InstitutionRegistrationStatus = submitNow ? "submitted" : "draft";
  req.status = nextStatus;
  req.updatedAt = nowIso();
  req.history.unshift({
    at: req.updatedAt,
    actor: req.repEmail,
    status: nextStatus,
    note: submitNow ? "Updated details and submitted for Super Admin review" : "Saved updated draft",
  });
  audit(d, `registration.${submitNow ? "resubmitted" : "draft_updated"}`, "institution_registration", `${req.institutionName} (${req.id})`);
  try {
    persist();
  } catch {
    Object.assign(req, snapshot);
    d.audit.shift();
    return { ok: false, error: "Could not save changes." };
  }
  notify();
  return { ok: true, item: stripRegSecret(req) };
}

export function listRegistrationRequests(status?: InstitutionRegistrationStatus): SanitizedRegistrationView[] {
  const rows = loadData().registrationRequests ?? [];
  return (status ? rows.filter((r) => r.status === status) : rows).map(stripRegSecret);
}

/**
 * Super Admin / Institution Manager review workflow for registration applications.
 * Approval activates an InstitutionAccount for the assigned institution and NEVER
 * automatically awards an institutional verification badge or auto-publishes a new listing.
 */
export function reviewRegistrationRequest(
  id: string,
  decision: Exclude<InstitutionRegistrationStatus, "draft" | "submitted">,
  opts?: { note?: string; targetListingId?: string | null },
): Result {
  return attempt(() => {
    if (!getSession()) throw new Error("Please sign in as Super Admin to continue.");
    if (!canPerformDomainAction(currentRole(), "institutions", "approve")) {
      throw new Error("Your role cannot review institution registrations.");
    }
    commit((d) => {
      const req = (d.registrationRequests ?? []).find((r) => r.id === id);
      if (!req) throw new Error("Registration request not found.");
      const note = (opts?.note ?? "").trim();
      if ((decision === "more_info_required" || decision === "rejected") && !note) {
        throw new Error(
          decision === "more_info_required"
            ? "Explain what additional information or document the institution needs to provide."
            : "Provide a clear reason before rejecting an application.",
        );
      }

      const now = nowIso();
      if (decision === "approved") {
        if (req.status === "approved") throw new Error("This application has already been approved.");
        let listingId = opts?.targetListingId?.trim() || req.targetListingId;
        if (listingId) {
          const target = d.listings.find((l) => l.id === listingId);
          if (!target) throw new Error("Assigned institution listing was not found.");
          if (target.kind !== req.kind) throw new Error("Assigned listing category does not match the application category.");
        } else {
          const slug = uniqueSlug(d, req.institutionName);
          const num = d.seq++;
          listingId = uid("org");
          const createdListing: Listing = {
            id: listingId,
            num,
            kind: req.kind,
            name: req.institutionName,
            slug,
            category: "",
            levels: req.kind === "college" ? ["College"] : req.kind === "school" || req.kind === "preschool" ? ["School"] : undefined,
            schoolCategories: req.kind === "preschool" ? ["Montessori", "Pre-Primary"] : req.kind === "school" ? ["Secondary", "Higher Secondary"] : [],
            instituteType: req.instituteType || "Private",
            establishedYear: null,
            province: req.province,
            district: req.district,
            locality: req.locality,
            address: req.address,
            phones: req.phone ? [req.phone] : [],
            whatsapp: "",
            email: req.officialEmail,
            website: req.website,
            mapUrl: "",
            logo: null,
            image: null,
            bannerImage: null,
            gallery: [],
            description: "",
            courses: [],
            universityIds: [],
            degreeIds: [],
            programIds: [],
            admissions: "",
            scholarships: "",
            facilities: "",
            studentSupport: "",
            status: "draft",
            featured: false,
            verification: {
              status: "unverified",
              source: "",
              sourceUrl: "",
              verifiedAt: null,
              lastReviewedAt: null,
              expiresAt: null,
              notes: "Created from approved registration request; institutional verification requires separate evidence review.",
              documents: [],
            },
            history: [{ at: now, actor: currentActor(), action: "created", note: `Created as draft from registration ${req.id}` }],
            createdAt: now,
            updatedAt: now,
          };
          d.listings.unshift(createdListing);
        }

        if (!d.institutionAccounts) d.institutionAccounts = [];
        const existingAcct = d.institutionAccounts.find((a) => a.email === req.repEmail && a.status !== "revoked");
        if (existingAcct && existingAcct.institutionId !== listingId) {
          throw new Error("Representative email is already linked to another institution.");
        }
        const acctId = existingAcct?.id ?? uid("acct");
        const acct: InstitutionAccount = {
          id: acctId,
          institutionId: listingId,
          email: req.repEmail,
          role: "owner",
          status: "active",
          inviteToken: null,
          invitedAt: req.createdAt,
          activatedAt: now,
          lastLoginAt: null,
          salt: req.salt,
          hash: req.hash,
          iter: req.iter || PBKDF2_ITER,
        };
        if (existingAcct) Object.assign(existingAcct, acct);
        else d.institutionAccounts.push(acct);
        req.targetListingId = listingId;
        req.assignedAccountId = acctId;
      }

      if (decision === "suspended" && req.assignedAccountId) {
        const linked = (d.institutionAccounts ?? []).find((a) => a.id === req.assignedAccountId);
        if (linked) linked.status = "suspended";
      }

      req.status = decision;
      req.adminNote = note;
      req.updatedAt = now;
      req.history.unshift({
        at: now,
        actor: currentActor(),
        status: decision,
        note: note || `Marked ${REGISTRATION_STATUS_LABEL[decision]}`,
      });
      audit(d, `registration.${decision}`, "institution_registration", `${req.institutionName} (${req.id})`);
    });
  });
}

export function setInstitutionAccountStatus(id: string, status: InstitutionAccount["status"]): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const account = (d.institutionAccounts ?? []).find((a) => a.id === id);
      if (!account) throw new Error("Account not found.");
      account.status = status;
      if (status !== "invited") account.inviteToken = null;
      const listing = d.listings.find((l) => l.id === account.institutionId);
      audit(d, `institution.${status}`, "institution_account", `${account.email}${listing ? ` (${listing.name})` : ""}`);
    }),
  );
}

/* ------------------------------ Subscriptions --------------------------- */
function addDays(iso: string, days: number): string {
  const base = new Date(`${iso}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function subscriptionPlans(): SubscriptionPlan[] {
  const plans = loadData().subscriptionPlans ?? [];
  return plans.length > 0 ? plans : [];
}

export function getSubscriptionPlan(id: SubscriptionPlanId): SubscriptionPlan | undefined {
  return subscriptionPlans().find((p) => p.id === id);
}

/** Live status for a subscription, recomputed from its dates. */
export function computeSubscriptionStatus(sub: Subscription, today = todayStr()): SubscriptionStatus {
  if (sub.status === "suspended" || sub.status === "cancelled") return sub.status;
  if (sub.expiryDate < today) return "expired";
  if (daysBetween(today, sub.expiryDate) <= 30) return "expiring_soon";
  return "active";
}

export function subscriptionRemainingDays(sub: Subscription | undefined, today = todayStr()): number {
  if (!sub) return 0;
  return Math.max(0, daysBetween(today, sub.expiryDate));
}

export function subscriptionFor(institutionId: string): Subscription | undefined {
  const subs = loadData().subscriptions ?? [];
  return subs.filter((s) => s.institutionId === institutionId).at(-1);
}

/**
 * Activates a subscription. When the institution already holds a live subscription the new
 * period is added to the existing expiry date, so remaining days are never lost. An expired
 * or cancelled subscription starts a fresh period from today.
 */
export function activateSubscription(input: {
  institutionId: string;
  planId: SubscriptionPlanId;
  days: number;
  priceNpr?: number;
  notes?: string;
  startDate?: string;
}): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      if (!Number.isSafeInteger(input.days) || input.days < 1 || input.days > 36500) {
        throw new Error("Duration must be between 1 and 36,500 days.");
      }
      if (!d.listings.some((l) => l.id === input.institutionId && ["college", "school", "preschool", "university"].includes(l.kind))) {
        throw new Error("Choose an existing institution.");
      }
      if (!(d.subscriptionPlans ?? []).some((p) => p.id === input.planId && p.active)) throw new Error("Choose an available plan.");
      if (input.priceNpr !== undefined && (!Number.isFinite(input.priceNpr) || input.priceNpr < 0)) throw new Error("Enter a valid amount.");
      const days = input.days;
      const today = todayStr();
      const existing = (d.subscriptions ?? []).filter((s) => s.institutionId === input.institutionId).at(-1);
      const live = existing && ["active", "expiring_soon"].includes(computeSubscriptionStatus(existing, today));
      const startDate = input.startDate?.trim() || today;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(Date.parse(`${startDate}T00:00:00Z`))) {
        throw new Error("Enter a valid start date.");
      }
      const expiryDate = live && existing ? addDays(existing.expiryDate, days) : addDays(startDate, days);
      const price = input.priceNpr ?? getSubscriptionPlan(input.planId)?.priceNpr ?? 0;
      if (!d.subscriptions) d.subscriptions = [];
      if (!d.subscriptionHistory) d.subscriptionHistory = [];

      let subscription: Subscription;
      const previousPlan = existing?.planId ?? null;
      if (existing && live) {
        existing.planId = input.planId;
        existing.expiryDate = expiryDate;
        existing.days = days;
        existing.priceNpr = price;
        existing.status = "active";
        existing.notes = input.notes?.trim() ?? existing.notes;
        subscription = existing;
      } else {
        subscription = {
          id: uid("sub"),
          institutionId: input.institutionId,
          planId: input.planId,
          status: "active",
          startDate,
          expiryDate,
          days,
          priceNpr: price,
          notes: input.notes?.trim() ?? "",
          createdBy: currentActor(),
          createdAt: nowIso(),
        };
        d.subscriptions.push(subscription);
      }
      const history: SubscriptionHistoryEntry = {
        id: uid("subhist"),
        subscriptionId: subscription.id,
        institutionId: input.institutionId,
        action: existing && live ? "renewed" : "activated",
        fromPlanId: previousPlan,
        toPlanId: input.planId,
        days,
        startDate,
        expiryDate,
        priceNpr: price,
        note: input.notes?.trim() ?? "",
        actor: currentActor(),
        at: nowIso(),
      };
      d.subscriptionHistory.unshift(history);
      const listing = d.listings.find((l) => l.id === input.institutionId);
      audit(d, `subscription.${history.action}`, "subscription", `${listing?.name ?? input.institutionId}: ${input.planId} until ${expiryDate}`);
    }),
  );
}

/** Renews an existing subscription, adding the chosen number of days to the current expiry. */
export function renewSubscription(input: { institutionId: string; planId?: SubscriptionPlanId; days: number; priceNpr?: number; notes?: string }): Result {
  const sub = subscriptionFor(input.institutionId);
  if (!sub) return { ok: false, error: "This institution has no subscription yet. Activate one first." };
  return activateSubscription({
    institutionId: input.institutionId,
    planId: input.planId ?? sub.planId,
    days: input.days,
    priceNpr: input.priceNpr,
    notes: input.notes,
  });
}

/** Changes the plan without touching the current period. */
export function changeSubscriptionPlan(institutionId: string, planId: SubscriptionPlanId, note = ""): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const sub = (d.subscriptions ?? []).filter((s) => s.institutionId === institutionId).at(-1);
      if (!sub) throw new Error("This institution has no subscription yet.");
      const fromPlanId = sub.planId;
      if (fromPlanId === planId) throw new Error("The institution already holds this plan.");
      sub.planId = planId;
      sub.status = computeSubscriptionStatus(sub);
      if (!d.subscriptionHistory) d.subscriptionHistory = [];
      d.subscriptionHistory.unshift({
        id: uid("subhist"),
        subscriptionId: sub.id,
        institutionId,
        action: planOrder(planId) > planOrder(fromPlanId) ? "upgraded" : "downgraded",
        fromPlanId,
        toPlanId: planId,
        days: sub.days,
        startDate: sub.startDate,
        expiryDate: sub.expiryDate,
        priceNpr: sub.priceNpr,
        note,
        actor: currentActor(),
        at: nowIso(),
      });
      const listing = d.listings.find((l) => l.id === institutionId);
      audit(d, "subscription.plan_changed", "subscription", `${listing?.name ?? institutionId}: ${fromPlanId} to ${planId}`);
    }),
  );
}

function planOrder(id: SubscriptionPlanId): number {
  return id === "standard" ? 1 : id === "medium" ? 2 : 3;
}

export function setSubscriptionStatus(institutionId: string, status: "active" | "suspended" | "cancelled", note = ""): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const sub = (d.subscriptions ?? []).filter((s) => s.institutionId === institutionId).at(-1);
      if (!sub) throw new Error("This institution has no subscription yet.");
      const previous = sub.status;
      sub.status = status;
      if (!d.subscriptionHistory) d.subscriptionHistory = [];
      d.subscriptionHistory.unshift({
        id: uid("subhist"),
        subscriptionId: sub.id,
        institutionId,
        action: status === "suspended" ? "suspended" : status === "cancelled" ? "cancelled" : "reactivated",
        fromPlanId: sub.planId,
        toPlanId: sub.planId,
        days: sub.days,
        startDate: sub.startDate,
        expiryDate: sub.expiryDate,
        priceNpr: sub.priceNpr,
        note,
        actor: currentActor(),
        at: nowIso(),
      });
      const listing = d.listings.find((l) => l.id === institutionId);
      audit(d, `subscription.${status}`, "subscription", `${listing?.name ?? institutionId} (was ${previous})`);
    }),
  );
}

/** Manually adjusts the expiry date, keeping a record of the change. */
export function adjustSubscriptionExpiry(institutionId: string, expiryDate: string, note = ""): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const sub = (d.subscriptions ?? []).filter((s) => s.institutionId === institutionId).at(-1);
      if (!sub) throw new Error("This institution has no subscription yet.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) throw new Error("Enter a valid expiry date.");
      const previous = sub.expiryDate;
      sub.expiryDate = expiryDate;
      sub.days = Math.max(0, daysBetween(sub.startDate, expiryDate));
      sub.status = computeSubscriptionStatus(sub);
      if (!d.subscriptionHistory) d.subscriptionHistory = [];
      d.subscriptionHistory.unshift({
        id: uid("subhist"),
        subscriptionId: sub.id,
        institutionId,
        action: "adjusted",
        fromPlanId: sub.planId,
        toPlanId: sub.planId,
        days: sub.days,
        startDate: sub.startDate,
        expiryDate,
        priceNpr: sub.priceNpr,
        note: note || `Expiry changed from ${previous}`,
        actor: currentActor(),
        at: nowIso(),
      });
      audit(d, "subscription.adjusted", "subscription", `${institutionId}: expiry ${previous} to ${expiryDate}`);
    }),
  );
}

export function updateSubscriptionPlan(id: SubscriptionPlanId, input: { name?: string; description?: string; benefits?: string[]; priceNpr?: number; active?: boolean; galleryPhotos?: number; featuredPlacement?: boolean; priorityVisibility?: boolean; promotionalPlacements?: number }): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const plan = (d.subscriptionPlans ?? []).find((p) => p.id === id);
      if (!plan) throw new Error("Plan not found.");
      if (input.name !== undefined) plan.name = input.name.trim() || plan.name;
      if (input.description !== undefined) plan.description = input.description.trim();
      if (input.benefits !== undefined) plan.benefits = input.benefits.map((b) => b.trim()).filter(Boolean);
      if (input.priceNpr !== undefined) plan.priceNpr = Math.max(0, Math.round(input.priceNpr));
      if (input.active !== undefined) plan.active = input.active;
      if (input.galleryPhotos !== undefined) plan.limits.galleryPhotos = Math.max(0, Math.round(input.galleryPhotos));
      if (input.featuredPlacement !== undefined) plan.limits.featuredPlacement = input.featuredPlacement;
      if (input.priorityVisibility !== undefined) plan.limits.priorityVisibility = input.priorityVisibility;
      if (input.promotionalPlacements !== undefined) plan.limits.promotionalPlacements = Math.max(0, Math.round(input.promotionalPlacements));
      audit(d, "subscription.plan_updated", "subscription_plan", plan.name);
    }),
  );
}

export function subscriptionHistoryFor(institutionId: string): SubscriptionHistoryEntry[] {
  return (loadData().subscriptionHistory ?? []).filter((h) => h.institutionId === institutionId);
}

/* -------------------------- Profile submissions ------------------------- */
const EDITABLE_PROFILE_FIELDS = new Set([
  "name", "description", "website", "email", "phones", "address", "admissions", "facilities",
  "courses", "scholarships", "logo", "bannerImage", "bannerAlt", "gallery", "accreditation",
  "socialFacebook", "socialInstagram", "socialLinkedin", "logoSize", "logoPosition",
]);

function validateProfileChanges(institutionId: string, changes: Record<string, unknown>): string | null {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return "Invalid profile changes.";
  const keys = Object.keys(changes);
  if (!keys.length || keys.some((key) => !EDITABLE_PROFILE_FIELDS.has(key))) {
    return "Only profile content can be submitted. Publication, verification and scores are administrator controlled.";
  }
  const textFields = ["name", "description", "address", "admissions", "facilities", "scholarships", "bannerAlt", "accreditation"];
  for (const key of textFields) {
    if (changes[key] !== undefined && (typeof changes[key] !== "string" || (changes[key] as string).length > 5000)) {
      return `${key} must be text under 5,000 characters.`;
    }
  }
  if (changes.name !== undefined && !(changes.name as string).trim()) return "Institution name cannot be empty.";
  for (const key of ["website", "socialFacebook", "socialInstagram", "socialLinkedin"]) {
    const value = changes[key];
    if (value !== undefined && (typeof value !== "string" || (value && !/^https:\/\//i.test(value)))) {
      return `${key} must be an HTTPS link.`;
    }
  }
  if (changes.email !== undefined && (typeof changes.email !== "string" || (changes.email && !EMAIL_RE.test(changes.email)))) {
    return "Enter a valid contact email.";
  }
  if (changes.phones !== undefined && (!Array.isArray(changes.phones) || changes.phones.length > 6 ||
    changes.phones.some((phone) => typeof phone !== "string" || !PHONE_RE.test(phone)))) return "Enter up to six valid phone numbers.";
  for (const key of ["logo", "bannerImage"]) {
    const value = changes[key];
    if (value !== undefined && value !== null && (typeof value !== "string" || !imageSrc(value))) return `Choose a valid ${key} image.`;
  }
  if (changes.logoSize !== undefined && !["small", "medium", "large"].includes(String(changes.logoSize))) return "Choose a valid logo size.";
  if (changes.logoPosition !== undefined && !["bottom-left", "top-left"].includes(String(changes.logoPosition))) return "Choose a valid logo position.";
  if (changes.courses !== undefined && (!Array.isArray(changes.courses) || changes.courses.length > 80 ||
    changes.courses.some((course) => !course || typeof course !== "object" ||
      typeof course.name !== "string" || !course.name.trim() || course.name.length > 160 ||
      typeof course.duration !== "string" || course.duration.length > 100 ||
      typeof course.fee !== "string" || course.fee.length > 100))) return "Enter valid programme names, durations and fees.";
  if (changes.gallery !== undefined) {
    if (!Array.isArray(changes.gallery) || changes.gallery.length > institutionPlanLimits(institutionId).galleryPhotos ||
      changes.gallery.some((photo) => !photo || typeof photo !== "object" || typeof photo.url !== "string" || !imageSrc(photo.url) ||
        typeof photo.alt !== "string" || photo.alt.length > 240 || typeof photo.caption !== "string" || photo.caption.length > 240 ||
        typeof photo.category !== "string" || photo.category.length > 80)) {
      return `The gallery must contain valid images within the ${institutionPlanLimits(institutionId).planName} plan limit.`;
    }
  }
  return null;
}

export function submitInstitutionProfileChanges(institutionId: string, changes: Record<string, unknown>, _submittedBy: string): Result {
  const session = readInstitutionSession();
  if (!session || session.institutionId !== institutionId) {
    return { ok: false, error: "Sign in with the institution account that owns this profile." };
  }
  const validation = validateProfileChanges(institutionId, changes);
  if (validation) return { ok: false, error: validation };
  const d = loadData();
  if (!d.profileSubmissions) d.profileSubmissions = [];
  const sub: ProfileSubmission = {
    id: uid("psub"),
    institutionId,
    submittedBy: session.email,
    submittedAt: nowIso(),
    status: "pending",
    changes: structuredClone(changes),
    adminNote: "",
    reviewedBy: null,
    reviewedAt: null,
  };
  d.profileSubmissions.unshift(sub);
  audit(d, "institution.submitted_changes", "profile_submission", `${session.email} for ${institutionId}`);
  try {
    persist();
  } catch {
    d.profileSubmissions.shift();
    d.audit.shift();
    return { ok: false, error: "Could not save the submission. Browser storage may be full." };
  }
  notify();
  return { ok: true, id: sub.id };
}

export function reviewInstitutionSubmission(id: string, decision: "approved" | "changes_requested", adminNote: string): Result {
  return attempt(() =>
    requireRole("approve") ?? commit((d) => {
      const sub = (d.profileSubmissions ?? []).find((s) => s.id === id);
      if (!sub) throw new Error("Submission not found.");
      if (sub.status !== "pending") throw new Error("This submission has already been reviewed.");
      const listing = d.listings.find((l) => l.id === sub.institutionId);
      if (!listing) throw new Error("Institution not found.");
      const validation = validateProfileChanges(sub.institutionId, sub.changes);
      if (validation) throw new Error(validation);
      sub.status = decision;
      sub.adminNote = adminNote.trim();
      sub.reviewedBy = currentActor();
      sub.reviewedAt = nowIso();
      if (decision === "approved") {
        Object.assign(listing, sub.changes);
        listing.updatedAt = nowIso();
        listing.history.unshift({ at: nowIso(), actor: currentActor(), action: "edited", note: "Institution submission approved" });
      }
      audit(d, `institution.submission_${decision}`, "profile_submission", `${listing.name}`);
    }),
  );
}

export function listProfileSubmissions(status?: ProfileSubmission["status"]): ProfileSubmission[] {
  const rows = loadData().profileSubmissions ?? [];
  return status ? rows.filter((s) => s.status === status) : rows;
}

/* Profile media, gallery and staff accounts                             */
/** Gallery photographs allowed by the institution's current subscription plan. */
export function institutionPlanLimits(institutionId: string): { galleryPhotos: number; featuredPlacement: boolean; priorityVisibility: boolean; promotionalPlacements: number; planName: string; planId: SubscriptionPlanId | null } {
  const sub = subscriptionFor(institutionId);
  const plan = sub && ["active", "expiring_soon"].includes(computeSubscriptionStatus(sub)) ? getSubscriptionPlan(sub.planId) : undefined;
  const fallback = getSubscriptionPlan("standard");
  const limits = plan?.limits ?? fallback?.limits ?? { galleryPhotos: 4, featuredPlacement: false, priorityVisibility: false, promotionalPlacements: 0 };
  return { ...limits, planName: plan?.name ?? "Standard", planId: plan?.id ?? null };
}

export function saveInstitutionProfileChanges(
  institutionId: string,
  changes: Record<string, unknown>,
): Result {
  const session = readInstitutionSession();
  if (!session || session.institutionId !== institutionId) {
    return { ok: false, error: "You can only edit the institution profile you are signed in for." };
  }
  const d = loadData();
  const listing = d.listings.find((l) => l.id === institutionId);
  if (!listing) return { ok: false, error: "Institution not found." };
  const limits = institutionPlanLimits(institutionId);
  const gallery = Array.isArray(changes.gallery) ? (changes.gallery as { url?: unknown }[]) : listing.gallery ?? [];
  if (gallery.length > limits.galleryPhotos) {
    return { ok: false, error: `Your ${limits.planName} plan includes up to ${limits.galleryPhotos} gallery photographs. Ask the SARAS administrator to upgrade the plan.` };
  }
  return submitInstitutionProfileChanges(institutionId, changes, session.email);
}

export function saveProfileMedia(
  id: string,
  input: { bannerImage?: string | null; bannerAlt?: string; gallery?: GalleryImage[]; accreditation?: string; socialFacebook?: string; socialInstagram?: string; socialLinkedin?: string },
): Result {
  return attempt(() =>
    requireRole("edit") ?? commit((d) => {
      const listing = d.listings.find((l) => l.id === id);
      if (!listing) throw new Error("Organization not found.");
      if (input.bannerImage !== undefined) listing.bannerImage = input.bannerImage;
      if (input.bannerAlt !== undefined) listing.bannerAlt = input.bannerAlt;
      if (input.gallery !== undefined) listing.gallery = input.gallery.slice(0, 24);
      if (input.accreditation !== undefined) listing.accreditation = input.accreditation;
      if (input.socialFacebook !== undefined) listing.socialFacebook = input.socialFacebook;
      if (input.socialInstagram !== undefined) listing.socialInstagram = input.socialInstagram;
      if (input.socialLinkedin !== undefined) listing.socialLinkedin = input.socialLinkedin;
      listing.updatedAt = nowIso();
      audit(d, "profile.media_updated", "organization", listing.name);
    }),
  );
}

export function addMediaItem(input: Omit<MediaItem, "id" | "createdAt">): Result {
  return attempt(() =>
    requireRole("edit") ?? commit((d) => {
      const item: MediaItem = { ...input, id: uid("media"), createdAt: nowIso() };
      d.mediaLibrary.unshift(item);
      audit(d, "media.uploaded", "media", `${item.name} (${item.category})`);
    }),
  );
}

export function removeMediaItem(id: string): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const item = d.mediaLibrary.find((m) => m.id === id);
      if (!item) throw new Error("Media item not found.");
      d.mediaLibrary = d.mediaLibrary.filter((m) => m.id !== id);
      audit(d, "media.removed", "media", item.name);
    }),
  );
}

export function saveStaff(input: { id?: string; name?: string; email: string; role: StaffRole; active: boolean }): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const email = input.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
      if (!d.staff) d.staff = [];
      const existing = input.id ? d.staff.find((s) => s.id === input.id) : d.staff.find((s) => s.email.toLowerCase() === email);
      const auth = readAuth();
      if (auth?.email.toLowerCase() === email) throw new Error("The Super Admin account is managed separately in Settings.");
      const cleanName = input.name?.trim();
      if (existing) {
        Object.assign(existing, {
          email,
          role: input.role,
          active: input.active,
          ...(cleanName !== undefined ? { name: cleanName } : {}),
          ...(!input.active ? { sessionToken: null } : {}),
        });
        audit(d, "staff.updated", "staff", `${email} (${input.role})`);
      } else {
        d.staff.unshift({
          id: uid("staff"),
          name: cleanName || undefined,
          email,
          role: input.role,
          active: input.active,
          createdAt: nowIso(),
          lastLoginAt: null,
        });
        audit(d, "staff.created", "staff", `${email} (${input.role})`);
      }
    }),
  );
}

export async function setStaffPassword(id: string, password: string): Promise<Result> {
  try {
    requireRole("manage");
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Super Admin access required." };
  }
  const weak = validatePasswordStrength(password);
  if (weak) return { ok: false, error: weak };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(password, salt, PBKDF2_ITER);
  return attempt(() =>
    commit((d) => {
      const account = d.staff?.find((s) => s.id === id);
      if (!account) throw new Error("Staff account not found.");
      account.salt = b64(salt);
      account.hash = hash;
      account.iter = PBKDF2_ITER;
      account.failed = 0;
      account.lockedUntil = 0;
      account.sessionToken = null;
      audit(d, "staff.password_set", "staff", account.email);
    }),
  );
}

export function setStaffStatus(id: string, active: boolean): Result {
  return attempt(() =>
    requireRole("manage") ?? commit((d) => {
      const account = d.staff?.find((s) => s.id === id);
      if (!account) throw new Error("Staff account not found.");
      account.active = active;
      if (!active) account.sessionToken = null;
      audit(d, active ? "staff.activated" : "staff.deactivated", "staff", account.email);
    }),
  );
}

/* Homepage & CMS management (Phase 1.4)                                */
/* ------------------------------------------------------------------ */
export function saveLandingSectionDraft(override: LandingSectionOverride): Result {
  return attempt(() =>
    commit((d) => {
      if (!d.landingSectionDrafts) d.landingSectionDrafts = {};
      d.landingSectionDrafts[override.key] = { ...override };
      audit(d, "landing.draft_saved", "content", override.key);
    }),
  );
}

export function discardLandingSectionDraft(key: string): Result {
  return attempt(() =>
    commit((d) => {
      if (d.landingSectionDrafts) delete d.landingSectionDrafts[key];
      audit(d, "landing.draft_discarded", "content", key);
    }),
  );
}

export function publishLandingSectionDraft(key: string): Result {
  return attempt(() =>
    commit((d) => {
      const draft = d.landingSectionDrafts?.[key];
      if (!draft) throw new Error("No saved draft exists for this section.");
      d.landingSections[key] = { ...draft };
      delete d.landingSectionDrafts[key];
      audit(d, "landing.draft_published", "content", key);
    }),
  );
}

export function saveLandingSection(override: LandingSectionOverride): Result {
  return attempt(() =>
    commit((d) => {
      d.landingSections[override.key] = { ...override };
      audit(d, "landing.updated", "content", `${override.key} (${override.isVisible ? "visible" : "hidden"})`);
    }),
  );
}

export function saveFaqs(items: { question: string; answer: string }[]): Result {
  const clean = items.filter((f) => f.question.trim() && f.answer.trim()).map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }));
  return attempt(() =>
    commit((d) => {
      d.faqs = clean;
      audit(d, "faq.updated", "content", `${clean.length} FAQ items`);
    }),
  );
}

export function saveCmsPage(id: number | null, input: Omit<AdminCmsPage, "id" | "slug" | "updatedAt"> & { slug?: string }): Result {
  if (!input.title.trim()) return { ok: false, error: "Page title is required." };
  return attempt(() => {
    let outId = id ?? 0;
    commit((d) => {
      const existing = id !== null ? d.cmsPages.find((x) => x.id === id) : undefined;
      const slug = input.slug ? slugify(input.slug) || "page" : existing?.slug ?? (slugify(input.title) || "page");
      if (d.cmsPages.some((x) => x.slug === slug && x.id !== id)) throw new Error("A CMS page with this slug already exists.");
      if (id !== null) {
        const cur = d.cmsPages.find((x) => x.id === id);
        if (!cur) throw new Error("Page not found.");
        Object.assign(cur, { ...input, title: input.title.trim(), slug, updatedAt: nowIso() });
        audit(d, "cms_page.updated", "content", cur.title);
      } else {
        outId = nextNumericId(d.cmsPages, 100);
        d.cmsPages.unshift({ ...input, id: outId, title: input.title.trim(), slug, updatedAt: nowIso() });
        audit(d, "cms_page.created", "content", input.title.trim());
      }
    });
    return outId;
  });
}

/* ------------------------------------------------------------------ */
/* Jobs                                                                 */
/* ------------------------------------------------------------------ */
export type JobInput = Omit<Job, "id" | "num" | "slug" | "createdAt" | "updatedAt" | "review"> & { slug?: string };

export function deleteResource(kind: "note" | "paper" | "scholarship" | "exam" | "shortCourse" | "cmsPage", id: number): Result {
  return attempt(() =>
    commit((d) => {
      let label = `#${id}`;
      if (kind === "note") {
        const cur = d.studyNotes.find((x) => x.id === id);
        if (!cur) throw new Error("Note not found.");
        label = cur.title;
        d.studyNotes = d.studyNotes.filter((x) => x.id !== id);
      } else if (kind === "paper") {
        const cur = d.examPapers.find((x) => x.id === id);
        if (!cur) throw new Error("Paper not found.");
        label = cur.title;
        d.examPapers = d.examPapers.filter((x) => x.id !== id);
      } else if (kind === "scholarship") {
        const cur = d.scholarships.find((x) => x.id === id);
        if (!cur) throw new Error("Scholarship not found.");
        label = cur.name;
        d.scholarships = d.scholarships.filter((x) => x.id !== id);
      } else if (kind === "exam") {
        const cur = d.exams.find((x) => x.id === id);
        if (!cur) throw new Error("Examination not found.");
        label = cur.title;
        d.exams = d.exams.filter((x) => x.id !== id);
      } else if (kind === "shortCourse") {
        const cur = d.shortCourses.find((x) => x.id === id);
        if (!cur) throw new Error("Short course not found.");
        label = cur.title;
        d.shortCourses = d.shortCourses.filter((x) => x.id !== id);
      } else {
        const cur = d.cmsPages.find((x) => x.id === id);
        if (!cur) throw new Error("Page not found.");
        label = cur.title;
        d.cmsPages = d.cmsPages.filter((x) => x.id !== id);
      }
      audit(d, `${kind}.deleted`, kind === "cmsPage" ? "content" : "resource", label);
    }),
  );
}

export function getJobMeta(slug: string) {
  const j = loadData().jobs.find((x) => x.slug === slug);
  if (!j) return null;
  return {
    sponsored: Boolean(j.sponsored),
    isSample: Boolean(j.isSample),
    applyUrl: j.applyUrl || "",
    applyEmail: j.applyEmail || "",
    experience: j.experience || "",
  };
}

export function getResourceSourceMeta(kind: "scholarship" | "exam" | "shortCourse", slug: string) {
  const d = loadData();
  if (kind === "scholarship") {
    const r = d.scholarships.find((x) => x.slug === slug);
    return r ? { sourceReference: r.sourceReference, sourceUrl: r.sourceUrl, reviewStatus: r.reviewStatus } : null;
  }
  if (kind === "exam") {
    const r = d.exams.find((x) => x.slug === slug);
    return r ? { sourceReference: r.sourceReference, sourceUrl: r.sourceUrl, reviewStatus: r.reviewStatus } : null;
  }
  const r = d.shortCourses.find((x) => x.slug === slug);
  return r ? { sourceReference: r.sourceReference, sourceUrl: "", reviewStatus: r.reviewStatus } : null;
}

export function isListingFeatured(slug: string): boolean {
  const l = loadData().listings.find((x) => x.slug === slug);
  if (!l) return false;
  return Boolean(l.featured || institutionPlanLimits(l.id).featuredPlacement);
}

export function saveJob(id: string | null, input: JobInput): { ok: boolean; error?: string } {
  if (!input.title.trim()) return { ok: false, error: "Job title is required." };
  if (input.applyUrl && !HTTPS_RE.test(input.applyUrl)) return { ok: false, error: "Application link must start with https://." };
  if (input.applyEmail && !EMAIL_RE.test(input.applyEmail)) return { ok: false, error: "Application email is not valid." };
  if (input.deadline && !DATE_RE.test(input.deadline)) return { ok: false, error: "Deadline must be a valid date." };
  try {
    commit((d) => {
      const now = nowIso();
      if (id) {
        const cur = d.jobs.find((j) => j.id === id);
        if (!cur) throw new Error("Job not found.");
        const slug = input.slug ? uniqueSlug(d, input.slug, id) : cur.slug;
        Object.assign(cur, input, { slug, updatedAt: now, review: "pending" as const });
        audit(d, "job.updated", "job", cur.title);
      } else {
        d.jobs.unshift({
          ...input,
          id: uid("job"),
          num: d.seq++,
          slug: uniqueSlug(d, input.slug || input.title),
          review: "pending",
          createdAt: now,
          updatedAt: now,
        });
        audit(d, "job.created", "job", input.title);
      }
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save job." };
  }
  return { ok: true };
}

export function reviewJob(id: string, review: Job["review"]): Result {
  return attempt(() =>
    commit((d) => {
      const j = d.jobs.find((x) => x.id === id);
      if (!j) throw new Error("Job not found.");
      j.review = review;
      j.updatedAt = nowIso();
      audit(d, `job.${review}`, "job", j.title);
    }),
  );
}

export function setJobStatus(id: string, status: Job["status"]): Result {
  return attempt(() =>
    commit((d) => {
      const j = d.jobs.find((x) => x.id === id);
      if (!j) throw new Error("Job not found.");
      j.status = status;
      j.updatedAt = nowIso();
      audit(d, `job.${status}`, "job", j.title);
    }),
  );
}

export function isJobLive(j: Job, today = todayStr()): boolean {
  return j.status === "published" && j.review === "approved" && (!j.deadline || j.deadline >= today);
}

/* ------------------------------------------------------------------ */
/* Locations, categories, settings                                      */
/* ------------------------------------------------------------------ */
export function addLocality(district: string, name: string, type: string): Result {
  if (!ALL_DISTRICTS.includes(district)) return { ok: false, error: "Choose a valid district." };
  if (!name.trim()) return { ok: false, error: "Enter the locality name." };
  return attempt(() =>
    commit((d) => {
      if (d.localities.some((l) => l.district === district && l.name.toLowerCase() === name.trim().toLowerCase())) {
        throw new Error("This locality already exists in the district.");
      }
      d.localities.push({ district, name: name.trim(), type });
      audit(d, "location.added", "location", `${name.trim()}, ${district}`);
    }),
  );
}

export function removeLocality(district: string, name: string): Result {
  return attempt(() =>
    commit((d) => {
      d.localities = d.localities.filter((l) => !(l.district === district && l.name === name));
      audit(d, "location.removed", "location", `${name}, ${district}`);
    }),
  );
}

export function setCategories(kind: "org" | "job", items: string[]): Result {
  const clean = [...new Set(items.map((s) => s.trim()).filter(Boolean))].slice(0, 60);
  return attempt(() =>
    commit((d) => {
      d.categories[kind] = clean;
      audit(d, "categories.updated", "category", `${kind}: ${clean.length} items`);
    }),
  );
}

export function setSettings(values: Record<string, string>): Result {
  return attempt(() =>
    commit((d) => {
      d.settings = { ...d.settings, ...values };
      audit(d, "settings.updated", "settings", Object.keys(values).join(", "));
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Enquiries (inbox)                                                    */
/* ------------------------------------------------------------------ */
export function addEnquiry(e: Omit<Enquiry, "id" | "status" | "adminNote" | "createdAt">): Result {
  const d = loadData();
  d.enquiries.unshift({ ...e, id: uid("enq"), status: "new", adminNote: "", createdAt: nowIso() });
  try {
    persist();
  } catch {
    d.enquiries.shift();
    return { ok: false, error: "Your message could not be stored in this preview browser. Please try again later." };
  }
  syncPublicStore();
  notify();
  return { ok: true };
}

export function updateEnquiry(id: string, patch: Partial<Pick<Enquiry, "status" | "adminNote">>): Result {
  return attempt(() =>
    commit((d) => {
      const e = d.enquiries.find((x) => x.id === id);
      if (!e) throw new Error("Enquiry not found.");
      Object.assign(e, patch);
      audit(d, "enquiry.updated", "enquiry", `${e.name}: ${patch.status ?? "note"}`);
    }),
  );
}

export function deleteEnquiry(id: string): Result {
  return attempt(() =>
    commit((d) => {
      const idx = d.enquiries.findIndex((x) => x.id === id);
      if (idx < 0) throw new Error("Enquiry not found.");
      d.enquiries.splice(idx, 1);
      audit(d, "enquiry.deleted", "enquiry", `Deleted enquiry ${id} (retention/privacy)`);
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Advertising, reservations & manual payments (Phase 3)                */
/* ------------------------------------------------------------------ */
export function campaignStatus(c: Campaign, today = todayStr()): CampaignStatus {
  if (c.cancelled) return "cancelled";
  if (c.approval === "rejected") return "rejected";
  if (c.approval !== "approved") return c.approval;
  if (c.paused) return "paused";
  if (c.price > 0 && normalizePaymentStatus(c.paymentStatus) !== "confirmed") return "pending_payment";
  if (c.impressionLimit !== null && c.impressions >= c.impressionLimit) return "expired";
  if (today > c.endDate) return "expired";
  if (today < c.startDate) return "scheduled";
  return "active";
}

export function placementFor(page: string, position: Placement["position"]): Placement | null {
  return loadData().placements.find((p) => p.active && p.position === position && (p.pages.includes("*") || p.pages.includes(page))) ?? null;
}

export function listPlacements(): Placement[] {
  return loadData().placements;
}

export function savePlacement(id: string | null, input: Omit<Placement, "id">): { ok: boolean; error?: string } {
  if (!input.label.trim()) return { ok: false, error: "Position name is required." };
  if (input.maxSlots < 1 || input.maxSlots > 10) return { ok: false, error: "Slots must be between 1 and 10." };
  if (!input.pages.length) return { ok: false, error: "Choose at least one page." };
  return attempt(() =>
    commit((d) => {
      if (id) {
        const p = d.placements.find((x) => x.id === id);
        if (!p) throw new Error("Placement not found.");
        Object.assign(p, input);
        audit(d, "placement.updated", "placement", input.label);
      } else {
        d.placements.push({ ...input, id: uid("pl"), key: slugify(input.label) || uid("pl") });
        audit(d, "placement.created", "placement", input.label);
      }
    }),
  );
}

export function listPackages(): Package[] {
  return loadData().packages;
}

export function savePackage(id: string | null, input: Omit<Package, "id">): { ok: boolean; error?: string } {
  if (!input.name.trim()) return { ok: false, error: "Package name is required." };
  if (input.price < 0) return { ok: false, error: "Price cannot be negative." };
  if (input.durationDays < 1 || input.durationDays > 730) return { ok: false, error: "Duration must be 1–730 days." };
  if (input.impressionLimit !== null && input.impressionLimit < 1) return { ok: false, error: "Impression limit must be at least 1." };
  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    return { ok: false, error: "Package end date must be after the start date." };
  }
  return attempt(() =>
    commit((d) => {
      if (id) {
        const p = d.packages.find((x) => x.id === id);
        if (!p) throw new Error("Package not found.");
        Object.assign(p, input);
        audit(d, "package.updated", "package", input.name);
      } else {
        d.packages.push({ ...input, id: uid("pk") });
        audit(d, "package.created", "package", input.name);
      }
    }),
  );
}

export function listAdvertisers(): Advertiser[] {
  return loadData().advertisers;
}

export function saveAdvertiser(id: string | null, input: Omit<Advertiser, "id" | "createdAt">): { ok: boolean; error?: string } {
  if (!input.company.trim()) return { ok: false, error: "Company name is required." };
  if (input.email && !EMAIL_RE.test(input.email)) return { ok: false, error: "Email is not valid." };
  return attempt(() =>
    commit((d) => {
      if (id) {
        const a = d.advertisers.find((x) => x.id === id);
        if (!a) throw new Error("Advertiser not found.");
        Object.assign(a, input);
        audit(d, "advertiser.updated", "advertiser", input.company);
      } else {
        d.advertisers.unshift({ ...input, id: uid("adv"), createdAt: nowIso() });
        audit(d, "advertiser.created", "advertiser", input.company);
      }
    }),
  );
}

export function listCampaigns(): Campaign[] {
  return loadData().campaigns;
}

export type CampaignInput = {
  advertiserId: string;
  name: string;
  packageId: string | null;
  placementId: string;
  creative: string | null;
  targetUrl: string;
  startDate: string;
  endDate: string;
  price: number;
  paymentStatus: PaymentStatus;
  paymentNote: string;
  impressionLimit: number | null;
};

function validateCampaign(input: CampaignInput): string | null {
  if (!input.name.trim()) return "Campaign name is required.";
  if (!input.advertiserId) return "Choose an advertiser.";
  if (!input.placementId) return "Choose a placement.";
  if (!DATE_RE.test(input.startDate) || !DATE_RE.test(input.endDate)) return "Enter valid start and end dates.";
  if (input.endDate < input.startDate) return "End date must be after the start date.";
  if (!Number.isFinite(input.price) || input.price < 0) return "Price cannot be negative.";
  if (input.impressionLimit !== null && (!Number.isFinite(input.impressionLimit) || input.impressionLimit < 1)) {
    return "Impression limit must be at least 1.";
  }
  if (input.targetUrl && !HTTP_RE.test(input.targetUrl)) return "Target link must start with https:// or http://.";
  if (!input.creative) return "Upload the advertisement creative before submitting.";
  return null;
}

export function saveCampaign(id: string | null, input: CampaignInput): { ok: boolean; error?: string; id?: string } {
  const err = validateCampaign(input);
  if (err) return { ok: false, error: err };
  let outId = id ?? "";
  try {
    commit((d) => {
      const now = nowIso();
      const paymentStatus = normalizePaymentStatus(input.paymentStatus);
      // Do not allow skipping payment verification when creating a new paid campaign directly.
      const safeInitialPayment: PaymentStatus = input.price > 0 && paymentStatus === "confirmed" && !id ? "unpaid" : paymentStatus;
      if (id) {
        const c = d.campaigns.find((x) => x.id === id);
        if (!c) throw new Error("Campaign not found.");
        if (c.cancelled) throw new Error("Cancelled campaigns cannot be edited.");
        if (c.approval === "approved") throw new Error("Approved campaigns cannot be edited. Pause or cancel them instead.");
        const nextPayStatus: PaymentStatus =
          input.price > 0 && paymentStatus === "confirmed" && c.paymentStatus !== "confirmed"
            ? (c.paymentStatus === "refunded" ? "unpaid" : c.paymentStatus)
            : paymentStatus;
        Object.assign(c, input, { paymentStatus: nextPayStatus, updatedAt: now });
        const adv = d.advertisers.find((a) => a.id === input.advertiserId);
        const pk = d.packages.find((p) => p.id === input.packageId);
        const existingPay = d.payments.find((p) => p.campaignId === c.id);
        if (existingPay && existingPay.status !== "confirmed" && existingPay.status !== "refunded") {
          existingPay.agreedPrice = input.price;
          existingPay.campaignName = input.name.trim();
          existingPay.advertiserId = input.advertiserId;
          existingPay.advertiserName = adv?.company ?? "Not listed";
          existingPay.packageName = pk?.name ?? "Custom / negotiated";
          existingPay.updatedAt = now;
        } else if (!existingPay && input.price > 0) {
          d.payments.unshift({
            id: uid("pay"),
            campaignId: c.id,
            advertiserId: input.advertiserId,
            advertiserName: adv?.company ?? "Not listed",
            campaignName: input.name.trim(),
            packageName: pk?.name ?? "Custom / negotiated",
            agreedPrice: input.price,
            paymentMethod: "",
            transactionRef: input.paymentNote.trim(),
            paymentDate: null,
            paymentProofName: "",
            paymentProofUrl: null,
            status: nextPayStatus,
            receiptNumber: "",
            adminNotes: "",
            verifiedAt: null,
            verifiedBy: null,
            createdAt: now,
            updatedAt: now,
          });
        }
        c.history.unshift({ at: now, actor: currentActor(), action: "edited", note: "Campaign details updated" });
        audit(d, "campaign.updated", "campaign", c.name);
      } else {
        outId = uid("cmp");
        d.campaigns.unshift({
          ...input,
          paymentStatus: safeInitialPayment,
          id: outId,
          num: d.seq++,
          approval: "draft",
          rejectionReason: "",
          paused: false,
          cancelled: false,
          impressions: 0,
          clicks: 0,
          history: [{ at: now, actor: currentActor(), action: "created", note: "Campaign drafted" }],
          createdAt: now,
          updatedAt: now,
        });
        // Auto-create an unpaid payment ledger entry for paid campaigns.
        if (input.price > 0) {
          const adv = d.advertisers.find((a) => a.id === input.advertiserId);
          const pk = d.packages.find((p) => p.id === input.packageId);
          d.payments.unshift({
            id: uid("pay"),
            campaignId: outId,
            advertiserId: input.advertiserId,
            advertiserName: adv?.company ?? "Not listed",
            campaignName: input.name.trim(),
            packageName: pk?.name ?? "Custom / negotiated",
            agreedPrice: input.price,
            paymentMethod: "",
            transactionRef: input.paymentNote.trim(),
            paymentDate: null,
            paymentProofName: "",
            paymentProofUrl: null,
            status: safeInitialPayment,
            receiptNumber: "",
            adminNotes: "",
            verifiedAt: null,
            verifiedBy: null,
            createdAt: now,
            updatedAt: now,
          });
        }
        audit(d, "campaign.created", "campaign", input.name);
      }
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save campaign." };
  }
  return { ok: true, id: outId };
}

/** Checks exclusive placement conflicts against approved campaigns and active reservations. */
function exclusiveConflict(
  d: AdminData,
  placementId: string,
  range: { startDate: string; endDate: string },
  opts: { ignoreCampaignId?: string; ignoreReservationId?: string; isExclusiveBooking?: boolean; advertiserId?: string | null } = {},
): string | null {
  const pl = d.placements.find((p) => p.id === placementId);
  const exclusive = Boolean(pl?.exclusive || opts.isExclusiveBooking);
  const pkgExclusive = (pkgId: string | null) => Boolean(pkgId && d.packages.find((pk) => pk.id === pkgId)?.exclusive);
  const otherCampaign = d.campaigns.find(
    (o) =>
      o.id !== opts.ignoreCampaignId &&
      o.placementId === placementId &&
      o.approval === "approved" &&
      !o.cancelled &&
      overlaps(o, range) &&
      (exclusive || pkgExclusive(o.packageId)),
  );
  if (otherCampaign) {
    return `Conflicts with campaign "${otherCampaign.name}" in the same placement for overlapping dates.`;
  }
  const otherRes = d.reservations.find(
    (r) =>
      r.id !== opts.ignoreReservationId &&
      r.placementId === placementId &&
      r.status === "reserved" &&
      overlaps(r, range) &&
      (exclusive || r.exclusive) &&
      !(opts.ignoreCampaignId && r.campaignId === opts.ignoreCampaignId),
  );
  if (otherRes) {
    return `Conflicts with reservation "${otherRes.label}" (${otherRes.startDate} to ${otherRes.endDate}).`;
  }
  return null;
}

export function transitionCampaign(
  id: string,
  action: "submit" | "approve" | "reject" | "pause" | "resume" | "cancel" | "markPaid" | "markRefunded",
  note = "",
): { ok: boolean; error?: string } {
  try {
    commit((d) => {
      const c = d.campaigns.find((x) => x.id === id);
      if (!c) throw new Error("Campaign not found.");
      const now = nowIso();
      const log = (text: string) => c.history.unshift({ at: now, actor: currentActor(), action, note: text });
      if (c.cancelled && action !== "markRefunded") {
        throw new Error("Cancelled campaigns cannot be modified or reactivated.");
      }
      switch (action) {
        case "submit":
          if (c.approval !== "draft" && c.approval !== "rejected") throw new Error("Only drafts can be submitted.");
          c.approval = "submitted";
          c.rejectionReason = "";
          log("Submitted for approval");
          break;
        case "approve": {
          if (c.approval !== "submitted" && c.approval !== "pending") throw new Error("Only submitted campaigns can be approved.");
          const isPkgExcl = Boolean(c.packageId && d.packages.find((pk) => pk.id === c.packageId)?.exclusive);
          const clash = exclusiveConflict(d, c.placementId, c, { ignoreCampaignId: c.id, advertiserId: c.advertiserId, isExclusiveBooking: isPkgExcl });
          if (clash) throw new Error(clash);
          const adv = d.advertisers.find((a) => a.id === c.advertiserId);
          if (adv && !adv.active) throw new Error("The advertiser is inactive.");
          c.approval = "approved";
          const needsPayment = c.price > 0 && normalizePaymentStatus(c.paymentStatus) !== "confirmed";
          log(needsPayment ? "Approved (awaiting manual payment confirmation before activation)" : "Approved by Super Admin");
          break;
        }
        case "reject":
          if (!note.trim()) throw new Error("Enter a reason for rejection.");
          c.approval = "rejected";
          c.rejectionReason = note.trim();
          log(`Rejected: ${note.trim()}`);
          break;
        case "pause":
          if (c.approval !== "approved") throw new Error("Only approved campaigns can be paused.");
          c.paused = true;
          log("Paused");
          break;
        case "resume":
          if (c.approval !== "approved") throw new Error("Only approved campaigns can be resumed.");
          c.paused = false;
          log("Resumed");
          break;
        case "cancel":
          c.cancelled = true;
          log(note ? `Cancelled: ${note}` : "Cancelled");
          break;
        case "markPaid": {
          const ref = note.trim() || c.paymentNote.trim();
          if (c.price > 0 && !ref) throw new Error("Enter a transaction reference or receipt note before confirming payment.");
          c.paymentStatus = "confirmed";
          c.paymentNote = ref;
          const existingPay = d.payments.find((p) => p.campaignId === c.id);
          if (existingPay) {
            if (existingPay.status === "refunded") throw new Error("Refunded payments cannot be re-confirmed. Record a new payment instead.");
            existingPay.status = "confirmed";
            existingPay.transactionRef = existingPay.transactionRef || ref;
            existingPay.paymentMethod = existingPay.paymentMethod || "Manual confirmation";
            existingPay.paymentDate = existingPay.paymentDate || todayStr();
            existingPay.adminNotes = existingPay.adminNotes || `Confirmed manually (${ref})`;
            existingPay.verifiedAt = now;
            existingPay.verifiedBy = currentActor();
            existingPay.updatedAt = now;
          } else {
            const adv = d.advertisers.find((a) => a.id === c.advertiserId);
            const pk = d.packages.find((p) => p.id === c.packageId);
            d.payments.unshift({
              id: uid("pay"),
              campaignId: c.id,
              advertiserId: c.advertiserId,
              advertiserName: adv?.company ?? "Not listed",
              campaignName: c.name,
              packageName: pk?.name ?? "Custom / negotiated",
              agreedPrice: c.price,
              paymentMethod: "Manual confirmation",
              transactionRef: ref,
              paymentDate: todayStr(),
              paymentProofName: "",
              paymentProofUrl: null,
              status: "confirmed",
              receiptNumber: "",
              adminNotes: ref,
              verifiedAt: now,
              verifiedBy: currentActor(),
              createdAt: now,
              updatedAt: now,
            });
          }
          log(`Payment manually confirmed (${ref || "complimentary"})`);
          break;
        }
        case "markRefunded": {
          if (!note.trim()) throw new Error("Enter a refund note.");
          c.paymentStatus = "refunded";
          c.paymentNote = note.trim();
          const existingPay = d.payments.find((p) => p.campaignId === c.id);
          if (existingPay) {
            existingPay.status = "refunded";
            existingPay.adminNotes = note.trim();
            existingPay.updatedAt = now;
          }
          log(`Refund recorded: ${note.trim()}`);
          break;
        }
      }
      c.updatedAt = now;
      audit(d, `campaign.${action}`, "campaign", c.name);
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Action failed." };
  }
  return { ok: true };
}

export function renewCampaign(id: string, days: number, startDate: string): { ok: boolean; error?: string; id?: string } {
  const src = loadData().campaigns.find((c) => c.id === id);
  if (!src) return { ok: false, error: "Campaign not found." };
  if (!DATE_RE.test(startDate)) return { ok: false, error: "Enter a valid start date." };
  const cleanDays = Math.floor(days);
  if (!Number.isFinite(cleanDays) || cleanDays < 1 || cleanDays > 730) return { ok: false, error: "Renewal duration must be between 1 and 730 days." };
  const end = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return { ok: false, error: "Enter a valid start date." };
  end.setUTCDate(end.getUTCDate() + cleanDays);
  const endDate = end.toISOString().slice(0, 10);
  return saveCampaign(null, {
    advertiserId: src.advertiserId,
    name: `${src.name} (renewal)`,
    packageId: src.packageId,
    placementId: src.placementId,
    creative: src.creative,
    targetUrl: src.targetUrl,
    startDate,
    endDate,
    price: src.price,
    paymentStatus: "unpaid",
    paymentNote: `Renewal of ${src.name}`,
    impressionLimit: src.impressionLimit,
  });
}

/* Manual payment ledger (Phase 3.4) */
export function listPayments(): PaymentRecord[] {
  return loadData().payments;
}

export function savePaymentRecord(
  id: string | null,
  input: {
    campaignId: string;
    agreedPrice: number;
    paymentMethod: string;
    transactionRef: string;
    paymentDate: string | null;
    paymentProofName: string;
    paymentProofUrl: string | null;
    adminNotes: string;
    receiptNumber?: string;
    status?: PaymentStatus;
  },
): Result {
  if (!input.campaignId) return { ok: false, error: "Choose a campaign." };
  if (input.agreedPrice < 0) return { ok: false, error: "Agreed price cannot be negative." };
  if (input.paymentDate && !DATE_RE.test(input.paymentDate)) return { ok: false, error: "Enter a valid payment date." };
  return attempt(() => {
    let outId = id ?? "";
    commit((d) => {
      const c = d.campaigns.find((x) => x.id === input.campaignId);
      if (!c) throw new Error("Campaign not found.");
      const adv = d.advertisers.find((a) => a.id === c.advertiserId);
      const pk = d.packages.find((p) => p.id === c.packageId);
      const now = nowIso();
      // Uploading a screenshot/proof NEVER auto-confirms payment.
      let requestedStatus = normalizePaymentStatus(input.status ?? (input.paymentProofUrl || input.paymentProofName ? "proof_submitted" : "unpaid"));
      if (requestedStatus === "confirmed") {
        requestedStatus = input.paymentProofUrl || input.paymentProofName ? "proof_submitted" : "under_review";
      }
      if (id) {
        const cur = d.payments.find((x) => x.id === id);
        if (!cur) throw new Error("Payment record not found.");
        if (cur.status === "confirmed" || cur.status === "refunded") {
          throw new Error("Confirmed or refunded payment records cannot be edited directly. Use the verification action if refunding.");
        }
        Object.assign(cur, {
          agreedPrice: input.agreedPrice,
          paymentMethod: input.paymentMethod.trim(),
          transactionRef: input.transactionRef.trim(),
          paymentDate: input.paymentDate,
          paymentProofName: input.paymentProofName.trim(),
          paymentProofUrl: input.paymentProofUrl,
          receiptNumber: (input.receiptNumber ?? cur.receiptNumber).trim(),
          adminNotes: input.adminNotes.trim(),
          status: input.paymentProofUrl && cur.status === "unpaid" ? "proof_submitted" : cur.status,
          updatedAt: now,
        });
        c.paymentStatus = cur.status;
        c.paymentNote = cur.transactionRef || cur.adminNotes;
        audit(d, "payment.updated", "payment", `${c.name} (${cur.status})`);
      } else {
        outId = uid("pay");
        d.payments.unshift({
          id: outId,
          campaignId: c.id,
          advertiserId: c.advertiserId,
          advertiserName: adv?.company ?? "Not listed",
          campaignName: c.name,
          packageName: pk?.name ?? "Custom / negotiated",
          agreedPrice: input.agreedPrice,
          paymentMethod: input.paymentMethod.trim(),
          transactionRef: input.transactionRef.trim(),
          paymentDate: input.paymentDate,
          paymentProofName: input.paymentProofName.trim(),
          paymentProofUrl: input.paymentProofUrl,
          status: requestedStatus,
          receiptNumber: (input.receiptNumber ?? "").trim(),
          adminNotes: input.adminNotes.trim(),
          verifiedAt: null,
          verifiedBy: null,
          createdAt: now,
          updatedAt: now,
        });
        c.paymentStatus = requestedStatus;
        c.paymentNote = input.transactionRef.trim() || input.adminNotes.trim();
        c.history.unshift({
          at: now,
          actor: currentActor(),
          action: `payment:${requestedStatus}`,
          note: requestedStatus === "proof_submitted" ? "Payment proof recorded (awaiting admin verification)" : "Payment record created",
        });
        audit(d, "payment.created", "payment", `${c.name} (${requestedStatus})`);
      }
    });
    return outId;
  });
}

export function verifyPayment(
  paymentId: string,
  status: "proof_submitted" | "under_review" | "confirmed" | "rejected" | "refunded",
  details: { receiptNumber?: string; transactionRef?: string; paymentMethod?: string; paymentDate?: string | null; adminNotes?: string } = {},
): Result {
  return attempt(() =>
    commit((d) => {
      const p = d.payments.find((x) => x.id === paymentId);
      if (!p) throw new Error("Payment record not found.");
      if (p.status === "refunded") throw new Error("Refunded payment records are final and cannot be changed.");
      const c = d.campaigns.find((x) => x.id === p.campaignId);
      const ref = (details.transactionRef ?? p.transactionRef).trim();
      const receipt = (details.receiptNumber ?? p.receiptNumber).trim();
      const notes = (details.adminNotes ?? p.adminNotes).trim();
      if (status === "confirmed") {
        if (!ref && !receipt) {
          throw new Error("Enter a transaction reference or receipt number before confirming payment.");
        }
        if (p.paymentDate === null && !details.paymentDate && !notes) {
          throw new Error("Enter a payment date or administrator verification note before confirming payment.");
        }
      }
      if ((status === "rejected" || status === "refunded") && !notes) {
        throw new Error(`Enter administrator notes explaining why this payment is ${status}.`);
      }
      const now = nowIso();
      p.status = status;
      p.transactionRef = ref;
      p.receiptNumber = receipt;
      p.adminNotes = notes;
      if (details.paymentMethod !== undefined) p.paymentMethod = details.paymentMethod.trim();
      if (details.paymentDate !== undefined) p.paymentDate = details.paymentDate;
      p.updatedAt = now;
      if (status === "confirmed") {
        p.verifiedAt = now;
        p.verifiedBy = currentActor();
      } else if (status === "rejected" || status === "under_review" || status === "proof_submitted") {
        p.verifiedAt = null;
        p.verifiedBy = null;
      }
      if (c) {
        c.paymentStatus = status;
        c.paymentNote = receipt || ref || notes;
        c.updatedAt = now;
        c.history.unshift({
          at: now,
          actor: currentActor(),
          action: `payment:${status}`,
          note: `Payment ${status.replace("_", " ")}${receipt ? ` · receipt ${receipt}` : ""}${ref ? ` · ref ${ref}` : ""}${notes ? ` · ${notes}` : ""}`,
        });
      }
      audit(d, `payment.${status}`, "payment", `${p.campaignName}${receipt ? ` (${receipt})` : ""}`);
    }),
  );
}

/* Advertising reservations & calendar (Phase 3.3) */
export function listReservations(): Reservation[] {
  return loadData().reservations;
}

export function saveReservation(
  id: string | null,
  input: {
    placementId: string;
    advertiserId: string | null;
    advertiserName: string;
    label: string;
    startDate: string;
    endDate: string;
    exclusive: boolean;
    notes: string;
  },
): Result {
  if (!input.placementId) return { ok: false, error: "Choose a placement." };
  if (!input.label.trim()) return { ok: false, error: "Enter a reservation label." };
  if (!DATE_RE.test(input.startDate) || !DATE_RE.test(input.endDate)) return { ok: false, error: "Enter valid start and end dates." };
  if (input.endDate < input.startDate) return { ok: false, error: "End date must be after the start date." };
  return attempt(() => {
    let outId = id ?? "";
    commit((d) => {
      const clash = exclusiveConflict(d, input.placementId, input, {
        ignoreReservationId: id ?? undefined,
        isExclusiveBooking: input.exclusive,
      });
      if (clash) throw new Error(clash);
      const adv = d.advertisers.find((a) => a.id === input.advertiserId);
      const advertiserName = adv?.company ?? input.advertiserName.trim();
      if (id) {
        const cur = d.reservations.find((r) => r.id === id);
        if (!cur) throw new Error("Reservation not found.");
        Object.assign(cur, { ...input, advertiserName, label: input.label.trim(), notes: input.notes.trim() });
        audit(d, "reservation.updated", "advertising", cur.label);
      } else {
        outId = uid("res");
        d.reservations.unshift({
          id: outId,
          placementId: input.placementId,
          advertiserId: input.advertiserId,
          advertiserName,
          label: input.label.trim(),
          startDate: input.startDate,
          endDate: input.endDate,
          exclusive: input.exclusive,
          status: "reserved",
          campaignId: null,
          notes: input.notes.trim(),
          createdAt: nowIso(),
          createdBy: currentActor(),
        });
        audit(d, "reservation.created", "advertising", input.label.trim());
      }
    });
    return outId;
  });
}

export function releaseReservation(id: string): Result {
  return attempt(() =>
    commit((d) => {
      const cur = d.reservations.find((r) => r.id === id);
      if (!cur) throw new Error("Reservation not found.");
      cur.status = "released";
      audit(d, "reservation.released", "advertising", cur.label);
    }),
  );
}

export function getAdvertisingCalendar(fromDate: string, toDate: string) {
  const d = loadData();
  const today = todayStr();
  const range = { startDate: fromDate, endDate: toDate };
  const advById = new Map(d.advertisers.map((a) => [a.id, a.company]));

  return d.placements
    .filter((p) => p.active)
    .map((placement) => {
      const matchingCampaigns = d.campaigns
        .filter((c) => c.placementId === placement.id && !c.cancelled && overlaps(c, range))
        .map((c) => ({
          campaign: c,
          advertiserName: advById.get(c.advertiserId) ?? "Not listed",
          status: campaignStatus(c, today),
        }))
        .sort((a, b) => a.campaign.startDate.localeCompare(b.campaign.startDate));

      const reservations = d.reservations
        .filter((r) => r.placementId === placement.id && r.status === "reserved" && overlaps(r, range))
        .sort((a, b) => a.startDate.localeCompare(b.startDate));

      const confirmed = matchingCampaigns.filter((x) => x.status === "active" || x.status === "scheduled" || x.status === "paused");
      const pendingPayment = matchingCampaigns.filter((x) => x.status === "pending_payment");
      const expired = matchingCampaigns.filter((x) => x.status === "expired");
      const exclusiveBlocked =
        (placement.exclusive && confirmed.length > 0) || reservations.some((r) => r.exclusive);
      const occupiedSlots = exclusiveBlocked ? placement.maxSlots : Math.min(placement.maxSlots, confirmed.length + reservations.length);
      const availableSlots = Math.max(0, placement.maxSlots - occupiedSlots);

      return {
        placement,
        campaigns: matchingCampaigns,
        confirmed,
        pendingPayment,
        expired,
        reservations,
        occupiedSlots,
        availableSlots,
        exclusiveBlocked,
      };
    });
}

/** Picks an approved, payment-confirmed (if paid), active campaign with fair rotation. */
export function pickCampaign(page: string, position: Placement["position"], slotIndex: number): { campaign: Campaign; placement: Placement } | null {
  const d = loadData();
  const matching = d.placements.filter((p) => p.active && p.position === position && (p.pages.includes("*") || p.pages.includes(page)));
  if (matching.length === 0) return null;
  const byId = new Map(matching.map((p) => [p.id, p]));
  const today = todayStr();
  const live = d.campaigns
    .filter((c) => byId.has(c.placementId) && c.creative && campaignStatus(c, today) === "active")
    .sort((a, b) => a.impressions - b.impressions || a.num - b.num);
  if (live.length === 0) return null;
  const exclusive = live.find((c) => byId.get(c.placementId)?.exclusive);
  if (exclusive) return { campaign: exclusive, placement: byId.get(exclusive.placementId)! };
  const slots = Math.max(...matching.map((p) => p.maxSlots));
  const pool = live.slice(0, slots);
  const campaign = pool[slotIndex % pool.length];
  return { campaign, placement: byId.get(campaign.placementId)! };
}

export function recordImpression(id: string): void {
  const d = loadData();
  const c = d.campaigns.find((x) => x.id === id);
  if (!c) return;
  c.impressions += 1;
  try {
    persist();
  } catch {
    /* counting continues in memory */
  }
}

export function recordClick(id: string): void {
  const d = loadData();
  const c = d.campaigns.find((x) => x.id === id);
  if (!c) return;
  c.clicks += 1;
  try {
    persist();
  } catch {
    /* counting continues in memory */
  }
}

export function campaignAnalytics() {
  const d = loadData();
  const today = todayStr();
  const rows = d.campaigns.map((c) => ({
    campaign: c,
    status: campaignStatus(c, today),
    ctr: c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0,
  }));
  const impressions = d.campaigns.reduce((n, c) => n + c.impressions, 0);
  const clicks = d.campaigns.reduce((n, c) => n + c.clicks, 0);
  const revenue = d.campaigns.filter((c) => normalizePaymentStatus(c.paymentStatus) === "confirmed").reduce((n, c) => n + c.price, 0);
  const pendingRevenue = d.campaigns
    .filter((c) => {
      const st = normalizePaymentStatus(c.paymentStatus);
      return !c.cancelled && c.approval !== "rejected" && (st === "unpaid" || st === "proof_submitted" || st === "under_review");
    })
    .reduce((n, c) => n + c.price, 0);
  return {
    rows,
    total: d.campaigns.length,
    active: rows.filter((r) => r.status === "active").length,
    pendingApproval: d.campaigns.filter((c) => !c.cancelled && (c.approval === "submitted" || c.approval === "pending")).length,
    pendingPayment: rows.filter((r) => r.status === "pending_payment").length,
    impressions,
    clicks,
    ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
    revenue,
    pendingRevenue,
  };
}

export function businessReport() {
  const d = loadData();
  const today = todayStr();
  const a = campaignAnalytics();
  const cal = getAdvertisingCalendar(today, today);
  const totalSlots = cal.reduce((n, row) => n + row.placement.maxSlots, 0);
  const occupiedSlots = cal.reduce((n, row) => n + row.occupiedSlots, 0);
  const availableSlots = cal.reduce((n, row) => n + row.availableSlots, 0);
  const activeReservations = d.reservations.filter((r) => r.status === "reserved" && r.endDate >= today).length;
  const campById = new Map(d.campaigns.map((c) => [c.id, c]));
  const confirmedPayments = d.payments.filter((p) => p.status === "confirmed");
  const outstandingPayments = d.payments.filter((p) => {
    if (p.status !== "unpaid" && p.status !== "proof_submitted" && p.status !== "under_review") return false;
    const camp = campById.get(p.campaignId);
    return !camp || (!camp.cancelled && camp.approval !== "rejected");
  });
  const refundedPayments = d.payments.filter((p) => p.status === "refunded");

  return {
    basis: "measured" as const,
    advertisersTotal: d.advertisers.length,
    advertisersActive: d.advertisers.filter((x) => x.active).length,
    campaignsTotal: a.total,
    campaignsActive: a.active,
    campaignsPendingApproval: a.pendingApproval,
    campaignsPendingPayment: a.pendingPayment,
    campaignsScheduled: a.rows.filter((r) => r.status === "scheduled").length,
    campaignsPaused: a.rows.filter((r) => r.status === "paused").length,
    campaignsExpired: a.rows.filter((r) => r.status === "expired").length,
    confirmedPaymentsCount: confirmedPayments.length,
    confirmedPaymentsTotal: confirmedPayments.reduce((n, p) => n + p.agreedPrice, 0),
    outstandingPaymentsCount: outstandingPayments.length,
    outstandingPaymentsTotal: outstandingPayments.reduce((n, p) => n + p.agreedPrice, 0),
    refundedPaymentsCount: refundedPayments.length,
    refundedPaymentsTotal: refundedPayments.reduce((n, p) => n + p.agreedPrice, 0),
    advertisingRevenue: a.revenue,
    impressions: a.impressions,
    clicks: a.clicks,
    ctr: a.ctr,
    activePlacements: cal.length,
    totalSlots,
    occupiedSlots,
    availableSlots,
    activeReservations,
  };
}

/* ------------------------------------------------------------------ */
/* Publish approved records into the existing public store               */
/* ------------------------------------------------------------------ */
export function listingIsVerified(l: Listing, today = todayStr()): boolean {
  return l.verification.status === "verified" && (!l.verification.expiresAt || l.verification.expiresAt >= today);
}

function levelsFor(kind: OrgKind): string[] {
  if (kind === "school" || kind === "preschool") return ["School"];
  if (kind === "college") return ["College"];
  return [];
}

function publicVerificationStatus(l: Listing, today: string): string {
  if (l.verification.status === "verified" && l.verification.expiresAt && l.verification.expiresAt < today) {
    return "unverified";
  }
  return l.verification.status;
}

export function syncPublicStore(): void {
  const d = loadData();
  const today = todayStr();
  const visible = d.listings.filter((l) => l.status === "published" && l.verification.status !== "suspended");

  // 1. Academic catalogue
  const discRows: DisciplineRow[] = d.disciplines.map((x) => ({
    id: x.id,
    slug: x.slug,
    title: x.title,
    description: x.description || null,
    content: x.content || null,
    featuredImage: null,
    metaDescription: x.description || null,
    orderNo: x.orderNo,
  }));
  store.disciplines.splice(0, store.disciplines.length, ...discRows);

  const degRows: DegreeRow[] = d.degrees.map((x) => ({
    id: x.id,
    slug: x.slug,
    title: x.title,
    shortName: x.shortName || null,
    description: x.description || null,
    content: x.content || null,
    featuredImage: null,
    metaDescription: x.description || null,
    orderNo: x.orderNo,
    createdAt: new Date("2026-08-04T00:00:00Z"),
  }));
  store.degrees.splice(0, store.degrees.length, ...degRows);

  const degDiscLinks = d.degrees.flatMap((deg) => deg.disciplineIds.map((disciplineId) => ({ degreeId: deg.id, disciplineId })));
  store.degreeDisciplines.splice(0, store.degreeDisciplines.length, ...degDiscLinks);

  // 2. Universities
  const universityRows: UniversityRow[] = visible
    .filter((l) => l.kind === "university")
    .map((l, i) => {
      const baseId = starterNumericId(l.id, "starter-university-");
      const base = (baseId ? BASE_UNIVERSITIES.find((row) => row.id === baseId) : undefined) ?? BASE_UNIVERSITIES.find((row) => row.slug === l.slug);
      return {
        ...(base ?? {
          id: 100000 + l.num,
          country: "Nepal",
          state: l.province || null,
          street: null,
          postalCode: null,
          establishedOn: l.establishedYear ? String(l.establishedYear) : null,
          qsRanking: null,
          theRanking: null,
          logoSource: null,
          featuredImage: null,
          contact: null,
          videos: null,
          gallery: l.gallery ?? null,
          programs: null,
          levels: null,
          verifiedAt: null,
          sourceUrl: null,
          createdAt: new Date(l.createdAt),
        }),
        id: base?.id ?? 100000 + l.num,
        slug: l.slug,
        fullname: l.name,
        city: l.locality || base?.city || null,
        state: l.province || base?.state || null,
        street: l.address || null,
        establishedOn: l.establishedYear ? String(l.establishedYear) : (base?.establishedOn ?? null),
        typeOfInstitute: l.instituteType || base?.typeOfInstitute || null,
        orderNo: l.featured ? i : 50 + i,
        description: l.description || base?.description || null,
        metaDescription: l.description ? l.description.slice(0, 160) : base?.metaDescription || null,
        logo: l.logo,
        featuredImage: l.image,
        gallery: l.gallery ?? null,
        logoVerified: listingIsVerified(l, today),
        contact:
          l.website || l.email || l.phones.length
            ? {
                website_url: l.website || undefined,
                email: l.email || undefined,
                phone_number: l.phones.filter(Boolean).join(", ") || undefined,
              }
            : (base?.contact ?? null),
        verificationStatus: publicVerificationStatus(l, today),
        verifiedAt: l.verification.verifiedAt ? new Date(l.verification.verifiedAt) : null,
        sourceUrl: l.verification.sourceUrl || null,
        updatedAt: new Date(l.updatedAt),
      } as UniversityRow;
    });
  store.universities.splice(0, store.universities.length, ...universityRows);

  const degById = new Map(d.degrees.map((x) => [x.id, x]));
  const uniById = new Map(universityRows.map((x) => [x.id, x]));
  const progRows: ProgramRow[] = d.programs.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    code: p.code || null,
    duration: p.duration || null,
    credits: p.credits || null,
    language: p.language || null,
    eligibilityCriteria: p.eligibilityCriteria || null,
    fee: p.fee || null,
    curriculum: p.curriculum || null,
    learningOutcomes: p.learningOutcomes || null,
    deliveryType: p.deliveryType || null,
    deliveryMode: p.deliveryMode || null,
    careers: p.careers || null,
    metaDescription: excerpt(p.curriculum || p.careers || p.eligibilityCriteria, 160) || `${p.title} programme overview in Nepal.`,
    levelName: p.levelName || null,
    degrees: p.degreeIds.map((id) => degById.get(id)).filter(Boolean).map((deg) => ({ title: deg!.title, short_name: deg!.shortName, slug: deg!.slug })),
    universities: p.universityIds.map((id) => uniById.get(id)).filter(Boolean).map((u) => ({ fullname: u!.fullname, slug: u!.slug })),
    createdAt: new Date("2026-08-04T00:00:00Z"),
  }));
  store.programs.splice(0, store.programs.length, ...progRows);

  // 3. Institutions (schools, colleges, preschools) & structured relationships
  const ordered = [...visible].sort((a, b) => {
    const featured = Number(b.featured) - Number(a.featured);
    if (featured) return featured;
    const aStarter = a.id.startsWith("starter-");
    const bStarter = b.id.startsWith("starter-");
    if (aStarter !== bStarter) return aStarter ? 1 : -1;
    return aStarter ? a.num - b.num : b.num - a.num;
  });

  const insts: InstitutionRow[] = [];
  const instDegLinks: { institutionId: number; degreeId: number }[] = [];
  const instUniLinks: { institutionId: number; universityId: number }[] = [];

  ordered.forEach((l, i) => {
    const baseId = starterNumericId(l.id, "starter-org-");
    const base = (baseId ? BASE_INSTITUTIONS.find((row) => row.id === baseId) : undefined) ?? BASE_INSTITUTIONS.find((row) => row.slug === l.slug);
    const levels = l.levels && l.levels.length ? l.levels : base?.levels ? base.levels : levelsFor(l.kind);
    if (levels.length === 0) return;
    const instId = base?.id ?? 100000 + l.num;
    const phones = l.phones.filter(Boolean);
    const facilities = l.facilities.split("\n").map((s) => s.trim()).filter(Boolean).map((title) => ({ title }));
    const programs = l.courses.filter((c) => c.name.trim()).map((c) => ({ title: c.name, fee: c.fee || null, duration: c.duration || null }));
    const schoolCategories =
      l.schoolCategories && l.schoolCategories.length
        ? l.schoolCategories
        : l.kind === "preschool"
          ? [l.category || "Montessori"]
          : l.category
            ? [l.category]
            : (base?.schoolCategories ?? []);

    const row: InstitutionRow = {
      ...(base ?? {
        id: instId,
        slug: l.slug,
        name: l.name,
        levels,
        instituteType: null,
        establishedYear: null,
        websiteUrl: null,
        featuredImg: null,
        logo: null,
        logoSource: null,
        logoVerified: false,
        brochure: null,
        description: null,
        content: null,
        metaDescription: null,
        faqs: null,
        feeStructure: null,
        placement: null,
        scholarship: null,
        facilities: [],
        gallery: l.gallery ?? null,
        programs: [],
        contacts: [],
        admissions: null,
        rankings: null,
        boards: null,
        streams: null,
        googleMapUrl: null,
        district: null,
        city: null,
        street: null,
        country: "Nepal",
        schoolCategories: [],
        ageGroupLabel: null,
        minAgeMonths: null,
        maxAgeMonths: null,
        classesOffered: [],
        curriculumType: null,
        learningEnvironment: null,
        hasTransportation: null,
        transportationVerified: false,
        transportationNote: null,
        admissionRequirements: null,
        admissionStatus: "unverified",
        admissionDeadline: null,
        admissionUrl: null,
        facultyInfo: null,
        facultyVerified: false,
        verificationStatus: "unverified",
        verifiedAt: null,
        sourceUrl: null,
        sourceNote: null,
        orderNo: 50 + i,
        isVerified: false,
        isReferable: false,
        createdAt: new Date(l.createdAt),
        updatedAt: new Date(l.updatedAt),
      }),
      id: instId,
      slug: l.slug,
      name: l.name,
      levels,
      instituteType: l.instituteType || null,
      establishedYear: l.establishedYear,
      websiteUrl: l.website || null,
      featuredImg: l.image,
      logo: l.logo,
      logoSize: l.logoSize ?? "large",
      logoPosition: l.logoPosition ?? "bottom-left",
      logoSource: l.logo ? "institution_provided" : null,
      logoVerified: listingIsVerified(l, today),
      description: l.description || null,
      metaDescription: l.description ? l.description.slice(0, 160) : null,
      scholarship: l.scholarships || null,
      facilities,
      gallery: l.gallery ?? null,
      programs,
      contacts: phones.map((p) => ({ contact_number: p })),
      admissions: l.admissions ? [{ text: l.admissions }] : null,
      admissionRequirements: l.admissions || (base?.admissionRequirements ?? null),
      googleMapUrl: l.mapUrl || null,
      district: l.district || null,
      city: l.locality || null,
      street: l.address || null,
      schoolCategories,
      classesOffered: schoolCategories,
      verificationStatus: publicVerificationStatus(l, today),
      verifiedAt: l.verification.verifiedAt ? new Date(l.verification.verifiedAt) : null,
      sourceUrl: l.verification.sourceUrl || null,
      sourceNote: l.verification.source || (base?.sourceNote ?? null),
      orderNo: l.featured ? i : 50 + i,
      isVerified: listingIsVerified(l, today),
      createdAt: new Date(l.createdAt),
      updatedAt: new Date(l.updatedAt),
    };
    insts.push(row);

    const degIds = new Set(l.degreeIds ?? []);
    // Also link degrees implied by linked structured programmes.
    for (const pid of l.programIds ?? []) {
      const prog = d.programs.find((p) => p.id === pid);
      if (prog) for (const did of prog.degreeIds) degIds.add(did);
    }
    for (const degreeId of degIds) instDegLinks.push({ institutionId: instId, degreeId });
    for (const universityId of l.universityIds ?? []) instUniLinks.push({ institutionId: instId, universityId });
  });
  store.institutions.splice(0, store.institutions.length, ...insts);
  store.institutionDegrees.splice(0, store.institutionDegrees.length, ...instDegLinks);
  store.institutionUniversities.splice(0, store.institutionUniversities.length, ...instUniLinks);

  // 4. Consultancies
  const cons: ConsultancyRow[] = visible
    .filter((l) => l.kind === "consultancy")
    .map((l, i) => {
      const baseId = starterNumericId(l.id, "starter-consultancy-");
      const base = (baseId ? BASE_CONSULTANCIES.find((row) => row.id === baseId) : undefined) ?? BASE_CONSULTANCIES.find((row) => row.slug === l.slug);
      const destText = l.consultancy?.destinations.length
        ? l.consultancy.destinations.join(", ")
        : (base?.destination ?? null);
      return {
        id: base?.id ?? 100000 + l.num,
        slug: l.slug,
        title: l.name,
        destination: destText,
        location: l.address || l.locality || l.district || null,
        city: l.locality || null,
        district: l.district || null,
        street: l.address || null,
        country: "Nepal",
        featuredImage: l.bannerImage || l.image,
        logo: l.logo,
        logoSize: l.logoSize ?? "large",
        logoPosition: l.logoPosition ?? "bottom-left",
        logoSource: l.logo ? "institution_provided" : null,
        logoVerified: listingIsVerified(l, today),
        description: l.description || null,
        metaDescription: l.description ? l.description.slice(0, 160) : null,
        contact: l.phones.join(", ") || null,
        websiteUrl: l.website || null,
        googleMapUrl: l.mapUrl || null,
        videoUrl: null,
        pinned: l.featured,
        orderNo: l.featured ? i : 50 + i,
        isVerified: listingIsVerified(l, today),
        courses: l.courses.map((c) => ({ title: c.name, fee: c.fee || null })),
        createdAt: new Date(l.createdAt),
      } as ConsultancyRow;
    });
  store.consultancies.splice(0, store.consultancies.length, ...cons);

  // 5. Jobs
  const jobs: VacancyRow[] = d.jobs
    .filter((j) => isJobLive(j, today))
    .filter((j) => {
      const emp = d.listings.find((l) => l.id === j.employerId);
      return !emp || (emp.status === "published" && emp.verification.status !== "suspended");
    })
    .map((j) => {
      const baseJobId = starterNumericId(j.id, "starter-job-");
      const baseJob = (baseJobId ? BASE_VACANCIES.find((row) => row.id === baseJobId) : undefined) ?? BASE_VACANCIES.find((row) => row.slug === j.slug);
      return {
        id: baseJob?.id ?? 200000 + j.num,
        slug: j.slug,
        title: j.title,
        organization: j.employerName || null,
        description: j.description,
        content: baseJob && j.description === (baseJob.description ?? "") ? baseJob.content : null,
        featuredImage: null,
        pdfFile: null,
        metaDescription: excerpt(j.description, 160) || j.title,
        author: baseJob?.author ?? null,
        jobType: j.jobType,
        workMode: j.workMode,
        location: j.district || (j.workMode === "Remote" ? "Nepal (remote)" : null),
        stipend: j.stipend || null,
        category: j.category || null,
        deadline: j.deadline,
        createdAt: new Date(j.createdAt),
      };
    });
  store.vacancies.splice(0, store.vacancies.length, ...jobs);

  // 6. Academic resources (only published show on public queries; we keep archived/draft out of store or let status filter)
  const noteRows: StudyNoteRow[] = d.studyNotes.map((n) => ({
    id: n.id,
    slug: n.slug,
    title: n.title,
    educationLevel: n.educationLevel,
    institutionId: n.institutionId ?? null,
    universityId: n.universityId ?? null,
    degreeId: n.degreeId ?? null,
    programName: null,
    academicYear: n.academicYear || null,
    semester: null,
    subject: n.subject,
    chapterNumber: n.chapterNumber,
    chapterTitle: n.chapterTitle || null,
    topic: n.chapterTitle || null,
    noteType: n.noteType,
    summary: n.summary || null,
    content: n.content || null,
    keyConcepts: n.keyConcepts,
    formulas: n.formulas,
    questions: n.questions,
    coverImage: n.coverImage || null,
    pdfUrl: n.pdfUrl?.trim() || null,
    tags: [n.academicYear, n.subject, n.chapterTitle].filter(Boolean),
    authorName: "SARAS Editorial",
    reviewerName: n.reviewerName || null,
    sourceReference: n.sourceReference || null,
    sourceUrl: n.sourceUrl || null,
    isVerified: n.isVerified,
    verifiedAt: n.isVerified ? new Date(n.updatedAt) : null,
    status: n.status,
    metaDescription: (n.summary || n.title).slice(0, 300),
    viewCount: 0,
    downloadCount: 0,
    createdAt: new Date(n.updatedAt),
    updatedAt: new Date(n.updatedAt),
  }));
  store.studyNotes.splice(0, store.studyNotes.length, ...noteRows);

  const paperRows: ExamPaperRow[] = d.examPapers.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    paperKind: p.paperKind,
    educationLevel: p.educationLevel,
    boardOrBody: p.boardOrBody || null,
    institutionId: p.institutionId ?? null,
    universityId: p.universityId ?? null,
    degreeId: p.degreeId ?? null,
    examId: p.examId ?? null,
    programName: p.programName?.trim() || null,
    subject: p.subject,
    subjectCode: null,
    examYear: p.examYear,
    examYearBs: p.examYearBs || null,
    examCycle: p.examCycle || null,
    semester: null,
    fullMarks: p.fullMarks,
    passMarks: p.passMarks,
    durationMinutes: p.durationMinutes,
    questionsContent: p.questionsContent || null,
    pdfUrl: p.pdfUrl?.trim() || null,
    hasSolution: p.hasSolution,
    solutionContent: p.solutionContent || null,
    solutionPdfUrl: p.solutionPdfUrl?.trim() || null,
    solutionVerified: p.solutionVerified,
    sourceName: p.sourceName,
    sourceUrl: p.sourceUrl || null,
    authenticityVerified: p.paperKind === "past_paper" ? p.authenticityVerified : false,
    verifiedAt: p.paperKind === "past_paper" && p.authenticityVerified ? new Date(p.updatedAt) : null,
    verificationNote: p.verificationNote || null,
    status: p.status,
    metaDescription: `${p.title}: ${p.subject}, ${p.examYear}${p.boardOrBody ? ` (${p.boardOrBody})` : ""}.`,
    downloadCount: 0,
    createdAt: new Date(p.updatedAt),
    updatedAt: new Date(p.updatedAt),
  }));
  store.examPapers.splice(0, store.examPapers.length, ...paperRows);

  const scholRows: ScholarshipRow[] = d.scholarships
    .filter((sc) => sc.status === "published")
    .map((sc) => ({
      id: sc.id,
      slug: sc.slug,
      name: sc.name,
      category: sc.category || null,
      description: sc.description || null,
      amount: sc.amount || null,
      applicationDeadline: sc.applicationDeadline || null,
      author: "SARAS Editorial",
      contactInfo: sc.contactInfo || null,
      metaDescription: excerpt(sc.description, 160) || sc.name,
      featuredImage: null,
      orderNo: sc.orderNo,
      createdAt: new Date("2026-08-04T00:00:00Z"),
    }));
  store.scholarships.splice(0, store.scholarships.length, ...scholRows);

  const examRows: ExamRow[] = d.exams
    .filter((e) => e.status === "published")
    .map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      categoryName: e.categoryName || null,
      levelName: e.levelName || null,
      description: e.description || null,
      metaDescription: excerpt(e.description, 160) || e.title,
      affiliation: null,
      conductedBy: e.conductedBy || null,
      syllabus: e.syllabus || null,
      pastQuestion: null,
      examType: "Entrance / board examination",
      fullMarks: e.fullMarks || null,
      passMarks: null,
      questionsCount: null,
      questionType: null,
      duration: e.duration || null,
      normalFee: e.normalFee || null,
      lateFee: null,
      examDate: e.examDate || null,
      openingDate: e.openingDate || null,
      closingDate: e.closingDate || null,
      status: e.examStatus || null,
      createdAt: new Date("2026-08-04T00:00:00Z"),
    }));
  store.exams.splice(0, store.exams.length, ...examRows);

  const scRows: ShortCourseRow[] = d.shortCourses
    .filter((c) => c.status === "published")
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description || null,
      thumbnailImage: null,
      price: c.price || null,
      duration: c.duration || null,
      isFeatured: c.isFeatured,
      likesCount: 0,
      institutionName: c.institutionName || null,
      location: c.location || null,
      courseType: c.courseType || null,
      content: c.content || null,
      classTime: null,
      startDate: null,
      classDays: null,
      seatsAvailable: null,
      metaDescription: excerpt(c.description, 160) || c.title,
      isPremium: false,
      createdAt: new Date("2026-08-04T00:00:00Z"),
    }));
  store.shortCourses.splice(0, store.shortCourses.length, ...scRows);

  // 7. Objective 7-criterion scores
  const scoreRows: InstitutionScoreRow[] = d.scores.map((rec, i) => {
    const g = (key: string) => rec.criteria[key] ?? { score: null, verified: false, note: "", source: "" };
    return {
      id: i + 1,
      entityType: rec.entityType,
      entityId: rec.entityId,
      academicPerformance: g("academicPerformance").score,
      academicVerified: g("academicPerformance").verified,
      academicNote: g("academicPerformance").note || null,
      academicSource: g("academicPerformance").source || null,
      infrastructure: g("infrastructure").score,
      infrastructureVerified: g("infrastructure").verified,
      infrastructureNote: g("infrastructure").note || null,
      infrastructureSource: g("infrastructure").source || null,
      facultyQuality: g("facultyQuality").score,
      facultyVerified: g("facultyQuality").verified,
      facultyNote: g("facultyQuality").note || null,
      facultySource: g("facultyQuality").source || null,
      courseAvailability: g("courseAvailability").score,
      courseVerified: g("courseAvailability").verified,
      courseNote: g("courseAvailability").note || null,
      courseSource: g("courseAvailability").source || null,
      practicalExtracurricular: g("practicalExtracurricular").score,
      practicalVerified: g("practicalExtracurricular").verified,
      practicalNote: g("practicalExtracurricular").note || null,
      practicalSource: g("practicalExtracurricular").source || null,
      studentSupport: g("studentSupport").score,
      supportVerified: g("studentSupport").verified,
      supportNote: g("studentSupport").note || null,
      supportSource: g("studentSupport").source || null,
      accessibilityEnvironment: g("accessibilityEnvironment").score,
      accessibilityVerified: g("accessibilityEnvironment").verified,
      accessibilityNote: g("accessibilityEnvironment").note || null,
      accessibilitySource: g("accessibilityEnvironment").source || null,
      weights: null,
      overallScore: rec.overallScore,
      verifiedCriteriaCount: rec.verifiedCriteriaCount,
      methodologyVersion: "1.0",
      lastVerifiedAt: rec.lastVerifiedAt ? new Date(rec.lastVerifiedAt) : null,
      updatedBy: null,
      createdAt: new Date("2026-08-04T00:00:00Z"),
      updatedAt: new Date(rec.lastVerifiedAt ?? "2026-08-04T00:00:00Z"),
    };
  });
  store.institutionScores.splice(0, store.institutionScores.length, ...scoreRows);

  // 8. Landing sections & CMS pages
  const landingRows: LandingSectionRow[] = Object.values(d.landingSections).map((ov) => ({
    key: ov.key,
    label: ov.label ?? ov.key,
    eyebrow: ov.eyebrow ?? null,
    title: ov.title ?? null,
    titleLine2: ov.titleLine2 ?? null,
    subtitle: ov.subtitle ?? null,
    primaryCtaLabel: ov.primaryCtaLabel ?? null,
    primaryCtaHref: ov.primaryCtaHref ?? null,
    secondaryCtaLabel: ov.secondaryCtaLabel ?? null,
    secondaryCtaHref: ov.secondaryCtaHref ?? null,
    imageUrl: ov.imageUrl ?? null,
    imageAlt: ov.imageAlt ?? null,
    isVisible: ov.isVisible,
    sortOrder: ov.sortOrder,
    config: ov.config ?? {},
    updatedBy: null,
    updatedAt: new Date(),
  }));
  store.landingSections.splice(0, store.landingSections.length, ...landingRows);
  const draftRows: LandingSectionRow[] = Object.values(d.landingSectionDrafts ?? {}).map((ov) => ({
    key: ov.key,
    label: ov.label ?? ov.key,
    eyebrow: ov.eyebrow ?? null,
    title: ov.title ?? null,
    titleLine2: ov.titleLine2 ?? null,
    subtitle: ov.subtitle ?? null,
    primaryCtaLabel: ov.primaryCtaLabel ?? null,
    primaryCtaHref: ov.primaryCtaHref ?? null,
    secondaryCtaLabel: ov.secondaryCtaLabel ?? null,
    secondaryCtaHref: ov.secondaryCtaHref ?? null,
    imageUrl: ov.imageUrl ?? null,
    imageAlt: ov.imageAlt ?? null,
    isVisible: ov.isVisible,
    sortOrder: ov.sortOrder,
    config: ov.config ?? {},
    updatedBy: null,
    updatedAt: new Date(),
  }));
  store.landingSectionDrafts.splice(0, store.landingSectionDrafts.length, ...draftRows);

  const cmsRows: CmsPageRow[] = d.cmsPages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    eyebrow: p.eyebrow || null,
    subtitle: p.subtitle || null,
    heroImage: p.heroImage || null,
    heroImageAlt: p.heroImageAlt || null,
    template: "article",
    blocks: p.blocks,
    content: null,
    showInNav: false,
    navLabel: null,
    navOrder: 0,
    showInFooter: false,
    footerGroup: null,
    metaTitle: p.metaTitle || null,
    metaDescription: p.metaDescription || null,
    ogImage: null,
    keywords: p.keywords ?? [],
    noIndex: Boolean(p.noIndex),
    status: p.status,
    publishedAt: new Date(p.updatedAt),
    updatedBy: null,
    createdAt: new Date(p.updatedAt),
    updatedAt: new Date(p.updatedAt),
  }));
  store.cmsPages.splice(0, store.cmsPages.length, ...cmsRows);

  // 9. Districts, site config (incl. FAQs & legal drafts), enquiries
  const districtRows: DistrictRow[] = ALL_DISTRICTS.map((name, i) => ({ id: i + 1, name }));
  store.districts.splice(0, store.districts.length, ...districtRows);

  for (const k of Object.keys(store.siteConfig)) delete store.siteConfig[k];
  Object.assign(store.siteConfig, INITIAL_SITE_CONFIG);
  store.siteConfig.site_faq = JSON.stringify(d.faqs);
  for (const [k, v] of Object.entries(d.settings)) {
    if (v) store.siteConfig[k] = v;
    else if (!(k in INITIAL_SITE_CONFIG)) delete store.siteConfig[k];
  }

  store.contactMessages.splice(
    0,
    store.contactMessages.length,
    ...d.enquiries.map((e, i) => ({
      id: i + 1,
      name: e.name,
      email: e.email,
      phone: e.phone || null,
      subject: e.subject,
      message: e.message,
      isRead: e.status !== "new",
      status: e.status,
      adminNote: e.adminNote || null,
      createdAt: new Date(e.createdAt),
    })),
  );
}

export function resetStoreCache(): void {
  cache = null;
}
