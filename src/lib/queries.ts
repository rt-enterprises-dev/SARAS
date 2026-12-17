// Synchronous browser-store queries matching the exact interface and contracts
// of the SARAS Next.js + Drizzle query layer (src/lib/queries.ts).
// Reads exclusively from the in-memory `store` populated by `src/db/store.ts`
// and kept in sync by `src/lib/admin-store.ts`. No data is invented here.
import type * as s from "@/db/schema";
import { store } from "@/db/store";
import { saraScore } from "@/lib/copy";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { ALL_DISTRICTS, PROVINCES } from "@/lib/nepal";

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

const SEARCH_STOP_WORDS = new Set([
  "in", "of", "for", "the", "and", "at", "to", "a", "an", "on", "with", "compare", "find", "after", "near", "me",
]);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function singularize(tok: string): string {
  if (tok.endsWith("ies") && tok.length > 4) return `${tok.slice(0, -3)}y`;
  if (tok.endsWith("es") && tok.length > 4 && /(ch|sh|ss|x|z)es$/.test(tok)) return tok.slice(0, -2);
  if (tok.endsWith("s") && !tok.endsWith("ss") && tok.length > 3) return tok.slice(0, -1);
  return tok;
}

function tokenizeQuery(raw: string): string[] {
  const parts = raw
    .trim()
    .toLowerCase()
    .split(/[\s,;/]+/)
    .map((t) => t.replace(/^[^a-z0-9+]+|[^a-z0-9+]+$/g, ""))
    .filter(Boolean);
  const meaningful = parts.filter((t) => !SEARCH_STOP_WORDS.has(t));
  return meaningful.length > 0 ? meaningful : parts;
}

function tokenInHaystack(tok: string, hay: string): boolean {
  if (tok.length <= 3 && !tok.startsWith("+")) {
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(tok)}(?:$|[^a-z0-9])`);
    return re.test(hay);
  }
  if (hay.includes(tok)) return true;
  const sing = singularize(tok);
  if (sing !== tok) {
    if (sing.length <= 3) {
      return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(sing)}(?:$|[^a-z0-9])`).test(hay);
    }
    return hay.includes(sing);
  }
  return false;
}

function matchesText(q: string | undefined, values: (string | null | undefined)[]): boolean {
  const term = q?.trim().toLowerCase();
  if (!term) return true;
  return values.some((v) => (v ?? "").toLowerCase().includes(term));
}

function matchesQuery(q: string | undefined, values: (string | null | undefined)[]): boolean {
  const term = q?.trim().toLowerCase();
  if (!term) return true;
  const hay = values.filter(Boolean).join(" ").toLowerCase();
  if (term.length > 3 && hay.includes(term)) return true;
  const tokens = tokenizeQuery(term);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => tokenInHaystack(tok, hay));
}

function buildInstitutionSearchText(inst: (typeof store.institutions)[number]): string[] {
  const degById = new Map(store.degrees.map((d) => [d.id, d]));
  const uniById = new Map(store.universities.map((u) => [u.id, u]));
  const degTerms = store.institutionDegrees
    .filter((l) => l.institutionId === inst.id)
    .flatMap((l) => {
      const d = degById.get(l.degreeId);
      return d ? [d.title, d.shortName ?? ""] : [];
    });
  const uniTerms = store.institutionUniversities
    .filter((l) => l.institutionId === inst.id)
    .map((l) => uniById.get(l.universityId)?.fullname ?? "");
  const progTerms = Array.isArray(inst.programs)
    ? (inst.programs as { title?: unknown; name?: unknown }[]).map((p) => String(p?.title ?? p?.name ?? ""))
    : [];
  const streamTerms = Array.isArray(inst.streams)
    ? (inst.streams as { title?: unknown }[]).map((st) => String(st?.title ?? ""))
    : [];
  const isCollege = inst.levels.includes("College");
  const isSchool = inst.levels.includes("School");
  const isPlus2 = (inst.schoolCategories ?? []).includes("Higher Secondary");
  return [
    inst.name,
    inst.city ?? "",
    inst.district ?? "",
    inst.street ?? "",
    inst.instituteType ?? "",
    "institution institutions",
    isCollege ? "college colleges campus" : "",
    isSchool ? "school schools" : "",
    isPlus2 ? "+2 plus 2 higher secondary" : "",
    ...(inst.schoolCategories ?? []),
    ...degTerms,
    ...uniTerms,
    ...progTerms,
    ...streamTerms,
  ];
}

function paginate<T>(all: T[], rawPage?: number): PageResult<T> {
  const page = rawPage && rawPage > 0 ? Math.floor(rawPage) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  return {
    items: all.slice(offset, offset + PAGE_SIZE),
    total: all.length,
    page,
    pages: Math.max(1, Math.ceil(all.length / PAGE_SIZE)),
  };
}

const cmpStr = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").localeCompare(b ?? "");

const cmpNum = (a: number | null | undefined, b: number | null | undefined) =>
  (a ?? 0) - (b ?? 0);

const cmpDateDesc = (a: Date | null | undefined, b: Date | null | undefined) =>
  (b?.getTime() ?? 0) - (a?.getTime() ?? 0);

function districtsForProvince(province: string | undefined): Set<string> | null {
  const raw = province?.trim().toLowerCase();
  if (!raw) return null;
  const found = PROVINCES.find(
    (p) => p.slug.toLowerCase() === raw || p.name.toLowerCase() === raw,
  );
  return new Set(found ? found.districts.map((d) => d.toLowerCase()) : []);
}

/* ------------------------------------------------------------------ */
/* Site config                                                          */
/* ------------------------------------------------------------------ */
export function getSiteConfig(): Record<string, string> {
  return { ...store.siteConfig };
}

export function popularSearches(): string[] {
  return [...store.popularSearches]
    .sort((a, b) => a.position - b.position)
    .map((r) => r.term);
}

/* ------------------------------------------------------------------ */
/* Filter option lists                                                  */
/* ------------------------------------------------------------------ */
export function degreeOptions(): Option[] {
  return [...store.degrees]
    .sort((a, b) => cmpStr(a.title, b.title))
    .map((r) => ({ value: String(r.id), label: r.title }));
}

export function universityOptions(): Option[] {
  return [...store.universities]
    .sort((a, b) => cmpStr(a.fullname, b.fullname))
    .map((r) => ({ value: String(r.id), label: r.fullname }));
}

export function districtOptions(): Option[] {
  const names = store.districts.length > 0 ? store.districts.map((d) => d.name) : ALL_DISTRICTS;
  return [...new Set(names)]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ value: name, label: name }));
}

export function categoryOptions(
  kind: "blogs" | "news" | "events" | "scholarships" | "exams" | "videos",
): Option[] {
  let values: (string | null | undefined)[];
  switch (kind) {
    case "blogs":
      values = store.blogs.map((r) => r.category);
      break;
    case "news":
      values = store.news.map((r) => r.category);
      break;
    case "events":
      values = store.events.map((r) => r.category);
      break;
    case "scholarships":
      values = store.scholarships.map((r) => r.category);
      break;
    case "exams":
      values = store.exams.map((r) => r.categoryName);
      break;
    default:
      values = store.videos.map((r) => r.categoryName);
  }
  return [...new Set(values.filter((v): v is string => Boolean(v)))]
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
  province?: string;
  degree?: number;
  university?: number;
  stage?: string;
  sort?: string;
};

function filterInstitutions(
  rows: typeof store.institutions,
  level: "College" | "School" | null,
  f: InstitutionFilters,
) {
  const provDistricts = districtsForProvince(f.province);
  const degreeInstIds = f.degree
    ? new Set(store.institutionDegrees.filter((l) => l.degreeId === f.degree).map((l) => l.institutionId))
    : null;
  const uniInstIds = f.university
    ? new Set(store.institutionUniversities.filter((l) => l.universityId === f.university).map((l) => l.institutionId))
    : null;

  return rows.filter((inst) => {
    if (level && !inst.levels.includes(level)) return false;
    if (f.q?.trim() && !matchesQuery(f.q, buildInstitutionSearchText(inst))) return false;
    if (f.type && inst.instituteType !== f.type) return false;
    if (f.district && (inst.district ?? "").toLowerCase() !== f.district.toLowerCase()) return false;
    if (provDistricts && !provDistricts.has((inst.district ?? "").toLowerCase())) return false;
    if (f.stage && !(inst.schoolCategories ?? []).includes(f.stage)) return false;
    if (degreeInstIds && !degreeInstIds.has(inst.id)) return false;
    if (uniInstIds && !uniInstIds.has(inst.id)) return false;
    return true;
  });
}

export function listInstitutions(level: "College" | "School", f: InstitutionFilters = {}) {
  const filtered = filterInstitutions(store.institutions, level, f);
  filtered.sort((a, b) => {
    if (f.sort === "name") return cmpStr(a.name, b.name);
    if (f.sort === "district") return cmpStr(a.district, b.district) || cmpStr(a.name, b.name);
    if (f.sort === "newest") return cmpDateDesc(a.createdAt, b.createdAt) || cmpStr(a.name, b.name);
    return cmpNum(a.orderNo, b.orderNo) || cmpStr(a.name, b.name);
  });
  return paginate(filtered, f.page);
}

/** Every institution name in the directory, split into marquee rows. */
export function institutionNames(level: "College" | "School" = "College", limit = 140): string[] {
  return store.institutions
    .filter((i) => i.levels.includes(level))
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.name, b.name))
    .slice(0, limit)
    .map((r) => r.name);
}

/** Fetches the 7-criterion objective SARAS score record for an institution or university, if present. */
export function getInstitutionScore(entityId: number, entityType: "institution" | "university" = "institution") {
  return (
    store.institutionScores.find((r) => r.entityType === entityType && r.entityId === entityId) ?? null
  );
}

export function getInstitution(slug: string) {
  const inst = store.institutions.find((i) => i.slug === slug);
  if (!inst) return null;

  const degIds = new Set(
    store.institutionDegrees.filter((l) => l.institutionId === inst.id).map((l) => l.degreeId),
  );
  const degrees = store.degrees
    .filter((d) => degIds.has(d.id))
    .map((d) => ({ id: d.id, title: d.title, slug: d.slug, shortName: d.shortName }))
    .sort((a, b) => cmpStr(a.title, b.title));

  const uniIds = new Set(
    store.institutionUniversities.filter((l) => l.institutionId === inst.id).map((l) => l.universityId),
  );
  const universities = store.universities
    .filter((u) => uniIds.has(u.id))
    .map((u) => ({ id: u.id, fullname: u.fullname, slug: u.slug, logo: u.logo }));

  const primaryLevel = inst.levels.includes("College") ? "College" : inst.levels[0];
  const related = store.institutions
    .filter(
      (other) =>
        other.id !== inst.id &&
        other.verificationStatus !== "sample" &&
        (!primaryLevel || other.levels.includes(primaryLevel)) &&
        (!inst.district || other.district === inst.district),
    )
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.name, b.name))
    .slice(0, 4);

  return { ...inst, degrees, universities, related };
}

/* ------------------------------------------------------------------ */
/* Universities                                                         */
/* ------------------------------------------------------------------ */
export function listUniversities(f: { q?: string; page?: number; type?: string; province?: string; sort?: string } = {}) {
  const prov = f.province
    ? PROVINCES.find((p) => p.slug.toLowerCase() === f.province!.toLowerCase() || p.name.toLowerCase() === f.province!.toLowerCase())
    : null;
  const filtered = store.universities.filter((u) => {
    if (!matchesText(f.q, [u.fullname, u.city, u.state, u.country])) return false;
    if (f.type && u.typeOfInstitute !== f.type) return false;
    if (f.province) {
      if (!prov) return false;
      const st = (u.state ?? "").toLowerCase();
      if (!st.includes(prov.slug) && st !== prov.name.toLowerCase()) return false;
    }
    return true;
  });
  filtered.sort((a, b) => {
    if (f.sort === "name") return cmpStr(a.fullname, b.fullname);
    if (f.sort === "country") return cmpStr(a.country, b.country) || cmpStr(a.fullname, b.fullname);
    return cmpNum(a.orderNo, b.orderNo) || cmpStr(a.fullname, b.fullname);
  });
  return paginate(filtered, f.page);
}

export function getUniversity(slug: string) {
  const uni = store.universities.find((u) => u.slug === slug);
  if (!uni) return null;
  const instIds = new Set(
    store.institutionUniversities.filter((l) => l.universityId === uni.id).map((l) => l.institutionId),
  );
  const colleges = store.institutions
    .filter((i) => instIds.has(i.id))
    .map((i) => ({
      id: i.id,
      name: i.name,
      slug: i.slug,
      levels: i.levels,
      district: i.district,
      featuredImg: i.featuredImg,
      logo: i.logo,
      isVerified: i.isVerified,
    }))
    .sort((a, b) => cmpStr(a.name, b.name));
  return { ...uni, colleges };
}

/* ------------------------------------------------------------------ */
/* Degrees & disciplines                                                 */
/* ------------------------------------------------------------------ */
export function listDegrees(f: { q?: string; page?: number; discipline?: number; sort?: string } = {}) {
  const discDegIds = f.discipline
    ? new Set(store.degreeDisciplines.filter((l) => l.disciplineId === f.discipline).map((l) => l.degreeId))
    : null;
  const filtered = store.degrees.filter((d) => {
    if (!matchesText(f.q, [d.title, d.shortName])) return false;
    if (discDegIds && !discDegIds.has(d.id)) return false;
    return true;
  });
  filtered.sort((a, b) =>
    f.sort === "name" ? cmpStr(a.title, b.title) : cmpNum(a.orderNo, b.orderNo) || cmpStr(a.title, b.title),
  );
  return paginate(filtered, f.page);
}

/** Number of colleges offering each degree — used for directory copy. */
export function degreeCollegeCounts(): Record<number, number> {
  const map: Record<number, number> = {};
  for (const r of store.institutionDegrees) {
    map[r.degreeId] = (map[r.degreeId] ?? 0) + 1;
  }
  return map;
}

export function getDegree(slug: string) {
  const degree = store.degrees.find((d) => d.slug === slug);
  if (!degree) return null;

  const instIds = new Set(
    store.institutionDegrees.filter((l) => l.degreeId === degree.id).map((l) => l.institutionId),
  );
  const colleges = store.institutions
    .filter((i) => instIds.has(i.id))
    .map((i) => ({
      id: i.id,
      name: i.name,
      slug: i.slug,
      levels: i.levels,
      district: i.district,
      city: i.city,
      featuredImg: i.featuredImg,
      logo: i.logo,
      instituteType: i.instituteType,
      isVerified: i.isVerified,
    }))
    .sort((a, b) => {
      const ia = store.institutions.find((x) => x.id === a.id);
      const ib = store.institutions.find((x) => x.id === b.id);
      return cmpNum(ia?.orderNo, ib?.orderNo) || cmpStr(a.name, b.name);
    });

  const discIds = new Set(
    store.degreeDisciplines.filter((l) => l.degreeId === degree.id).map((l) => l.disciplineId),
  );
  const disciplines = store.disciplines
    .filter((d) => discIds.has(d.id))
    .map((d) => ({
      id: d.id,
      title: d.title,
      slug: d.slug,
      featuredImage: d.featuredImage,
    }));

  const relatedIds = new Set(
    store.degreeDisciplines
      .filter((l) => discIds.has(l.disciplineId) && l.degreeId !== degree.id)
      .map((l) => l.degreeId),
  );
  const related = store.degrees
    .filter((d) => relatedIds.has(d.id))
    .map((d) => ({
      id: d.id,
      title: d.title,
      slug: d.slug,
      shortName: d.shortName,
      featuredImage: d.featuredImage,
    }))
    .slice(0, 4);

  return { ...degree, colleges, disciplines, related };
}

export function listDisciplines() {
  return [...store.disciplines].sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.title, b.title));
}

export function getDiscipline(slug: string) {
  const disc = store.disciplines.find((d) => d.slug === slug);
  if (!disc) return null;
  const degIds = new Set(
    store.degreeDisciplines.filter((l) => l.disciplineId === disc.id).map((l) => l.degreeId),
  );
  const degrees = store.degrees
    .filter((d) => degIds.has(d.id))
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.title, b.title))
    .map((d) => ({
      id: d.id,
      title: d.title,
      slug: d.slug,
      shortName: d.shortName,
      featuredImage: d.featuredImage,
      description: d.description,
    }));
  return { ...disc, degrees };
}

/* ------------------------------------------------------------------ */
/* Programs                                                             */
/* ------------------------------------------------------------------ */
export function listPrograms(f: { q?: string; page?: number } = {}) {
  const filtered = store.programs
    .filter((p) => matchesText(f.q, [p.title, p.code, p.levelName]))
    .sort((a, b) => cmpStr(a.title, b.title));
  return paginate(filtered, f.page);
}

export function getProgram(slug: string) {
  return store.programs.find((p) => p.slug === slug) ?? null;
}

/* ------------------------------------------------------------------ */
/* Editorial: blogs, news, events                                       */
/* ------------------------------------------------------------------ */
export function listBlogs(f: { q?: string; page?: number; category?: string; sort?: string } = {}) {
  const filtered = store.blogs
    .filter((b) => matchesText(f.q, [b.title, b.description]) && (!f.category || b.category === f.category))
    .sort((a, b) => (f.sort === "title" ? cmpStr(a.title, b.title) : cmpDateDesc(a.createdAt, b.createdAt)));
  return paginate(filtered, f.page);
}

export function getBlog(slug: string) {
  const blog = store.blogs.find((b) => b.slug === slug);
  if (!blog) return null;
  const related = store.blogs
    .filter((b) => b.id !== blog.id && (!blog.category || b.category === blog.category))
    .sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt))
    .slice(0, 3);
  return { ...blog, related };
}

export function listNews(f: { q?: string; page?: number; category?: string } = {}) {
  const filtered = store.news
    .filter((n) => matchesText(f.q, [n.title, n.description]) && (!f.category || n.category === f.category))
    .sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt));
  return paginate(filtered, f.page);
}

export function getNews(slug: string) {
  const item = store.news.find((n) => n.slug === slug);
  if (!item) return null;
  const similar = store.news
    .filter((n) => n.id !== item.id && (!item.category || n.category === item.category))
    .sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt))
    .slice(0, 3);
  return { ...item, similar };
}

export function listEvents(f: { q?: string; page?: number; category?: string } = {}) {
  const filtered = store.events
    .filter(
      (e) =>
        matchesText(f.q, [e.title, e.description, e.eventHost]) && (!f.category || e.category === f.category),
    )
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpDateDesc(a.createdAt, b.createdAt));
  return paginate(filtered, f.page);
}

export function getEvent(slug: string) {
  return store.events.find((e) => e.slug === slug) ?? null;
}

/* ------------------------------------------------------------------ */
/* Scholarships, consultancies, short courses                           */
/* ------------------------------------------------------------------ */
export function listScholarships(f: { q?: string; page?: number; category?: string; sort?: string } = {}) {
  const filtered = store.scholarships
    .filter(
      (x) => matchesText(f.q, [x.name, x.description]) && (!f.category || x.category === f.category),
    )
    .sort((a, b) =>
      f.sort === "name"
        ? cmpStr(a.name, b.name)
        : cmpNum(a.orderNo, b.orderNo) || cmpDateDesc(a.createdAt, b.createdAt),
    );
  return paginate(filtered, f.page);
}

export function getScholarship(slug: string) {
  return store.scholarships.find((x) => x.slug === slug) ?? null;
}

export function listConsultancies(f: { q?: string; page?: number; district?: string; province?: string } = {}) {
  const provDistricts = districtsForProvince(f.province);
  const filtered = store.consultancies
    .filter(
      (c) =>
        matchesText(f.q, [c.title, c.destination, c.city, c.district]) &&
        (!f.district || (c.district ?? "").toLowerCase() === f.district.toLowerCase()) &&
        (!provDistricts || provDistricts.has((c.district ?? "").toLowerCase())),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        cmpNum(a.orderNo, b.orderNo) ||
        cmpStr(a.title, b.title),
    );
  return paginate(filtered, f.page);
}

export function getConsultancy(slug: string) {
  return store.consultancies.find((c) => c.slug === slug) ?? null;
}

export function listShortCourses(f: { q?: string; page?: number } = {}) {
  const filtered = store.shortCourses
    .filter((c) => matchesText(f.q, [c.title, c.institutionName, c.courseType]))
    .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) || cmpStr(a.title, b.title));
  return paginate(filtered, f.page);
}

export function getShortCourse(slug: string) {
  return store.shortCourses.find((c) => c.slug === slug) ?? null;
}

/* ------------------------------------------------------------------ */
/* Exams, vacancies, videos                                             */
/* ------------------------------------------------------------------ */
export function listExams(f: { q?: string; page?: number; category?: string } = {}) {
  const filtered = store.exams
    .filter((e) => matchesText(f.q, [e.title, e.conductedBy]) && (!f.category || e.categoryName === f.category))
    .sort((a, b) => cmpStr(a.title, b.title));
  return paginate(filtered, f.page);
}

export function getExam(slug: string) {
  return store.exams.find((e) => e.slug === slug) ?? null;
}

export function listVacancies(f: { q?: string; page?: number; jobType?: string; sort?: string } = {}) {
  const filtered = store.vacancies
    .filter(
      (v) =>
        matchesText(f.q, [v.title, v.organization, v.category, v.location]) &&
        (!f.jobType || v.jobType === f.jobType),
    )
    .sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt) || b.id - a.id);
  return paginate(filtered, f.page);
}

export function getVacancy(slug: string) {
  return store.vacancies.find((v) => v.slug === slug) ?? null;
}

export function listVideos(f: { q?: string; page?: number; category?: string } = {}) {
  const filtered = store.videos
    .filter(
      (v) =>
        matchesText(f.q, [v.title, v.description]) && (!f.category || v.categoryName === f.category),
    )
    .sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt));
  return paginate(filtered, f.page);
}

/* ------------------------------------------------------------------ */
/* Study materials tree                                                 */
/* ------------------------------------------------------------------ */
export function getMaterialTree(q?: string): MaterialNode[] {
  const cats = [...store.materialCategories].sort(
    (a, b) => cmpNum(a.position, b.position) || a.id - b.id,
  );
  const files = [...store.materialFiles].sort(
    (a, b) => cmpNum(a.position, b.position) || a.id - b.id,
  );
  const term = q?.trim().toLowerCase();
  const nodes = new Map<number, MaterialNode>();
  for (const c of cats) nodes.set(c.id, { id: c.id, title: c.title, children: [], files: [] });
  for (const f of files) {
    const node = nodes.get(f.categoryId);
    if (!node) continue;
    if (!term || f.title.toLowerCase().includes(term) || node.title.toLowerCase().includes(term)) {
      node.files.push(f);
    }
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
export function getHomeData() {
  const topPicks = store.institutions
    .filter((i) => i.levels.includes("College") && i.verificationStatus !== "sample")
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.name, b.name))
    .slice(0, 6);
  const degrees = [...store.degrees]
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.title, b.title))
    .slice(0, 8);
  const disciplines = listDisciplines();
  const blogs = [...store.blogs].sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt)).slice(0, 4);
  const events = [...store.events]
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpDateDesc(a.createdAt, b.createdAt))
    .slice(0, 3);
  const scholarships = [...store.scholarships]
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpDateDesc(a.createdAt, b.createdAt))
    .slice(0, 3);
  const news = [...store.news].sort((a, b) => cmpDateDesc(a.createdAt, b.createdAt)).slice(0, 3);
  return { topPicks, degrees, disciplines, blogs, events, scholarships, news };
}

export function searchAll(raw: string) {
  const term = raw.trim();
  const empty = [] as { id: number; title: string; slug: string }[];
  if (!term) {
    return {
      colleges: [] as {
        id: number;
        name: string;
        slug: string;
        levels: string[];
        city: string | null;
        district: string | null;
        featuredImg: string | null;
      }[],
      schools: [] as {
        id: number;
        name: string;
        slug: string;
        levels: string[];
        city: string | null;
        district: string | null;
        featuredImg: string | null;
      }[],
      degrees: [] as { id: number; title: string; slug: string; shortName: string | null }[],
      universities: [] as { id: number; fullname: string; slug: string }[],
      disciplines: empty,
      blogs: empty,
      news: empty,
      events: empty,
      scholarships: [] as { id: number; name: string; slug: string }[],
      consultancies: empty,
      exams: empty,
      programs: empty,
      notes: empty,
      papers: empty,
      videos: empty,
      jobs: [] as {
        id: number;
        title: string;
        slug: string;
        organization: string | null;
        jobType: string | null;
      }[],
    };
  }
  const L = 6;
  const lower = term.toLowerCase();
  const matchedInsts = store.institutions
    .filter((i) => matchesQuery(term, buildInstitutionSearchText(i)))
    .sort((a, b) => {
      const aDirect = Number(a.name.toLowerCase().includes(lower));
      const bDirect = Number(b.name.toLowerCase().includes(lower));
      return bDirect - aDirect || cmpStr(a.name, b.name);
    })
    .map((i) => ({
      id: i.id,
      name: i.name,
      slug: i.slug,
      levels: i.levels,
      city: i.city,
      district: i.district,
      featuredImg: i.featuredImg,
    }));

  return {
    colleges: matchedInsts.filter((c) => c.levels.includes("College")).slice(0, L),
    schools: matchedInsts.filter((c) => c.levels.includes("School") && !c.levels.includes("College")).slice(0, L),
    degrees: store.degrees
      .filter((d) => matchesQuery(term, [d.title, d.shortName, "degree degrees course courses"]))
      .slice(0, L)
      .map((d) => ({ id: d.id, title: d.title, slug: d.slug, shortName: d.shortName })),
    universities: store.universities
      .filter((u) => matchesQuery(term, [u.fullname, u.city, u.state, "university universities"]))
      .slice(0, L)
      .map((u) => ({ id: u.id, fullname: u.fullname, slug: u.slug })),
    disciplines: store.disciplines
      .filter((d) => matchesQuery(term, [d.title, "discipline disciplines"]))
      .slice(0, L)
      .map((d) => ({ id: d.id, title: d.title, slug: d.slug })),
    blogs: [],
    news: [],
    events: [],
    scholarships: store.scholarships
      .filter((x) => matchesQuery(term, [x.name, x.category, x.description, "scholarship scholarships"]))
      .slice(0, L)
      .map((x) => ({ id: x.id, name: x.name, slug: x.slug })),
    consultancies: store.consultancies
      .filter((c) => matchesQuery(term, [c.title, c.destination, c.city, c.district, "consultancy consultancies study abroad"]))
      .slice(0, L)
      .map((c) => ({ id: c.id, title: c.title, slug: c.slug })),
    exams: store.exams
      .filter((e) => matchesQuery(term, [e.title, e.conductedBy, e.categoryName, e.examType, "exam exams examination entrance"]))
      .slice(0, L)
      .map((e) => ({ id: e.id, title: e.title, slug: e.slug })),
    programs: store.programs
      .filter((p) => matchesQuery(term, [p.title, p.code, p.levelName, "program programs programme"]))
      .slice(0, L)
      .map((p) => ({ id: p.id, title: p.title, slug: p.slug })),
    notes: store.studyNotes
      .filter((n) => n.status === "published" && matchesQuery(term, [n.title, n.subject, n.chapterTitle, n.educationLevel, "note notes study"]))
      .slice(0, L)
      .map((n) => ({ id: n.id, title: n.title, slug: n.slug })),
    papers: store.examPapers
      .filter((p) => p.status === "published" && matchesQuery(term, [p.title, p.subject, p.boardOrBody, p.educationLevel, "paper papers model sample past question"]))
      .slice(0, L)
      .map((p) => ({ id: p.id, title: p.title, slug: p.slug })),
    videos: [],
    jobs: store.vacancies
      .filter((v) => matchesQuery(term, [v.title, v.organization, v.category, v.location, v.jobType, v.workMode, "job jobs student vacancy vacancies career"]))
      .slice(0, L)
      .map((v) => ({
        id: v.id,
        title: v.title,
        slug: v.slug,
        organization: v.organization,
        jobType: v.jobType,
      })),
  };
}

export type SearchResults = ReturnType<typeof searchAll>;

/* ------------------------------------------------------------------ */
/* Suggested colleges by course (SARAS profile / verified score)        */
/* ------------------------------------------------------------------ */
export const DEFAULT_FEATURED_COURSES = [
  "Bachelor of Information Technology",
  "Bachelor of Science in Computer Science and Information Technology",
  "Bachelor of Business Administration",
  "Bachelor of Computer Applications",
  "Bachelors of Hotel Management",
  "Master of Business Administration",
];

function feeFacts(programs: unknown): number {
  if (!Array.isArray(programs)) return 0;
  return programs.filter(
    (p) => typeof (p as { fee?: unknown })?.fee === "string" && /\d/.test((p as { fee: string }).fee),
  ).length;
}

function locationParts(inst: { city: string | null; district: string | null }): number {
  return (inst.city?.trim() ? 1 : 0) + (inst.district?.trim() ? 1 : 0);
}

function degreeCountMap(): Map<number, number> {
  const m = new Map<number, number>();
  for (const l of store.institutionDegrees) m.set(l.institutionId, (m.get(l.institutionId) ?? 0) + 1);
  return m;
}

function uniCountMap(): Map<number, number> {
  const m = new Map<number, number>();
  for (const l of store.institutionUniversities) m.set(l.institutionId, (m.get(l.institutionId) ?? 0) + 1);
  return m;
}

export function topCoursesByScore(limit = 4) {
  const byTitle = new Map(store.degrees.map((d) => [d.title, d]));
  const ordered = DEFAULT_FEATURED_COURSES.map((t) => byTitle.get(t)).filter(
    (d): d is NonNullable<typeof d> => Boolean(d),
  );
  const instById = new Map(store.institutions.map((i) => [i.id, i]));
  const degCounts = degreeCountMap();
  const uniCounts = uniCountMap();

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
    const links = store.institutionDegrees
      .filter((l) => l.degreeId === deg.id)
      .map((l) => instById.get(l.institutionId))
      .filter((i): i is (typeof store.institutions)[number] => i !== undefined)
      .filter((i) => i.verificationStatus !== "sample");
    if (links.length === 0) continue;

    const scored = links.map((inst) => ({
      inst,
      score: saraScore({
        degreeCount: degCounts.get(inst.id) ?? 0,
        universityCount: uniCounts.get(inst.id) ?? 0,
        feeCount: feeFacts(inst.programs),
        facilityCount: Array.isArray(inst.facilities) ? inst.facilities.length : 0,
        hasContact: Boolean(inst.websiteUrl) || (Array.isArray(inst.contacts) && inst.contacts.length > 0),
        locationParts: locationParts(inst),
      }),
    }));
    scored.sort((a, b) => b.score - a.score || cmpStr(a.inst.name, b.inst.name));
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
      degreesOffered: degCounts.get(top.inst.id) ?? 0,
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
 * Returns up to `maxCourses` degree categories, each with its suggested `collegesPerCourse`
 * colleges. Excludes sample/demo records, prefers verified 7-criterion institutional scores
 * when present, and otherwise uses the transparent SARAS profile completeness score.
 */
export function topCollegesByCourse(options?: {
  courses?: string[];
  maxCourses?: number;
  collegesPerCourse?: number;
}): CourseGroup[] {
  const targets =
    options?.courses && options.courses.length > 0 ? options.courses : DEFAULT_FEATURED_COURSES;
  const maxCourses = Math.max(1, Math.min(12, options?.maxCourses ?? 6));
  const perCourse = Math.max(1, Math.min(6, options?.collegesPerCourse ?? 3));

  const byTitle = new Map(store.degrees.map((d) => [d.title, d]));
  const ordered = targets
    .map((t) => byTitle.get(t))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const instById = new Map(store.institutions.map((i) => [i.id, i]));
  const uniById = new Map(store.universities.map((u) => [u.id, u]));
  const degCounts = degreeCountMap();
  const verifiedMap = new Map(
    store.institutionScores
      .filter((r) => r.entityType === "institution")
      .map((r) => [r.entityId, r]),
  );

  const uniMap = new Map<number, string[]>();
  for (const link of store.institutionUniversities) {
    const u = uniById.get(link.universityId);
    if (!u) continue;
    const list = uniMap.get(link.institutionId) ?? [];
    list.push(u.fullname);
    uniMap.set(link.institutionId, list);
  }

  const groups: CourseGroup[] = [];
  for (const deg of ordered) {
    if (groups.length >= maxCourses) break;
    const seenInst = new Set<number>();
    const linked = store.institutionDegrees
      .filter((l) => l.degreeId === deg.id)
      .map((l) => instById.get(l.institutionId))
      .filter((i): i is (typeof store.institutions)[number] => i !== undefined)
      .filter((i) => i.verificationStatus !== "sample")
      .filter((i) => {
        if (seenInst.has(i.id)) return false;
        seenInst.add(i.id);
        return true;
      });
    if (linked.length === 0) continue;

    const scored = linked.map((inst) => {
      const unis = uniMap.get(inst.id) ?? [];
      const profileScore = saraScore({
        degreeCount: degCounts.get(inst.id) ?? 0,
        universityCount: unis.length,
        feeCount: feeFacts(inst.programs),
        facilityCount: Array.isArray(inst.facilities) ? inst.facilities.length : 0,
        hasContact: Boolean(inst.websiteUrl) || (Array.isArray(inst.contacts) && inst.contacts.length > 0),
        locationParts: locationParts(inst),
      });
      const v = verifiedMap.get(inst.id);
      const hasVerified = Boolean(v && v.overallScore !== null && v.verifiedCriteriaCount > 0);
      const firstUni = unis[0] ?? null;
      const uniShort = firstUni?.match(/\(([^)]+)\)/)?.[1] ?? firstUni;
      return {
        inst,
        score: hasVerified ? (v!.overallScore as number) : profileScore,
        isScoreVerified: hasVerified,
        degreesOffered: degCounts.get(inst.id) ?? 0,
        affiliation: uniShort ?? null,
      };
    });

    scored.sort(
      (a, b) =>
        Number(b.isScoreVerified) - Number(a.isScoreVerified) ||
        b.score - a.score ||
        cmpStr(a.inst.name, b.inst.name),
    );

    groups.push({
      id: deg.id,
      title: deg.title,
      shortName: deg.shortName,
      slug: deg.slug,
      totalColleges: linked.length,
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
export function collegeMarks(limit = 200) {
  return store.institutions
    .filter((i) => i.levels.includes("College"))
    .sort((a, b) => cmpStr(a.name, b.name))
    .slice(0, limit)
    .map((r) => ({
      name: r.name,
      href: `/colleges/${r.slug}`,
      logo: resolveInstitutionLogo(r.slug, r.logo),
    }));
}

/** Colleges ordered by verified score (when present) then transparent profile score (for /suggested-colleges). */
export function collegesByScore(limit = 48, f: InstitutionFilters = {}) {
  const rows = filterInstitutions(store.institutions, "College", f).filter(
    (i) => i.verificationStatus !== "sample",
  );
  if (rows.length === 0) return { items: [], total: 0, page: 1, pages: 1 };
  const degCounts = degreeCountMap();
  const uniCounts = uniCountMap();
  const verifiedMap = new Map(
    store.institutionScores
      .filter((r) => r.entityType === "institution")
      .map((r) => [r.entityId, r]),
  );

  const items = rows.map((inst) => {
    const profileScore = saraScore({
      degreeCount: degCounts.get(inst.id) ?? 0,
      universityCount: uniCounts.get(inst.id) ?? 0,
      feeCount: feeFacts(inst.programs),
      facilityCount: Array.isArray(inst.facilities) ? inst.facilities.length : 0,
      hasContact: Boolean(inst.websiteUrl) || (Array.isArray(inst.contacts) && inst.contacts.length > 0),
      locationParts: locationParts(inst),
    });
    const v = verifiedMap.get(inst.id);
    const isScoreVerified = Boolean(v && v.overallScore !== null && v.verifiedCriteriaCount > 0);
    return { ...inst, score: isScoreVerified ? (v!.overallScore as number) : profileScore, isScoreVerified };
  });

  items.sort((a, b) => {
    if (f.sort === "name") return cmpStr(a.name, b.name);
    if (f.sort === "district") return cmpStr(a.district, b.district) || cmpStr(a.name, b.name);
    if (f.sort === "newest") return cmpDateDesc(a.createdAt, b.createdAt) || cmpStr(a.name, b.name);
    return (
      Number(b.isScoreVerified) - Number(a.isScoreVerified) ||
      b.score - a.score ||
      cmpStr(a.name, b.name)
    );
  });

  return { items: items.slice(0, limit), total: rows.length, page: 1, pages: 1 };
}

/* ------------------------------------------------------------------ */
/* Phase 4 — 7-criterion objective institutional scores                 */
/* ------------------------------------------------------------------ */
export function getScoreRow(entityId: number, entityType: "institution" | "university" = "institution") {
  return (
    store.institutionScores.find((r) => r.entityType === entityType && r.entityId === entityId) ?? null
  );
}

export function getScoreMap(
  entityIds: number[],
  entityType: "institution" | "university" = "institution",
): Map<number, { overall: number | null; verifiedCount: number }> {
  if (entityIds.length === 0) return new Map();
  const idSet = new Set(entityIds);
  const map = new Map<number, { overall: number | null; verifiedCount: number }>();
  for (const r of store.institutionScores) {
    if (r.entityType === entityType && idSet.has(r.entityId)) {
      map.set(r.entityId, { overall: r.overallScore, verifiedCount: r.verifiedCriteriaCount });
    }
  }
  return map;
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
  syllabus: "Syllabus",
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

export function listStudyNotes(f: NoteFilters = {}) {
  const filtered = store.studyNotes
    .filter((n) => {
      if (n.status !== "published") return false;
      if (!matchesText(f.q, [n.title, n.subject, n.chapterTitle, n.topic, n.summary])) return false;
      if (f.level && n.educationLevel !== f.level) return false;
      if (f.subject && n.subject !== f.subject) return false;
      if (f.noteType && n.noteType !== f.noteType) return false;
      if (f.academicYear && n.academicYear !== f.academicYear) return false;
      if (f.chapter && n.chapterNumber !== f.chapter) return false;
      if (f.degreeId && n.degreeId !== f.degreeId) return false;
      if (f.universityId && n.universityId !== f.universityId) return false;
      if (f.institutionId && n.institutionId !== f.institutionId) return false;
      return true;
    })
    .sort(
      (a, b) =>
        cmpStr(a.educationLevel, b.educationLevel) ||
        cmpStr(a.subject, b.subject) ||
        cmpNum(a.chapterNumber, b.chapterNumber) ||
        cmpStr(a.title, b.title),
    );
  return paginate(filtered, f.page);
}

export function getStudyNote(slug: string) {
  const row = store.studyNotes.find((n) => n.slug === slug && n.status === "published");
  if (!row) return null;
  const related = store.studyNotes
    .filter((n) => n.subject === row.subject && n.status === "published" && n.id !== row.id)
    .sort((a, b) => cmpNum(a.chapterNumber, b.chapterNumber))
    .slice(0, 4)
    .map((n) => ({
      id: n.id,
      title: n.title,
      slug: n.slug,
      subject: n.subject,
      chapterNumber: n.chapterNumber,
    }));
  return { ...row, related };
}

export function noteFacets() {
  const rows = store.studyNotes.filter((n) => n.status === "published");
  const uniq = (arr: (string | null | undefined)[]) =>
    [...new Set(arr.filter((x): x is string => Boolean(x)))].sort();
  return {
    levels: uniq(rows.map((r) => r.educationLevel)),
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

export function listExamPapers(f: PaperFilters = {}) {
  const filtered = store.examPapers
    .filter((p) => {
      if (p.status !== "published") return false;
      if (!matchesText(f.q, [p.title, p.subject, p.boardOrBody, p.programName])) return false;
      if (f.paperKind && p.paperKind !== f.paperKind) return false;
      if (f.level && p.educationLevel !== f.level) return false;
      if (f.subject && p.subject !== f.subject) return false;
      if (f.year && p.examYear !== f.year) return false;
      if (f.board && p.boardOrBody !== f.board) return false;
      if (f.universityId && p.universityId !== f.universityId) return false;
      if (f.degreeId && p.degreeId !== f.degreeId) return false;
      return true;
    })
    .sort((a, b) => (b.examYear ?? 0) - (a.examYear ?? 0) || cmpStr(a.subject, b.subject));
  return paginate(filtered, f.page);
}

export function getExamPaper(slug: string) {
  const row = store.examPapers.find((p) => p.slug === slug && p.status === "published");
  if (!row) return null;
  const related = store.examPapers
    .filter((p) => p.subject === row.subject && p.status === "published" && p.id !== row.id)
    .sort((a, b) => (b.examYear ?? 0) - (a.examYear ?? 0))
    .slice(0, 4);
  return { ...row, related };
}

export function paperFacets() {
  const rows = store.examPapers.filter((p) => p.status === "published");
  const uniq = (arr: (string | null | undefined)[]) =>
    [...new Set(arr.filter((x): x is string => Boolean(x)))].sort();
  return {
    levels: uniq(rows.map((r) => r.educationLevel)),
    subjects: uniq(rows.map((r) => r.subject)),
    years: [...new Set(rows.map((r) => r.examYear))].sort((a, b) => b - a),
    boards: uniq(rows.map((r) => r.boardOrBody)),
    kinds: uniq(rows.map((r) => r.paperKind)),
    total: rows.length,
    verified: rows.filter((r) => r.paperKind === "past_paper" && r.authenticityVerified).length,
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

export function earlyChildhoodFacets() {
  const rows = store.institutions.filter((i) => i.levels.includes("School"));
  const counts: Record<string, number> = {};
  for (const r of rows) {
    for (const c of r.schoolCategories ?? []) counts[c] = (counts[c] ?? 0) + 1;
  }
  return {
    counts,
    tagged: rows.filter((r) => (r.schoolCategories ?? []).length > 0).length,
    totalSchools: rows.length,
  };
}

export function listEarlyChildhoodInstitutions(
  category?: string,
  loc?: { district?: string; province?: string },
) {
  const provDistricts = districtsForProvince(loc?.province);
  return store.institutions
    .filter((i) => {
      if (!i.levels.includes("School")) return false;
      if (category && !(i.schoolCategories ?? []).includes(category)) return false;
      if (loc?.district && (i.district ?? "").toLowerCase() !== loc.district.toLowerCase()) return false;
      if (provDistricts && !provDistricts.has((i.district ?? "").toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => cmpNum(a.orderNo, b.orderNo) || cmpStr(a.name, b.name))
    .slice(0, 48);
}

/* ------------------------------------------------------------------ */
/* Phase 5 — Custom CMS pages                                           */
/* ------------------------------------------------------------------ */
export function getCmsPage(slug: string) {
  return store.cmsPages.find((p) => p.slug === slug && p.status === "published") ?? null;
}

export function listCmsPages(limit = 100) {
  return store.cmsPages
    .filter((p) => p.status === "published")
    .sort((a, b) => cmpNum(a.navOrder, b.navOrder) || cmpStr(a.title, b.title))
    .slice(0, limit);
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

const GROUP_TYPES = new Set([
  "institution",
  "institutions",
  "universities",
  "degrees",
  "disciplines",
  "notes",
  "papers",
  "scholarships",
  "consultancies",
  "exams",
  "jobs",
]);

export function searchWithFacets(raw: string, facets: SearchFacets = {}) {
  const term = raw.trim();
  const hasFilters = Object.values(facets).some((v) => Boolean(v));
  const empty = {
    institutions: [] as {
      id: number;
      name: string;
      slug: string;
      levels: string[];
      city: string | null;
      district: string | null;
      instituteType: string | null;
      logo: string | null;
    }[],
    universities: [] as {
      id: number;
      fullname: string;
      slug: string;
      city: string | null;
      country: string | null;
    }[],
    degrees: [] as { id: number; title: string; slug: string; shortName: string | null }[],
    disciplines: [] as { id: number; title: string; slug: string }[],
    notes: [] as {
      id: number;
      title: string;
      slug: string;
      subject: string;
      level: string;
      chapter: number | null;
    }[],
    papers: [] as {
      id: number;
      title: string;
      slug: string;
      subject: string;
      year: number;
      kind: string;
    }[],
    scholarships: [] as { id: number; name: string; slug: string; category: string | null }[],
    consultancies: [] as { id: number; title: string; slug: string; destination: string | null; district: string | null }[],
    exams: [] as { id: number; title: string; slug: string }[],
    jobs: [] as {
      id: number;
      title: string;
      slug: string;
      organization: string | null;
      jobType: string | null;
    }[],
  };

  if (!term && !hasFilters) return empty;

  const L = 12;
  const typeChip = facets.type?.trim().toLowerCase();
  const isGroupFilter = Boolean(typeChip && GROUP_TYPES.has(typeChip));
  const wantGroup = (key: string) => {
    if (!isGroupFilter) return true;
    if (typeChip === "institution" || typeChip === "institutions") return key === "institutions";
    return typeChip === key;
  };

  const hasInstOnlyFacet = Boolean(facets.district || facets.degree || facets.university || (!isGroupFilter && facets.type));
  const isInstLevel = facets.level === "early" || facets.level === "school" || facets.level === "college";
  const isNoteLevel = Boolean(facets.level && !isInstLevel);
  const hasResourceFacet = Boolean(facets.subject || facets.year);

  const degId = facets.degree ? Number(facets.degree) : undefined;
  const uniId = facets.university ? Number(facets.university) : undefined;
  const degInstIds = degId
    ? new Set(store.institutionDegrees.filter((l) => l.degreeId === degId).map((l) => l.institutionId))
    : null;
  const uniInstIds = uniId
    ? new Set(store.institutionUniversities.filter((l) => l.universityId === uniId).map((l) => l.institutionId))
    : null;

  const includeInstitutions =
    wantGroup("institutions") && (Boolean(term) || hasInstOnlyFacet || isInstLevel || isGroupFilter);
  const includeUniversities =
    wantGroup("universities") && (Boolean(term) || (isGroupFilter && typeChip === "universities")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeDegrees =
    wantGroup("degrees") && (Boolean(term) || (isGroupFilter && typeChip === "degrees")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeDisciplines =
    wantGroup("disciplines") && (Boolean(term) || (isGroupFilter && typeChip === "disciplines")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeNotes =
    wantGroup("notes") && (Boolean(term) || Boolean(facets.subject) || isNoteLevel || (isGroupFilter && typeChip === "notes")) && !hasInstOnlyFacet && !isInstLevel;
  const includePapers =
    wantGroup("papers") && (Boolean(term) || hasResourceFacet || (isGroupFilter && typeChip === "papers")) && !hasInstOnlyFacet && !isInstLevel && !isNoteLevel;
  const includeScholarships =
    wantGroup("scholarships") && (Boolean(term) || (isGroupFilter && typeChip === "scholarships")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeExams =
    wantGroup("exams") && (Boolean(term) || (isGroupFilter && typeChip === "exams")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeConsultancies =
    wantGroup("consultancies") && (Boolean(term) || (isGroupFilter && typeChip === "consultancies")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const includeJobs =
    wantGroup("jobs") && (Boolean(term) || (isGroupFilter && typeChip === "jobs")) && !hasResourceFacet && !isNoteLevel && !hasInstOnlyFacet;
  const lower = term.toLowerCase();

  return {
    institutions: includeInstitutions
      ? store.institutions
          .filter((i) => {
            if (term && !matchesQuery(term, buildInstitutionSearchText(i))) return false;
            if ((facets.level === "early" || facets.level === "school") && !i.levels.includes("School")) return false;
            if (facets.level === "college" && !i.levels.includes("College")) return false;
            if (facets.district && (i.district ?? "").toLowerCase() !== facets.district.toLowerCase()) return false;
            if (!isGroupFilter && facets.type && i.instituteType !== facets.type) return false;
            if (degInstIds && !degInstIds.has(i.id)) return false;
            if (uniInstIds && !uniInstIds.has(i.id)) return false;
            return true;
          })
          .sort((a, b) => {
            if (lower) {
              const ad = Number(a.name.toLowerCase().includes(lower));
              const bd = Number(b.name.toLowerCase().includes(lower));
              if (ad !== bd) return bd - ad;
            }
            return cmpStr(a.name, b.name);
          })
          .slice(0, L)
          .map((i) => ({
            id: i.id,
            name: i.name,
            slug: i.slug,
            levels: i.levels,
            city: i.city,
            district: i.district,
            instituteType: i.instituteType,
            logo: resolveInstitutionLogo(i.slug, i.logo),
          }))
      : [],
    universities: includeUniversities
      ? store.universities
          .filter((u) => !term || matchesQuery(term, [u.fullname, u.city, u.state, u.country, "university universities"]))
          .sort((a, b) => cmpStr(a.fullname, b.fullname))
          .slice(0, L)
          .map((u) => ({ id: u.id, fullname: u.fullname, slug: u.slug, city: u.city, country: u.country }))
      : [],
    degrees: includeDegrees
      ? store.degrees
          .filter((d) => !term || matchesQuery(term, [d.title, d.shortName, "degree degrees course courses"]))
          .sort((a, b) => cmpStr(a.title, b.title))
          .slice(0, L)
          .map((d) => ({ id: d.id, title: d.title, slug: d.slug, shortName: d.shortName }))
      : [],
    disciplines: includeDisciplines
      ? store.disciplines
          .filter((d) => !term || matchesQuery(term, [d.title, d.description, "discipline disciplines"]))
          .slice(0, L)
          .map((d) => ({ id: d.id, title: d.title, slug: d.slug }))
      : [],
    notes: includeNotes
      ? store.studyNotes
          .filter((n) => {
            if (n.status !== "published") return false;
            if (term && !matchesQuery(term, [n.title, n.subject, n.chapterTitle, n.educationLevel, n.academicYear, "note notes study"])) return false;
            if (facets.subject && n.subject !== facets.subject) return false;
            if (isNoteLevel && n.educationLevel !== facets.level) return false;
            return true;
          })
          .sort((a, b) => cmpStr(a.subject, b.subject) || cmpStr(a.title, b.title))
          .slice(0, L)
          .map((n) => ({
            id: n.id,
            title: n.title,
            slug: n.slug,
            subject: n.subject,
            level: n.educationLevel,
            chapter: n.chapterNumber,
          }))
      : [],
    papers: includePapers
      ? store.examPapers
          .filter((p) => {
            if (p.status !== "published") return false;
            if (term && !matchesQuery(term, [p.title, p.subject, p.boardOrBody, p.educationLevel, String(p.examYear), "paper papers model sample past question"])) return false;
            if (facets.subject && p.subject !== facets.subject) return false;
            if (facets.year && p.examYear !== Number(facets.year)) return false;
            return true;
          })
          .sort((a, b) => (b.examYear ?? 0) - (a.examYear ?? 0))
          .slice(0, L)
          .map((p) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            subject: p.subject,
            year: p.examYear,
            kind: p.paperKind,
          }))
      : [],
    scholarships: includeScholarships
      ? store.scholarships
          .filter((x) => !term || matchesQuery(term, [x.name, x.category, x.description, "scholarship scholarships funding grant"]))
          .slice(0, L)
          .map((x) => ({ id: x.id, name: x.name, slug: x.slug, category: x.category }))
      : [],
    consultancies: includeConsultancies
      ? store.consultancies
          .filter((c) => !term || matchesQuery(term, [c.title, c.destination, c.city, c.district, "consultancy consultancies study abroad"]))
          .slice(0, L)
          .map((c) => ({ id: c.id, title: c.title, slug: c.slug, destination: c.destination, district: c.district }))
      : [],
    exams: includeExams
      ? store.exams
          .filter((e) => !term || matchesQuery(term, [e.title, e.conductedBy, e.categoryName, e.levelName, e.examType, "exam exams examination entrance"]))
          .slice(0, L)
          .map((e) => ({ id: e.id, title: e.title, slug: e.slug }))
      : [],
    jobs: includeJobs
      ? store.vacancies
          .filter((v) => !term || matchesQuery(term, [v.title, v.organization, v.category, v.location, v.jobType, v.workMode, "job jobs student vacancy vacancies career"]))
          .slice(0, L)
          .map((v) => ({
            id: v.id,
            title: v.title,
            slug: v.slug,
            organization: v.organization,
            jobType: v.jobType,
          }))
      : [],
  };
}

export function searchFilterOptions() {
  const districts = (store.districts.length > 0 ? store.districts.map((d) => d.name) : ALL_DISTRICTS)
    .slice()
    .sort((a, b) => a.localeCompare(b));
  const subjects = [
    ...new Set(
      store.studyNotes
        .filter((n) => n.status === "published")
        .map((n) => n.subject)
        .filter(Boolean),
    ),
  ].sort();
  return {
    districts,
    degrees: degreeOptions(),
    universities: universityOptions(),
    subjects,
  };
}

/* ------------------------------------------------------------------ */
/* Phase 5 — resources linked to an institution profile                 */
/* ------------------------------------------------------------------ */
export function institutionStudyResources(institutionId: number) {
  const notes = store.studyNotes
    .filter((n) => n.institutionId === institutionId && n.status === "published")
    .sort((a, b) => cmpStr(a.subject, b.subject) || cmpNum(a.chapterNumber, b.chapterNumber))
    .slice(0, 8)
    .map((n) => ({
      id: n.id,
      title: n.title,
      slug: n.slug,
      subject: n.subject,
      level: n.educationLevel,
      chapter: n.chapterNumber,
    }));
  const papers = store.examPapers
    .filter((p) => p.institutionId === institutionId && p.status === "published")
    .sort((a, b) => (b.examYear ?? 0) - (a.examYear ?? 0))
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      subject: p.subject,
      year: p.examYear,
      kind: p.paperKind,
    }));
  return { notes, papers };
}
