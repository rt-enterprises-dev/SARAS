/* eslint-disable @next/next/no-img-element */
// Unified Institution Account Portal (/institution):
//  • Sign in with approved credentials or activate a single-use invitation code.
//  • Manage the institution's own profile, structured courses, admissions, scholarships,
//    facilities, logo, cover banner and gallery within the assigned subscription plan.
//  • Save local drafts at any time and submit updates to the Super Admin review queue.
//  • View profile completion checklist, review feedback, subscription history, colleagues,
//    account password settings and direct support.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "@/shims/next-link";
import {
  VERIFICATION_LABEL,
  activateInstitutionAccount,
  accountsForInstitution,
  addEnquiry,
  changeInstitutionPassword,
  computeSubscriptionStatus,
  getInstitutionSession,
  getSubscriptionPlan,
  institutionLogin,
  institutionLogout,
  institutionPlanLimits,
  listProfileSubmissions,
  loadData,
  saveInstitutionProfileChanges,
  subscribeAdmin,
  subscriptionFor,
  subscriptionHistoryFor,
  subscriptionRemainingDays,
  type InstitutionSession,
} from "@/lib/admin-store";
import { SarasMark } from "@/components/saras-logo";
import { InstitutionGallery } from "@/components/institution-gallery";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { ImageField } from "@/components/admin/ui";
import { ProfileHeaderPreview } from "@/components/admin/ProfileHeaderPreview";
import type { GalleryImage } from "@/lib/admin-types";

type CourseRow = { name: string; duration: string; fee: string };

type ProfileDraft = {
  name: string;
  description: string;
  website: string;
  email: string;
  phones: string;
  address: string;
  admissionNote: string;
  scholarships: string;
  facilities: string;
  accreditation: string;
  socialFacebook: string;
  socialInstagram: string;
  socialLinkedin: string;
  courses: CourseRow[];
  logo: string | null;
  logoSize: "small" | "medium" | "large";
  logoPosition: "bottom-left" | "top-left";
  bannerImage: string | null;
  bannerAlt: string;
  gallery: GalleryImage[];
};

type DashboardTab =
  | "editor"
  | "courses"
  | "completion"
  | "submissions"
  | "subscription"
  | "settings"
  | "support";

const DRAFT_STORAGE_PREFIX = "saras:inst:draft:v1:";

function buildCompletionItems(draft: ProfileDraft) {
  return [
    { id: "name", label: "Official institution name", done: draft.name.trim().length > 2, tab: "editor" as DashboardTab },
    { id: "desc", label: "About the institution (40+ characters)", done: draft.description.trim().length >= 40, tab: "editor" as DashboardTab },
    { id: "web", label: "Official website (https://)", done: Boolean(draft.website.trim()), tab: "editor" as DashboardTab },
    { id: "email", label: "Official contact email", done: Boolean(draft.email.trim()), tab: "editor" as DashboardTab },
    { id: "phone", label: "Verified phone number", done: draft.phones.trim().length >= 6, tab: "editor" as DashboardTab },
    { id: "addr", label: "Campus street address", done: draft.address.trim().length >= 5, tab: "editor" as DashboardTab },
    { id: "courses", label: "Academic courses / programmes listed", done: draft.courses.some((c) => c.name.trim().length > 0), tab: "courses" as DashboardTab },
    { id: "fac", label: "Campus facilities listed", done: draft.facilities.trim().length >= 5, tab: "editor" as DashboardTab },
    { id: "logo", label: "Official institution logo uploaded", done: Boolean(draft.logo), tab: "editor" as DashboardTab },
    { id: "media", label: "Cover banner or campus gallery photo", done: Boolean(draft.bannerImage) || draft.gallery.length > 0, tab: "editor" as DashboardTab },
  ];
}

export default function InstitutionPage({ token }: { token?: string }) {
  const [session, setSession] = useState<InstitutionSession | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"login" | "activate">(token ? "activate" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tokenValue, setTokenValue] = useState(token ?? "");
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>("editor");
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [hasSavedLocalDraft, setHasSavedLocalDraft] = useState(false);

  // Account password state
  const [curPw, setCurPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [nextPw2, setNextPw2] = useState("");

  // Support message state
  const [supportSubject, setSupportSubject] = useState("Subscription or profile support");
  const [supportBody, setSupportBody] = useState("");

  useEffect(() => {
    setSession(getInstitutionSession());
    setReady(true);
    const refresh = () => setSession(getInstitutionSession());
    const unsubscribe = subscribeAdmin(refresh);
    window.addEventListener("storage", refresh);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const listing = useMemo(() => {
    if (!session) return null;
    return loadData().listings.find((l) => l.id === session.institutionId) ?? null;
  }, [session, message]);

  useEffect(() => {
    if (!listing || !session) return;
    const baseDraft: ProfileDraft = {
      name: listing.name,
      description: listing.description,
      website: listing.website,
      email: listing.email,
      phones: listing.phones.join(", "),
      address: listing.address,
      admissionNote: listing.admissions,
      scholarships: listing.scholarships,
      facilities: listing.facilities,
      accreditation: listing.accreditation ?? "",
      socialFacebook: listing.socialFacebook ?? "",
      socialInstagram: listing.socialInstagram ?? "",
      socialLinkedin: listing.socialLinkedin ?? "",
      courses: listing.courses.length ? listing.courses.map((c) => ({ ...c })) : [{ name: "", duration: "", fee: "" }],
      logo: listing.logo,
      logoSize: listing.logoSize ?? "large",
      logoPosition: listing.logoPosition ?? "bottom-left",
      bannerImage: listing.bannerImage ?? null,
      bannerAlt: listing.bannerAlt ?? "",
      gallery: listing.gallery ?? [],
    };
    try {
      const savedRaw = localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${session.institutionId}`);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as Partial<ProfileDraft>;
        setDraft({ ...baseDraft, ...parsed, courses: Array.isArray(parsed.courses) && parsed.courses.length ? parsed.courses : baseDraft.courses });
        setHasSavedLocalDraft(true);
        return;
      }
    } catch {
      /* ignore local draft errors */
    }
    setDraft(baseDraft);
    setHasSavedLocalDraft(false);
  }, [listing?.id, listing?.updatedAt, session?.institutionId]);

  if (!ready) {
    return <div className="container py-20 text-center text-[14px] text-[#6e7178]">Loading your account…</div>;
  }

  if (!session) {
    return (
      <section className="flex min-h-[80vh] items-center justify-center bg-[#f5f4f0] px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center"><SarasMark size={40} /></div>
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.4)] md:p-8">
            <h1 className="font-display text-[1.5rem] font-semibold tracking-[-0.025em] text-[#16181d]">
              {mode === "login" ? "Institution sign in" : "Activate your institution account"}
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">
              {mode === "login"
                ? "Manage your college, school or university profile, courses, gallery and subscription."
                : "Paste the single-use invitation code sent by SARAS and choose a strong password."}
            </p>
            {message && (
              <p className={`mt-4 rounded-[10px] px-3 py-2 text-[13px] ${message.kind === "error" ? "bg-[#9b1c1c]/10 text-[#9b1c1c]" : "bg-[#1d8a4e]/10 text-[#1a7a45]"}`}>
                {message.text}
              </p>
            )}
            {mode === "login" ? (
              <form
                className="mt-6 grid gap-3"
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  setMessage(null);
                  const res = await institutionLogin(email, password);
                  if (!res.ok) { setMessage({ kind: "error", text: res.error ?? "Could not sign in." }); return; }
                  setSession(getInstitutionSession());
                  setMessage({ kind: "success", text: "Signed in." });
                }}
              >
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Official email address" className="w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
                <button type="submit" className="btn btn-primary w-full">Sign in</button>
                <button type="button" onClick={() => { setMode("activate"); setMessage(null); }} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">
                  I have an invitation code
                </button>
              </form>
            ) : (
              <form
                className="mt-6 grid gap-3"
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  setMessage(null);
                  const res = await activateInstitutionAccount(tokenValue.trim(), password);
                  if (!res.ok) { setMessage({ kind: "error", text: res.error ?? "Could not activate the account." }); return; }
                  setSession(getInstitutionSession());
                  setMessage({ kind: "success", text: "Account activated. Welcome to SARAS." });
                }}
              >
                <input required value={tokenValue} onChange={(e) => setTokenValue(e.target.value)} placeholder="Invitation code" className="w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a password (12+ characters)" className="w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
                <button type="submit" className="btn btn-primary w-full">Activate account</button>
                <button type="button" onClick={() => { setMode("login"); setMessage(null); }} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">
                  Back to sign in
                </button>
              </form>
            )}
          </div>
          <p className="mt-5 text-center text-[12.5px] leading-relaxed text-[#6e7178]">
            Don&apos;t have an account yet?{" "}
            <Link href="/register-institution" className="font-medium text-[#1f3a93] hover:underline">
              Register your institution
            </Link>{" "}
            ·{" "}
            <Link href="/register-institution?tab=status" className="font-medium text-[#1f3a93] hover:underline">
              Check status
            </Link>{" "}
            ·{" "}
            <Link href="/" className="font-medium text-[#1f3a93] hover:underline">
              Public site
            </Link>
          </p>
        </div>
      </section>
    );
  }

  const sub = subscriptionFor(session.institutionId);
  const status = sub ? computeSubscriptionStatus(sub) : "expired";
  const remaining = subscriptionRemainingDays(sub);
  const limits = institutionPlanLimits(session.institutionId);
  const activePlan = limits.planId ? getSubscriptionPlan(limits.planId) : getSubscriptionPlan("standard");
  const submissions = listProfileSubmissions().filter((s) => s.institutionId === session.institutionId);
  const teammates = accountsForInstitution(session.institutionId);
  const completionItems = draft ? buildCompletionItems(draft) : [];
  const score = completionItems.length
    ? Math.round((completionItems.filter((c) => c.done).length / completionItems.length) * 100)
    : 0;

  const saveLocalDraft = () => {
    if (!draft) return;
    try {
      localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${session.institutionId}`, JSON.stringify(draft));
      setHasSavedLocalDraft(true);
      setMessage({ kind: "success", text: "Draft saved privately in this workspace. Submit for approval when ready." });
    } catch {
      setMessage({ kind: "error", text: "Browser storage is full. Reduce uploaded photo sizes and try again." });
    }
  };

  const discardLocalDraft = () => {
    try {
      localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${session.institutionId}`);
    } catch {
      /* ignore */
    }
    setHasSavedLocalDraft(false);
    setMessage({ kind: "success", text: "Saved local draft cleared; reverted to current profile values." });
  };

  const submitForApproval = (e?: FormEvent) => {
    e?.preventDefault();
    if (!draft) return;
    setMessage(null);
    const cleanCourses = draft.courses
      .map((c) => ({ name: c.name.trim(), duration: c.duration.trim(), fee: c.fee.trim() }))
      .filter((c) => c.name.length > 0);
    const res = saveInstitutionProfileChanges(session.institutionId, {
      name: draft.name,
      description: draft.description,
      website: draft.website.trim(),
      email: draft.email.trim(),
      phones: draft.phones.split(",").map((p) => p.trim()).filter(Boolean),
      address: draft.address,
      admissions: draft.admissionNote,
      scholarships: draft.scholarships,
      facilities: draft.facilities,
      accreditation: draft.accreditation,
      socialFacebook: draft.socialFacebook.trim(),
      socialInstagram: draft.socialInstagram.trim(),
      socialLinkedin: draft.socialLinkedin.trim(),
      courses: cleanCourses,
      logo: draft.logo,
      logoSize: draft.logoSize,
      logoPosition: draft.logoPosition,
      bannerImage: draft.bannerImage,
      bannerAlt: draft.bannerAlt,
      gallery: draft.gallery,
    });
    if (res.ok) {
      try {
        localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${session.institutionId}`);
      } catch {
        /* ignore */
      }
      setHasSavedLocalDraft(false);
      setMessage({ kind: "success", text: "Submitted for administrator approval." });
    } else {
      setMessage({ kind: "error", text: res.error ?? "Could not submit the changes." });
    }
  };

  const inputCls =
    "w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3 py-2.5 text-[14px] text-[#16181d] outline-none focus:border-[#1f3a93] focus:bg-white";

  const navTabs: { id: DashboardTab; label: string }[] = [
    { id: "editor", label: "Profile, Media & Contact" },
    { id: "courses", label: `Courses & Programmes (${draft?.courses.filter((c) => c.name.trim()).length ?? 0})` },
    { id: "completion", label: `Profile Completion (${score}%)` },
    { id: "submissions", label: `Review Status (${submissions.length})` },
    { id: "subscription", label: "Subscription & Plan" },
    { id: "settings", label: "Account Settings" },
    { id: "support", label: "Help & Support" },
  ];

  return (
    <section className="min-h-[80vh] bg-[#f5f4f0] py-10">
      <div className="container space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Institution dashboard</p>
            <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.025em] text-[#16181d]">
              {listing?.name ?? "Your institution"}
            </h1>
            <p className="mt-1 text-[13px] text-[#6e7178]">
              Signed in as {session.email} · Verification:{" "}
              <strong>{listing ? VERIFICATION_LABEL[listing.verification.status] : "Unverified"}</strong> · Profile:{" "}
              <strong>{listing?.status ?? "draft"}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {listing && listing.status === "published" && (
              <Link
                href={`/${listing.kind === "college" ? "colleges" : listing.kind === "university" ? "universities" : "schools"}/${listing.slug}`}
                className="btn btn-secondary"
              >
                View public profile
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                institutionLogout();
                setSession(null);
                setMessage(null);
              }}
              className="btn btn-outline"
            >
              Sign out
            </button>
          </div>
        </div>

        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={`rounded-[12px] px-4 py-3 text-[13.5px] ${
              message.kind === "error" ? "bg-[#9b1c1c]/10 text-[#9b1c1c]" : "bg-[#1d8a4e]/10 text-[#1a7a45]"
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Subscription plan", value: limits.planName },
            { label: "Subscription status", value: status.replace(/_/g, " ") },
            { label: "Days remaining", value: sub ? String(remaining) : "0" },
            { label: "Profile completion", value: `${score}%` },
          ].map((item) => (
            <div key={item.label} className="rounded-[16px] border border-black/[0.08] bg-white p-4">
              <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">{item.label}</p>
              <p className="mt-1.5 text-[18px] font-semibold capitalize tracking-[-0.02em] text-[#16181d]">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Section switcher */}
        <div className="flex flex-wrap gap-1.5 rounded-[14px] border border-black/[0.07] bg-white p-1.5" role="tablist" aria-label="Institution dashboard sections">
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`rounded-[9px] px-3.5 py-2 text-[13px] font-medium transition-colors ${
                activeTab === t.id ? "bg-[#16181d] text-white" : "text-[#424245] hover:bg-[#f5f4f0] hover:text-[#16181d]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "editor" && draft && (
          <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
            <form className="space-y-5" onSubmit={submitForApproval} noValidate>
              <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Institution profile &amp; contact</h2>
                    <p className="mt-0.5 text-[12.5px] text-[#6e7178]">
                      Updates enter the Super Admin review queue. Verification badges and academic scores cannot be self-assigned.
                    </p>
                  </div>
                  {hasSavedLocalDraft && (
                    <span className="rounded-full bg-[#b88c3e]/16 px-2.5 py-1 text-[11.5px] font-medium text-[#7a5b21]">
                      Unsaved draft loaded
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">Institution name</label>
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={`mt-1 ${inputCls}`} />
                </div>

                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">About the institution</label>
                  <textarea rows={4} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={`mt-1 ${inputCls}`} />
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Official website (https://)</label>
                    <input value={draft.website} onChange={(e) => setDraft({ ...draft, website: e.target.value })} placeholder="https://..." className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Official email</label>
                    <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Phone numbers (comma separated)</label>
                    <input value={draft.phones} onChange={(e) => setDraft({ ...draft, phones: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Street address</label>
                    <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Admissions &amp; eligibility</label>
                    <textarea rows={3} value={draft.admissionNote} onChange={(e) => setDraft({ ...draft, admissionNote: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Scholarships &amp; fee waivers</label>
                    <textarea rows={3} value={draft.scholarships} onChange={(e) => setDraft({ ...draft, scholarships: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Facilities (one per line)</label>
                    <textarea rows={3} value={draft.facilities} onChange={(e) => setDraft({ ...draft, facilities: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Accreditation &amp; recognition</label>
                    <textarea rows={3} value={draft.accreditation} onChange={(e) => setDraft({ ...draft, accreditation: e.target.value })} className={`mt-1 ${inputCls}`} />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Facebook (https://)</label>
                    <input value={draft.socialFacebook} onChange={(e) => setDraft({ ...draft, socialFacebook: e.target.value })} placeholder="https://facebook.com/..." className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Instagram (https://)</label>
                    <input value={draft.socialInstagram} onChange={(e) => setDraft({ ...draft, socialInstagram: e.target.value })} placeholder="https://instagram.com/..." className={`mt-1 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">LinkedIn (https://)</label>
                    <input value={draft.socialLinkedin} onChange={(e) => setDraft({ ...draft, socialLinkedin: e.target.value })} placeholder="https://linkedin.com/..." className={`mt-1 ${inputCls}`} />
                  </div>
                </div>
              </div>

              <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 space-y-4">
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Logo, cover banner &amp; photo gallery</h2>
                <p className="text-[12.5px] text-[#6e7178]">
                  Your <strong>{limits.planName}</strong> plan allows up to <strong>{limits.galleryPhotos}</strong> gallery photographs.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ImageField label="Institution logo" value={draft.logo} onChange={(logo) => setDraft((cur) => (cur ? { ...cur, logo } : cur))} />
                  <ImageField label="Cover photograph" value={draft.bannerImage} onChange={(bannerImage) => setDraft((cur) => (cur ? { ...cur, bannerImage } : cur))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Logo size</label>
                    <select value={draft.logoSize} onChange={(e) => setDraft({ ...draft, logoSize: e.target.value as ProfileDraft["logoSize"] })} className={`mt-1 ${inputCls}`}>
                      <option value="small">Small (64 px)</option>
                      <option value="medium">Medium (80 px)</option>
                      <option value="large">Large (104 px)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Logo position</label>
                    <select value={draft.logoPosition} onChange={(e) => setDraft({ ...draft, logoPosition: e.target.value as ProfileDraft["logoPosition"] })} className={`mt-1 ${inputCls}`}>
                      <option value="bottom-left">Overlapping banner, bottom left</option>
                      <option value="top-left">Inside banner, top left</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[12.5px] font-medium text-[#16181d]">Cover alt text</label>
                    <input value={draft.bannerAlt} onChange={(e) => setDraft({ ...draft, bannerAlt: e.target.value })} placeholder="Describe the campus photo" className={`mt-1 ${inputCls}`} />
                  </div>
                </div>
                <ProfileHeaderPreview
                  name={draft.name}
                  logo={draft.logo}
                  bannerImage={draft.bannerImage}
                  logoSize={draft.logoSize}
                  logoPosition={draft.logoPosition}
                  kind={listing?.kind === "university" ? "university" : listing?.kind === "college" ? "college" : "school"}
                />
                <div className="pt-2">
                  <GalleryManager
                    photos={draft.gallery}
                    onChange={(gallery) => setDraft((cur) => (cur ? { ...cur, gallery } : cur))}
                    maxPhotos={limits.galleryPhotos}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-black/[0.07] pt-4">
                  <button type="submit" className="btn btn-primary">Submit changes for approval</button>
                  <button type="button" onClick={saveLocalDraft} className="btn btn-secondary">Save draft</button>
                  {hasSavedLocalDraft && (
                    <button type="button" onClick={discardLocalDraft} className="text-[13px] font-medium text-[#9b1c1c] hover:underline">
                      Discard local draft
                    </button>
                  )}
                </div>
              </div>
            </form>

            <div className="space-y-5">
              <div className="rounded-[18px] border border-black/[0.08] bg-white p-5">
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Your plan</h2>
                {sub ? (
                  <dl className="mt-3 grid gap-2 text-[13px]">
                    <div className="flex justify-between"><dt className="text-[#6e7178]">Plan</dt><dd className="font-medium">{limits.planName}</dd></div>
                    <div className="flex justify-between"><dt className="text-[#6e7178]">Started</dt><dd className="font-medium">{sub.startDate}</dd></div>
                    <div className="flex justify-between"><dt className="text-[#6e7178]">Expires</dt><dd className="font-medium">{sub.expiryDate}</dd></div>
                    <div className="flex justify-between"><dt className="text-[#6e7178]">Days left</dt><dd className="font-medium">{remaining}</dd></div>
                    <div className="flex justify-between"><dt className="text-[#6e7178]">Gallery photos</dt><dd className="font-medium">{draft.gallery.length} of {limits.galleryPhotos}</dd></div>
                  </dl>
                ) : (
                  <p className="mt-2 text-[13px] text-[#6e7178]">Using Standard baseline limits. Contact SARAS to activate Medium or Premium.</p>
                )}
                <button type="button" onClick={() => setActiveTab("subscription")} className="mt-4 inline-block text-[13px] font-medium text-[#1f3a93] hover:underline">
                  View plan benefits &amp; history ›
                </button>
              </div>

              <div className="rounded-[18px] border border-black/[0.08] bg-white p-5">
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Latest review status</h2>
                {submissions.length === 0 ? (
                  <p className="mt-2 text-[13px] text-[#6e7178]">No changes have been submitted yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-[13px]">
                    {submissions.slice(0, 4).map((s) => (
                      <li key={s.id} className="rounded-[10px] border border-black/[0.07] bg-[#fbfbfa] p-3">
                        <p className="font-medium capitalize text-[#16181d]">{s.status.replace(/_/g, " ")}</p>
                        <p className="mt-0.5 text-[12px] text-[#6e7178]">{new Date(s.submittedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</p>
                        {s.adminNote && <p className="mt-1 text-[12.5px] text-[#424245]">Feedback: {s.adminNote}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[18px] border border-black/[0.08] bg-white p-5">
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Authorized staff</h2>
                {teammates.length === 0 ? (
                  <p className="mt-2 text-[13px] text-[#6e7178]">Only your own account is active for this institution.</p>
                ) : (
                  <ul className="mt-3 space-y-1.5 text-[13px] text-[#424245]">
                    {teammates.map((a) => <li key={a.id}>{a.email} · {a.role}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "courses" && draft && (
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Courses &amp; academic programmes</h2>
                <p className="mt-0.5 text-[13px] text-[#6e7178]">
                  Add each programme, duration and published tuition/fee note. Save draft or submit for administrator approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, courses: [...draft.courses, { name: "", duration: "", fee: "" }] })}
                className="btn btn-secondary"
              >
                + Add programme
              </button>
            </div>
            <div className="space-y-3">
              {draft.courses.map((course, idx) => (
                <div key={idx} className="grid gap-3 rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-3.5 sm:grid-cols-[1.4fr_0.8fr_1fr_auto] sm:items-end">
                  <div>
                    <label className="text-[12px] font-medium text-[#16181d]">Programme / stream name</label>
                    <input
                      value={course.name}
                      onChange={(e) => {
                        const next = [...draft.courses];
                        next[idx] = { ...course, name: e.target.value };
                        setDraft({ ...draft, courses: next });
                      }}
                      placeholder="e.g. Bachelor of Business Administration (BBA)"
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#16181d]">Duration</label>
                    <input
                      value={course.duration}
                      onChange={(e) => {
                        const next = [...draft.courses];
                        next[idx] = { ...course, duration: e.target.value };
                        setDraft({ ...draft, courses: next });
                      }}
                      placeholder="e.g. 4 years"
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#16181d]">Tuition / fee note</label>
                    <input
                      value={course.fee}
                      onChange={(e) => {
                        const next = [...draft.courses];
                        next[idx] = { ...course, fee: e.target.value };
                        setDraft({ ...draft, courses: next });
                      }}
                      placeholder="e.g. NPR 6,50,000 total"
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = draft.courses.filter((_, i) => i !== idx);
                      setDraft({ ...draft, courses: next.length ? next : [{ name: "", duration: "", fee: "" }] });
                    }}
                    className="pb-2.5 text-[12.5px] font-medium text-[#9b1c1c] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => submitForApproval()} className="btn btn-primary">Submit changes for approval</button>
              <button type="button" onClick={saveLocalDraft} className="btn btn-secondary">Save draft</button>
            </div>
          </div>
        )}

        {activeTab === "completion" && (
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 space-y-4">
            <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Profile completion checklist ({score}%)</h2>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f5f4f0]">
              <div className="h-full rounded-full bg-[#1f3a93] transition-all" style={{ width: `${score}%` }} />
            </div>
            <ul className="divide-y divide-black/[0.06]">
              {completionItems.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-[13.5px]">
                  <span className="flex items-center gap-2.5">
                    <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${item.done ? "bg-[#1d8a4e]/15 text-[#1a7a45]" : "bg-black/[0.06] text-[#6e7178]"}`}>
                      {item.done ? "✓" : "•"}
                    </span>
                    <span className={item.done ? "text-[#16181d]" : "text-[#6e7178]"}>{item.label}</span>
                  </span>
                  {!item.done && (
                    <button type="button" onClick={() => setActiveTab(item.tab)} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">
                      Complete ›
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeTab === "submissions" && (
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 space-y-4">
            <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Submitted changes &amp; review status</h2>
            {submissions.length === 0 ? (
              <p className="text-[13.5px] text-[#6e7178]">No profile updates have been submitted yet.</p>
            ) : (
              <ul className="space-y-3">
                {submissions.map((s) => (
                  <li key={s.id} className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold capitalize text-[#16181d]">{s.status.replace(/_/g, " ")}</p>
                      <span className="text-[12px] text-[#6e7178]">{new Date(s.submittedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </div>
                    <p className="mt-1 text-[12.5px] text-[#6e7178]">
                      Fields included: {Object.keys(s.changes).join(", ")}
                    </p>
                    {s.adminNote && <p className="mt-2 rounded-[8px] bg-white p-2.5 text-[#16181d]">Administrator feedback: {s.adminNote}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === "subscription" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6">
              <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Plan &amp; entitlements</h2>
              <p className="mt-1 text-[13px] text-[#6e7178]">{activePlan?.description}</p>
              <ul className="mt-4 space-y-2 text-[13.5px] text-[#424245]">
                {(activePlan?.benefits ?? []).map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b88c3e]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-black/[0.07] pt-4 text-[13px]">
                <div><dt className="text-[#6e7178]">Gallery limit</dt><dd className="font-semibold">{limits.galleryPhotos} photos</dd></div>
                <div><dt className="text-[#6e7178]">Featured placement</dt><dd className="font-semibold">{limits.featuredPlacement ? "Included" : "Not included"}</dd></div>
                <div><dt className="text-[#6e7178]">Start date</dt><dd className="font-semibold">{sub?.startDate ?? "Not active"}</dd></div>
                <div><dt className="text-[#6e7178]">Expiry date</dt><dd className="font-semibold">{sub?.expiryDate ?? "Not active"}</dd></div>
              </dl>
            </div>
            <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6">
              <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Subscription &amp; renewal history</h2>
              {subscriptionHistoryFor(session.institutionId).length === 0 ? (
                <p className="mt-2 text-[13.5px] text-[#6e7178]">No subscription changes recorded yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-[13px]">
                  {subscriptionHistoryFor(session.institutionId).map((h) => (
                    <li key={h.id} className="rounded-[10px] border border-black/[0.07] bg-[#fbfbfa] p-3">
                      <p className="font-medium capitalize text-[#16181d]">{h.action.replace(/_/g, " ")} · {h.toPlanId}</p>
                      <p className="mt-0.5 text-[12px] text-[#6e7178]">{h.startDate} to {h.expiryDate} · {h.days} days</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6">
              <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Change your password</h2>
              <form
                className="mt-4 space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (nextPw !== nextPw2) {
                    setMessage({ kind: "error", text: "New passwords do not match." });
                    return;
                  }
                  const r = await changeInstitutionPassword(curPw, nextPw);
                  if (!r.ok) {
                    setMessage({ kind: "error", text: r.error ?? "Could not change password." });
                    return;
                  }
                  setCurPw("");
                  setNextPw("");
                  setNextPw2("");
                  setMessage({ kind: "success", text: "Password updated." });
                }}
              >
                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">Current password</label>
                  <input type="password" required value={curPw} onChange={(e) => setCurPw(e.target.value)} className={`mt-1 ${inputCls}`} />
                </div>
                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">New password (12+ chars)</label>
                  <input type="password" required value={nextPw} onChange={(e) => setNextPw(e.target.value)} className={`mt-1 ${inputCls}`} />
                </div>
                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">Repeat new password</label>
                  <input type="password" required value={nextPw2} onChange={(e) => setNextPw2(e.target.value)} className={`mt-1 ${inputCls}`} />
                </div>
                <button type="submit" className="btn btn-primary">Update password</button>
              </form>
            </div>
            <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6">
              <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Authorized representatives</h2>
              <p className="mt-1 text-[13px] text-[#6e7178]">
                Accounts authorized to manage {listing?.name ?? "this institution"}. Contact SARAS to add or revoke representatives.
              </p>
              <ul className="mt-4 divide-y divide-black/[0.06] text-[13.5px]">
                {teammates.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#16181d]">{a.email}</span>
                    <span className="rounded-full bg-[#f5f4f0] px-2.5 py-0.5 text-[11.5px] capitalize text-[#424245]">{a.role}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {activeTab === "support" && (
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6 max-w-2xl space-y-4">
            <h2 className="font-display text-[17px] font-semibold text-[#16181d]">Contact SARAS administration</h2>
            <p className="text-[13px] text-[#6e7178]">
              Send a message directly to the SARAS Super Admin inbox for verification evidence review, subscription renewals or account help.
            </p>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!supportBody.trim()) {
                  setMessage({ kind: "error", text: "Enter your message before sending." });
                  return;
                }
                const r = addEnquiry({
                  name: `${listing?.name ?? "Institution"} (${session.email})`,
                  email: session.email,
                  phone: listing?.phones[0] ?? "",
                  subject: supportSubject,
                  message: supportBody.trim(),
                  kind: "institution",
                  organizationName: listing?.name,
                  consentAt: new Date().toISOString(),
                });
                if (!r.ok) {
                  setMessage({ kind: "error", text: r.error ?? "Could not send message." });
                  return;
                }
                setSupportBody("");
                setMessage({ kind: "success", text: "Message delivered to the SARAS administrator inbox." });
              }}
            >
              <div>
                <label className="text-[12.5px] font-medium text-[#16181d]">Topic</label>
                <select value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} className={`mt-1 ${inputCls}`}>
                  <option value="Subscription or renewal request">Subscription or renewal request</option>
                  <option value="Institutional verification evidence">Institutional verification evidence</option>
                  <option value="Add or update authorized representative">Add or update authorized representative</option>
                  <option value="Profile or technical support">Profile or technical support</option>
                </select>
              </div>
              <div>
                <label className="text-[12.5px] font-medium text-[#16181d]">Message</label>
                <textarea rows={4} required value={supportBody} onChange={(e) => setSupportBody(e.target.value)} placeholder="Share your request or reference details…" className={`mt-1 ${inputCls}`} />
              </div>
              <button type="submit" className="btn btn-primary">Send to SARAS admin</button>
            </form>
          </div>
        )}

        {listing && (listing.gallery?.length ?? 0) > 0 && (
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 md:p-6">
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">Published photo gallery</h2>
            <p className="mt-1 text-[12.5px] text-[#6e7178]">
              Your {limits.planName} plan includes up to {limits.galleryPhotos} photographs. Add photos above and submit them for administrator review.
            </p>
            <div className="mt-4">
              <InstitutionGallery
                name={listing.name}
                photos={(listing.gallery ?? []).map((g) => ({ id: g.id, url: g.url, caption: g.caption, alt: g.alt, category: g.category }))}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
