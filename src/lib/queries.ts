// All database access for the MeroUni clone goes through these typed Drizzle queries.
import { db } from "@/db";
import * as s from "@/db/schema";
import { saraScore } from "@/lib/copy";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";

export const PAGE_SIZE = 12;

export type PageResult<T> = { items: T[]; total: number; page: number; pages: number };
export type Option = { value: string; label: string };
export type FileRow = typeof s.materialFiles.$inferSelect;
export type MaterialNode = {
  id: number;
  title: string;
  children: MaterialNode[];
  files: FileRow[];
};

const likeTerm = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function textMatch(q: string | undefined, cols: AnyColumn[]): SQL | undefined {
  const term = q?.trim();
  if (!term) return undefined;
  return or(...cols.map((c) => ilike(c, likeTerm(term))));
}

function window(page?: number) {
  const p = page && page > 0 ? Math.floor(page) : 1;
  return { page: p, offset: (p - 1) * PAGE_SIZE };
}

function result<T>(items: T[], total: number, page: number): PageResult<T> {
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/* ------------------------------------------------------------------ */
/* Site config                                                          */
/* ------------------------------------------------------------------ */
export async function getSiteConfig(): Promise<Record<string, string>> {
  const rows = await db.select().from(s.siteConfig);
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export async function popularSearches(): Promise<string[]> {
  const rows = await db.select().from(s.popularSearches).orderBy(asc(s.popularSearches.position));
  return rows.map((r) => r.term);
}

/* ------------------------------------------------------------------ */
/* Filter option lists                                                  */
/* ------------------------------------------------------------------ */
export async function degreeOptions(): Promise<Option[]> {
  const rows = await db
    .select({ id: s.degrees.id, title: s.degrees.title })
    .from(s.degrees)
    .orderBy(asc(s.degrees.title));
  return rows.map((r) => ({ value: String(r.id), label: r.title }));
}

export async function universityOptions(): Promise<Option[]> {
  const rows = await db
    .select({ id: s.universities.id, fullname: s.universities.fullname })
    .from(s.universities)
    .orderBy(asc(s.universities.fullname));
  return rows.map((r) => ({ value: String(r.id), label: r.fullname }));
}

export async function districtOptions(): Promise<Option[]> {
  const rows = await db.select().from(s.districts).orderBy(asc(s.districts.name));
  return rows.map((r) => ({ value: r.name, label: r.name }));
}

export async function categoryOptions(
  kind: "blogs" | "news" | "events" | "scholarships" | "exams" | "videos",
): Promise<Option[]> {
  let rows: { value: string | null }[];
  switch (kind) {
    case "blogs":
      rows = await db.selectDistinct({ value: s.blogs.category }).from(s.blogs).where(isNotNull(s.blogs.category));
      break;
    case "news":
      rows = await db.selectDistinct({ value: s.news.category }).from(s.news).where(isNotNull(s.news.category));
      break;
    case "events":
      rows = await db.selectDistinct({ value: s.events.category }).from(s.events).where(isNotNull(s.events.category));
      break;
    case "scholarships":
      rows = await db
        .selectDistinct({ value: s.scholarships.category })
        .from(s.scholarships)
        .where(isNotNull(s.scholarships.category));
      break;
    case "exams":
      rows = await db.selectDistinct({ value: s.exams.categoryName }).from(s.exams).where(isNotNull(s.exams.categoryName));
      break;
    default:
      rows = await db
        .selectDistinct({ value: s.videos.categoryName })
        .from(s.videos)
        .where(isNotNull(s.videos.categoryName));
  }
  return rows
    .map((r) => r.value)
    .filter((v): v is string => !!v)
    .sort()
    .map((v) => ({ value: v, label: v }));
}

/* ------------------------------------------------------------------ */
/* Colleges & schools                                                   */
/* ------------------------------------------------------------------ */
export type InstitutionFilters = {
  q?: string;
  page?: number;
  type?: string;
  district?: string;
  degree?: number;
  university?: number;
  sort?: string;
};

export async function listInstitutions(level: "College" | "School", f: InstitutionFilters = {}) {
  const T = s.institutions;
  const { page, offset } = window(f.page);
  const orderBy =
    f.sort === "name"
      ? [asc(T.name)]
      : f.sort === "district"
        ? [asc(T.district), asc(T.name)]
        : f.sort === "newest"
          ? [desc(T.createdAt), asc(T.name)]
          : [asc(T.orderNo), asc(T.name)];
  const where = and(
    sql`${T.levels} @> ${JSON.stringify([level])}::jsonb`,
    textMatch(f.q, [T.name, T.city, T.district]),
    f.type ? eq(T.instituteType, f.type) : undefined,
    f.district ? eq(T.district, f.district) : undefined,
    f.degree
      ? sql`exists (select 1 from ${s.institutionDegrees} idg where idg.institution_id = ${T.id} and idg.degree_id = ${f.degree})`
      : undefined,
    f.university
      ? sql`exists (select 1 from ${s.institutionUniversities} iu where iu.institution_id = ${T.id} and iu.university_id = ${f.university})`
      : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(...orderBy).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

/** Every institution name in the directory, split into marquee rows. */
export async function institutionNames(level: "College" | "School" = "College", limit = 140): Promise<string[]> {
  const T = s.institutions;
  const rows = await db
    .select({ name: T.name })
    .from(T)
    .where(sql`${T.levels} @> ${JSON.stringify([level])}::jsonb`)
    .orderBy(asc(T.orderNo), asc(T.name))
    .limit(limit);
  return rows.map((r) => r.name);
}

/** Fetches the 7-criterion objective SARAS score record for an institution or university, if present. */
export async function getInstitutionScore(entityId: number, entityType: "institution" | "university" = "institution") {
  const [row] = await db
    .select()
    .from(s.institutionScores)
    .where(and(eq(s.institutionScores.entityType, entityType), eq(s.institutionScores.entityId, entityId)))
    .limit(1);
  return row ?? null;
}

export async function getInstitution(slug: string) {
  const T = s.institutions;
  const [inst] = await db.select().from(T).where(eq(T.slug, slug)).limit(1);
  if (!inst) return null;

  const [degrees, universities, related] = await Promise.all([
    db
      .select({
        id: s.degrees.id,
        title: s.degrees.title,
        slug: s.degrees.slug,
        shortName: s.degrees.shortName,
      })
      .from(s.institutionDegrees)
      .innerJoin(s.degrees, eq(s.degrees.id, s.institutionDegrees.degreeId))
      .where(eq(s.institutionDegrees.institutionId, inst.id))
      .orderBy(asc(s.degrees.title)),
    db
      .select({
        id: s.universities.id,
        fullname: s.universities.fullname,
        slug: s.universities.slug,
        logo: s.universities.logo,
      })
      .from(s.institutionUniversities)
      .innerJoin(s.universities, eq(s.universities.id, s.institutionUniversities.universityId))
      .where(eq(s.institutionUniversities.institutionId, inst.id)),
    db
      .select()
      .from(T)
      .where(
        and(
          sql`${T.levels} @> ${JSON.stringify(inst.levels)}::jsonb`,
          sql`${T.id} <> ${inst.id}`,
          inst.district ? eq(T.district, inst.district) : undefined,
        ),
      )
      .orderBy(asc(T.orderNo))
      .limit(6),
  ]);
  return { ...inst, degrees, universities, related };
}

/* ------------------------------------------------------------------ */
/* Universities                                                         */
/* ------------------------------------------------------------------ */
export async function listUniversities(f: { q?: string; page?: number; type?: string; sort?: string } = {}) {
  const T = s.universities;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.fullname, T.city, T.country]),
    f.type ? eq(T.typeOfInstitute, f.type) : undefined,
  );
  const orderBy =
    f.sort === "name"
      ? [asc(T.fullname)]
      : f.sort === "country"
        ? [asc(T.country), asc(T.fullname)]
        : [asc(T.orderNo), asc(T.fullname)];
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(...orderBy).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getUniversity(slug: string) {
  const T = s.universities;
  const [uni] = await db.select().from(T).where(eq(T.slug, slug)).limit(1);
  if (!uni) return null;
  const colleges = await db
    .select({
      id: s.institutions.id,
      name: s.institutions.name,
      slug: s.institutions.slug,
      levels: s.institutions.levels,
      district: s.institutions.district,
      featuredImg: s.institutions.featuredImg,
      logo: s.institutions.logo,
      isVerified: s.institutions.isVerified,
    })
    .from(s.institutionUniversities)
    .innerJoin(s.institutions, eq(s.institutions.id, s.institutionUniversities.institutionId))
    .where(eq(s.institutionUniversities.universityId, uni.id))
    .orderBy(asc(s.institutions.name));
  return { ...uni, colleges };
}

/* ------------------------------------------------------------------ */
/* Degrees & disciplines                                                 */
/* ------------------------------------------------------------------ */
export async function listDegrees(f: { q?: string; page?: number; discipline?: number; sort?: string } = {}) {
  const T = s.degrees;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.shortName]),
    f.discipline
      ? inArray(
          T.id,
          db
            .select({ id: s.degreeDisciplines.degreeId })
            .from(s.degreeDisciplines)
            .where(eq(s.degreeDisciplines.disciplineId, f.discipline)),
        )
      : undefined,
  );
  const orderBy = f.sort === "name" ? [asc(T.title)] : [asc(T.orderNo), asc(T.title)];
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(...orderBy).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

/** Number of colleges offering each degree — used for directory copy. */
export async function degreeCollegeCounts(): Promise<Record<number, number>> {
  const rows = await db
    .select({ degreeId: s.institutionDegrees.degreeId, total: count() })
    .from(s.institutionDegrees)
    .groupBy(s.institutionDegrees.degreeId);
  const map: Record<number, number> = {};
  for (const r of rows) map[r.degreeId] = Number(r.total);
  return map;
}

export async function getDegree(slug: string) {
  const [degree] = await db.select().from(s.degrees).where(eq(s.degrees.slug, slug)).limit(1);
  if (!degree) return null;
  const [colleges, disciplines] = await Promise.all([
    db
      .select({
        id: s.institutions.id,
        name: s.institutions.name,
        slug: s.institutions.slug,
        levels: s.institutions.levels,
        district: s.institutions.district,
        city: s.institutions.city,
        featuredImg: s.institutions.featuredImg,
        logo: s.institutions.logo,
        instituteType: s.institutions.instituteType,
        isVerified: s.institutions.isVerified,
      })
      .from(s.institutionDegrees)
      .innerJoin(s.institutions, eq(s.institutions.id, s.institutionDegrees.institutionId))
      .where(eq(s.institutionDegrees.degreeId, degree.id))
      .orderBy(asc(s.institutions.orderNo), asc(s.institutions.name)),
    db
      .select({
        id: s.disciplines.id,
        title: s.disciplines.title,
        slug: s.disciplines.slug,
        featuredImage: s.disciplines.featuredImage,
      })
      .from(s.degreeDisciplines)
      .innerJoin(s.disciplines, eq(s.disciplines.id, s.degreeDisciplines.disciplineId))
      .where(eq(s.degreeDisciplines.degreeId, degree.id)),
  ]);
  const discIds = disciplines.map((d) => d.id);
  const related = discIds.length
    ? await db
        .selectDistinct({
          id: s.degrees.id,
          title: s.degrees.title,
          slug: s.degrees.slug,
          shortName: s.degrees.shortName,
          featuredImage: s.degrees.featuredImage,
        })
        .from(s.degreeDisciplines)
        .innerJoin(s.degrees, eq(s.degrees.id, s.degreeDisciplines.degreeId))
        .where(and(inArray(s.degreeDisciplines.disciplineId, discIds), sql`${s.degrees.id} <> ${degree.id}`))
        .limit(4)
    : [];
  return { ...degree, colleges, disciplines, related };
}

export async function listDisciplines() {
  return db.select().from(s.disciplines).orderBy(asc(s.disciplines.orderNo), asc(s.disciplines.title));
}

export async function getDiscipline(slug: string) {
  const [disc] = await db.select().from(s.disciplines).where(eq(s.disciplines.slug, slug)).limit(1);
  if (!disc) return null;
  const degrees = await db
    .select({
      id: s.degrees.id,
      title: s.degrees.title,
      slug: s.degrees.slug,
      shortName: s.degrees.shortName,
      featuredImage: s.degrees.featuredImage,
      description: s.degrees.description,
    })
    .from(s.degreeDisciplines)
    .innerJoin(s.degrees, eq(s.degrees.id, s.degreeDisciplines.degreeId))
    .where(eq(s.degreeDisciplines.disciplineId, disc.id))
    .orderBy(asc(s.degrees.orderNo), asc(s.degrees.title));
  return { ...disc, degrees };
}

/* ------------------------------------------------------------------ */
/* Programs                                                             */
/* ------------------------------------------------------------------ */
export async function listPrograms(f: { q?: string; page?: number } = {}) {
  const T = s.programs;
  const { page, offset } = window(f.page);
  const where = textMatch(f.q, [T.title, T.code, T.levelName]);
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(asc(T.title)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getProgram(slug: string) {
  const [row] = await db.select().from(s.programs).where(eq(s.programs.slug, slug)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Editorial: blogs, news, events                                       */
/* ------------------------------------------------------------------ */
export async function listBlogs(f: { q?: string; page?: number; category?: string; sort?: string } = {}) {
  const T = s.blogs;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.description]),
    f.category ? eq(T.category, f.category) : undefined,
  );
  const orderBy = f.sort === "title" ? [asc(T.title)] : [desc(T.createdAt)];
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(...orderBy).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getBlog(slug: string) {
  const [blog] = await db.select().from(s.blogs).where(eq(s.blogs.slug, slug)).limit(1);
  if (!blog) return null;
  const related = await db
    .select()
    .from(s.blogs)
    .where(and(sql`${s.blogs.id} <> ${blog.id}`, blog.category ? eq(s.blogs.category, blog.category) : undefined))
    .orderBy(desc(s.blogs.createdAt))
    .limit(3);
  return { ...blog, related };
}

export async function listNews(f: { q?: string; page?: number; category?: string } = {}) {
  const T = s.news;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.description]),
    f.category ? eq(T.category, f.category) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(desc(T.createdAt)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getNews(slug: string) {
  const [item] = await db.select().from(s.news).where(eq(s.news.slug, slug)).limit(1);
  if (!item) return null;
  const similar = await db
    .select()
    .from(s.news)
    .where(and(sql`${s.news.id} <> ${item.id}`, item.category ? eq(s.news.category, item.category) : undefined))
    .orderBy(desc(s.news.createdAt))
    .limit(3);
  return { ...item, similar };
}

export async function listEvents(f: { q?: string; page?: number; category?: string } = {}) {
  const T = s.events;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.description, T.eventHost]),
    f.category ? eq(T.category, f.category) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(asc(T.orderNo), desc(T.createdAt)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getEvent(slug: string) {
  const [row] = await db.select().from(s.events).where(eq(s.events.slug, slug)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Scholarships, consultancies, short courses                           */
/* ------------------------------------------------------------------ */
export async function listScholarships(f: { q?: string; page?: number; category?: string; sort?: string } = {}) {
  const T = s.scholarships;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.name, T.description]),
    f.category ? eq(T.category, f.category) : undefined,
  );
  const orderBy = f.sort === "name" ? [asc(T.name)] : [asc(T.orderNo), desc(T.createdAt)];
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(...orderBy).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getScholarship(slug: string) {
  const [row] = await db.select().from(s.scholarships).where(eq(s.scholarships.slug, slug)).limit(1);
  return row ?? null;
}

export async function listConsultancies(f: { q?: string; page?: number; district?: string } = {}) {
  const T = s.consultancies;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.destination, T.city]),
    f.district ? eq(T.district, f.district) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db
      .select()
      .from(T)
      .where(where)
      .orderBy(desc(T.pinned), asc(T.orderNo), asc(T.title))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getConsultancy(slug: string) {
  const [row] = await db.select().from(s.consultancies).where(eq(s.consultancies.slug, slug)).limit(1);
  return row ?? null;
}

export async function listShortCourses(f: { q?: string; page?: number } = {}) {
  const T = s.shortCourses;
  const { page, offset } = window(f.page);
  const where = textMatch(f.q, [T.title, T.institutionName, T.courseType]);
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(desc(T.isFeatured), asc(T.title)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getShortCourse(slug: string) {
  const [row] = await db.select().from(s.shortCourses).where(eq(s.shortCourses.slug, slug)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Exams, vacancies, videos                                             */
/* ------------------------------------------------------------------ */
export async function listExams(f: { q?: string; page?: number; category?: string } = {}) {
  const T = s.exams;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.conductedBy]),
    f.category ? eq(T.categoryName, f.category) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(asc(T.title)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getExam(slug: string) {
  const [row] = await db.select().from(s.exams).where(eq(s.exams.slug, slug)).limit(1);
  return row ?? null;
}

export async function listVacancies(f: { q?: string; page?: number; jobType?: string; sort?: string } = {}) {
  const T = s.vacancies;
  const { page, offset } = window(f.page);
  const where = and(textMatch(f.q, [T.title, T.organization, T.category, T.location]), f.jobType ? eq(T.jobType, f.jobType) : undefined);
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(desc(T.createdAt)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getVacancy(slug: string) {
  const [row] = await db.select().from(s.vacancies).where(eq(s.vacancies.slug, slug)).limit(1);
  return row ?? null;
}

export async function listVideos(f: { q?: string; page?: number; category?: string } = {}) {
  const T = s.videos;
  const { page, offset } = window(f.page);
  const where = and(
    textMatch(f.q, [T.title, T.description]),
    f.category ? eq(T.categoryName, f.category) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(desc(T.createdAt)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

/* ------------------------------------------------------------------ */
/* Study materials tree                                                 */
/* ------------------------------------------------------------------ */
export async function getMaterialTree(q?: string): Promise<MaterialNode[]> {
  const [cats, files] = await Promise.all([
    db.select().from(s.materialCategories).orderBy(asc(s.materialCategories.position), asc(s.materialCategories.id)),
    db.select().from(s.materialFiles).orderBy(asc(s.materialFiles.position), asc(s.materialFiles.id)),
  ]);
  const term = q?.trim().toLowerCase();
  const nodes = new Map<number, MaterialNode>();
  for (const c of cats) nodes.set(c.id, { id: c.id, title: c.title, children: [], files: [] });
  for (const f of files) {
    const node = nodes.get(f.categoryId);
    if (!node) continue;
    if (!term || f.title.toLowerCase().includes(term) || node.title.toLowerCase().includes(term)) node.files.push(f);
  }
  const roots: MaterialNode[] = [];
  for (const c of cats) {
    const node = nodes.get(c.id);
    if (!node) continue;
    if (c.parentId && nodes.has(c.parentId)) nodes.get(c.parentId)?.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/* ------------------------------------------------------------------ */
/* Home page & global search                                            */
/* ------------------------------------------------------------------ */
export async function getHomeData() {
  const [topPicks, degrees, disciplines, blogs, events, scholarships, news] = await Promise.all([
    db
      .select()
      .from(s.institutions)
      .where(sql`${s.institutions.levels} @> '["College"]'::jsonb`)
      .orderBy(asc(s.institutions.orderNo), asc(s.institutions.name))
      .limit(6),
    db.select().from(s.degrees).orderBy(asc(s.degrees.orderNo), asc(s.degrees.title)).limit(8),
    listDisciplines(),
    db.select().from(s.blogs).orderBy(desc(s.blogs.createdAt)).limit(4),
    db.select().from(s.events).orderBy(asc(s.events.orderNo), desc(s.events.createdAt)).limit(3),
    db.select().from(s.scholarships).orderBy(asc(s.scholarships.orderNo), desc(s.scholarships.createdAt)).limit(3),
    db.select().from(s.news).orderBy(desc(s.news.createdAt)).limit(3),
  ]);
  return { topPicks, degrees, disciplines, blogs, events, scholarships, news };
}

export async function searchAll(raw: string) {
  const term = raw.trim();
  if (!term) {
    return {
      colleges: [],
      schools: [],
      degrees: [],
      universities: [],
      disciplines: [],
      blogs: [],
      news: [],
      events: [],
      scholarships: [],
      consultancies: [],
      exams: [],
      programs: [],
      videos: [],
      jobs: [],
    };
  }
  const L = 6;
  const [colleges, degrees, universities, disciplines, blogs, news, events, scholarships, consultancies, exams, programs, videos, jobs] =
    await Promise.all([
      db
        .select({
          id: s.institutions.id,
          name: s.institutions.name,
          slug: s.institutions.slug,
          levels: s.institutions.levels,
          city: s.institutions.city,
          district: s.institutions.district,
          featuredImg: s.institutions.featuredImg,
        })
        .from(s.institutions)
        .where(textMatch(term, [s.institutions.name, s.institutions.city, s.institutions.district]))
        .orderBy(asc(s.institutions.name))
        .limit(L),
      db
        .select({ id: s.degrees.id, title: s.degrees.title, slug: s.degrees.slug, shortName: s.degrees.shortName })
        .from(s.degrees)
        .where(textMatch(term, [s.degrees.title, s.degrees.shortName]))
        .limit(L),
      db
        .select({ id: s.universities.id, fullname: s.universities.fullname, slug: s.universities.slug })
        .from(s.universities)
        .where(textMatch(term, [s.universities.fullname]))
        .limit(L),
      db
        .select({ id: s.disciplines.id, title: s.disciplines.title, slug: s.disciplines.slug })
        .from(s.disciplines)
        .where(textMatch(term, [s.disciplines.title]))
        .limit(L),
      Promise.resolve([] as { id: number; title: string; slug: string }[]),
      Promise.resolve([] as { id: number; title: string; slug: string }[]),
      Promise.resolve([] as { id: number; title: string; slug: string }[]),
      db
        .select({ id: s.scholarships.id, name: s.scholarships.name, slug: s.scholarships.slug })
        .from(s.scholarships)
        .where(textMatch(term, [s.scholarships.name]))
        .limit(L),
      db
        .select({ id: s.consultancies.id, title: s.consultancies.title, slug: s.consultancies.slug })
        .from(s.consultancies)
        .where(textMatch(term, [s.consultancies.title]))
        .limit(L),
      db
        .select({ id: s.exams.id, title: s.exams.title, slug: s.exams.slug })
        .from(s.exams)
        .where(textMatch(term, [s.exams.title]))
        .limit(L),
      db
        .select({ id: s.programs.id, title: s.programs.title, slug: s.programs.slug })
        .from(s.programs)
        .where(textMatch(term, [s.programs.title]))
        .limit(L),
      Promise.resolve([] as { id: number; title: string; slug: string }[]),
      db
        .select({
          id: s.vacancies.id,
          title: s.vacancies.title,
          slug: s.vacancies.slug,
          organization: s.vacancies.organization,
          jobType: s.vacancies.jobType,
        })
        .from(s.vacancies)
        .where(textMatch(term, [s.vacancies.title, s.vacancies.organization, s.vacancies.category, s.vacancies.location]))
        .limit(L),
    ]);

  return {
    colleges: colleges.filter((c) => c.levels.includes("College")),
    schools: colleges.filter((c) => c.levels.includes("School")),
    degrees,
    universities,
    disciplines,
    blogs,
    news,
    events,
    scholarships,
    consultancies,
    exams,
    programs,
    videos,
    jobs,
  };
}

export type SearchResults = Awaited<ReturnType<typeof searchAll>>;


/* ------------------------------------------------------------------ */
/* Top colleges by course (SARAS profile score)                          */
/* ------------------------------------------------------------------ */
export const DEFAULT_FEATURED_COURSES = [
  "Bachelor of Information Technology",
  "Bachelor of Science in Computer Science and Information Technology",
  "Bachelor of Business Administration",
  "Bachelor of Computer Applications",
  "Bachelors of Hotel Management",
  "Master of Business Administration",
];

const COURSE_TARGETS = DEFAULT_FEATURED_COURSES;

/** Number of programmes with a published fee figure (facts only, never fee prose). */
function feeFacts(programs: unknown): number {
  if (!Array.isArray(programs)) return 0;
  return programs.filter((p) => typeof (p as { fee?: unknown })?.fee === "string" && /\d/.test((p as { fee: string }).fee)).length;
}

/** 2 when both city and district are known, 1 when one is, 0 when neither. */
function locationParts(inst: { city: string | null; district: string | null }): number {
  return (inst.city?.trim() ? 1 : 0) + (inst.district?.trim() ? 1 : 0);
}

/**
 * For up to `limit` degree courses, returns the college with the highest SARAS profile
 * score that offers that course. Scores are computed from facts on each profile only.
 */
export async function topCoursesByScore(limit = 4) {
  const found = await db
    .select({ id: s.degrees.id, title: s.degrees.title, shortName: s.degrees.shortName })
    .from(s.degrees)
    .where(inArray(s.degrees.title, COURSE_TARGETS));
  const byTitle = new Map(found.map((d) => [d.title, d]));
  const ordered = COURSE_TARGETS.map((t) => byTitle.get(t)).filter((d): d is (typeof found)[number] => Boolean(d));

  const rows: {
    course: string;
    name: string;
    href: string;
    city: string | null;
    district: string | null;
    score: number;
    logo: string | null;
    degreesOffered: number;
  }[] = [];

  const featured = new Set<number>();
  for (const deg of ordered) {
    if (rows.length >= limit) break;
    const links = await db
      .select({ inst: s.institutions })
      .from(s.institutionDegrees)
      .innerJoin(s.institutions, eq(s.institutions.id, s.institutionDegrees.institutionId))
      .where(eq(s.institutionDegrees.degreeId, deg.id));
    if (links.length === 0) continue;

    const ids = links.map((l) => l.inst.id);
    const degreeRows = await db
      .select({ institutionId: s.institutionDegrees.institutionId, total: count() })
      .from(s.institutionDegrees)
      .where(inArray(s.institutionDegrees.institutionId, ids))
      .groupBy(s.institutionDegrees.institutionId);
    const uniRows = await db
      .select({ institutionId: s.institutionUniversities.institutionId, total: count() })
      .from(s.institutionUniversities)
      .where(inArray(s.institutionUniversities.institutionId, ids))
      .groupBy(s.institutionUniversities.institutionId);
    const degreeCount = new Map(degreeRows.map((r) => [r.institutionId, Number(r.total)]));
    const uniCount = new Map(uniRows.map((r) => [r.institutionId, Number(r.total)]));

    const scored = links.map(({ inst }) => {
      const facilities = Array.isArray(inst.facilities) ? inst.facilities.length : 0;
      const contacts = Array.isArray(inst.contacts) ? inst.contacts.length : 0;
      const score = saraScore({
        degreeCount: degreeCount.get(inst.id) ?? 0,
        universityCount: uniCount.get(inst.id) ?? 0,
        feeCount: feeFacts(inst.programs),
        facilityCount: facilities,
        hasContact: Boolean(inst.websiteUrl) || contacts > 0,
        locationParts: locationParts(inst),
      });
      return { inst, score };
    });
    scored.sort((a, b) => b.score - a.score || a.inst.name.localeCompare(b.inst.name));
    // Prefer a college that is not already featured for another course, when one exists.
    const top = scored.find((x) => !featured.has(x.inst.id)) ?? scored[0];
    featured.add(top.inst.id);
    rows.push({
      course: deg.shortName ? `${deg.title} (${deg.shortName})` : deg.title,
      name: top.inst.name,
      href: `${top.inst.levels.includes("School") && !top.inst.levels.includes("College") ? "/schools" : "/colleges"}/${top.inst.slug}`,
      city: top.inst.city,
      district: top.inst.district,
      score: top.score,
      logo: top.inst.logo,
      degreesOffered: degreeCount.get(top.inst.id) ?? 0,
    });
  }
  return rows;
}

export type CourseCollegeEntry = {
  id: number;
  name: string;
  slug: string;
  href: string;
  city: string | null;
  district: string | null;
  instituteType: string | null;
  logo: string | null;
  score: number;
  isScoreVerified: boolean;
  degreesOffered: number;
  affiliation: string | null;
};

export type CourseGroup = {
  id: number;
  title: string;
  shortName: string | null;
  slug: string;
  totalColleges: number;
  colleges: CourseCollegeEntry[];
};

/**
 * Returns up to `maxCourses` degree categories, each with its top `collegesPerCourse`
 * colleges. Prefers verified 7-criterion institutional scores when present; otherwise
 * ranks by the transparent SARAS profile completeness score (never fabricated).
 */
export async function topCollegesByCourse(options?: {
  courses?: string[];
  maxCourses?: number;
  collegesPerCourse?: number;
}): Promise<CourseGroup[]> {
  const targets =
    options?.courses && options.courses.length > 0 ? options.courses : DEFAULT_FEATURED_COURSES;
  const maxCourses = Math.max(1, Math.min(12, options?.maxCourses ?? 6));
  const perCourse = Math.max(1, Math.min(6, options?.collegesPerCourse ?? 3));

  const found = await db
    .select({ id: s.degrees.id, title: s.degrees.title, shortName: s.degrees.shortName, slug: s.degrees.slug })
    .from(s.degrees)
    .where(inArray(s.degrees.title, targets));

  const byTitle = new Map(found.map((d) => [d.title, d]));
  const ordered = targets.map((t) => byTitle.get(t)).filter((d): d is (typeof found)[number] => Boolean(d));

  const groups: CourseGroup[] = [];

  for (const deg of ordered) {
    if (groups.length >= maxCourses) break;
    const links = await db
      .select({ inst: s.institutions })
      .from(s.institutionDegrees)
      .innerJoin(s.institutions, eq(s.institutions.id, s.institutionDegrees.institutionId))
      .where(eq(s.institutionDegrees.degreeId, deg.id));
    if (links.length === 0) continue;

    const ids = links.map((l) => l.inst.id);
    const [degreeRows, uniRows, verifiedScores] = await Promise.all([
      db
        .select({ institutionId: s.institutionDegrees.institutionId, total: count() })
        .from(s.institutionDegrees)
        .where(inArray(s.institutionDegrees.institutionId, ids))
        .groupBy(s.institutionDegrees.institutionId),
      db
        .select({
          institutionId: s.institutionUniversities.institutionId,
          fullname: s.universities.fullname,
        })
        .from(s.institutionUniversities)
        .innerJoin(s.universities, eq(s.universities.id, s.institutionUniversities.universityId))
        .where(inArray(s.institutionUniversities.institutionId, ids)),
      db
        .select({
          entityId: s.institutionScores.entityId,
          overallScore: s.institutionScores.overallScore,
          verifiedCriteriaCount: s.institutionScores.verifiedCriteriaCount,
        })
        .from(s.institutionScores)
        .where(and(eq(s.institutionScores.entityType, "institution"), inArray(s.institutionScores.entityId, ids))),
    ]);

    const degreeCount = new Map(degreeRows.map((r) => [r.institutionId, Number(r.total)]));
    const uniMap = new Map<number, string[]>();
    for (const u of uniRows) {
      const list = uniMap.get(u.institutionId) ?? [];
      list.push(u.fullname);
      uniMap.set(u.institutionId, list);
    }
    const verifiedMap = new Map(verifiedScores.map((r) => [r.entityId, r]));

    const scored = links.map(({ inst }) => {
      const facilities = Array.isArray(inst.facilities) ? inst.facilities.length : 0;
      const contacts = Array.isArray(inst.contacts) ? inst.contacts.length : 0;
      const unis = uniMap.get(inst.id) ?? [];
      const profileScore = saraScore({
        degreeCount: degreeCount.get(inst.id) ?? 0,
        universityCount: unis.length,
        feeCount: feeFacts(inst.programs),
        facilityCount: facilities,
        hasContact: Boolean(inst.websiteUrl) || contacts > 0,
        locationParts: locationParts(inst),
      });
      const v = verifiedMap.get(inst.id);
      const hasVerified = v && v.overallScore !== null && v.verifiedCriteriaCount > 0;
      const firstUni = unis[0] ?? null;
      const uniShort = firstUni?.match(/\(([^)]+)\)/)?.[1] ?? firstUni;
      return {
        inst,
        score: hasVerified ? (v.overallScore as number) : profileScore,
        isScoreVerified: Boolean(hasVerified),
        degreesOffered: degreeCount.get(inst.id) ?? 0,
        affiliation: uniShort ?? null,
      };
    });

    scored.sort(
      (a, b) =>
        Number(b.isScoreVerified) - Number(a.isScoreVerified) ||
        b.score - a.score ||
        a.inst.name.localeCompare(b.inst.name),
    );

    groups.push({
      id: deg.id,
      title: deg.title,
      shortName: deg.shortName,
      slug: deg.slug,
      totalColleges: links.length,
      colleges: scored.slice(0, perCourse).map((x) => ({
        id: x.inst.id,
        name: x.inst.name,
        slug: x.inst.slug,
        href: `${x.inst.levels.includes("School") && !x.inst.levels.includes("College") ? "/schools" : "/colleges"}/${x.inst.slug}`,
        city: x.inst.city,
        district: x.inst.district,
        instituteType: x.inst.instituteType,
        logo: resolveInstitutionLogo(x.inst.slug, x.inst.logo),
        score: x.score,
        isScoreVerified: x.isScoreVerified,
        degreesOffered: x.degreesOffered,
        affiliation: x.affiliation,
      })),
    });
  }

  return groups;
}

/** Name, resolved local logo and link for the college slideshow. */
export async function collegeMarks(limit = 200) {
  const rows = await db
    .select({ name: s.institutions.name, slug: s.institutions.slug, levels: s.institutions.levels, logo: s.institutions.logo })
    .from(s.institutions)
    .where(sql`${s.institutions.levels} @> '["College"]'::jsonb`)
    .orderBy(asc(s.institutions.name))
    .limit(limit);
  return rows.map((r) => ({
    name: r.name,
    href: `/colleges/${r.slug}`,
    logo: resolveInstitutionLogo(r.slug, r.logo),
  }));
}


/** Every college ranked by the SARAS profile score (for /top-colleges). */
export async function collegesByScore(limit = 48) {
  const T = s.institutions;
  const rows = await db
    .select()
    .from(T)
    .where(sql`${T.levels} @> '["College"]'::jsonb`);
  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return { items: [], total: 0, page: 1, pages: 1 };
  const degreeRows = await db
    .select({ institutionId: s.institutionDegrees.institutionId, total: count() })
    .from(s.institutionDegrees)
    .where(inArray(s.institutionDegrees.institutionId, ids))
    .groupBy(s.institutionDegrees.institutionId);
  const uniRows = await db
    .select({ institutionId: s.institutionUniversities.institutionId, total: count() })
    .from(s.institutionUniversities)
    .where(inArray(s.institutionUniversities.institutionId, ids))
    .groupBy(s.institutionUniversities.institutionId);
  const degreeCount = new Map(degreeRows.map((r) => [r.institutionId, Number(r.total)]));
  const uniCount = new Map(uniRows.map((r) => [r.institutionId, Number(r.total)]));

  const items = rows
    .map((inst) => {
      const score = saraScore({
        degreeCount: degreeCount.get(inst.id) ?? 0,
        universityCount: uniCount.get(inst.id) ?? 0,
        feeCount: feeFacts(inst.programs),
        facilityCount: Array.isArray(inst.facilities) ? inst.facilities.length : 0,
        hasContact: Boolean(inst.websiteUrl) || (Array.isArray(inst.contacts) && inst.contacts.length > 0),
        locationParts: locationParts(inst),
      });
      return { ...inst, score };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit);
  return { items, total: rows.length, page: 1, pages: 1 };
}

/* ------------------------------------------------------------------ */
/* Phase 4 — 7-criterion objective institutional scores                 */
/* ------------------------------------------------------------------ */
export async function getScoreRow(entityId: number, entityType: "institution" | "university" = "institution") {
  const [row] = await db
    .select()
    .from(s.institutionScores)
    .where(and(eq(s.institutionScores.entityType, entityType), eq(s.institutionScores.entityId, entityId)))
    .limit(1);
  return row ?? null;
}

export async function getScoreMap(
  entityIds: number[],
  entityType: "institution" | "university" = "institution",
): Promise<Map<number, { overall: number | null; verifiedCount: number }>> {
  if (entityIds.length === 0) return new Map();
  const rows = await db
    .select({
      entityId: s.institutionScores.entityId,
      overallScore: s.institutionScores.overallScore,
      verifiedCriteriaCount: s.institutionScores.verifiedCriteriaCount,
    })
    .from(s.institutionScores)
    .where(and(eq(s.institutionScores.entityType, entityType), inArray(s.institutionScores.entityId, entityIds)));
  return new Map(rows.map((r) => [r.entityId, { overall: r.overallScore, verifiedCount: r.verifiedCriteriaCount }]));
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Study notes                                                */
/* ------------------------------------------------------------------ */
export const NOTE_TYPES: Record<string, string> = {
  subject_note: "Subject note",
  chapter_note: "Chapter note",
  topic_guide: "Topic explanation",
  qa_short: "Short questions & answers",
  qa_long: "Long questions & answers",
  definitions: "Definitions & key concepts",
  numericals: "Numerical problems & solutions",
  practical_lab: "Practical / laboratory",
  exam_guide: "Exam preparation guide",
  revision: "Revision notes",
  formulas: "Formulas & summaries",
  model_questions: "Model questions",
};

export const NOTE_LEVELS = [
  "Early Childhood",
  "Primary",
  "Secondary",
  "Higher Secondary (+2)",
  "Diploma",
  "Bachelor's",
  "Master's",
  "Entrance Preparation",
] as const;

export type NoteFilters = {
  q?: string;
  level?: string;
  subject?: string;
  degreeId?: number;
  universityId?: number;
  institutionId?: number;
  academicYear?: string;
  chapter?: number;
  noteType?: string;
  page?: number;
};

export async function listStudyNotes(f: NoteFilters = {}) {
  const T = s.studyNotes;
  const { page, offset } = window(f.page);
  const where = and(
    eq(T.status, "published"),
    textMatch(f.q, [T.title, T.subject, T.chapterTitle, T.topic, T.summary]),
    f.level ? eq(T.educationLevel, f.level) : undefined,
    f.subject ? eq(T.subject, f.subject) : undefined,
    f.noteType ? eq(T.noteType, f.noteType) : undefined,
    f.academicYear ? eq(T.academicYear, f.academicYear) : undefined,
    f.chapter ? eq(T.chapterNumber, f.chapter) : undefined,
    f.degreeId ? eq(T.degreeId, f.degreeId) : undefined,
    f.universityId ? eq(T.universityId, f.universityId) : undefined,
    f.institutionId ? eq(T.institutionId, f.institutionId) : undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(asc(T.educationLevel), asc(T.subject), asc(T.chapterNumber), asc(T.title)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getStudyNote(slug: string) {
  const [row] = await db.select().from(s.studyNotes).where(eq(s.studyNotes.slug, slug)).limit(1);
  if (!row) return null;
  const related = await db
    .select({ id: s.studyNotes.id, title: s.studyNotes.title, slug: s.studyNotes.slug, subject: s.studyNotes.subject, chapterNumber: s.studyNotes.chapterNumber })
    .from(s.studyNotes)
    .where(and(eq(s.studyNotes.subject, row.subject), eq(s.studyNotes.status, "published"), sql`${s.studyNotes.id} <> ${row.id}`))
    .orderBy(asc(s.studyNotes.chapterNumber))
    .limit(4);
  return { ...row, related };
}

export async function noteFacets() {
  const rows = await db
    .select({ level: s.studyNotes.educationLevel, subject: s.studyNotes.subject, noteType: s.studyNotes.noteType, academicYear: s.studyNotes.academicYear })
    .from(s.studyNotes)
    .where(eq(s.studyNotes.status, "published"));
  const uniq = (arr: (string | null)[]) => [...new Set(arr.filter((x): x is string => Boolean(x)))].sort();
  return {
    levels: uniq(rows.map((r) => r.level)),
    subjects: uniq(rows.map((r) => r.subject)),
    noteTypes: uniq(rows.map((r) => r.noteType)),
    academicYears: uniq(rows.map((r) => r.academicYear)),
    total: rows.length,
  };
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Past & model exam papers                                   */
/* ------------------------------------------------------------------ */
export const PAPER_KINDS: Record<string, string> = {
  past_paper: "Past examination paper",
  model_paper: "Model paper",
  sample_set: "Sample question set",
};

export type PaperFilters = {
  q?: string;
  paperKind?: string;
  level?: string;
  subject?: string;
  year?: number;
  board?: string;
  universityId?: number;
  degreeId?: number;
  page?: number;
};

export async function listExamPapers(f: PaperFilters = {}) {
  const T = s.examPapers;
  const { page, offset } = window(f.page);
  const where = and(
    eq(T.status, "published"),
    textMatch(f.q, [T.title, T.subject, T.boardOrBody, T.programName]),
    f.paperKind ? eq(T.paperKind, f.paperKind) : undefined,
    f.level ? eq(T.educationLevel, f.level) : undefined,
    f.subject ? eq(T.subject, f.subject) : undefined,
    f.year ? eq(T.examYear, f.year) : undefined,
    f.board ? eq(T.boardOrBody, f.board) : undefined,
    f.universityId ? eq(T.universityId, f.universityId) : undefined,
    f.degreeId ? eq(T.degreeId, f.degreeId) : undefined,
    // Only genuinely verified past papers are ever listed as past papers.
    undefined,
  );
  const [items, [c]] = await Promise.all([
    db.select().from(T).where(where).orderBy(desc(T.examYear), asc(T.subject)).limit(PAGE_SIZE).offset(offset),
    db.select({ value: count() }).from(T).where(where),
  ]);
  return result(items, Number(c?.value ?? 0), page);
}

export async function getExamPaper(slug: string) {
  const [row] = await db.select().from(s.examPapers).where(eq(s.examPapers.slug, slug)).limit(1);
  if (!row) return null;
  const related = await db
    .select()
    .from(s.examPapers)
    .where(and(eq(s.examPapers.subject, row.subject), eq(s.examPapers.status, "published"), sql`${s.examPapers.id} <> ${row.id}`))
    .orderBy(desc(s.examPapers.examYear))
    .limit(4);
  return { ...row, related };
}

export async function paperFacets() {
  const rows = await db
    .select({ level: s.examPapers.educationLevel, subject: s.examPapers.subject, year: s.examPapers.examYear, board: s.examPapers.boardOrBody, kind: s.examPapers.paperKind })
    .from(s.examPapers)
    .where(eq(s.examPapers.status, "published"));
  const uniq = (arr: (string | null)[]) => [...new Set(arr.filter((x): x is string => Boolean(x)))].sort();
  return {
    levels: uniq(rows.map((r) => r.level)),
    subjects: uniq(rows.map((r) => r.subject)),
    years: [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a),
    boards: uniq(rows.map((r) => r.board)),
    kinds: uniq(rows.map((r) => r.kind)),
    total: rows.length,
    verified: rows.filter((r) => r.kind === "past_paper").length,
  };
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Early childhood & school categories                        */
/* ------------------------------------------------------------------ */
export const SCHOOL_CATEGORIES = [
  { value: "Playgroup", label: "Playgroup", ages: "1.5–3 years", description: "First structured play, motor skills, routines and gentle socialisation with trained carers." },
  { value: "Nursery", label: "Nursery", ages: "3–4 years", description: "Language, numbers, storytelling and creative play in a small-group setting." },
  { value: "Kindergarten", label: "Kindergarten", ages: "4–5 years", description: "Early literacy and numeracy, phonics, art and structured group routines." },
  { value: "Pre-Primary", label: "Pre-Primary", ages: "5–6 years", description: "School-readiness year bridging early years and Grade 1." },
  { value: "Montessori", label: "Montessori", ages: "1.5–6 years", description: "Child-led Montessori environments with manipulative materials and mixed-age groups." },
  { value: "Primary", label: "Primary", ages: "6–11 years", description: "Grades 1–5 covering foundational literacy, numeracy, science and social studies." },
  { value: "Secondary", label: "Secondary", ages: "11–16 years", description: "Grades 6–10 leading to the national SEE examination." },
  { value: "Higher Secondary", label: "Higher Secondary (+2)", ages: "16–18 years", description: "Grades 11–12 in Science, Management, Humanities, Law or A-Level pathways." },
] as const;

export async function earlyChildhoodFacets() {
  const rows = await db
    .select({ id: s.institutions.id, categories: s.institutions.schoolCategories, levels: s.institutions.levels })
    .from(s.institutions)
    .where(sql`${s.institutions.levels} @> '["School"]'::jsonb`);
  const counts: Record<string, number> = {};
  for (const r of rows) {
    for (const c of r.categories ?? []) counts[c] = (counts[c] ?? 0) + 1;
  }
  return { counts, tagged: rows.filter((r) => (r.categories ?? []).length > 0).length, totalSchools: rows.length };
}

export async function listEarlyChildhoodInstitutions(category?: string) {
  const T = s.institutions;
  const where = category
    ? and(sql`${T.levels} @> '["School"]'::jsonb`, sql`${T.schoolCategories} @> ${JSON.stringify([category])}::jsonb`)
    : sql`${T.levels} @> '["School"]'::jsonb`;
  return db.select().from(T).where(where).orderBy(asc(T.orderNo), asc(T.name)).limit(48);
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Custom CMS pages                                           */
/* ------------------------------------------------------------------ */
export async function getCmsPage(slug: string) {
  const [row] = await db
    .select()
    .from(s.cmsPages)
    .where(and(eq(s.cmsPages.slug, slug), eq(s.cmsPages.status, "published")))
    .limit(1);
  return row ?? null;
}

export async function listCmsPages(limit = 100) {
  return db
    .select()
    .from(s.cmsPages)
    .where(eq(s.cmsPages.status, "published"))
    .orderBy(asc(s.cmsPages.navOrder), asc(s.cmsPages.title))
    .limit(limit);
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Enhanced federated search with facets                      */
/* ------------------------------------------------------------------ */
export type SearchFacets = {
  type?: string;
  level?: string;
  district?: string;
  degree?: string;
  university?: string;
  subject?: string;
  year?: string;
};

export async function searchWithFacets(raw: string, facets: SearchFacets = {}) {
  const term = raw.trim();
  const hasFilters = Object.values(facets).some((v) => Boolean(v));
  if (!term && !hasFilters) {
    return { institutions: [], universities: [], degrees: [], disciplines: [], notes: [], papers: [], scholarships: [], exams: [], jobs: [] };
  }
  const L = 12;
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const instWhere = and(
    term ? or(ilike(s.institutions.name, like), ilike(s.institutions.city, like), ilike(s.institutions.district, like)) : undefined,
    facets.level === "early" ? sql`${s.institutions.levels} @> '["School"]'::jsonb` : undefined,
    facets.level === "school" ? sql`${s.institutions.levels} @> '["School"]'::jsonb` : undefined,
    facets.level === "college" ? sql`${s.institutions.levels} @> '["College"]'::jsonb` : undefined,
    facets.district ? eq(s.institutions.district, facets.district) : undefined,
    facets.type ? eq(s.institutions.instituteType, facets.type) : undefined,
    facets.degree
      ? sql`exists (select 1 from ${s.institutionDegrees} idg where idg.institution_id = ${s.institutions.id} and idg.degree_id = ${Number(facets.degree)})`
      : undefined,
    facets.university
      ? sql`exists (select 1 from ${s.institutionUniversities} iu where iu.institution_id = ${s.institutions.id} and iu.university_id = ${Number(facets.university)})`
      : undefined,
  );

  const [institutions, universities, degrees, disciplines, notes, papers, scholarships, exams, jobs] = await Promise.all([
    db.select({ id: s.institutions.id, name: s.institutions.name, slug: s.institutions.slug, levels: s.institutions.levels, city: s.institutions.city, district: s.institutions.district, instituteType: s.institutions.instituteType, logo: s.institutions.logo }).from(s.institutions).where(instWhere).orderBy(asc(s.institutions.name)).limit(L),
    db.select({ id: s.universities.id, fullname: s.universities.fullname, slug: s.universities.slug, city: s.universities.city, country: s.universities.country }).from(s.universities).where(term ? ilike(s.universities.fullname, like) : undefined).orderBy(asc(s.universities.fullname)).limit(L),
    db.select({ id: s.degrees.id, title: s.degrees.title, slug: s.degrees.slug, shortName: s.degrees.shortName }).from(s.degrees).where(term ? or(ilike(s.degrees.title, like), ilike(s.degrees.shortName, like)) : undefined).orderBy(asc(s.degrees.title)).limit(L),
    db.select({ id: s.disciplines.id, title: s.disciplines.title, slug: s.disciplines.slug }).from(s.disciplines).where(term ? ilike(s.disciplines.title, like) : undefined).limit(L),
    db.select({ id: s.studyNotes.id, title: s.studyNotes.title, slug: s.studyNotes.slug, subject: s.studyNotes.subject, level: s.studyNotes.educationLevel, chapter: s.studyNotes.chapterNumber }).from(s.studyNotes).where(and(eq(s.studyNotes.status, "published"), term ? or(ilike(s.studyNotes.title, like), ilike(s.studyNotes.subject, like), ilike(s.studyNotes.chapterTitle, like)) : undefined, facets.subject ? eq(s.studyNotes.subject, facets.subject) : undefined, facets.level && facets.level !== "early" && facets.level !== "school" && facets.level !== "college" ? eq(s.studyNotes.educationLevel, facets.level) : undefined)).orderBy(asc(s.studyNotes.subject)).limit(L),
    db.select({ id: s.examPapers.id, title: s.examPapers.title, slug: s.examPapers.slug, subject: s.examPapers.subject, year: s.examPapers.examYear, kind: s.examPapers.paperKind }).from(s.examPapers).where(and(eq(s.examPapers.status, "published"), term ? or(ilike(s.examPapers.title, like), ilike(s.examPapers.subject, like)) : undefined, facets.subject ? eq(s.examPapers.subject, facets.subject) : undefined, facets.year ? eq(s.examPapers.examYear, Number(facets.year)) : undefined)).orderBy(desc(s.examPapers.examYear)).limit(L),
    db.select({ id: s.scholarships.id, name: s.scholarships.name, slug: s.scholarships.slug, category: s.scholarships.category }).from(s.scholarships).where(term ? ilike(s.scholarships.name, like) : undefined).limit(L),
    db.select({ id: s.exams.id, title: s.exams.title, slug: s.exams.slug }).from(s.exams).where(term ? ilike(s.exams.title, like) : undefined).limit(L),
    db.select({ id: s.vacancies.id, title: s.vacancies.title, slug: s.vacancies.slug, organization: s.vacancies.organization, jobType: s.vacancies.jobType }).from(s.vacancies).where(term ? or(ilike(s.vacancies.title, like), ilike(s.vacancies.organization, like)) : undefined).limit(L),
  ]);

  return { institutions, universities, degrees, disciplines, notes, papers, scholarships, exams, jobs };
}

export async function searchFilterOptions() {
  const [districts, degrees, universities, subjects] = await Promise.all([
    db.select().from(s.districts).orderBy(asc(s.districts.name)),
    db.select({ id: s.degrees.id, title: s.degrees.title }).from(s.degrees).orderBy(asc(s.degrees.title)),
    db.select({ id: s.universities.id, fullname: s.universities.fullname }).from(s.universities).orderBy(asc(s.universities.fullname)),
    db.selectDistinct({ subject: s.studyNotes.subject }).from(s.studyNotes).where(eq(s.studyNotes.status, "published")),
  ]);
  return {
    districts: districts.map((d) => d.name),
    degrees: degrees.map((d) => ({ value: String(d.id), label: d.title })),
    universities: universities.map((u) => ({ value: String(u.id), label: u.fullname })),
    subjects: subjects.map((x) => x.subject).filter(Boolean).sort(),
  };
}

/* ------------------------------------------------------------------ */
/* Phase 5 — resources linked to an institution profile                 */
/* ------------------------------------------------------------------ */
export async function institutionStudyResources(institutionId: number) {
  const [notes, papers] = await Promise.all([
    db
      .select({ id: s.studyNotes.id, title: s.studyNotes.title, slug: s.studyNotes.slug, subject: s.studyNotes.subject, level: s.studyNotes.educationLevel, chapter: s.studyNotes.chapterNumber })
      .from(s.studyNotes)
      .where(and(eq(s.studyNotes.institutionId, institutionId), eq(s.studyNotes.status, "published")))
      .orderBy(asc(s.studyNotes.subject), asc(s.studyNotes.chapterNumber))
      .limit(8),
    db
      .select({ id: s.examPapers.id, title: s.examPapers.title, slug: s.examPapers.slug, subject: s.examPapers.subject, year: s.examPapers.examYear, kind: s.examPapers.paperKind })
      .from(s.examPapers)
      .where(and(eq(s.examPapers.institutionId, institutionId), eq(s.examPapers.status, "published")))
      .orderBy(desc(s.examPapers.examYear))
      .limit(8),
  ]);
  return { notes, papers };
}
