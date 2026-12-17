"use client";
// Apple-inspired interaction layer: segmented tabs, quiet accordion, clean
// leaderboard, photo lightbox, drag rail, news ticker and view toggle.
import Link from "@/shims/next-link";
import { usePathname, useRouter, useSearchParams } from "@/shims/next-navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { imageSrc, sanitizeHtml } from "@/lib/site";

const EASE = [0.28, 0.11, 0.32, 1] as const;

/* ------------------------------------------------------------------ */
/* Segmented control                                                    */
/* ------------------------------------------------------------------ */
export function Tabs({ items, initial }: { items: { id: string; label: string; content: ReactNode }[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? items[0]?.id ?? "");
  const current = items.find((i) => i.id === active) ?? items[0];
  return (
    <div>
      <div className="tab-bar mb-5">
        {items.map((it) => (
          <button key={it.id} type="button" onClick={() => setActive(it.id)} className="tab-pill" data-active={it.id === active}>
            {it.id === active && (
              <motion.span
                layoutId={`tab-${items.map((x) => x.id).join("-")}`}
                className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            {it.label}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={current?.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.24, ease: EASE }}>
          {current?.content}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Accordion                                                            */
/* ------------------------------------------------------------------ */
export function Accordion({ items }: { items: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  if (!items.length) return <p className="text-[15px] text-[#86868b]">Nothing here yet.</p>;
  return (
    <div className="overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
      {items.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className="border-b border-black/[0.07] last:border-0">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#fbfbfd]"
            >
              <span className="text-[16px] font-medium tracking-[-0.012em] text-[#1d1d1f]">{f.question?.trim()}</span>
              <motion.span
                animate={{ rotate: isOpen ? 45 : 0 }}
                transition={{ duration: 0.24, ease: EASE }}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[15px] font-normal text-[#424245]"
              >
                +
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}>
                  <div className="prose-saras px-5 pb-5 text-[15px]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(f.answer ?? "") }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lightbox                                                             */
/* ------------------------------------------------------------------ */
export function Lightbox({ images, title = "Gallery" }: { images: { url: string; alt: string }[]; title?: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const shown = images.filter((i) => imageSrc(i.url));

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIndex(null);
      if (e.key === "ArrowRight") setIndex((i) => (i === null ? null : (i + 1) % shown.length));
      if (e.key === "ArrowLeft") setIndex((i) => (i === null ? null : (i - 1 + shown.length) % shown.length));
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, shown.length]);

  if (!shown.length) return <p className="text-[15px] text-[#86868b]">No photos yet.</p>;

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {shown.map((img, i) => (
          <motion.button
            key={img.url + i}
            type="button"
            onClick={() => setIndex(i)}
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.03, duration: 0.35, ease: EASE }}
            className="group relative aspect-[4/3] overflow-hidden rounded-[14px] bg-[#f5f5f7]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageSrc(img.url)} alt={img.alt} loading="lazy" className="zoom-img h-full w-full object-cover" />
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {index !== null && (
          <motion.div
            className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIndex(null)}
          >
            <motion.figure
              className="relative max-h-[86vh] max-w-4xl"
              initial={{ scale: 0.97, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.98, y: 6 }}
              transition={{ duration: 0.28, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageSrc(shown[index].url)} alt={shown[index].alt} className="max-h-[78vh] w-auto rounded-[14px] object-contain" />
              <figcaption className="mt-3 flex items-center justify-between gap-4 text-[13px] text-white/70">
                <span className="font-medium text-white">{title}</span>
                <span className="flex items-center gap-3">
                  <button type="button" onClick={() => setIndex((i) => ((i ?? 0) - 1 + shown.length) % shown.length)} className="rounded-full px-3 py-1 text-[12px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white">
                    ‹ Prev
                  </button>
                  <span className="tabular-nums">
                    {index + 1} / {shown.length}
                  </span>
                  <button type="button" onClick={() => setIndex((i) => ((i ?? 0) + 1) % shown.length)} className="rounded-full px-3 py-1 text-[12px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white">
                    Next ›
                  </button>
                </span>
              </figcaption>
            </motion.figure>
            <button
              type="button"
              onClick={() => setIndex(null)}
              aria-label="Close gallery"
              className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Drag rail                                                            */
/* ------------------------------------------------------------------ */
export function DragRail({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const state = useRef({ down: false, startX: 0, scrollLeft: 0, moved: false });

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    state.current = { down: true, startX: e.clientX, scrollLeft: el.scrollLeft, moved: false };
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || !state.current.down) return;
    const dx = e.clientX - state.current.startX;
    if (Math.abs(dx) > 4) state.current.moved = true;
    el.scrollLeft = state.current.scrollLeft - dx;
  };
  const onUp = () => {
    state.current.down = false;
    setDragging(false);
  };
  const nudge = (dir: number) => ref.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

  return (
    <div className={className}>
      <div
        ref={ref}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
        className={`flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          dragging ? "cursor-grabbing select-none" : "cursor-grab"
        }`}
        onClickCapture={(e) => {
          if (state.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            state.current.moved = false;
          }
        }}
      >
        {children}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => nudge(-1)} aria-label="Scroll left" className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-[#424245] transition-colors hover:bg-black/[0.09]">
          ‹
        </button>
        <button type="button" onClick={() => nudge(1)} aria-label="Scroll right" className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-[#424245] transition-colors hover:bg-black/[0.09]">
          ›
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leaderboard                                                          */
/* ------------------------------------------------------------------ */
export type RankItem = { href: string; name: string; meta?: string; image?: string | null; chips?: string[] };

export function RankList({ items }: { items: RankItem[] }) {
  const reduce = useReducedMotion();
  return (
    <motion.ul
      className="divide-y divide-white/[0.08]"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}
    >
      {items.map((it, i) => (
        <motion.li
          key={it.href + i}
          variants={
            reduce
              ? {}
              : { hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0, transition: { duration: 0.55, ease: EASE } } }
          }
        >
          <Link href={it.href} className="rank-row group">
            <span className="rank-index tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium tracking-[-0.012em] text-white">{it.name}</span>
              {it.meta && <span className="mt-0.5 block truncate text-[13px] text-white/50">{it.meta}</span>}
            </span>
            {imageSrc(it.image) && (
              <span className="hidden h-11 w-11 shrink-0 overflow-hidden rounded-[10px] bg-white/10 sm:block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageSrc(it.image)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </span>
            )}
            <span className="shrink-0 text-white/30 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-white">›</span>
          </Link>
        </motion.li>
      ))}
    </motion.ul>
  );
}

/* ------------------------------------------------------------------ */
/* Ticker                                                               */
/* ------------------------------------------------------------------ */
export function Ticker({ items, interval = 4200 }: { items: { href: string; title: string; meta?: string }[]; interval?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % items.length), interval);
    return () => clearInterval(t);
  }, [items.length, interval]);
  if (!items.length) return null;
  const item = items[i % items.length];
  return (
    <div>
      <div className="min-h-[74px]">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.32, ease: EASE }}>
            <Link href={item.href} className="group block">
              <p className="line-clamp-2 text-[15px] font-medium leading-snug tracking-[-0.012em] text-[#1d1d1f] transition-colors group-hover:text-[#1f3a93]">
                {item.title}
              </p>
              {item.meta && <p className="mt-1 text-[12px] text-[#86868b]">{item.meta}</p>}
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-3 flex items-center gap-1.5">
        {items.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setI(idx)}
            aria-label={`Show item ${idx + 1}`}
            className={`h-1 rounded-full transition-all duration-300 ${idx === i ? "w-5 bg-[#1d1d1f]" : "w-1 bg-[#d2d2d7] hover:bg-[#c7c7cc]"}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* View toggle                                                          */
/* ------------------------------------------------------------------ */
export function ViewToggle({ view }: { view: "grid" | "list" }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const set = (v: "grid" | "list") => {
    const sp = new URLSearchParams(searchParams.toString());
    if (v === "list") sp.set("view", "list");
    else sp.delete("view");
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return (
    <div className="view-toggle" role="group" aria-label="Change layout">
      <button type="button" onClick={() => set("grid")} data-active={view === "grid"} aria-pressed={view === "grid"}>
        Grid
      </button>
      <button type="button" onClick={() => set("list")} data-active={view === "list"} aria-pressed={view === "list"}>
        List
      </button>
    </div>
  );
}
