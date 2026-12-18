// Client-safe editorial image mappings for SARAS educational categories,
// disciplines, and degrees. All paths point to locally hosted, rights-cleared
// images under /public/images/ : never remote hotlinks.
import { imageSrc } from "@/lib/site";

export const CATEGORY_IMAGES = {
  heroCampus: "/images/hero-campus.jpg",
  campusLife: "/images/edu-campus-life.jpg",
  classroom: "/images/edu-classroom.jpg",
  schoolPlus2: "/images/edu-school-plus2.jpg",
  earlyChildhood: "/images/edu-early-childhood.jpg",
  studyNotes: "/images/edu-study-notes.jpg",
  pastPapers: "/images/edu-past-papers.jpg",
  studyMinimal: "/images/study-minimal.jpg",
  planningDesk: "/images/edu-planning-desk.jpg",
  convocation: "/images/edu-convocation.jpg",
  abroad: "/images/edu-abroad.jpg",
  careers: "/images/edu-careers.jpg",
} as const;

export const DISCIPLINE_IMAGE_BY_SLUG: Record<string, string> = {
  "information-technology-computer-studies-bjqgbz": "/images/disc-it.jpg",
  "management-business-studies-hknutu": "/images/disc-management.jpg",
  "engineering-0fixn4": "/images/disc-engineering.jpg",
  "hospitality-tourism-aviation-fve6q8": "/images/disc-hospitality.jpg",
  "medical-health-sciences-r0zzh4": "/images/disc-medical.jpg",
  "humanities-social-sciences-iq4kdk": "/images/disc-humanities.jpg",
  "law-legal-studies-39n0w3": "/images/disc-law.jpg",
  "agriculture-forestry-i5zsw1": "/images/disc-agriculture.jpg",
  "science-cb8sj8": "/images/disc-science.jpg",
  "education-km53iw": "/images/edu-classroom.jpg",
  "math-5imxz4": "/images/disc-math.jpg",
};

/** Resolves a cohesive editorial photograph for any discipline. */
export function disciplineImage(slug?: string | null, title?: string | null): string {
  if (slug && DISCIPLINE_IMAGE_BY_SLUG[slug]) return DISCIPLINE_IMAGE_BY_SLUG[slug];
  const t = `${slug ?? ""} ${title ?? ""}`.toLowerCase();
  if (/computer|information technology|software|cyber|data|\bit\b/.test(t)) return "/images/disc-it.jpg";
  if (/engineer|architect|civil|mechanical|electrical|automobile/.test(t)) return "/images/disc-engineering.jpg";
  if (/medical|health|nurs|pharma|dental|mbbs|clinic|public health/.test(t)) return "/images/disc-medical.jpg";
  if (/management|business|finance|account|commerce|econom|mba|bba/.test(t)) return "/images/disc-management.jpg";
  if (/hospitality|hotel|tourism|travel|aviation|culinary/.test(t)) return "/images/disc-hospitality.jpg";
  if (/law|legal|justice|llb/.test(t)) return "/images/disc-law.jpg";
  if (/agricult|forest|veterin|botan|environment/.test(t)) return "/images/disc-agriculture.jpg";
  if (/math|statistic|actuar/.test(t)) return "/images/disc-math.jpg";
  if (/science|physics|chemistry|biology|microbio|biotech|food tech/.test(t)) return "/images/disc-science.jpg";
  if (/education|teaching|pedagog|b\.?ed|m\.?ed/.test(t)) return "/images/edu-classroom.jpg";
  if (/humanit|social|arts|psycholog|sociolog|journal|media|english|history/.test(t)) return "/images/disc-humanities.jpg";
  return "/images/edu-convocation.jpg";
}

/** Resolves a subject-appropriate editorial photograph for a degree or program. */
export function degreeImage(title?: string | null, shortName?: string | null): string {
  const t = `${shortName ?? ""} ${title ?? ""}`.toLowerCase();
  if (/\b(csit|bit|bca|bscit|bcsit|bcs|mca|mit|computer|software|cyber|data|ai|information technology|computing)\b/.test(t)) {
    return "/images/disc-it.jpg";
  }
  if (/\b(be|b\.?arch|m\.?arch|me|engineering|civil|mechanical|electrical|electronics|automobile|geomatic|hydropower|industrial)\b/.test(t)) {
    return "/images/disc-engineering.jpg";
  }
  if (/\b(mbbs|bds|bph|mph|bn|bns|nursing|pharmacy|b\.?pharm|optometry|medical|physiotherapy|md|ms|health|ayurveda|bams|mlt)\b/.test(t)) {
    return "/images/disc-medical.jpg";
  }
  if (/\b(bhm|bttm|mhm|hotel|hospitality|tourism|travel|aviation|culinary)\b/.test(t)) {
    return "/images/disc-hospitality.jpg";
  }
  if (/\b(llb|ballb|llm|law|legal)\b/.test(t)) {
    return "/images/disc-law.jpg";
  }
  if (/\b(bba|bbm|bbs|mba|mbs|emba|bim|bitm|bpa|acca|ca|chartered|finance|accounting|banking|business|management|commerce|economics)\b/.test(t)) {
    return "/images/disc-management.jpg";
  }
  if (/\b(agriculture|forestry|ag\b|veterinary|bvsc|horticulture|fisheries)\b/.test(t)) {
    return "/images/disc-agriculture.jpg";
  }
  if (/\b(math|mathematics|statistics)\b/.test(t)) {
    return "/images/disc-math.jpg";
  }
  if (/\b(b\.?ed|m\.?ed|education|teaching|early childhood|montessori)\b/.test(t)) {
    return "/images/edu-classroom.jpg";
  }
  if (/\b(basw|bsw|msw|ba|ma|social work|psychology|sociology|journalism|media|arts|humanities|literature|development)\b/.test(t)) {
    return "/images/disc-humanities.jpg";
  }
  if (/\b(bsc|msc|b\.?tech|physics|chemistry|biology|microbiology|biotechnology|food|geology|environment|science)\b/.test(t)) {
    return "/images/disc-science.jpg";
  }
  return "/images/edu-convocation.jpg";
}

export type InstitutionKind = "college" | "university" | "school" | "early" | "consultancy";

/** Infers the appropriate crest silhouette from an institution's levels/categories. */
export function inferInstitutionKind(
  levels?: string[] | null,
  schoolCategories?: string[] | null,
): InstitutionKind {
  const cats = (schoolCategories ?? []).map((c) => c.toLowerCase());
  const lvls = (levels ?? []).map((l) => l.toLowerCase());
  const isEarlyCat = (c: string) => /playgroup|nursery|kindergarten|pre-primary|montessori/.test(c);
  if (
    (lvls.some((l) => l.includes("early")) && !lvls.includes("college")) ||
    (cats.length > 0 && cats.every(isEarlyCat) && !lvls.includes("college"))
  ) {
    return "early";
  }
  if (lvls.includes("school") && !lvls.includes("college")) return "school";
  return "college";
}

/* ------------------------------------------------------------------ */
/* Illustrative cover photography                                       */
/* ------------------------------------------------------------------ */
/**
 * Editorial covers used when an institution has no photograph it is authorised
 * to publish. Every image below is SARAS-original or royalty-free (see
 * docs/IMAGE-CREDITS.md). The UI labels these as illustrative so a stock photo is
 * never mistaken for a specific campus.
 */
const COVER_POOLS: Record<InstitutionKind, string[]> = {
  early: ["/images/edu-early-childhood.jpg", "/images/edu-classroom.jpg", "/images/edu-school-plus2.jpg"],
  school: ["/images/edu-school-plus2.jpg", "/images/edu-campus-life.jpg", "/images/edu-classroom.jpg"],
  college: ["/images/edu-campus-life.jpg", "/images/hero-campus.jpg", "/images/edu-classroom.jpg", "/images/disc-it.jpg", "/images/edu-convocation.jpg"],
  university: ["/images/edu-abroad.jpg", "/images/hero-campus.jpg", "/images/edu-convocation.jpg", "/images/edu-classroom.jpg"],
  consultancy: ["/images/edu-abroad.jpg", "/images/edu-planning-desk.jpg"],
};

const COVER_ALT: Record<InstitutionKind, string> = {
  early: "Illustrative photograph of a bright early childhood classroom",
  school: "Illustrative photograph of students in a school courtyard",
  college: "Illustrative photograph of a college campus",
  university: "Illustrative photograph of a university campus",
  consultancy: "Illustrative photograph of an education consultancy workspace",
};

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Returns the cover to render for an institution.
 * `official` wins when it is a locally hosted image the team supplied; otherwise a
 * deterministic illustrative image is returned and flagged so the UI can label it.
 */
export function institutionCover(
  name: string,
  kind: InstitutionKind,
  official?: string | null,
): { src: string; alt: string; illustrative: boolean } {
  const own = imageSrc(official);
  if (own) {
    return { src: own, alt: `${name} campus photograph`, illustrative: false };
  }
  const pool = COVER_POOLS[kind] ?? COVER_POOLS.college;
  const picked = pool[hash(name) % pool.length];
  return { src: imageSrc(picked) ?? picked, alt: COVER_ALT[kind], illustrative: true };
}
