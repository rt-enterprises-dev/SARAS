// SARAS Institutional Scoring System — Phase 4.
// Seven objective criteria, each 0–100 and individually verified. The overall
// score is the weighted average of *verified* criteria only, so an unverified
// criterion never contributes a number. Nothing here is invented: when a
// criterion has no verified value the UI shows "Pending verification".
import type { institutionScores } from "@/db/schema";

export type ScoreRow = typeof institutionScores.$inferSelect;
export type ScoreEntityType = "institution" | "university";

export type CriterionKey =
  | "academicPerformance"
  | "infrastructure"
  | "facultyQuality"
  | "courseAvailability"
  | "practicalExtracurricular"
  | "studentSupport"
  | "accessibilityEnvironment";

export type Criterion = {
  key: CriterionKey;
  label: string;
  short: string;
  weight: number;
  verifiedField: keyof ScoreRow;
  noteField: keyof ScoreRow;
  sourceField: keyof ScoreRow;
  description: string;
  evidence: string;
  icon: string;
};

export const SCORE_CRITERIA: Criterion[] = [
  {
    key: "academicPerformance",
    label: "Academic performance",
    short: "Academics",
    weight: 20,
    verifiedField: "academicVerified",
    noteField: "academicNote",
    sourceField: "academicSource",
    description: "Consistency of examination results, pass and distinction rates, and published academic outcomes.",
    evidence: "Board or university result sheets, published pass rates, exam-centre results.",
    icon: "book",
  },
  {
    key: "infrastructure",
    label: "Infrastructure & facilities",
    short: "Facilities",
    weight: 15,
    verifiedField: "infrastructureVerified",
    noteField: "infrastructureNote",
    sourceField: "infrastructureSource",
    description: "Classrooms, laboratories, library, computing, sports areas, sanitation and campus safety.",
    evidence: "Campus inspection notes, official facility listings, published photographs.",
    icon: "building",
  },
  {
    key: "facultyQuality",
    label: "Qualified teachers & faculty",
    short: "Faculty",
    weight: 15,
    verifiedField: "facultyVerified",
    noteField: "facultyNote",
    sourceField: "facultySource",
    description: "Share of qualified and full-time teaching staff, student–teacher ratio and subject expertise.",
    evidence: "Official staff listings, qualification records supplied by the institution.",
    icon: "users",
  },
  {
    key: "courseAvailability",
    label: "Course availability",
    short: "Courses",
    weight: 15,
    verifiedField: "courseVerified",
    noteField: "courseNote",
    sourceField: "courseSource",
    description: "Range and currency of approved programmes, affiliation and available streams or specialisations.",
    evidence: "Affiliation letters, curriculum approvals, official programme lists.",
    icon: "grid",
  },
  {
    key: "practicalExtracurricular",
    label: "Practical & extracurricular opportunities",
    short: "Practical",
    weight: 10,
    verifiedField: "practicalVerified",
    noteField: "practicalNote",
    sourceField: "practicalSource",
    description: "Laboratory or studio practice, internships, projects, clubs, sport and creative activities.",
    evidence: "Internship agreements, club records, project showcases, event records.",
    icon: "spark",
  },
  {
    key: "studentSupport",
    label: "Student support services",
    short: "Support",
    weight: 10,
    verifiedField: "supportVerified",
    noteField: "supportNote",
    sourceField: "supportSource",
    description: "Counselling, career guidance, scholarship administration, complaint handling and mentoring.",
    evidence: "Published policy documents, counselling staffing, student-service records.",
    icon: "heart",
  },
  {
    key: "accessibilityEnvironment",
    label: "Accessibility & learning environment",
    short: "Accessibility",
    weight: 15,
    verifiedField: "accessibilityVerified",
    noteField: "accessibilityNote",
    sourceField: "accessibilitySource",
    description: "Physical accessibility, transport links, class size, safety and an inclusive learning climate.",
    evidence: "Accessibility audits, transport route records, class-size data.",
    icon: "compass",
  },
];

export const TOTAL_WEIGHT = SCORE_CRITERIA.reduce((sum, c) => sum + c.weight, 0); // 100

export type CriterionView = {
  key: CriterionKey;
  label: string;
  short: string;
  weight: number;
  value: number | null;
  verified: boolean;
  note: string | null;
  source: string | null;
  description: string;
  evidence: string;
  icon: string;
};

export type ScoreView = {
  hasRecord: boolean;
  overall: number | null;
  verifiedCount: number;
  pendingCount: number;
  criteria: CriterionView[];
  lastVerifiedAt: Date | null;
  methodologyVersion: string;
  entityType: ScoreEntityType;
  entityId: number;
};

/** Clamps any incoming criterion to 0–100 or null. */
export function clampCriterion(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Weighted average across verified criteria only (re-normalised by verified weight). */
export function computeOverall(row: Partial<ScoreRow> | null | undefined): {
  overall: number | null;
  verifiedCount: number;
} {
  if (!row) return { overall: null, verifiedCount: 0 };
  let weighted = 0;
  let weightUsed = 0;
  let verifiedCount = 0;
  for (const c of SCORE_CRITERIA) {
    const raw = row[c.key];
    const value = clampCriterion(raw);
    const verified = Boolean(row[c.verifiedField]);
    if (value === null || !verified) continue;
    weighted += value * c.weight;
    weightUsed += c.weight;
    verifiedCount += 1;
  }
  if (verifiedCount === 0 || weightUsed === 0) return { overall: null, verifiedCount: 0 };
  return { overall: Math.round(weighted / weightUsed), verifiedCount };
}

/** Builds a fully typed presentation object for the score panel & admin editor. */
export function toScoreView(row: ScoreRow | null | undefined, entityId: number, entityType: ScoreEntityType = "institution"): ScoreView {
  const { overall, verifiedCount } = computeOverall(row);
  const criteria: CriterionView[] = SCORE_CRITERIA.map((c) => {
    const value = clampCriterion(row ? row[c.key] : null);
    const verified = Boolean(row ? row[c.verifiedField] : false);
    const note = row ? (row[c.noteField] as string | null) ?? null : null;
    const source = row ? (row[c.sourceField] as string | null) ?? null : null;
    return {
      key: c.key,
      label: c.label,
      short: c.short,
      weight: c.weight,
      value: verified ? value : null,
      verified,
      note,
      source,
      description: c.description,
      evidence: c.evidence,
      icon: c.icon,
    };
  });
  return {
    hasRecord: Boolean(row),
    overall,
    verifiedCount,
    pendingCount: SCORE_CRITERIA.length - verifiedCount,
    criteria,
    lastVerifiedAt: row?.lastVerifiedAt ?? null,
    methodologyVersion: row?.methodologyVersion ?? "1.0",
    entityType,
    entityId,
  };
}

export const SCORE_METHODOLOGY = {
  title: "How the SARAS institutional score works",
  summary:
    "Each institution is assessed on seven published criteria. A criterion contributes to the overall score only after SARAS verifies evidence for it. Criteria still awaiting evidence are shown as pending and never estimated.",
  points: [
    "Each criterion is rated from 0 to 100 against evidence recorded in the profile.",
    "Criteria are weighted: academics 20, infrastructure 15, faculty 15, courses 15, practical & extracurricular 10, student support 10, accessibility 15.",
    "The overall score is the weighted average of verified criteria only, re-normalised by their combined weight.",
    "Institutions without verified evidence have no overall score. SARAS never estimates or invents one.",
    "Scores are not paid placements and are not an official government ranking. They are updated when new evidence is verified.",
  ],
  disclaimer:
    "This is an independent, evidence-based assessment by SARAS. It is not affiliated with, endorsed by, or an official ranking of any government body, board or university.",
};

export function scoreBand(score: number | null): { label: string; tone: string } {
  if (score === null) return { label: "Pending verification", tone: "pending" };
  if (score >= 85) return { label: "Strong evidence", tone: "high" };
  if (score >= 70) return { label: "Good evidence", tone: "good" };
  if (score >= 55) return { label: "Developing", tone: "mid" };
  return { label: "Limited evidence", tone: "low" };
}
