// Browser-safe counterpart of src/lib/logo-resolver.ts.
// Reflects the exact logo files committed under public/logos and public/uploads/logos.
import { imageSrc } from "@/lib/site";

const LOCAL_LOGOS = new Map<string, string>([
  ["https-thamescollege-edu-np", "/uploads/logos/https-thamescollege-edu-np.png"],
]);

export function invalidateLogoCache() {
  /* no-op in static browser build */
}

/**
 * Returns a safe, locally hosted logo path for an institution:
 *  1. Explicit `dbLogo` column (if it is a valid local `/` path)
 *  2. Committed `public/logos/<slug>.*` or `public/uploads/logos/<slug>.*`
 *  3. `null` (caller renders the AcademicCrest SVG emblem fallback)
 */
export function resolveInstitutionLogo(slug: string | null | undefined, dbLogo?: string | null): string | null {
  const explicit = imageSrc(dbLogo);
  if (explicit) return explicit;
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) return null;
  return LOCAL_LOGOS.get(slug) ?? null;
}
