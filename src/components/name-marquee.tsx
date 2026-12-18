"use client";
// Two-row college slideshow. Each item shows the college's logo (or its monogram tile
// when no licensed logo is on file) and its name, linking to the profile.
// Rows drift in opposite directions; they pause on hover and render as a static
// wrap when reduced motion is requested.
import Link from "@/shims/next-link";
import { useReducedMotion } from "motion/react";
import { InstitutionLogo } from "@/components/institution-logo";

export type MarqueeItem = { name: string; href: string; logo?: string | null };

export function NameMarquee({ rows, duration = 90 }: { rows: MarqueeItem[][]; duration?: number }) {
  const reduce = useReducedMotion();

  const item = (it: MarqueeItem, key: string, hidden = false) => (
    <Link
      key={key}
      href={it.href}
      tabIndex={hidden ? -1 : undefined}
      className="group inline-flex max-w-full min-w-0 items-center gap-2.5 whitespace-nowrap rounded-full border border-black/[0.07] bg-white py-1.5 pl-2 pr-4 text-[13.5px] font-medium tracking-[-0.01em] text-[#2b2e35] transition-colors hover:border-[#1f3a93]/30 hover:text-[#1f3a93] md:text-[14px]"
    >
      <InstitutionLogo name={it.name} logo={it.logo} kind="college" size={28} />
      <span className="truncate" title={it.name}>{it.name}</span>
    </Link>
  );

  if (reduce) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {rows.flat().map((it, i) => item(it, `${it.href}-${i}`))}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#fbfbfa] to-transparent md:w-28" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#fbfbfa] to-transparent md:w-28" />
      <div className="space-y-3 py-1">
        {rows.map((row, r) => (
          <div key={r} className="marquee" style={{ ["--marquee-duration" as string]: `${duration + r * 10}s` }}>
            <div className="marquee-track" style={{ animationDirection: r % 2 === 1 ? "reverse" : "normal" }}>
              <div className="flex shrink-0 items-center gap-2.5 pr-2.5">
                {row.map((it, i) => item(it, `a-${r}-${i}`))}
              </div>
              <div className="flex shrink-0 items-center gap-2.5 pr-2.5" aria-hidden>
                {row.map((it, i) => item(it, `b-${r}-${i}`, true))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
