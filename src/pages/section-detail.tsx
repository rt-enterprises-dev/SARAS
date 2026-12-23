/* eslint-disable @next/next/no-img-element */
// Generic detail route for every entity on SARAS:
// /colleges/[slug], /schools/[slug], /universities/[slug], /degree/[slug], /disciplines/[slug],
// /programs/[slug], /blogs/[slug], /news/[slug], /events/[slug], /scholarship/[slug],
// /consultancy/[slug], /short-term-courses/[slug], /exams/[slug], /vacancies/[slug].
import Link from "@/shims/next-link";
import { notFound } from "@/shims/next-navigation";
import type { ReactNode } from "react";
import { ShareButtons } from "@/components/client";
import { InstitutionLogo } from "@/components/institution-logo";
import { InstitutionGallery } from "@/components/institution-gallery";
import { InstitutionBanner } from "@/components/institution-banner";
import { ProfileAtAGlance, ProfileLinksCard, ProgrammeTable } from "@/components/institution-profile";
import { ScoreBadge, ScorePanel } from "@/components/score-panel";
import { toScoreView } from "@/lib/scoring";
import { DetailActionBar, SaveCourseButton } from "@/components/student-context";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { CATEGORY_IMAGES, degreeImage, disciplineImage, inferInstitutionKind, institutionCover, type InstitutionKind } from "@/lib/media";
import { Reveal, ScrollScale, SectionNav, TextReveal } from "@/components/motion";
import { Accordion } from "@/components/interactive";
import { Badge, EmptyState, Facts, ItemCard, SafeHtml, SectionTitle } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import {
  getBlog,
  getConsultancy,
  getDegree,
  getScoreRow,
  institutionStudyResources,
  getDiscipline,
  getEvent,
  getExam,
  getInstitution,
  getNews,
  getProgram,
  getScholarship,
  getShortCourse,
  getUniversity,
  getVacancy,
} from "@/lib/queries";
import { institutionFaqs, institutionSummary, listWords, mapsSearchUrl, placeLabel, publicVerificationLabel, examSummary, consultancySummary, degreeSummary, disciplineSummary, scholarshipSummary, programSummary, universitySummary } from "@/lib/copy";
import { getConsultancyEvidence, getJobMeta, getListingVerificationMeta, getResourceSourceMeta, isPast, todayStr } from "@/lib/site-data";
import {
  dedupeParts,
  excerpt,
  formatDate,
  formatPriceLabel,
  imageSrc,
  instHref,
  isPreviewJob,
  safeHttpUrl,
  stripHtml,
  youtubeEmbed,
} from "@/lib/site";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  canonical,
  canonicalImage,
  collectionPageJsonLd,
  courseJsonLd,
  eventJsonLd,
  examJsonLd,
  institutionJsonLd,
  itemListJsonLd,
  jobPostingJsonLd,
  scholarshipJsonLd,
  universityJsonLd,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: { section: string; slug: string } };
type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Inst = NonNullable<Awaited<ReturnType<typeof getInstitution>>>;

const list = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const str = (v: unknown): string | null => (v === null || v === undefined || v === "" ? null : String(v));

function metaFor(
  section: string,
  slug: string,
): { title: string; description?: string; image?: string | null } | null {
  switch (section) {
    case "colleges":
    case "schools": {
      const x = getInstitution(slug, section === "schools" ? "School" : "College");
      if (!x) return null;
      const summary = institutionSummary({
        name: x.name,
        levels: x.levels,
        instituteType: x.instituteType,
        city: x.city,
        district: x.district,
        degrees: x.degrees,
        universities: x.universities,
      });
      return { title: x.name, description: x.metaDescription?.trim() || summary.slice(0, 300), image: x.featuredImg };
    }
    case "universities": {
      const x = getUniversity(slug);
      return x ? { title: x.fullname, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "degree": {
      const x = getDegree(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "disciplines": {
      const x = getDiscipline(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160) } : null;
    }
    case "programs": {
      const x = getProgram(slug);
      // A degree and its programme often have the same name, so the browser title says which one this is.
      return x ? { title: `${x.title} programme guide`, description: excerpt(x.metaDescription ?? x.careers, 160), image: null } : null;
    }
    case "blogs": {
      const x = getBlog(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "news": {
      const x = getNews(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "events": {
      const x = getEvent(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160) } : null;
    }
    case "scholarship": {
      const x = getScholarship(slug);
      return x ? { title: x.name, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "consultancy": {
      const x = getConsultancy(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    case "short-term-courses": {
      const x = getShortCourse(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.thumbnailImage } : null;
    }
    case "exams": {
      const x = getExam(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: null } : null;
    }
    case "vacancies": {
      const x = getVacancy(slug);
      return x ? { title: x.title, description: excerpt(x.metaDescription ?? x.description, 160), image: x.featuredImage } : null;
    }
    default:
      return null;
  }
}

export function generateMetadata({ params }: Props) {
  const { section, slug } = params;
  const m = metaFor(section, slug);
  if (!m) return { title: "Not found" };

  const path = `/${section}/${slug}`;
  const image = imageSrc(m.image) || "/images/hero-campus.jpg";
  const description = m.description || `${m.title}: location, degrees, fees and contact details on SARAS.`;
  const kind = section === "blogs" ? "article" : section === "news" ? "article" : "website";

  return {
    title: m.title,
    description,
    alternates: { canonical: canonical(path) },
    openGraph: {
      type: kind as "website" | "article",
      url: canonical(path),
      siteName: "SARAS",
      title: `${m.title} | SARAS`,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: m.title }],
    },
    twitter: { card: "summary_large_image", title: `${m.title} | SARAS`, description, images: [image] },
  };
}

/* ------------------------------------------------------------------ */
/* Shared layout pieces                                                 */
/* ------------------------------------------------------------------ */
function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#86868b]" aria-label="Breadcrumb">
      <Link href="/" className="transition-colors hover:text-[#1d1d1f]">
        Home
      </Link>
      {items.map((it, i) => (
        <span key={`${it.label}-${i}`} className="flex items-center gap-1.5">
          <span className="text-[#d2d2d7]">/</span>
          {it.href ? (
            <Link href={it.href} className="transition-colors hover:text-[#1d1d1f]">
              {it.label}
            </Link>
          ) : (
            <span className="line-clamp-1 max-w-[260px] text-[#1d1d1f]">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function Hero({
  title,
  subtitle,
  image,
  imageNote,
  imageAlt,
  logo,
  logoKind,
  badges = [],
  children,
  banner = false,
  bannerNote,
  logoSize = "large",
  logoPosition = "bottom-left",
}: {
  title: string;
  subtitle?: string | null;
  image?: string | null;
  imageNote?: string | null;
  imageAlt?: string | null;
  logo?: string | null;
  logoKind?: InstitutionKind;
  badges?: string[];
  children?: ReactNode;
  banner?: boolean;
  bannerNote?: string | null;
  logoSize?: "small" | "medium" | "large";
  logoPosition?: "bottom-left" | "top-left";
}) {
  const img = imageSrc(image);
  const showLogo = Boolean(logoKind || imageSrc(logo));
  if (banner && img) {
    return (
      <InstitutionBanner
        title={title}
        subtitle={subtitle}
        image={img}
        imageAlt={imageAlt}
        imageNote={bannerNote}
        logo={logo}
        logoKind={logoKind}
        logoSize={logoSize}
        logoPosition={logoPosition}
        badges={badges}
      >
        {children}
      </InstitutionBanner>
    );
  }

  return (
    <section className="border-b border-black/[0.07] bg-white">
      <div className="container pb-8 pt-8 md:pb-10 md:pt-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          {showLogo && (
            <InstitutionLogo name={title} logo={logo} kind={logoKind ?? "college"} size={76} className="md:h-20 md:w-20" />
          )}
          <div className="min-w-0 flex-1">
            {badges.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {badges.map((b) => (
                  <span key={b} className="rounded-full bg-black/[0.05] px-2.5 py-[3px] text-[11px] font-medium text-[#424245]">
                    {b}
                  </span>
                ))}
              </div>
            )}
            <h1 className="font-display text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#1d1d1f] md:text-[2.5rem]">
              <TextReveal text={title} stagger={0.035} duration={0.8} />
            </h1>
            {subtitle && <p className="mt-2 text-[15px] text-[#86868b]">{subtitle}</p>}
          </div>
          {children}
        </div>
        {img && (
          <figure className="mt-7">
            <div className="overflow-hidden rounded-[18px] bg-[#f5f5f7]">
              <ScrollScale from={1.08} to={1} className="max-h-[380px]">
                <img src={img} alt={imageNote ? `${title}: ${imageNote}` : title} className="max-h-[380px] w-full object-cover object-center" />
              </ScrollScale>
            </div>
            {imageNote && (
              <figcaption className="mt-2 text-[11.5px] text-[#6e7178]">{imageNote}</figcaption>
            )}
          </figure>
        )}
      </div>
    </section>
  );
}

function Sec({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <Reveal y={20}>
      <section id={id} className="scroll-mt-24 rounded-[18px] border border-black/[0.07] bg-white p-5 md:p-7">
        <h2 className="mb-4 text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{title}</h2>
        {children}
      </section>
    </Reveal>
  );
}

function Aside({ children }: { children: ReactNode }) {
  return <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">{children}</aside>;
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[18px] border border-black/[0.07] bg-white p-5">{children}</div>
  );
}

function TwoCol({ children }: { children: ReactNode }) {
  return <div className="container grid grid-cols-1 gap-8 py-10 lg:grid-cols-3">{children}</div>;
}

function Chip({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="chip !max-w-full !whitespace-normal break-words text-left"
    >
      {label}
    </Link>
  );
}

function ExternalLink({ href, label }: { href: string; label: string }) {
  const safe = safeHttpUrl(href);
  if (!safe) return null;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="btn btn-primary w-full"
    >
      {label}
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Colleges & schools                                                   */
/* ------------------------------------------------------------------ */
export function InstitutionDetail({
  inst,
  section,
  scoreRow,
  resources,
}: {
  inst: Inst;
  section: string;
  scoreRow: Awaited<ReturnType<typeof getScoreRow>>;
  resources: Awaited<ReturnType<typeof institutionStudyResources>>;
}) {
  const scoreView = toScoreView(scoreRow, inst.id, "institution");
  const isSchool = section === "schools";
  const base = isSchool ? "/schools" : "/colleges";
  const programs = list(inst.programs);
  const rankings = list(inst.rankings);
  const facilities = list(inst.facilities);
  const contacts = list(inst.contacts);
  const summary = institutionSummary({
    name: inst.name,
    levels: inst.levels,
    instituteType: inst.instituteType,
    city: inst.city,
    district: inst.district,
    degrees: inst.degrees,
    universities: inst.universities,
  });
  const faqs = institutionFaqs({
    name: inst.name,
    instituteType: inst.instituteType,
    city: inst.city,
    district: inst.district,
    degrees: inst.degrees,
    universities: inst.universities,
  });
  const instMeta = getListingVerificationMeta(inst.slug);
  const place = placeLabel(inst);
  const mapUrl = safeHttpUrl(inst.googleMapUrl) || mapsSearchUrl(inst.name, inst);
  const address = dedupeParts([inst.street, inst.city, inst.district]).join(", ") || "Address not listed yet";
  const sections = [
    { id: "overview", label: "Overview" },
    { id: "programs", label: "Programmes & fees" },
    { id: "degrees", label: "Degrees" },
    { id: "facilities", label: "Facilities" },
    ...(Array.isArray(inst.gallery) && inst.gallery.length > 0 ? [{ id: "gallery", label: "Photos & Gallery" }] : []),
    { id: "admissions", label: "Admissions" },
    { id: "score", label: "Objective Score" },
    { id: "fees", label: "Fees & Funding" },
    { id: "access", label: "Getting There" },
    { id: "sources", label: "Sources" },
    { id: "resources", label: "Study Resources" },
    { id: "faqs", label: "FAQs" },
    { id: "contact", label: "Contact & Map" },
  ];
  const resolvedLogo = resolveInstitutionLogo(inst.slug, inst.logo);
  const logoKind = isSchool ? inferInstitutionKind(["School"], inst.schoolCategories) : "college";
  const cover = institutionCover(inst.name, logoKind, inst.bannerImage ?? inst.featuredImg);
  const degreeTitlesAll = inst.degrees.map((dd) => dd.shortName || dd.title);
  const highlights: string[] = [];
  if (inst.degrees.length > 0) {
    highlights.push(
      inst.degrees.length === 1
        ? `One degree is listed: ${inst.degrees[0].title}.`
        : `${inst.degrees.length} degrees are listed, including ${listWords(degreeTitlesAll, 3)}.`,
    );
  } else {
    highlights.push("No degrees are listed on SARAS for this institution yet: confirm programmes directly.");
  }
  if (inst.universities.length > 0) {
    highlights.push(`Affiliation recorded with ${listWords(inst.universities.map((u) => u.fullname), 2)}.`);
  }
  if (facilities.length > 0) {
    highlights.push(
      `${facilities.length} ${facilities.length === 1 ? "facility is" : "facilities are"} listed: ${listWords(facilities.map((f) => String(f.title ?? "Facility")), 4)}.`,
    );
  }
  if (inst.district || inst.city) {
    highlights.push(`Located in ${placeLabel(inst)}.`);
  }
  if (scoreView.overall !== null) {
    highlights.push(
      `SARAS has verified ${scoreView.verifiedCount} of 7 criteria, giving an institutional score of ${scoreView.overall}/100.`,
    );
  } else {
    highlights.push("No institutional score is published yet: criteria are shown as pending until evidence is verified.");
  }
  const degreeTitles = inst.degrees.map((d) => (d.shortName ? `${d.shortName}: ${d.title}` : d.title));
  const faqGraph = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.slice(0, 12).map((f) => ({
          "@type": "Question",
          name: String(f.question ?? "").trim(),
          acceptedAnswer: { "@type": "Answer", text: stripHtml(String(f.answer ?? "")).slice(0, 1200) },
        })),
      }
    : null;

  return (
    <>
      <JsonLd
        data={[
          institutionJsonLd(
            { ...inst, logo: resolvedLogo, degrees: inst.degrees, universities: inst.universities },
            `${base}/${inst.slug}`,
          ),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: isSchool ? "Schools in Nepal" : "Colleges in Nepal", path: base },
            { name: inst.name, path: `${base}/${inst.slug}` },
          ]),
          faqGraph,
        ]}
      />
      <Hero
        title={inst.name}
        subtitle={placeLabel(inst)}
        image={cover.src}
        imageNote={cover.illustrative ? "Illustrative image, not a photograph of this campus." : null}
        imageAlt={inst.bannerAlt ?? cover.alt}
        logo={resolvedLogo}
        logoKind={logoKind}
        banner
        bannerNote={cover.illustrative ? "Illustrative cover image, not a photograph of this campus." : null}
        logoSize={(inst.logoSize as "small" | "medium" | "large" | undefined) ?? "large"}
        logoPosition={(inst.logoPosition as "bottom-left" | "top-left" | undefined) ?? "bottom-left"}
        badges={[instMeta?.featured ? "Featured" : "", inst.instituteType ?? "", ...inst.levels, publicVerificationLabel(inst.verificationStatus, inst.isVerified)].filter(Boolean)}
      >
        <DetailActionBar
          item={{
            slug: inst.slug,
            name: inst.name,
            href: `${base}/${inst.slug}`,
            image: inst.featuredImg,
            logo: resolvedLogo,
            district: inst.district,
            instituteType: inst.instituteType,
          }}
          degreeTitles={degreeTitles}
        />
      </Hero>
      <div className="container pt-4">
        <Crumbs items={[{ href: base, label: isSchool ? "Schools" : "Colleges" }, { label: inst.name }]} />
        <SectionNav items={sections} />
        {!isSchool && <div className="pt-6"><ProfileAtAGlance degrees={inst.degrees.length} affiliation={inst.universities.map((u) => u.fullname).join(", ") || null} location={place} admission={inst.admissionStatus === "unverified" ? "Not yet verified" : inst.admissionStatus ? `Admissions ${inst.admissionStatus}` : "Not listed"} /></div>}
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec id="overview" title={`About ${inst.name}`}>
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">{summary}</p>
            {inst.description && !inst.description.includes("included in the SARAS starter directory") && (
              <div className="mt-4">
                <SafeHtml html={inst.description} className="text-[15px]" />
              </div>
            )}
            {instMeta?.studentSupport && (
              <div className="mt-5 rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">Student support</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#424245]">{instMeta.studentSupport}</p>
              </div>
            )}
            {highlights.length > 0 && (
              <div className="mt-5 rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">
                  What the listing tells you
                </p>
                <ul className="mt-2 space-y-1.5">
                  {highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-[#424245]">
                      <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b88c3e]" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Location</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[#16181d]">{place}</dd>
                <dd className="mt-1 text-[13px] text-[#6e7178]">{address}</dd>
                <dd className="mt-3">
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    Open in Google Maps ›
                  </a>
                </dd>
              </div>
              <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Type &amp; level</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[#16181d]">{inst.instituteType ?? "Not listed"}</dd>
                <dd className="mt-1 text-[13px] text-[#6e7178]">{inst.levels.join(" & ") || "Institution"}</dd>
              </div>
            </dl>
            {inst.feeStructure && <div className="mt-6"><h3 className="mb-2 text-[16px] font-semibold text-[#16181d]">Fee structure</h3><SafeHtml html={inst.feeStructure} /></div>}
            {inst.placement && <div className="mt-6"><h3 className="mb-2 text-[16px] font-semibold text-[#16181d]">Placement</h3><SafeHtml html={inst.placement} /></div>}
            {inst.scholarship && <div className="mt-6"><h3 className="mb-2 text-[16px] font-semibold text-[#16181d]">Scholarship</h3><SafeHtml html={inst.scholarship} /></div>}
          </Sec>

          <Sec id="programs" title={isSchool ? "School programmes and streams" : "Courses and programmes"}>
            <ProgrammeTable programmes={programs.map((p, i) => {
              const title = String(p.degree?.title ?? p.program?.title ?? p.title ?? p.name ?? `Programme ${i + 1}`);
              const degree = inst.degrees.find((d) => d.title === title || d.shortName === title);
              return { title, duration: str(p.duration), fee: str(p.fee), href: degree ? `/degree/${degree.slug}` : null };
            })} />
            {inst.universities.length > 0 && <p className="mt-4 text-[13px] leading-relaxed text-[#6e7178]">Listed affiliation: {inst.universities.map((u) => u.fullname).join(", ")}. Confirm current programme approval with the awarding university.</p>}
          </Sec>

          <Sec id="degrees" title="Degrees offered">
            {inst.degrees.length === 0 ? (
              <p className="text-[14px] text-[#86868b]">No degrees listed.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {inst.degrees.map((d) => (
                  <Chip key={d.id} href={`/degree/${d.slug}`} label={d.shortName ? `${d.shortName} · ${d.title}` : d.title} />
                ))}
              </div>
            )}
            {rankings.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-2 text-[16px] font-semibold text-[#1d1d1f]">Rankings</h3>
                <ul className="divide-y divide-black/[0.07] text-[14px]">
                  {rankings.map((r, i) => (
                    <li key={r.id ?? i} className="flex items-center justify-between py-2">
                      <span className="text-[#424245]">{r.degree?.title ?? "Overall"}</span>
                      <Badge>#{str(r.rank) ?? "Not listed"}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Sec>

          <Sec id="facilities" title="Facilities">
            {facilities.length === 0 ? (
              <p className="text-[14px] text-[#86868b]">No facilities listed yet.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {facilities.map((f, i) => (
                  <div key={i} className="flex gap-3 rounded-[14px] border border-black/[0.07] p-4">
                    <span className="text-[20px]">{str(f.icon) ?? "•"}</span>
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#1d1d1f]">{str(f.title)?.trim()}</h3>
                      <p className="mt-1 text-[14px] text-[#86868b]">{str(f.description)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Sec>

          <Sec id="admissions" title="Admissions & faculty">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Admission status</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[#16181d]">
                  {inst.admissionStatus === "unverified" ? "Not yet verified" : `Admissions ${inst.admissionStatus}`}
                </dd>
                {inst.admissionDeadline && <dd className="mt-1 text-[13px] text-[#6e7178]">Deadline: {inst.admissionDeadline}</dd>}
                {safeHttpUrl(inst.admissionUrl) && (
                  <dd className="mt-2">
                    <a href={safeHttpUrl(inst.admissionUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                      Official admission page ›
                    </a>
                  </dd>
                )}
              </div>
              <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Faculty information</dt>
                <dd className="mt-1 text-[13.5px] leading-relaxed text-[#424245]">
                  {inst.facultyInfo || (inst.facultyVerified ? "Verified by the institution." : "Not yet verified. We do not estimate staff numbers or qualifications.")}
                </dd>
              </div>
            </dl>
            {inst.admissionRequirements && (
              <div className="mt-4 rounded-[14px] border border-black/[0.07] p-4">
                <p className="text-[12px] font-medium text-[#6e7178]">Admission requirements</p>
                <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#424245]">{inst.admissionRequirements}</p>
              </div>
            )}
            {(inst.schoolCategories.length > 0 || inst.ageGroupLabel || inst.curriculumType || inst.hasTransportation !== null) && (
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {inst.schoolCategories.length > 0 && (
                  <div className="rounded-[14px] border border-black/[0.07] p-4">
                    <dt className="text-[12px] font-medium text-[#6e7178]">Stages offered</dt>
                    <dd className="mt-1 text-[13.5px] text-[#424245]">{inst.schoolCategories.join(" · ")}</dd>
                  </div>
                )}
                {inst.ageGroupLabel && (
                  <div className="rounded-[14px] border border-black/[0.07] p-4">
                    <dt className="text-[12px] font-medium text-[#6e7178]">Age group</dt>
                    <dd className="mt-1 text-[13.5px] text-[#424245]">{inst.ageGroupLabel}</dd>
                  </div>
                )}
                {inst.curriculumType && (
                  <div className="rounded-[14px] border border-black/[0.07] p-4">
                    <dt className="text-[12px] font-medium text-[#6e7178]">Curriculum</dt>
                    <dd className="mt-1 text-[13.5px] text-[#424245]">{inst.curriculumType}</dd>
                  </div>
                )}
                <div className="rounded-[14px] border border-black/[0.07] p-4">
                  <dt className="text-[12px] font-medium text-[#6e7178]">Transport</dt>
                  <dd className="mt-1 text-[13.5px] text-[#424245]">
                    {inst.hasTransportation === null || !inst.transportationVerified
                      ? "Not yet verified"
                      : inst.hasTransportation
                        ? "Available"
                        : "Not offered"}
                  </dd>
                </div>
              </dl>
            )}
          </Sec>

          <Sec id="score" title="SARAS Institutional Score">
            <ScorePanel view={scoreView} />
          </Sec>

          <Sec id="fees" title="Fees, funding & costs">
            {inst.feeStructure ? (
              <SafeHtml html={inst.feeStructure} />
            ) : (
              <div className="space-y-3 text-[14.5px] leading-relaxed text-[#424245]">
                <p>
                  SARAS has not been given this institution&apos;s current fee schedule, so no figure is shown. Fees
                  change between intakes and are frequently revised, and publishing an old number would mislead you.
                </p>
                <p className="text-[13.5px] text-[#6e7178]">
                  Ask the admissions office for a written breakdown covering tuition, examination, laboratory,
                  internship supervision and any compulsory charges, plus the instalment dates and refund policy.{" "}
                  {inst.websiteUrl ? "The official website is linked in the sidebar." : "Use the contact details below."}
                </p>
              </div>
            )}
            {inst.scholarship && (
              <div className="mt-6">
                <h3 className="mb-2 text-[16px] font-semibold text-[#16181d]">Scholarships &amp; waivers</h3>
                <SafeHtml html={inst.scholarship} />
              </div>
            )}
            {!inst.scholarship && (
              <p className="mt-5 rounded-[12px] bg-[#fbfbfa] p-4 text-[13.5px] leading-relaxed text-[#6e7178]">
                No scholarship or waiver scheme is recorded for this institution. Ask whether merit waivers are based on
                SEE, +2 or entrance results, and how many places are offered each intake.
              </p>
            )}
          </Sec>

          <Sec id="access" title="Getting there & accessibility">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Address</dt>
                <dd className="mt-1 text-[14px] text-[#16181d]">{address}</dd>
                <dd className="mt-2">
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    Open directions in Google Maps ›
                  </a>
                </dd>
              </div>
              <div className="rounded-[14px] border borderd-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <dt className="text-[12px] font-medium text-[#6e7178]">Campus facilities recorded</dt>
                <dd className="mt-1 text-[14px] leading-relaxed text-[#16181d]">
                  {facilities.length > 0
                    ? listWords(facilities.map((f) => String(f.title ?? "Facility")), 8)
                    : "No facilities are listed yet. Ask about laboratories, library, computing, sanitation, drinking water and sports areas."}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[13px] leading-relaxed text-[#6e7178]">
              Before enrolling, visit at the time of day you would attend and check the commute, classroom size,
              ventilation and how students move between floors. SARAS does not record physical accessibility audits for
              every campus; ask the institution directly about step-free access, lifts and toilets.
            </p>
          </Sec>

          <Sec id="sources" title="Sources & verification">
            {(() => {
              const vmeta = getListingVerificationMeta(inst.slug);
              return (
                <>
                  <ul className="space-y-2 text-[13.5px] leading-relaxed text-[#424245]">
                    <li>
                      <span className="font-medium text-[#16181d]">Verification status:</span>{" "}
                      <strong>{publicVerificationLabel(inst.verificationStatus, inst.isVerified)}</strong>
                      {inst.verificationStatus !== "verified" && ". Confirm details directly before applying or paying."}
                    </li>
                    {inst.sourceNote && (
                      <li>
                        <span className="font-medium text-[#16181d]">Source:</span> {inst.sourceNote}
                      </li>
                    )}
                    {inst.verifiedAt && (
                      <li>
                        <span className="font-medium text-[#16181d]">Verified on:</span> {formatDate(inst.verifiedAt)}
                      </li>
                    )}
                    {vmeta?.verification.lastReviewedAt && (
                      <li>
                        <span className="font-medium text-[#16181d]">Last reviewed:</span> {formatDate(vmeta.verification.lastReviewedAt)}
                      </li>
                    )}
                    {vmeta?.verification.expiresAt && (
                      <li>
                        <span className="font-medium text-[#16181d]">Verification review / expiry:</span> {formatDate(vmeta.verification.expiresAt)}
                      </li>
                    )}
                    {safeHttpUrl(inst.sourceUrl) && (
                      <li>
                        <span className="font-medium text-[#16181d]">Primary source:</span>{" "}
                        <a href={safeHttpUrl(inst.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                          Official source
                        </a>
                      </li>
                    )}
                    {inst.updatedAt && (
                      <li>
                        <span className="font-medium text-[#16181d]">Record updated:</span> {formatDate(inst.updatedAt)}
                      </li>
                    )}
                  </ul>
                  <p className="mt-4 text-[12.5px] leading-relaxed text-[#6e7178]">
                    Built from publicly available information and details supplied by institutions. Payment never grants verification.{" "}
                    <Link href="/listing-and-verification-policy" className="font-medium text-[#1f3a93] hover:underline">Read our verification policy</Link>{" "}
                    or{" "}
                    <Link href={`/contact?subject=Correction%20for%20${encodeURIComponent(inst.name)}`} className="font-medium text-[#1f3a93] hover:underline">
                      request a correction
                    </Link>.
                  </p>
                </>
              );
            })()}
          </Sec>

          <Sec id="resources" title="Study resources & papers">
            {resources.notes.length === 0 && resources.papers.length === 0 ? (
              <div>
                <p className="text-[14px] text-[#6e7178]">
                  No study notes or examination papers are linked to this institution yet. Notes and papers are added only
                  when they are written or verified for this institution.
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-[13px]">
                  <Link href="/notes" className="font-medium text-[#1f3a93] hover:underline">Browse all study notes ›</Link>
                  <Link href="/past-papers" className="font-medium text-[#1f3a93] hover:underline">Browse past papers ›</Link>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {resources.notes.length > 0 && (
                  <div>
                    <p className="text-[13px] font-semibold text-[#16181d]">Study notes</p>
                    <ul className="mt-2 divide-y divide-black/[0.06]">
                      {resources.notes.map((n) => (
                        <li key={n.id}>
                          <Link href={`/notes/${n.slug}`} className="group flex items-center justify-between gap-3 py-2.5">
                            <span className="text-[13.5px] text-[#16181d] group-hover:text-[#1f3a93]">
                              {n.subject}
                              {n.chapter ? ` · Chapter ${n.chapter}` : ""}: {n.title}
                            </span>
                            <span aria-hidden className="text-[#c7c7cc] group-hover:text-[#1f3a93]">›</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {resources.papers.length > 0 && (
                  <div>
                    <p className="text-[13px] font-semibold text-[#16181d]">Examination papers</p>
                    <ul className="mt-2 divide-y divide-black/[0.06]">
                      {resources.papers.map((pp) => (
                        <li key={pp.id}>
                          <Link href={`/past-papers/${pp.slug}`} className="group flex items-center justify-between gap-3 py-2.5">
                            <span className="text-[13.5px] text-[#16181d] group-hover:text-[#1f3a93]">
                              {pp.year} · {pp.subject}: {pp.kind === "past_paper" ? "Past paper" : pp.kind === "sample_set" ? "Sample set" : "Model paper"}
                            </span>
                            <span aria-hidden className="text-[#c7c7cc] group-hover:text-[#1f3a93]">›</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Sec>

          <Sec id="faqs" title="FAQs">
            {faqs.length === 0 ? (
              <p className="text-[14px] text-[#86868b]">No FAQs yet.</p>
            ) : (
              <Accordion items={faqs.map((f) => ({ question: String(f.question ?? "").trim(), answer: String(f.answer ?? "") }))} />
            )}
          </Sec>

          {Array.isArray(inst.gallery) && inst.gallery.length > 0 && (
            <Sec id="gallery" title="Photos & Gallery">
              <InstitutionGallery
                name={inst.name}
                photos={(inst.gallery as { url?: unknown; caption?: unknown; alt?: unknown; category?: unknown; id?: unknown }[])
                  .filter((photo) => typeof photo?.url === "string")
                  .map((photo) => ({
                    id: typeof photo.id === "string" ? photo.id : undefined,
                    url: String(photo.url),
                    caption: typeof photo.caption === "string" ? photo.caption : null,
                    alt: typeof photo.alt === "string" ? photo.alt : null,
                    category: typeof photo.category === "string" ? photo.category : null,
                  }))}
              />
            </Sec>
          )}

          <Sec id="contact" title="Contact & Map">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-[16px] font-semibold text-[#16181d]">Phone</h3>
                <ul className="space-y-1 text-[14px] text-[#424245]">
                  {contacts.length === 0 && <li>Not listed yet</li>}
                  {contacts.map((c, i) => (
                    <li key={i}>
                      <a href={`tel:${str(c.contact_number) ?? ""}`} className="hover:text-[#1f3a93]">
                        {str(c.contact_number)}
                      </a>
                    </li>
                  ))}
                </ul>
                {(() => {
                  const vmeta = getListingVerificationMeta(inst.slug);
                  const rawWa = (vmeta?.whatsapp ?? "").replace(/[^0-9]/g, "");
                  const waDigits = rawWa.length === 10 && rawWa.startsWith("9") ? `977${rawWa}` : rawWa;
                  return (
                    <>
                      {waDigits && (
                        <>
                          <h3 className="mb-1.5 mt-4 text-[16px] font-semibold text-[#16181d]">WhatsApp</h3>
                          <p className="text-[14px]">
                            <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noopener noreferrer" className="text-[#1f3a93] hover:underline">
                              {vmeta?.whatsapp}
                            </a>
                          </p>
                        </>
                      )}
                      {vmeta?.email && (
                        <>
                          <h3 className="mb-1.5 mt-4 text-[16px] font-semibold text-[#16181d]">Email</h3>
                          <p className="text-[14px]">
                            <a href={`mailto:${vmeta.email}`} className="text-[#1f3a93] hover:underline">
                              {vmeta.email}
                            </a>
                          </p>
                        </>
                      )}
                    </>
                  );
                })()}
                <h3 className="mb-2 mt-5 text-[16px] font-semibold text-[#16181d]">Address</h3>
                <p className="text-[14px] text-[#424245]">{address}</p>
              </div>
              <div className="flex flex-col justify-center gap-3 rounded-[14px] bg-[#f5f4f0] p-5">
                <p className="text-[14px] text-[#424245]">Find the campus on a map, then confirm directions with the college before you visit.</p>
                <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline w-full">
                  Open in Google Maps
                </a>
              </div>
            </div>
          </Sec>
        </div>

        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Type", value: inst.instituteType },
                { label: "Level", value: inst.levels.join(", ") },
                { label: "Established", value: inst.establishedYear ? String(inst.establishedYear) : null },
                { label: "District", value: inst.district },
                { label: "City", value: inst.city },
                { label: "Country", value: inst.country },
                { label: "Affiliation", value: inst.universities.map((u) => u.fullname).join(", ") || null },
              ]}
            />
            <div className="mt-4">
              <ScoreBadge overall={scoreView.overall} verifiedCount={scoreView.verifiedCount} />
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {inst.websiteUrl && <ExternalLink href={inst.websiteUrl} label="Visit official website" />}
              {safeHttpUrl(inst.brochure, { allowRelative: true }) && (
                <a href={safeHttpUrl(inst.brochure, { allowRelative: true })} target="_blank" rel="noopener noreferrer" className="btn btn-outline w-full">
                  Download brochure
                </a>
              )}
            </div>
          </Card>
          {inst.universities.length > 0 && (
            <Card>
              <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Affiliated universities</h3>
              <ul className="space-y-2 text-[14px]">
                {inst.universities.map((u) => (
                  <li key={u.id}>
                    <Link href={`/universities/${u.slug}`} className="font-medium text-[#1f3a93] hover:underline">
                      {u.fullname}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <ProfileLinksCard
            accreditation={inst.accreditation}
            facebook={inst.socialFacebook}
            instagram={inst.socialInstagram}
            linkedin={inst.socialLinkedin}
          />
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={inst.name} />
          </Card>
        </Aside>
      </TwoCol>

      {inst.related.length > 0 && (
        <div className="container pb-16">
          <SectionTitle title={`More ${isSchool ? "schools" : "colleges"} you may like`} href={base} cta="Browse all" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {inst.related.map((r) => (
              <ItemCard
                key={r.id}
                href={`${base}/${r.slug}`}
                image={institutionCover(r.name, inferInstitutionKind(r.levels, r.schoolCategories), r.featuredImg).src}
                logo={resolveInstitutionLogo(r.slug, r.logo)}
                logoKind={isSchool ? inferInstitutionKind(["School"], r.schoolCategories) : "college"}
                title={r.name}
                subtitle={placeLabel(r)}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Universities                                                         */
/* ------------------------------------------------------------------ */
type UniversityProfile = NonNullable<ReturnType<typeof getUniversity>>;

export function UniversityDetail({ slug, preview }: { slug: string; preview?: UniversityProfile }) {
  const uni = preview ?? getUniversity(slug);
  if (!uni) notFound();
  const scoreRow = getScoreRow(uni.id, "university");
  const scoreView = toScoreView(scoreRow, uni.id, "university");
  const cover = institutionCover(uni.fullname, "university", uni.bannerImage ?? uni.featuredImage);
  const districtCounts = new Map<string, number>();
  for (const c of uni.colleges) {
    const key = (c.district ?? "Not listed").trim() || "Not listed";
    districtCounts.set(key, (districtCounts.get(key) ?? 0) + 1);
  }
  const topDistricts = [...districtCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const contact = (uni.contact ?? {}) as Loose;
  const programs = list(uni.programs);
  return (
    <>
      <JsonLd
        data={[
          universityJsonLd(uni, uni.colleges),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Universities", path: "/universities" },
            { name: uni.fullname, path: `/universities/${uni.slug}` },
          ]),
          itemListJsonLd(`Colleges affiliated to ${uni.fullname}`, `/universities/${uni.slug}`, uni.colleges.slice(0, 30).map((c) => ({ name: c.name, url: `${instHref(c.levels)}/${c.slug}` }))),
        ]}
      />
      <Hero
        title={uni.fullname}
        subtitle={placeLabel(uni)}
        image={cover.src}
        imageNote={cover.illustrative ? "Illustrative image, not a photograph of this campus." : null}
        imageAlt={uni.bannerAlt ?? cover.alt}
        banner
        bannerNote={cover.illustrative ? "Illustrative cover image, not a photograph of this campus." : null}
        logoSize={(uni.logoSize as "small" | "medium" | "large" | undefined) ?? "large"}
        logoPosition={(uni.logoPosition as "bottom-left" | "top-left" | undefined) ?? "bottom-left"}
        logo={resolveInstitutionLogo(uni.slug, uni.logo)}
        logoKind="university"
        badges={[uni.typeOfInstitute ?? "", publicVerificationLabel(uni.verificationStatus), uni.qsRanking ? `QS #${uni.qsRanking}` : "", uni.theRanking ? `THE ${uni.theRanking}` : ""].filter(Boolean)}
      />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/universities", label: "Universities" }, { label: uni.fullname }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title={`About ${uni.fullname}`}>
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">
              {universitySummary({ fullname: uni.fullname, country: uni.country, city: uni.city, typeOfInstitute: uni.typeOfInstitute, colleges: uni.colleges.length })}
            </p>
            {uni.description && <SafeHtml html={uni.description} className="mt-3 text-[15px]" />}
            <p className="mt-4 text-[14px] text-[#6e7178]">
              Location: {placeLabel({ city: uni.city, country: uni.country })}
            </p>
          </Sec>
          {programs.length > 0 && (
            <Sec title="Programmes">
              <div className="flex flex-wrap gap-2">
                {programs.map((p, i) => {
                  const prog = p.program ?? p;
                  return prog.slug ? <Chip key={i} href={`/programs/${prog.slug}`} label={prog.title ?? "Programme"} /> : <Badge key={i}>{prog.title ?? "Programme"}</Badge>;
                })}
              </div>
            </Sec>
          )}
          {Array.isArray(uni.gallery) && uni.gallery.length > 0 && (
            <Sec title="Photos & Gallery">
              <InstitutionGallery
                name={uni.fullname}
                photos={(uni.gallery as { url?: unknown; caption?: unknown; alt?: unknown; category?: unknown; id?: unknown }[])
                  .filter((photo) => typeof photo?.url === "string")
                  .map((photo) => ({
                    id: typeof photo.id === "string" ? photo.id : undefined,
                    url: String(photo.url),
                    caption: typeof photo.caption === "string" ? photo.caption : null,
                    alt: typeof photo.alt === "string" ? photo.alt : null,
                    category: typeof photo.category === "string" ? photo.category : null,
                  }))}
              />
            </Sec>
          )}
          <Sec title="SARAS Institutional Score">
            <ScorePanel view={scoreView} />
          </Sec>

          {topDistricts.length > 0 && (
            <Sec title="Colleges by district">
              <p className="text-[14.5px] leading-relaxed text-[#424245]">
                {uni.colleges.length} {uni.colleges.length === 1 ? "college is" : "colleges are"} listed as affiliated to {uni.fullname} on SARAS, spread across{" "}
                {districtCounts.size} district{districtCounts.size === 1 ? "" : "s"}.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {topDistricts.map(([district, n]) => (
                  <li key={district}>
                    <Link
                      href={district === "Not listed" ? `/colleges?university=${uni.id}` : `/colleges?district=${encodeURIComponent(district)}&university=${uni.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#424245] hover:border-[#1f3a93]/40 hover:text-[#1f3a93]"
                    >
                      {district}
                      <span className="rounded-full bg-black/[0.05] px-1.5 text-[11px] tabular-nums">{n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Sec>
          )}

          <Sec title={`Affiliated colleges (${uni.colleges.length})`}>
            {uni.colleges.length === 0 ? (
              <p className="text-[14px] text-[#86868b]">No affiliated colleges listed.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {uni.colleges.map((c) => (
                  <ItemCard key={c.id} href={`${instHref(c.levels)}/${c.slug}`} image={institutionCover(c.name, inferInstitutionKind(c.levels), c.featuredImg).src} logo={resolveInstitutionLogo(c.slug, c.logo)} logoKind={inferInstitutionKind(c.levels)} title={c.name} subtitle={c.district ?? undefined} />
                ))}
              </div>
            )}
          </Sec>

          <Sec title="Recognition, admissions &amp; verification">
            <div className="space-y-3 text-[14px] leading-relaxed text-[#424245]">
              <p>
                {uni.fullname} is listed as a {uni.typeOfInstitute ?? "higher education"} institution
                {uni.city || uni.country ? ` based in ${placeLabel(uni)}` : ""}. The university sets the syllabus and
                awards degrees for its affiliated colleges, so its recognition matters when you apply for further study
                or professional licensing.
              </p>
              <p className="text-[13.5px] text-[#6e7178]">
                Admission requirements are set by each college and programme. Confirm eligibility, entrance exams and
                deadlines with the college you are applying to; SARAS does not publish admission rules on a
                university&apos;s behalf.
              </p>
              <ul className="space-y-1.5 text-[13.5px]">
                <li>
                  <span className="font-medium text-[#16181d]">Verification status:</span>{" "}
                  <strong>{publicVerificationLabel(uni.verificationStatus)}</strong>
                  {uni.verificationStatus !== "verified" ? ": not yet independently verified." : "."}
                </li>
                {uni.verifiedAt && (
                  <li>
                    <span className="font-medium text-[#16181d]">Last verified:</span> {formatDate(uni.verifiedAt)}
                  </li>
                )}
                {safeHttpUrl(uni.sourceUrl) && (
                  <li>
                    <span className="font-medium text-[#16181d]">Primary source:</span>{" "}
                    <a href={safeHttpUrl(uni.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                      Official source
                    </a>
                  </li>
                )}
                {uni.establishedOn && (
                  <li>
                    <span className="font-medium text-[#16181d]">Established:</span> {uni.establishedOn}
                  </li>
                )}
              </ul>
              <p className="text-[12.5px] text-[#6e7178]">
                Spot an error?{" "}
                <Link href={`/contact?subject=Correction%20for%20${encodeURIComponent(uni.fullname)}`} className="font-medium text-[#1f3a93] hover:underline">
                  Send a correction
                </Link>
                .
              </p>
            </div>
          </Sec>
        </div>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Type", value: uni.typeOfInstitute },
                { label: "Established", value: uni.establishedOn },
                { label: "State", value: uni.state },
                { label: "City", value: uni.city },
                { label: "Country", value: uni.country },
                { label: "Postal code", value: uni.postalCode },
                { label: "QS ranking", value: uni.qsRanking ? `#${uni.qsRanking}` : null },
                { label: "THE ranking", value: uni.theRanking },
                { label: "Phone", value: str(contact.phone_number ?? contact.phone) },
                { label: "Email", value: str(contact.email) },
              ]}
            />
            {str(contact.website_url ?? contact.website) && <div className="mt-5"><ExternalLink href={String(contact.website_url ?? contact.website)} label="Visit website" /></div>}
          </Card>
          <ProfileLinksCard
            accreditation={uni.accreditation}
            facebook={uni.socialFacebook}
            instagram={uni.socialInstagram}
            linkedin={uni.socialLinkedin}
          />
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={uni.fullname} />
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Degrees & disciplines                                                */
/* ------------------------------------------------------------------ */
function DegreeDetail({ slug }: { slug: string }) {
  const d = getDegree(slug);
  if (!d) notFound();
  return (
    <>
      <JsonLd
        data={[
          courseJsonLd(d, d.colleges.map((c) => ({ name: c.name })), d.disciplines),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Degrees & Courses in Nepal", path: "/degree" },
            { name: d.title, path: `/degree/${d.slug}` },
          ]),
          itemListJsonLd(`Colleges offering ${d.title}`, `/degree/${d.slug}`, d.colleges.slice(0, 25).map((c) => ({ name: c.name, url: `${instHref(c.levels)}/${c.slug}` }))),
        ]}
      />
      <Hero title={d.title} subtitle={d.shortName ? `${d.shortName} degree in Nepal` : "Degree in Nepal"} image={d.featuredImage || degreeImage(d.title, d.shortName)} badges={d.shortName ? [d.shortName] : []} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/degree", label: "Degrees" }, { label: d.title }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title={`About ${d.title}`}>
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">
              {degreeSummary({ title: d.title, shortName: d.shortName, colleges: d.colleges.length, disciplines: d.disciplines.map((x) => x.title) })}
            </p>
            {d.content ? <SafeHtml html={d.content} className="mt-4 text-[15px]" /> : d.description ? <SafeHtml html={d.description} className="mt-4 text-[15px]" /> : null}
          </Sec>
          <Sec title={`Offered by these colleges (${d.colleges.length})`}>
            {d.colleges.length === 0 ? (
              <EmptyState title="No colleges yet" message="No colleges are currently listed for this degree." href="/colleges" linkLabel="Browse colleges" />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {d.colleges.map((c) => (
                  <ItemCard key={c.id} href={`${instHref(c.levels)}/${c.slug}`} image={c.featuredImg} logo={resolveInstitutionLogo(c.slug, c.logo)} logoKind={inferInstitutionKind(c.levels)} title={c.name} subtitle={placeLabel(c)} badges={[c.instituteType ?? ""].filter(Boolean)} />
                ))}
              </div>
            )}
          </Sec>
        </div>
        <Aside>
          <Card>
            <Facts items={[{ label: "Short name", value: d.shortName }, { label: "Colleges", value: String(d.colleges.length) }]} />
            <div className="mt-5"><SaveCourseButton slug={d.slug} title={d.title} href={`/degree/${d.slug}`} /></div>
            {d.disciplines.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#86868b]">Disciplines</p>
                <div className="flex flex-wrap gap-2">
                  {d.disciplines.map((x) => (
                    <Chip key={x.id} href={`/disciplines/${x.slug}`} label={x.title} />
                  ))}
                </div>
              </div>
            )}
          </Card>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={d.title} />
          </Card>
        </Aside>
      </TwoCol>
      {d.related.length > 0 && (
        <div className="container pb-16">
          <SectionTitle title="Other degrees you might like" href="/degree" cta="Browse all" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {d.related.map((r) => (
              <ItemCard key={r.id} href={`/degree/${r.slug}`} image={r.featuredImage || degreeImage(r.title, r.shortName)} title={r.title} subtitle={r.shortName ?? undefined} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function DisciplineDetail({ slug }: { slug: string }) {
  const d = getDiscipline(slug);
  if (!d) notFound();
  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(`${d.title} degrees in Nepal`, excerpt(d.metaDescription ?? d.description, 160), `/disciplines/${d.slug}`),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Fields of Study", path: "/disciplines" },
            { name: d.title, path: `/disciplines/${d.slug}` },
          ]),
          itemListJsonLd(`${d.title} degrees`, `/disciplines/${d.slug}`, d.degrees.map((x) => ({ name: x.title, url: `/degree/${x.slug}` }))),
        ]}
      />
      <Hero title={d.title} subtitle={`${d.degrees.length} degree${d.degrees.length === 1 ? "" : "s"}`} image={d.featuredImage || disciplineImage(d.slug, d.title)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/disciplines", label: "Disciplines" }, { label: d.title }]} />
      </div>
      <div className="container space-y-8 py-8">
        <Sec title="About this discipline">
          <p className="text-[15.5px] leading-[1.75] text-[#424245]">{disciplineSummary({ title: d.title, degrees: d.degrees.length })}</p>
          {d.content ? <SafeHtml html={d.content} className="mt-4 text-[15px]" /> : d.description ? <SafeHtml html={d.description} className="mt-4 text-[15px]" /> : null}
        </Sec>
        <div>
          <SectionTitle title="Degrees" />
          {d.degrees.length === 0 ? (
            <EmptyState title="No degrees yet" message="Degrees in this discipline will appear here." href="/degree" linkLabel="Browse all degrees" />
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {d.degrees.map((x) => (
                <ItemCard key={x.id} href={`/degree/${x.slug}`} image={x.featuredImage || degreeImage(x.title, x.shortName)} title={x.title} subtitle={x.shortName ?? undefined} body={excerpt(x.description, 80)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Programmes                                                             */
/* ------------------------------------------------------------------ */
function ProgramDetail({ slug }: { slug: string }) {
  const p = getProgram(slug);
  if (!p) notFound();
  const degrees = list(p.degrees);
  const universities = list(p.universities);
  const blocks: { title: string; html: string | null }[] = [
    { title: "Eligibility criteria", html: p.eligibilityCriteria },
    { title: "Curriculum", html: p.curriculum },
    { title: "Learning outcomes", html: p.learningOutcomes },
    { title: "Career opportunities", html: p.careers },
  ];
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Course",
            name: p.title,
            alternateName: p.code || undefined,
            description: excerpt(p.metaDescription ?? p.curriculum ?? p.careers, 300),
            url: canonical(`/programs/${p.slug}`),
            educationalLevel: p.levelName || undefined,
            inLanguage: p.language || "English",
            courseMode: p.deliveryMode || "On-site",
            timeRequired: p.duration || undefined,
            hasCourseInstance: {
              "@type": "CourseInstance",
              courseMode: p.deliveryMode || "On-site",
              courseWorkLanguage: p.language || "English",
            },
            provider: universities[0]?.fullname
              ? { "@type": "CollegeOrUniversity", name: String(universities[0].fullname) }
              : { "@id": `${canonical("/")}/#organization` },
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Academic Programmes", path: "/programs" },
            { name: p.title, path: `/programs/${p.slug}` },
          ]),
        ]}
      />
      <Hero title={p.title} subtitle={p.levelName ?? p.code ?? "Academic program"} badges={[p.deliveryType ?? "", p.deliveryMode ?? ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/programs", label: "Programmes" }, { label: p.title }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title={`About ${p.title}`}>
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">{programSummary({ title: p.title, duration: p.duration, deliveryMode: p.deliveryMode })}</p>
          </Sec>
          {blocks
            .filter((b) => b.html)
            .map((b) => (
              <Sec key={b.title} title={b.title}>
                <SafeHtml html={b.html} />
              </Sec>
            ))}
          {degrees.length > 0 && (
            <Sec title="Degrees">
              <div className="flex flex-wrap gap-2">
                {degrees.map((d, i) => (d.slug ? <Chip key={i} href={`/degree/${d.slug}`} label={d.title ?? d.short_name ?? "Degree"} /> : null))}
              </div>
            </Sec>
          )}
        </div>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Code", value: p.code },
                { label: "Duration", value: p.duration },
                { label: "Credits", value: p.credits },
                { label: "Language", value: p.language },
                { label: "Fee", value: p.fee },
                { label: "Delivery type", value: p.deliveryType },
                { label: "Delivery mode", value: p.deliveryMode },
              ]}
            />
          </Card>
          {universities.length > 0 && (
            <Card>
              <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Offered by</h3>
              <ul className="space-y-2 text-[14px]">
                {universities.map((u, i) => (
                  <li key={i}>
                    <Link href={`/universities/${u.slug}`} className="font-medium text-[#1f3a93] hover:underline">
                      {u.fullname ?? u.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </Aside>
      </TwoCol>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Editorial content                                                    */
/* ------------------------------------------------------------------ */
function BlogDetail({ slug }: { slug: string }) {
  const b = getBlog(slug);
  if (!b) notFound();
  return (
    <>
      <JsonLd
        data={[
          articleJsonLd("BlogPosting", b, `/blogs/${b.slug}`),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Guides & Journal", path: "/blogs" },
            { name: b.title, path: `/blogs/${b.slug}` },
          ]),
        ]}
      />
      <Hero title={b.title} subtitle={[b.author && `By ${b.author}`, formatDate(b.createdAt)].filter(Boolean).join(" · ")} image={b.featuredImage} badges={[b.category ?? ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/blogs", label: "Blogs" }, { label: b.title }]} />
      </div>
      <TwoCol>
        <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-8 lg:col-span-2">
          {b.content ? <SafeHtml html={b.content} /> : <p className="text-sm text-[#424245]">{b.description}</p>}
          {b.tags.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2 border-t border-black/[0.07] pt-6">
              {b.tags.map((t) => (
                <Badge key={t} tone="gray">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
        </article>
        <Aside>
          {b.pdfFile && (
            <Card>
              <a href={b.pdfFile} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">
                Download PDF
              </a>
            </Card>
          )}
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share this article</h3>
            <ShareButtons title={b.title} />
          </Card>
          {b.related.length > 0 && (
            <Card>
              <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Related articles</h3>
              <ul className="space-y-3 text-[14px]">
                {b.related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/blogs/${r.slug}`} className="font-medium text-[#1d1d1f] hover:text-[#1f3a93]">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </Aside>
      </TwoCol>
    </>
  );
}

function NewsDetail({ slug }: { slug: string }) {
  const n = getNews(slug);
  if (!n) notFound();
  return (
    <>
      <JsonLd
        data={[
          articleJsonLd("NewsArticle", n, `/news/${n.slug}`),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "News & Notices", path: "/news" },
            { name: n.title, path: `/news/${n.slug}` },
          ]),
        ]}
      />
      <Hero title={n.title} subtitle={[n.collegeName, formatDate(n.createdAt)].filter(Boolean).join(" · ")} image={n.featuredImage} badges={[n.category ?? ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/news", label: "News & Notice" }, { label: n.title }]} />
      </div>
      <TwoCol>
        <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-8 lg:col-span-2">
          <SafeHtml html={n.description ?? n.metaDescription} />
          {n.pdfFile && (
            <a href={n.pdfFile} target="_blank" rel="noopener noreferrer" className="btn btn-outline mt-8">
              Download notice (PDF)
            </a>
          )}
        </article>
        <Aside>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={n.title} />
          </Card>
          {n.similar.length > 0 && (
            <Card>
              <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Similar news</h3>
              <ul className="space-y-3 text-[14px]">
                {n.similar.map((r) => (
                  <li key={r.id}>
                    <Link href={`/news/${r.slug}`} className="font-medium text-[#1d1d1f] hover:text-[#1f3a93]">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </Aside>
      </TwoCol>
    </>
  );
}

function EventDetail({ slug }: { slug: string }) {
  const e = getEvent(slug);
  if (!e) notFound();
  return (
    <>
      <JsonLd
        data={[
          eventJsonLd(e),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Events", path: "/events" },
            { name: e.title, path: `/events/${e.slug}` },
          ]),
        ]}
      />
      <Hero title={e.title} subtitle={e.eventHost ? `Hosted by ${e.eventHost}` : "Education event"} image={e.image} badges={[e.category ?? ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/events", label: "Events" }, { label: e.title }]} />
      </div>
      <TwoCol>
        <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-8 lg:col-span-2">
          {e.content ? <SafeHtml html={e.content} /> : <p className="text-sm text-[#424245]">{e.description ?? e.metaDescription}</p>}
        </article>
        <Aside>
          <Card>
            <Facts items={[{ label: "Category", value: e.category }, { label: "Host", value: e.eventHost }, { label: "Listed", value: formatDate(e.createdAt) }]} />
          </Card>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={e.title} />
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Scholarships, consultancies, short courses, exams, vacancies          */
/* ------------------------------------------------------------------ */
function ScholarshipDetail({ slug }: { slug: string }) {
  const sc = getScholarship(slug);
  if (!sc) notFound();
  return (
    <>
      <JsonLd
        data={[
          scholarshipJsonLd(sc),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Scholarships in Nepal", path: "/scholarship" },
            { name: sc.name, path: `/scholarship/${sc.slug}` },
          ]),
        ]}
      />
      <Hero title={sc.name} subtitle={sc.author ? `Listed by ${sc.author}` : "Scholarship"} image={sc.featuredImage} badges={[sc.category ?? "", sc.amount ? `Amount: ${sc.amount}` : ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/scholarship", label: "Scholarships" }, { label: sc.name }]} />
      </div>
      <TwoCol>
        <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-8 lg:col-span-2">
          <p className="text-[15.5px] leading-[1.75] text-[#424245]">{scholarshipSummary({ name: sc.name, category: sc.category, amount: sc.amount, deadline: sc.applicationDeadline })}</p>
          {sc.description && <SafeHtml html={sc.description} className="mt-4 text-[15px]" />}
          {sc.eligibility && (
            <>
              <h2 className="font-display mt-7 text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">Who can apply</h2>
              <SafeHtml html={sc.eligibility} className="mt-2 text-[15px]" />
            </>
          )}
          {(() => {
            const src = getResourceSourceMeta("scholarship", sc.slug);
            if (!src || (!src.sourceReference && !safeHttpUrl(src.sourceUrl))) return null;
            return (
              <p className="mt-6 border-t border-black/[0.07] pt-4 text-[12.5px] text-[#6e7178]">
                <span className="font-medium text-[#424245]">Source:</span> {src.sourceReference || "Official notice"}
                {safeHttpUrl(src.sourceUrl) && (
                  <>
                    {" · "}
                    <a href={safeHttpUrl(src.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                      View official notice ↗
                    </a>
                  </>
                )}
              </p>
            );
          })()}
        </article>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Provider", value: sc.provider },
                { label: "Category", value: sc.category },
                { label: "Level", value: sc.educationLevel },
                { label: "Location", value: sc.location },
                { label: "Amount", value: sc.amount },
                { label: "Opens", value: formatDate(sc.opensOn) },
                { label: "Deadline", value: [formatDate(sc.applicationDeadline) || sc.applicationDeadline, isPast(sc.deadlineOn) ? "(closed)" : ""].filter(Boolean).join(" ") },
                { label: "Checked", value: publicVerificationLabel(sc.verificationStatus) },
                { label: "Contact", value: sc.contactInfo },
              ]}
            />
            {sc.applicationUrl && !isPast(sc.deadlineOn) && (
              <div className="mt-5">
                <ExternalLink href={sc.applicationUrl} label="Go to the application" />
              </div>
            )}
          </Card>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={sc.name} />
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

function ConsultancyDetail({ slug }: { slug: string }) {
  const c = getConsultancy(slug);
  if (!c) notFound();
  const courses = list(c.courses);
  const embed = youtubeEmbed(c.videoUrl);
  const address = dedupeParts([c.street, c.location, c.city, c.district, c.country]).join(", ");
  const consMeta = getListingVerificationMeta(c.slug);
  const consVerifStatus = c.isVerified
    ? "verified"
    : consMeta?.verification.status === "verified"
      ? "unverified"
      : consMeta?.verification.status;
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: c.title,
            description: excerpt(c.metaDescription ?? c.description, 300),
            url: canonical(`/consultancy/${c.slug}`),
            image: canonicalImage(c.featuredImage),
            logo: canonicalImage(c.logo),
            sameAs: safeHttpUrl(c.websiteUrl) ? [safeHttpUrl(c.websiteUrl)] : undefined,
            telephone: c.contact || undefined,
            address: {
              "@type": "PostalAddress",
              streetAddress: c.street || c.location || undefined,
              addressLocality: c.city || undefined,
              addressRegion: c.district || undefined,
              addressCountry: c.country || "NP",
            },
            areaServed: c.destination ? { "@type": "Country", name: c.destination } : undefined,
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Study Abroad Consultancies", path: "/consultancy" },
            { name: c.title, path: `/consultancy/${c.slug}` },
          ]),
        ]}
      />
      <Hero title={c.title} subtitle={[c.destination, c.city].filter(Boolean).join(" · ") || "Education consultancy"} image={c.featuredImage} logo={resolveInstitutionLogo(c.slug, c.logo)} logoKind="consultancy" badges={[c.pinned ? "Featured" : "", publicVerificationLabel(consVerifStatus, c.isVerified)].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/consultancy", label: "Consultancies" }, { label: c.title }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title="Overview">
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">{consultancySummary({ title: c.title, city: c.city, destination: c.destination })}</p>
            {c.description && <SafeHtml html={c.description} className="mt-4 text-[15px]" />}
          </Sec>
          {courses.length > 0 && (
            <Sec title="Courses & services">
              <ul className="grid gap-3 sm:grid-cols-2">
                {courses.map((x, i) => (
                  <li key={i} className="rounded-[14px] border border-black/[0.07] p-4 text-[15px] font-medium text-[#1d1d1f]">
                    {str(x.title) ?? str(x.name) ?? "Course"}
                  </li>
                ))}
              </ul>
            </Sec>
          )}
          {embed && (
            <Sec title="Video">
              <div className="aspect-video overflow-hidden rounded-[14px] bg-black">
                <iframe src={embed} title={c.title} className="h-full w-full" allowFullScreen loading="lazy" />
              </div>
            </Sec>
          )}
          {(() => {
            const ev = getConsultancyEvidence(c.slug);
            const vmeta = getListingVerificationMeta(c.slug);
            return (
              <Sec title="Registration, licence & representation">
                <p className="mb-4 rounded-[12px] border border-[#b88c3e]/30 bg-[#fdf8ee] px-4 py-3 text-[13px] leading-relaxed text-[#6d5423]">
                  <strong>Important:</strong> SARAS is a discovery platform and does not provide counselling or guarantee admissions, scholarships, or visas. SARAS does not claim to have verified any consultancy licence unless explicitly marked verified below after inspecting supporting evidence.
                </p>
                <div className="mb-4 flex flex-wrap gap-2">
                  <Badge tone={c.isVerified ? "green" : "gray"}>{publicVerificationLabel(consVerifStatus, c.isVerified)}</Badge>
                  {(() => {
                    const licExpired = Boolean(ev?.licenceValidUntil && ev.licenceValidUntil < todayStr());
                    const licActive = Boolean(ev?.licenceVerified && !licExpired);
                    return (
                      <Badge tone={licActive ? "green" : "gray"}>
                        {licActive
                          ? "Licence verified"
                          : ev?.licenceVerified && licExpired
                            ? "Licence expired: re-verification needed"
                            : "Licence not independently verified"}
                      </Badge>
                    );
                  })()}
                </div>
                <Facts
                  items={[
                    { label: "Business registration", value: ev?.registrationNumber || "Not listed yet" },
                    { label: "Licence number", value: ev?.licenceNumber || "Not listed yet" },
                    { label: "Issuing authority", value: ev?.licenceAuthority || "Not listed yet" },
                    { label: "Licence valid until", value: ev?.licenceValidUntil ? formatDate(ev.licenceValidUntil) || ev.licenceValidUntil : "Not listed yet" },
                    { label: "Last reviewed", value: vmeta?.verification.lastReviewedAt ? formatDate(vmeta.verification.lastReviewedAt) : "Not yet reviewed" },
                  ]}
                />
                {ev && ev.representations.length > 0 && (
                  <div className="mt-6">
                    <h3 className="mb-2 text-[15px] font-semibold text-[#16181d]">University representation claims</h3>
                    <ul className="divide-y divide-black/[0.06] rounded-[14px] border border-black/[0.07]">
                      {ev.representations.map((rep) => (
                        <li key={rep.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13.5px]">
                          <span>
                            <span className="font-medium text-[#16181d]">{rep.universityName}</span>
                            {rep.country ? <span className="text-[#6e7178]"> · {rep.country}</span> : null}
                            <span className="block text-[12px] text-[#6e7178]">{rep.claimSource}</span>
                          </span>
                          <Badge tone={rep.verified ? "green" : "gray"}>
                            {rep.verified ? "Evidence verified" : "Consultancy claim: unverified"}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Sec>
            );
          })()}
        </div>
        <Aside>
          <Card>
            <Facts items={[{ label: "Destination", value: c.destination }, { label: "Address", value: address }, { label: "Contact", value: c.contact }]} />
            <div className="mt-5 flex flex-col gap-2">
              {c.websiteUrl && <ExternalLink href={c.websiteUrl} label="Visit website" />}
              {c.googleMapUrl && !c.googleMapUrl.includes("<iframe") && <ExternalLink href={c.googleMapUrl} label="Open map" />}
            </div>
          </Card>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={c.title} />
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

function ShortCourseDetail({ slug }: { slug: string }) {
  const c = getShortCourse(slug);
  if (!c) notFound();
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Course",
            name: c.title,
            description: excerpt(c.metaDescription ?? c.description, 300),
            url: canonical(`/short-term-courses/${c.slug}`),
            image: canonicalImage(c.thumbnailImage),
            provider: c.institutionName ? { "@type": "Organization", name: c.institutionName } : undefined,
            inLanguage: "English",
            courseMode: c.courseType || "On-site",
            timeRequired: c.duration || undefined,
            offers: c.price && /^\d[\d,.]*$/.test(c.price.replace(/^(npr|rs\.?)\s*/i, "").trim())
              ? {
                  "@type": "Offer",
                  price: Number(c.price.replace(/^(npr|rs\.?)\s*/i, "").replace(/,/g, "").trim()),
                  priceCurrency: "NPR",
                  availability: "https://schema.org/InStock",
                }
              : undefined,
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Short-Term Courses", path: "/short-term-courses" },
            { name: c.title, path: `/short-term-courses/${c.slug}` },
          ]),
        ]}
      />
      <Hero title={c.title} subtitle={c.institutionName ?? c.courseType ?? "Short term course"} image={c.thumbnailImage} badges={[c.courseType ?? "", c.isPremium ? "Premium" : "", c.isFeatured ? "Featured" : ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/short-term-courses", label: "Short Term Courses" }, { label: c.title }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title="About the course">
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">
              {c.title}{c.institutionName ? ` is offered by ${c.institutionName}` : ""}{c.duration ? ` (typical duration: ${c.duration})` : ""}. Confirm the schedule, fee and certificate with the provider before you enrol.
            </p>
            {c.description && <SafeHtml html={c.description} className="mt-4 text-[15px]" />}
            {c.content && <SafeHtml html={c.content} className="mt-4 text-[15px]" />}
          </Sec>
        </div>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Institution", value: c.institutionName },
                { label: "Location", value: c.location },
                { label: "Duration", value: c.duration },
                { label: "Price", value: formatPriceLabel(c.price) || null },
                { label: "Class time", value: c.classTime },
                { label: "Class days", value: c.classDays },
                { label: "Start date", value: c.startDate },
                { label: "Seats", value: c.seatsAvailable !== null ? String(c.seatsAvailable) : null },
              ]}
            />
          </Card>
          <Card>
            <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Share</h3>
            <ShareButtons title={c.title} />
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

function ExamDetail({ slug }: { slug: string }) {
  const e = getExam(slug);
  if (!e) notFound();
  const pastLink = safeHttpUrl(e.pastQuestion, { allowRelative: true }) ?? null;
  const examSrc = getResourceSourceMeta("exam", e.slug);
  return (
    <>
      <JsonLd
        data={[
          examJsonLd(e),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Entrance Exams in Nepal", path: "/exams" },
            { name: e.title, path: `/exams/${e.slug}` },
          ]),
        ]}
      />
      <Hero title={e.title} subtitle={e.conductedBy ? `Conducted by ${e.conductedBy}` : e.categoryName ?? "Exam"} image={CATEGORY_IMAGES.pastPapers} badges={[e.categoryName ?? "", e.levelName ?? ""].filter(Boolean)} />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/exams", label: "Exams" }, { label: e.title }]} />
      </div>
      <TwoCol>
        <div className="space-y-6 lg:col-span-2">
          <Sec title="Overview">
            <p className="text-[15.5px] leading-[1.75] text-[#424245]">{examSummary({ title: e.title, conductedBy: e.conductedBy, examDate: e.examDate, closingDate: e.closingDate })}</p>
            {e.description && <SafeHtml html={e.description} className="mt-4 text-[15px]" />}
            {examSrc && (examSrc.sourceReference || safeHttpUrl(examSrc.sourceUrl)) && (
              <p className="mt-5 border-t border-black/[0.07] pt-4 text-[12.5px] text-[#6e7178]">
                <span className="font-medium text-[#424245]">Source:</span> {examSrc.sourceReference || "Official notice"}
                {safeHttpUrl(examSrc.sourceUrl) && (
                  <>
                    {" · "}
                    <a href={safeHttpUrl(examSrc.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                      View official notice ↗
                    </a>
                  </>
                )}
              </p>
            )}
          </Sec>
          {e.syllabus && (
            <Sec title="Syllabus">
              <SafeHtml html={e.syllabus} className="text-[15px]" />
            </Sec>
          )}
        </div>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Exam type", value: e.examType },
                { label: "Full marks", value: e.fullMarks },
                { label: "Pass marks", value: e.passMarks },
                { label: "Questions", value: e.questionsCount },
                { label: "Question type", value: e.questionType },
                { label: "Duration", value: e.duration },
                { label: "Normal fee", value: e.normalFee },
                { label: "Late fee", value: e.lateFee },
                { label: "Opening date", value: formatDate(e.openingDate) || e.openingDate },
                { label: "Closing date", value: formatDate(e.closingDate) || e.closingDate },
                { label: "Exam date", value: formatDate(e.examDate) || e.examDate },
              ]}
            />
            {pastLink && (
              <a href={pastLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline mt-5 w-full">
                Past questions
              </a>
            )}
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

function VacancyDetail({ slug }: { slug: string }) {
  const v = getVacancy(slug);
  if (!v) notFound();
  const meta = getJobMeta(v.slug);
  const preview = isPreviewJob({ ...v, isSample: meta?.isSample });
  const pdfHref = safeHttpUrl(v.pdfFile, { allowRelative: true });
  const applyHref = safeHttpUrl(meta?.applyUrl);
  return (
    <>
      <JsonLd
        data={[
          preview
            ? null
            : jobPostingJsonLd({
                slug: v.slug,
                title: v.title,
                organization: v.organization,
                description: v.description,
                content: v.content,
                location: v.location,
                jobType: v.jobType,
                workMode: v.workMode,
                stipend: v.stipend,
                deadline: v.deadline,
                createdAt: v.createdAt ? v.createdAt.toISOString() : null,
              }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Student Jobs & Internships", path: "/jobs" },
            { name: v.title, path: `/vacancies/${v.slug}` },
          ]),
        ]}
      />
      <Hero
        title={v.title}
        subtitle={v.organization ?? "SARAS"}
        image={v.featuredImage}
        badges={[meta?.sponsored ? "Sponsored" : "", preview ? "Sample preview" : "", v.jobType ?? "", v.workMode ?? "", v.stipend ?? ""].filter(Boolean)}
      />
      <div className="container pt-6">
        <Crumbs items={[{ href: "/jobs", label: "Jobs & Internships" }, { label: v.title }]} />
      </div>
      <TwoCol>
        <article className="rounded-[18px] border border-black/[0.07] bg-white p-6 md:p-8 lg:col-span-2">
          {preview && (
            <p className="mb-5 rounded-[12px] border border-[#b88c3e]/30 bg-[#fdf8ee] px-4 py-3 text-[13px] leading-relaxed text-[#6d5423]">
              This is a sample/preview listing shown to illustrate the SARAS format. It is not a live vacancy and is not accepting applications.
            </p>
          )}
          {v.content ? <SafeHtml html={v.content} /> : <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#424245]">{v.description}</p>}
          {meta?.experience && (
            <>
              <h2 className="font-display mt-7 text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">Who can apply</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-[#424245]">{meta.experience}</p>
            </>
          )}
          {!preview && safeHttpUrl(v.sourceUrl) && (
            <p className="mt-6 border-t border-black/[0.07] pt-4 text-[12.5px] text-[#6e7178]">
              <a href={safeHttpUrl(v.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                View the original notice ↗
              </a>
            </p>
          )}
          {pdfHref && (
            <a href={pdfHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-8">
              Download job description
            </a>
          )}
        </article>
        <Aside>
          <Card>
            <Facts
              items={[
                { label: "Organisation", value: v.organization },
                { label: "Checked", value: preview ? null : publicVerificationLabel(v.verificationStatus) },
                { label: "Category", value: v.category },
                { label: "Location", value: v.location ?? (v.workMode === "Remote" ? "Nepal (remote)" : null) },
                { label: "Deadline", value: formatDate(v.deadline) || v.deadline },
                { label: "Posted", value: formatDate(v.createdAt) },
              ]}
            />
            {preview ? (
              <p className="mt-4 text-xs leading-relaxed text-[#8b6829]">
                Preview only: applications are disabled for sample records.
              </p>
            ) : (
              <div className="mt-5 flex flex-col gap-2">
                {applyHref && <ExternalLink href={applyHref} label="Apply on employer site" />}
                {meta?.applyEmail && (
                  <a href={`mailto:${meta.applyEmail}?subject=${encodeURIComponent(`Application: ${v.title}`)}`} className="btn btn-outline w-full">
                    Apply by email
                  </a>
                )}
                {!applyHref && !meta?.applyEmail && (
                  <p className="text-xs text-[#86868b]">
                    Enquire via the contact form: <Link href={`/contact?subject=${encodeURIComponent(`Job enquiry: ${v.title}`)}`} className="font-semibold text-[#1f3a93]">contact us</Link>.
                  </p>
                )}
              </div>
            )}
          </Card>
        </Aside>
      </TwoCol>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Router                                                               */
/* ------------------------------------------------------------------ */
export default function DetailPage({ params }: Props) {
  const { section, slug } = params;
  switch (section) {
    case "colleges":
    case "schools": {
      const inst = getInstitution(slug, section === "schools" ? "School" : "College");
      if (!inst) notFound();
      const [scoreRow, resources] = [
        getScoreRow(inst.id, "institution"),
        institutionStudyResources(inst.id),
      ];
      return <InstitutionDetail inst={inst} section={section} scoreRow={scoreRow} resources={resources} />;
    }
    case "universities":
      return <UniversityDetail slug={slug} />;
    case "degree":
      return <DegreeDetail slug={slug} />;
    case "disciplines":
      return <DisciplineDetail slug={slug} />;
    case "programs":
      return <ProgramDetail slug={slug} />;
    case "blogs":
      return <BlogDetail slug={slug} />;
    case "news":
      return <NewsDetail slug={slug} />;
    case "events":
      return <EventDetail slug={slug} />;
    case "scholarship":
      return <ScholarshipDetail slug={slug} />;
    case "consultancy":
      return <ConsultancyDetail slug={slug} />;
    case "short-term-courses":
      return <ShortCourseDetail slug={slug} />;
    case "exams":
      return <ExamDetail slug={slug} />;
    case "vacancies":
      return <VacancyDetail slug={slug} />;
    default:
      notFound();
  }
}

