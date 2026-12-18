import { Component, useEffect, useMemo, type ReactNode } from "react";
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
import { LEGAL_PAGES, LIST_PAGES, RETIRED_SECTIONS, SITE, STATIC_PAGES, imageSrc } from "@/lib/site";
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
import HomePage, { generateMetadata as homeMeta } from "@/pages/home";
import BrandPage, { metadata as brandMeta } from "@/pages/brand";
import ComparePage, { metadata as compareMeta } from "@/pages/compare";
import EarlyChildhoodPage, { metadata as earlyMeta } from "@/pages/early-childhood";
import JobsPage, { metadata as jobsMeta } from "@/pages/jobs";
import MatchPage, { metadata as matchMeta } from "@/pages/match";
import NotesPage, { metadata as notesMeta } from "@/pages/notes";
import NoteDetailPage, { generateMetadata as noteDetailMeta } from "@/pages/note-detail";
import PastPapersPage, { metadata as papersMeta } from "@/pages/past-papers";
import PaperDetailPage, { generateMetadata as paperDetailMeta } from "@/pages/past-paper-detail";
import CmsPageView, { generateMetadata as cmsPageMeta } from "@/pages/cms-page";
import SearchPage, { metadata as searchMeta } from "@/pages/search";
import ShortlistPage, { metadata as shortlistMeta } from "@/pages/shortlist";
import ToolsPage, { metadata as toolsMeta } from "@/pages/tools";
import SectionPage, { generateMetadata as sectionMeta } from "@/pages/section";
import DetailPage, { generateMetadata as detailMeta } from "@/pages/section-detail";
import PreviewProfilePage from "@/pages/preview-profile";
import InstitutionPage from "@/pages/institution";
import RegisterInstitutionPage from "@/pages/register-institution";
import { AdminConsole } from "@/components/admin/AdminConsole";
import { useAdminSync } from "@/components/admin/ui";
import { AdSlot } from "@/components/ads";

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

function formatTitle(meta: Metadata | null | undefined): string {
  const t = meta?.title;
  if (!t) return SITE.title;
  if (typeof t === "string") return `${t} | SARAS`;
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
              <a href="#/" className="btn btn-secondary">
                Back home
              </a>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function resolveRoute(pathname: string, sp: SP): { node: ReactNode; meta?: Metadata | null } {
  if (pathname === "/") {
    return { node: <HomePage preview={first(sp.preview) === "1"} />, meta: homeMeta() };
  }

  const segments = pathname.split("/").filter(Boolean).map(safeDecode);
  const [section, slug] = segments;

  if (!section || RETIRED_SECTIONS.has(section) || segments.length > 2) {
    return { node: <NotFound />, meta: { title: "Not found" } };
  }

  if (segments.length === 1) {
    switch (section) {
      case "institution":
        return { node: <InstitutionPage token={first(sp.token)} />, meta: { title: "Institution account" } };
      case "register-institution":
        return {
          node: <RegisterInstitutionPage initialTab={first(sp.tab)} />,
          meta: { title: "Register Your Institution" },
        };
      case "brand":
        return { node: <BrandPage />, meta: brandMeta };
      case "compare":
        return { node: <ComparePage searchParams={{ slugs: first(sp.slugs) }} />, meta: compareMeta };
      case "early-childhood":
        return { node: <EarlyChildhoodPage searchParams={sp} />, meta: earlyMeta };
      case "jobs":
        return { node: <JobsPage />, meta: jobsMeta };
      case "match":
        return { node: <MatchPage />, meta: matchMeta };
      case "notes":
        return { node: <NotesPage searchParams={sp} />, meta: notesMeta };
      case "past-papers":
        return { node: <PastPapersPage searchParams={sp} />, meta: papersMeta };
      case "search":
        return { node: <SearchPage searchParams={sp} />, meta: searchMeta };
      case "shortlist":
        return { node: <ShortlistPage />, meta: shortlistMeta };
      case "tools": {
        const tab = first(sp.tab);
        return { node: <ToolsPage key={tab ?? "gpa"} searchParams={{ tab }} />, meta: toolsMeta };
      }
      default:
        if (!(section in LIST_PAGES) && !(section in STATIC_PAGES) && !(section in LEGAL_PAGES)) {
          return { node: <NotFound />, meta: { title: "Page not found" } };
        }
        return {
          node: <SectionPage params={{ section }} searchParams={sp} />,
          meta: sectionMeta({ params: { section } }),
        };
    }
  }

  // Two-segment detail routes (matches src/proxy.ts slug guard)
  switch (section) {
    case "preview":
      return { node: <PreviewProfilePage slug={slug} />, meta: { title: "Profile preview" } };
    case "notes":
      return getStudyNote(slug)
        ? { node: <NoteDetailPage params={{ slug }} />, meta: noteDetailMeta({ params: { slug } }) }
        : { node: <NotFound />, meta: { title: "Note not found" } };
    case "past-papers":
      return getExamPaper(slug)
        ? { node: <PaperDetailPage params={{ slug }} />, meta: paperDetailMeta({ params: { slug } }) }
        : { node: <NotFound />, meta: { title: "Paper not found" } };
    case "p":
      return getCmsPage(slug)
        ? { node: <CmsPageView params={{ slug }} />, meta: cmsPageMeta({ params: { slug } }) }
        : { node: <NotFound />, meta: { title: "Page not found" } };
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
      return {
        node: <DetailPage params={{ section, slug }} />,
        meta: detailMeta({ params: { section, slug } }),
      };
    }
  }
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
  const adminVersion = useAdminSync();

  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const config = getSiteConfig();
  const popular = popularSearches();
  const sp = useMemo(() => toSearchRecord(searchParams), [searchParams]);
  const { node, meta } = useMemo(
    () =>
      isAdmin
        ? { node: null, meta: { title: "Super Admin", robots: { index: false, follow: false } } as Metadata }
        : resolveRoute(pathname, sp),
    [isAdmin, pathname, sp, version, adminVersion],
  );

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
    const faviconHref = favicon && /^data:image\//i.test(favicon) ? favicon : imageSrc("/favicon.svg") ?? "/favicon.svg";
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => {
      el.href = faviconHref;
    });
  }, [config.brand_accent, config.brand_heading_font, config.brand_favicon]);

  const routeKey = `${pathname}?${searchParams.toString()}#${version}`;

  if (isAdmin) {
    return (
      <RouteBoundary resetKey={routeKey}>
        <AdminConsole />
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
        <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">
          <RouteBoundary resetKey={routeKey}>
            <Template key={pathname}>{node}</Template>
          </RouteBoundary>
        </main>
        <AdSlot page={pageKey} position="page-banner" />
        <Footer config={config} />
        <CompareDock />
        <BackToTop />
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
