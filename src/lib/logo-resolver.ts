// Server-only helper that discovers locally placed or admin-uploaded official
// institution logos without ever hot-linking external servers.
// Scans `public/logos` and `public/uploads/logos` once per TTL into an in-memory
// map so rendering 200+ institutions is O(1) per card.
import fs from "node:fs";
import path from "node:path";
import { imageSrc } from "@/lib/site";

const ALLOWED_EXT = new Set([".svg", ".png", ".webp", ".jpg", ".jpeg"]);
const PRIORITY: Record<string, number> = { ".svg": 0, ".png": 1, ".webp": 2, ".jpg": 3, ".jpeg": 4 };
const CACHE_TTL_MS = 30_000;

const globalForLogos = globalThis as typeof globalThis & {
  __sarasLogoIndex?: { at: number; bySlug: Map<string, string> };
};

function scanDir(dirPath: string, webPrefix: string, target: Map<string, string>) {
  try {
    const entries = fs.readdirSync(/* turbopackIgnore: true */ dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) continue;
      const slug = entry.name.slice(0, -ext.length);
      if (!/^[a-z0-9-]+$/i.test(slug)) continue;
      const existing = target.get(slug);
      if (!existing) {
        target.set(slug, `${webPrefix}/${entry.name}`);
      } else {
        const prevExt = path.extname(existing).toLowerCase();
        if ((PRIORITY[ext] ?? 9) < (PRIORITY[prevExt] ?? 9)) {
          target.set(slug, `${webPrefix}/${entry.name}`);
        }
      }
    }
  } catch {
    // Directory missing or unreadable — harmless, fall back to crest emblem.
  }
}

function getIndex(): Map<string, string> {
  const cur = globalForLogos.__sarasLogoIndex;
  if (cur && Date.now() - cur.at < CACHE_TTL_MS) return cur.bySlug;

  const bySlug = new Map<string, string>();
  const root = process.cwd();
  // `public/logos` takes precedence over `public/uploads/logos`
  scanDir(path.join(/* turbopackIgnore: true */ root, "public", "uploads", "logos"), "/uploads/logos", bySlug);
  scanDir(path.join(/* turbopackIgnore: true */ root, "public", "logos"), "/logos", bySlug);

  globalForLogos.__sarasLogoIndex = { at: Date.now(), bySlug };
  return bySlug;
}

/** Clears the in-memory logo lookup index (call after admin logo upload/delete). */
export function invalidateLogoCache() {
  globalForLogos.__sarasLogoIndex = undefined;
}

/**
 * Returns a safe, locally hosted logo path for an institution:
 *  1. Explicit `dbLogo` column (if it is a valid local `/` path)
 *  2. Auto-discovered `public/logos/<slug>.{svg,png,webp,jpg}`
 *  3. Auto-discovered `public/uploads/logos/<slug>.{svg,png,webp,jpg}`
 *  4. `null` (caller renders the AcademicCrest SVG emblem fallback)
 */
export function resolveInstitutionLogo(slug: string | null | undefined, dbLogo?: string | null): string | null {
  const explicit = imageSrc(dbLogo);
  if (explicit) return explicit;
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) return null;
  return getIndex().get(slug) ?? null;
}
