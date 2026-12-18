// Client-side handlers matching the exact Next.js API routes in src/app/api/*:
//  - GET  /api/search?q=...
//  - POST /api/contact
//  - GET  /api/compare?q=... | ?slugs=...
//  - GET  /api/match?...
//  - GET  /api/health
// Also degrades any unexpectedly failed /images/* asset gracefully to its container's
// background surface instead of showing a broken-image icon.
import { store } from "@/db/store";
import { addEnquiry } from "@/lib/admin-store";
import { saraScore } from "@/lib/copy";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { isRecommendationEligible, searchAll } from "@/lib/queries";
import { instHref } from "@/lib/site";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Loose = Record<string, unknown>;
const asList = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const asStr = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function handleSearch(url: URL): Response {
  const q = url.searchParams.get("q") ?? "";
  if (q.length > 100) return json({ error: "Query too long" }, 400);
  return json(searchAll(q));
}

const RATE_KEY = "saras:contact:rate:v1";
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const RATE_GAP_MS = 3000;

function checkRateLimit(): string | null {
  try {
    const now = Date.now();
    const raw = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(RATE_KEY) : null;
    const stamps = (raw ? (JSON.parse(raw) as number[]) : []).filter((t) => typeof t === "number" && now - t < RATE_WINDOW_MS);
    if (stamps.length > 0 && now - stamps[stamps.length - 1] < RATE_GAP_MS) {
      return "Please wait a few seconds before sending another message.";
    }
    if (stamps.length >= RATE_MAX) {
      return "You have reached the submission limit for this session. Please try again in a few minutes.";
    }
    stamps.push(now);
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(RATE_KEY, JSON.stringify(stamps));
  } catch {
    /* ignore storage errors */
  }
  return null;
}

async function handleContact(init?: RequestInit): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const raw = typeof init?.body === "string" ? init.body : "";
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "Invalid JSON body" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  // Silent honeypot spam trap (production must enforce server-side rate limiting & spam checks).
  if (clean(body.website_hp, 120)) {
    return json({ ok: true, message: "Thanks! We will get back to you soon." }, 201);
  }

  const name = clean(body.name, 120);
  const email = clean(body.email, 160);
  const phone = clean(body.phone, 40);
  const subject = clean(body.subject, 160) || "General enquiry";
  const message = clean(body.message, 4000);
  const organizationName = clean(body.organizationName, 160) || undefined;
  const kindRaw = clean(body.kind, 32);
  const kind = (["general", "institution", "job", "newsletter", "correction", "complaint"].includes(kindRaw) ? kindRaw : "general") as
    | "general"
    | "institution"
    | "job"
    | "newsletter"
    | "correction"
    | "complaint";

  if (!name || !message) return json({ error: "Name and message are required." }, 400);
  if (!EMAIL.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (body.consent !== true) {
    return json({ error: "Please confirm that you agree to the Privacy Policy before submitting." }, 400);
  }
  const limited = checkRateLimit();
  if (limited) return json({ error: limited }, 429);

  const saved = addEnquiry({ name, email, phone, subject, message, kind, organizationName, consentAt: new Date().toISOString() });
  if (!saved.ok) return json({ error: saved.error ?? "Your message could not be saved. Please try again." }, 503);
  return json({ ok: true, message: "Thanks! We will get back to you soon." }, 201);
}

function handleCompare(url: URL): Response {
  const q = (url.searchParams.get("q") ?? "").trim();
  const rawSlugs = (url.searchParams.get("slugs") ?? "").trim();
  if (q) {
    if (q.length > 100) return json({ error: "Query too long" }, 400);
    const term = q.toLowerCase();
    const rows = store.institutions
      .filter((r) => isRecommendationEligible(r, "College") && [r.name, r.district, r.city].some((v) => (v ?? "").toLowerCase().includes(term)))
      .slice(0, 8);
    return json({
      suggestions: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        district: r.district,
        city: r.city,
        instituteType: r.instituteType,
        levels: r.levels,
        featuredImg: r.featuredImg,
        isVerified: r.isVerified,
        logo: resolveInstitutionLogo(r.slug, r.logo),
        href: `${instHref(r.levels)}/${r.slug}`,
      })),
    });
  }
  if (!rawSlugs) return json({ items: [] });
  const slugs = [...new Set(rawSlugs.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 3);
  const items = slugs
    .map((sl) => store.institutions.find((r) => r.slug === sl))
    .filter((r): r is NonNullable<typeof r> => Boolean(r) && isRecommendationEligible(r!, "College"))
    .map((inst) => {
      const degIds = new Set(store.institutionDegrees.filter((l) => l.institutionId === inst.id).map((l) => l.degreeId));
      const uniIds = new Set(store.institutionUniversities.filter((l) => l.institutionId === inst.id).map((l) => l.universityId));
      const degrees = store.degrees
        .filter((d) => degIds.has(d.id))
        .map((d) => ({ id: d.id, title: d.title, shortName: d.shortName, slug: d.slug }));
      const universities = store.universities
        .filter((u) => uniIds.has(u.id))
        .map((u) => ({ id: u.id, fullname: u.fullname, slug: u.slug, qsRanking: u.qsRanking }));
      const scoreRow = store.institutionScores.find((r) => r.entityType === "institution" && r.entityId === inst.id);
      const allPrograms = asList(inst.programs);
      const programs = allPrograms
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
        verificationStatus: inst.verificationStatus,
        scholarship: inst.scholarship,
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
        rankings: [],
        phones,
        profileScore: saraScore({
          degreeCount: degrees.length,
          universityCount: universities.length,
          feeCount: allPrograms.filter((p) => typeof p.fee === "string" && /\d/.test(p.fee)).length,
          facilityCount: facilities.length,
          hasContact: Boolean(inst.websiteUrl) || phones.length > 0,
          locationParts: (inst.city?.trim() ? 1 : 0) + (inst.district?.trim() ? 1 : 0),
        }),
        verifiedScore: scoreRow?.overallScore ?? null,
        verifiedCriteriaCount: scoreRow?.verifiedCriteriaCount ?? 0,
      };
    });
  return json({ items });
}

function handleMatch(url: URL): Response {
  const level = url.searchParams.get("level") ?? "bachelor";
  const disciplineId = Number(url.searchParams.get("discipline") ?? "");
  const location = url.searchParams.get("location") ?? "any";
  const type = url.searchParams.get("type") ?? "any";
  const priority = url.searchParams.get("priority") ?? "ranked";
  const valley = new Set(["Kathmandu", "Lalitpur", "Bhaktapur"]);
  const disciplineDegrees = new Set(
    store.degreeDisciplines.filter((row) => row.disciplineId === disciplineId).map((row) => row.degreeId),
  );

  const matches = store.institutions
    .map((inst) => {
      const degreeIds = store.institutionDegrees.filter((row) => row.institutionId === inst.id).map((row) => row.degreeId);
      const allDegrees = store.degrees.filter((degree) => degreeIds.includes(degree.id));
      const relevantDegrees = level === "master"
        ? allDegrees.filter((degree) => /^Master/i.test(degree.title))
        : level === "bachelor"
          ? allDegrees.filter((degree) => !/^Master/i.test(degree.title))
          : [];
      const fieldDegrees = disciplineId
        ? relevantDegrees.filter((degree) => disciplineDegrees.has(degree.id))
        : relevantDegrees;
      const university = store.universities.find((row) =>
        store.institutionUniversities.some((link) => link.institutionId === inst.id && link.universityId === row.id),
      );
      const programs = asList(inst.programs);
      const facilities = asList(inst.facilities);
      const phones = asList(inst.contacts);
      const profileScore = saraScore({
        degreeCount: allDegrees.length,
        universityCount: university ? 1 : 0,
        feeCount: programs.filter((program) => typeof program.fee === "string" && /\d/.test(program.fee)).length,
        facilityCount: facilities.length,
        hasContact: Boolean(inst.websiteUrl) || phones.length > 0,
        locationParts: (inst.city ? 1 : 0) + (inst.district ? 1 : 0),
      });
      if (!isRecommendationEligible(inst)) return null;
      const scoreRow = store.institutionScores.find((row) => row.entityType === "institution" && row.entityId === inst.id);
      const hasVerifiedScore = Boolean(scoreRow && scoreRow.overallScore !== null && scoreRow.verifiedCriteriaCount > 0);
      const priorityScore = priority === "programs"
        ? Math.min(100, (level === "school" ? programs.length : allDegrees.length) * 18)
        : priority === "scholarship"
          ? (inst.scholarship ? 100 : profileScore * 0.6)
          : priority === "verified"
            ? Math.min(100, profileScore + (inst.isVerified ? 35 : 0))
            : hasVerifiedScore
              ? 100 + (scoreRow!.overallScore as number)
              : profileScore + (inst.isVerified ? 15 : 0);
      const normalizedScore = Math.min(100, hasVerifiedScore && priority === "ranked" ? (scoreRow!.overallScore as number) : priorityScore);
      const inValley = valley.has(inst.district ?? "");
      const earlyOnly =
        inst.schoolCategories.length > 0 &&
        inst.schoolCategories.every((c) => /playgroup|nursery|kindergarten|pre-primary|montessori/i.test(c));
      const eligible =
        (level === "school"
          ? inst.levels.includes("School") && !earlyOnly
          : inst.levels.includes("College") && fieldDegrees.length > 0) &&
        (location === "any" || (location === "valley" ? inValley : !inValley)) &&
        (type === "any" || inst.instituteType === type);
      if (!eligible) return null;

      const discipline = store.disciplines.find((row) => row.id === disciplineId);
      const firstNumericFee = programs.map((p) => asStr(p.fee)).find((f) => f && /\d/.test(f)) ?? null;
      const reasons = [
        level === "school"
          ? "Offers a secondary / +2 school pathway"
          : `Lists ${fieldDegrees.map((degree) => degree.shortName || degree.title).slice(0, 3).join(", ")}${discipline ? ` in ${discipline.title}` : ""}`,
        location === "any" ? `Located in ${inst.district ?? "Nepal"}` : location === "valley" ? "Inside Kathmandu Valley" : "Outside Kathmandu Valley",
        inst.isVerified ? "Verified by the Super Admin" : "Starter profile: verification still pending",
      ];
      const matchPercent = Math.min(98, Math.round(58 + normalizedScore * 0.32 + (inst.isVerified ? 4 : 0)));
      return {
        id: inst.id,
        slug: inst.slug,
        name: inst.name,
        levels: inst.levels,
        href: `${instHref(inst.levels)}/${inst.slug}`,
        matchPercent,
        district: inst.district,
        city: inst.city,
        instituteType: inst.instituteType,
        isVerified: inst.isVerified,
        featuredImg: inst.featuredImg,
        logo: resolveInstitutionLogo(inst.slug, inst.logo),
        university: university?.fullname ?? null,
        degrees: (level === "school" ? asList(inst.programs).map((program) => asStr(program.title)).filter(Boolean) : fieldDegrees.map((degree) => degree.shortName || degree.title)).slice(0, 5),
        feeHint: firstNumericFee,
        verifiedScore: scoreRow?.overallScore ?? null,
        verifiedCriteriaCount: scoreRow?.verifiedCriteriaCount ?? 0,
        reasons,
        _sort: priorityScore,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b._sort - a._sort || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map(({ _sort, ...row }) => row);

  return json({ matches });
}

let installed = false;

export function installRuntimeShims() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (raw.startsWith("/api/")) {
      const url = new URL(raw, "https://saras.local");
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.pathname === "/api/search" && method === "GET") return handleSearch(url);
      if (url.pathname === "/api/contact" && method === "POST") return handleContact(init);
      if (url.pathname === "/api/compare" && method === "GET") return handleCompare(url);
      if (url.pathname === "/api/match" && method === "GET") return handleMatch(url);
      if (url.pathname === "/api/health" && method === "GET") return json({ ok: true });
      if (url.pathname === "/api/reviews" || url.pathname.startsWith("/api/reviews/")) {
        return json({ error: "Public reviews have been removed." }, 404);
      }
      return json({ error: "Not found" }, 404);
    }
    return nativeFetch(input, init);
  };

  // Degrade missing editorial JPGs (not committed in the repo's public/images/)
  // cleanly to the component's own background/gradient surface while keeping
  // intrinsic aspect-ratio box dimensions intact.
  window.addEventListener(
    "error",
    (ev) => {
      const target = ev.target;
      if (target instanceof HTMLImageElement) {
        const src = target.getAttribute("src") ?? "";
        if (src.startsWith("/images/") && /\.(jpe?g|png|webp)$/i.test(src)) {
          target.style.visibility = "hidden";
        }
      }
    },
    true,
  );
}
