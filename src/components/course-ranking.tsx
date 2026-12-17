// "Suggested Colleges by Course" — centered top heading with a responsive 3-row grid
// (6 course panels: 2 columns × 3 rows on tablet/desktop, 1 column on mobile),
// grouping colleges by degree using transparent, explainable profile criteria (never a paid ranking).
import Link from "@/shims/next-link";
import { InstitutionLogo } from "@/components/institution-logo";
import { Reveal } from "@/components/motion";
import { placeLabel, SCORE_METHOD } from "@/lib/copy";
import type { CourseGroup } from "@/lib/queries";

export function CourseRanking({
  groups,
  eyebrow = "Course-based discovery",
  title = "Suggested Colleges by Course",
  subtitle = "Explore colleges grouped by degree using transparent, explainable criteria — course availability, location, verification status and documented profile details. Not a paid ranking.",
  primaryCtaLabel = "See all suggested colleges",
  primaryCtaHref = "/suggested-colleges",
  secondaryCtaLabel = "Compare side by side",
  secondaryCtaHref = "/compare",
  methodologyNote = SCORE_METHOD,
}: {
  groups: CourseGroup[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  primaryCtaLabel?: string | null;
  primaryCtaHref?: string | null;
  secondaryCtaLabel?: string | null;
  secondaryCtaHref?: string | null;
  methodologyNote?: string;
}) {
  if (groups.length === 0) return null;

  return (
    <section className="relative overflow-hidden bg-[#12151b] py-20 text-white md:py-28" aria-labelledby="top-colleges-heading">
      {/* Subtle architectural ambient highlight — quiet, never flashy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64"
        style={{
          background: "radial-gradient(60% 100% at 50% 0%, rgba(31, 58, 147, 0.22) 0%, transparent 100%)",
        }}
      />

      <div className="container relative">
        {/* Centered prominent top heading */}
        <Reveal y={14} className="mx-auto max-w-2xl text-center">
          {eyebrow && (
            <p className="text-[12px] font-medium uppercase tracking-[0.2em] text-[#d4a959]">
              {eyebrow}
            </p>
          )}
          <h2
            id="top-colleges-heading"
            className="font-display mt-3 text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.032em] text-white sm:text-[2.5rem] md:text-[3rem]"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/65 md:text-[16px]">
              {subtitle}
            </p>
          )}
        </Reveal>

        {/* Responsive 3-row course layout (2 cols × 3 rows on md+, stacked on mobile) */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
          {groups.map((group, gi) => (
            <Reveal key={group.id} delay={Math.min(gi, 6) * 0.05} y={16} className="h-full">
              <article className="flex h-full flex-col overflow-hidden rounded-[22px] border border-white/[0.1] bg-white/[0.035] transition-colors duration-300 hover:border-white/[0.18] hover:bg-white/[0.05]">
                {/* Course category header */}
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4.5 md:px-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {group.shortName && (
                        <span className="inline-flex items-center rounded-full bg-[#d4a959]/16 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-[#e6c47e] ring-1 ring-[#d4a959]/30">
                          {group.shortName}
                        </span>
                      )}
                      <span className="text-[11.5px] text-white/45 tabular-nums">
                        {group.totalColleges} college{group.totalColleges === 1 ? "" : "s"}
                      </span>
                    </div>
                    <h3 className="font-display mt-1.5 line-clamp-1 text-[16px] font-semibold tracking-[-0.015em] text-white md:text-[17px]">
                      {group.shortName ? `Suggested Colleges for ${group.shortName}` : group.title}
                    </h3>
                  </div>
                  <Link
                    href={`/degree/${group.slug}`}
                    className="mt-1 shrink-0 text-[12.5px] font-medium text-[#9fb4ea] transition-colors hover:text-white"
                  >
                    View all ›
                  </Link>
                </div>

                {/* Suggested colleges list for this course (non-ordinal — not a 1/2/3 ranking) */}
                <ul className="flex-1 divide-y divide-white/[0.06] px-2.5 py-2 md:px-3">
                  {group.colleges.map((college) => (
                    <li key={college.id}>
                      <Link
                        href={college.href}
                        className="group flex items-center gap-3.5 rounded-[14px] px-3 py-3 transition-colors hover:bg-white/[0.06]"
                      >
                        <span aria-hidden className="w-3 shrink-0 text-center text-[12px] text-white/35 transition-colors group-hover:text-[#e6c47e]">
                          •
                        </span>
                        <InstitutionLogo
                          name={college.name}
                          logo={college.logo}
                          kind="college"
                          size={38}
                          surface="dark"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-semibold tracking-[-0.012em] text-white transition-colors group-hover:text-[#c7d4f7]">
                            {college.name}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-white/52">
                            {[placeLabel({ city: college.city, district: college.district }), college.affiliation]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-display text-[16px] font-semibold leading-none tabular-nums text-white">
                            {college.score}
                            <span className="text-[11px] font-normal text-white/40">/100</span>
                          </p>
                          <p
                            className={`mt-1 text-[10px] font-medium uppercase tracking-[0.06em] ${
                              college.isScoreVerified ? "text-[#7fd4a4]" : "text-white/40"
                            }`}
                          >
                            {college.isScoreVerified ? "Verified score" : "Profile score"}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>

        {/* Centered methodology note & CTAs */}
        <Reveal delay={0.12} y={10} className="mt-10 text-center">
          {methodologyNote && (
            <p className="mx-auto max-w-2xl text-[12px] leading-relaxed text-white/48">
              {methodologyNote}
            </p>
          )}
          {(primaryCtaLabel || secondaryCtaLabel) && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {primaryCtaLabel && primaryCtaHref && (
                <Link href={primaryCtaHref} className="btn btn-lime">
                  {primaryCtaLabel}
                </Link>
              )}
              {secondaryCtaLabel && secondaryCtaHref && (
                <Link href={secondaryCtaHref} className="btn btn-ghost">
                  {secondaryCtaLabel}
                </Link>
              )}
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
