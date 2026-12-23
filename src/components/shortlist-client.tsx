"use client";
/* eslint-disable @next/next/no-img-element */
// Personal saved colleges & admission application tracker (My Shortlist).
import Link from "@/shims/next-link";
import { useEffect, useMemo, useState } from "react";
import { InstitutionLogo } from "@/components/institution-logo";
import { store } from "@/db/store";
import { instHref } from "@/lib/site";
import { pageHref, useRouter, useSearchParams } from "@/shims/next-navigation";
import { APPLICATION_STATUSES, useStudent, type ApplicationStatus } from "@/components/student-context";

const DOCS = [
  "SEE / SLC mark sheet & character certificate",
  "+2 / NEB transcript, provisional & migration certificate",
  "Citizenship certificate (copy)",
  "Recent passport-size photographs",
  "Entrance exam admit card & scorecard",
  "Merit / scholarship supporting documents",
];

const DOCS_KEY = "saras:docs:v1";

/** Someone opened a shared link. Nothing is saved until they choose to. */
function SharedList({ slugs }: { slugs: string[] }) {
  const { isSaved, toggleSave } = useStudent();
  const router = useRouter();
  const found = useMemo(() => store.institutions.filter((i) => slugs.includes(i.slug)), [slugs]);
  if (!found.length) return null;
  return (
    <section className="mb-6 rounded-[18px] border border-[#1f3a93]/25 bg-[#f3f6fd] p-5" aria-label="Shared shortlist">
      <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#16181d]">A shortlist was shared with you</h2>
      <ul className="mt-2 space-y-1 text-[14px]">
        {found.map((i) => (
          <li key={i.id}>
            <Link href={`${instHref(i.levels)}/${i.slug}`} className="text-[#1f3a93] hover:underline">{i.name}</Link>
            {i.district ? <span className="text-[#6e7178]"> · {i.district}</span> : null}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]"
          onClick={() => {
            for (const i of found) if (!isSaved(i.slug)) toggleSave({ slug: i.slug, name: i.name, href: `${instHref(i.levels)}/${i.slug}`, logo: i.logo, image: i.featuredImg, district: i.district, instituteType: i.instituteType });
            router.replace("/shortlist");
          }}
        >
          Save to my shortlist
        </button>
        <button type="button" className="btn btn-secondary !min-h-[36px] !px-4 !text-[13px]" onClick={() => router.replace("/shortlist")}>
          Not now
        </button>
      </div>
    </section>
  );
}

const csvCell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export function ShortlistClient() {
  const { ready, saved, updateSaved, removeSaved, toggleCompare, isCompared } = useStudent();
  const shared = useSearchParams().get("share");
  const sharedSlugs = useMemo(() => (shared ?? "").split(",").filter((s) => /^[a-z0-9-]{1,120}$/.test(s)).slice(0, 30), [shared]);
  const [copied, setCopied] = useState(false);
  const colleges = saved.filter((s) => !s.slug.startsWith("course:"));

  const share = async () => {
    const link = new URL(pageHref(`/shortlist?share=${colleges.map((s) => s.slug).join(",")}`), window.location.href).toString();
    try {
      if (navigator.share) await navigator.share({ title: "My SARAS shortlist", url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* the visitor closed the share window */
    }
  };
  const download = () => {
    const rows = [["Name", "Location", "Type", "Status", "Notes"], ...saved.map((s) => [s.name, s.district ?? "", s.instituteType ?? "", s.status, s.note])];
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}`], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "saras-shortlist.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DOCS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCheckedDocs(parsed.filter((d): d is string => typeof d === "string" && DOCS.includes(d)));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const toggleDoc = (doc: string) => {
    const next = checkedDocs.includes(doc) ? checkedDocs.filter((d) => d !== doc) : [...checkedDocs, doc];
    setCheckedDocs(next);
    try {
      localStorage.setItem(DOCS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  if (!ready) {
    return <div className="h-56 animate-pulse rounded-[18px] bg-[#f5f5f7]" />;
  }

  const appliedCount = saved.filter((s) => s.status === "Applied" || s.status === "Admitted").length;

  return (
    <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
      <div>
        {sharedSlugs.length > 0 && <SharedList slugs={sharedSlugs} />}
        {saved.length === 0 ? (
          <div className="rounded-[20px] border border-black/[0.08] bg-white px-6 py-16 text-center">
            <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              Your shortlist is empty
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#86868b]">
              Tap the bookmark icon on any college or school card to track statuses, write private notes, and compare
              your finalists side by side.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/colleges" className="btn btn-primary">
                Browse colleges
              </Link>
              <Link href="/match" className="btn btn-secondary">
                Take match quiz
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#86868b] tabular-nums">
                <strong className="font-semibold text-[#1d1d1f]">{saved.length}</strong> saved ·{" "}
                <strong className="font-semibold text-[#1d1d1f]">{appliedCount}</strong> applied
              </p>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                {colleges.length > 0 && (
                  <button type="button" onClick={() => void share()} className="btn btn-secondary !min-h-[36px] !px-4 !text-[13px]">
                    {copied ? "Link copied" : "Share"}
                  </button>
                )}
                <button type="button" onClick={() => window.print()} className="btn btn-secondary !min-h-[36px] !px-4 !text-[13px]">
                  Print
                </button>
                <button type="button" onClick={download} className="btn btn-secondary !min-h-[36px] !px-4 !text-[13px]">
                  Download
                </button>
                {colleges.length >= 2 && (
                  <Link
                    href={`/compare?slugs=${colleges.slice(0, 3).map((s) => encodeURIComponent(s.slug)).join(",")}`}
                    className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]"
                  >
                    Compare {Math.min(3, colleges.length)}
                  </Link>
                )}
              </div>
            </div>

            {saved.map((item) => {
              const compared = isCompared(item.slug);
              return (
                <article key={item.slug} className="rounded-[18px] border border-black/[0.08] bg-white p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 items-center gap-4">
                      <InstitutionLogo
                        name={item.name}
                        logo={item.logo}
                        kind={item.href.startsWith("/schools") ? "school" : "college"}
                        size={52}
                      />
                      <div className="min-w-0">
                        <Link href={item.href} className="block truncate text-[16px] font-semibold tracking-[-0.015em] text-[#1d1d1f] hover:text-[#1f3a93]">
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-[12px] text-[#86868b]">
                          {[item.district, item.instituteType].filter(Boolean).join(" · ") || "Nepal"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        aria-label={`Application status for ${item.name}`}
                        value={item.status}
                        onChange={(e) => updateSaved(item.slug, { status: e.target.value as ApplicationStatus })}
                        className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[12px] font-medium text-[#1d1d1f] outline-none focus:ring-2 focus:ring-[#1f3a93]/40"
                      >
                        {APPLICATION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => toggleCompare(item)}
                        className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          compared ? "bg-[#1f3a93]/12 text-[#18307a]" : "bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"
                        }`}
                      >
                        {compared ? "Comparing" : "Compare"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSaved(item.slug)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded-full px-2 py-1.5 text-[12px] text-[#86868b] hover:text-[#d70015]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <textarea
                    aria-label={`Private notes for ${item.name}`}
                    value={item.note}
                    onChange={(e) => updateSaved(item.slug, { note: e.target.value })}
                    rows={2}
                    placeholder="Private notes: fee quote, visit date, contact person, pros & cons…"
                    className="mt-4 w-full resize-none rounded-[12px] bg-[#fbfbfd] px-3.5 py-2.5 text-[13px] text-[#1d1d1f] ring-1 ring-black/[0.06] outline-none placeholder:text-[#86868b] focus:bg-white focus:ring-[#1f3a93]"
                  />
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Admission document readiness checklist */}
      <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-[18px] border border-black/[0.08] bg-white p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-[#1d1d1f]">Document checklist</h2>
            <span className="text-[12px] text-[#86868b] tabular-nums">
              {checkedDocs.length}/{DOCS.length}
            </span>
          </div>
          <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-black/[0.07]">
            <div
              className="h-full rounded-full bg-[#1d1d1f] transition-all duration-300"
              style={{ width: `${(checkedDocs.length / DOCS.length) * 100}%` }}
            />
          </div>
          <ul className="mt-4 space-y-2.5">
            {DOCS.map((doc) => {
              const done = checkedDocs.includes(doc);
              return (
                <li key={doc}>
                  <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleDoc(doc)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f3a93]"
                    />
                    <span className={done ? "text-[#86868b] line-through" : "text-[#424245]"}>{doc}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[11px] text-[#86868b]">Saved privately in this browser.</p>
        </div>

        <div className="rounded-[18px] bg-[#f5f5f7] p-5">
          <p className="text-[14px] font-semibold text-[#1d1d1f]">Estimate your budget</p>
          <p className="mt-1 text-[13px] text-[#86868b]">Check GPA eligibility and calculate net tuition after scholarships.</p>
          <Link href="/tools" className="mt-3 inline-block text-[13px] font-medium text-[#1f3a93] hover:underline">
            Open student tools ›
          </Link>
        </div>
      </aside>
    </div>
  );
}
