// Shared types and labels for the SARAS Super Admin data layer (Phases 1, 2 & 3).
// Re-exported from src/lib/admin-store.ts for backward compatibility.
import type { CmsBlock, NoteConcept, NoteFormula, NoteQuestion } from "@/db/schema";

export type OrgKind = "school" | "college" | "university" | "preschool" | "consultancy" | "employer" | "other";
export const ORG_KINDS: Record<OrgKind, string> = {
  school: "School (+2 / Secondary)",
  college: "College",
  university: "University",
  preschool: "Preschool / Montessori",
  consultancy: "Study-abroad consultancy",
  employer: "Employer / Company",
  other: "Other educational organization",
};

export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected" | "sample" | "suspended";
export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  unverified: "Unverified",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected",
  sample: "Sample / demonstration",
  suspended: "Suspended",
};

export type HistoryEntry = { at: string; actor: string; action: string; note: string };

export type EvidenceDocument = {
  name: string;
  kind?: string;
  note?: string;
  addedAt: string;
};

export type ConsultancyRepresentation = {
  id: string;
  universityName: string;
  country: string;
  claimSource: string;
  evidenceNote: string;
  verified: boolean;
  checkedAt: string | null;
};

export type ConsultancyEvidence = {
  registrationNumber: string;
  licenceNumber: string;
  licenceAuthority: string;
  licenceValidUntil: string | null;
  licenceVerified: boolean;
  licenceVerifiedAt: string | null;
  licenceNote: string;
  destinations: string[];
  representations: ConsultancyRepresentation[];
};

export function emptyConsultancyEvidence(destinations: string[] = []): ConsultancyEvidence {
  return {
    registrationNumber: "",
    licenceNumber: "",
    licenceAuthority: "",
    licenceValidUntil: null,
    licenceVerified: false,
    licenceVerifiedAt: null,
    licenceNote: "",
    destinations,
    representations: [],
  };
}

export type GalleryImage = {
  id: string;
  url: string;
  caption: string;
  alt: string;
  category: string;
  featured?: boolean;
};

export type MediaItem = {
  id: string;
  name: string;
  url: string;
  category: string;
  alt: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type StaffRole =
  | "super_admin"
  | "admin"
  | "content_manager"
  | "institution_manager"
  | "finance_manager"
  | "moderator"
  | "support_staff";

export type StaffAccount = {
  id: string;
  name?: string;
  email: string;
  role: StaffRole;
  active: boolean;
  salt?: string | null;
  hash?: string | null;
  iter?: number;
  failed?: number;
  lockedUntil?: number;
  sessionToken?: string | null;
  createdAt: string;
  lastLoginAt: string | null;
};

export type InstitutionRegistrationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "more_info_required"
  | "approved"
  | "rejected"
  | "suspended";

export type InstitutionRegistrationRequest = {
  id: string;
  kind: "school" | "college" | "university" | "preschool";
  requestMode: "claim_existing" | "new_listing";
  targetListingId: string | null;
  institutionName: string;
  instituteType: string;
  province: string;
  district: string;
  locality: string;
  address: string;
  website: string;
  officialEmail: string;
  phone: string;
  repName: string;
  repDesignation: string;
  repEmail: string;
  repPhone: string;
  salt: string;
  hash: string;
  iter: number;
  evidenceSummary: string;
  evidenceDocName: string;
  evidenceDocDataUrl: string | null;
  termsAcceptedAt: string;
  status: InstitutionRegistrationStatus;
  adminNote: string;
  assignedAccountId: string | null;
  history: { at: string; actor: string; status: InstitutionRegistrationStatus; note: string }[];
  createdAt: string;
  updatedAt: string;
};

export type InstitutionAccountRole = "owner" | "manager";
export type InstitutionAccountStatus = "invited" | "active" | "suspended" | "revoked";

export type InstitutionAccount = {
  id: string;
  institutionId: string;
  email: string;
  role: InstitutionAccountRole;
  status: InstitutionAccountStatus;
  inviteToken: string | null;
  invitedAt: string;
  inviteExpiresAt?: string;
  activatedAt: string | null;
  lastLoginAt: string | null;
  salt: string | null;
  hash: string | null;
  iter: number;
};

export type SubscriptionPlanId = "standard" | "medium" | "premium";

export type SubscriptionPlan = {
  id: SubscriptionPlanId;
  name: string;
  description: string;
  benefits: string[];
  limits: {
    galleryPhotos: number;
    featuredPlacement: boolean;
    priorityVisibility: boolean;
    promotionalPlacements: number;
  };
  priceNpr: number;
  active: boolean;
};

export type SubscriptionStatus = "active" | "expiring_soon" | "expired" | "suspended" | "cancelled";

export type Subscription = {
  id: string;
  institutionId: string;
  planId: SubscriptionPlanId;
  status: SubscriptionStatus;
  startDate: string;
  expiryDate: string;
  days: number;
  priceNpr: number;
  notes: string;
  createdBy: string;
  createdAt: string;
};

export type SubscriptionHistoryEntry = {
  id: string;
  subscriptionId: string;
  institutionId: string;
  action: "activated" | "renewed" | "upgraded" | "downgraded" | "suspended" | "reactivated" | "cancelled" | "adjusted";
  fromPlanId: SubscriptionPlanId | null;
  toPlanId: SubscriptionPlanId;
  days: number;
  startDate: string;
  expiryDate: string;
  priceNpr: number;
  note: string;
  actor: string;
  at: string;
};

export type ProfileSubmission = {
  id: string;
  institutionId: string;
  submittedBy: string;
  submittedAt: string;
  status: "pending" | "approved" | "changes_requested";
  changes: Record<string, unknown>;
  adminNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
};

export type Listing = {
  id: string;
  num: number;
  kind: OrgKind;
  name: string;
  slug: string;
  category: string;
  levels?: string[];
  schoolCategories?: string[];
  instituteType: string;
  establishedYear: number | null;
  province: string;
  district: string;
  locality: string;
  address: string;
  phones: string[];
  whatsapp: string;
  email: string;
  website: string;
  mapUrl: string;
  logo: string | null;
  image: string | null;
  bannerImage?: string | null;
  bannerAlt?: string;
  logoSize?: "small" | "medium" | "large";
  logoPosition?: "bottom-left" | "top-left";
  gallery?: GalleryImage[];
  accreditation?: string;
  socialFacebook?: string;
  socialInstagram?: string;
  socialLinkedin?: string;
  description: string;
  courses: { name: string; duration: string; fee: string }[];
  universityIds?: number[];
  degreeIds?: number[];
  programIds?: number[];
  admissions: string;
  scholarships: string;
  facilities: string;
  studentSupport?: string;
  consultancy?: ConsultancyEvidence;
  status: "draft" | "published" | "archived";
  featured: boolean;
  verification: {
    status: VerificationStatus;
    source: string;
    sourceUrl?: string;
    verifiedAt: string | null;
    lastReviewedAt?: string | null;
    expiresAt: string | null;
    notes: string;
    documents: EvidenceDocument[];
  };
  history: HistoryEntry[];
  createdAt: string;
  updatedAt: string;
};

export type Job = {
  id: string;
  num: number;
  title: string;
  slug: string;
  employerId: string | null;
  employerName: string;
  category: string;
  jobType: "Internship" | "Part-Time" | "Full-Time" | "Fellowship" | "Contract";
  workMode: "On-site" | "Remote" | "Hybrid";
  district: string;
  stipend: string;
  experience: string;
  description: string;
  applyUrl: string;
  applyEmail: string;
  deadline: string | null;
  status: "draft" | "published" | "archived";
  review: "pending" | "approved" | "rejected";
  sponsored: boolean;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
};

/* ------------------------------------------------------------------ */
/* Academic catalogue (Phase 1.2)                                       */
/* ------------------------------------------------------------------ */
export type AdminDiscipline = {
  id: number;
  slug: string;
  title: string;
  description: string;
  content: string;
  orderNo: number;
};

export type AdminDegree = {
  id: number;
  slug: string;
  title: string;
  shortName: string;
  description: string;
  content: string;
  orderNo: number;
  disciplineIds: number[];
};

export type AdminProgram = {
  id: number;
  slug: string;
  title: string;
  code: string;
  duration: string;
  credits: string;
  language: string;
  eligibilityCriteria: string;
  fee: string;
  curriculum: string;
  learningOutcomes: string;
  deliveryType: string;
  deliveryMode: string;
  careers: string;
  levelName: string;
  degreeIds: number[];
  universityIds: number[];
};

/* ------------------------------------------------------------------ */
/* Academic resources (Phase 1.3)                                       */
/* ------------------------------------------------------------------ */
export type ResourceReviewStatus = "draft" | "pending_review" | "reviewed";
export type ResourcePublishStatus = "draft" | "published" | "archived";

export type AdminStudyNote = {
  id: number;
  slug: string;
  title: string;
  educationLevel: string;
  academicYear: string;
  subject: string;
  chapterNumber: number | null;
  chapterTitle: string;
  noteType: string;
  summary: string;
  content: string;
  keyConcepts: NoteConcept[];
  formulas: NoteFormula[];
  questions: NoteQuestion[];
  sourceReference: string;
  sourceUrl: string;
  pdfUrl?: string;
  coverImage?: string;
  institutionId?: number | null;
  universityId?: number | null;
  degreeId?: number | null;
  reviewStatus: ResourceReviewStatus;
  reviewerName: string;
  isVerified: boolean;
  status: ResourcePublishStatus;
  updatedAt: string;
};

export type AdminExamPaper = {
  id: number;
  slug: string;
  title: string;
  paperKind: "past_paper" | "model_paper" | "sample_set";
  educationLevel: string;
  boardOrBody: string;
  subject: string;
  examYear: number;
  examYearBs: string;
  examCycle: string;
  fullMarks: number | null;
  passMarks: number | null;
  durationMinutes: number | null;
  questionsContent: string;
  hasSolution: boolean;
  solutionContent: string;
  solutionVerified: boolean;
  sourceName: string;
  sourceUrl: string;
  pdfUrl?: string;
  solutionPdfUrl?: string;
  programName?: string;
  institutionId?: number | null;
  universityId?: number | null;
  degreeId?: number | null;
  examId?: number | null;
  authenticityVerified: boolean;
  verificationNote: string;
  status: ResourcePublishStatus;
  updatedAt: string;
};

export type AdminScholarship = {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  amount: string;
  applicationDeadline: string;
  contactInfo: string;
  sourceReference: string;
  sourceUrl: string;
  reviewStatus: ResourceReviewStatus;
  status: ResourcePublishStatus;
  orderNo: number;
};

export type AdminExam = {
  id: number;
  slug: string;
  title: string;
  categoryName: string;
  levelName: string;
  conductedBy: string;
  description: string;
  syllabus: string;
  examDate: string;
  openingDate: string;
  closingDate: string;
  fullMarks: string;
  duration: string;
  normalFee: string;
  examStatus: string;
  sourceReference: string;
  sourceUrl: string;
  reviewStatus: ResourceReviewStatus;
  status: ResourcePublishStatus;
};

export type AdminShortCourse = {
  id: number;
  slug: string;
  title: string;
  courseType: string;
  duration: string;
  price: string;
  institutionName: string;
  location: string;
  description: string;
  content: string;
  isFeatured: boolean;
  sourceReference: string;
  reviewStatus: ResourceReviewStatus;
  status: ResourcePublishStatus;
};

/* ------------------------------------------------------------------ */
/* Homepage, CMS & Institutional Scores (Phase 1.4 & 2.3)               */
/* ------------------------------------------------------------------ */
export type LandingSectionOverride = {
  key: string;
  label?: string;
  eyebrow?: string;
  title?: string;
  titleLine2?: string;
  subtitle?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  imageUrl?: string;
  imageAlt?: string;
  isVisible: boolean;
  sortOrder: number;
  config: Record<string, unknown>;
};

export type AdminCmsPage = {
  id: number;
  slug: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  heroImage: string;
  heroImageAlt: string;
  metaTitle?: string;
  metaDescription: string;
  keywords?: string[];
  noIndex?: boolean;
  blocks: CmsBlock[];
  status: ResourcePublishStatus;
  updatedAt: string;
};

export type AdminScoreEntry = {
  score: number | null;
  verified: boolean;
  note: string;
  source: string;
};

export type AdminScoreRecord = {
  entityType: "institution" | "university";
  entityId: number;
  criteria: Record<string, AdminScoreEntry>;
  overallScore: number | null;
  verifiedCriteriaCount: number;
  lastVerifiedAt: string | null;
};

/* ------------------------------------------------------------------ */
/* Advertising, calendar & manual payments (Phase 3)                    */
/* ------------------------------------------------------------------ */
export type Placement = {
  id: string;
  key: string;
  label: string;
  pages: string[]; // "*" = every page
  position: "hero-banner" | "page-banner" | "listing-card";
  format: string;
  aspect: string;
  recommendedSize: string;
  maxSlots: number;
  exclusive: boolean;
  active: boolean;
};

export type Package = {
  id: string;
  name: string;
  price: number; // NPR
  durationDays: number;
  placementIds: string[];
  features: string[];
  impressionLimit: number | null;
  renewable: boolean;
  available: boolean;
  creativeSize?: string;
  startDate?: string | null;
  endDate?: string | null;
  exclusive?: boolean;
  negotiable?: boolean;
  notes?: string;
};

export type Advertiser = {
  id: string;
  company: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  active: boolean;
  createdAt: string;
};

export type CampaignApproval = "draft" | "submitted" | "pending" | "approved" | "rejected";
export type PaymentStatus = "unpaid" | "proof_submitted" | "under_review" | "confirmed" | "rejected" | "refunded";

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  proof_submitted: "Proof submitted",
  under_review: "Under review",
  confirmed: "Confirmed",
  rejected: "Rejected",
  refunded: "Refunded",
};

export const PAYMENT_METHODS = [
  "Bank transfer",
  "ConnectIPS",
  "Fonepay / QR",
  "Cheque",
  "Cash receipt",
  "Other",
] as const;

export function normalizePaymentStatus(raw: string | null | undefined): PaymentStatus {
  if (raw === "paid" || raw === "confirmed") return "confirmed";
  if (raw === "partial" || raw === "under_review") return "under_review";
  if (raw === "proof_submitted") return "proof_submitted";
  if (raw === "rejected") return "rejected";
  if (raw === "refunded") return "refunded";
  return "unpaid";
}

export type CampaignStatus =
  | "draft"
  | "submitted"
  | "pending"
  | "approved"
  | "pending_payment"
  | "scheduled"
  | "active"
  | "paused"
  | "rejected"
  | "expired"
  | "cancelled";

export type Campaign = {
  id: string;
  num: number;
  advertiserId: string;
  name: string;
  packageId: string | null;
  placementId: string;
  creative: string | null;
  targetUrl: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  price: number;
  paymentStatus: PaymentStatus;
  paymentNote: string;
  impressionLimit: number | null;
  approval: CampaignApproval;
  rejectionReason: string;
  paused: boolean;
  cancelled: boolean;
  impressions: number;
  clicks: number;
  history: HistoryEntry[];
  createdAt: string;
  updatedAt: string;
};

export type PaymentRecord = {
  id: string;
  campaignId: string;
  advertiserId: string;
  advertiserName: string;
  campaignName: string;
  packageName: string;
  agreedPrice: number;
  paymentMethod: string;
  transactionRef: string;
  paymentDate: string | null;
  paymentProofName: string;
  paymentProofUrl: string | null;
  status: PaymentStatus;
  receiptNumber: string;
  adminNotes: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Reservation = {
  id: string;
  placementId: string;
  advertiserId: string | null;
  advertiserName: string;
  label: string;
  startDate: string;
  endDate: string;
  exclusive: boolean;
  status: "reserved" | "released" | "converted";
  campaignId: string | null;
  notes: string;
  createdAt: string;
  createdBy: string;
};

export type Enquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  kind?: "general" | "institution" | "job" | "newsletter" | "correction" | "complaint";
  organizationName?: string;
  consentAt?: string | null;
  status: "new" | "in_progress" | "resolved" | "archived";
  adminNote: string;
  createdAt: string;
};

export type AuditEntry = { at: string; actor: string; action: string; entity: string; summary: string };

export type AdminData = {
  seq: number;
  seededCatalog?: boolean;
  listings: Listing[];
  jobs: Job[];
  disciplines: AdminDiscipline[];
  degrees: AdminDegree[];
  programs: AdminProgram[];
  subjects: string[];
  studyNotes: AdminStudyNote[];
  examPapers: AdminExamPaper[];
  scholarships: AdminScholarship[];
  exams: AdminExam[];
  shortCourses: AdminShortCourse[];
  landingSections: Record<string, LandingSectionOverride>;
  /** Unpublished homepage section drafts, kept separate from the live sections above. */
  landingSectionDrafts: Record<string, LandingSectionOverride>;
  mediaLibrary: MediaItem[];
  staff: StaffAccount[];
  institutionAccounts: InstitutionAccount[];
  subscriptionPlans: SubscriptionPlan[];
  subscriptions: Subscription[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  profileSubmissions: ProfileSubmission[];
  registrationRequests: InstitutionRegistrationRequest[];
  faqs: { question: string; answer: string }[];
  cmsPages: AdminCmsPage[];
  scores: AdminScoreRecord[];
  placements: Placement[];
  packages: Package[];
  advertisers: Advertiser[];
  campaigns: Campaign[];
  payments: PaymentRecord[];
  reservations: Reservation[];
  localities: { district: string; name: string; type: string }[];
  categories: { org: string[]; job: string[] };
  enquiries: Enquiry[];
  audit: AuditEntry[];
  settings: Record<string, string>;
};
