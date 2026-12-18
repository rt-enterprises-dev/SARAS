import Link from "@/shims/next-link";
import { Reveal, Stagger } from "@/components/motion";
import { SuggestionPanel } from "@/components/suggestion-panel";
import { CardQuickActions } from "@/components/student-context";
import { ItemCard, SectionTitle } from "@/components/ui";
import { placeLabel, publicVerificationLabel } from "@/lib/copy";
import type { LandingSectionData } from "@/lib/landing-cms";
import { inferInstitutionKind, institutionCover } from "@/lib/media";
import type { SchoolCategory, SchoolRecommendation } from "@/lib/queries";

export function SchoolRecommendations({
  categories,
  section,
}: {
  categories: SchoolCategory[];
  section: LandingSectionData;
}) {
  if (categories.length === 0) return null;
  return (
    <section className="relative overflow-hidden bg-[#12151b] py-20 text-white md:py-28" aria-labelledby="suggested-schools-heading">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64"
        style={{ background: "radial-gradient(60% 100% at 50% 0%, rgba(31, 58, 147, 0.22) 0%, transparent 100%)" }}
      />
      <div className="container relative">
        <Reveal y={14} className="mx-auto max-w-2xl text-center">
          {section.eyebrow && (
            <p className="text-[12px] font-medium uppercase tracking-[0.2em] text-[#d4a959]">{section.eyebrow}</p>
          )}
          <h2
            id="suggested-schools-heading"
            className="font-display mt-3 text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.032em] text-white sm:text-[2.5rem] md:text-[3rem]"
          >
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/65 md:text-[16px]">{section.subtitle}</p>
          )}
        </Reveal>

        {/* Four category panels: two across and two down on desktop, stacked on mobile */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
          {categories.map((category, ci) => (
            <SuggestionPanel
              key={category.id}
              delay={Math.min(ci, 4) * 0.05}
              pill={category.pill}
              countLabel={`${category.total} school${category.total === 1 ? "" : "s"}`}
              heading={category.title}
              viewAllHref={category.href}
              rows={category.schools.map((school) => {
                const count = category.metric === "streams" ? school.streams.length : school.stages.length;
                return {
                  id: school.id,
                  name: school.name,
                  href: school.href,
                  logo: school.logo,
                  kind: inferInstitutionKind(["School"], school.schoolCategories),
                  meta: [placeLabel(school), (category.metric === "streams" ? school.streams : school.stages).join(", ")]
                    .filter(Boolean)
                    .join(" · "),
                  metric: count,
                  metricLabel: category.metric === "streams" ? (count === 1 ? "stream" : "streams") : count === 1 ? "stage" : "stages",
                };
              })}
            />
          ))}
        </div>

        <Reveal delay={0.12} y={10} className="mt-10 text-center">
          <p className="mx-auto max-w-2xl text-[12px] leading-relaxed text-white/48">
            Each school appears once in this section and is grouped by the stages and streams listed in the SARAS directory. Many
            schools teach several streams, so confirm the full range, fees and admissions directly with the school.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {section.primaryCtaLabel && section.primaryCtaHref && (
              <Link href={section.primaryCtaHref} className="btn btn-lime">
                {section.primaryCtaLabel}
              </Link>
            )}
            {section.secondaryCtaLabel && section.secondaryCtaHref && (
              <Link href={section.secondaryCtaHref} className="btn btn-ghost">
                {section.secondaryCtaLabel}
              </Link>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function SchoolsWorthALook({ schools, section }: { schools: SchoolRecommendation[]; section: LandingSectionData }) {
  if (schools.length === 0) return null;
  return (
    <section className="bg-white py-20 md:py-24" aria-label={section.title}>
      <div className="container">
        <SectionTitle
          eyebrow={section.eyebrow || undefined}
          title={section.title}
          description={section.subtitle || undefined}
          href={section.primaryCtaHref || undefined}
          cta={section.primaryCtaLabel || undefined}
        />
        {/* Four cards per row on desktop, two on tablets, stacked on mobile */}
        <Stagger className="grid grid-cols-1 gap-x-6 gap-y-11 sm:grid-cols-2 lg:grid-cols-4" gap={0.07}>
          {schools.map((school, index) => {
            const kind = inferInstitutionKind(["School"], school.schoolCategories);
            const cover = institutionCover(school.name, kind, school.featuredImg);
            return (
              <ItemCard
                key={school.id}
                href={school.href}
                image={cover.src}
                imageLabel={cover.illustrative ? "Illustrative cover" : undefined}
                logo={school.logo}
                logoKind={kind}
                title={school.name}
                subtitle={placeLabel(school)}
                body={
                  school.streams.length
                    ? `Streams listed: ${school.streams.join(", ")}.`
                    : `Stages listed: ${school.stages.join(", ") || "School"}.`
                }
                badges={[
                  school.stages.includes("Higher Secondary") ? "Higher Secondary" : school.stages[0] || "School",
                  publicVerificationLabel(school.verificationStatus, school.isVerified),
                ]}
                index={index}
                compact
                quickAction={
                  <CardQuickActions
                    item={{
                      slug: school.slug,
                      name: school.name,
                      href: school.href,
                      image: school.featuredImg,
                      logo: school.logo,
                      district: school.district,
                      instituteType: school.instituteType,
                    }}
                    allowCompare={false}
                  />
                }
              />
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
