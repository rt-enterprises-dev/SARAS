/* eslint-disable @next/next/no-img-element */
// Generic listing route for every top-level section of SARAS:
// /colleges, /top-colleges, /schools, /universities, /degree, /disciplines, /programs,
// /blogs, /news, /events, /scholarship, /consultancy, /short-term-courses, /exams,
// /vacancies, /watch, /materials, /search, plus static info pages.
import Link from "@/shims/next-link";
import { notFound } from "@/shims/next-navigation";
import type { ReactNode } from "react";
import { ContactForm } from "@/components/client";
import {
  ChipRow,
  EmptyState,
  Facts,
  ItemCard,
  ListRows,
  PageHero,
  Pagination,
  SafeHtml,
  SectionTitle,
  SeoCopy,
} from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { SortControl } from "@/components/sort-control";
import {
  categoryOptions,
  degreeOptions,
  districtOptions,
  getMaterialTree,
  getSiteConfig,
  listBlogs,
  listConsultancies,
  listDegrees,
  listDisciplines,
  listEvents,
  listExams,
  listInstitutions,
  collegesByScore,
  listNews,
  listPrograms,
  listScholarships,
  listShortCourses,
  listUniversities,
  listVacancies,
  listVideos,
  SCHOOL_CATEGORIES,
  degreeCollegeCounts,
  searchAll,
  universityOptions,
  type MaterialNode,
} from "@/lib/queries";
import { isListingFeatured } from "@/lib/admin-store";
import {
  LEGAL_PAGES,
  LIST_PAGES,
  SITE,
  STATIC_PAGES,
  TOOL_PAGES,
  brandCopy,
  excerpt,
  formatDate,
  formatDateLabel,
  formatPriceLabel,
  imageSrc,
  instHref,
  isPreviewJob,
  parseFaq,
  seoOverride,
  youtubeEmbed,
} from "@/lib/site";
import { placeLabel, publicVerificationLabel } from "@/lib/copy";
import {
  breadcrumbJsonLd,
  canonical,
  collectionPageJsonLd,
  faqJsonLd,
  itemListJsonLd,
  type Crumb,
} from "@/lib/seo";
import { FilterBar } from "@/components/client";
import { LocationFinder } from "@/components/location-finder";
import { AdSlot } from "@/components/ads";
import { ViewToggle } from "@/components/interactive";
import { CardQuickActions } from "@/components/student-context";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { CATEGORY_IMAGES, degreeImage, disciplineImage, inferInstitutionKind, institutionCover } from "@/lib/media";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
type Props = { params: { section: string }; searchParams: SP };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const toInt = (v: string | undefined) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

const Grid = ({ children, cols = "lg:grid-cols-3 xl:grid-cols-4" }: { children: ReactNode; cols?: string }) => (
  <div className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${cols}`}>{children}</div>
);

/** Resolves the SEO record for any section, including tool and legal pages. */
function metaFor(section: string) {
  return LIST_PAGES[section] ?? TOOL_PAGES[section] ?? STATIC_PAGES[section] ?? null;
}

/**
 * Section header for every directory page. Renders the photographic banner,
 * SEO-optimised H1 and supporting copy, and emits CollectionPage + BreadcrumbList
 * (+ ItemList / FAQPage) JSON-LD so each listing is rich-result eligible.
 */
function SectionHero({
  section,
  count,
  countLabel,
  aside,
  children,
  items,
  override,
  faqs,
}: {
  section: string;
  count?: number;
  countLabel?: string;
  aside?: ReactNode;
  children?: ReactNode;
  items?: { name: string; url: string }[];
  override?: { title: string; description: string; h1?: string; eyebrow?: string };
  faqs?: { question: string; answer: string }[];
}) {
  const meta = metaFor(section);
  const title = override?.title ?? meta?.title ?? section;
  const description = override?.description ?? meta?.description ?? "";
  const h1 = override?.h1 ?? meta?.h1 ?? title;
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    ...(section !== "faqs" && section !== "contact" ? [] : []),
    { name: h1, path: `/${section}` },
  ];

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(title, description, `/${section}`),
          breadcrumbJsonLd(crumbs),
          items && items.length ? itemListJsonLd(`${h1} directory`, `/${section}`, items) : null,
          faqs && faqs.length ? faqJsonLd(faqs) : null,
        ]}
      />
      <PageHero
        title={title}
        h1={h1}
        eyebrow={override?.eyebrow ?? meta?.eyebrow}
        description={meta?.intro ?? description}
        image={meta?.banner}
        imageAlt={meta?.bannerAlt}
        count={count}
        countLabel={countLabel}
        aside={aside}
      >
        {children}
      </PageHero>
    </>
  );
}

export function generateMetadata({ params }: { params: { section: string } }) {
  const { section } = params;
  const meta = metaFor(section) ?? (LEGAL_PAGES[section] ? { ...LEGAL_PAGES[section] } : null);
  if (!meta) return { title: "Page not found" };

  const path = section === "top-colleges" ? "/suggested-colleges" : `/${section}`;
  const baseTitle = "title" in meta ? meta.title : section;
  const baseDescription = "description" in meta ? meta.description : "";
  const seo = seoOverride(getSiteConfig(), section);
  const title = seo.title ?? baseTitle;
  const description = seo.description ?? baseDescription;
  const image = "banner" in meta && meta.banner ? meta.banner : "/images/hero-campus.jpg";
  const h1 = "h1" in meta && meta.h1 ? meta.h1 : title;

  return {
    title,
    description,
    keywords: "keywords" in meta ? meta.keywords : undefined,
    alternates: { canonical: canonical(path) },
    openGraph: {
      type: "website",
      url: canonical(path),
      siteName: "SARAS",
      title: `${h1} | SARAS`,
      description,
      images: [{ url: image, width: 1536, height: 1024, alt: h1 }],
    },
    twitter: { card: "summary_large_image", title: `${h1} | SARAS`, description, images: [image] },
    // Search-result pages are parameterised duplicates; keep them out of the index.
    robots: section === "search" ? { index: false, follow: true } : undefined,
  };
}

function MaterialTree({ nodes, depth = 0 }: { nodes: MaterialNode[]; depth?: number }) {
  return (
    <ul className={depth === 0 ? "space-y-4" : "mt-2 space-y-2 border-l border-black/[0.07] pl-4"}>
      {nodes.map((n) => (
        <li key={n.id}>
          <details open={depth < 1} className="group rounded-[14px] border border-black/[0.07] bg-white p-4 transition-colors open:bg-[#fbfbfd]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <span className={`font-semibold tracking-[-0.01em] text-[#1d1d1f] ${depth === 0 ? "text-[16px]" : "text-[14px]"}`}>{n.title}</span>
              <span className="text-[12px] text-[#86868b]">
                {n.files.length + n.children.length} item{n.files.length + n.children.length === 1 ? "" : "s"}
              </span>
            </summary>
            {n.files.length > 0 && (
              <ul className="mt-3 divide-y divide-black/[0.07]">
                {n.files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1d1d1f]">{f.title}</p>
                      {f.description && <p className="line-clamp-1 text-[12px] text-[#86868b]">{excerpt(f.description, 120)}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {f.isPremium && <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-[#424245]">Premium</span>}
                      {f.fileUrl && (
                        <a
                          href={f.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full px-3 py-1 text-[12px] font-medium text-[#1f3a93] transition-colors hover:bg-[#1f3a93]/10"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {n.children.length > 0 && <MaterialTree nodes={n.children} depth={depth + 1} />}
          </details>
        </li>
      ))}
    </ul>
  );
}

export default function SectionPage({ params, searchParams }: Props) {
  const { section } = params;
  const sp = searchParams;
  const q = one(sp.q).trim();
  const page = toInt(one(sp.page));
  const category = one(sp.category) || undefined;

  /* ---------- Colleges / schools / suggested colleges ---------- */
  if (section === "colleges" || section === "top-colleges" || section === "suggested-colleges" || section === "schools") {
    const isSuggested = section === "top-colleges" || section === "suggested-colleges";
    const level = section === "schools" ? "School" : "College";
    const type = one(sp.type) || undefined;
    const district = one(sp.district) || undefined;
    const province = one(sp.province) || undefined;
    const degree = level === "College" ? toInt(one(sp.degree)) : undefined;
    const university = level === "College" ? toInt(one(sp.university)) : undefined;
    const stage = level === "School" ? one(sp.stage) || undefined : undefined;
    const sort = one(sp.sort) || undefined;
    const [result, degrees, universities, districts] = [
      isSuggested
        ? collegesByScore(48, { q, type, district, province, degree, university, sort })
        : listInstitutions(level, { q, page, type, district, province, degree, university, stage, sort }),
      degreeOptions(),
      universityOptions(),
      districtOptions(),
    ];
    const base = { q, type, district, province, degree: degree?.toString(), university: university?.toString(), stage, sort };
    const isList = one(sp.view) === "list";
    const typeChips = [
      { value: "Private", label: "Private" },
      { value: "Public", label: "Public" },
      { value: "Community", label: "Community" },
    ];
    const stageOptions = SCHOOL_CATEGORIES.map((c) => ({ value: c.value, label: c.label }));
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel={level === "School" ? "Schools" : "Colleges"} aside={
            <div className="flex items-center gap-2">
              <SortControl
                value={sort}
                options={[
                  { value: "featured", label: "Sort: Featured" },
                  { value: "name", label: "Name A–Z" },
                  { value: "district", label: "District" },
                  { value: "newest", label: "Recently added" },
                ]}
              />
              <ViewToggle view={isList ? "list" : "grid"} />
            </div>
          }
          items={result.items.map((c) => ({ name: c.name, url: `${instHref(c.levels)}/${c.slug}` }))}
        >
          <ChipRow
            dark
            label="Type"
            pathname={`/${section}`}
            param="type"
            active={type}
            base={{ ...base, type: undefined }}
            items={typeChips}
          />
          <div className="mt-3">
            {level === "School" ? (
              <ChipRow
                dark
                label="Stage"
                pathname={`/${section}`}
                param="stage"
                active={stage}
                base={{ ...base, stage: undefined }}
                items={stageOptions}
              />
            ) : (
              <ChipRow
                dark
                label="Degree"
                pathname={`/${section}`}
                param="degree"
                active={degree?.toString()}
                base={{ ...base, degree: undefined }}
                items={degrees.slice(0, 10)}
              />
            )}
          </div>
        </SectionHero>
        <div className="container py-8">
          {(section === "colleges" || isSuggested || section === "schools") && (
            <div className="mb-5 space-y-5">
              <LocationFinder />
              <AdSlot page={section === "schools" ? "schools" : "colleges"} position="listing-card" />
            </div>
          )}
          <FilterBar
            q={q}
            placeholder={`Search ${level === "School" ? "schools" : "colleges"} by name or city...`}
            fields={
              level === "School"
                ? [
                    { name: "type", label: "All types", value: type, options: typeChips },
                    { name: "district", label: "All districts", value: district, options: districts },
                    { name: "stage", label: "All stages", value: stage, options: stageOptions },
                  ]
                : [
                    { name: "type", label: "All types", value: type, options: typeChips },
                    { name: "district", label: "All districts", value: district, options: districts },
                    { name: "degree", label: "All degrees", value: degree?.toString(), options: degrees },
                    { name: "university", label: "All universities", value: university?.toString(), options: universities },
                  ]
            }
          />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState
                title={`No ${level === "School" ? "schools" : "colleges"} found`}
                message="We couldn't find anything matching your search or filters. Try clearing some filters."
                href={`/${section}`}
                linkLabel="Clear all filters"
              />
            ) : isList ? (
              <ListRows
                rows={result.items.map((c) => ({
                  href: `${instHref(c.levels)}/${c.slug}`,
                  title: c.name,
                  subtitle: placeLabel(c),
                  body: excerpt(c.description, 150),
                  image: institutionCover(c.name, inferInstitutionKind(c.levels, c.schoolCategories), c.featuredImg).src,
                  logo: resolveInstitutionLogo(c.slug, c.logo),
                  logoKind: inferInstitutionKind(c.levels, c.schoolCategories),
                  badges: [isListingFeatured(c.slug) ? "Featured" : "", c.instituteType ?? "", publicVerificationLabel(c.verificationStatus, c.isVerified)].filter(Boolean),
                  meta: c.instituteType ?? undefined,
                }))}
              />
            ) : (
              <Grid>
                {result.items.map((c, i) => {
                  const href = `${instHref(c.levels)}/${c.slug}`;
                  const resolvedLogo = resolveInstitutionLogo(c.slug, c.logo);
                  return (
                    <ItemCard
                      key={c.id}
                      href={href}
                      image={institutionCover(c.name, inferInstitutionKind(c.levels, c.schoolCategories), c.featuredImg).src}
                      logo={resolvedLogo}
                      logoKind={inferInstitutionKind(c.levels, c.schoolCategories)}
                      title={c.name}
                      subtitle={placeLabel(c)}
                      body={excerpt(c.description, 120)}
                      badges={[isListingFeatured(c.slug) ? "Featured" : "", c.instituteType ?? "", publicVerificationLabel(c.verificationStatus, c.isVerified)].filter(Boolean)}
                      footer={
                        "score" in c
                          ? (c as { isScoreVerified?: boolean; score: number }).isScoreVerified
                            ? `Verified score ${(c as { score: number }).score}/100`
                            : `Profile score ${(c as { score: number }).score}/100 · not a ranking`
                          : c.websiteUrl
                            ? "Official website listed"
                            : "View institute profile"
                      }
                      index={i}
                      eyebrow={c.verificationStatus === "sample" ? "Sample record" : undefined}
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
              </Grid>
            )}
          </div>

          <Pagination pathname={`/${section}`} params={{ ...base, view: isList ? "list" : undefined }} page={result.page} pages={result.pages} />

          <SeoCopy
            title={level === "School" ? "Choosing a +2 school in Nepal after SEE" : "How to choose the right college in Nepal"}
            paragraphs={
              level === "School"
                ? [
                    "After SEE, most students in Nepal choose between +2 Science, Management, Humanities and Law, or an A-Level programme. The stream you pick shapes which entrance exams you can sit and which degrees you can apply for later, so it is worth comparing schools on more than reputation alone.",
                    "Look at the board or curriculum (NEB, Cambridge A-Levels), the teaching style, laboratory and library facilities, past results, extra charges beyond the published fee, and how far the campus is from home. Fee structures vary widely between private and community schools, and several offer merit waivers based on SEE GPA.",
                    "Use the filters above to narrow by district, institute type and stream, then open a school profile to read the fee structure, placement record, facilities and FAQs. Save the schools you like to your shortlist to compare their details.",
                  ]
                : [
                    "Nepali colleges differ more than their brochures suggest. The same degree (BSc CSIT, BIT, BBA, BCA, BHM or BE) can vary sharply in tuition, university affiliation, lab quality, faculty experience, internship support and class timing.",
                    "Start with the degree and the affiliating university, because that determines your syllabus, exam schedule and the value of your certificate. Then compare the total fee for the full programmeme (not just the first semester), scholarship and merit waiver criteria, location and commute, and whether the college runs morning, day or evening shifts.",
                    "Finally, check the objective signals that brochures leave out: the SARAS institutional score, verified infrastructure and faculty details, placement and internship records, libraries, laboratories, hostels and accessibility. Save your finalists to a shortlist and compare up to three colleges side by side before you apply.",
                  ]
            }
            points={
              level === "School"
                ? [
                    "Board or curriculum: NEB +2 vs Cambridge A-Levels",
                    "Stream availability: Science, Management, Humanities, Law",
                    "Published fee structure and any hidden charges",
                    "Merit waivers based on SEE GPA",
                    "Laboratories, library and sports facilities",
                    "Distance from home or hostel availability",
                  ]
                : [
                    "University affiliation and which degree is awarded",
                    "Total programme fee, not just first-semester tuition",
                    "Scholarship, merit waiver and instalment options",
                    "Objective SARAS institutional score and verified criteria",
                    "Placement, internship and career support record",
                    "Morning, day or evening shift and class size",
                  ]
            }
            links={
              level === "School"
                ? [
                    { href: "/tools?tab=practice", label: "Entrance practice questions" },
                    { href: "/colleges", label: "Colleges after +2" },
                    { href: "/match", label: "Find your school match" },
                    { href: "/tools?tab=gpa", label: "GPA to percentage converter" },
                  ]
                : [
                    { href: "/compare", label: "Compare colleges side by side" },
                    { href: "/suggested-colleges", label: "Suggested colleges by course" },
                    { href: "/degree", label: "Browse degrees and courses" },
                    { href: "/scholarship", label: "Scholarships open now" },
                    { href: "/exams", label: "Entrance exam dates and syllabus" },
                    { href: "/jobs", label: "Student jobs and internships" },
                  ]
            }
          />
        </div>
      </>
    );
  }

  /* ---------- Universities ---------- */
  if (section === "universities") {
    const type = one(sp.type) || undefined;
    const province = one(sp.province) || undefined;
    const isList = one(sp.view) === "list";
    const sort = one(sp.sort) || undefined;
    const result = listUniversities({ q, page, type, province, sort });
    const typeChips = [
      { value: "Public", label: "Public" },
      { value: "Private", label: "Private" },
    ];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Universities" aside={<ViewToggle view={isList ? "list" : "grid"} />}>
          <ChipRow dark label="Type" pathname="/universities" param="type" active={type} base={{ q, province, sort }} items={typeChips} />
        </SectionHero>
        <div className="container py-8">
          <div className="mb-5 empty:hidden">
            <AdSlot page="universities" position="listing-card" />
          </div>
          <FilterBar
            q={q}
            placeholder="Search universities or province..."
            fields={[
              { name: "type", label: "All types", value: type, options: typeChips },
              {
                name: "province",
                label: "All provinces",
                value: province,
                options: [
                  { value: "koshi", label: "Koshi Province" },
                  { value: "madhesh", label: "Madhesh Province" },
                  { value: "bagmati", label: "Bagmati Province" },
                  { value: "gandaki", label: "Gandaki Province" },
                  { value: "lumbini", label: "Lumbini Province" },
                  { value: "karnali", label: "Karnali Province" },
                  { value: "sudurpashchim", label: "Sudurpashchim Province" },
                ],
              },
            ]}
          />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No universities found" message="Try a different search term or clear your filters." href="/universities" linkLabel="Clear filters" />
            ) : isList ? (
              <ListRows
                rows={result.items.map((u) => ({
                  href: `/universities/${u.slug}`,
                  title: u.fullname,
                  subtitle: placeLabel(u),
                  body: excerpt(u.description, 150),
                  image: institutionCover(u.fullname, "university", u.featuredImage).src,
                  logo: resolveInstitutionLogo(u.slug, u.logo),
                  logoKind: "university",
                  badges: [isListingFeatured(u.slug) ? "Featured" : "", u.typeOfInstitute ?? "", publicVerificationLabel(u.verificationStatus), u.qsRanking ? `QS #${u.qsRanking}` : ""].filter(Boolean),
                  meta: u.typeOfInstitute ?? undefined,
                }))}
              />
            ) : (
              <Grid>
                {result.items.map((u, i) => (
                  <ItemCard
                    key={u.id}
                    href={`/universities/${u.slug}`}
                    image={institutionCover(u.fullname, "university", u.featuredImage).src}
                    logo={resolveInstitutionLogo(u.slug, u.logo)}
                    logoKind="university"
                    title={u.fullname}
                    subtitle={placeLabel(u)}
                    body={excerpt(u.description, 130)}
                    badges={[isListingFeatured(u.slug) ? "Featured" : "", u.typeOfInstitute ?? "", publicVerificationLabel(u.verificationStatus), u.qsRanking ? `QS #${u.qsRanking}` : ""].filter(Boolean)}
                    index={i}
                  />
                ))}
              </Grid>
            )}
          </div>

          <Pagination pathname="/universities" params={{ q, type, province, sort, view: isList ? "list" : undefined }} page={result.page} pages={result.pages} />

          <SeoCopy
            title="Understanding universities and affiliations in Nepal"
            paragraphs={[
              "Most colleges in Nepal do not award their own degrees. They are affiliated with a university (Tribhuvan University, Kathmandu University, Purbanchal University, Pokhara University, Nepal Sanskrit University or Mid-Western University), which sets the syllabus, conducts examinations and issues the certificate.",
              "A growing number of colleges also partner with foreign universities in the UK, Malaysia, the US and Australia, offering international degrees studied in Nepal. These programmes usually follow a different assessment model, with more coursework and fewer final examinations, and they cost more.",
              "When you compare colleges, always check which body awards the degree: it affects recognition, further study, professional licensing and visa assessments if you plan to study or work abroad. Open a university profile below to see its programmes, rankings, contact details and every college affiliated to it.",
            ]}
            points={[
              "Which university awards the final degree",
              "National affiliation versus a foreign partner university",
              "QS and THE rankings where published",
              "Semester versus annual examination system",
              "Colleges affiliated to that university",
              "Recognition for licensing and further study",
            ]}
            links={[
              { href: "/colleges", label: "All colleges in Nepal" },
              { href: "/degree", label: "Degrees and courses" },
              { href: "/consultancy", label: "Study abroad consultancies" },
              { href: "/compare", label: "Compare colleges" },
            ]}
          />
        </div>
      </>
    );
  }

  /* ---------- Degrees ---------- */
  if (section === "degree") {
    const discipline = toInt(one(sp.discipline));
    const sort = one(sp.sort) || undefined;
    const [result, disciplines, degreeCounts] = [
      listDegrees({ q, page, discipline, sort }),
      listDisciplines(),
      degreeCollegeCounts(),
    ];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Degrees">
          <ChipRow
            dark
            label="Discipline"
            pathname="/degree"
            param="discipline"
            active={discipline?.toString()}
            base={{ q, sort }}
            items={disciplines.map((d) => ({ value: String(d.id), label: d.title }))}
          />
        </SectionHero>
        <div className="container py-8">
          <FilterBar
            q={q}
            placeholder="Search degrees, e.g. BBA, BCA, MBBS..."
            fields={[{ name: "discipline", label: "All disciplines", value: discipline?.toString(), options: disciplines.map((d) => ({ value: String(d.id), label: d.title })) }]}
          />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No degrees found" message="We couldn't find any degrees matching your criteria." href="/degree" linkLabel="Browse all degrees" />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
                {result.items.map((d, i) => {
                  const colleges = degreeCounts[d.id] ?? 0;
                  return (
                    <ItemCard
                      key={d.id}
                      href={`/degree/${d.slug}`}
                      image={d.featuredImage || degreeImage(d.title, d.shortName)}
                      title={d.title}
                      subtitle={d.shortName ?? undefined}
                      aspect="aspect-[16/10]"
                      index={i}
                      footer={colleges ? `${colleges} college${colleges === 1 ? "" : "s"} offer this` : "View degree details"}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <Pagination pathname="/degree" params={{ q, discipline: discipline?.toString(), sort }} page={result.page} pages={result.pages} />

        <SeoCopy
          title="Bachelor's and master's degrees in Nepal, explained"
          paragraphs={[
            "Undergraduate study in Nepal is dominated by a handful of degrees. In technology, students choose between BSc CSIT (Tribhuvan University, four years), BIT, BCA and BSc IT, each with a different balance of theory, mathematics and practical work. In management, BBA, BBM and BBS lead to MBA and MBS at postgraduate level. Engineering routes run through IOE-affiliated BE programmes, medicine through MBBS after CEE, and hospitality through BHM.",
            "The same degree title can be delivered very differently depending on the university awarding it and the college teaching it. Fee ranges for a full bachelor's program typically run from a few lakh rupees at public constituent campuses to well over ten lakh at private and internationally affiliated colleges, before scholarships.",
            "Open any degree below to see the colleges that offer it, the discipline it belongs to, entry requirements and related degrees. Then use the comparison tool to line up three colleges side by side, or check your eligibility with the GPA converter.",
          ]}
          points={[
            "Which university awards the degree",
            "Eligibility after +2 or A-Levels, and the entrance exam required",
            "Duration in years and semesters",
            "Total fee range and available scholarships",
            "Colleges offering the degree near you",
            "Career paths and further study options",
          ]}
          links={[
            { href: "/colleges", label: "Colleges offering these degrees" },
            { href: "/disciplines", label: "Browse by field of study" },
            { href: "/exams", label: "Entrance exams and dates" },
            { href: "/tools?tab=gpa", label: "Check your GPA eligibility" },
            { href: "/tools?tab=cost", label: "Estimate your total cost" },
          ]}
        />
        </div>
      </>
    );
  }

  /* ---------- Disciplines ---------- */
  if (section === "disciplines") {
    const items = listDisciplines();
    return (
      <>
        <SectionHero section={section} count={items.length} countLabel="Disciplines" />
        <div className="container py-8">
          {items.length === 0 ? (
            <EmptyState title="No disciplines available" message="Disciplines will appear here soon." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
              {items.map((d) => (
                <ItemCard key={d.id} href={`/disciplines/${d.slug}`} image={d.featuredImage || disciplineImage(d.slug, d.title)} title={d.title} body={excerpt(d.description, 120)} footer="View degrees ›" />
              ))}
            </div>
          )}
        </div>
      </>
    );
  }

  /* ---------- Programmes ---------- */
  if (section === "programs") {
    const result = listPrograms({ q, page });
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Programmes" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search programmes, e.g. Law, Management..." fields={[]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No programs found" message="Try a different search term." />
            ) : (
              <Grid cols="lg:grid-cols-3">
                {result.items.map((p) => (
                  <ItemCard
                    key={p.id}
                    href={`/programs/${p.slug}`}
                    image={degreeImage(p.title, p.code)}
                    title={p.title}
                    subtitle={p.levelName ?? p.code ?? "Programme"}
                    body={excerpt(p.metaDescription ?? p.careers ?? p.curriculum, 120)}
                    badges={[p.deliveryType ?? "", p.duration ?? ""].filter(Boolean)}
                    aspect="aspect-[16/7]"
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/programs" params={{ q }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Blogs ---------- */
  if (section === "blogs") {
    const sort = one(sp.sort) || undefined;
    const [result, categories] = [listBlogs({ q, page, category, sort }), categoryOptions("blogs")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Articles">
          <ChipRow label="Category" pathname="/blogs" param="category" active={category} base={{ q }} items={categories} />
        </SectionHero>
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search articles..." fields={[{ name: "category", label: "All categories", value: category, options: categories }]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No blogs found" message="We couldn't find any articles matching your criteria." href="/blogs" linkLabel="Clear filters" />
            ) : (
              <Grid>
                {result.items.map((b) => (
                  <ItemCard
                    key={b.id}
                    href={`/blogs/${b.slug}`}
                    image={b.featuredImage}
                    title={b.title}
                    subtitle={b.category}
                    body={excerpt(b.description ?? b.metaDescription, 140)}
                    footer={[formatDate(b.createdAt), b.author].filter(Boolean).join(" · ")}
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/blogs" params={{ q, category }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- News ---------- */
  if (section === "news") {
    const [result, categories] = [listNews({ q, page, category }), categoryOptions("news")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Notices">
          <ChipRow label="Category" pathname="/news" param="category" active={category} base={{ q }} items={categories} />
        </SectionHero>
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search news & notices..." fields={[{ name: "category", label: "All categories", value: category, options: categories }]} />
          <ul className="mt-8 overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
            {result.items.length === 0 && <li className="p-8 text-center text-sm text-[#86868b]">No news found.</li>}
            {result.items.map((n) => (
              <li key={n.id}>
                <Link href={`/news/${n.slug}`} className="flex flex-col gap-1 border-b border-black/[0.07] px-5 py-4 transition-colors last:border-0 hover:bg-[#fbfbfd] md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium tracking-[-0.012em] text-[#1d1d1f]">{n.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-sm text-[#86868b]">{excerpt(n.description, 140)}</p>
                  </div>
                  <div className="shrink-0 text-[12px] text-[#86868b]">
                    {[n.category, formatDate(n.createdAt)].filter(Boolean).join(" · ")}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination pathname="/news" params={{ q, category }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Events ---------- */
  if (section === "events") {
    const [result, categories] = [listEvents({ q, page, category }), categoryOptions("events")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Events">
          <ChipRow label="Category" pathname="/events" param="category" active={category} base={{ q }} items={categories} />
        </SectionHero>
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search events..." fields={[{ name: "category", label: "All categories", value: category, options: categories }]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No events found" message="We couldn't find any events scheduled. Please check back later." href="/events" linkLabel="Clear search" />
            ) : (
              <Grid>
                {result.items.map((e) => (
                  <ItemCard
                    key={e.id}
                    href={`/events/${e.slug}`}
                    image={e.image}
                    title={e.title}
                    subtitle={e.category}
                    body={excerpt(e.metaDescription ?? e.description, 130)}
                    footer={e.eventHost ? `Hosted by ${e.eventHost}` : undefined}
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/events" params={{ q, category }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Scholarships ---------- */
  if (section === "scholarship") {
    const sort = one(sp.sort) || undefined;
    const [result, categories] = [listScholarships({ q, page, category, sort }), categoryOptions("scholarships")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Scholarships">
          <ChipRow dark label="Level" pathname="/scholarship" param="category" active={category} base={{ q }} items={categories} />
        </SectionHero>
        <div className="container py-8">
          <div className="mb-5 empty:hidden">
            <AdSlot page="scholarship" position="listing-card" />
          </div>
          <FilterBar q={q} placeholder="Search scholarships..." fields={[{ name: "category", label: "All levels", value: category, options: categories }]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No scholarships currently available" message="Check back soon for new scholarship opportunities." href="/scholarship" linkLabel="Clear all filters" />
            ) : (
              <Grid>
                {result.items.map((sc) => (
                  <ItemCard
                    key={sc.id}
                    href={`/scholarship/${sc.slug}`}
                    image={sc.featuredImage || CATEGORY_IMAGES.convocation}
                    title={sc.name}
                    subtitle={sc.category}
                    body={excerpt(sc.description, 130)}
                    footer={[sc.amount, sc.applicationDeadline ? formatDateLabel(sc.applicationDeadline, "Deadline") : ""].filter(Boolean).join(" · ") || undefined}
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/scholarship" params={{ q, category, sort }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Consultancies ---------- */
  if (section === "consultancy") {
    const district = one(sp.district) || undefined;
    const province = one(sp.province) || undefined;
    const result = listConsultancies({ q, page, district, province });
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Consultancies" />
        <div className="container py-8">
          <div className="mb-5 space-y-5">
            <LocationFinder />
            <AdSlot page="consultancy" position="listing-card" />
          </div>
          <FilterBar q={q} placeholder="Search consultancies or destinations..." fields={[]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No consultancies found" message="Try a different search term or clear the location filter." href="/consultancy" linkLabel="Clear filters" />
            ) : (
              <Grid>
                {result.items.map((c) => (
                  <ItemCard
                    key={c.id}
                    href={`/consultancy/${c.slug}`}
                    image={c.featuredImage}
                    logo={resolveInstitutionLogo(c.slug, c.logo)}
                    logoKind="consultancy"
                    title={c.title}
                    subtitle={placeLabel(c)}
                    body={excerpt(c.description, 130)}
                    badges={[c.isVerified ? "Verified" : "Unverified", c.destination ?? "", c.pinned ? "Featured" : ""].filter(Boolean)}
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/consultancy" params={{ q, district, province }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Short term courses ---------- */
  if (section === "short-term-courses") {
    const result = listShortCourses({ q, page });
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Courses" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search short courses..." fields={[]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No courses found" message="We couldn't find any courses matching your criteria." />
            ) : (
              <Grid>
                {result.items.map((c) => (
                  <ItemCard
                    key={c.id}
                    href={`/short-term-courses/${c.slug}`}
                    image={c.thumbnailImage || CATEGORY_IMAGES.studyNotes}
                    title={c.title}
                    subtitle={c.courseType ?? c.institutionName ?? undefined}
                    body={excerpt(c.description, 120)}
                    badges={[formatPriceLabel(c.price), c.duration ?? "", c.isPremium ? "Premium" : ""].filter(Boolean)}
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/short-term-courses" params={{ q }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Exams ---------- */
  if (section === "exams") {
    const [result, categories] = [listExams({ q, page, category }), categoryOptions("exams")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Exams" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search exams..." fields={[{ name: "category", label: "All exam types", value: category, options: categories }]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No exams found" message="Try a different search or category." />
            ) : (
              <Grid>
                {result.items.map((e) => (
                  <ItemCard
                    key={e.id}
                    href={`/exams/${e.slug}`}
                    image={CATEGORY_IMAGES.pastPapers}
                    title={e.title}
                    subtitle={e.categoryName ?? undefined}
                    body={excerpt(e.description, 130)}
                    badges={[e.levelName ?? "", e.examDate ? formatDateLabel(e.examDate, "Exam:") : ""].filter(Boolean)}
                    aspect="aspect-[16/7]"
                  />
                ))}
              </Grid>
            )}
          </div>
          <Pagination pathname="/exams" params={{ q, category }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Vacancies ---------- */
  if (section === "vacancies") {
    const result = listVacancies({ q, page });
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Openings" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search vacancies..." fields={[]} />
          {result.items.length === 0 ? (
            <div className="mt-8">
              <EmptyState title="No vacancies right now" message="Please check back later for new openings." />
            </div>
          ) : (
            <ul className="mt-8 space-y-4">
              {result.items.map((v) => (
                <li key={v.id}>
                  <Link href={`/vacancies/${v.slug}`} className="block rounded-[18px] border border-black/[0.07] bg-white p-5 transition-colors hover:bg-[#fbfbfd]">
                    <p className="text-[12px] text-[#86868b]">{v.organization ?? "SARAS"}</p>
                    <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">{v.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-[#86868b]">{excerpt(v.description, 200)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pagination pathname="/vacancies" params={{ q }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Videos ---------- */
  if (section === "watch") {
    const category = one(sp.category) || undefined;
    const [result, categories] = [listVideos({ q, page, category }), categoryOptions("videos")];
    return (
      <>
        <SectionHero section={section} count={result.total} countLabel="Videos" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search videos..." fields={[{ name: "category", label: "All categories", value: category, options: categories }]} />
          <div className="mt-8">
            {result.items.length === 0 ? (
              <EmptyState title="No videos yet" message="We are adding more content soon!" />
            ) : (
              <Grid>
                {result.items.map((v) => {
                  const embed = youtubeEmbed(v.ytLink);
                  return (
                    <article key={v.id} className="overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
                      <div className="aspect-video bg-black">
                        {embed ? (
                          <iframe src={embed} title={v.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
                        ) : imageSrc(v.featuredImage) ? (
                          <img src={imageSrc(v.featuredImage)} alt={v.title} className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="p-4">
                        <h3 className="text-[16px] font-semibold tracking-[-0.012em] text-[#1d1d1f]">{v.title}</h3>
                        <p className="mt-1 line-clamp-2 text-sm text-[#86868b]">{excerpt(v.description, 110)}</p>
                      </div>
                    </article>
                  );
                })}
              </Grid>
            )}
          </div>
          <Pagination pathname="/watch" params={{ q, category }} page={result.page} pages={result.pages} />
        </div>
      </>
    );
  }

  /* ---------- Study materials ---------- */
  if (section === "materials") {
    const tree = getMaterialTree(q);
    return (
      <>
        <SectionHero section={section} count={tree.length} countLabel="Subjects" />
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search notes, e.g. Physics, IOE..." fields={[]} />
          <div className="mt-8">
            {tree.length === 0 ? (
              <EmptyState title="No resources found" message="Try a different search term." />
            ) : (
              <MaterialTree nodes={tree} />
            )}
          </div>
        </div>
      </>
    );
  }

  /* ---------- Global search results ---------- */
  if (section === "search") {
    const r = searchAll(q);
    const groups: { title: string; items: { href: string; title: string; subtitle?: string }[] }[] = [
      { title: "Colleges", items: r.colleges.map((c) => ({ href: `/colleges/${c.slug}`, title: c.name, subtitle: placeLabel(c) })) },
      { title: "Schools", items: r.schools.map((c) => ({ href: `/schools/${c.slug}`, title: c.name, subtitle: c.district ?? undefined })) },
      { title: "Degrees", items: r.degrees.map((d) => ({ href: `/degree/${d.slug}`, title: d.title, subtitle: d.shortName ?? undefined })) },
      { title: "Universities", items: r.universities.map((u) => ({ href: `/universities/${u.slug}`, title: u.fullname })) },
      { title: "Disciplines", items: r.disciplines.map((d) => ({ href: `/disciplines/${d.slug}`, title: d.title })) },
      { title: "Programmes", items: r.programs.map((p) => ({ href: `/programs/${p.slug}`, title: p.title })) },
      { title: "Blogs", items: r.blogs.map((b) => ({ href: `/blogs/${b.slug}`, title: b.title })) },
      { title: "News & Notice", items: r.news.map((n) => ({ href: `/news/${n.slug}`, title: n.title })) },
      { title: "Events", items: r.events.map((e) => ({ href: `/events/${e.slug}`, title: e.title })) },
      { title: "Scholarships", items: r.scholarships.map((x) => ({ href: `/scholarship/${x.slug}`, title: x.name })) },
      { title: "Consultancies", items: r.consultancies.map((c) => ({ href: `/consultancy/${c.slug}`, title: c.title })) },
      {
        title: "Jobs & Internships",
        items: r.jobs.map((j) => ({
          href: `/vacancies/${j.slug}`,
          title: j.title,
          subtitle: [j.organization, j.jobType].filter(Boolean).join(" · ") || undefined,
        })),
      },
      { title: "Exams", items: r.exams.map((e) => ({ href: `/exams/${e.slug}`, title: e.title })) },
      { title: "Videos", items: r.videos.map((v) => ({ href: "/watch", title: v.title })) },
    ].filter((g) => g.items.length > 0);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    return (
      <>
        <SectionHero section={section} count={q ? total : undefined} countLabel="matches">
          <div className="flex flex-wrap gap-2">
            {["colleges", "degrees", "scholarships", "exams", "materials"].map((t) => (
              <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip">
                {t}
              </Link>
            ))}
          </div>
        </SectionHero>
        <div className="container py-8">
          <FilterBar q={q} placeholder="Search colleges, degrees, universities..." fields={[]} />
          <div className="mt-8 space-y-10">
            {!q && <EmptyState title="Start searching" message="Type a college, degree, university or exam name above." />}
            {q && groups.length === 0 && <EmptyState title="No results found" message={`We couldn't find anything for “${q}”. Try a broader term.`} />}
            {groups.map((g, gi) => (
              <section key={g.title}>
                <div className="mb-4 flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-[28px] font-semibold tabular-nums text-[#d2d2d7]">{String(gi + 1).padStart(2, "0")}</span>
                    <div>
                      <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{g.title}</h2>
                      <p className="text-[12px] text-[#86868b]">{g.items.length} match{g.items.length === 1 ? "" : "es"}</p>
                    </div>
                  </div>
                </div>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {g.items.map((it) => (
                    <li key={it.href + it.title}>
                      <Link
                        href={it.href}
                        className="group flex items-center justify-between gap-3 rounded-[14px] border border-black/[0.07] bg-white p-4 transition-colors hover:bg-[#f5f5f7]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1d1d1f] transition-colors group-hover:text-[#1f3a93]">{it.title}</span>
                          {it.subtitle && <span className="mt-0.5 block truncate text-[13px] text-[#86868b]">{it.subtitle}</span>}
                        </span>
                        <span className="shrink-0 text-[#c7c7cc] transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-[#1f3a93]">›</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </>
    );
  }

  /* ---------- Static pages built from data ---------- */
  if (section === "faqs") {
    const config = getSiteConfig();
    const faqs = parseFaq(config.site_faq).map((f) => ({
      question: brandCopy(f.question),
      answer: brandCopy(f.answer),
    }));
    return (
      <>
        <SectionHero section="faqs" faqs={faqs} />
        <div className="container max-w-3xl py-10">
          <div className="space-y-3">
            {faqs.map((f, i) => (
              <details key={`${f.question}-${i}`} className="group rounded-[14px] border border-black/[0.07] bg-white p-4">
                <summary className="cursor-pointer list-none text-[16px] font-medium tracking-[-0.012em] text-[#16181d]">{f.question}</summary>
                <SafeHtml html={f.answer} className="mt-3 text-sm" />
              </details>
            ))}
          </div>
        </div>
      </>
    );
  }

  if (section === "admission") {
    const [exams, programs] = [listExams({ page: 1 }), listPrograms({ page: 1 })];
    return (
      <>
        <SectionHero section="admission" />
        <div className="container grid grid-cols-1 gap-10 py-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SectionTitle title="Entrance & admission exams" href="/exams" />
            <ul className="space-y-3">
              {exams.items.map((e) => (
                <li key={e.id}>
                  <Link href={`/exams/${e.slug}`} className="flex items-center justify-between rounded-[14px] border border-black/[0.07] bg-white p-4 transition-colors hover:bg-[#fbfbfd]">
                    <span className="text-[15px] font-medium text-[#1d1d1f]">{e.title}</span>
                    <span className="shrink-0 text-[12px] text-[#86868b]">{[e.openingDate && formatDateLabel(e.openingDate, "Opens"), e.closingDate && formatDateLabel(e.closingDate, "Closes")].filter(Boolean).join(" · ") || (e.examDate ? formatDateLabel(e.examDate, "Exam") : "Date to be confirmed")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <SectionTitle title="Popular programs" href="/programs" />
            <ul className="space-y-2">
              {programs.items.map((p) => (
                <li key={p.id}>
                  <Link href={`/programs/${p.slug}`} className="text-sm font-medium text-[#1f3a93] hover:underline">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </>
    );
  }

  if (section === "career") {
    const jobs = listVacancies({ page: 1 });
    const liveRoles = jobs.items.filter((v) => !isPreviewJob(v));
    return (
      <>
        <SectionHero section="career" />
        <div className="container grid grid-cols-1 gap-10 py-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SectionTitle title="Open positions" />
            {liveRoles.length === 0 ? (
              <EmptyState title="No open positions right now" message="There are no confirmed open roles at SARAS at the moment. Send us a note and we will keep it on file, or browse the student jobs board." href="/jobs" linkLabel="View student jobs" />
            ) : (
              <ul className="space-y-4">
                {liveRoles.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vacancies/${v.slug}`} className="block rounded-[18px] border border-black/[0.07] bg-white p-5 hover:shadow-md">
                      <h3 className="text-[16px] font-semibold tracking-[-0.012em] text-[#1d1d1f]">{v.title}</h3>
                      <p className="mt-1 text-sm text-[#86868b]">{excerpt(v.description, 180)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <ContactForm title="Apply or send your CV" subject="Career enquiry" />
          </div>
        </div>
      </>
    );
  }

  if (section === "contact") {
    const config = getSiteConfig();
    return (
      <>
        <SectionHero section="contact" />
        <div className="container grid grid-cols-1 gap-10 py-10 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="rounded-[18px] border border-black/[0.07] bg-white p-6 shadow-none">
              <h2 className="text-[19px] font-semibold">Head office</h2>
              <Facts
                items={[
                  { label: "Address", value: config.contact_address },
                  { label: "Phone", value: config.contact_phone },
                  {
                    label: "Email",
                    value: config.contact_email && !/merouni\.com/i.test(config.contact_email) ? config.contact_email : SITE.email,
                  },
                ]}
              />
            </div>
          </div>
          <div className="lg:col-span-2">
            <ContactForm key={one(sp.subject) || "default"} subject={one(sp.subject) || undefined} title="Send us a message" />
          </div>
        </div>
      </>
    );
  }

  if (section === "membership") {
    const config = getSiteConfig();
    return (
      <>
        <SectionHero section="membership" />
        <div className="container pt-10">
          <div className="grid gap-4 rounded-[22px] border border-black/[0.08] bg-[#f5f4f0] p-6 md:grid-cols-2 md:items-center md:p-8">
            <div>
              <p className="eyebrow">Institution portal</p>
              <h2 className="font-display mt-1 text-[1.45rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                Manage your school, college or university on SARAS
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#424245]">
                Search for your existing SARAS listing to claim representative access, or submit a new institution for Super Admin review. Basic listings are free, and verification is independent of paid plans.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link href="/register-institution" className="btn btn-primary">
                Register your institution
              </Link>
              <Link href="/institution" className="btn btn-secondary">
                Institution sign in
              </Link>
            </div>
          </div>
        </div>
        <div className="container grid grid-cols-1 gap-10 py-10 lg:grid-cols-3">
          <div className="prose-saras lg:col-span-2">
            <SafeHtml html={config.legal_membership_pricing} rebrand />
          </div>
          <div>
            <ContactForm title="Membership enquiry" subject="Membership enquiry" />
          </div>
        </div>
      </>
    );
  }

  /* ---------- Legal / CMS pages from site_config ---------- */
  const legal = LEGAL_PAGES[section];
  if (legal) {
    const config = getSiteConfig();
    const body: ReactNode = <SafeHtml html={config[legal.configKey]} rebrand />;
    return (
      <>
        <SectionHero section={section} override={{ title: legal.title, description: legal.description, h1: legal.title }} />
        <div className="container max-w-4xl py-10">
          <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-10">{body}</article>
        </div>
      </>
    );
  }

  notFound();
}
