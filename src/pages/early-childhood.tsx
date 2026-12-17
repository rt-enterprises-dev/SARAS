import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { JsonLd } from "@/components/json-ld";
import { AdSlot } from "@/components/ads";
import { InstitutionLogo } from "@/components/institution-logo";
import { LocationFinder } from "@/components/location-finder";
import { EmptyState, PageHero, SectionTitle } from "@/components/ui";
import { PolicyNote, StatusPill } from "@/components/ui-extras";
import { placeLabel } from "@/lib/copy";
import { resolveInstitutionLogo } from "@/lib/logo-resolver";
import { breadcrumbJsonLd, canonical, collectionPageJsonLd, itemListJsonLd } from "@/lib/seo";
import { earlyChildhoodFacets, listEarlyChildhoodInstitutions, SCHOOL_CATEGORIES } from "@/lib/queries";
import { CATEGORY_IMAGES, institutionCover, inferInstitutionKind } from "@/lib/media";
import { instHref, qsHref } from "@/lib/site";

export const dynamic = "force-dynamic";

const TITLE = "Early Childhood & Schools in Nepal — Playgroup to +2";
const DESCRIPTION =
  "Find playgroups, nursery schools, kindergartens, Montessori settings, pre-primary and primary schools in Nepal, with age groups, curriculum, admission details and contact information.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical("/early-childhood") },
  keywords: ["playgroup nepal", "nursery school kathmandu", "kindergarten nepal", "montessori nepal", "primary school admission"],
  openGraph: {
    type: "website",
    url: canonical("/early-childhood"),
    siteName: "SARAS",
    title: `${TITLE} | SARAS`,
    description: DESCRIPTION,
    images: [{ url: CATEGORY_IMAGES.earlyChildhood, width: 1536, height: 1024, alt: "Sunlit Montessori early childhood classroom" }],
  },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function EarlyChildhoodPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const sp = searchParams;
  const category = one(sp.category) || undefined;
  const district = one(sp.district) || undefined;
  const province = one(sp.province) || undefined;
  const [facets, schools] = [earlyChildhoodFacets(), listEarlyChildhoodInstitutions(category, { district, province })];

  const activeMeta = SCHOOL_CATEGORIES.find((c) => c.value === category);

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(TITLE, DESCRIPTION, "/early-childhood"),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Early Childhood & Schools", path: "/early-childhood" },
          ]),
          itemListJsonLd(
            "Schools in Nepal",
            "/early-childhood",
            schools.slice(0, 40).map((s) => ({ name: s.name, url: `${instHref(s.levels)}/${s.slug}` })),
          ),
        ]}
      />

      <PageHero
        title={TITLE}
        h1="Early childhood &amp; schools"
        eyebrow="For parents"
        description="Compare playgroups, nursery, kindergarten, Montessori, pre-primary, primary, secondary and higher secondary schools — with age groups, curriculum and admission details where confirmed."
        image={CATEGORY_IMAGES.earlyChildhood}
        imageAlt="Sunlit Montessori classroom with pale wooden shelves and child-sized furniture"
        count={facets.totalSchools}
        countLabel="Schools listed"
      />

      <div className="container py-10 md:py-12">
        <div className="mb-6 empty:hidden">
          <AdSlot page="early-childhood" position="listing-card" />
        </div>
        {/* Stage categories */}
        <SectionTitle
          eyebrow="Choose a stage"
          title="The stages, from playgroup to +2"
          description="Each stage describes the usual age group. Schools set their own entry ages, so confirm with the school."
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SCHOOL_CATEGORIES.map((c) => {
            const count = facets.counts[c.value] ?? 0;
            const active = category === c.value;
            return (
              <li key={c.value}>
                <Link
                  href={qsHref("/early-childhood", { category: active ? undefined : c.value, province, district })}
                  className={`group flex h-full flex-col rounded-[16px] border p-4 transition-all duration-300 hover:-translate-y-0.5 ${
                    active ? "border-[#1f3a93] bg-[#f5f7fd]" : "border-black/[0.07] bg-white hover:border-black/[0.18]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14.5px] font-semibold text-[#16181d]">{c.label}</p>
                    <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#6e7178] tabular-nums">
                      {count > 0 ? `${count} listed` : "Directory"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#8b6829]">{c.ages}</p>
                  <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-[#6e7178]">{c.description}</p>
                  <span className="mt-auto pt-2.5 text-[12px] font-medium text-[#1f3a93]">
                    {active ? "Showing this stage" : "View schools"} <span aria-hidden>›</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Tagging status */}
        {facets.tagged < facets.totalSchools && (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <PolicyNote title="Stage labels are being verified">
              {facets.tagged} of {facets.totalSchools} schools have confirmed their stages and age groups with SARAS.
              For the rest, only verified facts are shown — we do not guess a school&apos;s intake ages.{" "}
              <Link href="/contact?subject=School%20details" className="font-medium text-[#1f3a93] hover:underline">
                A school can update its details here.
              </Link>
            </PolicyNote>
            <PolicyNote title="What we ask every school">
              Age groups accepted, classes offered, curriculum (play-based, Montessori, NEB or Cambridge), admission
              requirements, transport availability and the current fee structure.
            </PolicyNote>
          </div>
        )}

        {/* School results */}
        <div className="mt-12">
          <SectionTitle
            eyebrow={activeMeta ? activeMeta.label : "All schools"}
            title={activeMeta ? `${activeMeta.label} schools in Nepal` : "Schools in the directory"}
            description={
              activeMeta
                ? `${activeMeta.description} Typical age group ${activeMeta.ages}.`
                : "Every school listed on SARAS. Open a profile for location, programmes, admission details and contact information."
            }
            href={activeMeta ? "/early-childhood" : "/schools"}
            cta={activeMeta ? "All stages" : "Full school directory"}
          />
          <div className="mb-6">
            <LocationFinder />
          </div>
          {schools.length === 0 ? (
            <EmptyState
              title={district || province ? "No schools match this location and stage" : "No schools listed for this stage yet"}
              message="Try clearing the location or stage filter, browse the full school directory, or ask a school to update its profile."
              href="/early-childhood"
              linkLabel="Clear filters"
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {schools.map((s) => {
                const kind = inferInstitutionKind(s.levels, s.schoolCategories);
                const cover = institutionCover(s.name, kind, s.featuredImg);
                return (
                <li key={s.id}>
                  <Link
                    href={`${instHref(s.levels)}/${s.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-black/[0.07] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_18px_40px_-30px_rgba(0,0,0,0.4)]"
                  >
                    <div className="relative h-[132px] w-full overflow-hidden bg-[#f5f4f0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cover.src}
                        alt={cover.illustrative ? `${s.name} — illustrative cover` : cover.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      {cover.illustrative && (
                        <span className="absolute bottom-2 left-2 rounded-md bg-black/45 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.06em] text-white backdrop-blur">
                          Illustrative
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 items-start gap-3 p-4">
                    <InstitutionLogo name={s.name} logo={resolveInstitutionLogo(s.slug, s.logo)} kind={kind} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[15px] font-semibold tracking-[-0.012em] text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                        {s.name}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-[#6e7178]">
                        {placeLabel(s)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.schoolCategories.slice(0, 2).map((c) => (
                          <span key={c} className="rounded-full bg-[#1f3a93]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#18307a]">
                            {c}
                          </span>
                        ))}
                        {s.ageGroupLabel && <StatusPill>{s.ageGroupLabel}</StatusPill>}
                        {s.curriculumType && <StatusPill>{s.curriculumType}</StatusPill>}
                        {s.admissionStatus !== "unverified" && (
                          <StatusPill tone={s.admissionStatus === "open" ? "good" : "neutral"}>
                            Admissions {s.admissionStatus}
                          </StatusPill>
                        )}
                      </div>
                      {s.hasTransportation === true && s.transportationVerified && (
                        <p className="mt-2 text-[11.5px] text-[#1a7a45]">Transport confirmed</p>
                      )}
                    </div>
                    </div>
                  </Link>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Guidance */}
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          <PolicyNote title="Ask about ratios">
            The number of trained adults per child matters more than the building. Ask how it changes during meals and
            outdoor play.
          </PolicyNote>
          <PolicyNote title="Confirm the pathway">
            If the school continues beyond the early years, check which board it follows and whether Grade 1 to 10 is
            taught on the same campus.
          </PolicyNote>
          <PolicyNote title="Get fees in writing">
            Ask for admission, monthly, transport, meals and uniform charges in writing before paying a deposit.
          </PolicyNote>
        </div>

        <div className="mt-8 rounded-[18px] border border-black/[0.07] bg-white p-5">
          <p className="text-[14px] font-semibold text-[#16181d]">Read the parents&apos; guide</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">
            What playgroup, nursery, kindergarten and Montessori mean in Nepal, and the questions worth asking on a visit.
          </p>
          <Link href="/p/early-childhood-education-guide-for-parents" className="link-arrow mt-3 inline-flex">
            Open the guide <span aria-hidden>›</span>
          </Link>
        </div>
      </div>
    </>
  );
}
