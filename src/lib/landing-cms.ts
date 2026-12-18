// CMS-editable landing page configuration.
// Every section on `/` is stored as a row in `landing_sections` and merged with
// these typed defaults so admins can edit copy, imagery, CTAs, item limits,
// featured courses, visibility and section order without touching code.
import { store } from "@/db/store";
import { SCORE_METHOD } from "@/lib/copy";
import { DEFAULT_FEATURED_COURSES } from "@/lib/queries";

export type LandingSectionKey =
  | "hero"
  | "marquee"
  | "stage_explorer"
  | "top_colleges_by_course"
  | "featured_colleges"
  | "suggested_schools"
  | "featured_schools"
  | "featured_universities"
  | "practice_prep"
  | "disciplines"
  | "workspace_tools"
  | "degrees_rail"
  | "ledger"
  | "faq"
  | "closing_cta";

export type WorkspaceLinkConfig = {
  href: string;
  label: string;
  detail: string;
  icon: "briefcase" | "compare" | "compass" | "calculator" | "bookmark" | "book" | "file";
};

export type StageOverride = {
  id: string;
  label?: string;
  eyebrow?: string;
  heading?: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
};

export type LandingSectionData = {
  key: LandingSectionKey;
  label: string;
  eyebrow: string;
  title: string;
  titleLine2: string;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  imageUrl: string;
  imageAlt: string;
  isVisible: boolean;
  sortOrder: number;
  config: Record<string, unknown>;
};

export const DEFAULT_WORKSPACE_LINKS: WorkspaceLinkConfig[] = [
  {
    href: "/jobs",
    label: "Student jobs & internships",
    detail: "Paid internships, part-time roles, research fellowships and graduate openings across Nepal.",
    icon: "briefcase",
  },
  {
    href: "/compare",
    label: "Compare side by side",
    detail: "Place up to three colleges next to each other across fees, degrees, affiliations and facilities.",
    icon: "compare",
  },
  {
    href: "/match",
    label: "Guided match quiz",
    detail: "Four calm questions scored against the directory to surface colleges that fit your goals.",
    icon: "compass",
  },
  {
    href: "/tools?tab=gpa",
    label: "GPA, fee & focus tools",
    detail: "Convert NEB grades to percentage, estimate net tuition after scholarships and time study blocks.",
    icon: "calculator",
  },
  {
    href: "/shortlist",
    label: "My shortlist & document checklist",
    detail: "Save finalists, update application stages, keep private notes and tick off documents.",
    icon: "bookmark",
  },
];

export const DEFAULT_LANDING_SECTIONS: LandingSectionData[] = [
  {
    key: "hero",
    label: "Hero Banner",
    eyebrow: "SARAS · Wisdom & Direction",
    title: "Find the right college.",
    titleLine2: "Without the guesswork.",
    subtitle:
      "Schools, colleges, universities, scholarships, and student jobs across Nepal, curated with clarity in one calm place.",
    primaryCtaLabel: "Browse colleges",
    primaryCtaHref: "/colleges",
    secondaryCtaLabel: "Take match quiz",
    secondaryCtaHref: "/match",
    imageUrl: "/images/hero-campus.jpg",
    imageAlt: "Modern university campus library and courtyard at sunrise in Nepal",
    isVisible: true,
    sortOrder: 10,
    config: {
      showCrest: true,
      showSearch: true,
      showStats: true,
      statLabels: {
        colleges: "Colleges",
        schools: "Schools",
        degrees: "Degrees",
        universities: "Universities",
      },
    },
  },
  {
    key: "marquee",
    label: "College Logo Slideshow",
    eyebrow: "{count} colleges listed on SARAS",
    title: "",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "Browse every college",
    primaryCtaHref: "/colleges",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 20,
    config: {
      duration: 96,
      limit: 200,
    },
  },
  {
    key: "stage_explorer",
    label: "Education Stage Explorer",
    eyebrow: "Every chapter, one place",
    title: "Where are you starting from?",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "",
    primaryCtaHref: "",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 30,
    config: {
      stages: [] as StageOverride[],
    },
  },
  {
    key: "top_colleges_by_course",
    label: "Suggested Colleges by Course",
    eyebrow: "Course-based discovery",
    title: "Suggested Colleges by Course",
    titleLine2: "",
    subtitle:
      "Explore colleges grouped by degree using transparent, explainable criteria: course availability, location, verification status and documented profile details. Not a paid ranking.",
    primaryCtaLabel: "See all suggested colleges",
    primaryCtaHref: "/suggested-colleges",
    secondaryCtaLabel: "Compare side by side",
    secondaryCtaHref: "/compare",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 40,
    config: {
      courses: DEFAULT_FEATURED_COURSES,
      maxCourses: 6,
      collegesPerCourse: 5,
      methodologyNote: SCORE_METHOD,
    },
  },
  {
    key: "featured_colleges",
    label: "Featured Colleges Grid",
    eyebrow: "Selected",
    title: "Colleges worth a closer look",
    titleLine2: "",
    subtitle: "Save a college to your shortlist or add up to three to the comparison tray.",
    primaryCtaLabel: "Browse all",
    primaryCtaHref: "/colleges",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 50,
    config: {
      limit: 8,
    },
  },
  {
    key: "suggested_schools",
    label: "Suggested Schools",
    eyebrow: "School discovery",
    title: "Suggested Schools",
    titleLine2: "",
    subtitle: "Suggestions grouped by stage and stream, from early childhood and primary classes to +2 Science and Management. Groupings follow the stages and streams listed on SARAS, not a paid ranking.",
    primaryCtaLabel: "Browse all schools",
    primaryCtaHref: "/schools",
    secondaryCtaLabel: "Early childhood & schools",
    secondaryCtaHref: "/early-childhood",
    imageUrl: "", imageAlt: "", isVisible: true, sortOrder: 51,
    config: { limit: 4 },
  },
  {
    key: "featured_schools",
    label: "Schools Worth a Closer Look",
    eyebrow: "Selected schools",
    title: "Schools Worth a Closer Look",
    titleLine2: "",
    subtitle: "Explore more school profiles, their locations and the stages and streams listed on SARAS.",
    primaryCtaLabel: "Browse all schools",
    primaryCtaHref: "/schools",
    secondaryCtaLabel: "", secondaryCtaHref: "",
    imageUrl: "", imageAlt: "", isVisible: true, sortOrder: 52,
    config: { limit: 8 },
  },
  {
    key: "featured_universities",
    label: "Featured Universities Grid",
    eyebrow: "Universities",
    title: "Universities in Nepal",
    titleLine2: "",
    subtitle: "Affiliating universities and degree-awarding bodies across Nepal.",
    primaryCtaLabel: "All universities",
    primaryCtaHref: "/universities",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: false,
    sortOrder: 55,
    config: {
      limit: 6,
    },
  },
  {
    key: "practice_prep",
    label: "Entrance Practice & Exams",
    eyebrow: "Prepare",
    title: "Practise one question. Build steady momentum.",
    titleLine2: "",
    subtitle:
      "Warm up with original practice questions across the main entrance streams, then check the exam calendar and set a focus block.",
    primaryCtaLabel: "Open practice questions",
    primaryCtaHref: "/tools?tab=practice",
    secondaryCtaLabel: "Start a focus timer",
    secondaryCtaHref: "/tools?tab=timer",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 60,
    config: {
      examLimit: 3,
    },
  },
  {
    key: "disciplines",
    label: "Explore by Discipline",
    eyebrow: "Fields of study",
    title: "Explore by discipline",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "All {count} disciplines",
    primaryCtaHref: "/disciplines",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 70,
    config: {
      limit: 8,
    },
  },
  {
    key: "workspace_tools",
    label: "Student Tools & Careers Split",
    eyebrow: "Tools & careers",
    title: "Everything you need to plan, and nothing you do not.",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "",
    primaryCtaHref: "",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "/images/edu-careers.jpg",
    imageAlt: "Two young graduate interns collaborating at a pale oak desk in a sunlit studio",
    isVisible: true,
    sortOrder: 80,
    config: {
      links: DEFAULT_WORKSPACE_LINKS,
    },
  },
  {
    key: "degrees_rail",
    label: "Popular Degrees Carousel",
    eyebrow: "Degrees",
    title: "Degrees students look up",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "All degrees",
    primaryCtaHref: "/degree",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 90,
    config: {
      limit: 8,
    },
  },
  {
    key: "ledger",
    label: "Exams, Scholarships & Jobs Ledger",
    eyebrow: "",
    title: "",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "",
    primaryCtaHref: "",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 100,
    config: {
      examsHeading: "Entrance exams",
      examsCtaLabel: "All",
      examsCtaHref: "/exams",
      scholarshipsHeading: "Scholarships",
      scholarshipsCtaLabel: "All",
      scholarshipsCtaHref: "/scholarship",
      jobsHeading: "Student jobs",
      jobsCtaLabel: "All",
      jobsCtaHref: "/jobs",
      jobsEmptyText: "Roles appear here once employers confirm them.",
      jobsEmptyCtaLabel: "Post an opportunity",
      jobsEmptyCtaHref: "/contact?subject=Post%20an%20opportunity",
    },
  },
  {
    key: "faq",
    label: "Frequently Asked Questions",
    eyebrow: "Support",
    title: "Questions, answered.",
    titleLine2: "",
    subtitle: "",
    primaryCtaLabel: "",
    primaryCtaHref: "",
    secondaryCtaLabel: "",
    secondaryCtaHref: "",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 110,
    config: {},
  },
  {
    key: "closing_cta",
    label: "Closing Call to Action",
    eyebrow: "",
    title: "Clarity for every chapter ahead.",
    titleLine2: "",
    subtitle: "From your first school choice to university scholarships and your first internship.",
    primaryCtaLabel: "Find my match",
    primaryCtaHref: "/match",
    secondaryCtaLabel: "Explore student jobs",
    secondaryCtaHref: "/jobs",
    imageUrl: "",
    imageAlt: "",
    isVisible: true,
    sortOrder: 120,
    config: {
      showCrest: true,
      footerLinkLabel: "The meaning behind the SARAS mark",
      footerLinkHref: "/brand",
    },
  },
];

const DEFAULT_MAP = new Map<string, LandingSectionData>(DEFAULT_LANDING_SECTIONS.map((s) => [s.key, s]));

function pickStr(value: string | null | undefined, fallback: string): string {
  return value !== null && value !== undefined ? value : fallback;
}

/**
 * Loads all landing-page sections merged with defaults, sorted by `sortOrder`.
 * Never throws on an unseeded database : falls back cleanly to defaults.
 */
export function getLandingSections(includeHidden = false, includeDrafts = false): LandingSectionData[] {
  const draftRows = includeDrafts ? store.landingSectionDrafts : [];
  const rows = [...store.landingSections, ...draftRows].sort((a, b) => a.sortOrder - b.sortOrder);

  const byKey = new Map<string, (typeof rows)[number]>();
  for (const row of rows) byKey.set(row.key, row);
  const merged: LandingSectionData[] = DEFAULT_LANDING_SECTIONS.map((def) => {
    const row = byKey.get(def.key);
    if (!row) return def;
    return {
      key: def.key,
      label: row.label || def.label,
      eyebrow: pickStr(row.eyebrow, def.eyebrow),
      title: pickStr(row.title, def.title),
      titleLine2: pickStr(row.titleLine2, def.titleLine2),
      subtitle: pickStr(row.subtitle, def.subtitle),
      primaryCtaLabel: pickStr(row.primaryCtaLabel, def.primaryCtaLabel),
      primaryCtaHref: pickStr(row.primaryCtaHref, def.primaryCtaHref),
      secondaryCtaLabel: pickStr(row.secondaryCtaLabel, def.secondaryCtaLabel),
      secondaryCtaHref: pickStr(row.secondaryCtaHref, def.secondaryCtaHref),
      imageUrl: pickStr(row.imageUrl, def.imageUrl),
      imageAlt: pickStr(row.imageAlt, def.imageAlt),
      isVisible: row.isVisible,
      sortOrder: row.sortOrder,
      config: { ...def.config, ...(row.config ?? {}) },
    };
  });

  merged.sort((a, b) => a.sortOrder - b.sortOrder || (DEFAULT_MAP.get(a.key)?.sortOrder ?? 0) - (DEFAULT_MAP.get(b.key)?.sortOrder ?? 0));
  return includeHidden ? merged : merged.filter((s) => s.isVisible);
}

export function getHomeSeo(config: Record<string, string>) {
  const title =
    config.seo_home_title?.trim() || "SARAS: Schools, Colleges, Universities & Student Jobs in Nepal";
  const description =
    config.seo_home_description?.trim() ||
    "Compare colleges, schools, universities, degrees, scholarships, entrance exams and student jobs in Nepal. Find fees, affiliations, locations and objective institutional scores in one place.";
  const ogImage = config.seo_home_og_image?.trim() || "/images/hero-campus.jpg";
  return { title, description, ogImage };
}
