// Shared server types, errors, validation and settings.
// This folder uses only web standards (Request, Response, crypto), so the same code runs on
// Cloudflare, in Node for the tests, and inside the browser for the preview.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export interface Db {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

export type Bucket = "public" | "private";
export interface FileStore {
  put(bucket: Bucket, key: string, data: Uint8Array, contentType: string): Promise<void>;
  get(bucket: Bucket, key: string): Promise<{ body: Uint8Array | ReadableStream<Uint8Array>; contentType: string } | null>;
  remove(bucket: Bucket, key: string): Promise<void>;
}

export interface ServerOptions {
  db: Db;
  files: FileStore | null;
  /** Allowed browser origin. Defaults to the origin of the request itself. */
  siteOrigin?: string;
  cronSecret?: string;
  /** Only the in-browser preview sets this. It allows creating the first admin on screen. */
  previewMode?: boolean;
  /** Browsers do not allow cookie headers on requests a page makes to itself, so the preview keeps its session here. */
  previewSession?: { get(): string | null; set(token: string | null): void };
  ip?: string;
  now?: Date;
}

export interface Admin {
  id: number;
  email: string;
  name: string;
  sessionId: string;
}

export interface Ctx extends ServerOptions {
  req: Request;
  url: URL;
  params: Record<string, string>;
  now: Date;
  ip: string;
  admin: Admin | null;
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
export const bad = (message: string) => new HttpError(400, message);
export const missing = (what = "Record") => new HttpError(404, `${what} not found.`);
export const conflict = (message: string) => new HttpError(409, message);

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers },
  });
}

export async function readJson(req: Request, maxBytes = 512_000): Promise<Row> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new HttpError(415, "Send this request as JSON.");
  const raw = await req.text();
  if (raw.length > maxBytes) throw new HttpError(413, "That request is too large.");
  try {
    const value: unknown = JSON.parse(raw || "{}");
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Row;
  } catch {
    /* handled below */
  }
  throw bad("The request could not be read.");
}

/** The signed-in admin. Every admin route is already guarded; this keeps the type honest. */
export function actor(c: Ctx): Admin {
  if (!c.admin) throw new HttpError(401, "Sign in to continue.");
  return c.admin;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */
export function text(v: unknown, label: string, opts: { max?: number; required?: boolean } = {}): string | null {
  if (v !== null && v !== undefined && typeof v !== "string" && typeof v !== "number") throw bad(`${label} must be text.`);
  const s = String(v ?? "").replace(/\u0000/g, "").trim();
  const max = opts.max ?? 200;
  if (!s) {
    if (opts.required) throw bad(`${label} is required.`);
    return null;
  }
  if (s.length > max) throw bad(`${label} is too long. The maximum is ${max} characters.`);
  return s;
}

export function must(v: unknown, label: string, max = 200): string {
  return text(v, label, { max, required: true }) as string;
}

export function day(v: unknown, label: string): string | null {
  const s = text(v, label, { max: 10 });
  if (!s) return null;
  const d = new Date(`${s}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw bad(`${label} is not a valid date.`);
  return s;
}

export function mustDay(v: unknown, label: string): string {
  const s = day(v, label);
  if (!s) throw bad(`${label} is required.`);
  return s;
}

export function int(v: unknown, label: string, opts: { min?: number; max?: number } = {}): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  if (!Number.isInteger(n)) throw bad(`${label} must be a whole number.`);
  if (n < (opts.min ?? 0) || n > (opts.max ?? 2_000_000_000)) throw bad(`${label} is out of range.`);
  return n;
}

export function idParam(c: Ctx, name = "id"): number {
  const n = Number(c.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw missing();
  return n;
}

export function email(v: unknown, label = "Email", required = false): string | null {
  const s = text(v, label, { max: 160, required });
  if (s && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(s)) throw bad(`${label} is not a valid email address.`);
  return s ? s.toLowerCase() : null;
}

export function webUrl(v: unknown, label: string): string | null {
  const s = text(v, label, { max: 600 });
  if (!s) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw bad(`${label} must be a full web address starting with https://`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw bad(`${label} must start with https:// or http://`);
  return u.toString();
}

/** Images must be files on this website, never an outside address. */
export function siteImage(v: unknown, label: string): string | null {
  const s = text(v, label, { max: 400 });
  if (s && !/^\/(images|uploads|logos|media)\/[\w./-]+$/.test(s)) throw bad(`${label} must be chosen from the media library.`);
  if (s?.includes("..")) throw bad(`${label} is not a valid file path.`);
  return s;
}

export function pick<T extends string>(v: unknown, options: readonly T[], label: string): T {
  if (typeof v !== "string" || !options.includes(v as T)) throw bad(`Choose a valid ${label.toLowerCase()}.`);
  return v as T;
}

const UNSAFE_HTML = /<\s*\/?\s*(script|iframe|object|embed|link|meta|style|form|base|svg)\b|<[^>]*\son[a-z]+\s*=|(href|src)\s*=\s*["']?\s*(javascript|vbscript|data)\s*:/i;
export function html(v: unknown, label: string, max = 60_000): string | null {
  const s = text(v, label, { max });
  if (s && UNSAFE_HTML.test(s)) throw bad(`${label} contains code that is not allowed. Use simple text, headings, lists and links.`);
  return s;
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
}

/* ------------------------------------------------------------------ */
/* Money: always whole minor units, never floating point               */
/* ------------------------------------------------------------------ */
export function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

export function money(v: unknown, currency: string, label: string, opts: { zero?: boolean; negative?: boolean } = {}): number {
  const digits = currencyDigits(currency);
  const s = String(v ?? "").replace(/[,\s]/g, "");
  const m = /^(-)?(\d{1,11})(?:\.(\d+))?$/.exec(s);
  if (!m || (m[1] && !opts.negative)) throw bad(`${label} must be an amount such as 1500 or 1500.50.`);
  const fraction = m[3] ?? "";
  if (fraction.length > digits) throw bad(`${label} can have at most ${digits} decimal places.`);
  const minor = Number(m[2]) * 10 ** digits + Number((fraction || "0").padEnd(digits, "0") || 0);
  if (minor === 0 && !opts.zero) throw bad(`${label} must be more than zero.`);
  return m[1] ? -minor : minor;
}

export function formatMoney(minor: number, currency: string): string {
  const digits = currencyDigits(currency);
  const value = minor / 10 ** digits;
  return `${currency} ${value.toLocaleString("en-US", { minimumFractionDigits: minor % 10 ** digits ? digits : 0, maximumFractionDigits: digits })}`;
}

/* ------------------------------------------------------------------ */
/* Calendar dates in the business timezone                             */
/* ------------------------------------------------------------------ */
export function businessDay(now: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** One calendar month later. 31 January becomes the last day of February. */
export function addMonth(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */
export interface Settings {
  timezone: string;
  currency: string;
  business_name: string;
  business_address: string;
  business_email: string;
  business_phone: string;
  receipt_footer: string;
  payment_instructions: string;
  payment_account_name: string;
  payment_qr_media_id: number | null;
  reminder_days_first: number;
  reminder_days_final: number;
  max_image_mb: number;
  max_document_mb: number;
}

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.query<{ key: string; value: unknown }>("SELECT key, value FROM admin_settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as unknown as Settings;
}

export const today = (c: Ctx, s: Pick<Settings, "timezone">) => businessDay(c.now, s.timezone);

/* ------------------------------------------------------------------ */
/* Audit log, document numbers, rate limits, hashing                   */
/* ------------------------------------------------------------------ */
export interface AuditEntry {
  action: string;
  entity: string;
  id?: string | number | null;
  summary: string;
  before?: unknown;
  after?: unknown;
}

export async function audit(db: Db, who: { id: number | null; email: string }, e: AuditEntry): Promise<void> {
  await db.query(
    "INSERT INTO audit_logs (action, entity, entity_id, summary, before_value, after_value, actor_id, actor_email) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8)",
    [e.action, e.entity, e.id == null ? null : String(e.id), e.summary.slice(0, 500), e.before === undefined ? null : JSON.stringify(e.before), e.after === undefined ? null : JSON.stringify(e.after), who.id, who.email],
  );
}

/** Only the fields that really changed, so the audit log stays readable. */
export function changes(before: Row, after: Row): { before: Row; after: Row; keys: string[] } {
  const norm = (v: unknown) => JSON.stringify(v instanceof Date ? v.toISOString() : (v ?? null));
  const keys = Object.keys(after).filter((k) => k !== "updated_at" && norm(before[k]) !== norm(after[k]));
  return { keys, before: Object.fromEntries(keys.map((k) => [k, before[k] ?? null])), after: Object.fromEntries(keys.map((k) => [k, after[k] ?? null])) };
}

/** Gap-free yearly numbers such as RCT-2026-00012. Must run inside a transaction. */
export async function nextNumber(db: Db, kind: string, year: number): Promise<string> {
  const [row] = await db.query<{ last_value: number }>(
    "INSERT INTO document_counters (kind, year, last_value) VALUES ($1, $2, 1) ON CONFLICT (kind, year) DO UPDATE SET last_value = document_counters.last_value + 1 RETURNING last_value",
    [kind, year],
  );
  return `${kind}-${year}-${String(row.last_value).padStart(5, "0")}`;
}

export async function sha256(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 32): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function limit(c: Ctx, name: string, who: string, max: number, windowSeconds: number): Promise<void> {
  const start = new Date(Math.floor(c.now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const bucket = `${name}:${(await sha256(who)).slice(0, 24)}`;
  const [row] = await c.db.query<{ hits: number }>(
    "INSERT INTO rate_limits (bucket, window_start, hits) VALUES ($1, $2, 1) ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits",
    [bucket, start.toISOString()],
  );
  if (row.hits > max) throw new HttpError(429, "Too many requests. Please wait a few minutes and try again.");
}

export function paging(c: Ctx, size = 25): { page: number; size: number; offset: number } {
  const page = Math.max(1, Math.min(10_000, Number(c.url.searchParams.get("page")) || 1));
  return { page, size, offset: (page - 1) * size };
}

export const param = (c: Ctx, name: string) => (c.url.searchParams.get(name) ?? "").trim();
export const like = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
