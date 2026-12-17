// SARAS Super Admin data layer (browser-side prototype — NOT a production backend).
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
import { excerpt, safeHttpUrl } from "@/lib/site";

export * from "@/lib/admin-types";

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
  const payload: AdminData = includePii
    ? d
    : {
        ...d,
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
        ? "SARAS browser-prototype full backup. Excludes authentication credentials and password hashes. Contains private enquiries and payment proofs — store securely."
        : "SARAS browser-prototype catalogue backup. Excludes authentication credentials, password hashes, enquiries, payment proof images, advertiser contacts, and audit logs.",
      data: payload,
    },
    null,
    2,
  );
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
  if (rec.lockedUntil > now) {
    return { ok: false, error: "Too many failed attempts. Try again later.", lockedMinutes: Math.ceil((rec.lockedUntil - now) / 60000) };
  }
  const e = email.trim().toLowerCase();
  const hash = await deriveHash(password, unb64(rec.salt), rec.iter);
  const match = timingSafeEqualStr(e, rec.email) && timingSafeEqualStr(hash, rec.hash);
  if (!match) {
    rec.failed += 1;
    if (rec.failed >= LOCK_AFTER) {
      rec.failed = 0;
      rec.lockedUntil = now + LOCK_MS;
    }
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    const d = loadData();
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
  const rec = readAuth();
  if (!rec) return { ok: false, error: "No account." };
  if (!getSession()) return { ok: false, error: "Please sign in first." };
  const hash = await deriveHash(current, unb64(rec.salt), rec.iter);
  if (!timingSafeEqualStr(hash, rec.hash)) return { ok: false, error: "Current password is incorrect." };
  const weak = validatePasswordStrength(next);
  if (weak) return { ok: false, error: weak };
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

export function getSession(): { email: string; expires: number } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const rec = readAuth();
    if (!rec || !rec.sessionToken) return null;
    const s = JSON.parse(raw) as { email?: unknown; token?: unknown; expires?: unknown };
    if (
      typeof s.email !== "string" ||
      typeof s.token !== "string" ||
      typeof s.expires !== "number" ||
      !Number.isFinite(s.expires) ||
      s.expires < Date.now() ||
      !timingSafeEqualStr(s.email, rec.email) ||
      !timingSafeEqualStr(s.token, rec.sessionToken)
    ) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { email: s.email, expires: s.expires };
  } catch {
    return null;
  }
}

export function logout(): void {
  const d = loadData();
  audit(d, "logout", "auth", "Super Admin signed out");
  try {
    persist();
  } catch {
    /* ignore */
  }
  const rec = readAuth();
  if (rec) {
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
    featured: l.featured,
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
/* Academic resources (Phase 1.3 — source & review gates)               */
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
/* Homepage & CMS management (Phase 1.4)                                */
/* ------------------------------------------------------------------ */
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
  return Boolean(loadData().listings.find((x) => x.slug === slug)?.featured);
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
export function addEnquiry(e: Omit<Enquiry, "id" | "status" | "adminNote" | "createdAt">): void {
  const d = loadData();
  d.enquiries.unshift({ ...e, id: uid("enq"), status: "new", adminNote: "", createdAt: nowIso() });
  if (d.enquiries.length > 1000) d.enquiries.length = 1000;
  try {
    persist();
  } catch {
    /* storage full: held in memory for this session */
  }
  syncPublicStore();
  notify();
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
          existingPay.advertiserName = adv?.company ?? "—";
          existingPay.packageName = pk?.name ?? "Custom / negotiated";
          existingPay.updatedAt = now;
        } else if (!existingPay && input.price > 0) {
          d.payments.unshift({
            id: uid("pay"),
            campaignId: c.id,
            advertiserId: input.advertiserId,
            advertiserName: adv?.company ?? "—",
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
            advertiserName: adv?.company ?? "—",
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
              advertiserName: adv?.company ?? "—",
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
          advertiserName: adv?.company ?? "—",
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
          advertiserName: advById.get(c.advertiserId) ?? "—",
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
          gallery: null,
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
        gallery: null,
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
      logoSource: l.logo ? "institution_provided" : null,
      logoVerified: listingIsVerified(l, today),
      description: l.description || null,
      metaDescription: l.description ? l.description.slice(0, 160) : null,
      scholarship: l.scholarships || null,
      facilities,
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
        featuredImage: l.image,
        logo: l.logo,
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
    metaDescription: `${p.title} — ${p.subject}, ${p.examYear}${p.boardOrBody ? ` (${p.boardOrBody})` : ""}.`,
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
