"use client";
/* eslint-disable @next/next/no-img-element */
// Advertising slot. Renders only an approved, scheduled, active campaign for the placement.
// Every advertisement is labelled. Views and clicks are counted on the server, at most once per
// visitor and hour. Advertising never changes an institution's score, order or verification.
import { useEffect, useRef, useState } from "react";
import type { LiveAd } from "@/db/store";
import { countAd, pickAd, useDataVersion } from "@/lib/site-data";
import { imageSrc, safeHttpUrl } from "@/lib/site";

type Position = "hero-banner" | "page-banner" | "listing-card";

export function AdSlot({ page, position, slotIndex = 0 }: { page: string; position: Position; slotIndex?: number }) {
  const adminVersion = useDataVersion();
  const [picked, setPicked] = useState<LiveAd | null>(null);
  const counted = useRef<number | null>(null);
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPicked(pickAd(page, position, slotIndex));
  }, [page, position, slotIndex, adminVersion]);

  // Count an impression once the advertisement is at least 50% visible in the viewport.
  useEffect(() => {
    if (!picked || counted.current === picked.id) return;
    const id = picked.id;
    const el = slotRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      counted.current = id;
      countAd(id, "view");
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          if (counted.current !== id) {
            counted.current = id;
            countAd(id, "view");
          }
          obs.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [picked]);

  if (!picked) return null;
  const c = picked;
  const pl = picked.placement;
  const creativeSrc = imageSrc(c.image);
  if (!creativeSrc) return null;
  const link = safeHttpUrl(c.url);
  const onClick = () => countAd(c.id, "click");

  const creative = (
    <img
      src={creativeSrc}
      alt={c.alt}
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover"
    />
  );

  if (position === "listing-card") {
    return (
      <div ref={slotRef} className="group relative flex h-full flex-col" data-ad-slot={pl.key}>
        <a
          href={link}
          target={link ? "_blank" : undefined}
          rel={link ? "sponsored noopener noreferrer" : undefined}
          onClick={onClick}
          className="flex h-full flex-col"
          aria-label={`${c.label}: ${c.name}`}
        >
          <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] border border-black/[0.06] bg-[#f5f4f0]">
            {creative}
            <span className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8b6829] ring-1 ring-black/[0.06]">
              {c.label}
            </span>
          </div>
          <div className="pt-3.5">
            <p className="text-[15px] font-semibold tracking-[-0.015em] text-[#16181d] group-hover:text-[#1f3a93]">{c.name}</p>
            <p className="mt-1 text-[12.5px] text-[#6e7178]">Advertisement</p>
          </div>
        </a>
      </div>
    );
  }

  return (
    <section aria-label="Advertisement" className="container py-6" data-ad-slot={pl.key}>
      <div ref={slotRef} className="relative overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
        <span className="absolute left-3 top-3 z-10 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8b6829] ring-1 ring-black/[0.06]">
          {c.label}
        </span>
        {link ? (
          <a href={link} target="_blank" rel="sponsored noopener noreferrer" onClick={onClick} className="block" aria-label={`${c.label}: ${c.name}`}>
            <div className="relative w-full" style={{ aspectRatio: pl.aspect.replace(":", " / ") }}>
              {creative}
            </div>
          </a>
        ) : (
          <div className="relative w-full" style={{ aspectRatio: pl.aspect.replace(":", " / ") }}>
            {creative}
          </div>
        )}
      </div>
    </section>
  );
}
