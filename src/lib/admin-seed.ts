// Non-destructive seeding & migration of starter data into AdminData.
// Existing admin records and edits are NEVER overwritten; missing fields on records saved by
// earlier versions of the browser prototype are filled safely.
import type { SubscriptionPlan } from "@/lib/admin-types";
import {
  BASE_CONSULTANCIES,
  BASE_DEGREE_DISCIPLINES,
  BASE_DEGREES,
  BASE_DISCIPLINES,
  BASE_EXAM_PAPERS,
  BASE_EXAMS,
  BASE_INSTITUTION_DEGREES,
  BASE_INSTITUTION_UNIVERSITIES,
  BASE_INSTITUTIONS,
  BASE_PROGRAMS,
  BASE_SCHOLARSHIPS,
  BASE_SHORT_COURSES,
  BASE_UNIVERSITIES,
  BASE_VACANCIES,
} from "@/db/catalog-seed";
import { INITIAL_CMS_PAGES, INITIAL_SITE_CONFIG, INITIAL_STUDY_NOTES } from "@/db/store";
import { provinceOfDistrict } from "@/lib/nepal";
import {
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
  type AdminShortCourse,
  type AdminStudyNote,
  type Job,
  type Listing,
  type Placement,
} from "@/lib/admin-types";

const UNIVERSITY_DISTRICTS: Record<string, string> = {
  Kirtipur: "Kathmandu",
  Dhulikhel: "Kavrepalanchok",
  "Sundar Haraicha": "Morang",
  Pokhara: "Kaski",
  Beljhundi: "Dang",
  Lumbini: "Rupandehi",
  Rampur: "Chitwan",
  Bhimdatta: "Kanchanpur",
  Birendranagar: "Surkhet",
  Lalitpur: "Lalitpur",
  Janakpur: "Dhanusha",
  Budhiganga: "Morang",
  Rajbiraj: "Saptari",
  Khajura: "Banke",
};

const EARLY_CATS = new Set(["Playgroup", "Nursery", "Kindergarten", "Pre-Primary", "Montessori"]);

export function defaultPlacements(): Placement[] {
  return [
    {
      id: "pl_home_banner", key: "home-banner", label: "Homepage banner", pages: ["home"], position: "hero-banner",
      format: "Full-width banner", aspect: "4:1", recommendedSize: "1600 × 400 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_page_banner", key: "page-banner", label: "Category page banner (all pages)", pages: ["*"], position: "page-banner",
      format: "Full-width banner", aspect: "6:1", recommendedSize: "1600 × 270 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_schools", key: "listing-schools", label: "Schools listing – sponsored card", pages: ["schools"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_colleges", key: "listing-colleges", label: "Colleges listing – sponsored card", pages: ["colleges"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 2, exclusive: false, active: true,
    },
    {
      id: "pl_listing_universities", key: "listing-universities", label: "Universities listing – sponsored card", pages: ["universities"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_jobs", key: "listing-jobs", label: "Jobs listing – sponsored card", pages: ["jobs"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_consultancy", key: "listing-consultancy", label: "Study abroad & consultancy – sponsored card", pages: ["consultancy"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_scholarship", key: "listing-scholarships", label: "Scholarships listing – sponsored card", pages: ["scholarship"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_notes", key: "listing-notes", label: "Study resources – sponsored card", pages: ["notes", "past-papers"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
    {
      id: "pl_listing_early", key: "listing-early-childhood", label: "Children's schools – sponsored card", pages: ["early-childhood"], position: "listing-card",
      format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true,
    },
  ];
}

function starterListing(input: Partial<Listing> & Pick<Listing, "id" | "num" | "kind" | "name" | "slug">): Listing {
  const district = input.district ?? "";
  return {
    category: "",
    instituteType: "",
    establishedYear: null,
    province: provinceOfDistrict(district)?.name ?? "",
    district,
    locality: "",
    address: "",
    phones: [],
    whatsapp: "",
    email: "",
    website: "",
    mapUrl: "",
    logo: null,
    image: null,
    description: "",
    courses: [],
    universityIds: [],
    degreeIds: [],
    programIds: [],
    admissions: "",
    scholarships: "",
    facilities: "",
    studentSupport: "",
    status: "published",
    featured: false,
    verification: {
      status: "unverified",
      source: "",
      sourceUrl: "",
      verifiedAt: null,
      lastReviewedAt: null,
      expiresAt: null,
      notes: "Starter directory record awaiting direct verification.",
      documents: [],
    },
    history: [{ at: "2026-08-04T00:00:00.000Z", actor: "SARAS starter catalogue", action: "created", note: "Starter listing loaded for Super Admin verification" }],
    createdAt: "2026-08-04T00:00:00.000Z",
    updatedAt: "2026-08-04T00:00:00.000Z",
    ...input,
  };
}

function baseListings(): Listing[] {
  const institutions = BASE_INSTITUTIONS.map((row) => {
    const earlyOnly = row.schoolCategories.length > 0 && row.schoolCategories.every((c) => EARLY_CATS.has(c));
    const programs = Array.isArray(row.programs) ? (row.programs as Record<string, unknown>[]) : [];
    const universityIds = BASE_INSTITUTION_UNIVERSITIES.filter((l) => l.institutionId === row.id).map((l) => l.universityId);
    const degreeIds = BASE_INSTITUTION_DEGREES.filter((l) => l.institutionId === row.id).map((l) => l.degreeId);
    return starterListing({
      id: `starter-org-${row.id}`,
      num: 1000 + row.id,
      kind: earlyOnly ? "preschool" : row.levels.includes("College") ? "college" : "school",
      levels: [...row.levels],
      schoolCategories: [...row.schoolCategories],
      name: row.name,
      slug: row.slug,
      category: row.schoolCategories[0] ?? "",
      instituteType: row.instituteType ?? "",
      district: row.district ?? "",
      locality: row.city ?? "",
      address: row.street ?? "",
      description: row.description ?? "",
      universityIds,
      degreeIds,
      courses: programs
        .map((program) => ({
          name: String(program.title ?? ""),
          duration: String(program.duration ?? ""),
          fee: String(program.fee ?? ""),
        }))
        .filter((course) => course.name),
      admissions: "Check the institution's current admission notice.",
    });
  });

  const universities = BASE_UNIVERSITIES.map((row) =>
    starterListing({
      id: `starter-university-${row.id}`,
      num: 3000 + row.id,
      kind: "university",
      name: row.fullname,
      slug: row.slug,
      instituteType: row.typeOfInstitute ?? "Public",
      district: UNIVERSITY_DISTRICTS[row.city ?? ""] ?? "",
      locality: row.city ?? "",
      description: row.description ?? "",
    }),
  );

  const consultancies = BASE_CONSULTANCIES.map((row) => {
    const dests = (row.destination ?? "").split(", ").map((s) => s.trim()).filter(Boolean);
    return starterListing({
      id: `starter-consultancy-${row.id}`,
      num: 4000 + row.id,
      kind: "consultancy",
      name: row.title,
      slug: row.slug,
      district: row.district ?? "",
      locality: row.city ?? "",
      address: row.street ?? "",
      description: row.description ?? "",
      consultancy: emptyConsultancyEvidence(dests),
      courses: dests.map((name) => ({ name: `Study in ${name}`, duration: "", fee: "" })),
    });
  });

  return [...institutions, ...universities, ...consultancies];
}

function baseJobs(): Job[] {
  return BASE_VACANCIES.map((row) => ({
    id: `starter-job-${row.id}`,
    num: 6000 + row.id,
    title: row.title,
    slug: row.slug,
    employerId: null,
    employerName: row.organization ?? "",
    category: row.category ?? "",
    jobType: (row.jobType ?? "Internship") as Job["jobType"],
    workMode: (row.workMode ?? "On-site") as Job["workMode"],
    district: row.location === "Kathmandu" ? "Kathmandu" : "",
    stipend: row.stipend ?? "",
    experience: "",
    description: row.description ?? "",
    applyUrl: "",
    applyEmail: "",
    deadline: null,
    status: "published",
    review: "approved",
    sponsored: false,
    isSample: row.slug.startsWith("preview-") || /sample listing/i.test(row.organization ?? ""),
    createdAt: row.createdAt?.toISOString() ?? "2026-08-04T00:00:00.000Z",
    updatedAt: "2026-08-04T00:00:00.000Z",
  }));
}

function baseDisciplines(): AdminDiscipline[] {
  return BASE_DISCIPLINES.map((d) => ({
    id: d.id,
    slug: d.slug,
    title: d.title,
    description: d.description ?? "",
    content: d.content ?? "",
    orderNo: d.orderNo ?? d.id,
  }));
}

function baseDegrees(): AdminDegree[] {
  return BASE_DEGREES.map((d) => ({
    id: d.id,
    slug: d.slug,
    title: d.title,
    shortName: d.shortName ?? "",
    description: d.description ?? "",
    content: d.content ?? "",
    orderNo: d.orderNo ?? d.id,
    disciplineIds: BASE_DEGREE_DISCIPLINES.filter((l) => l.degreeId === d.id).map((l) => l.disciplineId),
  }));
}

function basePrograms(): AdminProgram[] {
  const degreeByCode = new Map(BASE_DEGREES.map((d) => [(d.shortName ?? "").toLowerCase(), d.id]));
  return BASE_PROGRAMS.map((p) => {
    const degId = p.code ? degreeByCode.get(p.code.toLowerCase()) : undefined;
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      code: p.code ?? "",
      duration: p.duration ?? "",
      credits: p.credits ?? "",
      language: p.language ?? "",
      eligibilityCriteria: p.eligibilityCriteria ?? "",
      fee: p.fee ?? "",
      curriculum: p.curriculum ?? "",
      learningOutcomes: p.learningOutcomes ?? "",
      deliveryType: p.deliveryType ?? "",
      deliveryMode: p.deliveryMode ?? "",
      careers: p.careers ?? "",
      levelName: p.levelName ?? "",
      degreeIds: degId ? [degId] : [],
      universityIds: [],
    };
  });
}

function baseNotes(): AdminStudyNote[] {
  return INITIAL_STUDY_NOTES.map((n) => ({
    id: n.id,
    slug: n.slug,
    title: n.title,
    educationLevel: n.educationLevel,
    academicYear: n.academicYear ?? "",
    subject: n.subject,
    chapterNumber: n.chapterNumber ?? null,
    chapterTitle: n.chapterTitle ?? "",
    noteType: n.noteType,
    summary: n.summary ?? "",
    content: n.content ?? "",
    keyConcepts: [...n.keyConcepts],
    formulas: [...n.formulas],
    questions: [...n.questions],
    sourceReference: n.sourceReference ?? "",
    sourceUrl: n.sourceUrl ?? "",
    reviewStatus: n.isVerified ? "reviewed" : "pending_review",
    reviewerName: n.reviewerName ?? "",
    isVerified: n.isVerified,
    status: (n.status as AdminStudyNote["status"]) || "published",
    updatedAt: n.updatedAt ? new Date(n.updatedAt).toISOString() : "2026-08-04T00:00:00.000Z",
  }));
}

function basePapers(): AdminExamPaper[] {
  return BASE_EXAM_PAPERS.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    paperKind: p.paperKind as AdminExamPaper["paperKind"],
    educationLevel: p.educationLevel,
    boardOrBody: p.boardOrBody ?? "",
    subject: p.subject,
    examYear: p.examYear,
    examYearBs: p.examYearBs ?? "",
    examCycle: p.examCycle ?? "",
    fullMarks: p.fullMarks ?? null,
    passMarks: p.passMarks ?? null,
    durationMinutes: p.durationMinutes ?? null,
    questionsContent: p.questionsContent ?? "",
    hasSolution: p.hasSolution,
    solutionContent: p.solutionContent ?? "",
    solutionVerified: p.solutionVerified,
    sourceName: p.sourceName,
    sourceUrl: p.sourceUrl ?? "",
    authenticityVerified: p.authenticityVerified,
    verificationNote: p.verificationNote ?? "",
    status: (p.status as AdminExamPaper["status"]) || "published",
    updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : "2026-08-04T00:00:00.000Z",
  }));
}

function baseScholarships(): AdminScholarship[] {
  return BASE_SCHOLARSHIPS.map((sc) => ({
    id: sc.id,
    slug: sc.slug,
    name: sc.name,
    category: sc.category ?? "",
    description: sc.description ?? "",
    amount: sc.amount ?? "",
    applicationDeadline: sc.applicationDeadline ?? "",
    contactInfo: sc.contactInfo ?? "",
    sourceReference: "SARAS Editorial starter guide: confirm official notice",
    sourceUrl: "",
    reviewStatus: "pending_review",
    status: "published",
    orderNo: sc.orderNo ?? sc.id,
  }));
}

function baseExams(): AdminExam[] {
  return BASE_EXAMS.map((e) => ({
    id: e.id,
    slug: e.slug,
    title: e.title,
    categoryName: e.categoryName ?? "",
    levelName: e.levelName ?? "",
    conductedBy: e.conductedBy ?? "",
    description: e.description ?? "",
    syllabus: e.syllabus ?? "",
    examDate: e.examDate ?? "",
    openingDate: e.openingDate ?? "",
    closingDate: e.closingDate ?? "",
    fullMarks: e.fullMarks ?? "",
    duration: e.duration ?? "",
    normalFee: e.normalFee ?? "",
    examStatus: e.status ?? "",
    sourceReference: "SARAS Editorial starter guide: confirm conducting body notice",
    sourceUrl: "",
    reviewStatus: "pending_review",
    status: "published",
  }));
}

function baseShortCourses(): AdminShortCourse[] {
  return BASE_SHORT_COURSES.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    courseType: c.courseType ?? "",
    duration: c.duration ?? "",
    price: c.price ?? "",
    institutionName: c.institutionName ?? "",
    location: c.location ?? "",
    description: c.description ?? "",
    content: c.content ?? "",
    isFeatured: c.isFeatured,
    sourceReference: "SARAS Editorial starter course guide",
    reviewStatus: "pending_review",
    status: "published",
  }));
}

function baseCmsPages(): AdminCmsPage[] {
  return INITIAL_CMS_PAGES.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    eyebrow: p.eyebrow ?? "",
    subtitle: p.subtitle ?? "",
    heroImage: p.heroImage ?? "",
    heroImageAlt: p.heroImageAlt ?? "",
    metaTitle: p.metaTitle ?? "",
    metaDescription: p.metaDescription ?? "",
    keywords: [...(p.keywords ?? [])],
    noIndex: Boolean(p.noIndex),
    blocks: [...p.blocks],
    status: (p.status as AdminCmsPage["status"]) || "published",
    updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : "2026-08-04T00:00:00.000Z",
  }));
}

function baseFaqs(): { question: string; answer: string }[] {
  try {
    const parsed = JSON.parse(INITIAL_SITE_CONFIG.site_faq ?? "[]");
    if (Array.isArray(parsed)) {
      return parsed.map((f: { question?: string; answer?: string }) => {
        const q = String(f.question ?? "");
        if (/SARAS score calculated/i.test(q)) {
          return {
            question: "How are scores and suggested colleges calculated?",
            answer:
              "<p>SARAS separates verified 7-criterion institutional scores (published only when backed by checked evidence) from profile completeness scores (out of 100: degrees listed, affiliation, fees, facilities, location, and contact details). Payment or advertising never changes any score or suggestion.</p>",
          };
        }
        return { question: q, answer: String(f.answer ?? "") };
      });
    }
  } catch {
    /* ignore */
  }
  return [];
}

export function defaultSubscriptionPlans(): SubscriptionPlan[] {
  return [
    {
      id: "standard",
      name: "Standard",
      description: "A complete institution profile with standard directory visibility.",
      benefits: ["Full institution profile", "Standard directory placement", "Up to 4 gallery photographs", "Enquiry form on the profile"],
      limits: { galleryPhotos: 4, featuredPlacement: false, priorityVisibility: false, promotionalPlacements: 0 },
      priceNpr: 0,
      active: true,
    },
    {
      id: "medium",
      name: "Medium",
      description: "An enhanced profile with more photography and stronger directory visibility.",
      benefits: ["Everything in Standard", "Enhanced profile presentation", "Up to 12 gallery photographs", "Improved directory visibility"],
      limits: { galleryPhotos: 12, featuredPlacement: false, priorityVisibility: true, promotionalPlacements: 1 },
      priceNpr: 25000,
      active: true,
    },
    {
      id: "premium",
      name: "Premium",
      description: "Featured placement, the fullest profile presentation and promotional opportunities.",
      benefits: ["Everything in Medium", "Featured placement in directories", "Up to 24 gallery photographs", "Promotional placements", "Premium visibility"],
      limits: { galleryPhotos: 24, featuredPlacement: true, priorityVisibility: true, promotionalPlacements: 3 },
      priceNpr: 60000,
      active: true,
    },
  ];
}

export function emptyAdminData(): AdminData {
  return {
    seq: 1,
    listings: [],
    jobs: [],
    disciplines: [],
    degrees: [],
    programs: [],
    subjects: [],
    studyNotes: [],
    examPapers: [],
    scholarships: [],
    exams: [],
    shortCourses: [],
    landingSections: {},
    landingSectionDrafts: {},
    mediaLibrary: [],
    staff: [],
    institutionAccounts: [],
    subscriptionPlans: defaultSubscriptionPlans(),
    subscriptions: [],
    subscriptionHistory: [],
    profileSubmissions: [],
    registrationRequests: [],
    faqs: [],
    cmsPages: [],
    scores: [],
    placements: defaultPlacements(),
    packages: [],
    advertisers: [],
    campaigns: [],
    payments: [],
    reservations: [],
    localities: [],
    categories: {
      org: ["Government", "Community", "Private", "Montessori", "Technical / Vocational", "Medical", "Engineering", "Management", "Law", "Humanities", "Other"],
      job: ["Information Technology", "Engineering", "Management & Business", "Health", "Education", "Hospitality", "Finance", "Media & Design", "Other"],
    },
    enquiries: [],
    audit: [],
    settings: {},
  };
}

/** Merges starter records safely without overwriting existing admin records or edits. */
export function mergeAndMigrateAdminData(d: AdminData): AdminData {
  // Backfill starter organization records & upgrade missing relationship fields.
  // Match by id OR slug so renaming a starter record's slug never resurrects a duplicate.
  const starters = baseListings();
  const baseById = new Map(starters.map((r) => [r.id, r]));
  const baseBySlug = new Map(starters.map((r) => [r.slug, r]));
  const existingIds = new Set<string>();
  const existingSlugs = new Set<string>();
  for (const row of d.listings) {
    existingIds.add(row.id);
    existingSlugs.add(row.slug);
    const seed = baseById.get(row.id) ?? baseBySlug.get(row.slug);
    if (seed) {
      if (row.universityIds === undefined) row.universityIds = [...(seed.universityIds ?? [])];
      if (row.degreeIds === undefined) row.degreeIds = [...(seed.degreeIds ?? [])];
      if (row.programIds === undefined) row.programIds = [...(seed.programIds ?? [])];
      if (!row.levels && seed.levels) row.levels = [...seed.levels];
      if (!row.schoolCategories && seed.schoolCategories) row.schoolCategories = [...seed.schoolCategories];
      if (row.kind === "consultancy" && !row.consultancy && seed.consultancy) {
        row.consultancy = { ...seed.consultancy, destinations: [...seed.consultancy.destinations], representations: [] };
      }
    } else {
      if (!row.universityIds) row.universityIds = [];
      if (!row.degreeIds) row.degreeIds = [];
      if (!row.programIds) row.programIds = [];
    }
    if (row.kind === "consultancy" && !row.consultancy) {
      row.consultancy = emptyConsultancyEvidence();
    }
    if (row.verification.sourceUrl === undefined) row.verification.sourceUrl = "";
    if (row.verification.lastReviewedAt === undefined) row.verification.lastReviewedAt = null;
  }
  for (const seed of starters) {
    if (!existingIds.has(seed.id) && !existingSlugs.has(seed.slug)) d.listings.push(seed);
  }

  // Jobs (match by id or slug; backfill isSample on preview records)
  const jobIds = new Set(d.jobs.map((r) => r.id));
  const jobSlugs = new Set(d.jobs.map((r) => r.slug));
  for (const j of d.jobs) {
    if (j.isSample === undefined) {
      j.isSample = (j.slug ?? "").startsWith("preview-") || /sample listing/i.test(j.employerName ?? "");
    }
  }
  if (!d.seededCatalog) {
    for (const seed of baseJobs()) {
      if (!jobIds.has(seed.id) && !jobSlugs.has(seed.slug)) d.jobs.push(seed);
    }
  }

  // Academic catalogue & resources (seed on first run or missing arrays so deliberate deletions stay deleted)
  const needsSeed = !d.seededCatalog;
  if (!Array.isArray(d.disciplines) || (needsSeed && d.disciplines.length === 0)) d.disciplines = baseDisciplines();
  if (!Array.isArray(d.degrees) || (needsSeed && d.degrees.length === 0)) d.degrees = baseDegrees();
  if (!Array.isArray(d.programs) || (needsSeed && d.programs.length === 0)) d.programs = basePrograms();

  if (!Array.isArray(d.studyNotes) || (needsSeed && d.studyNotes.length === 0)) d.studyNotes = baseNotes();
  if (!Array.isArray(d.examPapers) || (needsSeed && d.examPapers.length === 0)) d.examPapers = basePapers();
  if (!Array.isArray(d.scholarships) || (needsSeed && d.scholarships.length === 0)) d.scholarships = baseScholarships();
  if (!Array.isArray(d.exams) || (needsSeed && d.exams.length === 0)) d.exams = baseExams();
  if (!Array.isArray(d.shortCourses) || (needsSeed && d.shortCourses.length === 0)) d.shortCourses = baseShortCourses();
  if (!Array.isArray(d.subjects) || (needsSeed && d.subjects.length === 0)) {
    d.subjects = [...new Set([...d.studyNotes.map((n) => n.subject), ...d.examPapers.map((p) => p.subject)].filter(Boolean))].sort();
  }

  // Website content
  if (!d.landingSections || typeof d.landingSections !== "object") d.landingSections = {};
  if (!d.landingSectionDrafts || typeof d.landingSectionDrafts !== "object") d.landingSectionDrafts = {};
  if (!Array.isArray(d.mediaLibrary)) d.mediaLibrary = [];
  if (!Array.isArray(d.staff)) d.staff = [];
  if (!Array.isArray(d.institutionAccounts)) d.institutionAccounts = [];
  if (!Array.isArray(d.subscriptionPlans) || d.subscriptionPlans.length === 0) d.subscriptionPlans = defaultSubscriptionPlans();
  if (!Array.isArray(d.subscriptions)) d.subscriptions = [];
  if (!Array.isArray(d.subscriptionHistory)) d.subscriptionHistory = [];
  if (!Array.isArray(d.profileSubmissions)) d.profileSubmissions = [];
  if (!Array.isArray(d.registrationRequests)) d.registrationRequests = [];
  for (const list of d.listings) {
    if (!Array.isArray(list.gallery)) list.gallery = [];
  }
  if (!Array.isArray(d.faqs) || (needsSeed && d.faqs.length === 0)) d.faqs = baseFaqs();
  if (!Array.isArray(d.cmsPages) || (needsSeed && d.cmsPages.length === 0)) d.cmsPages = baseCmsPages();
  if (!Array.isArray(d.scores)) d.scores = [];
  d.seededCatalog = true;

  // Advertising payments & reservations
  if (!Array.isArray(d.payments)) d.payments = [];
  if (!Array.isArray(d.reservations)) d.reservations = [];
  for (const c of d.campaigns) {
    c.paymentStatus = normalizePaymentStatus(c.paymentStatus as string);
  }
  for (const p of d.payments) {
    p.status = normalizePaymentStatus(p.status as string);
  }

  // Localities
  const localityKeys = new Set(d.localities.map((row) => `${row.district}|${row.name.toLowerCase()}`));
  for (const row of BASE_INSTITUTIONS) {
    if (!row.district || !row.city) continue;
    const key = `${row.district}|${row.city.toLowerCase()}`;
    if (!localityKeys.has(key)) {
      d.localities.push({ district: row.district, name: row.city, type: "Other / Locality" });
      localityKeys.add(key);
    }
  }

  d.seq = Math.max(d.seq, 7000);
  return d;
}
