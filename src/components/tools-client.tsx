"use client";
// Minimalist Student Toolkit:
//  1. GPA & Percentage Converter (Nepal NEB / SEE / 4.0 grading scale + eligibility preview)
//  2. Tuition, Scholarship & Cost-of-Attendance (COA) Estimator in NPR
//  3. Pomodoro Focus Timer with calm circular progress ring
//  4. Live Exam & Scholarship Deadlines from PostgreSQL
import Link from "@/shims/next-link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { EASE } from "@/components/motion";
import { PracticeQuiz } from "@/components/practice-quiz";

export type DeadlineItem = {
  id: string;
  kind: "Exam" | "Scholarship";
  title: string;
  href: string;
  dateLabel: string;
  rawDate: string | null;
  subtitle?: string | null;
};

type TabId = "gpa" | "practice" | "cost" | "timer" | "deadlines";

const NEB_GRADES = [
  { grade: "A+", minGpa: 3.6, minPct: 90, label: "Outstanding" },
  { grade: "A", minGpa: 3.2, minPct: 80, label: "Excellent" },
  { grade: "B+", minGpa: 2.8, minPct: 70, label: "Very Good" },
  { grade: "B", minGpa: 2.4, minPct: 60, label: "Good" },
  { grade: "C+", minGpa: 2.0, minPct: 50, label: "Satisfactory" },
  { grade: "C", minGpa: 1.6, minPct: 40, label: "Acceptable" },
  { grade: "D", minGpa: 1.2, minPct: 35, label: "Basic" },
  { grade: "NG", minGpa: 0, minPct: 0, label: "Non-Graded" },
];

const ELIGIBILITY = [
  { name: "MBBS / BDS (MEC CEE)", minGpa: 2.4, note: "Confirm current MEC notice for PCB and aggregate rules", href: "/search?q=MBBS" },
  { name: "BE / B.Arch (IOE TU)", minGpa: 2.0, note: "Confirm current IOE notice for PCM subject requirements", href: "/search?q=Engineering" },
  { name: "BSc CSIT (TU IOST)", minGpa: 2.0, note: "Confirm current IOST notice for +2 Science requirements", href: "/degree/bachelor-of-science-in-computer-science-and-information-technology" },
  { name: "BIT (TU / Purbanchal)", minGpa: 2.0, note: "Confirm current notice for Math/Computer requirement", href: "/degree/bachelor-of-information-technology" },
  { name: "BBA / BBM (CMAT)", minGpa: 1.8, note: "Confirm current CMAT notice across streams", href: "/degree/bachelor-of-business-administration" },
  { name: "BCA (TU FoHSS)", minGpa: 2.0, note: "Confirm current FoHSS admission notice", href: "/degree/bachelor-of-computer-applications" },
  { name: "BHM (Hotel Management)", minGpa: 1.8, note: "Confirm current entrance/interview requirements", href: "/degree/bachelors-of-hotel-management" },
  { name: "Foreign-affiliated IT degrees", minGpa: 2.2, note: "Confirm directly with the partner college & university", href: "/search?q=Information%20Technology" },
];

const TIMER_MODES = [
  { id: "focus", label: "Focus · 25m", seconds: 25 * 60 },
  { id: "deep", label: "Deep · 50m", seconds: 50 * 60 },
  { id: "break", label: "Break · 5m", seconds: 5 * 60 },
] as const;

const fmtNpr = (n: number) => `NPR ${Math.round(n).toLocaleString("en-US")}`;

function daysUntil(raw: string | null): number | null {
  if (!raw) return null;
  const target = new Date(raw);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diff = Math.ceil((target.getTime() - now.getTime()) / 86_400_000);
  return diff;
}

export function ToolsClient({ initialTab = "gpa", deadlines }: { initialTab?: string; deadlines: DeadlineItem[] }) {
  const validTab = (["gpa", "practice", "cost", "timer", "deadlines"].includes(initialTab) ? initialTab : "gpa") as TabId;
  const [tab, setTab] = useState<TabId>(validTab);

  // GPA converter
  const [gpa, setGpa] = useState("3.45");
  const [pct, setPct] = useState("86.3");

  const numericGpa = Math.max(0, Math.min(4, Number.parseFloat(gpa) || 0));
  const letter = useMemo(() => NEB_GRADES.find((g) => numericGpa >= g.minGpa) ?? NEB_GRADES[NEB_GRADES.length - 1], [numericGpa]);

  const onGpaChange = (v: string) => {
    setGpa(v);
    const n = Number.parseFloat(v);
    if (Number.isFinite(n)) setPct(Math.max(0, Math.min(100, n * 25)).toFixed(1));
  };
  const onPctChange = (v: string) => {
    setPct(v);
    const n = Number.parseFloat(v);
    if (Number.isFinite(n)) setGpa(Math.max(0, Math.min(4, n / 25)).toFixed(2));
  };

  // Cost estimator
  const [years, setYears] = useState(4);
  const [tuition, setTuition] = useState(950000);
  const [waiver, setWaiver] = useState(25);
  const [monthlyLiving, setMonthlyLiving] = useState(12000);
  const [includeLiving, setIncludeLiving] = useState(false);

  const savedAmount = (tuition * waiver) / 100;
  const netTuition = tuition - savedAmount;
  const livingTotal = includeLiving ? monthlyLiving * 12 * years : 0;
  const grandTotal = netTuition + livingTotal;
  const perSemester = netTuition / (years * 2);

  // Focus timer
  const [modeIdx, setModeIdx] = useState(0);
  const totalSec = TIMER_MODES[modeIdx].seconds;
  const [left, setLeft] = useState<number>(totalSec);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && left === 0) {
      setRunning(false);
      if (modeIdx !== 2) setSessions((s) => s + 1);
    }
  }, [running, left, modeIdx]);

  const selectMode = (i: number) => {
    setModeIdx(i);
    setRunning(false);
    setLeft(TIMER_MODES[i].seconds);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (left / totalSec);

  const tabs: { id: TabId; label: string }[] = [
    { id: "gpa", label: "GPA & eligibility" },
    { id: "practice", label: "Entrance practice" },
    { id: "cost", label: "Cost calculator" },
    { id: "timer", label: "Focus timer" },
    { id: "deadlines", label: `Deadlines (${deadlines.length})` },
  ];

  return (
    <div>
      {/* Apple segmented tab bar */}
      <div className="tab-bar mb-10">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className="tab-pill" data-active={tab === t.id}>
            {tab === t.id && (
              <motion.span
                layoutId="tools-tab-pill"
                className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === "gpa" && (
          <motion.div
            key="gpa"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]"
          >
            <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-8">
              <p className="eyebrow">NEB / SEE / 4.0 scale</p>
              <h2 className="font-display mt-1 text-[1.5rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
                Convert GPA and percentage
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[12px] font-medium text-[#86868b]">GPA (0.00 – 4.00)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={gpa}
                    onChange={(e) => onGpaChange(e.target.value)}
                    className="mt-1.5 w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-4 py-3 font-display text-[1.5rem] font-semibold text-[#1d1d1f] tabular-nums outline-none focus:border-[#1f3a93] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[#86868b]">Percentage (0 – 100%)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={pct}
                    onChange={(e) => onPctChange(e.target.value)}
                    className="mt-1.5 w-full rounded-[12px] border border-black/[0.1] bg-[#fbfbfd] px-4 py-3 font-display text-[1.5rem] font-semibold text-[#1d1d1f] tabular-nums outline-none focus:border-[#1f3a93] focus:bg-white"
                  />
                </label>
              </div>
              <div className="mt-6 flex items-baseline justify-between rounded-[14px] bg-[#f5f5f7] px-5 py-4">
                <div>
                  <p className="text-[12px] text-[#86868b]">Equivalent NEB grade</p>
                  <p className="mt-0.5 text-[15px] font-medium text-[#1d1d1f]">{letter.label}</p>
                </div>
                <span className="font-display text-[2.5rem] font-semibold tracking-[-0.03em] text-[#1d1d1f]">
                  {letter.grade}
                </span>
              </div>
              <p className="mt-4 text-[12px] leading-relaxed text-[#86868b]">
                Indicative estimate only (GPA × 25 ≈ Percentage); NEB does not publish a single official linear
                percentage formula. Universities also inspect individual subject grades and official notices.
              </p>
            </div>

            <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-8">
              <p className="eyebrow">Indicative check</p>
              <h2 className="font-display mt-1 text-[1.5rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
                Programmes matching {numericGpa.toFixed(2)} GPA
              </h2>
              <ul className="mt-5 divide-y divide-black/[0.06]">
                {ELIGIBILITY.map((prog) => {
                  const ok = numericGpa >= prog.minGpa;
                  return (
                    <li key={prog.name} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <Link href={prog.href} className="text-[14px] font-semibold text-[#1d1d1f] hover:text-[#1f3a93]">
                          {prog.name}
                        </Link>
                        <p className="mt-0.5 text-[12px] text-[#86868b]">{prog.note}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          ok ? "bg-[#1d8a4e]/10 text-[#1a7a45]" : "bg-black/[0.05] text-[#86868b]"
                        }`}
                      >
                        {ok ? "Likely eligible" : `Min ${prog.minGpa.toFixed(1)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </motion.div>
        )}

        {tab === "practice" && (
          <motion.div
            key="practice"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="mx-auto max-w-2xl"
          >
            <PracticeQuiz />
          </motion.div>
        )}

        {tab === "cost" && (
          <motion.div
            key="cost"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]"
          >
            <div className="space-y-6 rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-8">
              <div>
                <p className="eyebrow">Plan your budget</p>
                <h2 className="font-display mt-1 text-[1.5rem] font-semibold tracking-[-0.025em] text-[#1d1d1f]">
                  Tuition &amp; scholarship estimator
                </h2>
              </div>

              <div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#424245]">Programme length</span>
                  <span className="font-semibold text-[#1d1d1f] tabular-nums">{years} years ({years * 2} semesters)</span>
                </div>
                <div className="mt-2.5 flex gap-2">
                  {[2, 3, 4, 5].map((y) => (
                    <button key={y} type="button" onClick={() => setYears(y)} className="chip" data-active={years === y}>
                      {y} yrs
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#424245]">Total tuition (before scholarship)</span>
                  <span className="font-semibold text-[#1d1d1f] tabular-nums">{fmtNpr(tuition)}</span>
                </div>
                <input
                  type="range"
                  aria-label="Total tuition before scholarship in NPR"
                  min={150000}
                  max={4500000}
                  step={50000}
                  value={tuition}
                  onChange={(e) => setTuition(Number(e.target.value))}
                  className="mt-3 w-full accent-[#1f3a93]"
                />
                <div className="mt-1 flex justify-between text-[11px] text-[#86868b] tabular-nums">
                  <span>1.5L</span>
                  <span>10L</span>
                  <span>25L</span>
                  <span>45L</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#424245]">Scholarship / merit waiver</span>
                  <span className="font-semibold text-[#1f3a93] tabular-nums">{waiver}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Scholarship or merit waiver percentage"
                  min={0}
                  max={100}
                  step={5}
                  value={waiver}
                  onChange={(e) => setWaiver(Number(e.target.value))}
                  className="mt-3 w-full accent-[#1f3a93]"
                />
              </div>

              <div className="border-t border-black/[0.06] pt-5">
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="text-[14px] font-medium text-[#1d1d1f]">Include hostel / living expenses</span>
                  <input
                    type="checkbox"
                    checked={includeLiving}
                    onChange={(e) => setIncludeLiving(e.target.checked)}
                    className="h-4 w-4 accent-[#1f3a93]"
                  />
                </label>
                {includeLiving && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#424245]">Monthly living budget</span>
                      <span className="font-semibold text-[#1d1d1f] tabular-nums">{fmtNpr(monthlyLiving)}/mo</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Monthly living budget in NPR"
                      min={6000}
                      max={40000}
                      step={1000}
                      value={monthlyLiving}
                      onChange={(e) => setMonthlyLiving(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#1f3a93]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[20px] bg-[#1d1d1f] p-6 text-white md:p-8">
              <div>
                <p className="text-[12px] font-medium text-white/55">Estimated total out-of-pocket</p>
                <p className="font-display mt-2 text-[2.5rem] font-semibold tracking-[-0.03em] tabular-nums md:text-[3rem]">
                  {fmtNpr(grandTotal)}
                </p>
                <dl className="mt-8 divide-y divide-white/10 text-[14px]">
                  <div className="flex justify-between py-3">
                    <dt className="text-white/60">Net tuition</dt>
                    <dd className="font-medium tabular-nums">{fmtNpr(netTuition)}</dd>
                  </div>
                  <div className="flex justify-between py-3">
                    <dt className="text-white/60">Scholarship savings</dt>
                    <dd className="font-medium text-[#6ee7b7] tabular-nums">− {fmtNpr(savedAmount)}</dd>
                  </div>
                  <div className="flex justify-between py-3">
                    <dt className="text-white/60">Approx. per semester</dt>
                    <dd className="font-medium tabular-nums">{fmtNpr(perSemester)}</dd>
                  </div>
                  {includeLiving && (
                    <div className="flex justify-between py-3">
                      <dt className="text-white/60">Living ({years * 12} months)</dt>
                      <dd className="font-medium tabular-nums">{fmtNpr(livingTotal)}</dd>
                    </div>
                  )}
                </dl>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/scholarship" className="btn btn-lime">
                  Explore scholarships
                </Link>
                <Link href="/compare" className="btn btn-ghost">
                  Compare colleges
                </Link>
              </div>
            </div>
          </motion.div>
        )}

        {tab === "timer" && (
          <motion.div
            key="timer"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="mx-auto max-w-md rounded-[22px] border border-black/[0.08] bg-white p-8 text-center"
          >
            <div className="flex justify-center gap-2">
              {TIMER_MODES.map((m, i) => (
                <button key={m.id} type="button" onClick={() => selectMode(i)} className="chip" data-active={modeIdx === i}>
                  {m.label}
                </button>
              ))}
            </div>
            <div className="relative mx-auto my-8 flex h-52 w-52 items-center justify-center">
              <svg viewBox="0 0 212 212" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="106" cy="106" r={radius} fill="none" stroke="rgba(0,0,0,0.07)" strokeWidth="4" />
                <circle
                  cx="106"
                  cy="106"
                  r={radius}
                  fill="none"
                  stroke="#1d1d1f"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[3.1rem] font-semibold tracking-[-0.04em] text-[#1d1d1f] tabular-nums">
                  {mm}:{ss}
                </span>
                <span className="mt-1 text-[12px] text-[#86868b]">
                  {running ? "Stay with it" : left === 0 ? "Session complete" : "Ready"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (left === 0) setLeft(totalSec);
                  setRunning((r) => !r);
                }}
                className="btn btn-primary min-w-[120px]"
              >
                {running ? "Pause" : left === 0 ? "Restart" : "Start"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setLeft(totalSec);
                }}
                className="btn btn-secondary"
              >
                Reset
              </button>
            </div>
            <p className="mt-6 text-[12px] text-[#86868b] tabular-nums">
              {sessions} focus session{sessions === 1 ? "" : "s"} completed today ·{" "}
              <Link href="/match" className="text-[#1f3a93] hover:underline">
                Find your college match ›
              </Link>
            </p>
          </motion.div>
        )}

        {tab === "deadlines" && (
          <motion.div
            key="deadlines"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
          >
            {deadlines.length === 0 ? (
              <p className="rounded-[18px] border border-black/[0.08] bg-white p-10 text-center text-[14px] text-[#86868b]">
                No dated deadlines listed right now. Check{" "}
                <Link href="/scholarship" className="text-[#1f3a93] hover:underline">Scholarships open now</Link>{" "}
                for rolling announcements.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.08] bg-white">
                {deadlines.map((d) => {
                  const diff = daysUntil(d.rawDate);
                  return (
                    <li key={d.id}>
                      <Link href={d.href} className="group flex flex-col justify-between gap-2 px-5 py-4 transition-colors hover:bg-[#fbfbfd] sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-[#86868b]">
                            {d.kind}
                            {d.subtitle ? ` · ${d.subtitle}` : ""}
                          </span>
                          <p className="truncate text-[15px] font-semibold text-[#1d1d1f] group-hover:text-[#1f3a93]">
                            {d.title}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="text-[13px] text-[#424245] tabular-nums">{d.dateLabel}</span>
                          {diff !== null && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
                                diff < 0
                                  ? "bg-black/[0.05] text-[#86868b]"
                                  : diff <= 14
                                    ? "bg-[#d70015]/10 text-[#d70015]"
                                    : "bg-[#1f3a93]/10 text-[#18307a]"
                              }`}
                            >
                              {diff < 0 ? "Past" : diff === 0 ? "Today" : `In ${diff}d`}
                            </span>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
