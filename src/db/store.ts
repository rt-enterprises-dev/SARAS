// In-memory browser store matching the exact PostgreSQL schema of rt-enterprises-dev/SARAS.
// The original repository seed is combined with the clearly labelled SARAS starter
// catalogue in catalog-seed.ts. Admin-created records are merged over this base by
// admin-store.ts; the catalogue does not invent fees, scores, deadlines, or contacts.
import type * as s from "@/db/schema";
import { SEED_NOTES, SEED_PAGES, SEED_POPULAR_SEARCHES, SEED_SITE_CONFIG } from "./seed-data";
import { LEGAL_DEFAULT_CONFIG } from "@/lib/legal-defaults";
import {
  BASE_CONSULTANCIES,
  BASE_DEGREES,
  BASE_DEGREE_DISCIPLINES,
  BASE_DISCIPLINES,
  BASE_EXAMS,
  BASE_EXAM_PAPERS,
  BASE_INSTITUTIONS,
  BASE_INSTITUTION_DEGREES,
  BASE_INSTITUTION_UNIVERSITIES,
  BASE_PROGRAMS,
  BASE_SCHOLARSHIPS,
  BASE_SHORT_COURSES,
  BASE_UNIVERSITIES,
  BASE_VACANCIES,
  EXTRA_NOTES,
} from "./catalog-seed";

const SEED_DATE = new Date("2026-12-16T10:26:51Z");

export type InstitutionRow = typeof s.institutions.$inferSelect;
export type UniversityRow = typeof s.universities.$inferSelect;
export type InstitutionScoreRow = typeof s.institutionScores.$inferSelect;
export type DegreeRow = typeof s.degrees.$inferSelect;
export type DisciplineRow = typeof s.disciplines.$inferSelect;
export type StudyNoteRow = typeof s.studyNotes.$inferSelect;
export type ExamPaperRow = typeof s.examPapers.$inferSelect;
export type CmsPageRow = typeof s.cmsPages.$inferSelect;
export type LandingSectionRow = typeof s.landingSections.$inferSelect;
export type BlogRow = typeof s.blogs.$inferSelect;
export type NewsRow = typeof s.news.$inferSelect;
export type EventRow = typeof s.events.$inferSelect;
export type ScholarshipRow = typeof s.scholarships.$inferSelect;
export type ConsultancyRow = typeof s.consultancies.$inferSelect;
export type ShortCourseRow = typeof s.shortCourses.$inferSelect;
export type ExamRow = typeof s.exams.$inferSelect;
export type ProgramRow = typeof s.programs.$inferSelect;
export type VacancyRow = typeof s.vacancies.$inferSelect;
export type VideoRow = typeof s.videos.$inferSelect;
export type MaterialCategoryRow = typeof s.materialCategories.$inferSelect;
export type MaterialFileRow = typeof s.materialFiles.$inferSelect;
export type DistrictRow = typeof s.districts.$inferSelect;
export type ContactMessageRow = typeof s.contactMessages.$inferSelect;

const studyNotes: StudyNoteRow[] = SEED_NOTES.map((n, i) => ({
  id: i + 1,
  slug: n.slug,
  title: n.title,
  educationLevel: n.educationLevel,
  institutionId: null,
  universityId: null,
  degreeId: null,
  programName: null,
  academicYear: n.academicYear,
  semester: null,
  subject: n.subject,
  chapterNumber: n.chapterNumber,
  chapterTitle: n.chapterTitle,
  topic: n.topic ?? null,
  noteType: n.noteType,
  summary: n.summary,
  content: n.content,
  keyConcepts: n.keyConcepts,
  formulas: n.formulas,
  questions: n.questions,
  coverImage: null,
  pdfUrl: null,
  tags: n.tags,
  authorName: "SARAS Editorial",
  reviewerName: null,
  sourceReference: n.sourceReference,
  sourceUrl: null,
  isVerified: false,
  verifiedAt: null,
  status: "published",
  metaDescription: n.summary.slice(0, 300),
  viewCount: 0,
  downloadCount: 0,
  createdAt: SEED_DATE,
  updatedAt: SEED_DATE,
}));

const cmsPages: CmsPageRow[] = SEED_PAGES.map((p, i) => ({
  id: i + 1,
  slug: p.slug,
  title: p.title,
  eyebrow: p.eyebrow,
  subtitle: p.subtitle,
  heroImage: p.heroImage,
  heroImageAlt: p.heroImageAlt,
  template: p.template,
  blocks: p.blocks as unknown as s.CmsBlock[],
  content: null,
  showInNav: p.showInNav,
  navLabel: p.navLabel,
  navOrder: p.navOrder,
  showInFooter: p.showInFooter,
  footerGroup: p.footerGroup,
  metaTitle: p.metaTitle,
  metaDescription: p.metaDescription,
  ogImage: null,
  keywords: p.keywords,
  noIndex: false,
  status: "published",
  publishedAt: SEED_DATE,
  updatedBy: null,
  createdAt: SEED_DATE,
  updatedAt: SEED_DATE,
}));

export const INITIAL_STUDY_NOTES: StudyNoteRow[] = [...studyNotes, ...EXTRA_NOTES];
export const INITIAL_CMS_PAGES: CmsPageRow[] = [...cmsPages];
export const INITIAL_SITE_CONFIG: Record<string, string> = {
  ...SEED_SITE_CONFIG,
  ...LEGAL_DEFAULT_CONFIG,
  seo_home_title: "SARAS | Schools, Colleges, Universities & Student Jobs in Nepal",
};

export const store = {
  siteConfig: { ...INITIAL_SITE_CONFIG } as Record<string, string>,
  popularSearches: [...SEED_POPULAR_SEARCHES],
  landingSections: [] as LandingSectionRow[],
  landingSectionDrafts: [] as LandingSectionRow[],
  cmsPages,
  studyNotes: [...studyNotes, ...EXTRA_NOTES],
  examPapers: [...BASE_EXAM_PAPERS],
  institutions: [...BASE_INSTITUTIONS],
  universities: [...BASE_UNIVERSITIES],
  institutionScores: [] as InstitutionScoreRow[],
  degrees: [...BASE_DEGREES],
  disciplines: [...BASE_DISCIPLINES],
  institutionDegrees: [...BASE_INSTITUTION_DEGREES],
  institutionUniversities: [...BASE_INSTITUTION_UNIVERSITIES],
  degreeDisciplines: [...BASE_DEGREE_DISCIPLINES],
  blogs: [] as BlogRow[],
  news: [] as NewsRow[],
  events: [] as EventRow[],
  scholarships: [...BASE_SCHOLARSHIPS],
  consultancies: [...BASE_CONSULTANCIES],
  shortCourses: [...BASE_SHORT_COURSES],
  exams: [...BASE_EXAMS],
  programs: [...BASE_PROGRAMS],
  vacancies: [...BASE_VACANCIES],
  videos: [] as VideoRow[],
  materialCategories: [] as MaterialCategoryRow[],
  materialFiles: [] as MaterialFileRow[],
  districts: [] as DistrictRow[],
  contactMessages: [] as ContactMessageRow[],
};
