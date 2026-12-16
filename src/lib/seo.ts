// SEO & structured-data layer for SARAS.
// Builds schema.org JSON-LD payloads plus canonical URLs so every directory page
// is machine-readable and eligible for rich results.
import { SITE } from "@/lib/site";

export const CANONICAL_ORIGIN = SITE.url;

/** Absolute canonical URL for a site path. */
export function canonical(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${CANONICAL_ORIGIN}${p === "/" ? "" : p}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = Record<string, any>;

const stripTags = (v: string | null | undefined, max = 300): string =>
  (v ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/* ------------------------------------------------------------------ */
/* Site-wide graphs                                                     */
/* ------------------------------------------------------------------ */
export function organizationJsonLd(config: Record<string, string>): Json {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${CANONICAL_ORIGIN}/#organization`,
    name: "SARAS",
    alternateName: ["Saras", "SARAS Nepal", "SARAS Education"],
    url: CANONICAL_ORIGIN,
    logo: {
      "@type": "ImageObject",
      url: `${CANONICAL_ORIGIN}/images/saras-lockup.svg`,
      width: 520,
      height: 128,
    },
    image: `${CANONICAL_ORIGIN}/images/hero-campus.jpg`,
    description: SITE.description,
    slogan: SITE.tagline,
    foundingDate: "2026",
    email: config.contact_email && !/merouni\.com/i.test(config.contact_email) ? config.contact_email : SITE.email,
    telephone: config.contact_phone?.trim() || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: config.contact_address?.trim() || undefined,
      addressLocality: "Kathmandu",
      addressRegion: "Bagmati",
      addressCountry: "NP",
    },
    areaServed: { "@type": "Country", name: "Nepal" },
    sameAs: [config.social_facebook, config.social_instagram, config.social_linkedin].filter(Boolean),
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SITE.email,
        telephone: config.contact_phone?.trim() || undefined,
        availableLanguage: ["English", "Nepali"],
        areaServed: "NP",
      },
    ],
  };
}

export function websiteJsonLd(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${CANONICAL_ORIGIN}/#website`,
    url: CANONICAL_ORIGIN,
    name: "SARAS",
    alternateName: "SARAS Nepal Education Directory",
    description: SITE.description,
    inLanguage: "en",
    publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${CANONICAL_ORIGIN}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/* ------------------------------------------------------------------ */
/* Page-level graphs                                                    */
/* ------------------------------------------------------------------ */
export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(trail: Crumb[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: canonical(c.path),
    })),
  };
}

export function collectionPageJsonLd(title: string, description: string, path: string): Json {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonical(path),
    isPartOf: { "@id": `${CANONICAL_ORIGIN}/#website` },
    publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
    inLanguage: "en",
  };
}

export function itemListJsonLd(name: string, path: string, items: { name: string; url: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: canonical(path),
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: canonical(it.url),
    })),
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]): Json | null {
  if (!faqs.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: stripTags(f.question, 160),
      acceptedAnswer: { "@type": "Answer", text: stripTags(f.answer, 1200) },
    })),
  };
}

export function webApplicationJsonLd(
  name: string,
  description: string,
  path: string,
  features: string[],
  offers = "Free",
): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description,
    url: canonical(path),
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Education Search & Planning",
    operatingSystem: "Any modern web browser",
    inLanguage: "en",
    offers: { "@type": "Offer", price: "0", priceCurrency: "NPR", description: offers },
    featureList: features,
    publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
  };
}

/* ------------------------------------------------------------------ */
/* Entity graphs                                                        */
/* ------------------------------------------------------------------ */
type InstLike = {
  id: number;
  slug: string;
  name: string;
  levels: string[];
  instituteType: string | null;
  district: string | null;
  city: string | null;
  street: string | null;
  country: string | null;
  websiteUrl: string | null;
  featuredImg: string | null;
  logo: string | null;
  description: string | null;
  isVerified: boolean;
  degrees?: { id: number; title: string; slug: string; shortName: string | null }[];
  universities?: { id: number; fullname: string; slug: string }[];
  facilities?: unknown;
};

export function institutionJsonLd(inst: InstLike, path: string): Json {
  const isSchool = inst.levels.includes("School") && !inst.levels.includes("College");
  const facilities = Array.isArray(inst.facilities)
    ? (inst.facilities as { title?: unknown }[]).map((f) => stripTags(String(f?.title ?? ""), 60)).filter(Boolean)
    : [];
  const graph: Json = {
    "@context": "https://schema.org",
    "@type": isSchool ? "School" : "CollegeOrUniversity",
    "@id": `${canonical(path)}#institution`,
    name: inst.name,
    url: canonical(path),
    description: stripTags(inst.description, 300) || `${inst.name}, ${isSchool ? "school" : "college"} in ${inst.district ?? "Nepal"}.`,
    image: inst.featuredImg || `${CANONICAL_ORIGIN}/images/edu-classroom.jpg`,
    logo: inst.logo || undefined,
    sameAs: inst.websiteUrl ? [inst.websiteUrl] : undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: inst.street || undefined,
      addressLocality: inst.city || undefined,
      addressRegion: inst.district || undefined,
      addressCountry: inst.country || "NP",
    },
    areaServed: { "@type": "Country", name: "Nepal" },
    affiliation: (inst.universities ?? []).map((u) => ({
      "@type": "CollegeOrUniversity",
      name: u.fullname,
      url: canonical(`/universities/${u.slug}`),
    })),
    hasOfferCatalog: (inst.degrees ?? []).length
      ? {
          "@type": "OfferCatalog",
          name: `Programs offered at ${inst.name}`,
          itemListElement: (inst.degrees ?? []).map((d) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "Course",
              name: d.title,
              url: canonical(`/degree/${d.slug}`),
              provider: { "@type": isSchool ? "School" : "CollegeOrUniversity", name: inst.name },
            },
          })),
        }
      : undefined,
    amenityFeature: facilities.length
      ? facilities.slice(0, 12).map((f) => ({ "@type": "LocationFeatureSpecification", name: f, value: true }))
      : undefined,
  };

  if (inst.instituteType) {
    graph.additionalProperty = { "@type": "PropertyValue", name: "Institution type", value: inst.instituteType };
  }
  return graph;
}

export function universityJsonLd(
  uni: {
    slug: string;
    fullname: string;
    country: string | null;
    state: string | null;
    city: string | null;
    street: string | null;
    postalCode: string | null;
    establishedOn: string | null;
    typeOfInstitute: string | null;
    qsRanking: number | null;
    description: string | null;
    logo: string | null;
    featuredImage: string | null;
    contact?: Record<string, unknown> | null;
  },
  colleges: { name: string; slug: string; levels: string[] }[],
): Json {
  const c = (uni.contact ?? {}) as Record<string, unknown>;
  return {
    "@context": "https://schema.org",
    "@type": "CollegeOrUniversity",
    "@id": `${canonical(`/universities/${uni.slug}`)}#university`,
    name: uni.fullname,
    url: canonical(`/universities/${uni.slug}`),
    description: stripTags(uni.description, 300) || `${uni.fullname} — university profile, programs and affiliated colleges.`,
    image: uni.featuredImage || `${CANONICAL_ORIGIN}/images/edu-abroad.jpg`,
    logo: uni.logo || undefined,
    sameAs: typeof c.website_url === "string" && c.website_url ? [c.website_url] : undefined,
    foundingDate: uni.establishedOn || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: uni.street || undefined,
      addressLocality: uni.city || undefined,
      addressRegion: uni.state || undefined,
      postalCode: uni.postalCode || undefined,
      addressCountry: uni.country || "NP",
    },
    telephone: typeof c.phone_number === "string" ? c.phone_number : undefined,
    email: typeof c.email === "string" && c.email ? c.email : undefined,
    subOrganization: colleges.slice(0, 30).map((x) => ({
      "@type": x.levels.includes("School") ? "School" : "CollegeOrUniversity",
      name: x.name,
    })),
  };
}

export function courseJsonLd(
  degree: {
    slug: string;
    title: string;
    shortName: string | null;
    description: string | null;
    featuredImage: string | null;
  },
  providers: { name: string }[],
  disciplines: { title: string; slug: string }[],
): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${canonical(`/degree/${degree.slug}`)}#course`,
    name: degree.title,
    alternateName: degree.shortName || undefined,
    description: stripTags(degree.description, 300) || `${degree.title} degree in Nepal — colleges, fees and eligibility.`,
    url: canonical(`/degree/${degree.slug}`),
    image: degree.featuredImage || `${CANONICAL_ORIGIN}/images/edu-convocation.jpg`,
    educationalLevel: /\bmaster\b|\bmba\b|\bmsc\b/i.test(`${degree.shortName ?? ""} ${degree.title}`)
      ? "Postgraduate"
      : "Undergraduate",
    inLanguage: "en",
    about: disciplines.map((d) => ({ "@type": "Thing", name: d.title, url: canonical(`/disciplines/${d.slug}`) })),
    hasCourseInstance: providers.slice(0, 25).map((p) => ({
      "@type": "CourseInstance",
      courseMode: "On-site",
      courseWorkLanguage: "English",
      provider: { "@type": "CollegeOrUniversity", name: p.name },
    })),
    provider: { "@id": `${CANONICAL_ORIGIN}/#organization` },
  };
}

export function jobPostingJsonLd(job: {
  slug: string;
  title: string;
  organization: string | null;
  description: string | null;
  content: string | null;
  location: string | null;
  jobType: string | null;
  workMode: string | null;
  stipend: string | null;
  deadline: string | null;
  createdAt: string | null;
}): Json {
  const employmentType =
    job.jobType === "Internship"
      ? "Internship"
      : job.jobType === "Part-Time"
        ? "Part-time"
        : job.jobType === "Fellowship"
          ? "Temporary"
          : "Full-time";

  const amountMatch = (job.stipend ?? "").match(/([\d,]+(?:\.\d+)?)/);
  const numeric = amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : null;

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": `${canonical(`/jobs#${job.slug}`)}#job`,
    title: job.title,
    description: stripTags(job.content || job.description, 1500),
    url: canonical("/jobs"),
    datePosted: job.createdAt || new Date().toISOString().slice(0, 10),
    validThrough: job.deadline || undefined,
    employmentType,
    jobBenefits: [job.workMode ? `${job.workMode} working` : null, job.stipend ? `Stipend: ${job.stipend}` : null].filter(
      Boolean,
    ) as string[],
    hiringOrganization: {
      "@type": "Organization",
      name: job.organization || "SARAS",
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: (job.location ?? "").split(",")[0]?.trim() || "Kathmandu",
        addressRegion: (job.location ?? "").split(",")[1]?.trim() || undefined,
        addressCountry: "NP",
      },
    },
    applicantLocationRequirements:
      job.workMode === "Remote" ? [{ "@type": "Country", name: "Nepal" }] : undefined,
    jobLocationType: job.workMode === "Remote" ? "TELECOMMUTE" : undefined,
    baseSalary: numeric
      ? {
          "@type": "MonetaryAmount",
          currency: "NPR",
          value: { "@type": "QuantitativeValue", value: numeric, unitText: "MONTH" },
        }
      : undefined,
    educationRequirements: {
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "secondary education or above",
    },
  };
}

export function articleJsonLd(
  kind: "BlogPosting" | "NewsArticle",
  item: {
    slug: string;
    title: string;
    description: string | null;
    content?: string | null;
    author: string | null;
    featuredImage: string | null;
    createdAt: Date | string | null;
    category?: string | null;
  },
  path: string,
): Json {
  return {
    "@context": "https://schema.org",
    "@type": kind,
    headline: stripTags(item.title, 110),
    description: stripTags(item.description, 300),
    url: canonical(path),
    image: item.featuredImage || `${CANONICAL_ORIGIN}/images/edu-campus-life.jpg`,
    datePublished: item.createdAt ? new Date(item.createdAt).toISOString() : undefined,
    dateModified: item.createdAt ? new Date(item.createdAt).toISOString() : undefined,
    author: { "@type": "Organization", name: item.author || "SARAS Editorial" },
    publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
    articleSection: item.category || undefined,
    inLanguage: "en",
  };
}

export function eventJsonLd(e: {
  slug: string;
  title: string;
  description: string | null;
  metaDescription: string | null;
  image: string | null;
  eventHost: string | null;
  category: string | null;
  createdAt: Date | string | null;
}): Json {
  return {
    "@context": "https://schema.org",
    "@type": "EducationEvent",
    name: e.title,
    description: stripTags(e.metaDescription || e.description, 300),
    url: canonical(`/events/${e.slug}`),
    image: e.image || `${CANONICAL_ORIGIN}/images/edu-campus-life.jpg`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: e.eventHost || "Nepal",
      address: { "@type": "PostalAddress", addressCountry: "NP" },
    },
    organizer: { "@type": "Organization", name: e.eventHost || "SARAS" },
    startDate: e.createdAt ? new Date(e.createdAt).toISOString() : undefined,
    inLanguage: "en",
  };
}

export function scholarshipJsonLd(sc: {
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  amount: string | null;
  applicationDeadline: string | null;
  featuredImage: string | null;
  contactInfo: string | null;
}): Json {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalProgram",
    name: sc.name,
    description: stripTags(sc.description, 300),
    url: canonical(`/scholarship/${sc.slug}`),
    image: sc.featuredImage || `${CANONICAL_ORIGIN}/images/edu-convocation.jpg`,
    programType: sc.category ? `${sc.category} scholarship` : "Scholarship",
    provider: { "@id": `${CANONICAL_ORIGIN}/#organization` },
    offers: {
      "@type": "Offer",
      category: "Scholarship",
      description: sc.amount || "See scholarship details",
      availabilityEnds: sc.applicationDeadline || undefined,
      url: canonical(`/scholarship/${sc.slug}`),
    },
  };
}

export function examJsonLd(e: {
  slug: string;
  title: string;
  description: string | null;
  conductedBy: string | null;
  examDate: string | null;
  openingDate: string | null;
  closingDate: string | null;
  levelName: string | null;
}): Json {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalCredential",
    name: e.title,
    description: stripTags(e.description, 300),
    url: canonical(`/exams/${e.slug}`),
    credentialCategory: e.levelName || "Entrance examination",
    recognizedBy: { "@type": "Organization", name: e.conductedBy || "SARAS" },
    about: { "@type": "EducationalOccupationalProgram", name: e.title },
  };
}
