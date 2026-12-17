import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { JsonLd } from "@/components/json-ld";
import { ChipRow, EmptyState, PageHero, Pagination, SectionTitle } from "@/components/ui";
import { AdSlot } from "@/components/ads";
import { FilterBar } from "@/components/client";
import { breadcrumbJsonLd, canonical, collectionPageJsonLd, itemListJsonLd } from "@/lib/seo";
import { listStudyNotes, noteFacets, NOTE_TYPES } from "@/lib/queries";
import { CATEGORY_IMAGES } from "@/lib/media";

export const dynamic = "force-dynamic";

const TITLE = "Study Notes & Learning Materials — Nepal Curriculum";
const DESCRIPTION =
  "Free, organised study notes for Nepal: subject-wise and chapter-wise notes, definitions, formulas, short and long questions, numericals and revision summaries.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical("/notes") },
  keywords: ["study notes nepal", "class 11 notes", "class 12 notes", "neb notes", "chapter wise notes"],
  openGraph: {
    type: "website",
    url: canonical("/notes"),
    siteName: "SARAS",
    title: `${TITLE} | SARAS`,
    description: DESCRIPTION,
    images: [{ url: CATEGORY_IMAGES.studyNotes, width: 1200, height: 900, alt: "Open study notebook on a wooden desk" }],
  },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function NotesPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const sp = searchParams;
  const q = one(sp.q).trim();
  const level = one(sp.level) || undefined;
  const subject = one(sp.subject) || undefined;
  const noteType = one(sp.noteType) || undefined;
  const academicYear = one(sp.academicYear) || undefined;
  const page = Number.parseInt(one(sp.page), 10) || undefined;

  const [result, facets] = [
    listStudyNotes({ q, level, subject, noteType, academicYear, page }),
    noteFacets(),
  ];

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(TITLE, DESCRIPTION, "/notes"),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Study Notes", path: "/notes" },
          ]),
          itemListJsonLd(
            "Study notes",
            "/notes",
            result.items.map((n) => ({ name: n.title, url: `/notes/${n.slug}` })),
          ),
        ]}
      />

      <PageHero
        title={TITLE}
        h1="Study notes & learning materials"
        eyebrow="Academic resources"
        description="Organised by education level, subject, chapter and note type — definitions, formulas, worked numericals and revision summaries."
        image={CATEGORY_IMAGES.studyNotes}
        imageAlt="Open study notebook, eyeglasses and pencil on a wooden desk"
        count={result.total}
        countLabel="Notes"
      >
        <ChipRow
          dark
          label="Level"
          pathname="/notes"
          param="level"
          active={level}
          base={{ q, subject, noteType, academicYear }}
          items={facets.levels.map((x) => ({ value: x, label: x }))}
        />
        <div className="mt-3">
          <ChipRow
            dark
            label="Subject"
            pathname="/notes"
            param="subject"
            active={subject}
            base={{ q, level, noteType, academicYear }}
            items={facets.subjects.map((x) => ({ value: x, label: x }))}
          />
        </div>
      </PageHero>

      <div className="container py-10 md:py-12">
        <div className="mb-6 empty:hidden">
          <AdSlot page="notes" position="listing-card" />
        </div>
        <FilterBar
          q={q}
          placeholder="Search notes by topic, chapter or subject…"
          fields={[
            { name: "level", label: "All levels", value: level, options: facets.levels.map((x) => ({ value: x, label: x })) },
            { name: "subject", label: "All subjects", value: subject, options: facets.subjects.map((x) => ({ value: x, label: x })) },
            {
              name: "noteType",
              label: "All note types",
              value: noteType,
              options: Object.entries(NOTE_TYPES).map(([value, label]) => ({ value, label })),
            },
            {
              name: "academicYear",
              label: "All years",
              value: academicYear,
              options: facets.academicYears.map((x) => ({ value: x, label: x })),
            },
          ]}
        />

        <div className="mt-8">
          {result.items.length === 0 ? (
            <EmptyState
              title="No notes match your filters"
              message="Try a broader subject, a different level, or clear the filters. Notes are added as they are written and reviewed."
              href="/notes"
              linkLabel="Clear all filters"
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/notes/${n.slug}`}
                    className="group flex h-full flex-col rounded-[18px] border border-black/[0.07] bg-white p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_18px_40px_-30px_rgba(0,0,0,0.4)]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#1f3a93]/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#18307a]">
                        {n.subject}
                      </span>
                      <span className="text-[11.5px] text-[#6e7178]">
                        {n.educationLevel}
                        {n.academicYear ? ` · ${n.academicYear}` : ""}
                      </span>
                    </div>
                    <h3 className="mt-2.5 line-clamp-2 font-display text-[16px] font-semibold leading-snug tracking-[-0.015em] text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                      {n.title}
                    </h3>
                    {n.summary && <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#6e7178]">{n.summary}</p>}
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-black/[0.06] pt-3.5 text-[11.5px]">
                      <span className="font-medium text-[#424245]">{NOTE_TYPES[n.noteType] ?? "Note"}</span>
                      {n.chapterNumber ? <span className="text-[#6e7178]">· Chapter {n.chapterNumber}</span> : null}
                      <span
                        className={`ml-auto rounded-full px-2 py-0.5 font-medium ${
                          n.isVerified ? "bg-[#1d8a4e]/10 text-[#1a7a45]" : "bg-[#b88c3e]/14 text-[#8b6829]"
                        }`}
                      >
                        {n.isVerified ? "Reviewed" : "Pending review"}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Pagination pathname="/notes" params={{ q, level, subject, noteType, academicYear }} page={result.page} pages={result.pages} />

        <div className="mt-14">
        <SectionTitle
          eyebrow="Accuracy policy"
          title="How SARAS study notes are published"
          description="Every note states its curriculum reference and whether a subject teacher has reviewed it."
        />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Curriculum-referenced",
              body: "Notes follow the published NEB, university or board syllabus and cite the chapter they belong to.",
            },
            {
              title: "Clearly reviewed or pending",
              body: "A note is labelled “Reviewed” only after a subject teacher checks it. Otherwise it is shown as pending review.",
            },
            {
              title: "No copied material",
              body: "Notes are written and attributed by SARAS contributors. Downloaded textbooks and third-party past papers are never republished.",
            },
          ].map((c) => (
            <div key={c.title} className="rounded-[16px] border border-black/[0.07] bg-[#fbfbfa] p-5">
              <p className="text-[14.5px] font-semibold text-[#16181d]">{c.title}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#6e7178]">{c.body}</p>
            </div>
          ))}
        </div>
        </div>

        <div className="mt-10 rounded-[18px] border border-black/[0.07] bg-white p-5">
          <p className="text-[14px] font-semibold text-[#16181d]">Looking for examination papers?</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">
            Past and model papers are kept in a separate section, with the exam year and source shown on every paper.
          </p>
          <Link href="/past-papers" className="link-arrow mt-3 inline-flex">
            Open past &amp; model papers <span aria-hidden>›</span>
          </Link>
        </div>
      </div>
    </>
  );
}
