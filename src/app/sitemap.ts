import type { MetadataRoute } from "next";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { CANONICAL_ORIGIN } from "@/lib/seo";
import { instHref } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Generates the full SARAS sitemap straight from PostgreSQL so every college,
 * school, university, degree, discipline, program, article, notice, event,
 * scholarship, consultancy, exam, course, video and job stays discoverable.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const daily = { lastModified: now, changeFrequency: "daily" as const, priority: 0.9 };

  const staticEntries: MetadataRoute.Sitemap = [
    { url: CANONICAL_ORIGIN, ...daily, priority: 1 },
    { url: `${CANONICAL_ORIGIN}/colleges`, ...daily, priority: 0.95 },
    { url: `${CANONICAL_ORIGIN}/schools`, ...daily, priority: 0.95 },
    { url: `${CANONICAL_ORIGIN}/universities`, ...daily, priority: 0.9 },
    { url: `${CANONICAL_ORIGIN}/degree`, ...daily, priority: 0.9 },
    { url: `${CANONICAL_ORIGIN}/jobs`, ...daily, priority: 0.9 },
    { url: `${CANONICAL_ORIGIN}/top-colleges`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/compare`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${CANONICAL_ORIGIN}/match`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${CANONICAL_ORIGIN}/tools`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${CANONICAL_ORIGIN}/brand`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${CANONICAL_ORIGIN}/scholarship`, ...daily, priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/exams`, ...daily, priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/disciplines`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${CANONICAL_ORIGIN}/notes`, ...daily, priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/past-papers`, ...daily, priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/early-childhood`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${CANONICAL_ORIGIN}/programs`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${CANONICAL_ORIGIN}/consultancy`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${CANONICAL_ORIGIN}/short-term-courses`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${CANONICAL_ORIGIN}/vacancies`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${CANONICAL_ORIGIN}/admission`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${CANONICAL_ORIGIN}/faqs`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${CANONICAL_ORIGIN}/about-us`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${CANONICAL_ORIGIN}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${CANONICAL_ORIGIN}/career`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${CANONICAL_ORIGIN}/membership`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${CANONICAL_ORIGIN}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${CANONICAL_ORIGIN}/disclaimer`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${CANONICAL_ORIGIN}/service-pricing`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${CANONICAL_ORIGIN}/membership-pricing`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${CANONICAL_ORIGIN}/promote-college-school`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${CANONICAL_ORIGIN}/advertising-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const [institutions, universities, degrees, disciplines, programs, scholarships, consultancies, exams, shortCourses, vacancies, notes, papers, cmsPageRows] =
    await Promise.all([
      db
        .select({ slug: s.institutions.slug, levels: s.institutions.levels, updatedAt: s.institutions.updatedAt, createdAt: s.institutions.createdAt })
        .from(s.institutions)
        .orderBy(asc(s.institutions.orderNo), asc(s.institutions.name)),
      db.select({ slug: s.universities.slug, createdAt: s.universities.createdAt }).from(s.universities),
      db.select({ slug: s.degrees.slug, createdAt: s.degrees.createdAt }).from(s.degrees).orderBy(asc(s.degrees.title)),
      db.select({ slug: s.disciplines.slug }).from(s.disciplines),
      db.select({ slug: s.programs.slug, createdAt: s.programs.createdAt }).from(s.programs),
      db.select({ slug: s.scholarships.slug, createdAt: s.scholarships.createdAt }).from(s.scholarships),
      db.select({ slug: s.consultancies.slug, createdAt: s.consultancies.createdAt }).from(s.consultancies),
      db.select({ slug: s.exams.slug }).from(s.exams),
      db.select({ slug: s.shortCourses.slug }).from(s.shortCourses),
      db.select({ slug: s.vacancies.slug, createdAt: s.vacancies.createdAt }).from(s.vacancies),
      db
        .select({ slug: s.studyNotes.slug, createdAt: s.studyNotes.updatedAt })
        .from(s.studyNotes)
        .where(eq(s.studyNotes.status, "published")),
      db
        .select({ slug: s.examPapers.slug, createdAt: s.examPapers.updatedAt })
        .from(s.examPapers)
        .where(eq(s.examPapers.status, "published")),
      db
        .select({ slug: s.cmsPages.slug, updatedAt: s.cmsPages.updatedAt })
        .from(s.cmsPages)
        .where(and(eq(s.cmsPages.status, "published"), eq(s.cmsPages.noIndex, false))),
    ]);

  const entity = (
    path: string,
    slug: string,
    modified: Date | null | undefined,
    priority: number,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly",
  ) => ({
    url: `${CANONICAL_ORIGIN}${path}/${slug}`,
    lastModified: modified ?? now,
    changeFrequency,
    priority,
  });

  return [
    ...staticEntries,
    ...institutions.map((i) => entity(instHref(i.levels), i.slug, i.updatedAt ?? i.createdAt, 0.85)),
    ...universities.map((u) => entity("/universities", u.slug, u.createdAt, 0.75)),
    ...degrees.map((d) => entity("/degree", d.slug, d.createdAt, 0.8)),
    ...disciplines.map((d) => entity("/disciplines", d.slug, null, 0.7, "monthly")),
    ...programs.map((p) => entity("/programs", p.slug, p.createdAt, 0.55, "monthly")),
    ...scholarships.map((x) => entity("/scholarship", x.slug, x.createdAt, 0.7)),
    ...consultancies.map((c) => entity("/consultancy", c.slug, c.createdAt, 0.55, "monthly")),
    ...exams.map((e) => entity("/exams", e.slug, null, 0.65)),
    ...shortCourses.map((c) => entity("/short-term-courses", c.slug, null, 0.55, "monthly")),
    ...vacancies.map((v) => entity("/vacancies", v.slug, v.createdAt, 0.6, "daily")),
    ...notes.map((n) => entity("/notes", n.slug, n.createdAt, 0.7, "weekly")),
    ...papers.map((p) => entity("/past-papers", p.slug, p.createdAt, 0.7, "weekly")),
    ...cmsPageRows.map((c) => entity("/p", c.slug, c.updatedAt, 0.6, "monthly")),
    // High-intent degree search landing pages
    ...[
      "BSc CSIT",
      "BIT",
      "BCA",
      "BBA",
      "MBA",
      "MBBS",
      "BHM",
      "Civil Engineering",
      "Computer Engineering",
      "Nursing",
      "Law",
      "BBS",
    ].map((q) => ({
      url: `${CANONICAL_ORIGIN}/degree?q=${encodeURIComponent(q)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
