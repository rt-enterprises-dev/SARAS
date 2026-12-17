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
import { LEGAL_PAGES, LIST_PAGES, RETIRED_SECTIONS, SITE, STATIC_PAGES } from "@/lib/site";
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

type BoundaryState = { kind: "ok" } | { kind: "not-found" } | { kind: "redirect"; url: string };

class RouteBoundary extends Component<{ resetKey: string; children: ReactNode }, BoundaryState> {
  state: BoundaryState = { kind: "ok" };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    if (error instanceof NotFoundError) return { kind: "not-found" };
    if (error instanceof RedirectError) return { kind: "redirect", url: error.url };
    throw error;
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.kind !== "ok") {
      this.setState({ kind: "ok" });
    }
  }

  render() {
    if (this.state.kind === "not-found") return <NotFound />;
    if (this.state.kind === "redirect") return <Redirect to={this.state.url} />;
    return this.props.children;
  }
}

function resolveRoute(pathname: string, sp: SP): { node: ReactNode; meta?: Metadata | null } {
  if (pathname === "/") {
    return { node: <HomePage />, meta: homeMeta() };
  }

  const segments = pathname.split("/").filter(Boolean).map(safeDecode);
  const [section, slug] = segments;

  if (!section || RETIRED_SECTIONS.has(section) || segments.length > 2) {
    return { node: <NotFound />, meta: { title: "Not found" } };
  }

  if (segments.length === 1) {
    switch (section) {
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
          ? Boolean(getInstitution(slug))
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

  const config = getSiteConfig();
  const popular = popularSearches();
  const sp = useMemo(() => toSearchRecord(searchParams), [searchParams]);
  const { node, meta } = useMemo(() => resolveRoute(pathname, sp), [pathname, sp, version, adminVersion]);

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
    document.title = formatTitle(meta);
    if (meta?.description) {
      const el = document.querySelector('meta[name="description"]');
      if (el) el.setAttribute("content", meta.description);
    }
  }, [meta]);

  const routeKey = `${pathname}?${searchParams.toString()}#${version}`;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <AdminConsole />;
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
        <main id="main" className="min-h-[60vh]">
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
