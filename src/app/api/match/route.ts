import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { instHref } from "@/lib/site";

export const dynamic = "force-dynamic";

const VALLEY = new Set(["kathmandu", "lalitpur", "bhaktapur", "kayhmandu"]);
const asList = (v: unknown) => (Array.isArray(v) ? v : []);

// GET /api/match?level=bachelor|master|school&discipline=4&location=valley|outside|any&type=Private|Public|any&priority=ranked|programs|verified|scholarship
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const level = (sp.get("level") ?? "bachelor").toLowerCase();
  const disciplineId = Number.parseInt(sp.get("discipline") ?? "", 10);
  const hasDiscipline = Number.isFinite(disciplineId) && disciplineId > 0;
  const location = (sp.get("location") ?? "any").toLowerCase();
  const type = sp.get("type") ?? "any";
  const priority = (sp.get("priority") ?? "ranked").toLowerCase();

  try {
    const targetLevel = level === "school" ? "School" : "College";

    const [insts, allInstDegrees, allDegrees, allDegDiscs, allUnis, allInstUnis, scoreRows] = await Promise.all([
      db
        .select({
          id: s.institutions.id,
          slug: s.institutions.slug,
          name: s.institutions.name,
          levels: s.institutions.levels,
          instituteType: s.institutions.instituteType,
          district: s.institutions.district,
          city: s.institutions.city,
          featuredImg: s.institutions.featuredImg,
          logo: s.institutions.logo,
          description: s.institutions.description,
          isVerified: s.institutions.isVerified,
          orderNo: s.institutions.orderNo,
          rankings: s.institutions.rankings,
          programs: s.institutions.programs,
          scholarship: s.institutions.scholarship,
          facilities: s.institutions.facilities,
        })
        .from(s.institutions)
        .where(sql`${s.institutions.levels} @> ${JSON.stringify([targetLevel])}::jsonb`)
        .orderBy(asc(s.institutions.orderNo), asc(s.institutions.name)),
      db.select().from(s.institutionDegrees),
      db.select({ id: s.degrees.id, title: s.degrees.title, shortName: s.degrees.shortName }).from(s.degrees),
      hasDiscipline
        ? db
            .select({ degreeId: s.degreeDisciplines.degreeId })
            .from(s.degreeDisciplines)
            .where(eq(s.degreeDisciplines.disciplineId, disciplineId))
        : Promise.resolve([]),
      db.select({ id: s.universities.id, fullname: s.universities.fullname }).from(s.universities),
      db.select().from(s.institutionUniversities),
      db
        .select({
          entityId: s.institutionScores.entityId,
          overallScore: s.institutionScores.overallScore,
          verifiedCriteriaCount: s.institutionScores.verifiedCriteriaCount,
        })
        .from(s.institutionScores)
        .where(eq(s.institutionScores.entityType, "institution")),
    ]);

    const degreeById = new Map(allDegrees.map((d) => [d.id, d]));
    const uniById = new Map(allUnis.map((u) => [u.id, u.fullname]));
    const scoreById = new Map(
      scoreRows.map((r) => [r.entityId, { overall: r.overallScore, verifiedCount: r.verifiedCriteriaCount }]),
    );
    const wantedDegrees = new Set(allDegDiscs.map((d) => d.degreeId));

    const degreesForInst = new Map<number, { id: number; title: string; shortName: string | null }[]>();
    for (const link of allInstDegrees) {
      const deg = degreeById.get(link.degreeId);
      if (!deg) continue;
      const bucket = degreesForInst.get(link.institutionId) ?? [];
      bucket.push(deg);
      degreesForInst.set(link.institutionId, bucket);
    }

    const unisForInst = new Map<number, string[]>();
    for (const link of allInstUnis) {
      const u = uniById.get(link.universityId);
      if (!u) continue;
      const bucket = unisForInst.get(link.institutionId) ?? [];
      bucket.push(u);
      unisForInst.set(link.institutionId, bucket);
    }

    let discTitle = "";
    if (hasDiscipline) {
      const [dRow] = await db.select({ title: s.disciplines.title }).from(s.disciplines).where(inArray(s.disciplines.id, [disciplineId])).limit(1);
      discTitle = dRow?.title ?? "";
    }

    const scored = insts.map((inst) => {
      let score = 48;
      const reasons: string[] = [];
      const instDegs = degreesForInst.get(inst.id) ?? [];
      const instUnis = unisForInst.get(inst.id) ?? [];
      const progList = asList(inst.programs) as Record<string, unknown>[];
      const rankList = asList(inst.rankings) as { rank?: unknown }[];

      // 1. Discipline match (only for colleges; schools teach +2 streams)
      if (targetLevel === "College" && hasDiscipline) {
        const matched = instDegs.filter((d) => wantedDegrees.has(d.id));
        if (matched.length > 0) {
          score += 24 + Math.min(8, matched.length * 3);
          const labels = matched
            .slice(0, 2)
            .map((d) => d.shortName || d.title)
            .join(", ");
          reasons.push(`Offers ${labels}`);
        } else {
          score -= 22;
        }
      }

      // 2. Bachelor vs Master degree filter
      if (level === "master") {
        const hasMaster = instDegs.some((d) => /\b(mba|mbs|msc|mca|mhm|master|ma|me|mph|llm|em|pgd)\b/i.test(`${d.shortName ?? ""} ${d.title}`));
        if (hasMaster) {
          score += 18;
          reasons.push("Postgraduate program available");
        } else {
          score -= 26;
        }
      } else if (level === "bachelor" && instDegs.length > 0) {
        const hasBach = instDegs.some((d) => /\b(bachelor|bba|bca|bit|bhm|bbs|bbm|bsc|be|mbbs|bds|ballb|basw|b\.tech)\b/i.test(`${d.shortName ?? ""} ${d.title}`));
        if (hasBach) score += 8;
      } else if (level === "school") {
        score += 14;
        reasons.push("School / +2 institution");
      }

      // 3. Location preference
      const dist = (inst.district ?? "").trim().toLowerCase();
      if (location === "valley") {
        if (VALLEY.has(dist)) {
          score += 12;
          reasons.push(`Located in ${inst.district === "Kayhmandu" ? "Kathmandu" : inst.district}`);
        } else if (dist) {
          score -= 12;
        }
      } else if (location === "outside") {
        if (dist && !VALLEY.has(dist)) {
          score += 14;
          reasons.push(`Located in ${inst.district}`);
        } else {
          score -= 10;
        }
      } else if (inst.district) {
        reasons.push(inst.district === "Kayhmandu" ? "Kathmandu" : inst.district);
      }

      // 4. Institute type
      if (type === "Private" || type === "Public") {
        if (inst.instituteType === type) {
          score += 10;
          reasons.push(`${type} institution`);
        } else {
          score -= 14;
        }
      }

      // 5. Priority boost
      const validRanks = rankList.map((r) => Number(r.rank)).filter((n) => Number.isFinite(n) && n > 0);
      const topRank = validRanks.length ? Math.min(...validRanks) : null;
      const hasScholarshipInfo = Boolean(inst.scholarship) || progList.some((p) => typeof p.scholarship === "string" && p.scholarship.trim().length > 4);

      if (priority === "ranked") {
        if (topRank !== null && topRank <= 10) {
          score += 12;
          reasons.push(`Ranked #${topRank}`);
        } else if (inst.orderNo !== null && inst.orderNo <= 15) {
          score += 9;
          reasons.push("Editor's top pick");
        }
      } else if (priority === "verified") {
        if (inst.isVerified) {
          score += 12;
          reasons.push("Verified profile");
        }
      } else if (priority === "programs") {
        if (instDegs.length >= 4) {
          score += 12;
          reasons.push(`${instDegs.length} degrees offered`);
        }
      } else if (priority === "scholarship") {
        if (hasScholarshipInfo) {
          score += 12;
          reasons.push("Scholarships listed");
        }
      }

      if (inst.isVerified && !reasons.includes("Verified profile")) {
        score += 3;
      }
      if (inst.featuredImg) score += 2;

      const instScore = scoreById.get(inst.id);
      const firstFee = progList.find((p) => typeof p.fee === "string" && p.fee.trim() && !/contact/i.test(p.fee))?.fee;
      const clamped = Math.max(52, Math.min(99, Math.round(score)));

      return {
        rawScore: score,
        matchPercent: clamped,
        id: inst.id,
        slug: inst.slug,
        name: inst.name,
        levels: inst.levels,
        href: `${instHref(inst.levels)}/${inst.slug}`,
        district: inst.district === "Kayhmandu" ? "Kathmandu" : inst.district,
        city: inst.city,
        instituteType: inst.instituteType,
        isVerified: inst.isVerified,
        featuredImg: inst.featuredImg,
        logo: resolveInstitutionLogo(inst.slug, inst.logo),
        university: instUnis[0] ?? null,
        degrees: instDegs.slice(0, 4).map((d) => d.shortName || d.title),
        feeHint: typeof firstFee === "string" ? firstFee.trim() : null,
        verifiedScore: instScore?.overall ?? null,
        verifiedCriteriaCount: instScore?.verifiedCount ?? 0,
        reasons: reasons.slice(0, 3),
        disciplineTitle: discTitle || null,
      };
    });

    const top = scored.sort((a, b) => b.rawScore - a.rawScore).slice(0, 8);
    return Response.json({ matches: top });
  } catch (err) {
    console.error("match api failed", err);
    return Response.json({ error: "Match engine unavailable" }, { status: 500 });
  }
}
