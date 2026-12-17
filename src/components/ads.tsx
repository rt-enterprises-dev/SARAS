"use client";
/* eslint-disable @next/next/no-img-element */
// Advertising slot. Renders only an approved, scheduled, active campaign for the placement.
// Every advertisement is labelled "Sponsored". Impressions are counted once per mount and clicks
// on each click. Advertising never changes an institution's academic score or verification.
import { useEffect, useRef, useState } from "react";
import { pickCampaign, recordClick, recordImpression, type Campaign, type Placement } from "@/lib/admin-store";
import { useAdminSync } from "@/components/admin/ui";
import { imageSrc, safeHttpUrl } from "@/lib/site";

type Position = Placement["position"];

export function AdSlot({ page, position, slotIndex = 0 }: { page: string; position: Position; slotIndex?: number }) {
  const adminVersion = useAdminSync();
  const [picked, setPicked] = useState<{ campaign: Campaign; placement: Placement } | null>(null);
  const counted = useRef<string | null>(null);
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPicked(pickCampaign(page, position, slotIndex));
  }, [page, position, slotIndex, adminVersion]);

  // Count an impression once the advertisement is at least 50% visible in the viewport.
  useEffect(() => {
    if (!picked || counted.current === picked.campaign.id) return;
    const id = picked.campaign.id;
    const el = slotRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      counted.current = id;
      recordImpression(id);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          if (counted.current !== id) {
            counted.current = id;
            recordImpression(id);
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
  const { campaign: c, placement: pl } = picked;
  const creativeSrc = imageSrc(c.creative);
  if (!creativeSrc) return null;
  const link = safeHttpUrl(c.targetUrl);
  const onClick = () => recordClick(c.id);

  const creative = (
    <img
      src={creativeSrc}
      alt={c.name}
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
          aria-label={`Sponsored: ${c.name}`}
        >
          <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] border border-black/[0.06] bg-[#f5f4f0]">
            {creative}
            <span className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8b6829] ring-1 ring-black/[0.06]">
              Sponsored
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
    <section aria-label="Sponsored advertisement" className="container py-6" data-ad-slot={pl.key}>
      <div ref={slotRef} className="relative overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
        <span className="absolute left-3 top-3 z-10 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8b6829] ring-1 ring-black/[0.06]">
          Sponsored
        </span>
        {link ? (
          <a href={link} target="_blank" rel="sponsored noopener noreferrer" onClick={onClick} className="block" aria-label={`Sponsored: ${c.name}`}>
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
