"use client";
/* eslint-disable @next/next/no-img-element */
// Side-by-side college comparison matrix (up to 3 institutions).
import Link from "@/shims/next-link";
import { useRouter } from "@/shims/next-navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { InstitutionCardCover, InstitutionLogo } from "@/components/institution-logo";
import { EASE } from "@/components/motion";
import { useStudent } from "@/components/student-context";
import { inferInstitutionKind } from "@/lib/media";
import { imageSrc, safeHttpUrl, stripHtml } from "@/lib/site";
import { placeLabel, publicVerificationLabel } from "@/lib/copy";
import { catalogueFetch } from "@/lib/catalogue-query";

type ComparedCollege = {
  id: number;
  slug: string;
  name: string;
  href: string;
  levels: string[];
  instituteType: string | null;
  isVerified: boolean;
  verificationStatus?: string | null;
  scholarship?: string | null;
  admissionRequirements?: string | null;
  district: string | null;
  city: string | null;
  featuredImg: string | null;
  logo: string | null;
  websiteUrl: string | null;
  brochure: string | null;
  degrees: { id: number; title: string; shortName: string | null; slug: string }[];
  universities: { id: number; fullname: string; slug: string; qsRanking: number | null }[];
  programs: { title: string; fee: string | null; scholarship: string | null; placement: string | null }[];
  facilities: string[];
  rankings: { rank: number; label: string }[];
  phones: string[];
  profileScore: number;
  verifiedScore: number | null;
  verifiedCriteriaCount: number;
};

type Suggestion = {
  id: number;
  slug: string;
  name: string;
  district: string | null;
  city: string | null;
  instituteType: string | null;
  href: string;
  logo: string | null;
};

const PRESETS = [
  {
    label: "IT & computing",
    slugs: ["deerwalk-institute-of-technology", "prime-college", "nepal-college-of-information-technology"],
  },
  {
    label: "Management & MBA",
    slugs: ["ace-institute-of-management", "uniglobe-college", "kathmandu-university-school-of-management"],
  },
  {
    label: "Engineering & science",
    slugs: ["institute-of-engineering-pulchowk-campus", "kathmandu-university-school-of-engineering", "amrit-science-campus"],
  },
];

function PickerSlot({
  existing,
  onSelect,
}: {
  existing: Set<string>;
  onSelect: (slug: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await catalogueFetch(`/api/compare?q=${encodeURIComponent(query.trim())}`, { signal: ctrl.signal });
        if (res.ok) {
          const data = (await res.json()) as { suggestions: Suggestion[] };
          setResults(data.suggestions.filter((x) => !existing.has(x.slug)));
        }
      } catch {
        /* ignore aborted requests */
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, existing]);

  return (
    <div ref={wrapRef} className="relative flex min-h-[208px] flex-col justify-center rounded-[18px] border border-dashed border-black/[0.15] bg-[#fbfbfd] p-5 text-center">
      <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#424245] shadow-sm ring-1 ring-black/[0.06]">
        +
      </span>
      <p className="mt-2.5 text-[14px] font-medium text-[#1d1d1f]">Add a college</p>
      <input
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search by name or city…"
        aria-label="Search college to compare"
        className="mt-3 w-full rounded-[10px] border border-black/[0.1] bg-white px-3 py-2 text-[13px] text-[#1d1d1f] outline-none placeholder:text-[#86868b] focus:border-[#1f3a93]"
      />
      <AnimatePresence>
        {open && query.trim().length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="absolute inset-x-3 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-[14px] border border-black/[0.08] bg-white p-1.5 text-left shadow-[0_18px_40px_rgba(0,0,0,0.14)]"
          >
            {loading ? (
              <p className="px-3 py-3 text-[13px] text-[#86868b]">Searching…</p>
            ) : results.length === 0 ? (
              <p className="px-3 py-3 text-[13px] text-[#86868b]">No matching colleges found.</p>
            ) : (
              results.map((r) => (
                <button
                  key={r.slug}
                  type="button"
                  onClick={() => {
                    onSelect(r.slug);
                    setQuery("");
                    setOpen(false);
                  }}
                  className="block w-full rounded-[9px] px-3 py-2 text-left transition-colors hover:bg-[#f5f5f7]"
                >
                  <span className="block truncate text-[13px] font-medium text-[#1d1d1f]">{r.name}</span>
                  <span className="block truncate text-[11px] text-[#86868b]">
                    {[r.district, r.instituteType].filter(Boolean).join(" · ")}
                  </span>
                </button>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function CompareClient({ initialSlugs }: { initialSlugs: string[] }) {
  const router = useRouter();
  const { ready, compare, saved, isSaved, toggleSave } = useStudent();
  const [slugs, setSlugs] = useState<string[]>(initialSlugs.slice(0, 3));
  const [items, setItems] = useState<ComparedCollege[]>([]);
  const [loading, setLoading] = useState(initialSlugs.length > 0);
  const [copied, setCopied] = useState(false);

  // If no slugs in the URL, pick up the user's floating compare tray after hydration.
  useEffect(() => {
    if (!ready) return;
    if (initialSlugs.length === 0 && slugs.length === 0 && compare.length > 0) {
      setSlugs(compare.map((c) => c.slug).slice(0, 3));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const updateSlugs = (next: string[]) => {
    const clean = [...new Set(next.filter(Boolean))].slice(0, 3);
    setSlugs(clean);
    router.replace(clean.length ? `/compare?slugs=${clean.map(encodeURIComponent).join(",")}` : "/compare", { scroll: false });
  };

  useEffect(() => {
    if (!slugs.length) {
      setItems([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    catalogueFetch(`/api/compare?slugs=${slugs.map(encodeURIComponent).join(",")}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data: { items: ComparedCollege[] }) => setItems(data.items ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [slugs]);

  const slugSet = useMemo(() => new Set(slugs), [slugs]);

  // Union of the most common normalized facilities across compared institutions
  const facilityRows = useMemo(() => {
    const freq = new Map<string, { label: string; count: number }>();
    for (const item of items) {
      const seenHere = new Set<string>();
      for (const raw of item.facilities) {
        const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
        if (!key || seenHere.has(key)) continue;
        seenHere.add(key);
        const cur = freq.get(key);
        if (cur) cur.count += 1;
        else freq.set(key, { label: raw.trim(), count: 1 });
      }
    }
    return [...freq.entries()]
      .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label))
      .slice(0, 12);
  }, [items]);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked in restricted context */
    }
  };

  const slotsRemaining = Math.max(0, 3 - items.length);

  return (
    <div className="space-y-8">
      {/* Quick presets + share action */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[#86868b]">Quick compare:</span>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => updateSlugs(p.slugs)} className="chip">
              {p.label}
            </button>
          ))}
          {ready && saved.length >= 2 && (
            <button
              type="button"
              onClick={() => updateSlugs(saved.slice(0, 3).map((x) => x.slug))}
              className="chip"
            >
              My shortlist ({Math.min(3, saved.length)})
            </button>
          )}
        </div>
        {items.length > 0 && (
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={copyUrl} className="btn btn-secondary !min-h-[36px] !px-4 !text-[13px]">
              {copied ? "Link copied" : "Share comparison"}
            </button>
            <button
              type="button"
              onClick={() => updateSlugs([])}
              className="text-[13px] font-medium text-[#86868b] px-2 py-1 hover:text-[#1d1d1f]"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Selected college cards + add slots */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {items.map((c) => {
          const bookmarked = ready && isSaved(c.slug);
          return (
            <div key={c.slug} className="relative overflow-hidden rounded-[18px] border border-black/[0.08] bg-white">
              <button
                type="button"
                onClick={() => updateSlugs(slugs.filter((s) => s !== c.slug))}
                aria-label={`Remove ${c.name}`}
                className="absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#1d1d1f] shadow-sm backdrop-blur hover:bg-white"
              >
                ×
              </button>
              <div className="relative aspect-[16/9] bg-[#f5f4f0]">
                {imageSrc(c.featuredImg) ? (
                  <>
                    <img src={imageSrc(c.featuredImg)} alt={c.name} className="h-full w-full object-cover" />
                    <span className="absolute bottom-2.5 left-3">
                      <InstitutionLogo name={c.name} logo={c.logo} kind={inferInstitutionKind(c.levels)} size={40} />
                    </span>
                  </>
                ) : (
                  <InstitutionCardCover name={c.name} logo={c.logo} kind={inferInstitutionKind(c.levels)} />
                )}
              </div>
              <div className="p-4">
                <p className="text-[12px] text-[#86868b]">{placeLabel(c)}</p>
                <Link href={c.href} className="mt-0.5 line-clamp-1 block text-[16px] font-semibold tracking-[-0.015em] text-[#1d1d1f] hover:text-[#1f3a93]">
                  {c.name}
                </Link>
                <div className="mt-3 flex items-center gap-2">
                  <Link href={c.href} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
                    Full profile ›
                  </Link>
                  <span className="text-[#d2d2d7]">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSave({
                        slug: c.slug,
                        name: c.name,
                        href: c.href,
                        image: c.featuredImg,
                        logo: c.logo,
                        district: c.district,
                        instituteType: c.instituteType,
                      })
                    }
                    className="text-[13px] font-medium text-[#424245] hover:text-[#1d1d1f]"
                  >
                    {bookmarked ? "Saved" : "Save"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {!loading &&
          Array.from({ length: slotsRemaining }).map((_, i) => (
            <PickerSlot key={`slot-${i}`} existing={slugSet} onSelect={(sl) => updateSlugs([...items.map((x) => x.slug), sl])} />
          ))}
      </div>

      {/* Loading skeleton */}
      {loading && <div className="h-72 animate-pulse rounded-[18px] bg-[#f5f5f7]" />}

      {/* Comparison table */}
      {!loading && items.length > 0 && (
        <div className="overflow-x-auto rounded-[18px] border border-black/[0.08] bg-white">
          <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-black/[0.08] bg-[#fbfbfd]">
                <th className="w-44 px-5 py-3.5 text-[12px] font-semibold text-[#86868b]">Attribute</th>
                {items.map((c) => (
                  <th key={c.slug} className="px-5 py-3.5 text-[14px] font-semibold text-[#1d1d1f]">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] align-top">
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Score / profile completeness</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 tabular-nums">
                    {c.verifiedScore !== null && c.verifiedCriteriaCount > 0 ? (
                      <span>
                        <strong className="text-[16px] font-semibold text-[#1d1d1f]">{c.verifiedScore}</strong>
                        <span className="text-[#86868b]"> / 100 · Verified ({c.verifiedCriteriaCount}/7 criteria)</span>
                      </span>
                    ) : (
                      <span>
                        <strong className="text-[16px] font-semibold text-[#1d1d1f]">{c.profileScore}</strong>
                        <span className="text-[#86868b]"> / 100 · Profile score (not an academic ranking)</span>
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Type &amp; status</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[#1d1d1f]">
                    {[c.instituteType, publicVerificationLabel(c.verificationStatus, c.isVerified)].filter(Boolean).join(" · ")}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Location</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[#424245]">
                    {placeLabel(c, "Nepal")}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Affiliation</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[#424245]">
                    {c.universities.length > 0 ? (
                      <ul className="space-y-1">
                        {c.universities.map((u) => (
                          <li key={u.id}>
                            <Link href={`/universities/${u.slug}`} className="text-[#1f3a93] hover:underline">
                              {u.fullname}
                            </Link>
                            {u.qsRanking ? <span className="ml-1.5 text-[12px] text-[#86868b]">QS #{u.qsRanking}</span> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-[#86868b]">Not specified</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Rankings</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[#1d1d1f] tabular-nums">
                    {c.rankings.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {c.rankings.map((r, i) => (
                          <span key={i} className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[12px] font-medium">
                            #{r.rank} {r.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#86868b]">Not listed</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Degrees offered</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4">
                    {c.degrees.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {c.degrees.map((d) => (
                          <Link
                            key={d.id}
                            href={`/degree/${d.slug}`}
                            className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[12px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
                          >
                            {d.shortName || d.title}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#86868b]">See profile</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Estimated fees</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[13px] text-[#424245]">
                    {c.programs.filter((p) => p.fee).length > 0 ? (
                      <ul className="space-y-2">
                        {c.programs
                          .filter((p) => p.fee)
                          .slice(0, 3)
                          .map((p, i) => (
                            <li key={i}>
                              <span className="block line-clamp-1 font-medium text-[#1d1d1f]">{p.title}</span>
                              <span className="text-[#86868b]">{p.fee}</span>
                            </li>
                          ))}
                      </ul>
                    ) : (
                      <span className="text-[#86868b]">Contact college</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Admission requirements</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[13px] text-[#424245]">
                    {c.admissionRequirements || <span className="text-[#86868b]">Not listed</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Scholarships</td>
                {items.map((c) => {
                  const sText = c.programs.find((p) => p.scholarship)?.scholarship || stripHtml(c.scholarship);
                  return (
                    <td key={c.slug} className="px-5 py-4 text-[13px] text-[#424245]">
                      {sText || <span className="text-[#86868b]">Check admission office</span>}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="px-5 py-4 text-[13px] text-[#86868b]">Contact</td>
                {items.map((c) => (
                  <td key={c.slug} className="px-5 py-4 text-[13px] text-[#424245]">
                    {c.phones.length > 0 && <p>{c.phones.join(" · ")}</p>}
                    {safeHttpUrl(c.websiteUrl) && (
                      <a href={safeHttpUrl(c.websiteUrl)} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block text-[#1f3a93] hover:underline">
                        Official website ↗
                      </a>
                    )}
                    {!c.phones.length && !c.websiteUrl && <span className="text-[#86868b]">Not listed</span>}
                  </td>
                ))}
              </tr>

              {facilityRows.length > 0 && (
                <>
                  <tr className="bg-[#fbfbfd]">
                    <td colSpan={items.length + 1} className="px-5 py-2.5 text-[12px] font-semibold text-[#86868b]">
                      Facilities overview
                    </td>
                  </tr>
                  {facilityRows.map(([key, meta]) => (
                    <tr key={key}>
                      <td className="px-5 py-3 text-[13px] text-[#424245]">{meta.label}</td>
                      {items.map((c) => {
                        const has = c.facilities.some((f) => f.trim().toLowerCase().replace(/\s+/g, " ") === key);
                        return (
                          <td key={c.slug} className="px-5 py-3 text-[13px]">
                            {has ? (
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1d1d1f] text-white" aria-label="Available">
                                <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="m5 12.5 4.2 4.2L19 7" />
                                </svg>
                              </span>
                            ) : (
                              <span className="text-[#c7c7cc]" aria-label="Not listed">
                               :
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
