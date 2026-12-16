import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { saraScore } from "@/lib/copy";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { instHref } from "@/lib/site";

export const dynamic = "force-dynamic";

type Loose = Record<string, unknown>;
const asList = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const asStr = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

// GET /api/compare?q=...        -> live picker suggestions (up to 8)
// GET /api/compare?slugs=a,b,c  -> detailed side-by-side comparison data (up to 3)
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const q = (sp.get("q") ?? "").trim();
  const rawSlugs = (sp.get("slugs") ?? "").trim();

  try {
    if (q) {
      if (q.length > 100) return Response.json({ error: "Query too long" }, { status: 400 });
      const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const rows = await db
        .select({
          id: s.institutions.id,
          slug: s.institutions.slug,
          name: s.institutions.name,
          district: s.institutions.district,
          city: s.institutions.city,
          instituteType: s.institutions.instituteType,
          levels: s.institutions.levels,
          logo: s.institutions.logo,
          featuredImg: s.institutions.featuredImg,
          isVerified: s.institutions.isVerified,
        })
        .from(s.institutions)
        .where(or(ilike(s.institutions.name, like), ilike(s.institutions.district, like), ilike(s.institutions.city, like)))
        .orderBy(asc(s.institutions.orderNo), asc(s.institutions.name))
        .limit(8);

      return Response.json({
        suggestions: rows.map((r) => ({
          ...r,
          logo: resolveInstitutionLogo(r.slug, r.logo),
          href: `${instHref(r.levels)}/${r.slug}`,
        })),
      });
    }

    if (!rawSlugs) {
      return Response.json({ items: [] });
    }

    const slugs = [...new Set(rawSlugs.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 3);
    if (!slugs.length) return Response.json({ items: [] });

    const rows = await db.select().from(s.institutions).where(inArray(s.institutions.slug, slugs));
    const ordered = slugs.map((sl) => rows.find((r) => r.slug === sl)).filter((r): r is (typeof rows)[number] => Boolean(r));

    const detailed = await Promise.all(
      ordered.map(async (inst) => {
        const [degrees, universities, [scoreRow]] = await Promise.all([
          db
            .select({ id: s.degrees.id, title: s.degrees.title, shortName: s.degrees.shortName, slug: s.degrees.slug })
            .from(s.institutionDegrees)
            .innerJoin(s.degrees, eq(s.degrees.id, s.institutionDegrees.degreeId))
            .where(eq(s.institutionDegrees.institutionId, inst.id))
            .orderBy(asc(s.degrees.title)),
          db
            .select({
              id: s.universities.id,
              fullname: s.universities.fullname,
              slug: s.universities.slug,
              qsRanking: s.universities.qsRanking,
            })
            .from(s.institutionUniversities)
            .innerJoin(s.universities, eq(s.universities.id, s.institutionUniversities.universityId))
            .where(eq(s.institutionUniversities.institutionId, inst.id)),
          db
            .select({
              overallScore: s.institutionScores.overallScore,
              verifiedCriteriaCount: s.institutionScores.verifiedCriteriaCount,
            })
            .from(s.institutionScores)
            .where(and(eq(s.institutionScores.entityType, "institution"), eq(s.institutionScores.entityId, inst.id)))
            .limit(1),
        ]);

        const programs = asList(inst.programs)
          .slice(0, 6)
          .map((p) => {
            const prog = (p.program ?? p.degree ?? {}) as Loose;
            return {
              title: asStr(prog.title) ?? asStr(p.title) ?? asStr(p.name) ?? "Program",
              fee: asStr(p.fee),
              scholarship: asStr(p.scholarship),
              placement: asStr(p.placement),
            };
          });

        const facilities = asList(inst.facilities)
          .map((f) => asStr(f.title))
          .filter((x): x is string => Boolean(x));

        const rankings = asList(inst.rankings)
          .map((r) => {
            const deg = (r.degree ?? {}) as Loose;
            const rankNum = Number(r.rank);
            if (!Number.isFinite(rankNum) || rankNum <= 0) return null;
            return {
              rank: rankNum,
              label: asStr(deg.short_name) ?? asStr(deg.title) ?? "Overall",
            };
          })
          .filter((x): x is { rank: number; label: string } => Boolean(x))
          .sort((a, b) => a.rank - b.rank)
          .slice(0, 4);

        const phones = asList(inst.contacts)
          .map((c) => asStr(c.contact_number))
          .filter((x): x is string => Boolean(x))
          .slice(0, 2);

        return {
          id: inst.id,
          slug: inst.slug,
          name: inst.name,
          href: `${instHref(inst.levels)}/${inst.slug}`,
          levels: inst.levels,
          instituteType: inst.instituteType,
          isVerified: inst.isVerified,
          district: inst.district,
          city: inst.city,
          featuredImg: inst.featuredImg,
          logo: resolveInstitutionLogo(inst.slug, inst.logo),
          websiteUrl: inst.websiteUrl,
          brochure: inst.brochure,
          degrees,
          universities,
          programs,
          facilities,
          rankings,
          phones,
          profileScore: saraScore({
            degreeCount: degrees.length,
            universityCount: universities.length,
            feeCount: programs.filter((p) => p.fee && /\d/.test(p.fee)).length,
            facilityCount: facilities.length,
            hasContact: Boolean(inst.websiteUrl) || phones.length > 0,
            locationParts: (inst.city?.trim() ? 1 : 0) + (inst.district?.trim() ? 1 : 0),
          }),
          verifiedScore: scoreRow?.overallScore ?? null,
          verifiedCriteriaCount: scoreRow?.verifiedCriteriaCount ?? 0,
        };
      }),
    );

    return Response.json({ items: detailed });
  } catch (err) {
    console.error("compare api failed", err);
    return Response.json({ error: "Comparison data unavailable" }, { status: 500 });
  }
}
