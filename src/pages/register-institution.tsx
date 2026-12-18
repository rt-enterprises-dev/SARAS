"use client";
/* eslint-disable @next/next/no-img-element */
// Public Institution Registration & Application Status Portal (/register-institution).
// Allows authorized representatives of schools, colleges, universities and preschools to
// search existing SARAS records, claim an unclaimed listing or request a new listing,
// submit authorization evidence, save drafts, and track / respond to Super Admin review.
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "@/shims/next-link";
import { PageHero } from "@/components/ui";
import { ALL_DISTRICTS, PROVINCES, provinceOfDistrict } from "@/lib/nepal";
import {
  REGISTRATION_STATUS_LABEL,
  lookupInstitutionRegistration,
  saveOrSubmitInstitutionRegistration,
  searchClaimableInstitutions,
  updateInstitutionRegistrationByApplicant,
  validatePasswordStrength,
  type SanitizedRegistrationView,
} from "@/lib/admin-store";
import { TOOL_PAGES } from "@/lib/site";

type CategoryKind = "school" | "college" | "university" | "preschool";

const KIND_LABELS: Record<CategoryKind, string> = {
  school: "School (+2 / Secondary / Primary)",
  college: "College",
  university: "University",
  preschool: "Early Childhood / Preschool",
};

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-black/[0.06] text-[#424245]",
  submitted: "bg-[#1f3a93]/10 text-[#18307a]",
  under_review: "bg-[#b88c3e]/16 text-[#7a5b21]",
  more_info_required: "bg-[#b88c3e]/20 text-[#7a5b21]",
  approved: "bg-[#1d8a4e]/12 text-[#1a7a45]",
  rejected: "bg-[#9b1c1c]/12 text-[#9b1c1c]",
  suspended: "bg-[#9b1c1c]/12 text-[#9b1c1c]",
};

const MAX_DOC_BYTES = 450 * 1024;

async function readAuthDocument(file: File): Promise<{ ok: true; dataUrl: string; name: string } | { ok: false; error: string }> {
  const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!allowed.includes(file.type)) {
    return { ok: false, error: "Upload a PDF, JPG, PNG or WebP authorization document." };
  }
  if (file.size > MAX_DOC_BYTES) {
    return { ok: false, error: `Document exceeds ${Math.round(MAX_DOC_BYTES / 1024)} KB. Compress it and try again.` };
  }
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isWebp =
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
  if (!isJpeg && !isPng && !isWebp && !isPdf) {
    return { ok: false, error: "The selected file does not match a valid PDF or image signature." };
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
  return { ok: true, dataUrl, name: file.name };
}

export default function RegisterInstitutionPage({ initialTab }: { initialTab?: string }) {
  const [tab, setTab] = useState<"register" | "status">(initialTab === "status" ? "status" : "register");

  // Registration form state
  const [kind, setKind] = useState<CategoryKind>("college");
  const [searchQuery, setSearchQuery] = useState("");
  const [requestMode, setRequestMode] = useState<"claim_existing" | "new_listing">("claim_existing");
  const [targetListingId, setTargetListingId] = useState<string>("");
  const [institutionName, setInstitutionName] = useState("");
  const [instituteType, setInstituteType] = useState("Private");
  const [provinceSlug, setProvinceSlug] = useState("");
  const [district, setDistrict] = useState("");
  const [locality, setLocality] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [officialEmail, setOfficialEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [repName, setRepName] = useState("");
  const [repDesignation, setRepDesignation] = useState("");
  const [repEmail, setRepEmail] = useState("");
  const [repPhone, setRepPhone] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");

  const [evidenceSummary, setEvidenceSummary] = useState("");
  const [evidenceDocName, setEvidenceDocName] = useState("");
  const [evidenceDocDataUrl, setEvidenceDocDataUrl] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string; refId?: string } | null>(null);

  // Status check state
  const [checkEmail, setCheckEmail] = useState("");
  const [checkPassword, setCheckPassword] = useState("");
  const [applications, setApplications] = useState<SanitizedRegistrationView[] | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const matches = useMemo(() => searchClaimableInstitutions(kind, searchQuery), [kind, searchQuery]);
  const selectedMatch = useMemo(() => matches.find((m) => m.id === targetListingId) ?? null, [matches, targetListingId]);
  const districts = provinceSlug ? PROVINCES.find((p) => p.slug === provinceSlug)?.districts ?? ALL_DISTRICTS : ALL_DISTRICTS;

  const meta = TOOL_PAGES["register-institution"];

  const onDocChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readAuthDocument(file);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        e.target.value = "";
        return;
      }
      setEvidenceDocName(res.name);
      setEvidenceDocDataUrl(res.dataUrl);
      setFeedback(null);
    } catch {
      setFeedback({ kind: "error", text: "Could not read the authorization document." });
    }
  };

  const handleSaveOrSubmit = async (submitNow: boolean) => {
    setFeedback(null);
    if (password !== password2) {
      setFeedback({ kind: "error", text: "Passwords do not match." });
      return;
    }
    setBusy(true);
    const provinceName = provinceOfDistrict(district)?.name ?? PROVINCES.find((p) => p.slug === provinceSlug)?.name ?? "";
    const res = await saveOrSubmitInstitutionRegistration({
      kind,
      requestMode,
      targetListingId: requestMode === "claim_existing" ? targetListingId : null,
      institutionName: requestMode === "claim_existing" ? (selectedMatch?.name ?? institutionName) : institutionName,
      instituteType,
      province: provinceName,
      district: requestMode === "claim_existing" ? (selectedMatch?.district ?? district) : district,
      locality,
      address,
      website,
      officialEmail,
      phone,
      repName,
      repDesignation,
      repEmail,
      repPhone,
      password,
      evidenceSummary,
      evidenceDocName,
      evidenceDocDataUrl,
      consent,
      submitNow,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: "error", text: res.error ?? "Could not process your registration." });
      return;
    }
    setFeedback({
      kind: "success",
      refId: res.id,
      text: submitNow
        ? `Application ${res.id} submitted for Super Admin review. Nothing is published or verified automatically.`
        : `Draft ${res.id} saved. Return anytime under Check Application Status to finish and submit.`,
    });
    setCheckEmail(repEmail);
    setCheckPassword(password);
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await lookupInstitutionRegistration(checkEmail, checkPassword);
    if (!res.ok || !res.items) {
      setApplications(null);
      setStatusMsg({ kind: "error", text: res.error ?? "Could not find your application." });
      return;
    }
    setApplications(res.items);
  };

  const inputCls =
    "mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] text-[#16181d] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white";

  return (
    <>
      <PageHero
        title={meta.title}
        h1={meta.h1}
        eyebrow={meta.eyebrow}
        description={meta.intro}
        variant="tint"
        aside={
          <div className="flex flex-wrap gap-2">
            <Link href="/institution" className="btn btn-secondary">
              Institution sign in
            </Link>
            <Link href="/membership" className="btn btn-outline">
              For institutions
            </Link>
          </div>
        }
      />

      <div className="container py-10 md:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex rounded-[12px] bg-[#f5f4f0] p-1" role="tablist" aria-label="Institution registration options">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "register"}
              onClick={() => setTab("register")}
              className={`rounded-[9px] px-4 py-2 text-[13.5px] font-medium transition-colors ${
                tab === "register" ? "bg-white text-[#16181d] shadow-[0_1px_3px_rgba(0,0,0,0.1)]" : "text-[#424245] hover:text-[#16181d]"
              }`}
            >
              Register or claim an institution
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "status"}
              onClick={() => setTab("status")}
              className={`rounded-[9px] px-4 py-2 text-[13.5px] font-medium transition-colors ${
                tab === "status" ? "bg-white text-[#16181d] shadow-[0_1px_3px_rgba(0,0,0,0.1)]" : "text-[#424245] hover:text-[#16181d]"
              }`}
            >
              Check application status
            </button>
          </div>
          <p className="text-[12.5px] text-[#6e7178]">
            Already approved or have an invitation code?{" "}
            <Link href="/institution" className="font-medium text-[#1f3a93] hover:underline">
              Sign in to the Institution Dashboard ›
            </Link>
          </p>
        </div>

        {tab === "register" ? (
          <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
            <form
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveOrSubmit(true);
              }}
              noValidate
            >
              {feedback && (
                <div
                  role={feedback.kind === "error" ? "alert" : "status"}
                  className={`rounded-[14px] border px-4 py-3.5 text-[13.5px] leading-relaxed ${
                    feedback.kind === "error"
                      ? "border-[#9b1c1c]/20 bg-[#9b1c1c]/[0.06] text-[#9b1c1c]"
                      : "border-[#1d8a4e]/25 bg-[#1d8a4e]/[0.08] text-[#1a7a45]"
                  }`}
                >
                  <p className="font-medium">{feedback.text}</p>
                  {feedback.refId && (
                    <button
                      type="button"
                      onClick={() => setTab("status")}
                      className="mt-2 inline-block text-[13px] font-semibold underline"
                    >
                      Open application status tracker ({feedback.refId}) →
                    </button>
                  )}
                </div>
              )}

              {/* Step 1 & 2: Category & Directory Search */}
              <section className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7">
                <p className="eyebrow">Step 1 · Institution category &amp; directory check</p>
                <h2 className="font-display mt-1 text-[1.25rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                  Search your existing SARAS listing first
                </h2>
                <p className="mt-1 text-[13.5px] text-[#6e7178]">
                  Schools, colleges and universities remain strictly separate across SARAS. Choose your category, then check if your institution is already listed.
                </p>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {(Object.keys(KIND_LABELS) as CategoryKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setKind(k);
                        setTargetListingId("");
                      }}
                      aria-pressed={kind === k}
                      className={`rounded-[12px] border px-4 py-3 text-left text-[13.5px] font-medium transition-colors ${
                        kind === k
                          ? "border-[#1f3a93] bg-[#1f3a93]/[0.06] text-[#18307a]"
                          : "border-black/[0.09] bg-[#fbfbfd] text-[#424245] hover:border-black/[0.18]"
                      }`}
                    >
                      {KIND_LABELS[k]}
                    </button>
                  ))}
                </div>

                <div className="mt-5">
                  <label htmlFor="reg-search" className="text-[13px] font-medium text-[#16181d]">
                    Search existing {kind} records on SARAS
                  </label>
                  <input
                    id="reg-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Type ${kind} name or district…`}
                    className={inputCls}
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setRequestMode("claim_existing")}
                    aria-pressed={requestMode === "claim_existing"}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      requestMode === "claim_existing" ? "bg-[#16181d] text-white" : "bg-[#f5f4f0] text-[#424245]"
                    }`}
                  >
                    Claim an existing SARAS listing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestMode("new_listing");
                      setTargetListingId("");
                    }}
                    aria-pressed={requestMode === "new_listing"}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      requestMode === "new_listing" ? "bg-[#16181d] text-white" : "bg-[#f5f4f0] text-[#424245]"
                    }`}
                  >
                    Request a new listing (not listed yet)
                  </button>
                </div>

                {requestMode === "claim_existing" && (
                  <div className="mt-4 max-h-64 overflow-y-auto rounded-[14px] border border-black/[0.08] bg-[#fbfbfa] divide-y divide-black/[0.06]">
                    {matches.length === 0 ? (
                      <p className="p-4 text-[13px] text-[#6e7178]">
                        No matching {kind} found. Switch to &ldquo;Request a new listing&rdquo; above if your institution is not in the directory yet.
                      </p>
                    ) : (
                      matches.map((m) => {
                        const unavailable = m.hasActiveOwner || m.hasPendingClaim;
                        const active = targetListingId === m.id;
                        return (
                          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13.5px]">
                            <div className="min-w-0">
                              <p className="font-medium text-[#16181d]">{m.name}</p>
                              <p className="text-[12px] text-[#6e7178]">
                                {[m.locality, m.district, m.instituteType].filter(Boolean).join(" · ") || "Location pending"}
                              </p>
                            </div>
                            {unavailable ? (
                              <span className="rounded-full bg-black/[0.06] px-2.5 py-1 text-[11.5px] font-medium text-[#6e7178]">
                                {m.hasActiveOwner ? "Already claimed" : "Claim under review"}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetListingId(m.id);
                                  setInstitutionName(m.name);
                                  if (m.district) setDistrict(m.district);
                                }}
                                className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                                  active ? "bg-[#1f3a93] text-white" : "bg-white text-[#1f3a93] ring-1 ring-[#1f3a93]/30 hover:bg-[#1f3a93]/[0.06]"
                                }`}
                              >
                                {active ? "Selected" : "Select listing"}
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>

              {/* Step 2: Institution Information */}
              <section className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7">
                <p className="eyebrow">Step 2 · Institution details</p>
                <h2 className="font-display mt-1 text-[1.25rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                  Official institution contact &amp; location
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-inst-name" className="text-[13px] font-medium text-[#16181d]">
                      Institution name *
                    </label>
                    <input
                      id="reg-inst-name"
                      required
                      readOnly={requestMode === "claim_existing" && Boolean(selectedMatch)}
                      value={requestMode === "claim_existing" && selectedMatch ? selectedMatch.name : institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder="Official registered name of the institution"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-ownership" className="text-[13px] font-medium text-[#16181d]">Ownership</label>
                    <select id="reg-ownership" value={instituteType} onChange={(e) => setInstituteType(e.target.value)} className={inputCls}>
                      <option value="Private">Private</option>
                      <option value="Public">Public</option>
                      <option value="Community">Community</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-province" className="text-[13px] font-medium text-[#16181d]">Province</label>
                    <select
                      id="reg-province"
                      value={provinceSlug}
                      onChange={(e) => {
                        setProvinceSlug(e.target.value);
                        setDistrict("");
                      }}
                      className={inputCls}
                    >
                      <option value="">Select province</option>
                      {PROVINCES.map((p) => (
                        <option key={p.slug} value={p.slug}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-district" className="text-[13px] font-medium text-[#16181d]">District *</label>
                    <select id="reg-district" value={district} onChange={(e) => setDistrict(e.target.value)} className={inputCls}>
                      <option value="">Select district</option>
                      {districts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-locality" className="text-[13px] font-medium text-[#16181d]">City / municipality</label>
                    <input id="reg-locality" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="e.g. Lalitpur Metropolitan City" className={inputCls} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-address" className="text-[13px] font-medium text-[#16181d]">Street address</label>
                    <input id="reg-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / ward / campus location" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-website" className="text-[13px] font-medium text-[#16181d]">Official website</label>
                    <input id="reg-website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://example.edu.np" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-official-email" className="text-[13px] font-medium text-[#16181d]">Official institution email *</label>
                    <input id="reg-official-email" type="email" value={officialEmail} onChange={(e) => setOfficialEmail(e.target.value)} placeholder="info@example.edu.np" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="text-[13px] font-medium text-[#16181d]">Institution phone</label>
                    <input id="reg-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01-5521234" className={inputCls} />
                  </div>
                </div>
              </section>

              {/* Step 3: Authorized Representative & Credentials */}
              <section className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7">
                <p className="eyebrow">Step 3 · Authorized representative &amp; credentials</p>
                <h2 className="font-display mt-1 text-[1.25rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                  Who will manage this institution account?
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-rep-name" className="text-[13px] font-medium text-[#16181d]">Representative full name *</label>
                    <input id="reg-rep-name" required value={repName} onChange={(e) => setRepName(e.target.value)} placeholder="Full name" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-rep-role" className="text-[13px] font-medium text-[#16181d]">Official designation *</label>
                    <input id="reg-rep-role" required value={repDesignation} onChange={(e) => setRepDesignation(e.target.value)} placeholder="e.g. Principal, Campus Chief, Admissions Director" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-rep-email" className="text-[13px] font-medium text-[#16181d]">Representative login email *</label>
                    <input id="reg-rep-email" type="email" required value={repEmail} onChange={(e) => setRepEmail(e.target.value)} placeholder="principal@example.edu.np" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-rep-phone" className="text-[13px] font-medium text-[#16181d]">Direct phone number</label>
                    <input id="reg-rep-phone" type="tel" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} placeholder="9801234567" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-pw" className="text-[13px] font-medium text-[#16181d]">Create password * (12+ chars)</label>
                    <input id="reg-pw" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Upper, lower & number" className={inputCls} />
                    {password && validatePasswordStrength(password) && (
                      <p className="mt-1 text-[12px] text-[#9b1c1c]">{validatePasswordStrength(password)}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="reg-pw2" className="text-[13px] font-medium text-[#16181d]">Repeat password *</label>
                    <input id="reg-pw2" type="password" required autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} placeholder="Repeat password" className={inputCls} />
                  </div>
                </div>
              </section>

              {/* Step 4: Authorization Evidence & Consent */}
              <section className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7">
                <p className="eyebrow">Step 4 · Authorization evidence &amp; terms</p>
                <h2 className="font-display mt-1 text-[1.25rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                  Confirm your authority to represent this institution
                </h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="reg-evidence" className="text-[13px] font-medium text-[#16181d]">
                      Authorization summary / registration reference *
                    </label>
                    <textarea
                      id="reg-evidence"
                      rows={3}
                      value={evidenceSummary}
                      onChange={(e) => setEvidenceSummary(e.target.value)}
                      placeholder="State your official role, MoEST/university affiliation reference, or institutional domain verification note…"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-doc" className="text-[13px] font-medium text-[#16181d]">
                      Supporting authorization document (optional · PDF, JPG, PNG or WebP up to 450 KB)
                    </label>
                    <input
                      id="reg-doc"
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => void onDocChange(e)}
                      className="mt-1.5 block w-full text-[13px] text-[#424245] file:mr-3 file:rounded-full file:border-0 file:bg-[#f5f4f0] file:px-3.5 file:py-1.5 file:text-[12.5px] file:font-medium"
                    />
                    {evidenceDocName && (
                      <p className="mt-1.5 text-[12px] text-[#1a7a45]">
                        Attached privately for Super Admin review: <strong>{evidenceDocName}</strong>
                      </p>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 pt-2 text-[13px] leading-relaxed text-[#424245]">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#1f3a93]"
                    />
                    <span>
                      I confirm that I am authorized by this institution to submit this request, and I accept the{" "}
                      <Link href="/terms-and-conditions" className="font-medium text-[#1f3a93] hover:underline">
                        Terms and Conditions
                      </Link>
                      ,{" "}
                      <Link href="/listing-and-verification-policy" className="font-medium text-[#1f3a93] hover:underline">
                        Listing and Verification Policy
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy-policy" className="font-medium text-[#1f3a93] hover:underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-60">
                    {busy ? "Submitting…" : "Submit application for review"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveOrSubmit(false)}
                    className="btn btn-secondary disabled:opacity-60"
                  >
                    Save as draft
                  </button>
                </div>
              </section>
            </form>

            {/* Right sidebar: workflow transparency */}
            <aside className="space-y-5">
              <div className="rounded-[20px] border border-black/[0.08] bg-[#fbfbfa] p-6">
                <p className="eyebrow">Review workflow</p>
                <h3 className="font-display mt-1 text-[1.15rem] font-semibold text-[#16181d]">How approval works</h3>
                <ol className="mt-4 space-y-3 text-[13px] leading-relaxed text-[#424245]">
                  <li>
                    <strong className="text-[#16181d]">1. Draft or Submitted:</strong> Save a draft or submit your application with representative credentials and authorization details.
                  </li>
                  <li>
                    <strong className="text-[#16181d]">2. Super Admin Review:</strong> SARAS checks duplicate claims, institutional affiliation and representative authority.
                  </li>
                  <li>
                    <strong className="text-[#16181d]">3. More Information (if needed):</strong> If a document is unclear, you can respond directly under <em>Check application status</em>.
                  </li>
                  <li>
                    <strong className="text-[#16181d]">4. Approved Account:</strong> Sign in at <Link href="/institution" className="font-medium text-[#1f3a93] hover:underline">/institution</Link> to manage your profile, courses and gallery.
                  </li>
                </ol>
                <p className="mt-4 rounded-[12px] bg-white p-3.5 text-[12px] leading-relaxed text-[#6e7178] border border-black/[0.06]">
                  <strong>Editorial independence:</strong> Account approval grants profile management access only. Institutional verification badges and 7-criterion scores are awarded solely after separate evidence verification by SARAS.
                </p>
              </div>
            </aside>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            <section className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7">
              <h2 className="font-display text-[1.3rem] font-semibold tracking-[-0.02em] text-[#16181d]">
                Check your registration status
              </h2>
              <p className="mt-1 text-[13.5px] text-[#6e7178]">
                Enter the representative email and password you created when saving or submitting your application.
              </p>
              {statusMsg && (
                <p
                  role={statusMsg.kind === "error" ? "alert" : "status"}
                  className={`mt-4 rounded-[12px] px-4 py-3 text-[13.5px] ${
                    statusMsg.kind === "error" ? "bg-[#9b1c1c]/10 text-[#9b1c1c]" : "bg-[#1d8a4e]/10 text-[#1a7a45]"
                  }`}
                >
                  {statusMsg.text}
                </p>
              )}
              <form onSubmit={(e) => void handleLookup(e)} className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="chk-email" className="text-[13px] font-medium text-[#16181d]">Representative email</label>
                  <input id="chk-email" type="email" required value={checkEmail} onChange={(e) => setCheckEmail(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="chk-pw" className="text-[13px] font-medium text-[#16181d]">Password</label>
                  <input id="chk-pw" type="password" required value={checkPassword} onChange={(e) => setCheckPassword(e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="btn btn-primary">View application status</button>
                </div>
              </form>
            </section>

            {applications && applications.map((app) => (
              <ApplicantRequestCard
                key={app.id}
                app={app}
                email={checkEmail}
                password={checkPassword}
                onUpdated={(updated) => {
                  setApplications((prev) => (prev ? prev.map((x) => (x.id === updated.id ? updated : x)) : [updated]));
                  setStatusMsg({ kind: "success", text: `Application ${updated.id} updated (${REGISTRATION_STATUS_LABEL[updated.status]}).` });
                }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function ApplicantRequestCard({
  app,
  email,
  password,
  onUpdated,
}: {
  app: SanitizedRegistrationView;
  email: string;
  password: string;
  onUpdated: (item: SanitizedRegistrationView) => void;
}) {
  const canEdit = app.status === "draft" || app.status === "more_info_required";
  const [officialEmail, setOfficialEmail] = useState(app.officialEmail);
  const [website, setWebsite] = useState(app.website);
  const [phone, setPhone] = useState(app.phone);
  const [evidenceSummary, setEvidenceSummary] = useState(app.evidenceSummary);
  const [error, setError] = useState("");

  const submitUpdate = async (submitNow: boolean) => {
    setError("");
    const res = await updateInstitutionRegistrationByApplicant(
      app.id,
      email,
      password,
      { officialEmail, website, phone, evidenceSummary },
      submitNow,
    );
    if (!res.ok || !res.item) {
      setError(res.error ?? "Could not update application.");
      return;
    }
    onUpdated(res.item);
  };

  const inputCls =
    "mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] text-[#16181d] outline-none focus:border-[#1f3a93] focus:bg-white";

  return (
    <article className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-mono text-[#6e7178]">{app.id}</p>
          <h3 className="font-display mt-0.5 text-[1.25rem] font-semibold text-[#16181d]">{app.institutionName}</h3>
          <p className="text-[13px] text-[#6e7178]">
            {KIND_LABELS[app.kind]} · {app.requestMode === "claim_existing" ? "Existing listing claim" : "New listing request"}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${STATUS_BADGE[app.status] ?? "bg-black/[0.06]"}`}>
          {REGISTRATION_STATUS_LABEL[app.status]}
        </span>
      </div>

      {app.adminNote && (
        <div className="rounded-[12px] border border-[#b88c3e]/30 bg-[#fdf8ee] p-4 text-[13.5px] text-[#5c4519]">
          <p className="font-semibold">Administrator note</p>
          <p className="mt-1 whitespace-pre-wrap">{app.adminNote}</p>
        </div>
      )}

      {app.status === "approved" && (
        <div className="rounded-[12px] border border-[#1d8a4e]/25 bg-[#1d8a4e]/[0.08] p-4 text-[13.5px] text-[#1a7a45] flex flex-wrap items-center justify-between gap-3">
          <span>Your institution account is approved and active. Sign in with the email and password you created.</span>
          <Link href="/institution" className="btn btn-primary">Open Institution Dashboard →</Link>
        </div>
      )}

      {canEdit && (
        <div className="space-y-3 border-t border-black/[0.07] pt-4">
          <p className="text-[13px] font-medium text-[#16181d]">
            {app.status === "more_info_required"
              ? "Provide the additional details requested above and resubmit:"
              : "Complete your saved draft and submit when ready:"}
          </p>
          {error && <p role="alert" className="text-[13px] text-[#9b1c1c]">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#16181d]">Official institution email *</label>
              <input type="email" value={officialEmail} onChange={(e) => setOfficialEmail(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#16181d]">Official website</label>
              <input value={website} onChange={(e) => setWebsite(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#16181d]">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="text-[12.5px] font-medium text-[#16181d]">Authorization summary / response *</label>
            <textarea rows={3} value={evidenceSummary} onChange={(e) => setEvidenceSummary(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={() => void submitUpdate(true)} className="btn btn-primary">
              {app.status === "more_info_required" ? "Resubmit for review" : "Submit application"}
            </button>
            <button type="button" onClick={() => void submitUpdate(false)} className="btn btn-secondary">
              Save draft
            </button>
          </div>
        </div>
      )}

      <div className="border-t border-black/[0.07] pt-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Application history</p>
        <ul className="mt-2 space-y-1.5 text-[12.5px] text-[#424245]">
          {app.history.map((h, idx) => (
            <li key={idx} className="flex flex-wrap justify-between gap-2">
              <span>
                <strong>{REGISTRATION_STATUS_LABEL[h.status]}</strong> · {h.note}
              </span>
              <span className="text-[#86868b]">{new Date(h.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
