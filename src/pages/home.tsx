/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { Fragment, type ReactNode } from "react";
import { AdSlot } from "@/components/ads";
import { store } from "@/db/store";
import { SchoolRecommendations, SchoolsWorthALook } from "@/components/school-recommendations";
import { CourseRanking } from "@/components/course-ranking";
import { Hero } from "@/components/hero";
import { Accordion, DragRail } from "@/components/interactive";
import { JsonLd } from "@/components/json-ld";
import { ImageReveal, Reveal, ScrollScale, Stagger } from "@/components/motion";
import { NameMarquee, type MarqueeItem } from "@/components/name-marquee";
import { PracticeQuiz } from "@/components/practice-quiz";
import { SarasMark } from "@/components/saras-logo";
import { StageExplorer, type StageData } from "@/components/stage-explorer";
import { CardQuickActions } from "@/components/student-context";
import { ItemCard, SectionTitle } from "@/components/ui";
import { institutionSummary, placeLabel, publicVerificationLabel, SCORE_METHOD } from "@/lib/copy";
import {
  DEFAULT_WORKSPACE_LINKS,
  getHomeSeo,
  getLandingSections,
  type LandingSectionData,
  type StageOverride,
  type WorkspaceLinkConfig,
} from "@/lib/landing-cms";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { degreeImage, disciplineImage, inferInstitutionKind, institutionCover } from "@/lib/media";
import { collegeMarks, getHomeData, getSiteConfig, popularSearches, schoolRecommendations, topCollegesByCourse } from "@/lib/queries";
import { faqJsonLd, itemListJsonLd } from "@/lib/seo";
import { excerpt, formatDateLabel, imageSrc, instHref, parseFaq } from "@/lib/site";
import { getSession } from "@/lib/admin-store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const config = getSiteConfig();
  const seo = getHomeSeo(config);
  const ogImg = imageSrc(seo.ogImage) || "/images/hero-campus.jpg";
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      url: "/",
      siteName: "SARAS",
      title: seo.title,
      description: seo.description,
      images: [{ url: ogImg, width: 1536, height: 1024, alt: "SARAS: Education directory in Nepal" }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [ogImg],
    },
  };
}

function WorkspaceIcon({ name }: { name: WorkspaceLinkConfig["icon"] }) {
  switch (name) {
    case "briefcase":
      return (
        <>
          <rect x="3.5" y="7" width="17" height="12.5" rx="2.5" />
          <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12h17" />
        </>
      );
    case "compare":
      return <path d="M8 7h11m-3-3 3 3-3 3M16 17H5m3-3-3 3 3 3" />;
    case "compass":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="m15.2 8.8-1.9 4.6-4.5 1.8 1.9-4.6 4.5-1.8Z" />
        </>
      );
    case "calculator":
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8.5 9h7M8.5 13h3M8.5 16h3M14.5 13v3" />
        </>
      );
    case "book":
      return (
        <>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
          <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5" />
        </>
      );
    case "file":
      return (
        <>
          <path d="M6 3.5h8.5L19 8v12.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z" />
          <path d="M14 3.5V8.5h5M8.5 13h7M8.5 16.5h5" />
        </>
      );
    default:
      return <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.7l-6.5-3.9-6.5 3.9V5.5a1 1 0 0 1 1-1Z" />;
  }
}

const numCfg = (v: unknown, fallback: number, min = 1, max = 500) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
};

const strCfg = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);

export default function HomePage({ preview = false }: { preview?: boolean } = {}) {
  const showPreviewDrafts = preview && getSession() !== null;
  const [sections, config] = [getLandingSections(false, showPreviewDrafts), getSiteConfig()];
  const secMap = new Map(sections.map((sec) => [sec.key, sec]));

  const marqueeCfg = secMap.get("marquee")?.config ?? {};
  const courseCfg = secMap.get("top_colleges_by_course")?.config ?? {};
  const featuredCfg = secMap.get("featured_colleges")?.config ?? {};
  const practiceCfg = secMap.get("practice_prep")?.config ?? {};
  const degreesCfg = secMap.get("degrees_rail")?.config ?? {};

  const marqueeLimit = numCfg(marqueeCfg.limit, 200, 10, 400);
  const featuredLimit = numCfg(featuredCfg.limit, 8, 1, 12);
  const examLimit = numCfg(practiceCfg.examLimit, 3, 1, 8);
  const degreeLimit = numCfg(degreesCfg.limit, 8, 2, 16);
  const configuredCourses = Array.isArray(courseCfg.courses)
    ? courseCfg.courses.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : undefined;
  const maxCourses = numCfg(courseCfg.maxCourses, 6, 1, 12);
  const collegesPerCourse = numCfg(courseCfg.collegesPerCourse, 5, 1, 6);

  const home = getHomeData();
  const schools = schoolRecommendations(
    numCfg(secMap.get("suggested_schools")?.config.limit, 4, 1, 6),
    numCfg(secMap.get("featured_schools")?.config.limit, 8, 1, 12),
  );
  const popular = popularSearches();
  const allColleges = store.institutions.filter((i) => i.levels.includes("College"));
  const allSchools = store.institutions.filter((i) => i.levels.includes("School"));
  const collegeCount = { value: allColleges.length };
  const schoolCount = { value: allSchools.length };
  const degreeCount = { value: store.degrees.length };
  const universityCount = { value: store.universities.length };
  const vacancyCount = { value: store.vacancies.length };
  const disciplineCount = { value: store.disciplines.length };
  const marks = collegeMarks(marqueeLimit);
  const nonSampleSchools = allSchools.filter((s) => s.verificationStatus !== "sample");
  const plus2Schools = nonSampleSchools.filter((s) => (s.schoolCategories ?? []).includes("Higher Secondary"));
  const topSchools = [...(plus2Schools.length >= 4 ? plus2Schools : nonSampleSchools)]
    .sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 4);
  const masterDegIds = new Set(
    store.degrees
      .filter((d) => /^master\b/i.test(d.title))
      .map((d) => d.id),
  );
  const masterInstIds = new Set(
    store.institutionDegrees.filter((l) => masterDegIds.has(l.degreeId)).map((l) => l.institutionId),
  );
  const masterColleges = store.institutions
    .filter((i) => masterInstIds.has(i.id) && i.verificationStatus !== "sample")
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 4);
  const topConsultancies = [...store.consultancies]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title))
    .slice(0, 4);
  const latestJobs = [...store.vacancies]
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || b.id - a.id)
    .slice(0, 3);
  const upcomingExams = store.exams
    .filter((e) => e.examDate !== null || e.closingDate !== null)
    .sort((a, b) => a.title.localeCompare(b.title))
    .slice(0, examLimit);
  const courseGroups = topCollegesByCourse({ courses: configuredCourses, maxCourses, collegesPerCourse });
  const featuredColleges = allColleges
    .filter((c) => !["sample", "rejected", "suspended", "archived"].includes(c.verificationStatus ?? ""))
    .sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0) || a.name.localeCompare(b.name))
    .slice(0, featuredLimit);
  const railDegrees = [...store.degrees]
    .sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0) || a.title.localeCompare(b.title))
    .slice(0, degreeLimit);

  const faqs = parseFaq(config.site_faq);

  // Two balanced counter-drifting rows of colleges with logos/crests.
  const half = Math.ceil(marks.length / 2);
  const marqueeRows: MarqueeItem[][] = [marks.slice(0, half), marks.slice(half)];

  const jobEntries = latestJobs.map((j) => ({
    href: `/vacancies/${j.slug}`,
    title: j.title,
    meta: [j.organization, j.stipend || j.location].filter(Boolean).join(" · "),
    tag: j.jobType,
  }));

  const baseStages: StageData[] = [
    {
      id: "bachelor",
      label: "Bachelor's",
      eyebrow: "Undergraduate",
      heading: "Choose a degree you will be proud to finish.",
      description: `Compare ${collegeCount?.value ?? 0} colleges offering undergraduate programmes across Nepal.`,
      image: "/images/edu-campus-life.jpg",
      imageAlt: "University students collaborating with notebooks and laptops on sunlit campus steps",
      primaryCta: { label: "All colleges", href: "/colleges" },
      secondaryLinks: [
        { label: "Compare colleges", href: "/compare" },
        { label: "GPA eligibility", href: "/tools?tab=gpa" },
        { label: "Scholarships", href: "/scholarship" },
      ],
      entries: home.topPicks.slice(0, 4).map((c) => ({
        href: `${instHref(c.levels)}/${c.slug}`,
        title: c.name,
        meta: placeLabel(c),
        tag: c.instituteType,
      })),
    },
    {
      id: "schools",
      label: "Schools (+2)",
      eyebrow: "After SEE & Secondary",
      heading: "Build strong foundations for what comes next.",
      description: `Explore ${schoolCount?.value ?? 0} schools offering higher secondary and A-Level pathways.`,
      image: "/images/edu-school-plus2.jpg",
      imageAlt: "Higher secondary school students walking through a sunlit school courtyard",
      primaryCta: { label: "All schools", href: "/schools" },
      secondaryLinks: [
        { label: "After-SEE match quiz", href: "/match" },
        { label: "GPA converter", href: "/tools?tab=gpa" },
        { label: "Entrance practice", href: "/tools?tab=practice" },
      ],
      entries: topSchools.map((sc) => ({
        href: `${instHref(sc.levels)}/${sc.slug}`,
        title: sc.name,
        meta: placeLabel(sc),
        tag: sc.instituteType,
      })),
    },
    {
      id: "masters",
      label: "Master's & MBA",
      eyebrow: "Postgraduate",
      heading: "Deepen your craft and move into leadership.",
      description: "Postgraduate and MBA programmes for graduates and working professionals across Nepal.",
      image: "/images/study-minimal.jpg",
      imageAlt: "Calm wooden study desk inside a quiet sunlit university library",
      primaryCta: { label: "Explore degrees", href: "/degree?q=Master" },
      secondaryLinks: [
        { label: "Cost calculator", href: "/tools?tab=cost" },
        { label: "Universities", href: "/universities" },
        { label: "Entrance exams", href: "/exams" },
      ],
      entries: masterColleges.map((c) => ({
        href: `/colleges/${c.slug}`,
        title: c.name,
        meta: placeLabel(c),
        tag: c.instituteType,
      })),
    },
    {
      id: "abroad",
      label: "Study Abroad",
      eyebrow: "Global pathways",
      heading: "Carry your curiosity beyond borders.",
      description: "Study-abroad consultancies and university partners listed on SARAS.",
      image: "/images/edu-abroad.jpg",
      imageAlt: "Sunlit limestone university colonnade framing a misty quadrangle lawn",
      primaryCta: { label: "All consultancies", href: "/consultancy" },
      secondaryLinks: [
        { label: "Universities", href: "/universities" },
        { label: "Scholarships", href: "/scholarship" },
        { label: "Skill courses", href: "/short-term-courses" },
      ],
      entries: topConsultancies.map((co) => ({
        href: `/consultancy/${co.slug}`,
        title: co.title,
        meta: [co.city, co.destination].filter(Boolean).join(" · ") || "Nepal",
        tag: "Consultancy",
      })),
    },
    {
      id: "jobs",
      label: "Jobs & Internships",
      eyebrow: "Early careers",
      heading: "Turn study into meaningful first work.",
      description: "Internships, part-time roles, research fellowships and graduate openings for students and freshers.",
      image: "/images/edu-careers.jpg",
      imageAlt: "Two young graduate interns collaborating over architectural drawings and a laptop in a sunlit studio",
      primaryCta: { label: `All ${vacancyCount?.value ?? 0} roles`, href: "/jobs" },
      secondaryLinks: [
        { label: "Internships", href: "/jobs" },
        { label: "Skill courses", href: "/short-term-courses" },
        { label: "Entrance practice", href: "/tools?tab=practice" },
      ],
      entries: jobEntries.length
        ? jobEntries
        : [
            {
              href: "/jobs",
              title: "Post an opportunity for students",
              meta: "For employers, schools and campuses",
              tag: "Employers",
            },
          ],
    },
  ];

  // Apply optional CMS overrides to individual stage tabs
  const stageOverrides = Array.isArray(secMap.get("stage_explorer")?.config.stages)
    ? (secMap.get("stage_explorer")?.config.stages as StageOverride[])
    : [];
  const stageOverrideMap = new Map(stageOverrides.filter((o) => o && typeof o.id === "string").map((o) => [o.id, o]));
  const stages: StageData[] = baseStages.map((st) => {
    const ov = stageOverrideMap.get(st.id);
    if (!ov) return st;
    return {
      ...st,
      label: ov.label || st.label,
      eyebrow: ov.eyebrow || st.eyebrow,
      heading: ov.heading || st.heading,
      description: ov.description || st.description,
      image: imageSrc(ov.image) || st.image,
      imageAlt: ov.imageAlt || st.imageAlt,
      primaryCta: {
        label: ov.primaryCtaLabel || st.primaryCta.label,
        href: ov.primaryCtaHref || st.primaryCta.href,
      },
    };
  });

  const renderSection = (sec: LandingSectionData): ReactNode => {
    switch (sec.key) {
      case "hero": {
        const labels = (sec.config.statLabels ?? {}) as Record<string, string>;
        const stats = [
          { label: strCfg(labels.colleges, "Colleges"), value: Number(collegeCount?.value ?? 0) },
          { label: strCfg(labels.schools, "Schools"), value: Number(schoolCount?.value ?? 0) },
          { label: strCfg(labels.degrees, "Degrees"), value: Number(degreeCount?.value ?? 0) },
          { label: strCfg(labels.universities, "Universities"), value: Number(universityCount?.value ?? 0) },
        ];
        return (
          <Hero
            key={sec.key}
            stats={stats}
            popular={popular}
            content={{
              eyebrow: sec.eyebrow,
              titleLine1: sec.title,
              titleLine2: sec.titleLine2,
              subtitle: sec.subtitle,
              primaryCtaLabel: sec.primaryCtaLabel,
              primaryCtaHref: sec.primaryCtaHref,
              secondaryCtaLabel: sec.secondaryCtaLabel,
              secondaryCtaHref: sec.secondaryCtaHref,
              imageUrl: sec.imageUrl,
              imageAlt: sec.imageAlt,
              showCrest: sec.config.showCrest !== false,
              showSearch: sec.config.showSearch !== false,
              showStats: sec.config.showStats !== false,
            }}
          />
        );
      }

      case "marquee": {
        const duration = numCfg(sec.config.duration, 96, 20, 300);
        const heading = (sec.eyebrow || "{count} colleges listed on SARAS").replace(
          "{count}",
          String(Number(collegeCount?.value ?? 0)),
        );
        return (
          <section key={sec.key} className="border-b border-black/[0.06] bg-[#fbfbfa] py-9" aria-label="Colleges listed on SARAS">
            <div className="container">
              <p className="mb-5 text-center text-[11.5px] font-medium uppercase tracking-[0.14em] text-[#7b7e86]">
                {heading}
              </p>
            </div>
            <NameMarquee rows={marqueeRows} duration={duration} />
            {sec.primaryCtaLabel && sec.primaryCtaHref && (
              <p className="mt-6 text-center text-[13px] text-[#6e7178]">
                <Link href={sec.primaryCtaHref} className="font-medium text-[#1f3a93] hover:underline">
                  {sec.primaryCtaLabel} ›
                </Link>
              </p>
            )}
          </section>
        );
      }

      case "stage_explorer":
        return (
          <section key={sec.key} className="bg-[#f5f4f0] py-20 md:py-24">
            <div className="container">
              <div className="mx-auto mb-8 max-w-2xl text-center">
                <Reveal y={10}>
                  {sec.eyebrow && <p className="eyebrow">{sec.eyebrow}</p>}
                  <h2 className="font-display mt-2 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#16181d] md:text-[2.5rem]">
                    {sec.title}
                  </h2>
                  {sec.subtitle && <p className="mt-3 text-[15px] text-[#6e7178]">{sec.subtitle}</p>}
                </Reveal>
              </div>
              <StageExplorer stages={stages} />
            </div>
          </section>
        );

      case "top_colleges_by_course":
        return (
          <CourseRanking
            key={sec.key}
            groups={courseGroups}
            targetCount={collegesPerCourse}
            eyebrow={sec.eyebrow}
            title={sec.title}
            subtitle={sec.subtitle}
            primaryCtaLabel={sec.primaryCtaLabel}
            primaryCtaHref={sec.primaryCtaHref}
            secondaryCtaLabel={sec.secondaryCtaLabel}
            secondaryCtaHref={sec.secondaryCtaHref}
            methodologyNote={strCfg(sec.config.methodologyNote, SCORE_METHOD)}
          />
        );

      case "suggested_schools":
        return <SchoolRecommendations key={sec.key} categories={schools.categories} section={sec} />;

      case "featured_schools":
        return <SchoolsWorthALook key={sec.key} schools={schools.closer} section={sec} />;

      case "featured_universities": {
        const uLimit = numCfg(sec.config.limit, 6, 1, 12);
        const unis = [...store.universities]
          .sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0) || a.fullname.localeCompare(b.fullname))
          .slice(0, uLimit);
        if (unis.length === 0) return null;
        return (
          <section key={sec.key} className="bg-[#f5f4f0] py-20 md:py-24">
            <div className="container">
              <SectionTitle
                eyebrow={sec.eyebrow || undefined}
                title={sec.title}
                description={sec.subtitle || undefined}
                href={sec.primaryCtaHref || "/universities"}
                cta={sec.primaryCtaLabel || "All universities"}
              />
              <Stagger className="grid grid-cols-1 gap-x-6 gap-y-11 sm:grid-cols-2 lg:grid-cols-3" gap={0.07}>
                {unis.map((u, i) => (
                  <ItemCard
                    key={u.id}
                    href={`/universities/${u.slug}`}
                    image={institutionCover(u.fullname, "university", u.featuredImage).src}
                    logo={resolveInstitutionLogo(u.slug, u.logo)}
                    logoKind="university"
                    title={u.fullname}
                    subtitle={placeLabel(u)}
                    body={excerpt(u.description, 130) || undefined}
                    badges={[u.typeOfInstitute ?? "", publicVerificationLabel(u.verificationStatus)].filter(Boolean)}
                    index={i}
                  />
                ))}
              </Stagger>
            </div>
          </section>
        );
      }

      case "featured_colleges":
        return (
          <section key={sec.key} className="bg-white py-20 md:py-24">
            <div className="container">
              <SectionTitle
                eyebrow={sec.eyebrow || undefined}
                title={sec.title}
                description={sec.subtitle || undefined}
                href={sec.primaryCtaHref || undefined}
                cta={sec.primaryCtaLabel || undefined}
              />
              {/* Four cards per row on desktop, two on tablets, stacked on mobile */}
              <Stagger className="grid grid-cols-1 gap-x-6 gap-y-11 sm:grid-cols-2 lg:grid-cols-4" gap={0.07}>
                {featuredColleges.map((c, i) => {
                  const href = `${instHref(c.levels)}/${c.slug}`;
                  const resolvedLogo = resolveInstitutionLogo(c.slug, c.logo);
                  return (
                    <ItemCard
                      key={c.id}
                      href={href}
                      compact
                      image={institutionCover(c.name, inferInstitutionKind(c.levels, c.schoolCategories), c.featuredImg).src}
                      logo={resolvedLogo}
                      logoKind={inferInstitutionKind(c.levels, c.schoolCategories)}
                      title={c.name}
                      subtitle={placeLabel(c)}
                      body={
                        institutionSummary({
                          name: c.name,
                          levels: c.levels,
                          instituteType: c.instituteType,
                          city: c.city,
                          district: c.district,
                          degrees: [],
                          universities: [],
                        }).split(" Use the fee")[0]
                      }
                      badges={[c.instituteType ?? ""].filter(Boolean)}
                      index={i}
                      quickAction={
                        <CardQuickActions
                          item={{
                            slug: c.slug,
                            name: c.name,
                            href,
                            image: c.featuredImg,
                            logo: resolvedLogo,
                            district: c.district,
                            instituteType: c.instituteType,
                          }}
                        />
                      }
                    />
                  );
                })}
              </Stagger>
            </div>
          </section>
        );

      case "practice_prep":
        return (
          <section key={sec.key} className="bg-[#f5f4f0] py-20 md:py-24">
            <div className="container grid items-start gap-12 lg:grid-cols-[0.86fr_1.14fr] lg:gap-14">
              <Reveal y={14}>
                {sec.eyebrow && <p className="eyebrow">{sec.eyebrow}</p>}
                <h2 className="font-display mt-2 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#16181d] md:text-[2.45rem]">
                  {sec.title}
                </h2>
                {sec.subtitle && <p className="mt-3.5 text-[15px] leading-relaxed text-[#6e7178]">{sec.subtitle}</p>}
                <ul className="mt-7 divide-y divide-black/[0.08] border-y border-black/[0.08]">
                  {upcomingExams.map((ex) => (
                    <li key={ex.id}>
                      <Link href={`/exams/${ex.slug}`} className="group flex items-center justify-between gap-4 py-3.5 text-[14.5px]">
                        <span className="font-medium text-[#16181d] transition-colors group-hover:text-[#1f3a93]">{ex.title}</span>
                        <span className="shrink-0 text-[12px] text-[#6e7178] tabular-nums">
                          {ex.closingDate
                            ? formatDateLabel(ex.closingDate, "Closes")
                            : formatDateLabel(ex.examDate, "Exam")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap items-center gap-5">
                  {sec.primaryCtaLabel && sec.primaryCtaHref && (
                    <Link href={sec.primaryCtaHref} className="link-arrow">
                      {sec.primaryCtaLabel} <span aria-hidden>›</span>
                    </Link>
                  )}
                  {sec.secondaryCtaLabel && sec.secondaryCtaHref && (
                    <Link href={sec.secondaryCtaHref} className="text-[14px] font-medium text-[#424245] hover:text-[#16181d]">
                      {sec.secondaryCtaLabel} ›
                    </Link>
                  )}
                </div>
              </Reveal>
              <Reveal delay={0.08} y={16}>
                <PracticeQuiz />
              </Reveal>
            </div>
          </section>
        );

      case "disciplines": {
        const discLimit = numCfg(sec.config.limit, 8, 2, 16);
        const ctaText = (sec.primaryCtaLabel || "All {count} disciplines").replace(
          "{count}",
          String(Number(disciplineCount?.value ?? 0)),
        );
        return (
          <section key={sec.key} className="bg-white py-20 md:py-24">
            <div className="container">
              <SectionTitle
                eyebrow={sec.eyebrow || undefined}
                title={sec.title}
                description={sec.subtitle || undefined}
                href={sec.primaryCtaHref || "/disciplines"}
                cta={ctaText}
              />
              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
                {home.disciplines.slice(0, discLimit).map((d, i) => {
                  const fallbackImg = disciplineImage(d.slug, d.title);
                  const img = imageSrc(d.featuredImage || fallbackImg) || fallbackImg;
                  return (
                    <Reveal key={d.id} delay={i * 0.04} y={16}>
                      <Link
                        href={`/disciplines/${d.slug}`}
                        className="group relative block aspect-[4/5] overflow-hidden rounded-[18px] bg-[#f5f4f0]"
                      >
                        <ImageReveal from="100%" delay={i * 0.04} className="absolute inset-0">
                          <ScrollScale from={1.1} to={1} className="h-full w-full">
                            <img src={img} alt={d.title} loading="lazy" className="h-full w-full object-cover" />
                          </ScrollScale>
                        </ImageReveal>
                        <span className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/15 to-transparent" />
                        <span className="absolute inset-x-0 bottom-0 p-4">
                          <span className="block text-[15px] font-semibold leading-snug tracking-[-0.012em] text-white">
                            {d.title}
                          </span>
                          <span className="mt-0.5 block text-[12px] text-white/75 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                            View degrees ›
                          </span>
                        </span>
                      </Link>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </section>
        );
      }

      case "workspace_tools": {
        const links = Array.isArray(sec.config.links) && sec.config.links.length > 0
          ? (sec.config.links as WorkspaceLinkConfig[])
          : DEFAULT_WORKSPACE_LINKS;
        const img = imageSrc(sec.imageUrl || "/images/edu-careers.jpg") || "/images/edu-careers.jpg";
        return (
          <section key={sec.key} className="bg-[#f5f4f0] py-20 md:py-28">
            <div className="container grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
              <Reveal y={16}>
                <div className="overflow-hidden rounded-[22px] bg-[#e7e5df]">
                  <ImageReveal from="18%" duration={0.9}>
                    <ScrollScale from={1.08} to={1}>
                      <img
                        src={img}
                        alt={sec.imageAlt || "Students planning their academic and career path"}
                        loading="lazy"
                        className="aspect-[5/4] w-full object-cover"
                      />
                    </ScrollScale>
                  </ImageReveal>
                </div>
              </Reveal>
              <div>
                <Reveal y={12}>
                  {sec.eyebrow && <p className="eyebrow">{sec.eyebrow}</p>}
                  <h2 className="font-display mt-2 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#16181d] md:text-[2.45rem]">
                    {sec.title}
                  </h2>
                  {sec.subtitle && <p className="mt-3 text-[15px] text-[#6e7178]">{sec.subtitle}</p>}
                </Reveal>
                <ul className="mt-8 divide-y divide-black/[0.08] border-y border-black/[0.08]">
                  {links.map((tool, i) => (
                    <li key={tool.href + tool.label}>
                      <Reveal delay={i * 0.045} y={10}>
                        <Link href={tool.href} className="group flex items-start gap-4 py-4 transition-colors">
                          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#16181d] ring-1 ring-black/[0.06] transition-colors group-hover:bg-[#1f3a93] group-hover:text-white group-hover:ring-transparent">
                            <svg
                              viewBox="0 0 24 24"
                              className="h-[17px] w-[17px]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden
                            >
                              <WorkspaceIcon name={tool.icon} />
                            </svg>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15.5px] font-semibold tracking-[-0.015em] text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                              {tool.label}
                            </span>
                            <span className="mt-0.5 block text-[13px] leading-relaxed text-[#6e7178]">{tool.detail}</span>
                          </span>
                          <span
                            className="arrow-nudge mt-1.5 shrink-0 text-[18px] leading-none text-[#c7c7cc] group-hover:text-[#1f3a93]"
                            aria-hidden
                          >
                            ›
                          </span>
                        </Link>
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        );
      }

      case "degrees_rail":
        return (
          <section key={sec.key} className="bg-white py-20 md:py-24">
            <div className="container">
              <SectionTitle
                eyebrow={sec.eyebrow || undefined}
                title={sec.title}
                description={sec.subtitle || undefined}
                href={sec.primaryCtaHref || "/degree"}
                cta={sec.primaryCtaLabel || "All degrees"}
              />
              <DragRail>
                {railDegrees.map((d, i) => (
                  <div key={d.id} className="w-[224px] shrink-0 snap-start sm:w-[254px]">
                    <ItemCard
                      href={`/degree/${d.slug}`}
                      image={d.featuredImage || degreeImage(d.title, d.shortName)}
                      title={d.title}
                      subtitle={d.shortName ?? undefined}
                      index={i}
                      aspect="aspect-[16/11]"
                    />
                  </div>
                ))}
              </DragRail>
            </div>
          </section>
        );

      case "ledger": {
        const cfg = sec.config;
        const showExams = cfg.showExams !== false;
        const showScholarships = cfg.showScholarships !== false;
        const showJobs = cfg.showJobs !== false;
        const visibleCols = [showExams, showScholarships, showJobs].filter(Boolean).length;
        if (visibleCols === 0) return null;
        const ledgerCols = visibleCols === 1 ? "lg:grid-cols-1" : visibleCols === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3";
        return (
          <section key={sec.key} className="bg-[#f5f4f0] py-20 md:py-24">
            <div className={`container grid gap-8 ${ledgerCols}`}>
              {showExams && <div>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#16181d]">
                    {strCfg(cfg.examsHeading, "Entrance exams")}
                  </h2>
                  <Link href={strCfg(cfg.examsCtaHref, "/exams")} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    {strCfg(cfg.examsCtaLabel, "All")} ›
                  </Link>
                </div>
                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.06] bg-white">
                  {upcomingExams.map((ex) => (
                    <li key={ex.id}>
                      <Link href={`/exams/${ex.slug}`} className="group block px-5 py-4 transition-colors hover:bg-[#fbfbfa]">
                        <span className="block text-[11.5px] text-[#6e7178]">
                          {ex.examDate
                            ? formatDateLabel(ex.examDate, "Exam")
                            : formatDateLabel(ex.closingDate, "Form closes")}
                        </span>
                        <span className="mt-1 line-clamp-2 block text-[14px] font-medium leading-snug text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                          {ex.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>}

              {showScholarships && <div>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#16181d]">
                    {strCfg(cfg.scholarshipsHeading, "Scholarships")}
                  </h2>
                  <Link href={strCfg(cfg.scholarshipsCtaHref, "/scholarship")} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    {strCfg(cfg.scholarshipsCtaLabel, "All")} ›
                  </Link>
                </div>
                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.06] bg-white">
                  {home.scholarships.map((sc) => (
                    <li key={sc.id}>
                      <Link href={`/scholarship/${sc.slug}`} className="group block px-5 py-4 transition-colors hover:bg-[#fbfbfa]">
                        <span className="block text-[11.5px] text-[#6e7178]">
                          {sc.applicationDeadline
                            ? formatDateLabel(sc.applicationDeadline, "Deadline")
                            : sc.category || "Scholarship"}
                        </span>
                        <span className="mt-1 line-clamp-2 block text-[14px] font-medium leading-snug text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                          {sc.name}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>}

              {showJobs && <div>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#16181d]">
                    {strCfg(cfg.jobsHeading, "Student jobs")}
                  </h2>
                  <Link href={strCfg(cfg.jobsCtaHref, "/jobs")} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    {strCfg(cfg.jobsCtaLabel, "All")} ›
                  </Link>
                </div>
                <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.06] bg-white">
                  {latestJobs.length === 0 ? (
                    <li className="px-5 py-4 text-[13px] leading-relaxed text-[#6e7178]">
                      {strCfg(cfg.jobsEmptyText, "Roles appear here once employers confirm them.")}{" "}
                      <Link
                        href={strCfg(cfg.jobsEmptyCtaHref, "/contact?subject=Post%20an%20opportunity")}
                        className="font-medium text-[#1f3a93] hover:underline"
                      >
                        {strCfg(cfg.jobsEmptyCtaLabel, "Post an opportunity")} ›
                      </Link>
                    </li>
                  ) : (
                    latestJobs.map((j) => (
                      <li key={j.id}>
                        <Link href={`/vacancies/${j.slug}`} className="group block px-5 py-4 transition-colors hover:bg-[#fbfbfa]">
                          <span className="block text-[11.5px] text-[#6e7178]">
                            {[j.jobType, j.stipend].filter(Boolean).join(" · ") || "Opportunity"}
                          </span>
                          <span className="mt-1 line-clamp-2 block text-[14px] font-medium leading-snug text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                            {j.title}
                          </span>
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              </div>}
            </div>
          </section>
        );
      }

      case "faq":
        if (faqs.length === 0) return null;
        return (
          <section key={sec.key} className="border-t border-black/[0.06] bg-white py-20 md:py-24">
            <div className="container-narrow">
              <div className="text-center">
                {sec.eyebrow && <p className="eyebrow">{sec.eyebrow}</p>}
                <h2 className="font-display mt-2 text-[1.75rem] font-semibold tracking-[-0.025em] text-[#16181d] md:text-[2.25rem]">
                  {sec.title}
                </h2>
                {sec.subtitle && <p className="mt-2.5 text-[15px] text-[#6e7178]">{sec.subtitle}</p>}
              </div>
              <div className="mt-8">
                <Accordion items={faqs} />
              </div>
            </div>
          </section>
        );

      case "closing_cta": {
        const showCrest = sec.config.showCrest !== false;
        const footerLabel = strCfg(sec.config.footerLinkLabel, "");
        const footerHref = strCfg(sec.config.footerLinkHref, "/brand");
        return (
          <section key={sec.key} className="border-t border-black/[0.06] bg-white py-20 md:py-28">
            <div className="container text-center">
              <Reveal blur>
                {showCrest && (
                  <div className="mb-5 flex justify-center">
                    <SarasMark size={40} />
                  </div>
                )}
                {sec.eyebrow && <p className="eyebrow mb-2">{sec.eyebrow}</p>}
                <h2 className="font-display mx-auto max-w-xl text-[2rem] font-semibold leading-[1.06] tracking-[-0.03em] text-[#16181d] md:text-[2.9rem]">
                  {sec.title}
                </h2>
                {sec.subtitle && (
                  <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-[#6e7178]">{sec.subtitle}</p>
                )}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  {sec.primaryCtaLabel && sec.primaryCtaHref && (
                    <Link href={sec.primaryCtaHref} className="btn btn-primary">
                      {sec.primaryCtaLabel}
                    </Link>
                  )}
                  {sec.secondaryCtaLabel && sec.secondaryCtaHref && (
                    <Link href={sec.secondaryCtaHref} className="btn btn-secondary">
                      {sec.secondaryCtaLabel}
                    </Link>
                  )}
                </div>
                {footerLabel && (
                  <p className="mt-6">
                    <Link href={footerHref} className="text-[13px] font-medium text-[#8b6829] hover:underline">
                      {footerLabel} ›
                    </Link>
                  </p>
                )}
              </Reveal>
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  };

  return (
    <>
      <JsonLd
        data={[
          itemListJsonLd(
            "Suggested colleges by course in Nepal",
            "/",
            courseGroups.flatMap((g) =>
              g.colleges.slice(0, 1).map((c) => ({
                name: `${g.shortName || g.title}: ${c.name}`,
                url: c.href,
              })),
            ),
          ),
          faqJsonLd(faqs),
        ]}
      />
      {showPreviewDrafts && (
        <div className="bg-[#12151b] px-4 py-2.5 text-center text-[12.5px] font-medium text-white">
          Preview mode: unpublished homepage drafts are shown. This preview is only available while signed in to the admin panel.
        </div>
      )}
      {sections.map((sec) => (
        <Fragment key={sec.key}>
          {renderSection(sec)}
          {sec.key === "hero" && <AdSlot page="home" position="hero-banner" />}
        </Fragment>
      ))}
    </>
  );
}
