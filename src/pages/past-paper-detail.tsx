import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { notFound } from "@/shims/next-navigation";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs, StatusPill } from "@/components/ui-extras";
import { SafeHtml } from "@/components/ui";
import { getExamPaper, PAPER_KINDS } from "@/lib/queries";
import { breadcrumbJsonLd, canonical } from "@/lib/seo";
import { formatDate, safeHttpUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const { slug } = params;
  const paper = getExamPaper(slug);
  if (!paper) return { title: "Paper not found" };
  const description =
    paper.metaDescription ||
    `${PAPER_KINDS[paper.paperKind] ?? "Paper"} — ${paper.subject}, ${paper.examYear}${paper.boardOrBody ? ` (${paper.boardOrBody})` : ""}. Source and verification details on SARAS.`;
  return {
    title: paper.title,
    description,
    alternates: { canonical: canonical(`/past-papers/${paper.slug}`) },
    openGraph: {
      type: "article",
      url: canonical(`/past-papers/${paper.slug}`),
      siteName: "SARAS",
      title: `${paper.title} | SARAS`,
      description,
      images: [{ url: "/images/edu-past-papers.jpg", width: 1200, height: 900, alt: paper.title }],
    },
  };
}

export default function PaperDetailPage({ params }: Props) {
  const { slug } = params;
  const paper = getExamPaper(slug);
  if (!paper) notFound();

  const facts: { label: string; value: string | null }[] = [
    { label: "Paper type", value: PAPER_KINDS[paper.paperKind] ?? paper.paperKind },
    { label: "Examination year", value: `${paper.examYear}${paper.examYearBs ? ` (${paper.examYearBs})` : ""}` },
    { label: "Board / university", value: paper.boardOrBody },
    { label: "Programme", value: paper.programName && paper.programName !== paper.educationLevel ? paper.programName : null },
    { label: "Level", value: paper.educationLevel },
    { label: "Exam cycle", value: paper.examCycle },
    { label: "Semester", value: paper.semester },
    { label: "Subject", value: paper.subjectCode ? `${paper.subject} (${paper.subjectCode})` : paper.subject },
    { label: "Full marks", value: paper.fullMarks ? String(paper.fullMarks) : null },
    { label: "Pass marks", value: paper.passMarks ? String(paper.passMarks) : null },
    { label: "Duration", value: paper.durationMinutes ? `${paper.durationMinutes} minutes` : null },
  ];

  const rows = facts.filter((f) => f.value);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Quiz",
            name: paper.title,
            about: paper.subject,
            educationalLevel: paper.educationLevel,
            url: canonical(`/past-papers/${paper.slug}`),
            inLanguage: "en",
            isAccessibleForFree: true,
            publisher: { "@id": `${canonical("/")}/#organization` },
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Past & Model Papers", path: "/past-papers" },
            { name: paper.title, path: `/past-papers/${paper.slug}` },
          ]),
        ]}
      />

      <article className="container max-w-3xl py-8 md:py-12">
        <Breadcrumbs items={[{ href: "/past-papers", label: "Past & model papers" }, { label: paper.title }]} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusPill tone={paper.paperKind === "past_paper" ? "info" : "warn"}>
            {PAPER_KINDS[paper.paperKind] ?? paper.paperKind}
          </StatusPill>
          <StatusPill>{paper.examYear}</StatusPill>
          {paper.paperKind === "past_paper" ? (
            paper.authenticityVerified ? <StatusPill tone="good">Verified source</StatusPill> : <StatusPill tone="warn">Pending verification</StatusPill>
          ) : (
            <StatusPill>Practice only</StatusPill>
          )}
        </div>

        <h1 className="font-display mt-3 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#16181d] md:text-[2.4rem]">
          {paper.title}
        </h1>
        <p className="mt-2 text-[13.5px] text-[#6e7178]">
          {[paper.subject, paper.boardOrBody, paper.examCycle].filter(Boolean).join(" · ")}
        </p>

        <dl className="mt-6 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
          {rows.map((f) => (
            <div key={f.label} className="flex items-start justify-between gap-6 px-5 py-3">
              <dt className="shrink-0 text-[13px] text-[#6e7178]">{f.label}</dt>
              <dd className="text-right text-[13.5px] font-medium text-[#16181d]">{f.value}</dd>
            </div>
          ))}
        </dl>

        {safeHttpUrl(paper.pdfUrl, { allowRelative: true }) && (
          <a href={safeHttpUrl(paper.pdfUrl, { allowRelative: true })} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-5 w-full">
            Open paper (PDF)
          </a>
        )}

        {paper.questionsContent && (
          <section className="mt-8">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">Question paper</h2>
            <div className="mt-3">
              <SafeHtml html={paper.questionsContent} />
            </div>
          </section>
        )}

        {paper.hasSolution && paper.solutionContent && (
          <section className="mt-8">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">
              Answer solution {paper.solutionVerified ? "" : "(unverified)"}
            </h2>
            {!paper.solutionVerified && (
              <p className="mt-1 text-[12.5px] text-[#8b6829]">
                This solution has not yet been checked against the marking scheme. Treat it as a study aid only.
              </p>
            )}
            <div className="mt-3">
              <SafeHtml html={paper.solutionContent} />
            </div>
            {safeHttpUrl(paper.solutionPdfUrl, { allowRelative: true }) && (
              <a href={safeHttpUrl(paper.solutionPdfUrl, { allowRelative: true })} target="_blank" rel="noopener noreferrer" className="link-arrow mt-3 inline-flex">
                Open solution PDF <span aria-hidden>›</span>
              </a>
            )}
          </section>
        )}

        <section className="mt-10 rounded-[16px] border border-black/[0.07] bg-white p-5">
          <h2 className="text-[14px] font-semibold text-[#16181d]">Source &amp; verification</h2>
          <ul className="mt-2 space-y-1.5 text-[13px] text-[#6e7178]">
            <li>
              <span className="font-medium text-[#424245]">Source:</span> {paper.sourceName}
            </li>
            {safeHttpUrl(paper.sourceUrl) && (
              <li>
                <span className="font-medium text-[#424245]">Official link:</span>{" "}
                <a href={safeHttpUrl(paper.sourceUrl)} target="_blank" rel="noopener noreferrer nofollow" className="text-[#1f3a93] hover:underline">
                  View source
                </a>
              </li>
            )}
            <li>
              <span className="font-medium text-[#424245]">Authenticity:</span>{" "}
              {paper.paperKind !== "past_paper"
                ? "Original practice set — not a historical past examination paper"
                : paper.authenticityVerified
                  ? `Verified${paper.verifiedAt ? ` on ${formatDate(paper.verifiedAt)}` : ""}`
                  : "Pending verification"}
            </li>
            {paper.verificationNote && (
              <li>
                <span className="font-medium text-[#424245]">Note:</span> {paper.verificationNote}
              </li>
            )}
          </ul>
          <p className="mt-3 text-[11.5px] leading-relaxed text-[#6e7178]">
            Examination papers remain the property of the examining board or university. SARAS links to official
            publications and does not republish copyrighted papers without permission.
          </p>
        </section>

        {paper.related.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-[1.25rem] font-semibold tracking-[-0.022em] text-[#16181d]">More {paper.subject} papers</h2>
            <ul className="mt-3 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
              {paper.related.map((r) => (
                <li key={r.id}>
                  <Link href={`/past-papers/${r.slug}`} className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#fbfbfa]">
                    <span className="text-[14px] font-medium text-[#16181d] transition-colors group-hover:text-[#1f3a93]">
                      {r.examYear} · {r.title}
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
