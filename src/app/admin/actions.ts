"use server";
// Phase 6 — all admin mutations. Every action re-checks the session.
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { getAdminUser, login, logout, requireAdmin } from "@/lib/admin/auth";
import { getEntity } from "@/lib/admin/entities";
import { invalidateLogoCache } from "@/lib/logo-resolver";
import { computeOverall, SCORE_CRITERIA } from "@/lib/scoring";

const str = (fd: FormData, name: string): string | null => {
  const v = fd.get(name);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
};

function revalidatePublic() {
  revalidatePath("/", "layout");
  revalidatePath("/notes");
  revalidatePath("/past-papers");
  revalidatePath("/early-childhood");
  revalidatePath("/search");
  revalidatePath("/p", "layout");
}

/* ------------------------------------------------------------------ */
/* Auth                                                                 */
/* ------------------------------------------------------------------ */
export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");
  const result = await login(email, password);
  if (!result.ok) {
    redirect(`/admin/login?error=${encodeURIComponent(result.error ?? "Sign-in failed")}`);
  }
  revalidatePath("/admin", "layout");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

/* ------------------------------------------------------------------ */
/* Generic entity create / update / delete                              */
/* ------------------------------------------------------------------ */
function parseField(type: string, raw: FormDataEntryValue | null): unknown {
  if (type === "boolean") return raw === "on" || raw === "true" || raw === "1";
  const value = typeof raw === "string" ? raw.trim() : "";
  if (type === "number") {
    if (value === "") return null;
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) ? n : null;
  }
  if (type === "json") {
    if (value === "") return null;
    return JSON.parse(value);
  }
  if (type === "list") {
    if (value === "") return [];
    return value.split(",").map((x) => x.trim()).filter(Boolean);
  }
  return value === "" ? null : value;
}

export async function saveEntityAction(formData: FormData) {
  const user = await requireAdmin();
  const entityKey = String(formData.get("__entity") ?? "");
  const entity = getEntity(entityKey);
  if (!entity) redirect("/admin?error=Unknown%20entity");

  const rawId = String(formData.get("__id") ?? "").trim();
  const isEdit = rawId !== "" && rawId !== "new";
  const values: Record<string, unknown> = {};

  try {
    for (const field of entity.fields) {
      if (field.readOnly) continue;
      values[field.name] = parseField(field.type, formData.get(`field__${field.name}`));
    }
  } catch {
    redirect(`/admin/${entityKey}/${isEdit ? rawId : "new"}?error=${encodeURIComponent("Invalid JSON in one of the fields")}`);
  }

  // Required field check (server-side).
  for (const field of entity.fields) {
    if (field.required && (values[field.name] === null || values[field.name] === undefined || values[field.name] === "")) {
      redirect(`/admin/${entityKey}/${isEdit ? rawId : "new"}?error=${encodeURIComponent(`${field.label} is required`)}`);
    }
  }

  // Slug generation / uniqueness.
  if ("slug" in values) {
    const source = (values.slug as string | null) || (values.title as string | null) || (values.name as string | null) || (values.fullname as string | null) || "";
    const base = source || "item";
    let candidate = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";
    const excludeId = isEdit ? (entity.pk === "id" ? Number(rawId) : rawId) : undefined;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const rows = await db
        .select({ id: entity.table.id ?? entity.table.key })
        .from(entity.table)
        .where(eq(entity.table.slug, candidate))
        .limit(1);
      if (rows.length === 0) break;
      const existingId = (rows[0] as unknown as { id?: number; key?: string }).id;
      if (excludeId !== undefined && String(existingId) === String(excludeId)) break;
      candidate = `${candidate.replace(/-\d+$/, "")}-${attempt + 2}`;
    }
    values.slug = candidate;
  }

  try {
    if (isEdit) {
      const pkValue = entity.pk === "id" ? Number(rawId) : rawId;
      await db
        .update(entity.table)
        .set(values as never)
        .where(eq(entity.table[entity.pk], pkValue as never));
    } else {
      const insertValues = { ...values } as Record<string, unknown>;
      // Tables migrated from the original directory use an explicit integer id.
      if (entity.pk === "id" && !entity.serialPk) {
        const [maxRow] = await db
          .select({ next: sql<number>`coalesce(max(${entity.table.id}), 0) + 1` })
          .from(entity.table);
        insertValues.id = Number((maxRow as { next?: number } | undefined)?.next ?? 1);
      }
      await db.insert(entity.table).values(insertValues as never);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save";
    redirect(`/admin/${entityKey}/${isEdit ? rawId : "new"}?error=${encodeURIComponent(message.slice(0, 200))}`);
  }

  revalidatePublic();
  revalidatePath(`/admin/${entityKey}`);
  redirect(`/admin/${entityKey}?saved=1&by=${encodeURIComponent(user.email)}`);
}

export async function deleteEntityAction(formData: FormData) {
  await requireAdmin();
  const entityKey = String(formData.get("__entity") ?? "");
  const entity = getEntity(entityKey);
  const id = String(formData.get("__id") ?? "");
  if (!entity || !entity.canDelete || !id) redirect("/admin");
  try {
    const value = entity.pk === "id" ? Number(id) : id;
    await db.delete(entity.table).where(eq(entity.table[entity.pk], value as never));
  } catch {
    redirect(`/admin/${entityKey}?error=${encodeURIComponent("This record is referenced elsewhere and cannot be deleted.")}`);
  }
  revalidatePublic();
  redirect(`/admin/${entityKey}?deleted=1`);
}

/* ------------------------------------------------------------------ */
/* 7-criterion score editor                                             */
/* ------------------------------------------------------------------ */
export async function saveScoreAction(formData: FormData) {
  const user = await requireAdmin();
  const entityType = String(formData.get("entityType") ?? "institution") === "university" ? "university" : "institution";
  const entityId = Number(formData.get("entityId"));
  if (!Number.isFinite(entityId)) redirect("/admin/scores?error=Invalid%20record");

  const payload: Record<string, unknown> = {};
  for (const c of SCORE_CRITERIA) {
    const raw = formData.get(`score__${c.key}`);
    const value = typeof raw === "string" && raw.trim() !== "" ? Math.max(0, Math.min(100, Math.round(Number(raw)))) : null;
    payload[c.key] = Number.isFinite(value as number) ? value : null;
    payload[c.verifiedField as string] = formData.get(`verified__${c.key}`) === "on";
    payload[c.noteField as string] = str(formData, `note__${c.key}`);
    payload[c.sourceField as string] = str(formData, `source__${c.key}`);
  }

  const computed = computeOverall(payload as never);
  const values = {
    ...payload,
    entityType,
    entityId,
    overallScore: computed.overall,
    verifiedCriteriaCount: computed.verifiedCount,
    methodologyVersion: str(formData, "methodologyVersion") ?? "1.0",
    lastVerifiedAt: computed.verifiedCount > 0 ? new Date() : null,
    updatedBy: user.id,
    updatedAt: new Date(),
  };

  try {
    const existing = await db
      .select({ id: s.institutionScores.id })
      .from(s.institutionScores)
      .where(and(eq(s.institutionScores.entityType, entityType), eq(s.institutionScores.entityId, entityId)))
      .limit(1);
    if (existing.length > 0) {
      await db.update(s.institutionScores).set(values as never).where(eq(s.institutionScores.id, existing[0].id));
    } else {
      await db.insert(s.institutionScores).values(values as never);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save score";
    redirect(`/admin/scores/${entityType}/${entityId}?error=${encodeURIComponent(message.slice(0, 200))}`);
  }

  revalidatePublic();
  revalidatePath("/admin/scores");
  redirect(`/admin/scores/${entityType}/${entityId}?saved=1`);
}

/* ------------------------------------------------------------------ */
/* Site settings                                                        */
/* ------------------------------------------------------------------ */
export async function saveSettingsAction(formData: FormData) {
  await requireAdmin();
  const keys = formData.getAll("__keys").map(String);
  for (const key of keys) {
    const value = formData.get(`value__${key}`);
    if (typeof value !== "string") continue;
    await db
      .insert(s.siteConfig)
      .values({ key, value: value.trim(), updatedAt: new Date() })
      .onConflictDoUpdate({ target: s.siteConfig.key, set: { value: value.trim(), updatedAt: new Date() } });
  }
  const newKey = str(formData, "__newKey");
  const newValue = str(formData, "__newValue");
  if (newKey && newValue) {
    await db
      .insert(s.siteConfig)
      .values({ key: newKey, value: newValue, updatedAt: new Date() })
      .onConflictDoUpdate({ target: s.siteConfig.key, set: { value: newValue, updatedAt: new Date() } });
  }
  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=1");
}

/* ------------------------------------------------------------------ */
/* Contact inbox                                                        */
/* ------------------------------------------------------------------ */
export async function updateMessageAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) redirect("/admin/inbox");
  await db
    .update(s.contactMessages)
    .set({
      status: String(formData.get("status") ?? "new"),
      isRead: formData.get("isRead") === "on",
      adminNote: str(formData, "adminNote"),
    })
    .where(eq(s.contactMessages.id, id));
  redirect("/admin/inbox?saved=1");
}

/* ------------------------------------------------------------------ */
/* Media library                                                        */
/* ------------------------------------------------------------------ */
const UPLOAD_DIRS: Record<string, string> = {
  logo: "logos",
  pdf: "papers",
  image: "images",
  banner: "images",
};

const ALLOWED_TYPES: Record<string, string[]> = {
  logo: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
  image: ["image/png", "image/jpeg", "image/webp"],
  banner: ["image/png", "image/jpeg", "image/webp"],
  pdf: ["application/pdf"],
};

export async function uploadMediaAction(formData: FormData) {
  const user = await requireAdmin();
  const file = formData.get("file");
  const category = String(formData.get("category") ?? "image");
  if (!(file instanceof File) || file.size === 0) {
    redirect(`/admin/media?error=${encodeURIComponent("Choose a file to upload")}`);
  }
  const allowed = ALLOWED_TYPES[category] ?? ALLOWED_TYPES.image;
  if (!allowed.includes(file.type)) {
    redirect(`/admin/media?error=${encodeURIComponent(`Unsupported file type: ${file.type || "unknown"}`)}`);
  }
  if (file.size > 5 * 1024 * 1024) {
    redirect(`/admin/media?error=${encodeURIComponent("Files must be 5 MB or smaller")}`);
  }

  const dir = UPLOAD_DIRS[category] ?? "images";
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/svg+xml" ? "svg" : file.type.split("/")[1];
  const safeName = (str(formData, "filename") || file.name.replace(/\.[^.]+$/, "") || "upload")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "upload";
  const filename = `${safeName}-${Date.now().toString(36)}.${ext}`;
  const relative = `/uploads/${dir}/${filename}`;
  const disk = path.join(process.cwd(), "public", "uploads", dir, filename);

  try {
    await fs.mkdir(path.dirname(disk), { recursive: true });
    await fs.writeFile(disk, Buffer.from(await file.arrayBuffer()));
    await db.insert(s.mediaAssets).values({
      filename,
      originalName: file.name,
      url: relative,
      mimeType: file.type,
      sizeBytes: file.size,
      category,
      altText: str(formData, "altText"),
      uploadedBy: user.id,
    });
    if (category === "logo") invalidateLogoCache();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    redirect(`/admin/media?error=${encodeURIComponent(message.slice(0, 160))}`);
  }

  revalidatePath("/admin/media");
  redirect(`/admin/media?saved=1&path=${encodeURIComponent(relative)}`);
}

export async function deleteMediaAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) redirect("/admin/media");
  const [asset] = await db.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id)).limit(1);
  if (asset) {
    try {
      await fs.unlink(path.join(process.cwd(), "public", asset.url.replace(/^\//, "")));
    } catch {
      /* file may already be gone */
    }
    await db.delete(s.mediaAssets).where(eq(s.mediaAssets.id, id));
    invalidateLogoCache();
  }
  redirect("/admin/media?deleted=1");
}

/* ------------------------------------------------------------------ */
/* Official logo importer                                              */
/* ------------------------------------------------------------------ */
export async function importLogoAction(formData: FormData) {
  await requireAdmin();
  const entityType = String(formData.get("entityType") ?? "institution");
  const entityId = Number(formData.get("entityId"));
  const slug = String(formData.get("slug") ?? "");
  const url = str(formData, "logoUrl");
  const back = String(formData.get("back") ?? "/admin");

  if (!Number.isFinite(entityId) || !slug || !url) {
    redirect(`${back}?error=${encodeURIComponent("Provide an image URL and a valid record")}`);
  }
  if (!/^https?:\/\//i.test(url)) {
    redirect(`${back}?error=${encodeURIComponent("The logo URL must start with http:// or https://")}`);
  }

  try {
    const res = await fetch(url, { headers: { "User-Agent": "SARAS logo importer (+https://saras.edu.np)" }, redirect: "follow" });
    if (!res.ok) throw new Error(`Could not download the file (HTTP ${res.status})`);
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(type)) {
      throw new Error(`That link is not an image (${type || "unknown type"})`);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength > 3 * 1024 * 1024) throw new Error("The image is larger than 3 MB");
    const ext = type === "image/svg+xml" ? "svg" : type.split("/")[1];
    const filename = `${slug}.${ext}`;
    const disk = path.join(process.cwd(), "public", "uploads", "logos", filename);
    await fs.mkdir(path.dirname(disk), { recursive: true });
    await fs.writeFile(disk, buffer);
    const relative = `/uploads/logos/${filename}`;

    if (entityType === "consultancy") {
      await db
        .update(s.consultancies)
        .set({ logo: relative, logoSource: "official_website", logoVerified: false })
        .where(eq(s.consultancies.id, entityId));
    } else if (entityType === "university") {
      await db
        .update(s.universities)
        .set({ logo: relative, logoSource: "official_website", logoVerified: false })
        .where(eq(s.universities.id, entityId));
    } else {
      await db
        .update(s.institutions)
        .set({ logo: relative, logoSource: "official_website", logoVerified: false })
        .where(eq(s.institutions.id, entityId));
    }

    await db.insert(s.mediaAssets).values({
      filename,
      originalName: filename,
      url: relative,
      mimeType: type,
      sizeBytes: buffer.byteLength,
      category: "logo",
      altText: `${slug} logo`,
      sourceUrl: url,
    });

    invalidateLogoCache();
    revalidatePublic();
    redirect(`${back}?saved=1&logo=${encodeURIComponent(relative)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed";
    redirect(`${back}?error=${encodeURIComponent(message.slice(0, 200))}`);
  }
}

/* ------------------------------------------------------------------ */
/* Bootstrap helper used by the login screen                           */
/* ------------------------------------------------------------------ */
export async function whoAmIAction() {
  return getAdminUser();
}

export async function recountScoresAction() {
  await requireAdmin();
  const rows = await db.select().from(s.institutionScores);
  for (const row of rows) {
    const computed = computeOverall(row);
    await db
      .update(s.institutionScores)
      .set({ overallScore: computed.overall, verifiedCriteriaCount: computed.verifiedCount })
      .where(eq(s.institutionScores.id, row.id));
  }
  await db.execute(sql`select 1`);
  revalidatePublic();
  redirect("/admin/scores?saved=1");
}
