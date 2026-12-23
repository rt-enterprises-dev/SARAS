"use client";
// Persistent student state across the entire app:
//  • Shortlisted colleges & schools (with application status + private notes)
//  • Side-by-side compare tray (up to 3 institutions)
//  • Quiet frosted floating dock when items are queued for comparison
//  • Detail-page action bar (Save, Compare, Request admission info modal)
import Link from "@/shims/next-link";
import { usePathname } from "@/shims/next-navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { EASE } from "@/components/motion";
import { store } from "@/db/store";
import { sendRequest, sentMessage } from "@/lib/api";

export type ApplicationStatus = "Researching" | "Shortlisted" | "Preparing Exam" | "Applied" | "Admitted";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "Researching",
  "Shortlisted",
  "Preparing Exam",
  "Applied",
  "Admitted",
];

export type SavedCollege = {
  slug: string;
  name: string;
  href: string;
  image?: string | null;
  logo?: string | null;
  district?: string | null;
  instituteType?: string | null;
  status: ApplicationStatus;
  note: string;
  savedAt: string;
};

export type CompareEntry = {
  slug: string;
  name: string;
  href: string;
  image?: string | null;
  district?: string | null;
};

export type CollegeSummaryInput = {
  slug: string;
  name: string;
  href: string;
  image?: string | null;
  logo?: string | null;
  district?: string | null;
  instituteType?: string | null;
};

type StudentContextValue = {
  ready: boolean;
  saved: SavedCollege[];
  compare: CompareEntry[];
  isSaved: (slug: string) => boolean;
  isCompared: (slug: string) => boolean;
  toggleSave: (item: CollegeSummaryInput) => void;
  updateSaved: (slug: string, patch: Partial<Pick<SavedCollege, "status" | "note">>) => void;
  removeSaved: (slug: string) => void;
  toggleCompare: (item: CollegeSummaryInput) => void;
  removeCompare: (slug: string) => void;
  clearCompare: () => void;
  toast: string | null;
};

const SAVED_KEY = "saras:shortlist:v1";
const COMPARE_KEY = "saras:compare:v1";
const MAX_COMPARE = 3;

const StudentContext = createContext<StudentContextValue | null>(null);

export function StudentProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<SavedCollege[]>([]);
  const [compare, setCompare] = useState<CompareEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const flash = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    try {
      const rawSaved = localStorage.getItem(SAVED_KEY);
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved);
        if (Array.isArray(parsed)) setSaved(parsed as SavedCollege[]);
      }
      const rawCompare = localStorage.getItem(COMPARE_KEY);
      if (rawCompare) {
        const parsed = JSON.parse(rawCompare);
        if (Array.isArray(parsed)) setCompare((parsed as CompareEntry[]).filter((entry) => store.institutions.some((i) => i.slug === entry.slug && i.levels.includes("College"))).slice(0, MAX_COMPARE));
      }
    } catch {
      /* ignore private-mode storage failures */
    } finally {
      setReady(true);
    }
  }, []);

  const persistSaved = useCallback((next: SavedCollege[]) => {
    setSaved(next);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const persistCompare = useCallback((next: CompareEntry[]) => {
    setCompare(next);
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const savedSet = useMemo(() => new Set(saved.map((x) => x.slug)), [saved]);
  const compareSet = useMemo(() => new Set(compare.map((x) => x.slug)), [compare]);

  const isSaved = useCallback((slug: string) => savedSet.has(slug), [savedSet]);
  const isCompared = useCallback((slug: string) => compareSet.has(slug), [compareSet]);

  const toggleSave = useCallback(
    (item: CollegeSummaryInput) => {
      if (savedSet.has(item.slug)) {
        persistSaved(saved.filter((x) => x.slug !== item.slug));
        flash("Removed from your shortlist");
      } else {
        const entry: SavedCollege = {
          slug: item.slug,
          name: item.name,
          href: item.href,
          image: item.image ?? null,
          logo: item.logo ?? null,
          district: item.district ?? null,
          instituteType: item.instituteType ?? null,
          status: "Shortlisted",
          note: "",
          savedAt: new Date().toISOString(),
        };
        persistSaved([entry, ...saved]);
        flash(`Saved ${item.name}`);
      }
    },
    [saved, savedSet, persistSaved, flash],
  );

  const updateSaved = useCallback(
    (slug: string, patch: Partial<Pick<SavedCollege, "status" | "note">>) => {
      persistSaved(saved.map((x) => (x.slug === slug ? { ...x, ...patch } : x)));
    },
    [saved, persistSaved],
  );

  const removeSaved = useCallback(
    (slug: string) => {
      persistSaved(saved.filter((x) => x.slug !== slug));
    },
    [saved, persistSaved],
  );

  const toggleCompare = useCallback(
    (item: CollegeSummaryInput) => {
      if (!store.institutions.some((i) => i.slug === item.slug && i.levels.includes("College"))) {
        flash("College comparison is available for college listings only.");
        return;
      }
      if (compareSet.has(item.slug)) {
        persistCompare(compare.filter((x) => x.slug !== item.slug));
        flash("Removed from compare");
        return;
      }
      if (compare.length >= MAX_COMPARE) {
        flash(`You can compare up to ${MAX_COMPARE} colleges at once`);
        return;
      }
      persistCompare([
        ...compare,
        { slug: item.slug, name: item.name, href: item.href, image: item.image ?? null, district: item.district ?? null },
      ]);
      flash(`Added ${item.name} to compare`);
    },
    [compare, compareSet, persistCompare, flash],
  );

  const removeCompare = useCallback(
    (slug: string) => {
      persistCompare(compare.filter((x) => x.slug !== slug));
    },
    [compare, persistCompare],
  );

  const clearCompare = useCallback(() => {
    persistCompare([]);
  }, [persistCompare]);

  const value = useMemo<StudentContextValue>(
    () => ({
      ready,
      saved,
      compare,
      isSaved,
      isCompared,
      toggleSave,
      updateSaved,
      removeSaved,
      toggleCompare,
      removeCompare,
      clearCompare,
      toast,
    }),
    [ready, saved, compare, isSaved, isCompared, toggleSave, updateSaved, removeSaved, toggleCompare, removeCompare, clearCompare, toast],
  );

  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used inside StudentProvider");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Header bookmark link with live badge                                 */
/* ------------------------------------------------------------------ */
export function HeaderSavedButton() {
  const { ready, saved } = useStudent();
  const pathname = usePathname();
  const active = pathname === "/shortlist";
  return (
    <Link
      href="/shortlist"
      aria-label={`Saved shortlist (${ready ? saved.length : 0})`}
      title="My shortlist"
      className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-black/[0.05] ${
        active ? "text-[#1f3a93]" : "text-[#424245]"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill={active || (ready && saved.length > 0) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.7l-6.5-3.9-6.5 3.9V5.5a1 1 0 0 1 1-1Z" />
      </svg>
      {ready && saved.length > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1f3a93] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
          {saved.length}
        </span>
      )}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Subtle top-right action pills on college & school cards              */
/* ------------------------------------------------------------------ */
export function CardQuickActions({ item, allowCompare = true }: { item: CollegeSummaryInput; allowCompare?: boolean }) {
  const { ready, isSaved, isCompared, toggleSave, toggleCompare } = useStudent();
  const saved = ready && isSaved(item.slug);
  const compared = ready && isCompared(item.slug);

  return (
    <div
      className={`absolute right-3 top-3 z-10 flex items-center gap-1.5 transition-opacity duration-300 ${
        saved || compared ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover/card:opacity-100 md:focus-within:opacity-100"
      }`}
    >
      {allowCompare && <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleCompare(item);
        }}
        aria-label={compared ? `Remove ${item.name} from compare` : `Add ${item.name} to compare`}
        aria-pressed={compared}
        title={compared ? "In compare tray" : "Compare"}
        className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all ${
          compared
            ? "bg-[#1d1d1f] text-white shadow-sm"
            : "bg-white/88 text-[#1d1d1f] shadow-[0_2px_10px_rgba(0,0,0,0.12)] hover:bg-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {compared ? <path d="m5 12.5 4.2 4.2L19 7" /> : <path d="M8 7h11m-3-3 3 3-3 3M16 17H5m3-3-3 3 3 3" />}
        </svg>
      </button>}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleSave(item);
        }}
        aria-label={saved ? `Remove ${item.name} from shortlist` : `Save ${item.name} to shortlist`}
        aria-pressed={saved}
        title={saved ? "Saved to shortlist" : "Save"}
        className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all ${
          saved
            ? "bg-[#1f3a93] text-white shadow-sm"
            : "bg-white/88 text-[#1d1d1f] shadow-[0_2px_10px_rgba(0,0,0,0.12)] hover:bg-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.7l-6.5-3.9-6.5 3.9V5.5a1 1 0 0 1 1-1Z" />
        </svg>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detail page actions + admission info modal                           */
/* ------------------------------------------------------------------ */
export function DetailActionBar({
  item,
  degreeTitles = [],
}: {
  item: CollegeSummaryInput;
  degreeTitles?: string[];
}) {
  const { ready, isSaved, isCompared, toggleSave, toggleCompare } = useStudent();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState("");

  const saved = ready && isSaved(item.slug);
  const compared = ready && isCompared(item.slug);
  const canCompare = store.institutions.some((i) => i.slug === item.slug && i.levels.includes("College")) && !item.href.startsWith("/schools/");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const submitEnquiry = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const chosenProgram = String(fd.get("program") ?? "").trim();
    const note = String(fd.get("message") ?? "").trim();
    setStatus("sending");
    setError(null);
    try {
      const reference = await sendRequest({
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          subject: `Admission enquiry: ${item.name}${chosenProgram ? ` (${chosenProgram})` : ""}`,
          message: note || `Please share updated fee structure, scholarship criteria, and admission deadlines for ${item.name}.`,
          organizationName: item.name,
          kind: "institution",
          institutionSlug: item.slug,
          website_hp: fd.get("website_hp"),
          consent: fd.get("consent") === "on",
      });
      setSent(sentMessage(reference));
      setStatus("ok");
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send enquiry.");
      setStatus("error");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setError(null);
            setOpen(true);
          }}
          className="btn btn-primary"
        >
          Request info
        </button>
        <button
          type="button"
          onClick={() => toggleSave(item)}
          aria-pressed={saved}
          className={`btn ${saved ? "!bg-[#1d1d1f] !text-white" : "btn-secondary"}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.7l-6.5-3.9-6.5 3.9V5.5a1 1 0 0 1 1-1Z" />
          </svg>
          {saved ? "Saved" : "Save"}
        </button>
        {canCompare && <button
          type="button"
          onClick={() => toggleCompare(item)}
          aria-pressed={compared}
          className={`btn ${compared ? "!bg-[#1f3a93]/12 !text-[#18307a]" : "btn-secondary"}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {compared ? <path d="m5 12.5 4.2 4.2L19 7" /> : <path d="M8 7h11m-3-3 3 3-3 3M16 17H5m3-3-3 3 3 3" />}
          </svg>
          {compared ? "Comparing" : "Compare"}
        </button>}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[9995] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Request information from ${item.name}`}
            onMouseDown={() => setOpen(false)}
          >
            <motion.div
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[22px] border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_rgba(0,0,0,0.22)] md:p-7"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.28, ease: EASE }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[12px] font-medium text-[#86868b]">Admission enquiry</p>
                  <h3 className="font-display mt-0.5 text-[21px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                    {item.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              {status === "ok" ? (
                <div className="py-10 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1d8a4e]/10 text-[#1a7a45]">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 13 4 4L19 7" />
                    </svg>
                  </span>
                  <p className="mt-4 text-[17px] font-semibold text-[#1d1d1f]">Enquiry received</p>
                  <p className="mx-auto mt-1.5 max-w-sm text-[14px] text-[#86868b]">
                    {sent} SARAS is an education discovery platform and does not provide counselling; please also confirm official fees and dates directly with the institution.
                  </p>
                  <button type="button" onClick={() => setOpen(false)} className="btn btn-primary mt-6">
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={submitEnquiry} className="mt-5 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      name="name"
                      required
                      aria-label="Full name"
                      placeholder="Full name"
                      className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                    />
                    <input
                      name="email"
                      type="email"
                      required
                      aria-label="Email address"
                      placeholder="Email address"
                      className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      name="phone"
                      type="tel"
                      aria-label="Phone number (optional)"
                      placeholder="Phone number (optional)"
                      className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                    />
                    {degreeTitles.length > 0 ? (
                      <select
                        name="program"
                        aria-label="Programme of interest"
                        defaultValue={degreeTitles[0]}
                        className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] text-[#1d1d1f] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                      >
                        {degreeTitles.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        <option value="General enquiry">Other / Undecided</option>
                      </select>
                    ) : (
                      <input
                        name="program"
                        aria-label="Programme of interest"
                        placeholder="Programme of interest"
                        className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                      />
                    )}
                  </div>
                  <input name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                  <textarea
                    name="message"
                    rows={3}
                    aria-label="Your question"
                    placeholder="Ask about fees, scholarships, hostel, or entrance dates…"
                    className="w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white"
                  />
                  <label className="flex items-start gap-2 text-[12px] leading-relaxed text-[#6e7178]">
                    <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f3a93]" />
                    <span>
                      I agree to the{" "}
                      <Link href="/privacy-policy" onClick={() => setOpen(false)} className="font-medium text-[#1f3a93] hover:underline">Privacy Policy</Link>{" "}
                      and understand SARAS is a discovery platform, not an admissions office.
                    </span>
                  </label>
                  {error && <p className="text-[13px] text-[#d70015]">{error}</p>}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">
                      Cancel
                    </button>
                    <button type="submit" disabled={status === "sending"} className="btn btn-primary disabled:opacity-60">
                      {status === "sending" ? "Sending…" : "Send enquiry"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Floating bottom compare dock + quiet status toast                    */
/* ------------------------------------------------------------------ */
export function CompareDock() {
  const { ready, compare, removeCompare, clearCompare, toast } = useStudent();
  const pathname = usePathname();
  const showDock = ready && compare.length > 0 && pathname !== "/compare";
  const href = `/compare?slugs=${compare.map((c) => encodeURIComponent(c.slug)).join(",")}`;

  return (
    <>
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: EASE }}
            role="status"
            aria-live="polite"
            className={`fixed left-1/2 z-[120] -translate-x-1/2 rounded-full bg-[#1d1d1f]/92 px-4 py-2 text-[13px] font-medium text-white shadow-[0_10px_30px_rgba(0,0,0,0.2)] backdrop-blur-xl ${
              showDock ? "bottom-20" : "bottom-6"
            }`}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDock && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="fixed bottom-4 left-1/2 z-[110] flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-full border border-white/12 bg-[#1d1d1f]/90 py-2 pl-4 pr-2 text-white shadow-[0_18px_48px_rgba(0,0,0,0.28)] backdrop-blur-xl"
          >
            <div className="flex min-w-0 items-center gap-2 overflow-hidden">
              <span className="shrink-0 text-[12px] font-semibold text-white/60 tabular-nums">
                {compare.length}/{MAX_COMPARE}
              </span>
              <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {compare.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => removeCompare(c.slug)}
                    title={`Remove ${c.name}`}
                    className="inline-flex max-w-[135px] shrink-0 items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[12px] font-medium text-white transition-colors hover:bg-white/20"
                  >
                    <span className="truncate">{c.name.split(" ")[0]}</span>
                    <span className="text-white/60" aria-hidden>
                      ×
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={clearCompare}
                className="rounded-full px-2.5 py-1.5 text-[12px] text-white/65 transition-colors hover:text-white"
              >
                Clear
              </button>
              <Link
                href={href}
                className="rounded-full bg-[#1f3a93] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#2a4bb3]"
              >
                Compare
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Saves a degree or programme next to the saved colleges. */
export function SaveCourseButton({ slug, title, href }: { slug: string; title: string; href: string }) {
  const { isSaved, toggleSave } = useStudent();
  const key = `course:${slug}`;
  const on = isSaved(key);
  return (
    <button type="button" aria-pressed={on} onClick={() => toggleSave({ slug: key, name: title, href, instituteType: "Course" })} className="btn btn-secondary">
      {on ? "Saved" : "Save course"}
    </button>
  );
}
