"use client";
// Responsive institution photo gallery with a full-size viewer and next/previous navigation.
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { imageSrc } from "@/lib/site";

export type GalleryPhoto = {
  id?: string | number;
  url: string;
  caption?: string | null;
  alt?: string | null;
  category?: string | null;
};

export function InstitutionGallery({ photos, name }: { photos: GalleryPhoto[]; name: string }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const items = photos.map((photo) => ({ ...photo, src: imageSrc(photo.url) })).filter((photo) => Boolean(photo.src));

  const close = useCallback(() => setActive(null), []);
  const step = useCallback(
    (delta: number) => setActive((current) => (current === null ? null : (current + delta + items.length) % items.length)),
    [items.length],
  );

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [active, close, step]);

  if (items.length === 0) return null;
  const current = active === null ? null : items[active];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {items.map((photo, i) => (
          <motion.li
            key={`${photo.id ?? "photo"}-${i}`}
            initial={reduce ? undefined : { opacity: 0, y: 8 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.04 }}
          >
            <button
              type="button"
              onClick={() => setActive(i)}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[14px] border border-black/[0.07] bg-[#f5f4f0]"
              aria-label={`View photo ${i + 1}${photo.caption ? `: ${photo.caption}` : ""}`}
            >
              <img src={photo.src} alt={photo.alt || photo.caption || `${name} photo ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              {(photo.caption || photo.category) && (
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-8 text-left text-[11.5px] font-medium text-white">
                  {photo.caption || photo.category}
                </span>
              )}
            </button>
          </motion.li>
        ))}
      </ul>

      <AnimatePresence>
        {current && (
          <motion.div
            key="institution-photo-viewer"
            initial={reduce ? undefined : { opacity: 0 }}
            animate={reduce ? undefined : { opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`${name} photo viewer`}
            onMouseDown={close}
          >
            <motion.div
              initial={reduce ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
              animate={reduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex max-h-full w-full max-w-5xl flex-col items-center"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex w-full items-center justify-between gap-3 pb-3 text-white">
                <p className="min-w-0 truncate text-[13px] text-white/75">{current.caption || current.alt || `${name} photo ${active! + 1} of ${items.length}`}</p>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[12px] tabular-nums text-white/60">{active! + 1} / {items.length}</span>
                  <button type="button" onClick={close} className="rounded-full bg-white/12 px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-white/25">Close</button>
                </div>
              </div>
              <motion.img
                key={current.src}
                src={current.src}
                alt={current.alt || current.caption || name}
                initial={reduce ? undefined : { opacity: 0, scale: 0.98 }}
                animate={reduce ? undefined : { opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                className="max-h-[76vh] w-auto max-w-full rounded-[12px] object-contain"
              />
              <div className="flex items-center gap-3 pt-4">
                <button type="button" onClick={() => step(-1)} className="rounded-full bg-white/12 px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-white/25">← Previous</button>
                <button type="button" onClick={() => step(1)} className="rounded-full bg-white/12 px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-white/25">Next →</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
