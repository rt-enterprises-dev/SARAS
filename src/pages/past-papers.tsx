import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { JsonLd } from "@/components/json-ld";
import { AdSlot } from "@/components/ads";
import { FilterBar } from "@/components/client";
import { ChipRow, EmptyState, PageHero, Pagination, SectionTitle } from "@/components/ui";
import { PolicyNote, StatusPill } from "@/components/ui-extras";
import { breadcrumbJsonLd, canonical, collectionPageJsonLd, itemListJsonLd } from "@/lib/seo";
import { listExamPapers, paperFacets, PAPER_KINDS } from "@/lib/queries";
import { CATEGORY_IMAGES } from "@/lib/media";

export const dynamic = "force-dynamic";

const TITLE = "Past & Model Exam Papers | Verified Year by Year";
const DESCRIPTION =
  "Previous-year examination papers and clearly separated model papers for Nepal, organised by year, subject, level and board. Exam year and source are shown on every paper.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical("/past-papers") },
  keywords: ["past papers nepal", "neb past question", "model question paper nepal", "tu old question"],
  openGraph: {
    type: "website",
    url: canonical("/past-papers"),
    siteName: "SARAS",
    title: `${TITLE} | SARAS`,
    description: DESCRIPTION,
    images: [{ url: CATEGORY_IMAGES.pastPapers, width: 1200, height: 900, alt: "Stacked examination papers on a desk" }],
  },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function PastPapersPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const sp = searchParams;
  const q = one(sp.q).trim();
  const paperKind = one(sp.paperKind) || undefined;
  const level = one(sp.level) || undefined;
  const subject = one(sp.subject) || undefined;
  const yearRaw = one(sp.year);
  const year = Number.parseInt(yearRaw, 10) || undefined;
  const page = Number.parseInt(one(sp.page), 10) || undefined;

  const [result, facets] = [
    listExamPapers({ q, paperKind, level, subject, year, page }),
    paperFacets(),
  ];

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(TITLE, DESCRIPTION, "/past-papers"),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Past & Model Papers", path: "/past-papers" },
          ]),
          itemListJsonLd(
            "Past and model examination papers",
            "/past-papers",
            result.items.map((p) => ({ name: p.title, url: `/past-papers/${p.slug}` })),
          ),
        ]}
      />

      <PageHero
        title={TITLE}
        h1="Past &amp; model exam papers"
        eyebrow="Examination archive"
        description="Model papers and practice sets, kept apart from real past papers. Every paper shows its kind, year and source. Real past papers are added once their source is confirmed."
        image={CATEGORY_IMAGES.pastPapers}
        imageAlt="Neatly stacked archival examination booklets and study papers on a desk"
        count={result.total}
        countLabel="Papers"
      >
        <ChipRow
          dark
          label="Paper type"
          pathname="/past-papers"
          param="paperKind"
          active={paperKind}
          base={{ q, level, subject, year: yearRaw }}
          items={Object.entries(PAPER_KINDS).map(([value, label]) => ({ value, label }))}
        />
        {facets.years.length > 0 && (
          <div className="mt-3">
            <ChipRow
              dark
              label="Year"
              pathname="/past-papers"
              param="year"
              active={yearRaw}
              base={{ q, level, subject, paperKind }}
              items={facets.years.map((y) => ({ value: String(y), label: String(y) }))}
            />
          </div>
        )}
      </PageHero>

      <div className="container py-10 md:py-12">
        <div className="mb-6 empty:hidden">
          <AdSlot page="past-papers" position="listing-card" />
        </div>
        <FilterBar
          q={q}
          placeholder="Search by subject, board or programme…"
          fields={[
            { name: "paperKind", label: "All paper types", value: paperKind, options: Object.entries(PAPER_KINDS).map(([value, label]) => ({ value, label })) },
            { name: "level", label: "All levels", value: level, options: facets.levels.map((x) => ({ value: x, label: x })) },
            { name: "subject", label: "All subjects", value: subject, options: facets.subjects.map((x) => ({ value: x, label: x })) },
            { name: "year", label: "All years", value: yearRaw || undefined, options: facets.years.map((y) => ({ value: String(y), label: String(y) })) },
          ]}
        />

        <div className="mt-8">
          {result.items.length === 0 ? (
            <div className="space-y-6">
              <EmptyState
                title={paperKind === "past_paper" ? "No verified past papers published yet" : q || level || subject || year ? "No papers match your filters" : "No papers published yet"}
                message="SARAS publishes an authentic past paper only after its year and source have been confirmed. Nothing is invented to fill this page."
                href={q || paperKind || level || subject || year ? "/past-papers" : undefined}
                linkLabel={q || paperKind || level || subject || year ? "Clear all filters" : undefined}
              />
              <div className="grid gap-4 md:grid-cols-3">
                <PolicyNote title="Year is always shown">
                  A paper is labelled with its exact examination year and the board or university that set it.
                </PolicyNote>
                <PolicyNote title="Past ≠ model">
                  Actual past papers and model or sample sets are stored and labelled separately, so you always know
                  what you are practising.
                </PolicyNote>
                <PolicyNote title="Solutions need checking">
                  An answer solution appears only when it has been checked. Otherwise the paper is shown without one.
                </PolicyNote>
              </div>
              <div className="rounded-[16px] border border-black/[0.07] bg-white p-5">
                <p className="text-[14px] font-semibold text-[#16181d]">Have an official paper to contribute?</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">
                  Send the PDF with its year and source. We verify it with the board, university or institution before
                  publishing.
                </p>
                <Link href="/contact?subject=Exam%20paper%20submission" className="link-arrow mt-3 inline-flex">
                  Submit a paper <span aria-hidden>›</span>
                </Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
              {result.items.map((p) => (
                <li key={p.id}>
                  <Link href={`/past-papers/${p.slug}`} className="group flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#fbfbfa] md:flex-row md:items-center md:px-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone={p.paperKind === "past_paper" ? "info" : "warn"}>
                          {PAPER_KINDS[p.paperKind] ?? p.paperKind}
                        </StatusPill>
                        <span className="text-[11.5px] text-[#6e7178] tabular-nums">
                          {p.examYear}
                          {p.examYearBs ? ` · ${p.examYearBs}` : ""}
                        </span>
                        {p.paperKind === "past_paper" ? (
                          p.authenticityVerified ? <StatusPill tone="good">Verified source</StatusPill> : <StatusPill tone="warn">Pending verification</StatusPill>
                        ) : (
                          <StatusPill>Practice only</StatusPill>
                        )}
                      </div>
                      <p className="mt-1.5 text-[15.5px] font-semibold tracking-[-0.012em] text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                        {p.title}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#6e7178]">
                        {[p.subject, p.boardOrBody, p.educationLevel, p.examCycle].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[12px] text-[#6e7178]">
                      {p.hasSolution && p.solutionVerified && <StatusPill tone="good">Solution</StatusPill>}
                      {p.pdfUrl && <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 font-medium">PDF</span>}
                      <span aria-hidden className="text-[#c7c7cc] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1f3a93]">
                        ›
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Pagination pathname="/past-papers" params={{ q, paperKind, level, subject, year: yearRaw }} page={result.page} pages={result.pages} />

        <div className="mt-14">
          <SectionTitle
            eyebrow="Trust"
            title="How SARAS verifies examination papers"
            description="We would rather show an empty section than a paper labelled with the wrong year."
          />
          <div className="grid gap-4 md:grid-cols-3">
            <PolicyNote title="Source recorded">
              Each paper records the board, university or institution it came from, with a link to the official notice
              where one exists.
            </PolicyNote>
            <PolicyNote title="Year confirmed">
              The examination year is checked against the official routine or result publication for that session.
            </PolicyNote>
            <PolicyNote title="No generated papers">
              SARAS never presents generated questions as a real past paper. Model papers are labelled as model papers.
            </PolicyNote>
          </div>
        </div>
      </div>
    </>
  );
}
