import { SITE_URL } from "@/lib/runtime";
// Shared, framework-agnostic site configuration (safe to import from client and server).
// Navigation, footer, section copy and SEO metadata for SARAS.
import createDOMPurify from "dompurify";
import { isBundledAssetValue, resolveBundledAsset } from "@/lib/local-assets";

export const SITE = {
  name: "SARAS",
  tagline:
    "Inspired by Goddess Saraswati, SARAS connects students with schools, colleges, universities, scholarships, and career opportunities through one trusted education platform.",
  url: SITE_URL,
  title: "SARAS | Schools, Colleges, Universities & Student Jobs in Nepal",
  description:
    "Inspired by Goddess Saraswati. Discover schools, colleges, universities, degrees, scholarships, study notes, and student jobs across Nepal in one calm place.",
  logo: "/images/saras-lockup.svg",
  mark: "/images/saras-mark.svg",
  email: "hello@saras.edu.np",
};

/**
 * Sections kept out of the public site until SARAS publishes original material.
 * Middleware answers these with a real 404 and they are excluded from the sitemap.
 */
export const RETIRED_SECTIONS = new Set(["blogs", "news", "events", "watch", "materials"]);

/** Primary header links (visible on desktop) : every core pillar in 7 crisp words. */
export const NAV_PRIMARY = [
  { href: "/schools", label: "Schools" },
  { href: "/colleges", label: "Colleges" },
  { href: "/universities", label: "Universities" },
  { href: "/degree", label: "Degrees" },
  { href: "/jobs", label: "Jobs" },
  { href: "/compare", label: "Compare" },
  { href: "/tools", label: "Tools" },
];

/** Links behind the "More" dropdown. */
export const NAV_MORE = [
  { href: "/match", label: "Find My Match" },
  { href: "/scholarship", label: "Scholarships" },
  { href: "/admission", label: "Admission Calendar" },
  { href: "/exams", label: "Entrance Exams" },
  { href: "/notes", label: "Study Notes" },
  { href: "/past-papers", label: "Past Papers" },
  { href: "/early-childhood", label: "Early Childhood" },
  { href: "/suggested-colleges", label: "Suggested Colleges" },
  { href: "/programs", label: "Programmes" },
  { href: "/consultancy", label: "Study Abroad" },
  { href: "/short-term-courses", label: "Skill Courses" },
  { href: "/shortlist", label: "My Shortlist" },
  { href: "/brand", label: "Brand & Logo" },
  { href: "/membership", label: "For Institutions" },
  { href: "/register-institution", label: "Send a Request" },
  { href: "/contact", label: "Contact Us" },
];

/** Footer link columns (Explore / Student Tools / Resources). */
export const FOOTER_GROUPS = [
  {
    header: "Explore",
    links: [
      { title: "Schools (+2)", href: "/schools" },
      { title: "Colleges", href: "/colleges" },
      { title: "Universities", href: "/universities" },
      { title: "Degrees", href: "/degree" },
      { title: "Scholarships", href: "/scholarship" },
      { title: "Jobs & Internships", href: "/jobs" },
    ],
  },
  {
    header: "Student Tools",
    links: [
      { title: "Compare Colleges", href: "/compare" },
      { title: "Guided Match Quiz", href: "/match" },
      { title: "GPA & Eligibility", href: "/tools?tab=gpa" },
      { title: "Entrance Practice", href: "/tools?tab=practice" },
      { title: "Cost Calculator", href: "/tools?tab=cost" },
      { title: "My Shortlist", href: "/shortlist" },
    ],
  },
  {
    header: "Resources",
    links: [
      { title: "Study Notes", href: "/notes" },
      { title: "Past & Model Papers", href: "/past-papers" },
      { title: "How SARAS scores institutions", href: "/p/how-saras-scores-institutions" },
      { title: "Choosing a college", href: "/p/how-to-choose-a-college-in-nepal" },
      { title: "Early childhood guide", href: "/p/early-childhood-education-guide-for-parents" },
      { title: "Early Childhood & Schools", href: "/early-childhood" },
      { title: "Entrance Exams", href: "/exams" },
      { title: "Admission Calendar", href: "/admission" },
      { title: "Study Abroad", href: "/consultancy" },
      { title: "Skill Courses", href: "/short-term-courses" },
      { title: "About SARAS", href: "/about-us" },
      { title: "Brand & Logo", href: "/brand" },
    ],
  },
];

export type NavLink = { href: string; label: string };

function parseNavLinks(raw: string | undefined, fallback: NavLink[]): NavLink[] {
  if (!raw?.trim()) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const links = parsed
      .map((item) => {
        const record = item as { href?: unknown; label?: unknown };
        const href = typeof record.href === "string" ? safeHref(record.href) : undefined;
        const label = typeof record.label === "string" ? record.label.trim() : "";
        return href && label ? { href, label } : null;
      })
      .filter((item): item is NavLink => Boolean(item));
    return links.length > 0 ? links : fallback;
  } catch {
    return fallback;
  }
}

/** Header links, overridable from Settings > Navigation (falls back to the built-in menu). */
export function getNavPrimary(config: Record<string, string>): NavLink[] {
  return parseNavLinks(config.nav_primary, NAV_PRIMARY);
}

export function getNavMore(config: Record<string, string>): NavLink[] {
  return parseNavLinks(config.nav_more, NAV_MORE);
}

export type FooterGroup = { header: string; links: { title: string; href: string }[] };

/** Footer link columns, overridable from Settings > Navigation (falls back to the built-in columns). */
export function getFooterGroups(config: Record<string, string>): FooterGroup[] {
  const fallback = FOOTER_GROUPS.map((g) => ({
    header: g.header,
    links: g.links.map((l) => ({ title: l.title, href: l.href })),
  }));
  const raw = config.footer_groups;
  if (!raw?.trim()) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const groups = parsed
      .map((item) => {
        const record = item as { header?: unknown; links?: unknown };
        const header = typeof record.header === "string" ? record.header.trim() : "";
        const links = Array.isArray(record.links)
          ? record.links
              .map((link) => {
                const entry = link as { title?: unknown; href?: unknown };
                const href = typeof entry.href === "string" ? safeHref(entry.href) : undefined;
                const title = typeof entry.title === "string" ? entry.title.trim() : "";
                return href && title ? { title, href } : null;
              })
              .filter((link): link is { title: string; href: string } => Boolean(link))
          : [];
        return header && links.length > 0 ? { header, links } : null;
      })
      .filter((group): group is FooterGroup => Boolean(group));
    return groups.length > 0 ? groups : fallback;
  } catch {
    return fallback;
  }
}

/** Per-page browser title and meta description overrides from Settings > SEO. */
export function seoOverride(config: Record<string, string>, section: string): { title?: string; description?: string } {
  const title = config[`seo_page_${section}_title`]?.trim();
  const description = config[`seo_page_${section}_description`]?.trim();
  return { title: title || undefined, description: description || undefined };
}

/** Listing pages (`/[section]`): SEO titles, meta descriptions, H1 copy and banner art. */
export type ListPageMeta = {
  title: string; // <title> | keyword-led, under ~60 chars
  description: string; // meta description, 145–165 chars with primary + secondary keywords
  h1?: string; // on-page heading (shorter, human)
  eyebrow?: string;
  intro?: string; // supporting paragraph rendered under the H1
  banner?: string; // editorial photograph
  bannerAlt?: string;
  keywords?: string[];
};

const SUGGESTED_COLLEGES_META: ListPageMeta = {
  title: "Suggested Colleges by Course in Nepal | Discovery & Comparison",
  description:
    "Explore suggested colleges in Nepal ordered by transparent criteria: course availability, location, verification status, published facilities and profile completeness. Not a paid ranking.",
  h1: "Suggested colleges by course",
  eyebrow: "Course-based discovery",
  intro:
    "Ordered by verified evidence where audited, otherwise by profile completeness (degrees listed, affiliation, location, fees, facilities and contact details). Not an official or paid ranking.",
  banner: "/images/edu-campus-life.jpg",
  bannerAlt: "Nepali college students studying together on sunlit campus steps",
  keywords: ["suggested colleges in nepal", "colleges by course nepal", "compare colleges kathmandu"],
};

export const LIST_PAGES: Record<string, ListPageMeta> = {
  colleges: {
    title: "Colleges in Nepal | Courses, Affiliations & Directory",
    description:
      "Compare colleges in Nepal by course, province, district, university affiliation, ownership and verification status. Filter BSc CSIT, BIT, BBA, BBS, BHM and more.",
    h1: "Colleges in Nepal",
    eyebrow: "College directory",
    intro:
      "Filter colleges by degree, province, district, affiliation and ownership, then compare profile details and contact information side by side.",
    banner: "/images/hero-campus.jpg",
    bannerAlt: "Modern university campus library and courtyard at sunrise in Nepal",
    keywords: ["colleges in nepal", "college directory nepal", "BSc CSIT colleges", "BBA colleges in nepal", "college fees"],
  },
  "suggested-colleges": SUGGESTED_COLLEGES_META,
  "top-colleges": SUGGESTED_COLLEGES_META,
  schools: {
    title: "Schools & +2 in Nepal | Science, Management & A-Levels",
    description:
      "Browse schools, preschools and +2 higher secondary institutions in Nepal by province, district, stage and ownership, with clearly labelled verification status.",
    h1: "Schools in Nepal",
    eyebrow: "School directory",
    intro:
      "Compare schools, preschools and +2 or A-Level pathways across Nepal: stages, locations, published programmes and verification status in one place.",
    banner: "/images/edu-school-plus2.jpg",
    bannerAlt: "Illustrative photograph of higher secondary school students in a courtyard",
    keywords: ["+2 schools in nepal", "schools after SEE", "A level schools nepal", "science +2 kathmandu"],
  },
  universities: {
    title: "Universities in Nepal | Programmes & Affiliations",
    description:
      "Explore universities in Nepal including Tribhuvan, Kathmandu, Purbanchal and Pokhara University, with locations, programmes and affiliated colleges listed on SARAS.",
    h1: "Universities",
    eyebrow: "University directory",
    intro:
      "Affiliating universities in Nepal: explore locations, verification status, objective scores and the colleges linked to each university on SARAS.",
    banner: "/images/edu-abroad.jpg",
    bannerAlt: "Illustrative photograph of a sunlit university colonnade and quadrangle lawn",
    keywords: ["universities in nepal", "tribhuvan university", "kathmandu university", "university affiliation nepal"],
  },
  degree: {
    title: "Degrees & Courses in Nepal | BSc CSIT, BIT, BBA, MBA, MBBS",
    description:
      "Explore bachelor's and master's degrees in Nepal: overview, duration, related disciplines and listed colleges offering BSc CSIT, BIT, BCA, BBA, MBA, BHM and MBBS.",
    h1: "Degrees & courses",
    eyebrow: "Degree catalogue",
    intro:
      "Undergraduate and postgraduate degrees listed on SARAS, with related disciplines and the colleges offering each degree.",
    banner: "/images/edu-convocation.jpg",
    bannerAlt: "Illustrative photograph of university graduates in academic gowns",
    keywords: ["BSc CSIT", "BIT nepal", "BBA course", "MBA in nepal", "MBBS eligibility", "degree courses nepal"],
  },
  disciplines: {
    title: "Fields of Study in Nepal | IT, Engineering, Medicine, Law",
    description:
      "Browse every field of study in Nepal: information technology, engineering, management, medical sciences, law, hospitality, humanities and agriculture.",
    h1: "Fields of study",
    eyebrow: "Disciplines",
    intro: "Start from the subject you love, then see every degree and college that teaches it.",
    banner: "/images/edu-classroom.jpg",
    bannerAlt: "Bright modern university library reading gallery with mountain views",
    keywords: ["fields of study nepal", "IT courses", "engineering disciplines", "medical courses nepal"],
  },
  programs: {
    title: "Academic Programmes in Nepal | Duration, Curriculum & Eligibility",
    description:
      "Search academic program guides in Nepal covering +2, A-Levels, bachelor's and master's study, with duration, delivery mode, curriculum and career pathways.",
    h1: "Academic programs",
    eyebrow: "Programme catalogue",
    intro: "Programme-level guides for Nepal: duration, delivery mode, eligibility guidance, curriculum overview and career pathways.",
    banner: "/images/study-minimal.jpg",
    bannerAlt: "Minimal study desk with notebook and laptop in a sunlit library",
    keywords: ["university programs nepal", "program eligibility", "semester system nepal"],
  },
  blogs: {
    title: "Education Guides & Blog | Colleges, Scholarships, Careers Nepal",
    description:
      "Practical guides on choosing colleges in Nepal, entrance preparation, scholarships after SEE and +2, studying abroad, and student career planning.",
    h1: "Guides & journal",
    eyebrow: "The SARAS journal",
    intro: "Honest, research-backed guides on admissions, fees, scholarships, exams and careers in Nepal.",
    banner: "/images/edu-campus-life.jpg",
    bannerAlt: "Students reading and discussing notes together on campus",
    keywords: ["study in nepal guide", "scholarship after SEE", "entrance preparation tips"],
  },
  news: {
    title: "Education News & Admission Notices Nepal 2026",
    description:
      "Latest admission notices, exam results, scholarship announcements and education news from Nepali colleges, schools and universities: updated daily.",
    h1: "News & notices",
    eyebrow: "Newsroom",
    intro: "Admission notices, result publications, scholarship calls and university circulars, newest first.",
    banner: "/images/edu-classroom.jpg",
    bannerAlt: "Quiet sunlit university library reading room",
    keywords: ["admission notice nepal", "exam result nepal", "education news nepal"],
  },
  events: {
    title: "Education Fairs & Events in Nepal 2026",
    description:
      "Upcoming education fairs, university orientations, admission counselling sessions, seminars and career events for students across Nepal.",
    h1: "Events",
    eyebrow: "What's happening",
    intro: "Education fairs, orientations, webinars and admission counselling events happening across Nepal.",
    banner: "/images/edu-campus-life.jpg",
    bannerAlt: "Students gathered at a campus event",
    keywords: ["education fair nepal", "university orientation", "student events kathmandu"],
  },
  scholarship: {
    title: "Scholarships in Nepal 2026 | Merit, Need-Based & Abroad",
    description:
      "Find open scholarships for Nepali students: merit-based, need-based, government and international awards with amounts, eligibility and deadlines.",
    h1: "Scholarships",
    eyebrow: "Funding your studies",
    intro: "Merit, need-based, government and international scholarships open to Nepali students: with amounts and application deadlines.",
    banner: "/images/edu-convocation.jpg",
    bannerAlt: "Graduate holding a degree folder on a sunlit university lawn",
    keywords: ["scholarships in nepal", "merit scholarship", "study abroad scholarship", "scholarship deadline"],
  },
  consultancy: {
    title: "Study Abroad Consultancies in Nepal | Listed & Compared",
    description:
      "Compare education consultancies in Nepal for study abroad, with listed destinations, licence verification status and contact details.",
    h1: "Study abroad consultancies",
    eyebrow: "Study abroad directory",
    intro: "Education consultancies in Nepal with listed destinations, licence status and services. SARAS does not provide counselling; ask every provider for written terms.",
    banner: "/images/edu-abroad.jpg",
    bannerAlt: "International university quadrangle in soft morning mist",
    keywords: ["study abroad consultancy nepal", "education consultancy kathmandu", "study in australia nepal"],
  },
  "short-term-courses": {
    title: "Short-Term Skill Courses & Training in Nepal 2026",
    description:
      "Short professional courses in Nepal: IT, language, IELTS/PTE prep, design, hospitality and business skills with fees, duration, schedule and seats.",
    h1: "Short-term courses",
    eyebrow: "Skill up fast",
    intro: "Short professional courses and workshops with fees, duration, class schedule, mode and available seats.",
    banner: "/images/study-minimal.jpg",
    bannerAlt: "Notebook and laptop on a bright study desk",
    keywords: ["short term courses nepal", "IELTS classes kathmandu", "skill training nepal"],
  },
  exams: {
    title: "Entrance Exams in Nepal 2026 | Dates, Fees & Syllabus",
    description:
      "Complete entrance exam calendar for Nepal: IOE, CEE/MEC, CMAT, KUUMAT, CSIT, BIT and BCA exams with dates, fees, syllabus and past questions.",
    h1: "Entrance exams",
    eyebrow: "Dates, fees & syllabus",
    intro: "Entrance and board exam details: opening and closing dates, fees, full marks, syllabus and past questions.",
    banner: "/images/edu-past-papers.jpg",
    bannerAlt: "Neatly stacked archival examination booklets and study papers on a desk",
    keywords: ["IOE entrance", "CEE exam nepal", "CMAT date", "entrance exam syllabus"],
  },
  vacancies: {
    title: "Vacancies & Career Openings in Nepal",
    description: "Current job vacancies and career openings at SARAS and partner organisations across Nepal, with role details and application steps.",
    h1: "Vacancies",
    eyebrow: "Join the team",
    intro: "Open roles at SARAS and partner organisations, with full descriptions and application details.",
    banner: "/images/edu-careers.jpg",
    bannerAlt: "Two young graduates collaborating at a bright studio desk",
    keywords: ["vacancies nepal", "jobs kathmandu"],
  },
  watch: {
    title: "Education Videos | College Tours, Exam Prep & Career Advice",
    description: "Watch concise education videos on choosing colleges in Nepal, entrance exam preparation, scholarship applications and student life.",
    h1: "Video guides",
    eyebrow: "Watch & learn",
    intro: "Short, focused videos on admissions, exam preparation, scholarships and student life in Nepal.",
    banner: "/images/edu-classroom.jpg",
    bannerAlt: "Sunlit university study gallery",
    keywords: ["education videos nepal", "college tour video"],
  },
  materials: {
    title: "Study Materials & Notes | Class 11, 12, IOE & CEE Preparation",
    description:
      "Free and premium study notes for Class 11 and 12 Science, Management and Humanities, plus IOE, CEE and entrance exam preparation material in PDF.",
    h1: "Study materials",
    eyebrow: "Study library",
    intro: "Organised notes and past papers for Class 11–12 and entrance preparation: Physics, Chemistry, Maths, Biology and more.",
    banner: "/images/edu-study-notes.jpg",
    bannerAlt: "Open study notebook, eyeglasses and pencil on a wooden desk",
    keywords: ["class 12 notes nepal", "class 11 physics notes", "IOE preparation", "CEE notes pdf"],
  },
  search: {
    title: "Search Schools, Colleges, Degrees & Jobs in Nepal",
    description:
      "Search the SARAS education directory: schools, colleges, universities, degrees, scholarships, entrance exams, study notes and student jobs in Nepal.",
    h1: "Search",
    eyebrow: "Federated search",
    intro: "One search across every school, college, university, degree, scholarship, exam, article and job in the directory.",
    keywords: ["search colleges nepal"],
  },
};

/** Static pages whose body copy lives in the site_config table. */
export const LEGAL_PAGES: Record<string, { title: string; configKey: string; description: string }> = {
  "about-us": { title: "About SARAS", configKey: "legal_about_us", description: "Our mission, inspired by Goddess Saraswati." },
  "service-pricing": {
    title: "Service Pricing",
    configKey: "legal_service_pricing",
    description: "Listing options and pricing for colleges and schools.",
  },
  "membership-pricing": {
    title: "Membership Pricing",
    configKey: "legal_membership_pricing",
    description: "Membership plans for institutions.",
  },
  "promote-college-school": {
    title: "Promote Your College and School",
    configKey: "legal_promote_college_school",
    description: "How institutions can partner with SARAS.",
  },
  "terms-and-conditions": {
    title: "Terms and Conditions",
    configKey: "legal_terms_and_conditions",
    description: "Terms governing use of the SARAS education discovery platform.",
  },
  "advertising-policy": {
    title: "Advertising Policy",
    configKey: "legal_advertising_policy",
    description: "Guidelines for advertisements, manual approval, and editorial independence.",
  },
  "sponsored-content-disclosure": {
    title: "Sponsored Content Disclosure",
    configKey: "legal_sponsored_content_disclosure",
    description: "How paid placements and sponsored listings are labelled and separated from organic data.",
  },
  "listing-and-verification-policy": {
    title: "Listing and Verification Policy",
    configKey: "legal_listing_verification_policy",
    description: "How organizations are listed, reviewed, and labelled across verification statuses.",
  },
  "content-correction-and-removal-policy": {
    title: "Content Correction and Removal Policy",
    configKey: "legal_content_correction_policy",
    description: "How to request corrections, updates, or removal of inaccurate or unauthorised content.",
  },
  "contact-and-complaints-policy": {
    title: "Contact and Complaints Policy",
    configKey: "legal_contact_complaints_policy",
    description: "How SARAS receives, reviews, and responds to enquiries and complaints.",
  },
  "privacy-policy": {
    title: "Privacy Policy",
    configKey: "legal_privacy_policy",
    description: "How SARAS collects, uses, retains, and protects personal information.",
  },
  "refund-and-cancellation-policy": {
    title: "Refund and Cancellation Policy",
    configKey: "legal_refund_policy",
    description: "How memberships and advertising can be cancelled and when money is returned.",
  },
  "payments-and-subscriptions": {
    title: "Payments and Subscriptions",
    configKey: "legal_payments",
    description: "How institutions pay SARAS, how payments are checked, and what happens when a plan ends.",
  },
  "data-retention-policy": {
    title: "Data Retention and Deletion Policy",
    configKey: "legal_data_retention",
    description: "What SARAS keeps, for how long, and how to ask for deletion.",
  },
  disclaimer: {
    title: "Disclaimer",
    configKey: "legal_disclaimer",
    description: "Important scope notices and disclaimers for using SARAS.",
  },
};

/** Tool, career and static pages : same SEO structure as listing pages. */
export const TOOL_PAGES: Record<string, ListPageMeta> = {
  jobs: {
    title: "Student Jobs & Internships in Nepal | Internships & Part-Time",
    description:
      "Explore internships, student part-time roles, research fellowships and entry-level opportunities in Nepal. Sample preview records are clearly labelled.",
    h1: "Student jobs & internships",
    eyebrow: "Careers & early talent",
    intro:
      "Internships, part-time roles that fit around classes, research fellowships and entry-level roles. Sample preview listings are clearly marked and do not accept applications.",
    banner: "/images/edu-careers.jpg",
    bannerAlt: "Two young graduate interns collaborating over drawings and a laptop in a sunlit studio",
    keywords: ["student jobs nepal", "internships kathmandu", "part time job for students", "freshers jobs nepal"],
  },
  compare: {
    title: "Compare Colleges in Nepal Side by Side | Fees, Courses & Scores",
    description:
      "Compare up to three Nepali colleges side by side: fees, degrees offered, university affiliation, facilities, contact details, profile completeness and verified institutional scores.",
    h1: "Compare colleges",
    eyebrow: "Decision tool",
    intro: "Place up to three colleges next to each other and compare fees, degrees, affiliations, facilities, profile completeness and verified scores.",
    banner: "/images/edu-planning-desk.jpg",
    bannerAlt: "Overhead view of a planning desk with two laptops and a hand-drawn comparison chart",
    keywords: ["compare colleges nepal", "college comparison tool", "college fees comparison"],
  },
  match: {
    title: "College Match Quiz | Find Suitable Colleges in Nepal",
    description:
      "Answer four questions about your level, field, location and priorities to surface suggested colleges in Nepal matched to documented profile data.",
    h1: "Find your college match",
    eyebrow: "Guided matchmaker",
    intro: "Four calm questions matched against documented directory data: level, field, location, ownership and profile details.",
    banner: "/images/edu-classroom.jpg",
    bannerAlt: "Bright university library reading gallery overlooking misty hills",
    keywords: ["which college is best for me", "college finder nepal", "college match quiz"],
  },
  tools: {
    title: "Student Tools | GPA Converter, Fee Calculator, Entrance Practice",
    description:
      "Free tools for Nepali students: NEB GPA to percentage converter with eligibility check, tuition and scholarship calculator, entrance practice questions, focus timer.",
    h1: "Student tools",
    eyebrow: "Plan with clarity",
    intro:
      "Convert NEB grades, practise entrance questions, estimate net tuition after scholarships, time study blocks and track every deadline.",
    banner: "/images/edu-planning-desk.jpg",
    bannerAlt: "Minimal desk with notebook, comparison sketch, glasses and pen",
    keywords: ["GPA to percentage nepal", "NEB grade calculator", "college fee calculator", "entrance practice"],
  },
  shortlist: {
    title: "My Shortlist | Saved Colleges & Application Tracker",
    description:
      "Save colleges to your shortlist, track each application stage, keep private notes and tick off admission documents in one calm personal workspace.",
    h1: "My shortlist",
    eyebrow: "Personal workspace",
    intro: "Organise saved colleges, track application stages, keep private notes and check off admission documents.",
    keywords: ["college shortlist", "application tracker"],
  },
  "register-institution": {
    title: "Send a Request to SARAS | New Listings, Updates and Corrections",
    description: "Add a school, college or university to SARAS, update a listing, ask for verification, report a mistake, or ask about membership and advertising.",
    h1: "Send a request",
    eyebrow: "For institutions, students and parents",
    intro: "Add an institution, update a listing, report a mistake, or ask about membership and advertising. No account is needed.",
    keywords: ["register college nepal", "update school profile", "saras correction"],
  },
  brand: {
    title: "SARAS Brand & Logo | Meaning, Construction & Guidelines",
    description:
      "Inspired by Goddess Saraswati, SARAS connects students with schools, colleges, universities, scholarships and careers in one trusted education platform.",
    h1: "The SARAS mark",
    eyebrow: "Visual identity",
    intro:
      "From discovering the right educational institution to exploring academic programmes, scholarships, and career opportunities, SARAS brings everything students need to shape their future into one accessible platform.",
    banner: "/images/study-minimal.jpg",
    bannerAlt: "Quiet minimal study desk in soft natural light",
    keywords: ["SARAS logo", "brand identity"],
  },
};

/** Other static pages built from dynamic data or forms. */
export const STATIC_PAGES: Record<string, ListPageMeta> = {
  faqs: {
    title: "FAQs | About Colleges, Admissions & Scholarships in Nepal",
    description:
      "Answers to common questions about finding colleges in Nepal, +2 admissions after SEE, entrance exams, fees, scholarships and studying abroad.",
    h1: "Frequently asked questions",
    eyebrow: "Support",
    intro: "Straight answers about admissions, fees, scholarships and how SARAS keeps its data accurate.",
    keywords: ["faq colleges nepal", "admission questions"],
  },
  admission: {
    title: "Admission Guide Nepal 2026 | Dates, Exams & Application Steps",
    description:
      "Nepal admission calendar and guidance: entrance exam dates, application windows, required documents, eligibility and the best programs to apply for.",
    h1: "Admission calendar",
    eyebrow: "Application season",
    intro: "Admission dates, scholarship deadlines and entrance exams in one place. A date says Confirmed only after we checked the official notice.",
    banner: "/images/edu-planning-desk.jpg",
    bannerAlt: "Planning desk with notebook and comparison chart sketch",
    keywords: ["admission nepal 2026", "college admission dates", "entrance exam calendar"],
  },
  career: {
    title: "Careers at SARAS | Join Our Education Team",
    description: "Open roles at SARAS in Kathmandu: content, partnerships, engineering and student support. See current vacancies and how to apply.",
    h1: "Careers at SARAS",
    eyebrow: "Join the team",
    intro: "We build the calmest way for Nepali students to choose their education. Current openings below.",
    banner: "/images/edu-careers.jpg",
    bannerAlt: "Young professionals collaborating at a bright studio desk",
    keywords: ["careers nepal", "jobs kathmandu"],
  },
  contact: {
    title: "Contact SARAS | Colleges, Admissions & Partnership Enquiries",
    description:
      "Contact the SARAS team for college guidance, admission help, scholarship questions, data corrections or institutional listing and partnership enquiries.",
    h1: "Contact us",
    eyebrow: "We're here to help",
    intro: "Questions about a college, an admission, a data correction, or listing your institution? Send a note.",
    keywords: ["contact saras", "education helpline nepal"],
  },
  membership: {
    title: "List Your College or School on SARAS | Listings & Partnerships",
    description:
      "Request a free basic listing or submit verified updates for your school, college, university or organization on SARAS, and enquire about clearly labelled advertising.",
    h1: "For institutions",
    eyebrow: "Partnerships",
    intro: "Publish your profile, programmes, fee structure and admission dates where Nepali students are already searching.",
    banner: "/images/hero-campus.jpg",
    bannerAlt: "Modern campus library and courtyard at sunrise",
    keywords: ["list college nepal", "institution membership", "college advertising nepal"],
  },
};

/** Updates legacy platform brand text in prose/FAQ copy while preserving external asset URLs. */
export function brandCopy(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/MeroUni Pvt\. Ltd\./gi, "SARAS Education Pvt. Ltd.")
    .replace(/info@merouni\.com/gi, SITE.email)
    .replace(/https?:\/\/(www\.)?merouni\.com\/?/gi, "SARAS ")
    .replace(/\bMeroUni\.com\b/gi, "SARAS")
    .replace(/\bMeroUni\b/gi, "SARAS");
}

/** Maps a college/school record to its public detail route. */
export function instHref(levels: string[] | null | undefined): string {
  const l = levels ?? [];
  return l.includes("School") && !l.includes("College") ? "/schools" : "/colleges";
}

export function txt(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&ldquo;/gi, "“")
    .replace(/&rdquo;/gi, "”")
    .replace(/&lsquo;/gi, "‘")
    .replace(/&rsquo;/gi, "’")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, ": ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

export function normalizePunctuation(input: string): string {
  if (input.trim() === "\u2014") return "Not listed";
  return input
    .replace(/&mdash;|&#8212;|&#x2014;/gi, ": ")
    .replace(/\s+\u2014\s+([^.!?]+?)\s+\u2014\s+/g, " ($1) ")
    .replace(/\s*\u2014\s*/g, ": ")
    .replace(/\s+--\s+/g, ": ");
}

export function stripHtml(html: string | null | undefined): string {
  const withoutTags = (html ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, " ")
    .replace(/<style\b[\s\S]*?(?:<\/style\s*>|$)/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return normalizePunctuation(decodeBasicEntities(withoutTags)).replace(/\s+/g, " ").trim();
}

export function excerpt(html: string | null | undefined, max = 160): string {
  const plain = stripHtml(html);
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}

const SAFE_RASTER_DATA_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * Returns an image URL only when it is hosted locally by SARAS (a path beginning with "/")
 * or is a strictly validated raster base64 data URL (PNG/JPEG/WebP, never SVG) uploaded in
 * the browser-prototype Super Admin. Remote images are never hot-linked.
 */
export function imageSrc(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const u = url.trim();
  if (isBundledAssetValue(u)) return u;
  if (SAFE_RASTER_DATA_RE.test(u)) return u;
  if (!u.startsWith("/") || u.startsWith("//") || u.includes("..") || u.includes("\\")) return undefined;
  return resolveBundledAsset(u) ?? u.replace(/ /g, "%20");
}

/** Validates an external HTTP(S) URL or a safe single-slash local path (e.g. /uploads/...). */
export function safeHttpUrl(url: string | null | undefined, opts?: { allowRelative?: boolean }): string | undefined {
  if (!url) return undefined;
  const decoded = decodeBasicEntities(url).replace(/[\u0000-\u001f\u007f]+/g, "").trim();
  if (!decoded) return undefined;
  if (opts?.allowRelative && decoded.startsWith("/") && !decoded.startsWith("//") && !decoded.includes("..") && !decoded.includes("\\")) {
    return decoded.replace(/ /g, "%20");
  }
  try {
    const parsed = new URL(decoded);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

/** Validates a link href, allowing http(s), mailto, tel, in-page #anchors, and safe local / paths. */
export function safeHref(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const decoded = decodeBasicEntities(url).replace(/[\u0000-\u001f\u007f]+/g, "").trim();
  if (!decoded) return undefined;
  if (decoded.startsWith("#")) return decoded;
  if (decoded.startsWith("/") && !decoded.startsWith("//") && !decoded.includes("\\")) return decoded;
  try {
    const parsed = new URL(decoded);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:" || parsed.protocol === "tel:") {
      return decoded;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

const ALLOWED_HTML_TAGS = [
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "dl", "dt", "dd",
  "strong", "b", "em", "i", "u", "s", "small", "sub", "sup", "mark", "code", "pre", "blockquote",
  "a", "img", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "span", "div", "figure", "figcaption",
];
const ALLOWED_TAG_SET = new Set(ALLOWED_HTML_TAGS);
const VOID_TAG_SET = new Set(["br", "hr", "img"]);
const DROP_CONTENT_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "applet", "svg", "math",
  "noscript", "noembed", "noframes", "template", "textarea", "title", "xmp", "xml", "head",
]);
const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan", "scope"]),
  ol: new Set(["start", "type"]),
};

function escapeAttr(val: string): string {
  return val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Strict allowlist HTML sanitizer used when no real browser DOM is available (e.g. SSR/Node).
 * Strips dangerous elements and their bodies, removes all unapproved tags/attributes (including
 * unquoted event handlers and entity-encoded javascript:/data: URLs), and demotes <h1> to <h2>.
 */
function sanitizeHtmlAllowlist(input: string): string {
  let out = "";
  let i = 0;
  const len = input.length;

  while (i < len) {
    const lt = input.indexOf("<", i);
    if (lt === -1) {
      out += input.slice(i);
      break;
    }
    out += input.slice(i, lt);

    // Comments: <!-- ... -->
    if (input.startsWith("<!--", lt)) {
      const end = input.indexOf("-->", lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    // Declarations / CDATA / processing instructions: <! ... > or <? ... >
    if (input[lt + 1] === "!" || input[lt + 1] === "?") {
      const end = input.indexOf(">", lt + 2);
      i = end === -1 ? len : end + 1;
      continue;
    }

    // Parse tag opening or closing
    let pos = lt + 1;
    const isClosing = input[pos] === "/";
    if (isClosing) pos += 1;
    const nameStart = pos;
    while (pos < len && /[A-Za-z0-9:-]/.test(input[pos])) pos += 1;
    const rawName = input.slice(nameStart, pos).toLowerCase();

    if (!rawName || !/^[a-z]/.test(rawName)) {
      out += "&lt;";
      i = lt + 1;
      continue;
    }

    // Scan to closing '>' while respecting single/double-quoted attribute values
    const attrs: [string, string][] = [];
    let selfClosing = false;
    let closed = false;
    while (pos < len) {
      while (pos < len && /\s/.test(input[pos])) pos += 1;
      if (pos >= len) break;
      const ch = input[pos];
      if (ch === ">") {
        pos += 1;
        closed = true;
        break;
      }
      if (ch === "/") {
        selfClosing = true;
        pos += 1;
        continue;
      }
      const attrStart = pos;
      while (pos < len && !/[\s=/>]/.test(input[pos])) pos += 1;
      const attrName = input.slice(attrStart, pos).toLowerCase();
      while (pos < len && /\s/.test(input[pos])) pos += 1;
      let attrVal = "";
      if (input[pos] === "=") {
        pos += 1;
        while (pos < len && /\s/.test(input[pos])) pos += 1;
        const quote = input[pos];
        if (quote === '"' || quote === "'") {
          pos += 1;
          const valStart = pos;
          while (pos < len && input[pos] !== quote) pos += 1;
          attrVal = input.slice(valStart, pos);
          if (pos < len && input[pos] === quote) pos += 1;
        } else {
          const valStart = pos;
          while (pos < len && !/[\s>]/.test(input[pos])) pos += 1;
          attrVal = input.slice(valStart, pos);
        }
      }
      if (attrName) attrs.push([attrName, attrVal]);
    }

    if (!closed) {
      // Unterminated tag at EOF : drop safely.
      break;
    }

    if (DROP_CONTENT_TAGS.has(rawName)) {
      if (!isClosing && !selfClosing && rawName !== "embed") {
        const closeRe = new RegExp(`<\\s*/\\s*${rawName}\\b[^>]*>`, "ig");
        closeRe.lastIndex = pos;
        const m = closeRe.exec(input);
        i = m ? m.index + m[0].length : len;
      } else {
        i = pos;
      }
      continue;
    }

    i = pos;
    if (!ALLOWED_TAG_SET.has(rawName)) continue;

    const tag = rawName === "h1" ? "h2" : rawName;
    if (isClosing) {
      if (!VOID_TAG_SET.has(tag)) out += `</${tag}>`;
      continue;
    }

    const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tag];
    const cleanAttrs: string[] = [];
    let isBlank = false;
    let hasSafeSrc = false;

    if (allowedAttrs) {
      for (const [k, rawVal] of attrs) {
        if (!allowedAttrs.has(k)) continue;
        const val = decodeBasicEntities(rawVal).trim();
        if (tag === "a" && k === "href") {
          const safe = safeHref(val);
          if (safe) cleanAttrs.push(`href="${escapeAttr(safe)}"`);
        } else if (tag === "a" && k === "target") {
          if (val === "_blank") {
            isBlank = true;
            cleanAttrs.push('target="_blank"');
          }
        } else if (tag === "a" && k === "rel") {
          continue; // enforced below when target="_blank"
        } else if (tag === "img" && k === "src") {
          const safe = imageSrc(val);
          if (safe) {
            hasSafeSrc = true;
            cleanAttrs.push(`src="${escapeAttr(safe)}"`);
          }
        } else if (k === "colspan" || k === "rowspan" || k === "start" || k === "width" || k === "height") {
          if (/^\d{1,4}$/.test(val)) cleanAttrs.push(`${k}="${val}"`);
        } else if (k === "loading") {
          if (val === "lazy" || val === "eager") cleanAttrs.push(`loading="${val}"`);
        } else if (k === "scope") {
          if (val === "col" || val === "row" || val === "colgroup" || val === "rowgroup") cleanAttrs.push(`scope="${val}"`);
        } else if (k === "type") {
          if (/^[1aAiI]$/.test(val)) cleanAttrs.push(`type="${val}"`);
        } else {
          cleanAttrs.push(`${k}="${escapeAttr(val)}"`);
        }
      }
    }

    if (tag === "img" && !hasSafeSrc) continue;
    if (tag === "a" && isBlank) cleanAttrs.push('rel="noopener noreferrer"');

    const attrStr = cleanAttrs.length ? ` ${cleanAttrs.join(" ")}` : "";
    out += VOID_TAG_SET.has(tag) ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>`;
  }

  return out;
}

let cachedPurify: ReturnType<typeof createDOMPurify> | null = null;

function getBrowserPurify(): ReturnType<typeof createDOMPurify> | null {
  if (
    typeof window === "undefined" ||
    typeof window.DOMParser !== "function" ||
    typeof document === "undefined" ||
    document.nodeType !== 9 ||
    typeof document.implementation?.createHTMLDocument !== "function"
  ) {
    return null;
  }
  if (!cachedPurify) {
    const instance = createDOMPurify(window);
    if (!instance.isSupported) return null;
    cachedPurify = instance;
  }
  return cachedPurify;
}

/**
 * Sanitizes CMS/admin HTML using DOMPurify (in real browsers) plus a strict allowlist
 * tokenizer (in both SSR and browser), and demotes <h1> to <h2> so each page keeps one H1.
 */
export function sanitizeHtml(html: string): string {
  if (!html) return "";
  const purify = getBrowserPurify();
  const pre = purify
    ? purify.sanitize(html, {
        ALLOWED_TAGS: ALLOWED_HTML_TAGS,
        ALLOWED_ATTR: ["href", "title", "target", "rel", "src", "alt", "width", "height", "loading", "colspan", "rowspan", "scope", "start", "type"],
        ALLOW_DATA_ATTR: false,
        FORBID_TAGS: [...DROP_CONTENT_TAGS, "form", "input", "button", "select", "option", "base", "meta", "link"],
        FORBID_ATTR: ["style", "srcdoc", "formaction"],
      })
    : html;
  return normalizePunctuation(sanitizeHtmlAllowlist(pre));
}

export function youtubeEmbed(url: string | null | undefined): string | null {
  if (!url) return null;
  const m =
    url.match(/youtu\.be\/([\w-]{6,})/) ||
    url.match(/[?&]v=([\w-]{6,})/) ||
    url.match(/youtube\.com\/embed\/([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

export type FaqItem = { question: string; answer: string };
export function parseFaq(raw: string | null | undefined): FaqItem[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as FaqItem[]) : [];
  } catch {
    return [];
  }
}

/** Formats a date string with a prefix only when it is an actual parseable date. */
export function formatDateLabel(raw: string | null | undefined, prefix: string): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  const formatted = formatDate(value);
  if (formatted) return `${prefix} ${formatted}`;
  return value;
}

/** Formats a price string in NPR without duplicating "NPR" or prefixing non-numeric guidance. */
export function formatPriceLabel(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  if (/^(npr|rs\.?|रु)\b/i.test(value)) return value;
  if (/^\d[\d,.]*(\s*[-–]\s*\d[\d,.]*)?$/.test(value)) return `NPR ${value}`;
  return value;
}

/** Joins non-empty address/location segments while removing case-insensitive duplicates. */
export function dedupeParts(parts: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const clean = (part ?? "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

/** Identifies sample/preview job records that are not live employer vacancies. */
export function isPreviewJob(job: { slug?: string | null; title?: string | null; organization?: string | null; isSample?: boolean }): boolean {
  if (job.isSample) return true;
  if ((job.slug ?? "").startsWith("preview-")) return true;
  if (/^preview:/i.test((job.title ?? "").trim())) return true;
  return /sample listing/i.test(job.organization ?? "");
}

/** Builds a query string href, dropping empty values and default page=1 (while preserving id=1 filters). */
export function qsHref(pathname: string, params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (k === "page" && (v === 1 || v === "1")) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `${pathname}?${s}` : pathname;
}
