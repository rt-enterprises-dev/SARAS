"use client";
// Admission calendar: admission dates and scholarship deadlines, with entrance exams beside them.
// A date is called "Confirmed" only after SARAS checked it against an official notice.
import { useState } from "react";
import Link from "@/shims/next-link";
import { JsonLd } from "@/components/json-ld";
import { PageHero, SectionTitle } from "@/components/ui";
import { store } from "@/db/store";
import { listExams, listPrograms } from "@/lib/queries";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { STATIC_PAGES, formatDate, formatDateLabel, instHref, safeHttpUrl } from "@/lib/site";
import { isPast } from "@/lib/site-data";

type Entry = { key: string; type: "Admission" | "Scholarship"; title: string; href: string | null; place: string; opens: string | null; closes: string | null; exam: string | null; notice: string; source: string | undefined; confirmed: boolean; last: string };

function entries(): Entry[] {
  const inst = new Map(store.institutions.map((i) => [i.id, i]));
  const degree = new Map(store.degrees.map((d) => [d.id, d]));
  const admissions = store.admissionDeadlines.map((d): Entry => {
    const i = d.institutionId ? inst.get(d.institutionId) : undefined;
    const dates = [d.opensOn, d.closesOn, d.examOn].filter((x): x is string => Boolean(x)).sort();
    return {
      key: `a${d.id}`, type: "Admission", title: d.title, href: i ? `${instHref(i.levels)}/${i.slug}` : null, place: [i?.name, d.degreeId ? degree.get(d.degreeId)?.shortName : null].filter(Boolean).join(" · "),
      opens: d.opensOn, closes: d.closesOn, exam: d.examOn, notice: d.notice ?? "", source: safeHttpUrl(d.sourceUrl), confirmed: d.verificationStatus === "verified", last: dates[dates.length - 1] ?? "",
    };
  });
  const scholarships = store.scholarships.filter((s) => s.deadlineOn).map((s): Entry => ({
    key: `s${s.id}`, type: "Scholarship", title: s.name, href: `/scholarship/${s.slug}`, place: s.provider ?? "", opens: s.opensOn ?? null, closes: s.deadlineOn ?? null, exam: null, notice: "",
    source: safeHttpUrl(s.applicationUrl), confirmed: s.verificationStatus === "verified", last: s.deadlineOn as string,
  }));
  return [...admissions, ...scholarships];
}

/** The next date that has not passed yet, so the list starts with what matters soonest. */
const nextDate = (e: Entry) => [e.opens, e.closes, e.exam].filter((d): d is string => Boolean(d) && !isPast(d)).sort()[0] ?? e.last;

function DateLine({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className={isPast(value) ? "text-[#6e7178] line-through" : "text-[#16181d]"}>
      <dt className="inline text-[12.5px]">{label}: </dt>
      <dd className="inline text-[13px] font-medium">{formatDate(value)}</dd>
    </div>
  );
}

function Item({ e, past }: { e: Entry; past?: boolean }) {
  return (
    <li className={`rounded-[14px] border border-black/[0.07] bg-white p-4 ${past ? "opacity-75" : ""}`}>
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#6e7178]">
        <span>{e.type}</span>
        <span className={`rounded-full px-2 py-0.5 font-medium ${past ? "bg-black/[0.05] text-[#424245]" : e.confirmed ? "bg-[#1d8a4e]/10 text-[#1a7a45]" : "bg-[#b88c3e]/14 text-[#7a5a20]"}`}>{past ? "Closed" : e.confirmed ? "Confirmed" : "Not confirmed"}</span>
      </div>
      <p className="mt-1.5 text-[15px] font-medium text-[#1d1d1f]">{e.href ? <Link href={e.href} className="hover:text-[#1f3a93] hover:underline">{e.title}</Link> : e.title}</p>
      {e.place && <p className="text-[13px] text-[#6e7178]">{e.place}</p>}
      <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <DateLine label="Opens" value={e.opens} />
        <DateLine label="Deadline" value={e.closes} />
        <DateLine label="Exam" value={e.exam} />
      </dl>
      {e.notice && <p className="mt-2 text-[13px] leading-relaxed text-[#424245]">{e.notice}</p>}
      {e.source && (
        <a href={e.source} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-block text-[13px] text-[#1f3a93] hover:underline">
          Official notice ↗
        </a>
      )}
    </li>
  );
}

export default function AdmissionPage() {
  const meta = STATIC_PAGES.admission;
  const [filter, setFilter] = useState<"All" | Entry["type"]>("All");
  const all = entries().filter((e) => filter === "All" || e.type === filter);
  const upcoming = all.filter((e) => !isPast(e.last)).sort((a, b) => nextDate(a).localeCompare(nextDate(b)));
  const past = all.filter((e) => isPast(e.last)).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 12);
  const [exams, programs] = [listExams({ page: 1 }), listPrograms({ page: 1 })];

  return (
    <>
      <JsonLd data={[collectionPageJsonLd(meta.title, meta.description, "/admission"), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: meta.h1 ?? "Admission calendar", path: "/admission" }])]} />
      <PageHero title={meta.title} h1={meta.h1} eyebrow={meta.eyebrow} description={meta.intro} image={meta.banner} imageAlt={meta.bannerAlt ?? ""} />
      <div className="container grid grid-cols-1 gap-10 py-10 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          <section>
            <SectionTitle title="Upcoming dates" />
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Show">
              {(["All", "Admission", "Scholarship"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`chip ${filter === f ? "!bg-[#1d1d1f] !text-white" : ""}`}>
                  {f === "All" ? "All" : `${f}s`}
                </button>
              ))}
            </div>
            {upcoming.length ? (
              <ul className="space-y-3">{upcoming.map((e) => <Item key={e.key} e={e} />)}</ul>
            ) : (
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-6">
                <p className="text-[15px] font-medium text-[#1d1d1f]">No dates have been published yet.</p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-[#6e7178]">SARAS adds a date only when there is an official notice for it. Until then, please check with the institution.</p>
              </div>
            )}
          </section>
          {past.length > 0 && (
            <section>
              <SectionTitle title="Closed" />
              <ul className="space-y-3">{past.map((e) => <Item key={e.key} e={e} past />)}</ul>
            </section>
          )}
          <section>
            <SectionTitle title="Entrance & admission exams" href="/exams" />
            <ul className="space-y-3">
              {exams.items.map((e) => (
                <li key={e.id}>
                  <Link href={`/exams/${e.slug}`} className="flex items-center justify-between gap-4 rounded-[14px] border border-black/[0.07] bg-white p-4 transition-colors hover:bg-[#fbfbfd]">
                    <span className="text-[15px] font-medium text-[#1d1d1f]">{e.title}</span>
                    <span className="shrink-0 text-[12px] text-[#6e7178]">
                      {[e.openingDate && formatDateLabel(e.openingDate, "Opens"), e.closingDate && formatDateLabel(e.closingDate, "Closes")].filter(Boolean).join(" · ") || (e.examDate ? formatDateLabel(e.examDate, "Exam") : "Date to be confirmed")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div>
          <SectionTitle title="Popular programs" href="/programs" />
          <ul className="space-y-2">
            {programs.items.map((p) => (
              <li key={p.id}>
                <Link href={`/programs/${p.slug}`} className="text-sm font-medium text-[#1f3a93] hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
