"use client";
/* eslint-disable @next/next/no-img-element */
// 4-step serene college & course matchmaker using the published directory.
import Link from "@/shims/next-link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { InstitutionCardCover } from "@/components/institution-logo";
import { EASE } from "@/components/motion";
import { useStudent } from "@/components/student-context";
import { placeLabel } from "@/lib/copy";
import { inferInstitutionKind } from "@/lib/media";
import { imageSrc } from "@/lib/site";
import { catalogueFetch } from "@/lib/catalogue-query";

type DisciplineOption = { id: number; title: string };

type MatchResult = {
  id: number;
  slug: string;
  name: string;
  levels?: string[];
  href: string;
  matchPercent: number;
  district: string | null;
  city: string | null;
  instituteType: string | null;
  isVerified: boolean;
  featuredImg: string | null;
  logo: string | null;
  university: string | null;
  degrees: string[];
  feeHint: string | null;
  verifiedScore: number | null;
  verifiedCriteriaCount: number;
  reasons: string[];
};

const LEVELS = [
  { id: "school", title: "After SEE (+2 / A-Levels)", caption: "Higher secondary schools across Science, Management, Humanities & Law." },
  { id: "bachelor", title: "Bachelor's degree", caption: "Undergraduate programs like BSc CSIT, BIT, BBA, BCA, BHM, BE & MBBS." },
  { id: "master", title: "Master's / MBA", caption: "Postgraduate & executive degrees for career progression." },
];

const LOCATIONS = [
  { id: "valley", title: "Kathmandu Valley", caption: "Kathmandu, Lalitpur and Bhaktapur." },
  { id: "outside", title: "Outside the valley", caption: "Pokhara, Chitwan, Biratnagar, Butwal and beyond." },
  { id: "any", title: "Anywhere in Nepal", caption: "Show the strongest fit regardless of district." },
];

const TYPES = [
  { id: "any", label: "Any type" },
  { id: "Private", label: "Private" },
  { id: "Public", label: "Public" },
  { id: "Community", label: "Community" },
];

const PRIORITIES = [
  { id: "ranked", title: "Audited scores & completeness", caption: "Prioritise institutions with verified 7-criterion scores, then complete profile details." },
  { id: "verified", title: "Verified status first", caption: "Prioritise institutions checked by SARAS and with well-documented profiles." },
  { id: "programs", title: "Widest course variety", caption: "Campuses offering multiple degrees or programmes under one roof." },
  { id: "scholarship", title: "Scholarship opportunities", caption: "Institutions that document fee waivers & aid." },
];

export function MatchClient({ disciplines }: { disciplines: DisciplineOption[] }) {
  const { ready, isSaved, isCompared, toggleSave, toggleCompare } = useStudent();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState("bachelor");
  const [discipline, setDiscipline] = useState<string>(String(disciplines[0]?.id ?? ""));
  const [location, setLocation] = useState("valley");
  const [type, setType] = useState("any");
  const [priority, setPriority] = useState("ranked");
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<MatchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalSteps = 4;
  const runMatch = async (overrides?: { priority?: string }) => {
    setLoading(true);
    setError(null);
    const sp = new URLSearchParams({
      level,
      location,
      type,
      priority: overrides?.priority ?? priority,
    });
    if (level !== "school" && discipline) sp.set("discipline", discipline);
    try {
      const res = await catalogueFetch(`/api/match?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to compute matches right now.");
      const data = (await res.json()) as { matches: MatchResult[] };
      setMatches(data.matches ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to compute matches right now.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setMatches(null);
    setStep(0);
    setError(null);
  };

  if (matches !== null) {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
        <div className="flex flex-col justify-between gap-4 border-b border-black/[0.08] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Your shortlist preview</p>
            <h2 className="font-display mt-1 text-[1.75rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              {matches.length} {level === "school" ? (matches.length === 1 ? "school" : "schools") : matches.length === 1 ? "college" : "colleges"} matched to your answers
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {matches.length >= 2 && (
              <Link
                href={`/compare?slugs=${matches.slice(0, 3).map((m) => encodeURIComponent(m.slug)).join(",")}`}
                className="btn btn-primary !min-h-[38px] !px-4 !text-[13px]"
              >
                Compare {Math.min(3, matches.length)}
              </Link>
            )}
            <button type="button" onClick={reset} className="btn btn-secondary !min-h-[38px] !px-4 !text-[13px]">
              Retake quiz
            </button>
          </div>
        </div>

        {matches.length === 0 ? (
          <div className="mt-8 rounded-[18px] border border-black/[0.08] bg-white px-6 py-14 text-center">
            <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              No matching {level === "school" ? "schools" : "colleges"} in the directory yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#86868b]">
              Try choosing “Anywhere in Nepal” or “Any type” to widen your options, or browse the full directory.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={reset} className="btn btn-primary">
                Adjust answers
              </button>
              <Link href={level === "school" ? "/schools" : "/colleges"} className="btn btn-secondary">
                Browse {level === "school" ? "schools" : "colleges"}
              </Link>
            </div>
          </div>
        ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {matches.map((m, i) => {
            const saved = ready && isSaved(m.slug);
            const compared = ready && isCompared(m.slug);
            const payload = {
              slug: m.slug,
              name: m.name,
              href: m.href,
              image: m.featuredImg,
              logo: m.logo,
              district: m.district,
              instituteType: m.instituteType,
            };
            return (
              <motion.article
                key={m.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.45, ease: EASE }}
                className="flex flex-col overflow-hidden rounded-[18px] border border-black/[0.08] bg-white"
              >
                <div className="relative aspect-[16/8] bg-[#f5f4f0]">
                  {imageSrc(m.featuredImg) ? (
                    <img src={imageSrc(m.featuredImg)} alt={m.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <InstitutionCardCover name={m.name} logo={m.logo} kind={inferInstitutionKind(m.levels)} />
                  )}
                  <span className="absolute left-3 top-3 z-20 rounded-full bg-[#16181d]/88 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur tabular-nums">
                    {m.matchPercent}% match
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] text-[#86868b]">
                        {[placeLabel(m, ""), m.instituteType].filter(Boolean).join(" · ")}
                      </p>
                      <Link href={m.href} className="mt-0.5 block text-[18px] font-semibold tracking-[-0.015em] text-[#1d1d1f] hover:text-[#1f3a93]">
                        {m.name}
                      </Link>
                      {m.university && <p className="mt-0.5 truncate text-[13px] text-[#86868b]">{m.university}</p>}
                    </div>
                    {m.verifiedScore !== null && m.verifiedCriteriaCount > 0 && (
                      <span className="shrink-0 rounded-full bg-[#1f3a93]/10 px-2.5 py-0.5 text-[12px] font-semibold text-[#18307a] tabular-nums">
                        {m.verifiedScore}/100
                      </span>
                    )}
                  </div>

                  {m.reasons.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.reasons.map((r) => (
                        <span key={r} className="rounded-full bg-[#f5f5f7] px-2.5 py-1 text-[12px] font-medium text-[#424245]">
                          {r}
                        </span>
                      ))}
                    </div>
                  )}

                  {m.feeHint && <p className="mt-3 text-[13px] text-[#424245]">Est. fee: {m.feeHint}</p>}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-black/[0.06] pt-4">
                    <Link href={m.href} className="text-[14px] font-medium text-[#1f3a93] hover:underline">
                      View profile ›
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCompare(payload)}
                        className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          compared ? "bg-[#1f3a93]/12 text-[#18307a]" : "bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"
                        }`}
                      >
                        {compared ? "Comparing" : "Compare"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSave(payload)}
                        className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          saved ? "bg-[#1d1d1f] text-white" : "bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"
                        }`}
                      >
                        {saved ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
        )}
      </motion.div>
    );
  }

  const progress = ((step + 1) / totalSteps) * 100;

  return (
    <div className="mx-auto max-w-2xl">
      {/* Hairline progress indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-[12px] text-[#86868b]">
          <span className="tabular-nums">
            Step {step + 1} of {totalSteps}
          </span>
          <span>Takes under 30 seconds</span>
        </div>
        <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-black/[0.07]">
          <motion.div
            className="h-full rounded-full bg-[#1d1d1f]"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.35, ease: EASE }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div
            key="step-0"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <h2 className="font-display text-[1.6rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              What level are you planning for?
            </h2>
            <div className="mt-6 space-y-3">
              {LEVELS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLevel(opt.id);
                    setStep(opt.id === "school" ? 2 : 1);
                  }}
                  className={`block w-full rounded-[16px] border p-5 text-left transition-all ${
                    level === opt.id
                      ? "border-[#1d1d1f] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
                      : "border-black/[0.08] bg-white hover:border-black/[0.2]"
                  }`}
                >
                  <span className="block text-[16px] font-semibold text-[#1d1d1f]">{opt.title}</span>
                  <span className="mt-1 block text-[13px] text-[#86868b]">{opt.caption}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <h2 className="font-display text-[1.6rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              Which field interests you most?
            </h2>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {disciplines.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDiscipline(String(d.id));
                    setStep(2);
                  }}
                  className={`rounded-[14px] border px-4 py-3.5 text-left text-[14px] font-medium transition-all ${
                    discipline === String(d.id)
                      ? "border-[#1d1d1f] bg-[#1d1d1f] text-white"
                      : "border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/[0.22]"
                  }`}
                >
                  {d.title}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <h2 className="font-display text-[1.6rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              Where would you prefer to study?
            </h2>
            <div className="mt-6 space-y-3">
              {LOCATIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLocation(opt.id)}
                  className={`block w-full rounded-[16px] border p-4 text-left transition-all ${
                    location === opt.id
                      ? "border-[#1d1d1f] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
                      : "border-black/[0.08] bg-white hover:border-black/[0.2]"
                  }`}
                >
                  <span className="block text-[15px] font-semibold text-[#1d1d1f]">{opt.title}</span>
                  <span className="mt-0.5 block text-[13px] text-[#86868b]">{opt.caption}</span>
                </button>
              ))}
            </div>
            <div className="mt-6">
              <p className="mb-2.5 text-[13px] font-medium text-[#424245]">Institution type</p>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <button key={t.id} type="button" onClick={() => setType(t.id)} className="chip" data-active={type === t.id}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <h2 className="font-display text-[1.6rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              What matters most in your decision?
            </h2>
            <div className="mt-6 space-y-3">
              {PRIORITIES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPriority(opt.id);
                    runMatch({ priority: opt.id });
                  }}
                  className={`block w-full rounded-[16px] border p-4 text-left transition-all ${
                    priority === opt.id
                      ? "border-[#1d1d1f] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
                      : "border-black/[0.08] bg-white hover:border-black/[0.2]"
                  }`}
                >
                  <span className="block text-[15px] font-semibold text-[#1d1d1f]">{opt.title}</span>
                  <span className="mt-0.5 block text-[13px] text-[#86868b]">{opt.caption}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && <p className="mt-4 text-[13px] text-[#d70015]">{error}</p>}

      <div className="mt-8 flex items-center justify-between border-t border-black/[0.07] pt-5">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep(step === 2 && level === "school" ? 0 : step - 1)}
            className="text-[14px] font-medium text-[#424245] hover:text-[#1d1d1f]"
          >
            ‹ Back
          </button>
        ) : (
          <span />
        )}
        {step < totalSteps - 1 ? (
          <button type="button" onClick={() => setStep(step === 0 && level === "school" ? 2 : step + 1)} className="btn btn-primary">
            Continue
          </button>
        ) : (
          <button type="button" onClick={() => runMatch()} disabled={loading} className="btn btn-primary disabled:opacity-60">
            {loading ? "Finding matches…" : "See my matches"}
          </button>
        )}
      </div>
    </div>
  );
}
