"use client";
// Student jobs, internships, part-time & fellowship board with live search,
// role-type / work-mode filtering, browser-saved jobs, and a clean Quick Apply sheet.
import Link from "@/shims/next-link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { EASE } from "@/components/motion";
import { formatDate, isPreviewJob, safeHttpUrl, sanitizeHtml } from "@/lib/site";
import { sendRequest, sentMessage } from "@/lib/api";

export type JobItem = {
  id: number;
  slug: string;
  title: string;
  organization: string | null;
  jobType: string | null;
  workMode: string | null;
  location: string | null;
  stipend: string | null;
  category: string | null;
  deadline: string | null;
  description: string | null;
  content: string | null;
  createdAt: string | null;
  sponsored?: boolean;
  isSample?: boolean;
  applyUrl?: string;
  applyEmail?: string;
  experience?: string;
  checked?: string;
};

const TYPES = ["All", "Internship", "Part-Time", "Full-Time", "Fellowship", "Contract"] as const;
const MODES = ["All", "Hybrid", "On-site", "Remote"] as const;
const SAVED_JOBS_KEY = "saras:saved-jobs:v1";

export function JobsClient({ jobs }: { jobs: JobItem[] }) {
  const [query, setQuery] = useState("");
  const [jobType, setJobType] = useState<string>("All");
  const [workMode, setWorkMode] = useState<string>("All");
  const [onlySaved, setOnlySaved] = useState(false);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [active, setActive] = useState<JobItem | null>(null);

  const [applyStatus, setApplyStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [applyError, setApplyError] = useState<string | null>(null);
  const [sent, setSent] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_JOBS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedIds(parsed.map(Number).filter(Number.isFinite));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [active]);

  const toggleSave = (id: number) => {
    const next = savedIds.includes(id) ? savedIds.filter((x) => x !== id) : [...savedIds, id];
    setSavedIds(next);
    try {
      localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      if (onlySaved && !savedIds.includes(j.id)) return false;
      if (jobType !== "All" && (j.jobType ?? "Full-Time") !== jobType) return false;
      if (workMode !== "All" && (j.workMode ?? "On-site") !== workMode) return false;
      if (q) {
        const hay = `${j.title} ${j.organization ?? ""} ${j.location ?? ""} ${j.category ?? ""} ${j.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, query, jobType, workMode, onlySaved, savedIds]);

  const submitApplication = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!active) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const portfolio = String(fd.get("portfolio") ?? "").trim();
    const note = String(fd.get("message") ?? "").trim();
    const college = String(fd.get("college") ?? "").trim();

    setApplyStatus("sending");
    setApplyError(null);
    try {
      const reference = await sendRequest({
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          subject: `Job application: ${active.title} at ${active.organization ?? "SARAS"}`,
          message: [
            college ? `College / Programme: ${college}` : "",
            portfolio ? `CV / Portfolio / LinkedIn: ${portfolio}` : "",
            note,
          ]
            .filter(Boolean)
            .join("\n\n"),
          organizationName: active.organization ?? undefined,
          kind: "job",
          website_hp: fd.get("website_hp"),
          consent: fd.get("consent") === "on",
      });
      setSent(sentMessage(reference));
      setApplyStatus("ok");
      form.reset();
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : "Could not submit application.");
      setApplyStatus("error");
    }
  };

  const input =
    "w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] text-[#16181d] outline-none transition-colors placeholder:text-[#86868b] focus:border-[#1f3a93] focus:bg-white";

  return (
    <div className="space-y-7">
      {/* Calm filter bar */}
      <div className="space-y-4 rounded-[20px] border border-black/[0.07] bg-white p-4 md:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-md">
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search role, company, skill or city…"
              aria-label="Search student jobs"
              className="h-10 w-full rounded-[10px] bg-[#f5f4f0] pl-10 pr-3 text-[13.5px] text-[#16181d] outline-none placeholder:text-[#6e7178] focus:bg-white focus:ring-2 focus:ring-[#1f3a93]/35"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {MODES.map((m) => (
              <button key={m} type="button" onClick={() => setWorkMode(m)} className="chip" data-active={workMode === m}>
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className="chip"
              data-active={onlySaved}
            >
              Saved ({savedIds.length})
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3.5">
          <div className="tab-bar">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setJobType(t)}
                className="tab-pill !px-3.5 !py-1.5 !text-[12.5px]"
                data-active={jobType === t}
              >
                {jobType === t && (
                  <motion.span
                    layoutId="jobs-type-pill"
                    className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {t}
              </button>
            ))}
          </div>
          <p className="text-[12.5px] text-[#6e7178] tabular-nums">
            Showing <strong className="font-semibold text-[#16181d]">{filtered.length}</strong> of {jobs.length} roles
          </p>
        </div>
      </div>

      {/* Role list */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-black/[0.07] bg-white px-6 py-14 text-center">
          <p className="text-[16px] font-semibold text-[#16181d]">No matching roles</p>
          <p className="mt-1 text-[14px] text-[#6e7178]">Try resetting a filter to see all student opportunities.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setJobType("All");
              setWorkMode("All");
              setOnlySaved(false);
            }}
            className="btn btn-secondary mt-5"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[20px] border border-black/[0.07] bg-white">
          {filtered.map((job) => {
            const isSaved = savedIds.includes(job.id);
            return (
              <li
                key={job.id}
                className="group flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-[#fbfbfa] md:flex-row md:items-center md:px-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#6e7178]">
                    <span className="font-semibold text-[#16181d]">{job.organization ?? "SARAS"}</span>
                    {job.category && (
                      <>
                        <span className="text-[#d2d2d7]">·</span>
                        <span>{job.category}</span>
                      </>
                    )}
                    {job.location && (
                      <>
                        <span className="text-[#d2d2d7]">·</span>
                        <span>{job.location}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setApplyStatus("idle");
                      setApplyError(null);
                      setActive(job);
                    }}
                    className="mt-1 text-left text-[17px] font-semibold tracking-[-0.015em] text-[#16181d] transition-colors hover:text-[#1f3a93]"
                  >
                    {job.title}
                  </button>
                  {job.description && (
                    <p className="mt-1 line-clamp-2 max-w-2xl text-[13.5px] leading-relaxed text-[#6e7178]">
                      {job.description}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {job.sponsored && (
                      <span className="rounded-full bg-[#b88c3e]/16 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8b6829]">
                        Sponsored
                      </span>
                    )}
                    {isPreviewJob(job) && (
                      <span className="rounded-full bg-[#b88c3e]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#8b6829]">
                        Sample preview
                      </span>
                    )}
                    {job.jobType && (
                      <span className="rounded-full bg-[#f5f4f0] px-2.5 py-0.5 text-[11px] font-medium text-[#16181d]">
                        {job.jobType}
                      </span>
                    )}
                    {job.workMode && (
                      <span className="rounded-full bg-black/[0.045] px-2.5 py-0.5 text-[11px] font-medium text-[#424245]">
                        {job.workMode}
                      </span>
                    )}
                    {job.stipend && (
                      <span className="rounded-full bg-[#1f3a93]/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#18307a] tabular-nums">
                        {job.stipend}
                      </span>
                    )}
                    {job.deadline && (
                      <span className="ml-1 text-[11.5px] text-[#86868b]">
                        Apply by {formatDate(job.deadline) || job.deadline}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(job.id)}
                    aria-pressed={isSaved}
                    className={`rounded-full px-3.5 py-2 text-[12.5px] font-medium transition-colors ${
                      isSaved ? "bg-[#16181d] text-white" : "bg-[#f5f4f0] text-[#424245] hover:bg-[#e8e7e2]"
                    }`}
                  >
                    {isSaved ? "Saved" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setApplyStatus("idle");
                      setApplyError(null);
                      setActive(job);
                    }}
                    className="btn btn-primary !min-h-[38px] !px-4 !text-[13px]"
                  >
                    {isPreviewJob(job) ? "View preview" : "View & apply"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Quiet role detail + application sheet */}
      <AnimatePresence>
        {active && (
          <motion.div
            className="fixed inset-0 z-[9995] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={active.title}
            onMouseDown={() => setActive(null)}
          >
            <motion.div
              className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[22px] border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_rgba(0,0,0,0.22)] md:p-8"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.26, ease: EASE }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-black/[0.07] pb-5">
                <div>
                  <p className="text-[12.5px] font-medium text-[#6e7178]">
                    {[active.organization, active.location, active.workMode].filter(Boolean).join(" · ")}
                  </p>
                  <h2 className="font-display mt-1 text-[1.45rem] font-semibold tracking-[-0.024em] text-[#16181d]">
                    {active.title}
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                    {active.sponsored && <span className="rounded-full bg-[#b88c3e]/16 px-2.5 py-0.5 font-semibold text-[#8b6829]">Sponsored</span>}
                    {!isPreviewJob(active) && active.checked && <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 font-medium text-[#424245]">{active.checked}</span>}
                    {active.jobType && <span className="rounded-full bg-[#f5f4f0] px-2.5 py-0.5 font-medium text-[#16181d]">{active.jobType}</span>}
                    {active.experience && active.experience.length <= 40 && <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[#424245]">{active.experience}</span>}
                    {active.stipend && <span className="rounded-full bg-[#1f3a93]/10 px-2.5 py-0.5 font-medium text-[#18307a]">{active.stipend}</span>}
                    {active.deadline && <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[#424245]">Deadline {formatDate(active.deadline) || active.deadline}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label="Close"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f5f4f0] text-[#424245] hover:bg-[#e8e7e2]"
                >
                  ×
                </button>
              </div>

              <div className="py-5">
                {active.content ? (
                  <div className="prose-saras text-[14.5px]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(active.content) }} />
                ) : (
                  <p className="text-[14.5px] leading-relaxed text-[#424245]">{active.description}</p>
                )}
                {active.experience && active.experience.length > 40 && (
                  <>
                    <h3 className="mt-5 text-[16px] font-semibold text-[#16181d]">Who can apply</h3>
                    <p className="mt-1.5 whitespace-pre-line text-[14.5px] leading-relaxed text-[#424245]">{active.experience}</p>
                  </>
                )}
              </div>

              <div className="border-t border-black/[0.07] pt-5">
                <h3 className="text-[16px] font-semibold text-[#16181d]">Quick apply</h3>
                {!isPreviewJob(active) && (safeHttpUrl(active.applyUrl) || active.applyEmail) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {safeHttpUrl(active.applyUrl) && (
                      <a href={safeHttpUrl(active.applyUrl)} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-primary !min-h-[38px] !px-4 !text-[13px]">
                        Apply on employer site ↗
                      </a>
                    )}
                    {active.applyEmail && (
                      <a href={`mailto:${active.applyEmail}?subject=${encodeURIComponent(`Application: ${active.title}`)}`} className="btn btn-outline !min-h-[38px] !px-4 !text-[13px]">
                        Email {active.applyEmail}
                      </a>
                    )}
                  </div>
                )}
                {isPreviewJob(active) ? (
                  <p className="mt-3 rounded-[14px] border border-[#b88c3e]/30 bg-[#fdf8ee] px-4 py-3 text-[13px] leading-relaxed text-[#6d5423]">
                    This is a sample/preview listing shown to illustrate the SARAS format. It is not a live vacancy and is not accepting applications.
                  </p>
                ) : applyStatus === "ok" ? (
                  <div className="mt-4 rounded-[14px] bg-[#1a7a45]/[0.07] px-5 py-6 text-center">
                    <p className="text-[15px] font-semibold text-[#135c33]">Application sent</p>
                    <p className="mt-1 text-[13px] text-[#424245]">
                      {sent}
                    </p>
                    <button type="button" onClick={() => setActive(null)} className="btn btn-primary mt-4 !min-h-[36px] !text-[13px]">
                      Done
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submitApplication} className="mt-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input name="name" required aria-label="Full name" placeholder="Full name" className={input} />
                      <input name="email" type="email" required aria-label="Email address" placeholder="Email address" className={input} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input name="phone" type="tel" aria-label="Phone number (optional)" placeholder="Phone number (optional)" className={input} />
                      <input name="college" aria-label="College and program" placeholder="College & program (e.g. CSIT, 7th sem)" className={input} />
                    </div>
                    <input name="portfolio" aria-label="LinkedIn, GitHub or CV link (optional)" placeholder="LinkedIn, GitHub or CV link (optional)" className={input} />
                    <input name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                    <textarea name="message" required rows={3} aria-label="Cover note" placeholder="A few concise sentences on why this role fits you…" className={input} />
                    <label className="flex items-start gap-2 text-[12px] leading-relaxed text-[#6e7178]">
                      <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f3a93]" />
                      <span>
                        I agree to the{" "}
                        <Link href="/privacy-policy" onClick={() => setActive(null)} className="font-medium text-[#1f3a93] hover:underline">Privacy Policy</Link>{" "}
                        and understand SARAS is a discovery platform, not the employer.
                      </span>
                    </label>
                    {applyError && <p className="text-[13px] text-[#c92a2a]">{applyError}</p>}
                    <div className="flex justify-end gap-2 pt-1">
                      <button type="button" onClick={() => setActive(null)} className="btn btn-secondary">
                        Cancel
                      </button>
                      <button type="submit" disabled={applyStatus === "sending"} className="btn btn-primary disabled:opacity-60">
                        {applyStatus === "sending" ? "Submitting…" : "Submit application"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
