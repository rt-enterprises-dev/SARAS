"use client";
/* eslint-disable @next/next/no-img-element */
// Interactive academic & career pathway switcher right beneath the hero.
// Lets visitors instantly step into Schools (+2), Bachelor's, Master's,
// Study Abroad, or Student Jobs & Internships with real PostgreSQL records
// paired against bespoke editorial campus photography.
import Link from "@/shims/next-link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { EASE } from "@/components/motion";
import { imageSrc } from "@/lib/site";

export type StageEntry = {
  href: string;
  title: string;
  meta: string;
  tag?: string | null;
};

export type StageData = {
  id: string;
  label: string;
  eyebrow: string;
  heading: string;
  description: string;
  image: string;
  imageAlt: string;
  primaryCta: { label: string; href: string };
  secondaryLinks: { label: string; href: string }[];
  entries: StageEntry[];
};

export function StageExplorer({ stages }: { stages: StageData[] }) {
  const [activeId, setActiveId] = useState(stages[0]?.id ?? "bachelor");
  const reduce = useReducedMotion();
  const stage = stages.find((s) => s.id === activeId) ?? stages[0];
  if (!stage) return null;

  return (
    <div>
      {/* Segmented switcher */}
      <div className="mb-10 flex justify-start md:justify-center">
        <div className="tab-bar" role="tablist" aria-label="Choose your education stage">
          {stages.map((s) => {
            const active = s.id === stage.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(s.id)}
                className="tab-pill !px-4 !py-2 !text-[13px]"
                data-active={active}
              >
                {active && (
                  <motion.span
                    layoutId="stage-explorer-pill"
                    className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={stage.id}
          role="tabpanel"
          initial={reduce ? undefined : { opacity: 0, y: 12 }}
          animate={reduce ? undefined : { opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.34, ease: EASE }}
          className="grid min-w-0 grid-cols-1 items-stretch gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12"
        >
          {/* Left: cohesive editorial photograph with crisp quiet caption */}
          <div className="group relative min-w-0 min-h-[290px] overflow-hidden rounded-[22px] bg-[#ebeae6] lg:min-h-[420px]">
            <motion.img
              key={stage.image}
              src={imageSrc(stage.image) ?? stage.image}
              alt={stage.imageAlt}
              initial={reduce ? undefined : { scale: 1.045 }}
              animate={reduce ? undefined : { scale: 1 }}
              transition={{ duration: 0.85, ease: EASE }}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(20, 23, 29, 0) 42%, rgba(20, 23, 29, 0.72) 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-8">
              <p className="text-[11.5px] font-medium tracking-[0.06em] uppercase text-white/75">{stage.eyebrow}</p>
              <h3 className="font-display mt-1.5 max-w-md text-[1.45rem] font-semibold leading-[1.14] tracking-[-0.024em] md:text-[1.75rem]">
                {stage.heading}
              </h3>
              <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-white/80">{stage.description}</p>
            </div>
          </div>

          {/* Right: curated live PostgreSQL picks for this pathway */}
          <div className="flex min-w-0 flex-col justify-between rounded-[22px] border border-black/[0.07] bg-white p-6 md:p-8">
            <div>
              <div className="flex items-baseline justify-between gap-4 border-b border-black/[0.07] pb-4">
                <p className="text-[12px] font-medium text-[#6e7178]">Recommended starting points</p>
                <Link href={stage.primaryCta.href} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                  {stage.primaryCta.label} ›
                </Link>
              </div>
              <ul className="divide-y divide-black/[0.06]">
                {stage.entries.map((entry) => (
                  <li key={entry.href + entry.title}>
                    <Link
                      href={entry.href}
                      className="group flex items-center justify-between gap-4 py-4 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15.5px] font-semibold tracking-[-0.015em] text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] text-[#6e7178]">{entry.meta}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        {entry.tag && (
                          <span className="hidden rounded-full bg-[#f5f4f0] px-2.5 py-0.5 text-[11px] font-medium text-[#424245] sm:inline-flex">
                            {entry.tag}
                          </span>
                        )}
                        <span
                          aria-hidden
                          className="arrow-nudge text-[17px] leading-none text-[#c7c7cc] group-hover:text-[#1f3a93]"
                        >
                          ›
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/[0.07] pt-5">
              {stage.secondaryLinks.map((lnk) => (
                <Link key={lnk.href} href={lnk.href} className="chip">
                  {lnk.label}
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
