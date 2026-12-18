// SARAS : PostgreSQL schema (Drizzle ORM).
// Covers institutions (early childhood, schools, colleges), universities,
// degrees, disciplines, programmes, scholarships, exams, consultancies,
// short-term courses, vacancies, the 7-criterion objective institutional
// scoring system, study notes, verified past & model exam papers,
// CMS-editable landing-page sections, custom CMS pages, media assets,
// and admin authentication/sessions.
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/* ------------------------------------------------------------------ */
/* Shared JSONB types                                                  */
/* ------------------------------------------------------------------ */
export type NoteConcept = { term: string; definition: string };
export type NoteFormula = { label: string; formula: string; note?: string };
export type NoteQuestion = {
  type: "short" | "long" | "numerical" | "mcq";
  question: string;
  options?: string[];
  answer?: string;
  marks?: number;
};

export type CmsBlock = {
  id: string;
  type: "hero" | "rich_text" | "image_text" | "stats" | "cards" | "faq" | "cta" | "table" | "divider";
  heading?: string;
  eyebrow?: string;
  body?: string;
  imageUrl?: string;
  imageAlt?: string;
  ctaLabel?: string;
  ctaHref?: string;
  data?: Record<string, unknown>;
};

/* ------------------------------------------------------------------ */
/* Site configuration (contact info, socials, legal copy, FAQ, SEO)    */
/* ------------------------------------------------------------------ */
export const siteConfig = pgTable("site_config", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: ts("updated_at"),
});

/* ------------------------------------------------------------------ */
/* Landing page CMS sections (every section on `/` is editable)        */
/* ------------------------------------------------------------------ */
export const landingSections = pgTable("landing_sections", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  eyebrow: text("eyebrow"),
  title: text("title"),
  titleLine2: text("title_line_2"),
  subtitle: text("subtitle"),
  primaryCtaLabel: text("primary_cta_label"),
  primaryCtaHref: text("primary_cta_href"),
  secondaryCtaLabel: text("secondary_cta_label"),
  secondaryCtaHref: text("secondary_cta_href"),
  imageUrl: text("image_url"),
  imageAlt: text("image_alt"),
  isVisible: boolean("is_visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

/* ------------------------------------------------------------------ */
/* Custom CMS pages (rendered at /p/[slug])                            */
/* ------------------------------------------------------------------ */
export const cmsPages = pgTable(
  "cms_pages",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    eyebrow: text("eyebrow"),
    subtitle: text("subtitle"),
    heroImage: text("hero_image"),
    heroImageAlt: text("hero_image_alt"),
    template: text("template").notNull().default("default"), // default | landing | article | directory
    blocks: jsonb("blocks").$type<CmsBlock[]>().notNull().default([]),
    content: text("content"),
    showInNav: boolean("show_in_nav").notNull().default(false),
    navLabel: text("nav_label"),
    navOrder: integer("nav_order").notNull().default(0),
    showInFooter: boolean("show_in_footer").notNull().default(false),
    footerGroup: text("footer_group"),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    ogImage: text("og_image"),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    noIndex: boolean("no_index").notNull().default(false),
    status: text("status").notNull().default("draft"), // draft | published | archived
    publishedAt: ts("published_at"),
    updatedBy: integer("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [index("cms_pages_status_idx").on(t.status)],
);

/* ------------------------------------------------------------------ */
/* Admin authentication, sessions & uploaded media library             */
/* ------------------------------------------------------------------ */
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"), // super_admin | admin | editor
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: ts("last_login_at"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(), // SHA-256 hash of opaque session token
    userId: integer("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [index("admin_sessions_user_idx").on(t.userId), index("admin_sessions_expires_idx").on(t.expiresAt)],
);

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    filename: text("filename").notNull(),
    originalName: text("original_name").notNull(),
    url: text("url").notNull().unique(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    category: text("category").notNull().default("image"), // logo | image | pdf | banner
    altText: text("alt_text"),
    sourceUrl: text("source_url"),
    uploadedBy: integer("uploaded_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [index("media_assets_category_idx").on(t.category)],
);

/* ------------------------------------------------------------------ */
/* Institutions (early childhood, schools, colleges)                   */
/* ------------------------------------------------------------------ */
export const institutions = pgTable(
  "institutions",
  {
    id: integer("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    levels: jsonb("levels").$type<string[]>().notNull().default([]), // College | School | Early Childhood
    instituteType: text("institute_type"), // Public | Private | Community
    establishedYear: integer("established_year"),
    websiteUrl: text("website_url"),
    featuredImg: text("featured_img"),
    logo: text("logo"),
    logoSource: text("logo_source"), // official_upload | official_website | institution_provided
    logoVerified: boolean("logo_verified").notNull().default(false),
    logoSize: text("logo_size").default("large"),
    logoPosition: text("logo_position").default("bottom-left"),
    brochure: text("brochure"),
    description: text("description"),
    content: text("content"),
    metaDescription: text("meta_description"),
    faqs: jsonb("faqs").$type<unknown[] | null>(),
    feeStructure: text("fee_structure"),
    placement: text("placement"),
    scholarship: text("scholarship"),
    facilities: jsonb("facilities").$type<unknown[] | null>(),
    gallery: jsonb("gallery").$type<unknown[] | null>(),
    programs: jsonb("programs").$type<unknown[] | null>(),
    contacts: jsonb("contacts").$type<unknown[] | null>(),
    admissions: jsonb("admissions").$type<unknown[] | null>(),
    rankings: jsonb("rankings").$type<unknown[] | null>(),
    boards: jsonb("boards").$type<unknown[] | null>(),
    streams: jsonb("streams").$type<unknown[] | null>(),
    googleMapUrl: text("google_map_url"),
    district: text("district"),
    city: text("city"),
    street: text("street"),
    country: text("country"),

    // Early childhood & K-12 specific fields
    schoolCategories: jsonb("school_categories").$type<string[]>().notNull().default([]),
    // e.g. Playgroup | Nursery | Kindergarten | Pre-Primary | Montessori | Primary | Secondary | Higher Secondary
    ageGroupLabel: text("age_group_label"), // e.g. "2–6 years"
    minAgeMonths: integer("min_age_months"),
    maxAgeMonths: integer("max_age_months"),
    classesOffered: jsonb("classes_offered").$type<string[]>().notNull().default([]),
    curriculumType: text("curriculum_type"), // Montessori | ECD | NEB | Cambridge | IB | CBSE
    learningEnvironment: text("learning_environment"),
    hasTransportation: boolean("has_transportation"), // null = unverified
    transportationVerified: boolean("transportation_verified").notNull().default(false),
    transportationNote: text("transportation_note"),

    // Admissions, faculty & verification provenance
    admissionRequirements: text("admission_requirements"),
    admissionStatus: text("admission_status").notNull().default("unverified"), // open | closed | upcoming | unverified
    admissionDeadline: text("admission_deadline"),
    admissionUrl: text("admission_url"),
    facultyInfo: text("faculty_info"),
    facultyVerified: boolean("faculty_verified").notNull().default(false),
    verificationStatus: text("verification_status").notNull().default("unverified"), // verified | partially_verified | unverified
    verifiedAt: ts("verified_at"),
    sourceUrl: text("source_url"),
    sourceNote: text("source_note"),

    orderNo: integer("order_no"),
    isVerified: boolean("is_verified").notNull().default(false),
    isReferable: boolean("is_referable").notNull().default(false),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [
    index("institutions_district_idx").on(t.district),
    index("institutions_type_idx").on(t.instituteType),
    index("institutions_admission_status_idx").on(t.admissionStatus),
  ],
);

/* ------------------------------------------------------------------ */
/* Universities (affiliating bodies in Nepal and abroad)               */
/* ------------------------------------------------------------------ */
export const universities = pgTable("universities", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  fullname: text("fullname").notNull(),
  country: text("country"),
  state: text("state"),
  city: text("city"),
  street: text("street"),
  postalCode: text("postal_code"),
  establishedOn: text("established_on"),
  typeOfInstitute: text("type_of_institute"),
  qsRanking: integer("qs_ranking"),
  theRanking: text("the_ranking"),
  orderNo: integer("order_no"),
  description: text("description"),
  metaDescription: text("meta_description"),
  logo: text("logo"),
  logoSource: text("logo_source"),
  logoVerified: boolean("logo_verified").notNull().default(false),
    logoSize: text("logo_size").default("large"),
    logoPosition: text("logo_position").default("bottom-left"),
  featuredImage: text("featured_image"),
  contact: jsonb("contact").$type<Record<string, unknown> | null>(),
  videos: jsonb("videos").$type<unknown[] | null>(),
  gallery: jsonb("gallery").$type<unknown[] | null>(),
  programs: jsonb("programs").$type<unknown[] | null>(),
  levels: jsonb("levels").$type<unknown[] | null>(),
  verificationStatus: text("verification_status").notNull().default("unverified"),
  verifiedAt: ts("verified_at"),
  sourceUrl: text("source_url"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

/* ------------------------------------------------------------------ */
/* 7-criterion objective institutional scoring system                  */
/* Replaces public reviews/ratings. Each criterion is 0–100 (nullable  */
/* when unverified) so unverified scores are never invented.           */
/* ------------------------------------------------------------------ */
export const institutionScores = pgTable(
  "institution_scores",
  {
    id: serial("id").primaryKey(),
    entityType: text("entity_type").notNull().default("institution"), // institution | university
    entityId: integer("entity_id").notNull(),

    // 1. Academic performance
    academicPerformance: integer("academic_performance"),
    academicVerified: boolean("academic_verified").notNull().default(false),
    academicNote: text("academic_note"),
    academicSource: text("academic_source"),

    // 2. Infrastructure and facilities
    infrastructure: integer("infrastructure"),
    infrastructureVerified: boolean("infrastructure_verified").notNull().default(false),
    infrastructureNote: text("infrastructure_note"),
    infrastructureSource: text("infrastructure_source"),

    // 3. Qualified teachers and faculty
    facultyQuality: integer("faculty_quality"),
    facultyVerified: boolean("faculty_verified").notNull().default(false),
    facultyNote: text("faculty_note"),
    facultySource: text("faculty_source"),

    // 4. Course availability
    courseAvailability: integer("course_availability"),
    courseVerified: boolean("course_verified").notNull().default(false),
    courseNote: text("course_note"),
    courseSource: text("course_source"),

    // 5. Practical and extracurricular opportunities
    practicalExtracurricular: integer("practical_extracurricular"),
    practicalVerified: boolean("practical_verified").notNull().default(false),
    practicalNote: text("practical_note"),
    practicalSource: text("practical_source"),

    // 6. Student support services
    studentSupport: integer("student_support"),
    supportVerified: boolean("support_verified").notNull().default(false),
    supportNote: text("support_note"),
    supportSource: text("support_source"),

    // 7. Accessibility and learning environment
    accessibilityEnvironment: integer("accessibility_environment"),
    accessibilityVerified: boolean("accessibility_verified").notNull().default(false),
    accessibilityNote: text("accessibility_note"),
    accessibilitySource: text("accessibility_source"),

    // Optional per-record weight overrides; defaults defined in scoring helper
    weights: jsonb("weights").$type<Record<string, number> | null>(),
    overallScore: integer("overall_score"), // computed from verified criteria only; null if 0 verified
    verifiedCriteriaCount: integer("verified_criteria_count").notNull().default(0),
    methodologyVersion: text("methodology_version").notNull().default("1.0"),
    lastVerifiedAt: ts("last_verified_at"),
    updatedBy: integer("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("institution_scores_entity_uidx").on(t.entityType, t.entityId)],
);

/* ------------------------------------------------------------------ */
/* Degrees (BBA, BCA, BScIT, MBBS, ...)                                */
/* ------------------------------------------------------------------ */
export const degrees = pgTable("degrees", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  shortName: text("short_name"),
  description: text("description"),
  content: text("content"),
  featuredImage: text("featured_image"),
  metaDescription: text("meta_description"),
  orderNo: integer("order_no"),
  createdAt: ts("created_at"),
});

/* ------------------------------------------------------------------ */
/* Disciplines (top-level fields of study)                             */
/* ------------------------------------------------------------------ */
export const disciplines = pgTable("disciplines", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  content: text("content"),
  featuredImage: text("featured_image"),
  metaDescription: text("meta_description"),
  orderNo: integer("order_no"),
});

/* ------------------------------------------------------------------ */
/* Many-to-many join tables                                            */
/* ------------------------------------------------------------------ */
export const institutionDegrees = pgTable(
  "institution_degrees",
  {
    institutionId: integer("institution_id").notNull(),
    degreeId: integer("degree_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.institutionId, t.degreeId] })],
);

export const institutionUniversities = pgTable(
  "institution_universities",
  {
    institutionId: integer("institution_id").notNull(),
    universityId: integer("university_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.institutionId, t.universityId] })],
);

export const degreeDisciplines = pgTable(
  "degree_disciplines",
  {
    degreeId: integer("degree_id").notNull(),
    disciplineId: integer("discipline_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.degreeId, t.disciplineId] })],
);

/* ------------------------------------------------------------------ */
/* Study notes & structured learning materials                         */
/* ------------------------------------------------------------------ */
export const studyNotes = pgTable(
  "study_notes",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    educationLevel: text("education_level").notNull(),
    // Early Childhood | Primary | Secondary | Higher Secondary (+2) | Diploma | Bachelor's | Master's | Entrance Prep
    institutionId: integer("institution_id"),
    universityId: integer("university_id"),
    degreeId: integer("degree_id"),
    programName: text("program_name"),
    academicYear: text("academic_year"), // e.g. "Class 12", "Year 1", "Semester 3"
    semester: text("semester"),
    subject: text("subject").notNull(),
    chapterNumber: integer("chapter_number"),
    chapterTitle: text("chapter_title"),
    topic: text("topic"),
    noteType: text("note_type").notNull().default("chapter_note"),
    // subject_note | chapter_note | topic_guide | qa_short | qa_long | definitions | numericals | practical_lab | exam_guide | revision | formulas | summary
    summary: text("summary"),
    content: text("content"),
    keyConcepts: jsonb("key_concepts").$type<NoteConcept[]>().notNull().default([]),
    formulas: jsonb("formulas").$type<NoteFormula[]>().notNull().default([]),
    questions: jsonb("questions").$type<NoteQuestion[]>().notNull().default([]),
    coverImage: text("cover_image"),
    pdfUrl: text("pdf_url"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    authorName: text("author_name"),
    reviewerName: text("reviewer_name"),
    sourceReference: text("source_reference"),
    sourceUrl: text("source_url"),
    isVerified: boolean("is_verified").notNull().default(false),
    verifiedAt: ts("verified_at"),
    status: text("status").notNull().default("draft"), // draft | published | archived
    metaDescription: text("meta_description"),
    viewCount: integer("view_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    index("study_notes_level_idx").on(t.educationLevel),
    index("study_notes_subject_idx").on(t.subject),
    index("study_notes_status_idx").on(t.status),
    index("study_notes_degree_idx").on(t.degreeId),
    index("study_notes_university_idx").on(t.universityId),
    index("study_notes_institution_idx").on(t.institutionId),
  ],
);

/* ------------------------------------------------------------------ */
/* Past & model examination papers (strictly separated by paperKind)   */
/* ------------------------------------------------------------------ */
export const examPapers = pgTable(
  "exam_papers",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    paperKind: text("paper_kind").notNull(), // past_paper | model_paper | sample_set
    educationLevel: text("education_level").notNull(),
    boardOrBody: text("board_or_body"), // NEB | Tribhuvan University | IOE | MEC | KU | ...
    institutionId: integer("institution_id"),
    universityId: integer("university_id"),
    degreeId: integer("degree_id"),
    examId: integer("exam_id"),
    programName: text("program_name"),
    subject: text("subject").notNull(),
    subjectCode: text("subject_code"),
    examYear: integer("exam_year").notNull(), // AD year e.g. 2025
    examYearBs: text("exam_year_bs"), // optional BS year e.g. "2082 BS"
    examCycle: text("exam_cycle"), // Annual | Semester | Supplementary | Entrance | Pre-Board
    semester: text("semester"),
    fullMarks: integer("full_marks"),
    passMarks: integer("pass_marks"),
    durationMinutes: integer("duration_minutes"),
    questionsContent: text("questions_content"),
    pdfUrl: text("pdf_url"),
    hasSolution: boolean("has_solution").notNull().default(false),
    solutionContent: text("solution_content"),
    solutionPdfUrl: text("solution_pdf_url"),
    solutionVerified: boolean("solution_verified").notNull().default(false),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url"),
    authenticityVerified: boolean("authenticity_verified").notNull().default(false),
    verifiedAt: ts("verified_at"),
    verificationNote: text("verification_note"),
    status: text("status").notNull().default("draft"), // draft | published | archived
    metaDescription: text("meta_description"),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    index("exam_papers_kind_idx").on(t.paperKind),
    index("exam_papers_year_idx").on(t.examYear),
    index("exam_papers_subject_idx").on(t.subject),
    index("exam_papers_level_idx").on(t.educationLevel),
    index("exam_papers_status_idx").on(t.status),
    index("exam_papers_university_idx").on(t.universityId),
    index("exam_papers_degree_idx").on(t.degreeId),
  ],
);

/* ------------------------------------------------------------------ */
/* Editorial content (retired publicly until SARAS publishes original) */
/* ------------------------------------------------------------------ */
export const blogs = pgTable("blogs", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  description: text("description"),
  content: text("content"),
  featuredImage: text("featured_image"),
  author: text("author"),
  pdfFile: text("pdf_file"),
  isFeatured: boolean("is_featured").notNull().default(false),
  metaDescription: text("meta_description"),
  createdAt: ts("created_at"),
});

export const news = pgTable("news", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  metaDescription: text("meta_description"),
  category: text("category"),
  featuredImage: text("featured_image"),
  pdfFile: text("pdf_file"),
  author: text("author"),
  collegeName: text("college_name"),
  createdAt: ts("created_at"),
});

export const events = pgTable("events", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category"),
  description: text("description"),
  metaDescription: text("meta_description"),
  content: text("content"),
  image: text("image"),
  eventHost: text("event_host"),
  isFeatured: boolean("is_featured").notNull().default(false),
  orderNo: integer("order_no"),
  createdAt: ts("created_at"),
});

export const scholarships = pgTable("scholarships", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category"),
  description: text("description"),
  amount: text("amount"),
  applicationDeadline: text("application_deadline"),
  author: text("author"),
  contactInfo: text("contact_info"),
  metaDescription: text("meta_description"),
  featuredImage: text("featured_image"),
  orderNo: integer("order_no"),
  createdAt: ts("created_at"),
});

export const consultancies = pgTable("consultancies", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  destination: text("destination"),
  location: text("location"),
  city: text("city"),
  district: text("district"),
  street: text("street"),
  country: text("country"),
  featuredImage: text("featured_image"),
  logo: text("logo"),
  logoSource: text("logo_source"),
  logoVerified: boolean("logo_verified").notNull().default(false),
  description: text("description"),
  metaDescription: text("meta_description"),
  contact: text("contact"),
  websiteUrl: text("website_url"),
  googleMapUrl: text("google_map_url"),
  videoUrl: text("video_url"),
  pinned: boolean("pinned").notNull().default(false),
  orderNo: integer("order_no"),
  isVerified: boolean("is_verified").notNull().default(false),
  courses: jsonb("courses").$type<unknown[] | null>(),
  createdAt: ts("created_at"),
});

export const shortCourses = pgTable("short_courses", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  thumbnailImage: text("thumbnail_image"),
  price: text("price"),
  duration: text("duration"),
  isFeatured: boolean("is_featured").notNull().default(false),
  likesCount: integer("likes_count").notNull().default(0),
  institutionName: text("institution_name"),
  location: text("location"),
  courseType: text("course_type"),
  content: text("content"),
  classTime: text("class_time"),
  startDate: text("start_date"),
  classDays: text("class_days"),
  seatsAvailable: integer("seats_available"),
  metaDescription: text("meta_description"),
  isPremium: boolean("is_premium").notNull().default(false),
  createdAt: ts("created_at"),
});

export const exams = pgTable("exams", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  categoryName: text("category_name"),
  levelName: text("level_name"),
  description: text("description"),
  metaDescription: text("meta_description"),
  affiliation: jsonb("affiliation").$type<unknown[] | null>(),
  conductedBy: text("conducted_by"),
  syllabus: text("syllabus"),
  pastQuestion: text("past_question"),
  examType: text("exam_type"),
  fullMarks: text("full_marks"),
  passMarks: text("pass_marks"),
  questionsCount: text("questions_count"),
  questionType: text("question_type"),
  duration: text("duration"),
  normalFee: text("normal_fee"),
  lateFee: text("late_fee"),
  examDate: text("exam_date"),
  openingDate: text("opening_date"),
  closingDate: text("closing_date"),
  status: text("status"),
  createdAt: ts("created_at"),
});

export const programs = pgTable("programs", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  code: text("code"),
  duration: text("duration"),
  credits: text("credits"),
  language: text("language"),
  eligibilityCriteria: text("eligibility_criteria"),
  fee: text("fee"),
  curriculum: text("curriculum"),
  learningOutcomes: text("learning_outcomes"),
  deliveryType: text("delivery_type"),
  deliveryMode: text("delivery_mode"),
  careers: text("careers"),
  metaDescription: text("meta_description"),
  levelName: text("level_name"),
  degrees: jsonb("degrees").$type<unknown[] | null>(),
  universities: jsonb("universities").$type<unknown[] | null>(),
  createdAt: ts("created_at"),
});

export const vacancies = pgTable("vacancies", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  organization: text("organization"),
  description: text("description"),
  content: text("content"),
  featuredImage: text("featured_image"),
  pdfFile: text("pdf_file"),
  metaDescription: text("meta_description"),
  author: text("author"),
  jobType: text("job_type"), // Internship | Part-Time | Full-Time | Fellowship
  workMode: text("work_mode"), // Hybrid | On-site | Remote
  location: text("location"),
  stipend: text("stipend"),
  category: text("category"),
  deadline: text("deadline"),
  createdAt: ts("created_at"),
});

export const videos = pgTable("videos", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  ytLink: text("yt_link"),
  featuredImage: text("featured_image"),
  description: text("description"),
  metaDescription: text("meta_description"),
  categoryName: text("category_name"),
  createdAt: ts("created_at"),
});

/* ------------------------------------------------------------------ */
/* Legacy study-material tree (kept empty for schema compatibility)    */
/* ------------------------------------------------------------------ */
export const materialCategories = pgTable("material_categories", {
  id: integer("id").primaryKey(),
  title: text("title").notNull(),
  parentId: integer("parent_id"),
  position: integer("position").notNull().default(0),
  materialsCount: integer("materials_count").notNull().default(0),
  heartsCount: integer("hearts_count").notNull().default(0),
});

export const materialFiles = pgTable("material_files", {
  id: integer("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  fileUrl: text("file_url"),
  categoryId: integer("category_id").notNull(),
  position: integer("position").notNull().default(0),
  isPremium: boolean("is_premium").notNull().default(false),
  heartsCount: integer("hearts_count").notNull().default(0),
  createdAt: ts("created_at"),
});

/* ------------------------------------------------------------------ */
/* Lookups and inbound contact/enquiry inbox                           */
/* ------------------------------------------------------------------ */
export const districts = pgTable("districts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const popularSearches = pgTable("popular_searches", {
  id: serial("id").primaryKey(),
  term: text("term").notNull().unique(),
  position: integer("position").notNull().default(0),
});

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  subject: text("subject"),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  status: text("status").notNull().default("new"), // new | in_progress | resolved | archived
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});
