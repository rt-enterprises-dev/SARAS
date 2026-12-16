// Phase 6 — generic admin entity registry.
// One registry powers list / create / edit for every content table so the CMS can
// manage all content consistently, with a single form renderer and server action.
import { asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";

export type FieldType = "text" | "textarea" | "richtext" | "number" | "boolean" | "date" | "select" | "json" | "list" | "slug";

export type AdminField = {
  name: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  help?: string;
  group?: string;
  readOnly?: boolean;
  rows?: number;
};

export type AdminEntity = {
  key: string;
  label: string;
  singular: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any;
  pk: "id" | "key";
  fields: AdminField[];
  listFields: string[];
  searchFields: string[];
  orderBy: "id" | "title" | "name" | "sortOrder" | "updatedAt";
  orderByField?: string;
  description: string;
  canCreate?: boolean;
  serialPk?: boolean;
  canDelete?: boolean;
  publicPath?: (row: Record<string, unknown>) => string;
};

const STATUS = ["draft", "published", "archived"];

export const ADMIN_ENTITIES: AdminEntity[] = [
  {
    key: "institutions",
    label: "Institutions",
    singular: "Institution",
    table: s.institutions,
    pk: "id",
    description: "Schools, colleges and early childhood providers. Includes early childhood fields and verification status.",
    listFields: ["name", "district", "instituteType", "instituteType", "isVerified"],
    searchFields: ["name", "city", "district", "slug"],
    orderBy: "name",
    canDelete: true,
    publicPath: (row) => `${(row.levels as string[] | null)?.includes("School") && !(row.levels as string[] | null)?.includes("College") ? "/schools" : "/colleges"}/${row.slug}`,
    fields: [
      { name: "name", label: "Institution name", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity", help: "Lowercase letters, numbers and hyphens." },
      { name: "levels", label: "Levels", type: "list", group: "Identity", help: "Comma separated, e.g. School, College" },
      { name: "instituteType", label: "Institute type", type: "select", options: ["Private", "Public", "Community"], group: "Identity" },
      { name: "schoolCategories", label: "School stages", type: "list", group: "Early childhood", help: "Playgroup, Nursery, Kindergarten, Pre-Primary, Montessori, Primary, Secondary, Higher Secondary" },
      { name: "ageGroupLabel", label: "Age group label", type: "text", group: "Early childhood", help: "e.g. 2–6 years" },
      { name: "curriculumType", label: "Curriculum", type: "text", group: "Early childhood", help: "e.g. Montessori, NEB, Cambridge" },
      { name: "classesOffered", label: "Classes offered", type: "list", group: "Early childhood" },
      { name: "hasTransportation", label: "Transport available", type: "boolean", group: "Early childhood" },
      { name: "transportationVerified", label: "Transport verified", type: "boolean", group: "Early childhood" },
      { name: "district", label: "District", type: "text", group: "Location" },
      { name: "city", label: "City", type: "text", group: "Location" },
      { name: "street", label: "Street", type: "text", group: "Location" },
      { name: "websiteUrl", label: "Website", type: "text", group: "Contact" },
      { name: "googleMapUrl", label: "Map URL", type: "text", group: "Contact" },
      { name: "logo", label: "Logo path", type: "text", group: "Media", help: "Use /logos/<slug>.png for an official logo you are authorised to publish." },
      { name: "logoVerified", label: "Logo verified", type: "boolean", group: "Media" },
      { name: "featuredImg", label: "Cover image path", type: "text", group: "Media" },
      { name: "admissionStatus", label: "Admission status", type: "select", options: ["unverified", "open", "closed", "upcoming"], group: "Admissions" },
      { name: "admissionDeadline", label: "Admission deadline", type: "text", group: "Admissions" },
      { name: "admissionRequirements", label: "Admission requirements", type: "textarea", group: "Admissions" },
      { name: "admissionUrl", label: "Admission link", type: "text", group: "Admissions" },
      { name: "facultyInfo", label: "Faculty information", type: "textarea", group: "Academics" },
      { name: "facultyVerified", label: "Faculty verified", type: "boolean", group: "Academics" },
      { name: "description", label: "Summary", type: "textarea", group: "Content" },
      { name: "verificationStatus", label: "Verification status", type: "select", options: ["unverified", "partially_verified", "verified"], group: "Verification" },
      { name: "sourceUrl", label: "Source URL", type: "text", group: "Verification" },
      { name: "isVerified", label: "Profile verified", type: "boolean", group: "Verification" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "universities",
    label: "Universities",
    singular: "University",
    table: s.universities,
    pk: "id",
    description: "Affiliating universities and partner institutions.",
    listFields: ["fullname", "country", "typeOfInstitute", "verificationStatus"],
    searchFields: ["fullname", "slug", "city", "country"],
    orderBy: "title",
    orderByField: "fullname",
    canDelete: true,
    publicPath: (row) => `/universities/${row.slug}`,
    fields: [
      { name: "fullname", label: "Full name", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "typeOfInstitute", label: "Type", type: "select", options: ["Public", "Private"], group: "Identity" },
      { name: "country", label: "Country", type: "text", group: "Location" },
      { name: "city", label: "City", type: "text", group: "Location" },
      { name: "state", label: "State / province", type: "text", group: "Location" },
      { name: "establishedOn", label: "Established", type: "text", group: "Identity" },
      { name: "qsRanking", label: "QS ranking", type: "number", group: "Rankings" },
      { name: "theRanking", label: "THE ranking", type: "text", group: "Rankings" },
      { name: "logo", label: "Logo path", type: "text", group: "Media" },
      { name: "logoVerified", label: "Logo verified", type: "boolean", group: "Media" },
      { name: "description", label: "Summary", type: "textarea", group: "Content" },
      { name: "verificationStatus", label: "Verification status", type: "select", options: ["unverified", "partially_verified", "verified"], group: "Verification" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "degrees",
    label: "Degrees",
    singular: "Degree",
    table: s.degrees,
    pk: "id",
    description: "Degree programmes such as BSc CSIT, BIT, BBA, BCA, BHM and MBA.",
    listFields: ["title", "shortName", "orderNo"],
    searchFields: ["title", "shortName", "slug"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/degree/${row.slug}`,
    fields: [
      { name: "title", label: "Degree title", type: "text", required: true, group: "Identity" },
      { name: "shortName", label: "Short name", type: "text", group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "featuredImage", label: "Cover image path", type: "text", group: "Media" },
      { name: "description", label: "Description", type: "richtext", group: "Content" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "disciplines",
    label: "Disciplines",
    singular: "Discipline",
    table: s.disciplines,
    pk: "id",
    description: "Fields of study such as IT, engineering, medicine and law.",
    listFields: ["title", "orderNo"],
    searchFields: ["title", "slug"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/disciplines/${row.slug}`,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "featuredImage", label: "Cover image path", type: "text", group: "Media" },
      { name: "description", label: "Description", type: "textarea", group: "Content" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "scholarships",
    label: "Scholarships",
    singular: "Scholarship",
    table: s.scholarships,
    pk: "id",
    description: "Scholarships and funding opportunities.",
    listFields: ["name", "category", "applicationDeadline"],
    searchFields: ["name", "slug", "category"],
    orderBy: "title",
    orderByField: "name",
    canDelete: true,
    publicPath: (row) => `/scholarship/${row.slug}`,
    fields: [
      { name: "name", label: "Scholarship name", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "category", label: "Category", type: "text", group: "Details" },
      { name: "amount", label: "Amount", type: "text", group: "Details" },
      { name: "applicationDeadline", label: "Deadline", type: "text", group: "Details" },
      { name: "contactInfo", label: "Contact", type: "text", group: "Details" },
      { name: "featuredImage", label: "Cover image path", type: "text", group: "Media" },
      { name: "description", label: "Description", type: "richtext", group: "Content" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "exams",
    label: "Entrance exams",
    singular: "Exam",
    table: s.exams,
    pk: "id",
    description: "Entrance and board examinations with dates and fees.",
    listFields: ["title", "conductedBy", "examDate"],
    searchFields: ["title", "slug", "conductedBy"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/exams/${row.slug}`,
    fields: [
      { name: "title", label: "Exam title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "conductedBy", label: "Conducted by", type: "text", group: "Details" },
      { name: "levelName", label: "Level", type: "text", group: "Details" },
      { name: "examDate", label: "Exam date", type: "text", group: "Dates" },
      { name: "openingDate", label: "Form opens", type: "text", group: "Dates" },
      { name: "closingDate", label: "Form closes", type: "text", group: "Dates" },
      { name: "normalFee", label: "Normal fee", type: "text", group: "Details" },
      { name: "lateFee", label: "Late fee", type: "text", group: "Details" },
      { name: "description", label: "Description", type: "richtext", group: "Content" },
    ],
  },
  {
    key: "vacancies",
    label: "Student jobs",
    singular: "Job",
    table: s.vacancies,
    pk: "id",
    description: "Internships, part-time roles and graduate openings. Publish only employer-confirmed roles.",
    listFields: ["title", "organization", "jobType", "deadline"],
    searchFields: ["title", "organization", "category"],
    orderBy: "id",
    canDelete: true,
    publicPath: (row) => `/vacancies/${row.slug}`,
    fields: [
      { name: "title", label: "Role title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "organization", label: "Employer", type: "text", group: "Identity" },
      { name: "jobType", label: "Job type", type: "select", options: ["Internship", "Part-Time", "Full-Time", "Fellowship"], group: "Details" },
      { name: "workMode", label: "Work mode", type: "select", options: ["On-site", "Hybrid", "Remote"], group: "Details" },
      { name: "location", label: "Location", type: "text", group: "Details" },
      { name: "stipend", label: "Stipend / salary", type: "text", group: "Details" },
      { name: "category", label: "Category", type: "text", group: "Details" },
      { name: "deadline", label: "Application deadline", type: "text", group: "Details" },
      { name: "description", label: "Summary", type: "textarea", group: "Content" },
      { name: "content", label: "Full description", type: "richtext", group: "Content" },
    ],
  },
  {
    key: "study-notes",
    serialPk: true,
    label: "Study notes",
    singular: "Study note",
    table: s.studyNotes,
    pk: "id",
    description: "Subject and chapter notes. A note is marked reviewed only after a subject teacher checks it.",
    listFields: ["title", "subject", "educationLevel", "isVerified", "status"],
    searchFields: ["title", "subject", "slug", "chapterTitle"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/notes/${row.slug}`,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "educationLevel", label: "Education level", type: "select", options: ["Early Childhood", "Primary", "Secondary", "Higher Secondary (+2)", "Diploma", "Bachelor's", "Master's", "Entrance Preparation"], required: true, group: "Placement" },
      { name: "academicYear", label: "Academic year / class", type: "text", group: "Placement" },
      { name: "subject", label: "Subject", type: "text", required: true, group: "Placement" },
      { name: "chapterNumber", label: "Chapter number", type: "number", group: "Placement" },
      { name: "chapterTitle", label: "Chapter title", type: "text", group: "Placement" },
      { name: "topic", label: "Topic", type: "text", group: "Placement" },
      { name: "noteType", label: "Note type", type: "select", options: ["subject_note", "chapter_note", "topic_guide", "qa_short", "qa_long", "definitions", "numericals", "practical_lab", "exam_guide", "revision", "formulas", "model_questions"], group: "Placement" },
      { name: "summary", label: "Summary", type: "textarea", group: "Content" },
      { name: "content", label: "Note body", type: "richtext", group: "Content" },
      { name: "keyConcepts", label: "Key concepts (JSON)", type: "json", group: "Structured", help: '[{"term":"…","definition":"…"}]' },
      { name: "formulas", label: "Formulas (JSON)", type: "json", group: "Structured", help: '[{"label":"…","formula":"…"}]' },
      { name: "questions", label: "Questions (JSON)", type: "json", group: "Structured", help: '[{"type":"short","question":"…","answer":"…"}]' },
      { name: "pdfUrl", label: "PDF path", type: "text", group: "Media" },
      { name: "coverImage", label: "Cover image path", type: "text", group: "Media" },
      { name: "authorName", label: "Author", type: "text", group: "Provenance" },
      { name: "reviewerName", label: "Reviewed by", type: "text", group: "Provenance" },
      { name: "sourceReference", label: "Curriculum reference", type: "text", group: "Provenance" },
      { name: "isVerified", label: "Reviewed by a teacher", type: "boolean", group: "Provenance" },
      { name: "status", label: "Status", type: "select", options: STATUS, group: "Settings" },
    ],
  },
  {
    key: "exam-papers",
    serialPk: true,
    label: "Exam papers",
    singular: "Paper",
    table: s.examPapers,
    pk: "id",
    description: "Past and model papers. Publish a past paper only when its year and source are verified.",
    listFields: ["title", "paperKind", "examYear", "subject", "authenticityVerified", "status"],
    searchFields: ["title", "subject", "boardOrBody", "slug"],
    orderBy: "id",
    canDelete: true,
    publicPath: (row) => `/past-papers/${row.slug}`,
    fields: [
      { name: "title", label: "Paper title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "paperKind", label: "Paper type", type: "select", options: ["past_paper", "model_paper", "sample_set"], required: true, group: "Identity" },
      { name: "educationLevel", label: "Education level", type: "text", required: true, group: "Details" },
      { name: "boardOrBody", label: "Board / university", type: "text", group: "Details" },
      { name: "subject", label: "Subject", type: "text", required: true, group: "Details" },
      { name: "subjectCode", label: "Subject code", type: "text", group: "Details" },
      { name: "examYear", label: "Exam year (AD)", type: "number", required: true, group: "Details" },
      { name: "examYearBs", label: "Exam year (BS)", type: "text", group: "Details" },
      { name: "examCycle", label: "Exam cycle", type: "text", group: "Details" },
      { name: "fullMarks", label: "Full marks", type: "number", group: "Details" },
      { name: "durationMinutes", label: "Duration (minutes)", type: "number", group: "Details" },
      { name: "questionsContent", label: "Questions", type: "richtext", group: "Content" },
      { name: "pdfUrl", label: "Paper PDF path", type: "text", group: "Media" },
      { name: "hasSolution", label: "Has solution", type: "boolean", group: "Solution" },
      { name: "solutionContent", label: "Solution", type: "richtext", group: "Solution" },
      { name: "solutionVerified", label: "Solution verified", type: "boolean", group: "Solution" },
      { name: "sourceName", label: "Source name", type: "text", required: true, group: "Verification" },
      { name: "sourceUrl", label: "Source URL", type: "text", group: "Verification" },
      { name: "authenticityVerified", label: "Authenticity verified", type: "boolean", group: "Verification" },
      { name: "verificationNote", label: "Verification note", type: "textarea", group: "Verification" },
      { name: "status", label: "Status", type: "select", options: STATUS, group: "Settings" },
    ],
  },
  {
    key: "cms-pages",
    serialPk: true,
    label: "CMS pages",
    singular: "Page",
    table: s.cmsPages,
    pk: "id",
    description: "Custom editorial pages rendered at /p/:slug, with a block-based page builder.",
    listFields: ["title", "slug", "template", "status"],
    searchFields: ["title", "slug"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/p/${row.slug}`,
    fields: [
      { name: "title", label: "Page title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "eyebrow", label: "Eyebrow", type: "text", group: "Identity" },
      { name: "subtitle", label: "Subtitle", type: "textarea", group: "Identity" },
      { name: "heroImage", label: "Hero image path", type: "text", group: "Media" },
      { name: "heroImageAlt", label: "Hero image alt text", type: "text", group: "Media" },
      { name: "template", label: "Template", type: "select", options: ["default", "landing", "article", "directory"], group: "Layout" },
      { name: "blocks", label: "Page blocks (JSON)", type: "json", group: "Content", help: "Array of blocks: rich_text, image_text, cards, faq, table, cta, stats, divider." },
      { name: "showInNav", label: "Show in navigation", type: "boolean", group: "Navigation" },
      { name: "navLabel", label: "Nav label", type: "text", group: "Navigation" },
      { name: "navOrder", label: "Nav order", type: "number", group: "Navigation" },
      { name: "showInFooter", label: "Show in footer", type: "boolean", group: "Navigation" },
      { name: "footerGroup", label: "Footer group", type: "text", group: "Navigation" },
      { name: "metaTitle", label: "SEO title", type: "text", group: "SEO" },
      { name: "metaDescription", label: "SEO description", type: "textarea", group: "SEO" },
      { name: "keywords", label: "Keywords (comma separated)", type: "list", group: "SEO" },
      { name: "noIndex", label: "Exclude from search engines", type: "boolean", group: "SEO" },
      { name: "status", label: "Status", type: "select", options: STATUS, group: "Settings" },
    ],
  },
  {
    key: "landing",
    label: "Landing sections",
    singular: "Section",
    table: s.landingSections,
    pk: "key",
    description: "Every section on the homepage: copy, CTAs, imagery, visibility and order.",
    listFields: ["label", "key", "isVisible", "sortOrder"],
    searchFields: ["label", "key", "title"],
    orderBy: "sortOrder",
    canCreate: false,
    canDelete: false,
    fields: [
      { name: "key", label: "Section key", type: "text", readOnly: true, group: "Identity" },
      { name: "label", label: "Admin label", type: "text", required: true, group: "Identity" },
      { name: "eyebrow", label: "Eyebrow", type: "text", group: "Copy" },
      { name: "title", label: "Heading", type: "text", group: "Copy" },
      { name: "titleLine2", label: "Heading line 2", type: "text", group: "Copy" },
      { name: "subtitle", label: "Subtitle", type: "textarea", group: "Copy" },
      { name: "primaryCtaLabel", label: "Primary button label", type: "text", group: "Buttons" },
      { name: "primaryCtaHref", label: "Primary button link", type: "text", group: "Buttons" },
      { name: "secondaryCtaLabel", label: "Secondary button label", type: "text", group: "Buttons" },
      { name: "secondaryCtaHref", label: "Secondary button link", type: "text", group: "Buttons" },
      { name: "imageUrl", label: "Image path", type: "text", group: "Media" },
      { name: "imageAlt", label: "Image alt text", type: "text", group: "Media" },
      { name: "isVisible", label: "Visible on homepage", type: "boolean", group: "Settings" },
      { name: "sortOrder", label: "Sort order", type: "number", group: "Settings" },
      { name: "config", label: "Advanced configuration (JSON)", type: "json", group: "Advanced", help: "Courses, limits, stat labels, stage overrides, tool links." },
    ],
  },
  {
    key: "consultancies",
    label: "Consultancies",
    singular: "Consultancy",
    table: s.consultancies,
    pk: "id",
    description: "Study-abroad and admission consultancies.",
    listFields: ["title", "city", "destination", "isVerified"],
    searchFields: ["title", "slug", "city"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/consultancy/${row.slug}`,
    fields: [
      { name: "title", label: "Name", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "destination", label: "Destinations", type: "text", group: "Details" },
      { name: "city", label: "City", type: "text", group: "Location" },
      { name: "district", label: "District", type: "text", group: "Location" },
      { name: "websiteUrl", label: "Website", type: "text", group: "Contact" },
      { name: "logo", label: "Logo path", type: "text", group: "Media" },
      { name: "logoVerified", label: "Logo verified", type: "boolean", group: "Media" },
      { name: "description", label: "Description", type: "textarea", group: "Content" },
      { name: "isVerified", label: "Verified", type: "boolean", group: "Verification" },
      { name: "orderNo", label: "Display order", type: "number", group: "Settings" },
    ],
  },
  {
    key: "short-courses",
    label: "Short courses",
    singular: "Short course",
    table: s.shortCourses,
    pk: "id",
    description: "Short professional and skill courses.",
    listFields: ["title", "institutionName", "price"],
    searchFields: ["title", "slug", "institutionName"],
    orderBy: "title",
    orderByField: "title",
    canDelete: true,
    publicPath: (row) => `/short-term-courses/${row.slug}`,
    fields: [
      { name: "title", label: "Course title", type: "text", required: true, group: "Identity" },
      { name: "slug", label: "URL slug", type: "slug", required: true, group: "Identity" },
      { name: "institutionName", label: "Provider", type: "text", group: "Details" },
      { name: "courseType", label: "Course type", type: "text", group: "Details" },
      { name: "price", label: "Price", type: "text", group: "Details" },
      { name: "duration", label: "Duration", type: "text", group: "Details" },
      { name: "thumbnailImage", label: "Image path", type: "text", group: "Media" },
      { name: "description", label: "Description", type: "textarea", group: "Content" },
    ],
  },
];

export function getEntity(key: string): AdminEntity | undefined {
  return ADMIN_ENTITIES.find((e) => e.key === key);
}

/** Builds a unique slug from a title, excluding the row being edited. */
export async function uniqueSlug(entity: AdminEntity, base: string, excludeId?: number | string): Promise<string> {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
  let candidate = clean;
  let suffix = 2;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const rows = await db.select({ slug: entity.table.slug }).from(entity.table).where(eq(entity.table.slug, candidate)).limit(1);
    if (rows.length === 0) return candidate;
    const existing = rows[0] as unknown as { slug?: string; id?: number };
    if (excludeId !== undefined && String(existing.slug) === candidate) {
      const byId = await db.select({ id: entity.table.id }).from(entity.table).where(eq(entity.table.id, excludeId)).limit(1);
      if (byId.length > 0 && String(byId[0]?.id) === String(excludeId)) return candidate;
    }
    candidate = `${clean}-${suffix++}`;
  }
}

export async function listEntityRows(
  entity: AdminEntity,
  opts: { q?: string; page?: number; limit?: number } = {},
): Promise<{ rows: Record<string, unknown>[]; total: number; page: number; pages: number }> {
  const limit = opts.limit ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const offset = (page - 1) * limit;
  const term = opts.q?.trim();

  const search = term
    ? or(...entity.searchFields.map((f) => ilike(entity.table[f], `%${term}%`)))
    : undefined;

  const fieldName =
    entity.orderBy === "sortOrder"
      ? "sortOrder"
      : entity.orderBy === "updatedAt"
        ? "updatedAt"
        : entity.orderBy === "id"
          ? "id"
          : entity.orderByField ?? (entity.pk === "key" ? "label" : "title");
  const orderField = entity.table[fieldName] ?? entity.table[entity.pk];

  const [rows, [totalRow]] = await Promise.all([
    db.select().from(entity.table).where(search as SQL | undefined).orderBy(asc(orderField)).limit(limit).offset(offset),
    db.select({ value: count() }).from(entity.table).where(search as SQL | undefined),
  ]);

  const total = Number((totalRow as { value?: number } | undefined)?.value ?? 0);
  return { rows: rows as Record<string, unknown>[], total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getEntityRow(entity: AdminEntity, id: string): Promise<Record<string, unknown> | null> {
  const pkCol = entity.table[entity.pk];
  const value = entity.pk === "id" ? Number(id) : id;
  if (entity.pk === "id" && !Number.isFinite(value)) return null;
  const [row] = await db.select().from(entity.table).where(eq(pkCol, value)).limit(1);
  return (row as Record<string, unknown>) ?? null;
}

export const FIELD_GROUPS_ORDER = ["Identity", "Copy", "Buttons", "Media", "Early childhood", "Location", "Contact", "Admissions", "Academics", "Details", "Dates", "Content", "Structured", "Provenance", "Verification", "Rankings", "Placement", "Layout", "Navigation", "SEO", "Settings", "Advanced"];

export function groupFields(fields: AdminField[]) {
  const groups = new Map<string, AdminField[]>();
  for (const f of fields) {
    const g = f.group ?? "Settings";
    const arr = groups.get(g) ?? [];
    arr.push(f);
    groups.set(g, arr);
  }
  return [...groups.entries()].sort((a, b) => {
    const ai = FIELD_GROUPS_ORDER.indexOf(a[0]);
    const bi = FIELD_GROUPS_ORDER.indexOf(b[0]);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

export async function adminCounts() {
  const [inst, unis, degrees, notes, papers, notesPublished, papersVerified, messages, newMessages, pages, sections] = await Promise.all([
    db.select({ value: count() }).from(s.institutions),
    db.select({ value: count() }).from(s.universities),
    db.select({ value: count() }).from(s.degrees),
    db.select({ value: count() }).from(s.studyNotes),
    db.select({ value: count() }).from(s.examPapers),
    db.select({ value: count() }).from(s.studyNotes).where(eq(s.studyNotes.status, "published")),
    db.select({ value: count() }).from(s.examPapers).where(eq(s.examPapers.authenticityVerified, true)),
    db.select({ value: count() }).from(s.contactMessages),
    db.select({ value: count() }).from(s.contactMessages).where(eq(s.contactMessages.status, "new")),
    db.select({ value: count() }).from(s.cmsPages),
    db.select({ value: count() }).from(s.landingSections),
  ]);
  const num = (r: { value?: number }[] | undefined) => Number(r?.[0]?.value ?? 0);
  return {
    institutions: num(inst),
    universities: num(unis),
    degrees: num(degrees),
    notes: num(notes),
    notesPublished: num(notesPublished),
    papers: num(papers),
    papersVerified: num(papersVerified),
    messages: num(messages),
    newMessages: num(newMessages),
    pages: num(pages),
    sections: num(sections),
  };
}
