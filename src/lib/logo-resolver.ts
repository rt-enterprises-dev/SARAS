// Browser-safe counterpart of src/lib/logo-resolver.ts.
// Reflects the exact logo files committed under public/logos and public/uploads/logos.
import { imageSrc } from "@/lib/site";

// Only map a committed logo file here once the institution has authorised SARAS to display it
// and its key matches the institution's actual slug. (public/uploads/logos/https-thamescollege-edu-np.png
// is kept on disk pending authorisation confirmation for slug "thames-international-college".)
const LOCAL_LOGOS = new Map<string, string>();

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
