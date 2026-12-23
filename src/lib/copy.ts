// Original SARAS copy and scoring.
// Every sentence on a profile is generated from structured facts (name, type, location,
// affiliations, degrees). Nothing here is copied from another website.
import { SITE, formatDate } from "@/lib/site";

type Place = { city?: string | null; district?: string | null; country?: string | null };

/** Human-readable location. Never invents a place: falls back to an honest label. */
export function placeLabel(p: Place, fallback = "Location not listed"): string {
  const parts = [p.city, p.district]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .filter((x, i, arr) => arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
  if (parts.length) return parts.join(", ");
  const country = (p.country ?? "").trim();
  return country || fallback;
}

/** Google Maps search link built from the name and location (no third-party embed code). */
export function mapsSearchUrl(name: string, p: Place): string {
  const query = [name, placeLabel(p, ""), "Nepal"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Joins items as "A, B and C" with an optional limit. */
export function listWords(items: string[], limit = 4): string {
  const clean = items.filter(Boolean);
  const shown = clean.slice(0, limit);
  if (shown.length === 0) return "";
  if (shown.length === 1) return shown[0];
  const rest = clean.length - shown.length;
  const head = shown.slice(0, -1).join(", ");
  const tail = rest > 0 ? `${shown[shown.length - 1]} and ${rest} more` : `${shown[shown.length - 1]}`;
  return rest > 0 ? `${head}, ${tail}` : `${head} and ${tail}`;
}

const levelWord = (levels: string[]) => {
  const l = levels.map((x) => x.toLowerCase());
  if (l.includes("college") && l.includes("school")) return "school and college";
  if (l.includes("school")) return "school";
  return "college";
};

const typeWord = (t: string | null | undefined) => {
  const v = (t ?? "").trim().toLowerCase();
  if (v === "public") return "public";
  if (v === "private") return "private";
  if (v === "community") return "community";
  return "";
};

export function institutionSummary(input: {
  name: string;
  levels: string[];
  instituteType?: string | null;
  city?: string | null;
  district?: string | null;
  degrees: { title: string; shortName?: string | null }[];
  universities: { fullname: string }[];
}): string {
  const type = typeWord(input.instituteType);
  const kind = `${type ? `${type} ` : ""}${levelWord(input.levels)}`;
  const article = /^[aeiou]/i.test(kind) ? "an" : "a";
  const place = placeLabel(input);
  const where = place === "Location not listed" ? "" : ` in ${place}`;
  const degrees = input.degrees.map((d) => d.shortName || d.title);
  const parts = [`${input.name} is ${article} ${kind}${where}.`];
  if (degrees.length) parts.push(`Degrees listed on SARAS include ${listWords(degrees, 4)}.`);
  if (input.universities.length) {
    parts.push(`Affiliated with ${listWords(input.universities.map((u) => u.fullname), 2)}.`);
  }
  parts.push("Use the fee, facility and contact sections below to compare it with other options.");
  return parts.join(" ");
}

export function institutionFaqs(input: {
  name: string;
  instituteType?: string | null;
  city?: string | null;
  district?: string | null;
  degrees: { title: string; shortName?: string | null }[];
  universities: { fullname: string }[];
}): { question: string; answer: string }[] {
  const place = placeLabel(input, "");
  const degrees = input.degrees.map((d) => d.shortName || d.title);
  const faqs: { question: string; answer: string }[] = [
    {
      question: `Where is ${input.name} located?`,
      answer: place
        ? `<p>${input.name} is listed in ${place}. Use the directions link on this page to open the location in a map.</p>`
        : `<p>The location for ${input.name} is not listed on SARAS yet. Contact the institution for directions.</p>`,
    },
    {
      question: `Which degrees does ${input.name} offer?`,
      answer: degrees.length
        ? `<p>SARAS lists these degrees for ${input.name}: ${listWords(degrees, 12)}. Confirm current intakes with the institution.</p>`
        : `<p>Degree details for ${input.name} are not listed on SARAS yet. Contact the institution to confirm its programmes.</p>`,
    },
    {
      question: `Is ${input.name} affiliated with a university?`,
      answer: input.universities.length
        ? `<p>${input.name} is listed as affiliated with ${listWords(input.universities.map((u) => u.fullname), 4)}.</p>`
        : `<p>The university affiliation for ${input.name} is not listed on SARAS yet.</p>`,
    },
  ];
  const type = typeWord(input.instituteType);
  if (type) {
    faqs.push({
      question: `Is ${input.name} a private or public institution?`,
      answer: `<p>${input.name} is listed as a ${type} institution.</p>`,
    });
  }
  return faqs;
}

export function universitySummary(input: {
  fullname: string;
  country?: string | null;
  city?: string | null;
  typeOfInstitute?: string | null;
  colleges: number;
}): string {
  const place = placeLabel({ city: input.city, country: input.country }, "");
  const type = typeWord(input.typeOfInstitute);
  const kind = type ? `${type} university` : "university";
  const where = place ? ` based in ${place}` : "";
  const affil =
    input.colleges > 0
      ? ` ${input.colleges} college${input.colleges === 1 ? " is" : "s are"} listed as affiliated with it on SARAS.`
      : " No affiliated colleges are listed on SARAS yet.";
  return `${input.fullname} is a ${kind}${where}.${affil} Open a college to see its degrees, fees and facilities.`;
}

export function degreeSummary(input: {
  title: string;
  shortName?: string | null;
  colleges: number;
  disciplines: string[];
}): string {
  const code = input.shortName ? ` (${input.shortName})` : "";
  const fields = input.disciplines.length ? ` It sits within ${listWords(input.disciplines, 2)}.` : "";
  const offer =
    input.colleges > 0
      ? `${input.colleges} college${input.colleges === 1 ? " offers" : "s offer"} this degree on SARAS.`
      : "No colleges are listed for this degree on SARAS yet.";
  return `${input.title}${code} is a degree programme in Nepal.${fields} ${offer} Compare colleges below by location, affiliation and fees.`;
}

export function disciplineSummary(input: { title: string; degrees: number }): string {
  const count = input.degrees > 0 ? `${input.degrees} degree${input.degrees === 1 ? "" : "s"}` : "degrees";
  return `${input.title} covers ${count} available through SARAS. Start with the degree that matches your interests, then compare the colleges that offer it.`;
}

export function scholarshipSummary(input: { name: string; category?: string | null; amount?: string | null; deadline?: string | null }): string {
  const bits = [input.category ? `A ${input.category.toLowerCase()} scholarship` : "A scholarship", `called ${input.name}`];
  const money = input.amount ? ` with an award of ${input.amount}` : "";
  const due = input.deadline ? ` The published deadline is ${input.deadline}.` : " Check the deadline with the provider.";
  return `${bits.join(" ")}${money}.${due} Confirm eligibility and documents on the provider's official notice before you apply.`;
}

export function examSummary(input: { title: string; conductedBy?: string | null; examDate?: string | null; closingDate?: string | null }): string {
  const who = input.conductedBy ? ` conducted by ${input.conductedBy}` : "";
  const closing = input.closingDate?.trim();
  const exam = input.examDate?.trim();
  const closingFmt = closing ? formatDate(closing) : "";
  const examFmt = exam ? formatDate(exam) : "";
  const dates = [
    closing ? (closingFmt ? `form closing ${closingFmt}` : closing.toLowerCase()) : null,
    exam ? (examFmt ? `exam on ${examFmt}` : exam.toLowerCase()) : null,
  ]
    .filter(Boolean)
    .join(", ");
  return `${input.title}${who} is an examination in Nepal${dates ? `; ${dates}` : ""}. Confirm the syllabus, dates and fees with the conducting body before you register.`;
}

export function consultancySummary(input: { title: string; city?: string | null; destination?: string | null }): string {
  const place = input.city ? ` in ${input.city}` : " in Nepal";
  const dest = input.destination ? ` Focus destination: ${input.destination}.` : "";
  return `${input.title} is a study-abroad consultancy${place}.${dest} Ask for written fee and service details before you sign any agreement.`;
}

export function programSummary(input: { title: string; duration?: string | null; deliveryMode?: string | null }): string {
  const bits = [input.duration ? `Duration: ${input.duration}` : null, input.deliveryMode ? `Mode: ${input.deliveryMode}` : null]
    .filter(Boolean)
    .join(". ");
  return `${input.title} is an academic programme listed on SARAS.${bits ? ` ${bits}.` : ""} Confirm entry requirements with the university.`;
}

/**
 * SARAS profile score (0–100), from facts already on a profile:
 *  • degrees listed, up to six ........ 30
 *  • university affiliation ........... 15
 *  • fee facts listed, up to three .... 15
 *  • facilities listed, up to eight ... 15
 *  • website or phone listed .......... 10
 *  • location (city and district) ..... 15 (8 when only one is known)
 * Sums to 100. It measures how complete and checkable a profile is : not an official ranking.
 */
export function saraScore(input: {
  degreeCount: number;
  universityCount: number;
  feeCount: number;
  facilityCount: number;
  hasContact: boolean;
  locationParts: number; // 0, 1 or 2
}): number {
  const degrees = (Math.min(input.degreeCount, 6) / 6) * 30;
  const affiliation = input.universityCount > 0 ? 15 : 0;
  const fees = (Math.min(input.feeCount, 3) / 3) * 15;
  const facilities = (Math.min(input.facilityCount, 8) / 8) * 15;
  const contact = input.hasContact ? 10 : 0;
  const location = input.locationParts >= 2 ? 15 : input.locationParts === 1 ? 8 : 0;
  return Math.round(degrees + affiliation + fees + facilities + contact + location);
}

export const SCORE_METHOD =
  "Suggested using transparent, explainable criteria: verified 7-criterion institutional score where audited, otherwise profile completeness out of 100 (course availability 30, affiliation 15, fee details 15, published facilities 15, location 15, contact/support 10). Not a paid or official ranking; sponsorship never changes scores or suggestions.";

export function publicVerificationLabel(status: string | null | undefined, isVerified?: boolean): string {
  switch (status) {
    case "verified":
      return "Verified";
    case "pending":
    case "pending_review":
      return "Pending review";
    case "rejected":
      return "Rejected";
    case "sample":
      return "Sample / demonstration";
    case "needs_correction":
      return "Being corrected";
    case "expired":
      return "Needs re-checking";
    case "partially_verified":
      return "Partially verified";
    default:
      return isVerified ? "Verified" : "Unverified";
  }
}

export function emailAddress(): string {
  return SITE.email;
}
