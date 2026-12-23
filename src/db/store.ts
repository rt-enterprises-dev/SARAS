// Everything the public pages show. The shapes match the PostgreSQL tables in database/migrations.
// On the live website this starts empty and is filled by the server. In the preview it starts
// with the SARAS starter directory, the same data the setup command puts into a new database.
import type * as s from "@/db/schema";
import { SERVER_MODE } from "@/lib/runtime";
import starterText from "./starter-catalogue.json?raw";

type Extra = { province?: string | null; email?: string | null; bannerImage?: string | null; bannerAlt?: string | null; accreditation?: string | null; socialFacebook?: string | null; socialInstagram?: string | null; socialLinkedin?: string | null; studentSupport?: string | null };
export type InstitutionRow = typeof s.institutions.$inferSelect & Extra;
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
export type ScholarshipRow = typeof s.scholarships.$inferSelect & { provider?: string | null; eligibility?: string | null; educationLevel?: string | null; location?: string | null; applicationUrl?: string | null; opensOn?: string | null; deadlineOn?: string | null; verificationStatus?: string };
export type ConsultancyRow = typeof s.consultancies.$inferSelect;
export type ShortCourseRow = typeof s.shortCourses.$inferSelect;
export type ExamRow = typeof s.exams.$inferSelect;
export type ProgramRow = typeof s.programs.$inferSelect;
export type VacancyRow = typeof s.vacancies.$inferSelect & { deadlineOn?: string | null; verificationStatus?: string; sourceUrl?: string | null };
export type VideoRow = typeof s.videos.$inferSelect;
export type MaterialCategoryRow = typeof s.materialCategories.$inferSelect;
export type MaterialFileRow = typeof s.materialFiles.$inferSelect;
export type DeadlineRow = { id: number; institutionId: number | null; degreeId: number | null; title: string; opensOn: string | null; closesOn: string | null; examOn: string | null; notice: string | null; sourceUrl: string | null; sourceNote: string | null; verificationStatus: string; verifiedAt: Date | null };
export type Licence = { registrationNumber: string; licenceNumber: string; licenceAuthority: string; licenceValidUntil: string | null; licenceVerified: boolean; licenceVerifiedAt: string | null; representations: { id: string; universityName: string; country: string; claimSource: string; evidenceNote: string; verified: boolean; checkedAt: string | null }[] };
export type ListingMeta = { status: string; source: string; sourceUrl: string; verifiedAt: string | null; expiresAt: string | null; featured: boolean; whatsapp: string; email: string; studentSupport: string; licence?: Licence };
export type JobMeta = { sponsored: boolean; isSample: boolean; applyUrl: string; applyEmail: string; experience: string };
export type SourceMeta = { sourceReference: string; sourceUrl: string; reviewStatus: string };
export type LiveAd = { id: number; name: string; label: string; image: string; alt: string; url: string | null; placement: { key: string; pages: string[]; position: string; aspect: string; maxSlots: number; exclusive: boolean } };

const localDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());

export const store = {
  today: localDay(),
  showingDrafts: false,
  siteConfig: {} as Record<string, string>,
  popularSearches: [] as { term: string; position: number }[],
  landingSections: [] as LandingSectionRow[],
  cmsPages: [] as CmsPageRow[],
  studyNotes: [] as StudyNoteRow[],
  examPapers: [] as ExamPaperRow[],
  institutions: [] as InstitutionRow[],
  universities: [] as UniversityRow[],
  institutionScores: [] as InstitutionScoreRow[],
  degrees: [] as DegreeRow[],
  disciplines: [] as DisciplineRow[],
  institutionDegrees: [] as { institutionId: number; degreeId: number }[],
  institutionUniversities: [] as { institutionId: number; universityId: number }[],
  degreeDisciplines: [] as { degreeId: number; disciplineId: number }[],
  scholarships: [] as ScholarshipRow[],
  consultancies: [] as ConsultancyRow[],
  shortCourses: [] as ShortCourseRow[],
  exams: [] as ExamRow[],
  programs: [] as ProgramRow[],
  vacancies: [] as VacancyRow[],
  admissionDeadlines: [] as DeadlineRow[],
  localities: [] as { district: string; name: string; kind: string }[],
  // Held back until there is genuine content for them.
  blogs: [] as BlogRow[],
  news: [] as NewsRow[],
  events: [] as EventRow[],
  videos: [] as VideoRow[],
  materialCategories: [] as MaterialCategoryRow[],
  materialFiles: [] as MaterialFileRow[],
  listingMeta: {} as Record<string, ListingMeta>,
  jobMeta: {} as Record<string, JobMeta>,
  sourceMeta: { scholarship: {}, exam: {}, shortCourse: {} } as Record<"scholarship" | "exam" | "shortCourse", Record<string, SourceMeta>>,
  ads: [] as LiveAd[],
};

const TIMES = ["createdAt", "updatedAt", "verifiedAt", "publishedAt", "lastVerifiedAt"];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = Record<string, any>;
function revive(rows: Loose[]): Loose[] {
  return rows.map((row) => {
    const out = { ...row };
    for (const key of TIMES) if (typeof out[key] === "string") out[key] = new Date(out[key]);
    return out;
  });
}

function fill(data: Loose): void {
  const target = store as Loose;
  for (const [key, value] of Object.entries(data)) {
    if (!(key in target)) continue;
    target[key] = Array.isArray(value) ? revive(value) : value;
  }
}

let version = 0;
const listeners = new Set<() => void>();
export const dataVersion = () => version;
export function onDataChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Replaces everything with what the server sent (see server/public.ts). */
export function hydrate(payload: Loose): void {
  store.today = payload.today;
  store.showingDrafts = payload.preview === true;
  fill(payload.store);
  store.listingMeta = payload.meta.listings;
  store.jobMeta = payload.meta.jobs;
  store.sourceMeta = payload.meta.sources;
  store.ads = payload.ads;
  version += 1;
  for (const fn of listeners) fn();
}

if (!SERVER_MODE) {
  const starter = JSON.parse(starterText) as Loose;
  const source = (map: Record<string, string>) => Object.fromEntries(Object.entries(map).map(([slug, text]) => [slug, { sourceReference: text ?? "", sourceUrl: "", reviewStatus: "pending_review" }]));
  fill({
    ...starter,
    institutions: starter.institutions.map((r: Loose) => ({ ...r, province: starter.provinceByDistrict[r.district] ?? null })),
    localities: starter.localities.map((l: Loose) => ({ district: l.district, name: l.name, kind: l.type })),
    jobMeta: Object.fromEntries(Object.entries(starter.jobMeta as Record<string, Loose>).map(([slug, j]) => [slug, { sponsored: false, isSample: j.isSample, applyUrl: j.applyUrl ?? "", applyEmail: j.applyEmail ?? "", experience: j.experience ?? "" }])),
    sourceMeta: { scholarship: source(starter.sourceMeta.scholarship), exam: source(starter.sourceMeta.exam), shortCourse: source(starter.sourceMeta.shortCourse) },
  });
}
