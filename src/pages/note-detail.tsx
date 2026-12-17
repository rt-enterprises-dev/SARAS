import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { notFound } from "@/shims/next-navigation";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs } from "@/components/ui-extras";
import { SafeHtml } from "@/components/ui";
import { getStudyNote, NOTE_TYPES } from "@/lib/queries";
import { breadcrumbJsonLd, canonical } from "@/lib/seo";
import { formatDate, safeHttpUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const { slug } = params;
  const note = getStudyNote(slug);
  if (!note) return { title: "Note not found" };
  const description = note.metaDescription || note.summary || `${note.title} — study note on SARAS.`;
  const image = note.coverImage || "/images/edu-study-notes.jpg";
  return {
    title: note.title,
    description,
    alternates: { canonical: canonical(`/notes/${note.slug}`) },
    robots: note.isVerified ? undefined : { index: true, follow: true },
    openGraph: {
      type: "article",
      url: canonical(`/notes/${note.slug}`),
      siteName: "SARAS",
      title: `${note.title} | SARAS`,
      description,
      images: [{ url: image, width: 1200, height: 900, alt: note.title }],
    },
  };
}

export default function NoteDetailPage({ params }: Props) {
  const { slug } = params;
  const note = getStudyNote(slug);
  if (!note) notFound();

  const meta = [
    note.educationLevel,
    note.academicYear,
    note.subject,
    note.chapterNumber ? `Chapter ${note.chapterNumber}${note.chapterTitle ? `: ${note.chapterTitle}` : ""}` : note.chapterTitle,
    NOTE_TYPES[note.noteType] ?? note.noteType,
  ].filter(Boolean) as string[];

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "LearningResource",
            name: note.title,
            description: note.summary || note.metaDescription || note.title,
            url: canonical(`/notes/${note.slug}`),
            learningResourceType: NOTE_TYPES[note.noteType] ?? "Study note",
            educationalLevel: note.educationLevel,
            educationalAlignment: { "@type": "AlignmentObject", alignmentType: "educationalSubject", targetName: note.subject },
            inLanguage: "en",
            datePublished: note.createdAt ? new Date(note.createdAt).toISOString() : undefined,
            isAccessibleForFree: true,
            author: { "@type": "Organization", name: note.authorName || "SARAS Editorial" },
            publisher: { "@id": `${canonical("/")}/#organization` },
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Study Notes", path: "/notes" },
            { name: note.title, path: `/notes/${note.slug}` },
          ]),
        ]}
      />

      <article className="container max-w-3xl py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/notes", label: "Study notes" }, { label: note.title }]} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#1f3a93]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#18307a]">
            {note.subject}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              note.isVerified ? "bg-[#1d8a4e]/10 text-[#1a7a45]" : "bg-[#b88c3e]/14 text-[#8b6829]"
            }`}
          >
            {note.isVerified ? `Reviewed${note.reviewerName ? ` by ${note.reviewerName}` : ""}` : "Pending subject review"}
          </span>
        </div>

        <h1 className="font-display mt-3 text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#16181d] md:text-[2.5rem]">
          {note.title}
        </h1>
        <p className="mt-2 text-[13.5px] text-[#6e7178]">{meta.join(" · ")}</p>
        {note.summary && <p className="mt-4 text-[16px] leading-relaxed text-[#424245]">{note.summary}</p>}

        {!note.isVerified && (
          <div className="mt-5 rounded-[14px] border border-[#b88c3e]/30 bg-[#fdf8ee] p-4">
            <p className="text-[13px] font-semibold text-[#8b6829]">This note is awaiting subject-teacher review</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#6e7178]">
              The content follows the published curriculum reference below, but a subject teacher has not yet signed it
              off. If you find an error, tell us and we will correct it.
            </p>
          </div>
        )}

        {note.content && (
          <section className="mt-8">
            <SafeHtml html={note.content} />
          </section>
        )}

        {note.keyConcepts.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">Definitions &amp; key concepts</h2>
            <dl className="mt-4 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
              {note.keyConcepts.map((c) => (
                <div key={c.term} className="px-5 py-4">
                  <dt className="text-[14.5px] font-semibold text-[#16181d]">{c.term}</dt>
                  <dd className="mt-1 text-[13.5px] leading-relaxed text-[#424245]">{c.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {note.formulas.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">Formulas &amp; summaries</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {note.formulas.map((f) => (
                <li key={f.label} className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">{f.label}</p>
                  <p className="mt-1.5 font-mono text-[15px] text-[#16181d]">{f.formula}</p>
                  {f.note && <p className="mt-1.5 text-[12.5px] text-[#6e7178]">{f.note}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {note.questions.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">Questions &amp; answers</h2>
            <div className="mt-4 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
              {note.questions.map((q, i) => (
                <details key={`${q.question}-${i}`} className="group px-5 py-4 open:bg-[#fbfbfa]">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                    <span className="text-[14.5px] font-medium leading-snug text-[#16181d]">
                      <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1f3a93]">
                        {q.type}
                        {q.marks ? ` · ${q.marks} mark${q.marks === 1 ? "" : "s"}` : ""}
                      </span>
                      <br />
                      {q.question}
                    </span>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[13px] text-[#424245] transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  {q.options && q.options.length > 0 && (
                    <ol className="mt-2.5 list-[upper-alpha] space-y-1 pl-5 text-[13.5px] text-[#424245]">
                      {q.options.map((opt, oi) => (
                        <li key={oi}>{opt}</li>
                      ))}
                    </ol>
                  )}
                  {q.answer && <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#424245]">{q.answer}</p>}
                </details>
              ))}
            </div>
          </section>
        )}

        <section className="mt-10 rounded-[16px] border border-black/[0.07] bg-white p-5">
          <h2 className="text-[14px] font-semibold text-[#16181d]">Source &amp; attribution</h2>
          <ul className="mt-2 space-y-1.5 text-[13px] text-[#6e7178]">
            {note.sourceReference && (
              <li>
                <span className="font-medium text-[#424245]">Curriculum reference:</span> {note.sourceReference}
              </li>
            )}
            {safeHttpUrl(note.sourceUrl) && (
              <li>
                <span className="font-medium text-[#424245]">Source link:</span>{" "}
                <a href={safeHttpUrl(note.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                  View reference
                </a>
              </li>
            )}
            <li>
              <span className="font-medium text-[#424245]">Author:</span> {note.authorName || "SARAS Editorial"}
            </li>
            <li>
              <span className="font-medium text-[#424245]">Review status:</span>{" "}
              {note.isVerified
                ? `Reviewed${note.reviewerName ? ` by ${note.reviewerName}` : ""}${note.verifiedAt ? ` on ${formatDate(note.verifiedAt)}` : ""}`
                : "Pending subject-teacher review"}
            </li>
            {note.updatedAt && (
              <li>
                <span className="font-medium text-[#424245]">Last updated:</span> {formatDate(note.updatedAt)}
              </li>
            )}
          </ul>
          {safeHttpUrl(note.pdfUrl, { allowRelative: true }) && (
            <a href={safeHttpUrl(note.pdfUrl, { allowRelative: true })} target="_blank" rel="noopener noreferrer" className="btn btn-outline mt-4 w-full">
              Download PDF
            </a>
          )}
        </section>

        {note.related.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-[1.25rem] font-semibold tracking-[-0.022em] text-[#16181d]">More {note.subject} notes</h2>
            <ul className="mt-3 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
              {note.related.map((r) => (
                <li key={r.id}>
                  <Link href={`/notes/${r.slug}`} className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#fbfbfa]">
                    <span className="text-[14px] font-medium text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                      {r.chapterNumber ? `${r.chapterNumber}. ` : ""}
                      {r.title}
                    </span>
                    <span aria-hidden className="text-[#c7c7cc] group-hover:text-[#1f3a93]">
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </>
  );
}
