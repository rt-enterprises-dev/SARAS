
import { NextResponse, type NextRequest } from "next/server";
import { Pool } from "pg";

/**
 * Status-code guard.
 *
 * Directory pages are force-dynamic, so the shell can stream before
 * a page calls notFound(). This guard helps prevent soft 404 responses.
 *
 * Every database check fails open: if the slug cache cannot be read,
 * the request proceeds and the page renders normally.
 */

const VALID_SECTIONS = new Set([
  "colleges",
  "schools",
  "universities",
  "degree",
  "disciplines",
  "programs",
  "top-colleges",
  "jobs",
  "compare",
  "match",
  "tools",
  "shortlist",
  "brand",
  "blogs",
  "news",
  "events",
  "scholarship",
  "consultancy",
  "short-term-courses",
  "exams",
  "materials",
  "watch",
  "vacancies",
  "notes",
  "past-papers",
  "early-childhood",
  "p",
  "admin",
  "login",
  "admission",
  "faqs",
  "career",
  "contact",
  "membership",
  "about-us",
  "service-pricing",
  "membership-pricing",
  "promote-college-school",
  "advertising-policy",
  "privacy-policy",
  "disclaimer",
  "search",
]);

/** Retired until SARAS publishes original material. */
const RETIRED = new Set([
  "blogs",
  "news",
  "events",
  "watch",
  "materials",
]);

/** Sections whose second path segment must match a real record. */
const DETAIL_SECTIONS = new Set([
  "notes",
  "past-papers",
  "p",
  "colleges",
  "schools",
  "universities",
  "degree",
  "disciplines",
  "programs",
  "blogs",
  "news",
  "events",
  "scholarship",
  "consultancy",
  "short-term-courses",
  "exams",
  "vacancies",
]);

const TABLE_FOR: Record<string, string> = {
  notes: "study_notes",
  "past-papers": "exam_papers",
  p: "cms_pages",
  colleges: "institutions",
  schools: "institutions",
  universities: "universities",
  degree: "degrees",
  disciplines: "disciplines",
  programs: "programs",
  blogs: "blogs",
  news: "news",
  events: "events",
  scholarship: "scholarships",
  consultancy: "consultancies",
  "short-term-courses": "short_courses",
  exams: "exams",
  vacancies: "vacancies",
};

const CACHE_TTL_MS = 60_000;

const globalForSlugs = globalThis as typeof globalThis & {
  __sarasSlugCache?: {
    at: number;
    slugs: Set<string>;
  };
  __sarasPool?: Pool;
};

async function knownSlugs(): Promise<Set<string> | null> {
  const cached = globalForSlugs.__sarasSlugCache;

  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.slugs;
  }

  const url = process.env.DATABASE_URL;

  if (!url) {
    return cached?.slugs ?? null;
  }

  try {
    globalForSlugs.__sarasPool ??= new Pool({
      connectionString: url,
      max: 2,
    });

    const tables = [...new Set(Object.values(TABLE_FOR))];

    const query = tables
      .map((table) => `SELECT slug FROM ${table}`)
      .join(" UNION ");

    const result = await globalForSlugs.__sarasPool.query<{
      slug: string;
    }>(query);

    const slugs = new Set(
      result.rows.map((row) => row.slug)
    );

    globalForSlugs.__sarasSlugCache = {
      at: Date.now(),
      slugs,
    };

    return slugs;
  } catch {
    // Fail open if the database cache cannot be read.
    return cached?.slugs ?? null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Removed public reviews.
  if (
    pathname === "/api/reviews" ||
    pathname.startsWith("/api/reviews/")
  ) {
    return NextResponse.json(
      { error: "Public reviews have been removed." },
      { status: 404 }
    );
  }

  // Admin console protection.
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    const isLogin = pathname === "/admin/login";

    const hasSession = Boolean(
      request.cookies.get("saras_admin")?.value
    );

    if (!isLogin && !hasSession) {
      const url = request.nextUrl.clone();

      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;

      return NextResponse.redirect(url);
    }

    if (isLogin && hasSession) {
      const url = request.nextUrl.clone();

      url.pathname = "/admin";
      url.search = "";

      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  // Allow homepage, Next.js resources and API routes.
  if (
    pathname === "/" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api")
  ) {
    return NextResponse.next();
  }

  // Allow static files such as sitemap.xml and robots.txt.
  if (pathname.includes(".")) {
    return NextResponse.next();
  }

  const segments = pathname.split("/").filter(Boolean);

  const [section, slug] = segments;

  if (
    !section ||
    !VALID_SECTIONS.has(section) ||
    RETIRED.has(section)
  ) {
    return notFound(request);
  }

  if (slug && DETAIL_SECTIONS.has(section)) {
    // Only a single trailing segment is a detail page.
    if (segments.length > 2) {
      return notFound(request);
    }

    const slugs = await knownSlugs();

    if (
      slugs &&
      !slugs.has(decodeURIComponent(slug))
    ) {
      return notFound(request);
    }
  }

  return NextResponse.next();
}

function notFound(request: NextRequest) {
  const url = request.nextUrl.clone();

  url.pathname = "/_not-found";
  url.search = "";

  return NextResponse.rewrite(url, {
    status: 404,
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
