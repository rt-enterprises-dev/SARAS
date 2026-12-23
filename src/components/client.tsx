"use client";
// Apple-inspired interactive shell: translucent nav, quiet command search,
// pill hero search, hairline filter bar, and understated forms.
import Link from "@/shims/next-link";
import { usePathname, useRouter, useSearchParams } from "@/shims/next-navigation";
import { AnimatePresence, motion, useScroll } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SarasLockup } from "@/components/saras-logo";
import { HeaderSavedButton } from "@/components/student-context";
import { provinceOfDistrict } from "@/lib/nepal";
import { getNavMore, getNavPrimary, imageSrc } from "@/lib/site";
import { getSiteConfig } from "@/lib/queries";
import { catalogueFetch } from "@/lib/catalogue-query";
import { sendRequest, sentMessage } from "@/lib/api";

const EASE = [0.28, 0.11, 0.32, 1] as const;

type Hit = { id: number; title?: string; name?: string; slug: string; kind: string; href: string };
type Hits = Record<string, { id: number; title?: string; name?: string; fullname?: string; slug: string; levels?: string[] }[]>;

const KIND_LABEL: Record<string, string> = {
  colleges: "College",
  schools: "School",
  degrees: "Degree",
  universities: "University",
  disciplines: "Discipline",
  blogs: "Article",
  news: "News",
  events: "Event",
  scholarships: "Scholarship",
  consultancies: "Consultancy",
  exams: "Exam",
  programs: "Programme",
  notes: "Study note",
  papers: "Paper",
  videos: "Video",
  jobs: "Job",
};

const KIND_PATH: Record<string, string> = {
  colleges: "/colleges",
  schools: "/schools",
  degrees: "/degree",
  universities: "/universities",
  disciplines: "/disciplines",
  blogs: "/blogs",
  news: "/news",
  events: "/events",
  scholarships: "/scholarship",
  consultancies: "/consultancy",
  exams: "/exams",
  programs: "/programs",
  notes: "/notes",
  papers: "/past-papers",
  videos: "/watch",
  jobs: "/vacancies",
};

function flatten(data: Hits): Hit[] {
  const out: Hit[] = [];
  for (const [kind, rows] of Object.entries(data)) {
    if (!Array.isArray(rows)) continue;
    for (const r of rows) {
      out.push({
        id: r.id,
        title: r.title ?? r.fullname ?? r.name,
        name: r.name ?? r.fullname ?? r.title,
        slug: r.slug,
        kind,
        href: `${KIND_PATH[kind] ?? "/search"}/${r.slug}`,
      });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Search                                                               */
/* ------------------------------------------------------------------ */
function SearchOverlay({ popular, onClose }: { popular: string[]; onClose: () => void }) {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem("saras:recent") ?? "[]").slice(0, 4));
    } catch {
      /* ignore */
    }
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const q = term.trim();
    if (!q) {
      setHits([]);
      setLoading(false);
      setActive(0);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await catalogueFetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (res.ok) {
          const data = (await res.json()) as Hits;
          setHits(flatten(data).slice(0, 18));
          setActive(0);
        }
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  const commit = (q: string) => {
    const t = q.trim();
    if (!t) return;
    try {
      localStorage.setItem("saras:recent", JSON.stringify([t, ...recent.filter((r) => r !== t)].slice(0, 4)));
    } catch {
      /* ignore */
    }
    onClose();
    router.push(`/search?q=${encodeURIComponent(t)}`);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/25 px-4 pt-[12vh] backdrop-blur-[6px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onMouseDown={onClose}
    >
      <motion.div
        className="w-full max-w-xl overflow-hidden rounded-[18px] bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.35)]"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.28, ease: EASE }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commit(hits[active] ? hits[active].title ?? hits[active].name ?? term : term);
          }}
          className="flex items-center gap-3 border-b border-black/[0.07] px-5"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-[#86868b]" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                if (hits.length > 0) setActive((a) => Math.min(hits.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter" && hits[active]) {
                e.preventDefault();
                onClose();
                router.push(hits[active].href);
              }
            }}
            placeholder="Search schools, colleges, degrees, jobs"
            className="h-[54px] w-full bg-transparent text-[17px] tracking-[-0.01em] outline-none placeholder:text-[#86868b]"
            aria-label="Search SARAS"
          />
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/10 border-t-[#1f3a93]" />}
          <button type="button" onClick={onClose} className="shrink-0 text-[12px] font-medium text-[#86868b] hover:text-[#1d1d1f]">
            esc
          </button>
        </form>

        <div className="max-h-[56vh] overflow-y-auto p-2">
          <AnimatePresence mode="wait">
            {!term.trim() ? (
              <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-2">
                {recent.length > 0 && (
                  <>
                    <p className="px-2 pb-1.5 pt-1 text-[12px] font-semibold text-[#86868b]">Recent</p>
                    <div className="mb-3 flex flex-wrap gap-2 px-2">
                      {recent.map((r) => (
                        <button key={r} type="button" onClick={() => setTerm(r)} className="chip">
                          {r}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="px-2 pb-1.5 pt-1 text-[12px] font-semibold text-[#86868b]">Popular searches</p>
                <div className="flex flex-wrap gap-2 px-2">
                  {popular.map((p, i) => (
                    <motion.button
                      key={p}
                      type="button"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      onClick={() => commit(p)}
                      className="chip"
                    >
                      {p}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {hits.length === 0 && !loading ? (
                  <div className="px-3 py-10 text-center">
                    <p className="text-[15px] font-semibold text-[#1d1d1f]">No results for “{term}”</p>
                    <p className="mt-1 text-[13px] text-[#86868b]">Try a college, degree or city name.</p>
                  </div>
                ) : (
                  <ul>
                    {hits.map((h, i) => (
                      <li key={`${h.kind}-${h.id}`}>
                        <Link
                          href={h.href}
                          onMouseEnter={() => setActive(i)}
                          onClick={onClose}
                          className={`flex items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 transition-colors ${
                            i === active ? "bg-[#f5f5f7]" : ""
                          }`}
                        >
                          <span className="line-clamp-1 text-[15px] font-medium tracking-[-0.01em] text-[#1d1d1f]">
                            {h.title ?? h.name}
                          </span>
                          <span className="shrink-0 text-[12px] text-[#86868b]">{KIND_LABEL[h.kind] ?? h.kind}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {hits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => commit(term)}
                    className="mt-1 w-full rounded-[10px] py-2.5 text-center text-[14px] font-medium text-[#1f3a93] transition-colors hover:bg-[#f5f5f7]"
                  >
                    See all results for “{term.trim()}”
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="flex items-center justify-between border-t border-black/[0.07] bg-[#fbfbfd] px-5 py-2 text-[11px] text-[#86868b]">
          <span>↑↓ to navigate · ↵ to open</span>
          <span className="font-semibold tracking-[0.14em]">SARAS</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                               */
/* ------------------------------------------------------------------ */
export function Header({ popular }: { popular: string[] }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const openedByHover = useRef(false);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [moreOpen]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  const config = getSiteConfig();
  const navPrimary = getNavPrimary(config);
  const navMore = getNavMore(config);
  const brandLogo = imageSrc(config.brand_logo);

  useEffect(() => {
    const unsub = scrollY.on("change", (v) => setScrolled(v > 8));
    return () => unsub();
  }, [scrollY]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setMoreOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href));
  const allLinks = [...navPrimary, ...navMore];

  return (
    <>
      <header
        className={`sticky top-0 z-[70] transition-colors duration-300 ${
          scrolled ? "border-b border-black/[0.07] bg-[#fbfbfd]/80 backdrop-blur-xl backdrop-saturate-150" : "bg-[#fbfbfd]/80 backdrop-blur-xl backdrop-saturate-150"
        }`}
      >
        <div className="mx-auto flex h-[52px] max-w-[1200px] items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/" className="flex shrink-0 items-center transition-opacity hover:opacity-80" aria-label="SARAS home">
            {brandLogo ? <img src={brandLogo} alt="SARAS" className="h-8 w-auto" /> : <SarasLockup size="sm" />}
          </Link>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Main">
            {navPrimary.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[12px] transition-colors ${isActive(item.href) ? "text-[#1d1d1f]" : "text-[#424245] hover:text-[#1d1d1f]"}`}
              >
                {item.label}
              </Link>
            ))}
            <div
              ref={moreRef}
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse" || moreOpen) return;
                openedByHover.current = true;
                setMoreOpen(true);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setMoreOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => {
                  const keep = openedByHover.current;
                  openedByHover.current = false;
                  setMoreOpen((v) => keep || !v);
                }}
                aria-expanded={moreOpen}
                className="flex items-center gap-1 text-[12px] text-[#424245] transition-colors hover:text-[#1d1d1f]"
              >
                More
                <motion.svg animate={{ rotate: moreOpen ? 180 : 0 }} viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" />
                </motion.svg>
              </button>
              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className="absolute right-0 top-full z-[80] w-[240px] rounded-[14px] border border-black/[0.07] bg-white/95 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.3)] backdrop-blur-xl"
                  >
                    {navMore.map((item) => (
                      <Link key={item.href} href={item.href} className="block rounded-[9px] px-3 py-2 text-[13px] text-[#1d1d1f] transition-colors hover:bg-[#f5f5f7]">
                        {item.label}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#424245] transition-colors hover:bg-black/[0.05]"
              aria-label="Search"
            >
              <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </button>
            <HeaderSavedButton />
            <Link href="/match" className="ml-1.5 hidden rounded-full bg-[#16181d] px-3.5 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#2c303a] sm:block">
              Find my match
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#424245] transition-colors hover:bg-black/[0.05] lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              <div className="flex w-4 flex-col items-end gap-[5px]">
                <motion.span animate={{ rotate: menuOpen ? 45 : 0, y: menuOpen ? 6.5 : 0, width: 16 }} className="block h-[1.5px] rounded bg-current" />
                <motion.span animate={{ opacity: menuOpen ? 0 : 1 }} className="block h-[1.5px] w-3 rounded bg-current" />
                <motion.span animate={{ rotate: menuOpen ? -45 : 0, y: menuOpen ? -6.5 : 0, width: menuOpen ? 16 : 11 }} className="block h-[1.5px] rounded bg-current" />
              </div>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE }}
              className="overflow-hidden border-t border-black/[0.07] bg-[#fbfbfd]/95 backdrop-blur-xl lg:hidden"
            >
              <div className="max-h-[calc(100vh-48px)] overflow-y-auto px-5 pb-6 pt-2">
                <div className="grid grid-cols-2 gap-x-4">
                  {allLinks.map((item) => (
                    <Link key={item.href} href={item.href} className="border-b border-black/[0.05] py-2.5 text-[14px] text-[#1d1d1f]">
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <AnimatePresence>{searchOpen && <SearchOverlay popular={popular} onClose={() => setSearchOpen(false)} />}</AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Hero search                                                          */
/* ------------------------------------------------------------------ */
const SUGGESTIONS = ["BSc CSIT colleges", "+2 Science schools", "Frontend internships", "MBA in Kathmandu", "Scholarships after SEE"];

export function HeroSearch({ popular, variant = "light" }: { popular: string[]; variant?: "light" | "hero" }) {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [focused, setFocused] = useState(false);
  const [idx, setIdx] = useState(0);
  const isHero = variant === "hero";

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % SUGGESTIONS.length), 3400);
    return () => clearInterval(t);
  }, []);

  const go = (q: string) => {
    const t = q.trim();
    if (t) router.push(`/search?q=${encodeURIComponent(t)}`);
  };

  return (
    <div className="mx-auto w-full max-w-[580px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(term);
        }}
        className={`flex items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 transition-all ${
          isHero
            ? "bg-white/94 text-[#1d1d1f] shadow-[0_14px_44px_rgba(0,0,0,0.28)] ring-1 ring-white/50 backdrop-blur-xl focus-within:bg-white focus-within:ring-2 focus-within:ring-white"
            : "bg-white text-[#1d1d1f] shadow-[0_2px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.08] focus-within:shadow-[0_4px_24px_rgba(0,0,0,0.12)] focus-within:ring-[#1f3a93]/50"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 text-[#6e6e73]" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <div className="relative w-full text-left">
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="h-11 w-full bg-transparent text-[15px] tracking-[-0.01em] text-[#1d1d1f] outline-none md:text-[16px]"
            aria-label="Search colleges, degrees and more"
          />
          {!term && !focused && (
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.span
                  key={idx}
                  initial={{ opacity: 0, y: 7 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -7 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="text-[15px] text-[#6e6e73] md:text-[16px]"
                >
                  Try “{SUGGESTIONS[idx]}”
                </motion.span>
              </AnimatePresence>
            </span>
          )}
          {!term && focused && (
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center text-[15px] text-[#6e6e73] md:text-[16px]">
              Search colleges, degrees, exams…
            </span>
          )}
        </div>
        <button
          type="submit"
          aria-label="Search"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-white transition-colors hover:bg-[#1f3a93]"
        >
          <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </form>
      {popular.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {popular.slice(0, 5).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => go(p)}
              className={
                isHero
                  ? "rounded-full bg-white/14 px-3 py-1 text-[12px] font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-white/24"
                  : "chip"
              }
            >
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Filters                                                              */
/* ------------------------------------------------------------------ */
export type FilterField = {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
};

export function FilterBar({ fields, q, placeholder = "Search..." }: { fields: FilterField[]; q?: string; placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(q ?? "");

  useEffect(() => setSearch(q ?? ""), [q]);

  const update = (changes: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    if ("district" in changes && changes.district && sp.has("province")) {
      const distProv = provinceOfDistrict(changes.district)?.slug;
      if (distProv && distProv !== sp.get("province")) sp.set("province", distProv);
    }
    sp.delete("page");
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const activeCount = fields.filter((f) => f.value).length + (q ? 1 : 0);
  const field =
    "h-10 w-full appearance-none rounded-[10px] bg-[#f5f5f7] pl-3 pr-7 text-[13px] font-medium text-[#1d1d1f] outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-[#1f3a93]/40";

  return (
    <div className="rounded-[18px] border border-black/[0.07] bg-white p-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        <form
          className="relative md:col-span-4"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: search.trim() || undefined });
          }}
        >
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="h-10 w-full rounded-[10px] bg-[#f5f5f7] pl-9 pr-3 text-[13px] font-medium outline-none transition-colors placeholder:text-[#86868b] focus:bg-white focus:ring-2 focus:ring-[#1f3a93]/40"
            aria-label="Search"
          />
        </form>
        {fields.map((f) => (
          <div key={f.name} className="relative md:col-span-2">
            <select aria-label={f.label} value={f.value ?? ""} onChange={(e) => update({ [f.name]: e.target.value || undefined })} className={field}>
              <option value="">{f.label}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#86868b]" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="m6 9 6 6 6-6" strokeLinecap="round" />
            </svg>
          </div>
        ))}
        <div className="flex items-center gap-2 md:col-span-2">
          <button type="button" onClick={() => update({ q: search.trim() || undefined })} className="btn btn-primary h-10 min-h-0 flex-1 !px-4 !text-[13px]">
            Apply
          </button>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => router.push(pathname)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#86868b] transition-colors hover:bg-black/[0.05] hover:text-[#1d1d1f]"
              aria-label="Clear all filters"
              title="Clear all filters"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {activeCount > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1">
          <span className="text-[12px] text-[#86868b]">
            {activeCount} filter{activeCount > 1 ? "s" : ""}
          </span>
          {q && (
            <button type="button" onClick={() => update({ q: undefined })} className="chip">
              “{q}” ✕
            </button>
          )}
          {fields
            .filter((f) => f.value)
            .map((f) => (
              <button key={f.name} type="button" onClick={() => update({ [f.name]: undefined })} className="chip">
                {f.options.find((o) => o.value === f.value)?.label ?? f.value} ✕
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Share & forms                                                        */
/* ------------------------------------------------------------------ */
export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = (platform: "facebook" | "twitter" | "linkedin") => {
    const url = encodeURIComponent(window.location.href);
    const t = encodeURIComponent(title);
    const map = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${t}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    };
    window.open(map[platform], "_blank", "noopener,noreferrer,width=640,height=480");
  };

  const btn = "rounded-full px-3 py-1.5 text-[12px] font-medium text-[#1f3a93] transition-colors hover:bg-[#1f3a93]/10";
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" onClick={() => share("facebook")} className={btn}>
        Facebook
      </button>
      <button type="button" onClick={() => share("twitter")} className={btn}>
        X
      </button>
      <button type="button" onClick={() => share("linkedin")} className={btn}>
        LinkedIn
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked in restricted context */
          }
        }}
        className="rounded-full bg-black/[0.05] px-3 py-1.5 text-[12px] font-medium text-[#1d1d1f] transition-colors hover:bg-black/[0.09]"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

/** Puts a message in the right part of the admin inbox. */
function kindFor(subject: string): string {
  if (/removal|remove/i.test(subject)) return "removal";
  if (/complaint/i.test(subject)) return "complaint";
  if (/scholarship.*correction|correction.*scholarship/i.test(subject)) return "correction_scholarship";
  if (/correction/i.test(subject)) return "correction_listing";
  if (/membership/i.test(subject)) return "membership";
  if (/advert|sponsor|promot/i.test(subject)) return "advertising";
  return "general";
}

export function ContactForm({ subject, title = "Send us a message" }: { subject?: string; title?: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setStatus("sending");
    setError(null);
    try {
      const reference = await sendRequest({
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          subject: fd.get("subject") || subject || "General enquiry",
          message: fd.get("message"),
          website_hp: fd.get("website_hp"),
          consent: fd.get("consent") === "on",
          kind: kindFor(String(fd.get("subject") || subject || "")),
      });
      setSent(sentMessage(reference));
      setStatus("ok");
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  };

  const input =
    "h-11 w-full rounded-[10px] bg-[#f5f5f7] px-3.5 text-[15px] outline-none transition-colors placeholder:text-[#86868b] focus:bg-white focus:ring-2 focus:ring-[#1f3a93]/40";

  return (
    <form onSubmit={submit} className="rounded-[18px] border border-black/[0.07] bg-white p-6">
      <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{title}</h2>
      <p className="mt-1 text-[13px] text-[#86868b]">We usually reply within one working day.</p>
      <div className="mt-5 grid gap-2.5 md:grid-cols-2">
        <input name="name" required aria-label="Full name" placeholder="Full name" className={input} />
        <input name="email" type="email" required aria-label="Email address" placeholder="Email address" className={input} />
        <input name="phone" type="tel" aria-label="Phone number (optional)" placeholder="Phone number (optional)" className={input} />
        <input name="subject" aria-label="Subject" defaultValue={subject ?? ""} placeholder="Subject" className={input} />
      </div>
      <input name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <textarea name="message" required rows={4} aria-label="Message" placeholder="How can we help?" className={`${input} mt-2.5 h-auto py-3`} />
      <label className="mt-3 flex items-start gap-2.5 text-[12.5px] leading-relaxed text-[#6e7178]">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 shrink-0 accent-[#1f3a93]" />
        <span>
          I agree to the{" "}
          <Link href="/privacy-policy" className="font-medium text-[#1f3a93] hover:underline">Privacy Policy</Link>{" "}
          and{" "}
          <Link href="/disclaimer" className="font-medium text-[#1f3a93] hover:underline">Disclaimer</Link>. Enquiries are kept private and are not published publicly. Please do not include sensitive identity documents.
        </span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className="btn btn-primary disabled:opacity-60">
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
        <AnimatePresence>
          {status === "ok" && (
            <motion.p role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] font-medium text-[#1a7a45]">
              {sent}
            </motion.p>
          )}
          {status === "error" && (
            <motion.p role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[13px] font-medium text-[#c0392b]">
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}

export function FooterNewsletter() {
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [email, setEmail] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      await sendRequest({ name: "Newsletter subscriber", email, subject: "Newsletter signup", message: "Please add me to the SARAS weekly education digest.", consent: true, kind: "newsletter" });
      setStatus("ok");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  return (
    <form onSubmit={submit} className="max-w-[240px]">
      <div className="flex items-center gap-1.5">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          aria-label="Email address"
          className="h-8 min-w-0 flex-1 rounded-[8px] bg-white px-2.5 text-[12px] outline-none ring-1 ring-black/[0.08] placeholder:text-[#86868b] focus:ring-[#1f3a93]/50"
        />
        <button type="submit" disabled={status === "sending"} className="h-8 shrink-0 rounded-[8px] bg-[#1f3a93] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#2a4bb3]">
          {status === "sending" ? "…" : status === "ok" ? "Done" : "Join"}
        </button>
      </div>
      <p className="mt-1.5 text-[10.5px] leading-snug text-[#86868b]">
        By joining you agree to our <Link href="/privacy-policy" className="underline">Privacy Policy</Link>.
      </p>
      {status === "error" && <p className="mt-1.5 text-[11px] text-[#c0392b]">Couldn&apos;t subscribe. Try again.</p>}
    </form>
  );
}
