import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { JsonLd } from "@/components/json-ld";
import { FilterBar } from "@/components/client";
import { ChipRow, EmptyState, PageHero, SectionTitle } from "@/components/ui";
import { InstitutionLogo } from "@/components/institution-logo";
import { StatusPill } from "@/components/ui-extras";
import { breadcrumbJsonLd, canonical } from "@/lib/seo";
import { searchFilterOptions, searchWithFacets, suggestSearch } from "@/lib/queries";
import { placeLabel } from "@/lib/copy";
import { inferInstitutionKind } from "@/lib/media";
import { instHref, qsHref } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search schools, colleges, notes & past papers",
  description:
    "Search the SARAS directory by institution, education level, district, degree, university, subject and year. Find schools, colleges, universities, study notes and examination papers.",
  alternates: { canonical: canonical("/search") },
  // Search result pages are parameterised; keep them out of the index.
  robots: { index: false, follow: true },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function SearchPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const sp = searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type) || "";
  const level = one(sp.level) || undefined;
  const district = one(sp.district) || undefined;
  const degree = one(sp.degree) || undefined;
  const university = one(sp.university) || undefined;
  const subject = one(sp.subject) || undefined;
  const year = one(sp.year) || undefined;

  const [results, options] = [
    searchWithFacets(q, { type: type || undefined, level, district, degree, university, subject, year }),
    searchFilterOptions(),
  ];

  const hasQuery = Boolean(q || type || level || district || degree || university || subject || year);

  const groups = [
    {
      key: "institutions",
      title: "Schools & colleges",
      items: results.institutions.map((i) => ({
        href: `${instHref(i.levels)}/${i.slug}`,
        title: i.name,
        subtitle: [placeLabel(i, ""), i.instituteType].filter(Boolean).join(" · "),
        logo: i.logo,
        kind: inferInstitutionKind(i.levels),
        slug: i.slug,
      })),
    },
    {
      key: "universities",
      title: "Universities",
      items: results.universities.map((u) => ({
        href: `/universities/${u.slug}`,
        title: u.fullname,
        subtitle: [u.city, u.country].filter(Boolean).join(", "),
        logo: null,
        kind: "university" as const,
        slug: u.slug,
      })),
    },
    {
      key: "degrees",
      title: "Degrees",
      items: results.degrees.map((d) => ({ href: `/degree/${d.slug}`, title: d.title, subtitle: d.shortName ?? "", logo: null, kind: "college" as const, slug: d.slug })),
    },
    {
      key: "disciplines",
      title: "Disciplines",
      items: results.disciplines.map((d) => ({ href: `/disciplines/${d.slug}`, title: d.title, subtitle: "Field of study", logo: null, kind: "college" as const, slug: d.slug })),
    },
    {
      key: "notes",
      title: "Study notes",
      items: results.notes.map((n) => ({ href: `/notes/${n.slug}`, title: n.title, subtitle: [n.subject, n.level, n.chapter ? `Chapter ${n.chapter}` : null].filter(Boolean).join(" · "), logo: null, kind: "school" as const, slug: n.slug })),
    },
    {
      key: "papers",
      title: "Past & model papers",
      items: results.papers.map((p) => ({
        href: `/past-papers/${p.slug}`,
        title: p.title,
        subtitle: [p.subject, String(p.year), p.kind === "past_paper" ? "Past paper" : p.kind === "sample_set" ? "Sample set" : "Model paper"].filter(Boolean).join(" · "),
        logo: null,
        kind: "college" as const,
        slug: p.slug,
      })),
    },
    {
      key: "scholarships",
      title: "Scholarships",
      items: results.scholarships.map((x) => ({ href: `/scholarship/${x.slug}`, title: x.name, subtitle: x.category ?? "Scholarship", logo: null, kind: "college" as const, slug: x.slug })),
    },
    {
      key: "consultancies",
      title: "Study abroad consultancies",
      items: results.consultancies.map((c) => ({ href: `/consultancy/${c.slug}`, title: c.title, subtitle: [c.district, c.destination].filter(Boolean).join(" · ") || "Consultancy", logo: null, kind: "consultancy" as const, slug: c.slug })),
    },
    {
      key: "exams",
      title: "Entrance exams",
      items: results.exams.map((e) => ({ href: `/exams/${e.slug}`, title: e.title, subtitle: "Entrance exam", logo: null, kind: "college" as const, slug: e.slug })),
    },
    {
      key: "jobs",
      title: "Student jobs",
      items: results.jobs.map((j) => ({ href: `/vacancies/${j.slug}`, title: j.title, subtitle: [j.organization, j.jobType].filter(Boolean).join(" · "), logo: null, kind: "college" as const, slug: j.slug })),
    },
  ].filter((g) => g.items.length > 0);

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const typeChips = [
    { value: "institution", label: "Institutions" },
    { value: "notes", label: "Notes" },
    { value: "papers", label: "Papers" },
    { value: "degrees", label: "Degrees" },
  ];

  const better = q && groups.length === 0 ? suggestSearch(q) : null;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Search", path: "/search" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            url: canonical("/search"),
            name: "SARAS search",
            potentialAction: {
              "@type": "SearchAction",
              target: { "@type": "EntryPoint", urlTemplate: `${canonical("/search")}?q={search_term_string}` },
              "query-input": "required name=search_term_string",
            },
          },
        ]}
      />

      <PageHero
        title={q ? `Results for “${q}”` : "Search SARAS"}
        h1={q ? `Results for “${q}”` : "Search the directory"}
        eyebrow="Multi-facet search"
        description="Search institutions, notes, papers, degrees and jobs. Combine a text query with level, district, degree, university, subject and year filters."
        count={hasQuery ? total : undefined}
        countLabel="Results"
      >
        <ChipRow label="Show" pathname="/search" param="type" active={type} base={{ q, level, district, degree, university, subject, year }} items={typeChips} />
      </PageHero>

      <div className="container py-10 md:py-12">
        <FilterBar
          q={q}
          placeholder="Search anything: colleges, notes, papers, degrees…"
          fields={[
            {
              name: "level",
              label: "All levels",
              value: level,
              options: [
                { value: "early", label: "Early childhood & schools" },
                { value: "college", label: "Colleges" },
                { value: "school", label: "Schools" },
                { value: "Higher Secondary (+2)", label: "Higher Secondary (+2)" },
                { value: "Secondary", label: "Secondary" },
                { value: "Bachelor's", label: "Bachelor's" },
                { value: "Master's", label: "Master's" },
                { value: "Entrance Preparation", label: "Entrance preparation" },
              ],
            },
            { name: "district", label: "All districts", value: district, options: options.districts.map((d) => ({ value: d, label: d })) },
            { name: "degree", label: "All degrees", value: degree, options: options.degrees },
            { name: "university", label: "All universities", value: university, options: options.universities },
            { name: "subject", label: "All subjects", value: subject, options: options.subjects.map((x) => ({ value: x, label: x })) },
          ]}
        />

        <div className="mt-8 space-y-10">
          {!hasQuery && (
            <EmptyState
              title="Start with a name or a filter"
              message="Try “BSc CSIT”, “Kathmandu”, “Physics notes” or pick a level above. You can also open the notes and papers sections directly."
              href="/notes"
              linkLabel="Browse study notes"
            />
          )}
          {hasQuery && groups.length === 0 && (
            <EmptyState
              title="No matching results"
              message={better ? `Did you mean “${better}”?` : "Try a shorter or more general term, or clear a filter to widen the search."}
              href={better ? qsHref("/search", { q: better }) : "/search"}
              linkLabel={better ? `Search for “${better}”` : "Clear search"}
            />
          )}
          {groups.map((g) => (
            <section key={g.key}>
              <SectionTitle title={`${g.title} (${g.items.length})`} />
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((it) => (
                  <li key={`${g.key}-${it.slug}`}>
                    <Link
                      href={it.href}
                      className="group flex items-center gap-3 rounded-[14px] border border-black/[0.07] bg-white p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_16px_36px_-30px_rgba(0,0,0,0.4)]"
                    >
                      {g.key === "institutions" || g.key === "universities" ? (
                        <InstitutionLogo name={it.title} logo={it.logo} kind={it.kind} size={40} />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#f5f4f0] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e7178]">
                          {g.title.slice(0, 2)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block line-clamp-1 text-[14px] font-semibold text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                          {it.title}
                        </span>
                        {it.subtitle && <span className="mt-0.5 block truncate text-[12px] text-[#6e7178]">{it.subtitle}</span>}
                      </span>
                      <span aria-hidden className="shrink-0 text-[#c7c7cc] group-hover:text-[#1f3a93]">
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {hasQuery && (
          <div className="mt-12 flex flex-wrap gap-2 border-t border-black/[0.07] pt-6">
            <span className="text-[12px] font-medium text-[#6e7178]">Jump to:</span>
            {[
              { href: "/colleges", label: "Colleges" },
              { href: "/schools", label: "Schools" },
              { href: "/early-childhood", label: "Early childhood" },
              { href: "/notes", label: "Study notes" },
              { href: "/past-papers", label: "Past papers" },
              { href: "/universities", label: "Universities" },
              { href: "/degree", label: "Degrees" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="chip">
                {l.label}
              </Link>
            ))}
          </div>
        )}

        {hasQuery && type === "papers" && results.papers.length === 0 && (
          <div className="mt-8 rounded-[16px] border border-black/[0.07] bg-[#fbfbfa] p-5">
            <p className="text-[13.5px] font-semibold text-[#16181d]">No verified papers for this search</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#6e7178]">
              SARAS publishes an examination paper only after confirming its year and source.{" "}
              <StatusPill tone="warn">Nothing fabricated</StatusPill>
            </p>
          </div>
        )}
      </div>
    </>
  );
}
