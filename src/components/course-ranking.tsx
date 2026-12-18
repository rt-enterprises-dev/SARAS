// "Suggested Colleges by Course": centered heading above six course panels laid out three
// across and two down on wide desktop (two across on tablets and small laptops, stacked on
// mobile), grouping colleges
// by degree using transparent, explainable profile criteria (never a paid ranking).
import Link from "@/shims/next-link";
import { Reveal } from "@/components/motion";
import { SuggestionPanel } from "@/components/suggestion-panel";
import { placeLabel, SCORE_METHOD } from "@/lib/copy";
import type { CourseGroup } from "@/lib/queries";

export function CourseRanking({
  groups,
  eyebrow = "Course-based discovery",
  title = "Suggested Colleges by Course",
  subtitle = "Explore colleges grouped by degree using transparent, explainable criteria: course availability, location, verification status and documented profile details. Not a paid ranking.",
  primaryCtaLabel = "See all suggested colleges",
  primaryCtaHref = "/suggested-colleges",
  secondaryCtaLabel = "Compare side by side",
  secondaryCtaHref = "/compare",
  methodologyNote = SCORE_METHOD,
  targetCount = 5,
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
  targetCount?: number;
}) {
  if (groups.length === 0) return null;

  return (
    <section className="relative overflow-hidden bg-[#12151b] py-20 text-white md:py-28" aria-labelledby="top-colleges-heading">
      {/* Subtle architectural ambient highlight: quiet, never flashy */}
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
            <p className="text-[12px] font-medium uppercase tracking-[0.2em] text-[#d4a959]">{eyebrow}</p>
          )}
          <h2
            id="top-colleges-heading"
            className="font-display mt-3 text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.032em] text-white sm:text-[2.5rem] md:text-[3rem]"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/65 md:text-[16px]">{subtitle}</p>
          )}
        </Reveal>

        {/* Six course panels: three across and two down on wide desktop, two across on tablets and small laptops, stacked on mobile */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
          {groups.map((group, gi) => (
            <SuggestionPanel
              key={group.id}
              delay={Math.min(gi, 6) * 0.05}
              pill={group.shortName}
              countLabel={`${group.totalColleges} college${group.totalColleges === 1 ? "" : "s"}`}
              heading={group.shortName ? `Suggested Colleges for ${group.shortName}` : group.title}
              viewAllHref={`/degree/${group.slug}`}
              rows={group.colleges.map((college) => ({
                id: college.id,
                name: college.name,
                href: college.href,
                logo: college.logo,
                meta: [placeLabel({ city: college.city, district: college.district }), college.affiliation]
                  .filter(Boolean)
                  .join(" · "),
                metric: college.score,
                metricSuffix: "/100",
                metricLabel: college.isScoreVerified ? "Verified score" : "Profile score",
                metricTone: college.isScoreVerified ? "verified" : "default",
              }))}
              footer={
                group.totalColleges < targetCount ? (
                  <p className="border-t border-white/[0.08] px-5 py-3 text-[12px] leading-relaxed text-white/48">
                    {group.totalColleges} eligible college{group.totalColleges === 1 ? "" : "s"} listed.{" "}
                    {targetCount - group.totalColleges} more{" "}
                    {targetCount - group.totalColleges === 1 ? "record is" : "records are"} needed to show {targetCount}{" "}
                    suggestions; no additional matches are available in the current catalogue.
                  </p>
                ) : undefined
              }
            />
          ))}
        </div>

        {/* Centered methodology note & CTAs */}
        <Reveal delay={0.12} y={10} className="mt-10 text-center">
          {methodologyNote && (
            <p className="mx-auto max-w-2xl text-[12px] leading-relaxed text-white/48">{methodologyNote}</p>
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
