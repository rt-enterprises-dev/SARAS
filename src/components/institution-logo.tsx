"use client";
/* eslint-disable @next/next/no-img-element */
// Unified institutional logo frame:
//  • Renders an authorized, locally hosted official logo (/logos/... or /uploads/logos/...)
//    inside a crisp, padded, consistent-aspect square frame.
//  • Automatically falls back to the AcademicCrest SVG emblem when no official logo
//    is supplied OR if the image fails to load : never shows a broken image icon.
import { useState } from "react";
import { AcademicCrest, toneFor } from "@/components/monogram";
import type { InstitutionKind } from "@/lib/media";
import { imageSrc } from "@/lib/site";

export function InstitutionLogo({
  name,
  logo,
  kind = "college",
  size = 44,
  surface = "light",
  framed = true,
  className = "",
}: {
  name: string;
  logo?: string | null;
  kind?: InstitutionKind;
  size?: number;
  surface?: "light" | "dark";
  framed?: boolean;
  className?: string;
}) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const candidate = imageSrc(logo);
  const src = candidate && brokenSrc !== candidate ? candidate : undefined;
  const radius = size <= 30 ? "rounded-[8px]" : size <= 48 ? "rounded-[12px]" : "rounded-[16px]";
  const pad = Math.max(3, Math.round(size * 0.11));

  if (src) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ${radius} ${
          surface === "dark"
            ? "ring-1 ring-white/20 shadow-[0_2px_10px_rgba(0,0,0,0.28)]"
            : "ring-1 ring-black/[0.08] shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
        } ${className}`}
        style={{ width: size, height: size, padding: pad }}
      >
        <img
          src={src}
          alt={`${name} logo`}
          width={size - pad * 2}
          height={size - pad * 2}
          loading="lazy"
          onError={() => setBrokenSrc(src)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (!framed) {
    return <AcademicCrest name={name} kind={kind} size={size} className={className} />;
  }

  const tone = toneFor(name);
  const innerSize = Math.round(size * 0.84);

  return (
    <span
      title={`${name} emblem`}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${radius} ${
        surface === "dark"
          ? "bg-white/[0.08] ring-1 ring-white/15"
          : "ring-1 ring-black/[0.07] shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
      } ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: surface === "dark" ? undefined : tone.bg,
      }}
    >
      <AcademicCrest name={name} kind={kind} size={innerSize} />
    </span>
  );
}

const KIND_LABEL: Record<InstitutionKind, string> = {
  college: "College",
  university: "University",
  school: "School",
  early: "Early Childhood",
  consultancy: "Consultancy",
};

/**
 * Dignified architectural placeholder cover for an institution card when no
 * verified campus photograph is on file. Never substitutes an unrelated photo.
 */
export function InstitutionCardCover({
  name,
  logo,
  kind = "college",
  className = "",
}: {
  name: string;
  logo?: string | null;
  kind?: InstitutionKind;
  className?: string;
}) {
  const tone = toneFor(name);
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 95% at 50% 0%, #ffffff 0%, ${tone.bg} 78%)`,
      }}
    >
      {/* Subtle architectural compass arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 200"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.35]"
        fill="none"
      >
        <circle cx="160" cy="100" r="76" stroke={tone.fill} strokeOpacity="0.12" strokeWidth="1" />
        <circle cx="160" cy="100" r="118" stroke={tone.fill} strokeOpacity="0.08" strokeWidth="1" strokeDasharray="3 4" />
        <line x1="0" y1="168" x2="320" y2="168" stroke={tone.fill} strokeOpacity="0.08" strokeWidth="1" />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-2.5 transition-transform duration-500 group-hover:scale-[1.04]">
        <InstitutionLogo name={name} logo={logo} kind={kind} size={74} framed={Boolean(imageSrc(logo))} />
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.2em]"
          style={{ color: tone.fill, opacity: 0.65 }}
        >
          {KIND_LABEL[kind]}
        </span>
      </div>
    </div>
  );
}
