import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Header } from "@/components/client";
import { JsonLd } from "@/components/json-ld";
import { BackToTop, ScrollProgress } from "@/components/motion";
import { CompareDock, StudentProvider } from "@/components/student-context";
import { Footer } from "@/components/ui";
import {
  getCmsPage,
  getConsultancy,
  getDegree,
  getDiscipline,
  getExam,
  getExamPaper,
  getInstitution,
  getProgram,
  getScholarship,
  getShortCourse,
  getSiteConfig,
  getStudyNote,
  getUniversity,
  getVacancy,
  popularSearches,
} from "@/lib/queries";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { LEGAL_PAGES, LIST_PAGES, RETIRED_SECTIONS, SITE, STATIC_PAGES, TOOL_PAGES, imageSrc } from "@/lib/site";
import Link from "@/shims/next-link";
import type { Metadata } from "@/shims/next";
import {
  NotFoundError,
  RedirectError,
  RouterProvider,
  usePathname,
  useRouter,
  useRouteVersion,
  useSearchParams,
} from "@/shims/next-navigation";

import Template from "@/pages/template";
import NotFound from "@/pages/not-found";
import Loading from "@/pages/loading";
import { DraftRibbon } from "@/components/draft-ribbon";
import { NoticeBar } from "@/components/notice-bar";
import { loadCatalogue } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";
import { useDataVersion } from "@/lib/site-data";
import { AdSlot } from "@/components/ads";

// The admin is a separate download, so visitors never load it.
const AdminConsole = lazy(() => import("@/components/admin/AdminConsole"));

type SP = Record<string, string | string[] | undefined>;

function toSearchRecord(sp: URLSearchParams): SP {
  const out: SP = {};
  for (const [k, v] of sp.entries()) {
    const prev = out[k];
    if (prev === undefined) out[k] = v;
    else if (Array.isArray(prev)) prev.push(v);
    else out[k] = [prev, v];
  }
  return out;
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function formatTitle(meta: Metadata | null | undefined): string {
  const t = meta?.title;
  if (!t) return SITE.title;
  if (typeof t === "string") return /\| SARAS$/.test(t) ? t : `${t} | SARAS`;
  if (t.absolute) return t.absolute;
  if (t.default) return t.default;
  return SITE.title;
}

function safeDecode(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return null;
}

type BoundaryState = { kind: "ok" } | { kind: "not-found" } | { kind: "redirect"; url: string } | { kind: "error" };

class RouteBoundary extends Component<{ resetKey: string; children: ReactNode }, BoundaryState> {
  state: BoundaryState = { kind: "ok" };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    if (error instanceof NotFoundError) return { kind: "not-found" };
    if (error instanceof RedirectError) return { kind: "redirect", url: error.url };
    return { kind: "error" };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.kind !== "ok") {
      this.setState({ kind: "ok" });
    }
  }

  render() {
    if (this.state.kind === "not-found") return <NotFound />;
    if (this.state.kind === "redirect") return <Redirect to={this.state.url} />;
    if (this.state.kind === "error") {
      return (
        <section className="flex min-h-[60vh] items-center bg-white">
          <div className="container py-16 text-center">
            <p className="eyebrow">Something went wrong</p>
            <h1 className="font-display mx-auto mt-3 max-w-xl text-[2rem] font-semibold tracking-[-0.03em] text-[#16181d]">
              This page could not be displayed.
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[15px] text-[#6e7178]">
              Try reloading the page or returning to the SARAS homepage.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" onClick={() => this.setState({ kind: "ok" })} className="btn btn-primary">
                Try again
              </button>
              <Link href="/" className="btn btn-secondary">
                Back home
              </Link>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

export async function resolveRoute(pathname: string, sp: SP): Promise<{ node: ReactNode; meta?: Metadata | null }> {
  if (pathname === "/") {
    const page = await import("@/pages/home");
    return { node: <page.default />, meta: page.generateMetadata() };
  }

  const segments = pathname.split("/").filter(Boolean).map(safeDecode);
  const [section, slug] = segments;

  if (!section || RETIRED_SECTIONS.has(section) || segments.length > 2) {
    return { node: <NotFound />, meta: { title: "Not found" } };
  }

  if (segments.length === 1) {
    switch (section) {
      case "institution": // The old sign-in page. Institutions now send a request instead.
        return { node: <Redirect to="/register-institution" />, meta: { title: "For institutions" } };
      case "register-institution": {
        const page = await import("@/pages/register-institution");
        return {
          node: <page.default key={first(sp.type) ?? "new"} initialType={first(sp.type)} initialTab={first(sp.tab)} />,
          meta: { title: TOOL_PAGES["register-institution"].title, description: TOOL_PAGES["register-institution"].description, alternates: { canonical: "/register-institution" } },
        };
      }
      case "admission": {
        // The calendar is its own page; the heading comes from the shared list-page rules.
        const [page, shared] = await Promise.all([import("@/pages/admission"), import("@/pages/section")]);
        return { node: <page.default />, meta: shared.generateMetadata({ params: { section } }) };
      }
      case "brand": {
        const page = await import("@/pages/brand");
        return { node: <page.default />, meta: page.metadata };
      }
      case "compare": {
        const page = await import("@/pages/compare");
        return { node: <page.default searchParams={{ slugs: first(sp.slugs) }} />, meta: page.metadata };
      }
      case "early-childhood": {
        const page = await import("@/pages/early-childhood");
        return { node: <page.default searchParams={sp} />, meta: page.metadata };
      }
      case "jobs": {
        const page = await import("@/pages/jobs");
        return { node: <page.default />, meta: page.metadata };
      }
      case "match": {
        const page = await import("@/pages/match");
        return { node: <page.default />, meta: page.metadata };
      }
      case "notes": {
        const page = await import("@/pages/notes");
        return { node: <page.default searchParams={sp} />, meta: page.metadata };
      }
      case "past-papers": {
        const page = await import("@/pages/past-papers");
        return { node: <page.default searchParams={sp} />, meta: page.metadata };
      }
      case "search": {
        const page = await import("@/pages/search");
        return { node: <page.default searchParams={sp} />, meta: page.metadata };
      }
      case "shortlist": {
        const page = await import("@/pages/shortlist");
        return { node: <page.default />, meta: page.metadata };
      }
      case "tools": {
        const page = await import("@/pages/tools");
        const tab = first(sp.tab);
        return { node: <page.default key={tab ?? "gpa"} searchParams={{ tab }} />, meta: page.metadata };
      }
      default: {
        if (!(section in LIST_PAGES) && !(section in STATIC_PAGES) && !(section in LEGAL_PAGES)) {
          return { node: <NotFound />, meta: { title: "Page not found" } };
        }
        const page = await import("@/pages/section");
        return {
          node: <page.default params={{ section }} searchParams={sp} />,
          meta: page.generateMetadata({ params: { section } }),
        };
      }
    }
  }

  // Two-segment detail routes (matches the slug guard in the old proxy)
  switch (section) {
    case "notes":
      if (!getStudyNote(slug)) return { node: <NotFound />, meta: { title: "Note not found" } };
      {
        const page = await import("@/pages/note-detail");
        return { node: <page.default params={{ slug }} />, meta: page.generateMetadata({ params: { slug } }) };
      }
    case "past-papers":
      if (!getExamPaper(slug)) return { node: <NotFound />, meta: { title: "Paper not found" } };
      {
        const page = await import("@/pages/past-paper-detail");
        return { node: <page.default params={{ slug }} />, meta: page.generateMetadata({ params: { slug } }) };
      }
    case "p":
      if (!getCmsPage(slug)) return { node: <NotFound />, meta: { title: "Page not found" } };
      {
        const page = await import("@/pages/cms-page");
        return { node: <page.default params={{ slug }} />, meta: page.generateMetadata({ params: { slug } }) };
      }
    default: {
      const exists =
        section === "colleges" || section === "schools"
          ? Boolean(getInstitution(slug, section === "schools" ? "School" : "College"))
          : section === "universities"
            ? Boolean(getUniversity(slug))
            : section === "degree"
              ? Boolean(getDegree(slug))
              : section === "disciplines"
                ? Boolean(getDiscipline(slug))
                : section === "programs"
                  ? Boolean(getProgram(slug))
                  : section === "scholarship"
                    ? Boolean(getScholarship(slug))
                    : section === "consultancy"
                      ? Boolean(getConsultancy(slug))
                      : section === "short-term-courses"
                        ? Boolean(getShortCourse(slug))
                        : section === "exams"
                          ? Boolean(getExam(slug))
                          : section === "vacancies"
                            ? Boolean(getVacancy(slug))
                            : false;
      if (!exists) return { node: <NotFound />, meta: { title: "Not found" } };
      const page = await import("@/pages/section-detail");
      return {
        node: <page.default params={{ section, slug }} />,
        meta: page.generateMetadata({ params: { section, slug } }),
      };
    }
  }
}

/** Shown when a page file cannot be downloaded, so nobody faces a blank screen. */
function LoadFailed({ retry }: { retry: () => void }) {
  return (
    <section className="flex min-h-[60vh] items-center bg-white">
      <div className="container py-16 text-center">
        <p className="eyebrow">Connection</p>
        <h1 className="font-display mx-auto mt-3 max-w-xl text-[2rem] font-semibold tracking-[-0.03em] text-[#16181d]">This page could not be loaded.</h1>
        <p className="mx-auto mt-3 max-w-md text-[15px] text-[#6e7178]">Check your connection and try again. The rest of the website is still here.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={retry} className="btn btn-primary">Try again</button>
          <Link href="/" className="btn btn-secondary">Back home</Link>
        </div>
      </div>
    </section>
  );
}

function pageKeyFor(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  if (!first) return "home";
  if (first === "top-colleges" || first === "suggested-colleges") return "colleges";
  const known = ["colleges", "schools", "universities", "degree", "scholarship", "consultancy", "jobs", "notes", "past-papers", "early-childhood"];
  return known.includes(first) ? first : "general";
}

function RootShell() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const version = useRouteVersion();
  const dataChanges = useDataVersion();

  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const waiting = SERVER_MODE && !isAdmin && dataChanges === 0;
  useEffect(() => {
    if (waiting) void loadCatalogue().catch(() => window.location.reload());
  }, [waiting]);
  const config = getSiteConfig();
  const popular = popularSearches();
  const sp = useMemo(() => toSearchRecord(searchParams), [searchParams]);
  const [route, setRoute] = useState<{ node: ReactNode; meta?: Metadata | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (isAdmin) {
      setRoute({ node: null, meta: { title: "Super Admin", robots: { index: false, follow: false } } });
      return;
    }
    let live = true;
    resolveRoute(pathname, sp).then(
      (r) => live && setRoute(r),
      () => live && setRoute({ node: <LoadFailed retry={() => setAttempt((n) => n + 1)} />, meta: null }),
    );
    return () => {
      live = false;
    };
  }, [isAdmin, pathname, sp, version, dataChanges, attempt]);
  const node = route?.node ?? null;
  const meta = route?.meta ?? null;

  // Route internal /... links rendered inside SafeHtml (.prose-saras) via the hash router.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.(".prose-saras a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== "_self")) return;
      const href = anchor.getAttribute("href") ?? "";
      if (href.startsWith("/") && !href.startsWith("//") && !/\.(pdf|svg|png|jpe?g|webp)$/i.test(href)) {
        e.preventDefault();
        router.push(href);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);

  useEffect(() => {
    const title = formatTitle(meta);
    document.title = title;
    const desc = meta?.description || SITE.description;
    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.querySelector(selector);
      if (el && typeof el.setAttribute === "function") el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', "content", desc);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", desc);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", desc);
    const rawCanon = meta?.alternates?.canonical;
    const canonUrl =
      typeof rawCanon === "string"
        ? rawCanon.startsWith("http")
          ? rawCanon
          : `${SITE.url}${rawCanon === "/" ? "" : rawCanon}`
        : `${SITE.url}${pathname === "/" ? "" : pathname}`;
    if (!isAdmin) {
      setMeta('link[rel="canonical"]', "href", canonUrl);
      setMeta('meta[property="og:url"]', "content", canonUrl);
    }
    const robots = meta?.robots;
    const robotsStr = isAdmin
      ? "noindex, nofollow"
      : typeof robots === "string"
        ? robots
        : robots && typeof robots === "object"
          ? `${robots.index === false ? "noindex" : "index"}, ${robots.follow === false ? "nofollow" : "follow"}`
          : "index, follow";
    setMeta('meta[name="robots"]', "content", robotsStr);
  }, [meta, pathname, isAdmin]);

  useEffect(() => {
    const root = document.documentElement;
    const accent = config.brand_accent?.trim();
    if (accent && /^#[0-9a-f]{6}$/i.test(accent)) {
      root.style.setProperty("--accent", accent);
      root.style.setProperty("--accent-hover", accent);
    } else {
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-hover");
    }
    if (config.brand_heading_font === "serif") root.dataset.brandFont = "serif";
    else delete root.dataset.brandFont;
    const favicon = config.brand_favicon?.trim();
    const faviconHref = (favicon && imageSrc(favicon)) || (imageSrc("/favicon.svg") ?? "/favicon.svg");
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => {
      el.href = faviconHref;
    });
  }, [config.brand_accent, config.brand_heading_font, config.brand_favicon]);

  const routeKey = `${pathname}?${searchParams.toString()}#${version}`;

  if (waiting) return <div className="min-h-screen" aria-busy="true" />;

  if (isAdmin) {
    return (
      <RouteBoundary resetKey={routeKey}>
        <Suspense fallback={<div className="min-h-screen bg-[#f5f4f0]" />}>
          <AdminConsole />
        </Suspense>
      </RouteBoundary>
    );
  }

  const pageKey = pageKeyFor(pathname);

  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
          document.getElementById("main")?.scrollIntoView();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[999] focus:rounded-full focus:bg-[#1d1d1f] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <StudentProvider>
        <JsonLd data={[organizationJsonLd(config), websiteJsonLd()]} />
        <ScrollProgress />
        <Header popular={popular} />
        <NoticeBar config={config} />
        <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">
          <RouteBoundary resetKey={routeKey}>
            <Template key={pathname}>{node ?? <Loading />}</Template>
          </RouteBoundary>
        </main>
        <AdSlot page={pageKey} position="page-banner" />
        <Footer config={config} />
        <CompareDock />
        <BackToTop />
        <DraftRibbon wanted={first(sp.preview) === "1"} />
      </StudentProvider>
    </>
  );
}

export function App() {
  return (
    <RouterProvider>
      <RootShell />
    </RouterProvider>
  );
}

export default App;
