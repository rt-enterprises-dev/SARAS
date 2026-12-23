// Small lookups the public pages need next to the main catalogue: verification details,
// licence evidence, job details, sources and running advertisements.
import { useEffect, useState } from "react";
import { dataVersion, onDataChange, store, type JobMeta, type Licence, type LiveAd, type SourceMeta } from "@/db/store";
import { api } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";

/** Re-renders a component when fresh data arrives. */
export function useDataVersion(): number {
  const [v, setV] = useState(dataVersion);
  useEffect(() => onDataChange(() => setV(dataVersion())), []);
  return v;
}

export const todayStr = () => store.today;

const find = (slug: string) => store.listingMeta[`institution:${slug}`] ?? store.listingMeta[`university:${slug}`] ?? store.listingMeta[`consultancy:${slug}`];

export function getListingVerificationMeta(slug: string) {
  const m = find(slug);
  const row = store.institutions.find((x) => x.slug === slug);
  if (!m && !row && !store.universities.some((x) => x.slug === slug) && !store.consultancies.some((x) => x.slug === slug)) return null;
  const status = m?.status ?? row?.verificationStatus ?? "unverified";
  return {
    verification: { status, source: m?.source ?? row?.sourceNote ?? "", sourceUrl: m?.sourceUrl ?? "", verifiedAt: m?.verifiedAt ?? null, lastReviewedAt: m?.verifiedAt ?? null, expiresAt: m?.expiresAt ?? null },
    featured: m?.featured ?? false,
    whatsapp: m?.whatsapp ?? "",
    email: m?.email ?? "",
    studentSupport: m?.studentSupport ?? "",
  };
}

/** "Featured" is a label a membership can include. It never changes the order of anything. */
export const isListingFeatured = (slug: string): boolean => find(slug)?.featured ?? false;
export const getConsultancyEvidence = (slug: string): Licence | null => store.listingMeta[`consultancy:${slug}`]?.licence ?? null;
export const getJobMeta = (slug: string): JobMeta | null => store.jobMeta[slug] ?? null;
export const getResourceSourceMeta = (kind: "scholarship" | "exam" | "shortCourse", slug: string): SourceMeta | null => store.sourceMeta[kind][slug] ?? null;
export const localitiesIn = (district: string) => store.localities.filter((l) => l.district === district);

/** Scholarships and jobs with a date in the past are over, whatever else they say. */
export const isPast = (day: string | null | undefined) => Boolean(day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day < store.today);

export function pickAd(page: string, position: string, slotIndex: number): LiveAd | null {
  const fits = store.ads.filter((a) => a.placement.position === position && (a.placement.pages.includes("*") || a.placement.pages.includes(page)));
  if (!fits.length) return null;
  const exclusive = fits.find((a) => a.placement.exclusive);
  if (exclusive) return exclusive;
  const pool = fits.slice(0, Math.max(...fits.map((a) => a.placement.maxSlots)));
  return pool[slotIndex % pool.length];
}

export function countAd(id: number, type: "view" | "click"): void {
  if (SERVER_MODE) void api("POST", "/api/public/ad-events", { id, type }).catch(() => undefined);
}
