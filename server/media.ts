// File uploads. The real type is read from the file's own bytes, never from its name.
// Public pictures are served from /media/..., private documents only to the signed-in admin.
import { actor, audit, bad, conflict, getSettings, HttpError, idParam, int, like, missing, paging, param, pick, randomToken, readJson, slugify, text, type Bucket, type Ctx, type FileStore, type Row } from "./core";

type Kind = { mime: string; ext: string; image: boolean };
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

export function sniff(b: Uint8Array): (Kind & { width: number | null; height: number | null }) | null {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && b[4] === 0x0d && b[5] === 0x0a) return { mime: "image/png", ext: "png", image: true, width: view.getUint32(16), height: view.getUint32(20) };
  if (b.length > 30 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") {
    const type = ascii(b, 12, 16);
    let size: [number, number] | null = null;
    if (type === "VP8X") size = [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    else if (type === "VP8 ") size = [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
    else if (type === "VP8L") size = [1 + (((b[22] & 0x3f) << 8) | b[21]), 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | (b[22] >> 6))];
    return size ? { mime: "image/webp", ext: "webp", image: true, width: size[0], height: size[1] } : null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { mime: "image/jpeg", ext: "jpg", image: true, width: view.getUint16(i + 7), height: view.getUint16(i + 5) };
      i += marker === 0xff ? 1 : 2 + view.getUint16(i + 2);
    }
    return null;
  }
  if (b.length > 8 && ascii(b, 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf", image: false, width: null, height: null };
  return null;
}

function store(c: Ctx): FileStore {
  if (!c.files) throw new HttpError(503, "File storage is not set up yet. Add the Supabase storage settings first.");
  return c.files;
}

async function readUpload(c: Ctx) {
  const settings = await getSettings(c.db);
  const most = Math.max(settings.max_image_mb, settings.max_document_mb) * 1_048_576;
  if (Number(c.req.headers.get("content-length") ?? 0) > most + 100_000) throw new HttpError(413, `The file is too large. The limit is ${most / 1_048_576} MB.`);
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw bad("The file could not be read. Please try again.");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") throw bad("Choose a file.");
  const data = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(data);
  if (!kind) throw bad("Only JPG, PNG, WebP and PDF files are accepted, and the file must not be damaged.");
  const max = kind.image ? settings.max_image_mb : settings.max_document_mb;
  if (data.length > max * 1_048_576) throw new HttpError(413, `The file is too large. The limit is ${max} MB for ${kind.image ? "pictures" : "documents"}.`);
  if (kind.image && (!kind.width || !kind.height || kind.width > 8000 || kind.height > 8000)) throw bad("The picture must be at most 8000 x 8000 pixels.");
  const name = (file.name || "file").replace(/[^\w.() -]+/g, "_").slice(0, 120);
  return { form, data, kind, name };
}

export async function upload(c: Ctx) {
  const files = store(c);
  const { form, data, kind, name } = await readUpload(c);
  const visibility = pick(form.get("visibility") ?? "public", ["public", "private"] as const, "visibility") as Bucket;
  const category = pick(form.get("category") ?? "image", ["image", "logo", "banner", "document", "payment"] as const, "category");
  if (category === "payment" && visibility === "public") throw bad("Payment files are always private.");
  const key = `${c.now.toISOString().slice(0, 7).replace("-", "/")}/${randomToken(8)}-${slugify(name.replace(/\.[^.]+$/, "")).slice(0, 40) || "file"}.${kind.ext}`;
  await files.put(visibility, key, data, kind.mime);
  try {
    const [row] = await c.db.query(
      `INSERT INTO media_assets (filename, original_name, url, mime_type, size_bytes, category, alt_text, uploaded_by, visibility, storage_key, width, height, sha256, related_entity, related_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [key.split("/").pop(), name, visibility === "public" ? `/media/${key}` : null, kind.mime, data.length, category, text(form.get("alt"), "Description", { max: 300 }), actor(c).id, visibility, key, kind.width, kind.height, null, text(form.get("relatedEntity"), "Section", { max: 40 }), int(form.get("relatedId"), "Record")],
    );
    await audit(c.db, actor(c), { action: "media.uploaded", entity: "media_assets", id: row.id, summary: `Uploaded ${name} (${visibility})` });
    return row;
  } catch (error) {
    await files.remove(visibility, key).catch(() => undefined); // never leave a file nobody can find
    throw error;
  }
}

/** Replaces the content but keeps every page that uses the picture working. */
export async function replace(c: Ctx) {
  const files = store(c);
  const { data, kind, name } = await readUpload(c);
  const [row] = await c.db.query("SELECT * FROM media_assets WHERE id = $1", [idParam(c)]);
  if (!row?.storage_key) throw missing("File");
  if (row.mime_type !== kind.mime) throw bad(`Replace this with the same type of file (${row.mime_type.split("/")[1]}).`);
  await files.put(row.visibility, row.storage_key, data, kind.mime);
  await c.db.query("UPDATE media_assets SET original_name = $2, size_bytes = $3, width = $4, height = $5, sha256 = $6, updated_at = now() WHERE id = $1", [row.id, name, data.length, kind.width, kind.height, null]);
  await audit(c.db, actor(c), { action: "media.replaced", entity: "media_assets", id: row.id, summary: `Replaced ${row.original_name} with ${name}` });
  return { ok: true };
}

export async function list(c: Ctx) {
  const { page, size, offset } = paging(c, 40);
  const values: unknown[] = [];
  const where: string[] = [];
  if (param(c, "q")) where.push(`(original_name ILIKE $${values.push(like(param(c, "q")))} OR alt_text ILIKE $${values.length})`);
  if (param(c, "category")) where.push(`category = $${values.push(param(c, "category"))}`);
  if (param(c, "visibility")) where.push(`visibility = $${values.push(param(c, "visibility"))}`);
  const sql = `FROM media_assets${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  const items = await c.db.query(`SELECT * ${sql} ORDER BY id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number; bytes: number }>(`SELECT count(*)::int AS n, coalesce(sum(size_bytes), 0)::bigint AS bytes ${sql}`, values);
  return { items, total: count.n, bytes: count.bytes, page, pages: Math.max(1, Math.ceil(count.n / size)), ready: Boolean(c.files) };
}

export async function edit(c: Ctx) {
  const b = await readJson(c.req);
  const [row] = await c.db.query("UPDATE media_assets SET alt_text = $2, updated_at = now() WHERE id = $1 RETURNING id", [idParam(c), text(b.alt, "Description", { max: 300 })]);
  if (!row) throw missing("File");
  return { ok: true };
}

const USED_IN: [string, string][] = [
  ["institutions", "logo"], ["institutions", "featured_img"], ["institutions", "banner_image"], ["institutions", "gallery"], ["universities", "logo"], ["universities", "featured_image"], ["consultancies", "logo"], ["consultancies", "featured_image"],
  ["degrees", "featured_image"], ["disciplines", "featured_image"], ["scholarships", "featured_image"], ["short_courses", "thumbnail_image"], ["study_notes", "pdf_url"], ["exam_papers", "pdf_url"], ["exam_papers", "solution_pdf_url"],
  ["cms_pages", "hero_image"], ["cms_pages", "content"], ["cms_pages", "blocks"], ["landing_sections", "image_url"], ["ad_campaigns", "image_url"], ["site_config", "value"],
];

export async function remove(c: Ctx) {
  const id = idParam(c);
  const [row] = await c.db.query("SELECT * FROM media_assets WHERE id = $1", [id]);
  if (!row) throw missing("File");
  if (row.url) {
    const checks = USED_IN.map(([t, col]) => `SELECT '${t}' AS place FROM ${t} WHERE ${col}::text LIKE $1`).join(" UNION ALL ");
    const used = await c.db.query(`${checks} LIMIT 1`, [like(row.url)]);
    if (used.length) throw conflict(`This file is still used in ${used[0].place.replace(/_/g, " ")}. Remove it there first.`);
  }
  const [linked] = await c.db.query("SELECT 1 AS x FROM payments WHERE evidence_media_id = $1 UNION ALL SELECT 1 FROM expenses WHERE attachment_media_id = $1 LIMIT 1", [id]);
  if (linked) throw conflict("This file belongs to a payment or expense record and has to be kept.");
  await c.db.query("DELETE FROM media_assets WHERE id = $1", [id]);
  if (row.storage_key && c.files) await c.files.remove(row.visibility, row.storage_key).catch(() => undefined);
  await audit(c.db, actor(c), { action: "media.deleted", entity: "media_assets", id, summary: `Deleted ${row.original_name}` });
  return { ok: true };
}

async function respond(files: FileStore, row: Row, cache: string): Promise<Response> {
  const file = await files.get(row.visibility, row.storage_key);
  if (!file) throw missing("File");
  return new Response(file.body as BodyInit, {
    headers: {
      "content-type": row.mime_type, "cache-control": cache, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": `${row.mime_type === "application/pdf" ? "inline" : "inline"}; filename="${row.filename}"`,
    },
  });
}

/** /media/... for everyone. The key is looked up first, so private files can never leak through here. */
export async function servePublic(c: Ctx): Promise<Response> {
  const key = decodeURIComponent(c.url.pathname.slice("/media/".length));
  const [row] = await c.db.query("SELECT visibility, storage_key, mime_type, filename FROM media_assets WHERE storage_key = $1 AND visibility = 'public'", [key]);
  if (!row) throw missing("File");
  return respond(store(c), row, "public, max-age=3600, s-maxage=86400");
}

export async function serveAdmin(c: Ctx): Promise<Response> {
  const [row] = await c.db.query("SELECT visibility, storage_key, mime_type, filename FROM media_assets WHERE id = $1 AND storage_key IS NOT NULL", [idParam(c)]);
  if (!row) throw missing("File");
  return respond(store(c), row, "private, no-store");
}

/* ------------------------------------------------------------------ */
/* Supabase Storage                                                    */
/* ------------------------------------------------------------------ */
export function supabaseFiles(url: string, key: string, fetcher: typeof fetch = fetch): FileStore {
  const base = `${url.replace(/\/+$/, "")}/storage/v1/object`;
  // New secret keys (sb_secret_...) go only in the apikey header. Old service_role keys need both.
  const auth: Record<string, string> = key.startsWith("sb_") ? { apikey: key } : { apikey: key, authorization: `Bearer ${key}` };
  const bucket = (b: Bucket) => `saras-${b}`;
  const path = (b: Bucket, k: string) => `${bucket(b)}/${k.split("/").map(encodeURIComponent).join("/")}`;
  const failed = (what: string, res: Response) => new HttpError(502, `File storage could not ${what} (${res.status}). Please try again.`);
  return {
    async put(b, k, data, type) {
      const res = await fetcher(`${base}/${path(b, k)}`, { method: "POST", headers: { ...auth, "content-type": type, "x-upsert": "true", "cache-control": "max-age=3600" }, body: data as BodyInit });
      if (!res.ok) throw failed("save the file", res);
    },
    async get(b, k) {
      const res = await fetcher(`${base}/authenticated/${path(b, k)}`, { headers: auth });
      if (res.status === 404 || res.status === 400) return null;
      if (!res.ok || !res.body) throw failed("open the file", res);
      return { body: res.body, contentType: res.headers.get("content-type") ?? "application/octet-stream" };
    },
    async remove(b, k) {
      const res = await fetcher(`${base}/${bucket(b)}`, { method: "DELETE", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ prefixes: [k] }) });
      if (!res.ok) throw failed("delete the file", res);
    },
  };
}
