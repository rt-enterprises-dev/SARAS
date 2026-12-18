// Shared dark suggestion panel used by "Suggested Colleges by Course" and "Suggested Schools".
// One header, row and spacing system keeps both sections consistent at every width.
import Link from "@/shims/next-link";
import type { ReactNode } from "react";
import { InstitutionLogo } from "@/components/institution-logo";
import { Reveal } from "@/components/motion";
import type { InstitutionKind } from "@/lib/media";

export type SuggestionRowData = {
  id: number;
  name: string;
  href: string;
  logo: string | null;
  kind?: InstitutionKind;
  meta?: string | null;
  metric: string | number;
  metricSuffix?: string | null;
  metricLabel: string;
  metricTone?: "default" | "verified";
};

function SuggestionRow({ row }: { row: SuggestionRowData }) {
  return (
    <Link
      href={row.href}
      className="group flex items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 transition-colors hover:bg-white/[0.06] sm:gap-3 sm:px-3"
    >
      <InstitutionLogo name={row.name} logo={row.logo} kind={row.kind ?? "college"} size={36} surface="dark" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold leading-snug tracking-[-0.012em] text-white transition-colors group-hover:text-[#c7d4f7]">
          {row.name}
        </p>
        {row.meta && <p className="mt-0.5 truncate text-[11.5px] text-white/52 md:text-[12px]">{row.meta}</p>}
      </div>
      <div className="flex w-[72px] shrink-0 flex-col items-end text-right">
        <p className="font-display whitespace-nowrap text-[15px] font-semibold leading-none tabular-nums text-white">
          {row.metric}
          {row.metricSuffix && <span className="text-[10.5px] font-normal text-white/40">{row.metricSuffix}</span>}
        </p>
        <p
          className={`mt-1 whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.04em] ${
            row.metricTone === "verified" ? "text-[#7fd4a4]" : "text-white/40"
          }`}
        >
          {row.metricLabel}
        </p>
      </div>
    </Link>
  );
}

export function SuggestionPanel({
  heading,
  pill,
  countLabel,
  viewAllHref,
  viewAllLabel = "View all",
  rows,
  footer,
  delay = 0,
}: {
  heading: string;
  pill?: string | null;
  countLabel?: string | null;
  viewAllHref: string;
  viewAllLabel?: string;
  rows: SuggestionRowData[];
  footer?: ReactNode;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} y={16} className="h-full">
      <article className="flex h-full flex-col overflow-hidden rounded-[22px] border border-white/[0.1] bg-white/[0.035] transition-colors duration-300 hover:border-white/[0.18] hover:bg-white/[0.05]">
        <div className="border-b border-white/[0.08] px-5 pb-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {pill && (
                <span className="inline-flex items-center rounded-full bg-[#d4a959]/16 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-[#e6c47e] ring-1 ring-[#d4a959]/30">
                  {pill}
                </span>
              )}
              {countLabel && <span className="text-[11.5px] text-white/45 tabular-nums">{countLabel}</span>}
            </div>
            <Link
              href={viewAllHref}
              className="shrink-0 text-[12.5px] font-medium text-[#9fb4ea] transition-colors hover:text-white"
            >
              {viewAllLabel} ›
            </Link>
          </div>
          <h3 className="font-display mt-2 text-[16px] font-semibold leading-snug tracking-[-0.015em] text-white">
            {heading}
          </h3>
        </div>
        <ul className="flex-1 divide-y divide-white/[0.06] px-2 py-2 md:px-2.5">
          {rows.map((row) => (
            <li key={row.id}>
              <SuggestionRow row={row} />
            </li>
          ))}
        </ul>
        {footer}
      </article>
    </Reveal>
  );
}
