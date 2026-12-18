"use client";
// Interactive SARAS Brand Identity & Logo Presentation sheet.
// Lets stakeholders inspect the geometric construction grid, isolate each
// Saraswati-inspired symbolic layer, switch canvas tones and test micro-scales.
// The emblem is presented for official identification only; brand files are
// part of the website itself and are not offered for download.
import { useState } from "react";
import { SarasLockup, SarasMark, type SarasLayer } from "@/components/saras-logo";

const SURFACES = [
  { id: "ivory", label: "Warm Ivory", bg: "bg-[#f5f4ef]", border: "border-black/[0.08]", tone: "dark" as const },
  { id: "white", label: "Pure White", bg: "bg-white", border: "border-black/[0.08]", tone: "dark" as const },
  { id: "obsidian", label: "Obsidian", bg: "bg-[#14171d]", border: "border-white/10", tone: "light" as const },
  { id: "sapphire", label: "Ink Blue", bg: "bg-[#0e223d]", border: "border-white/10", tone: "light" as const },
] as const;

const ANATOMY: {
  id: Exclude<SarasLayer, null>;
  index: string;
  title: string;
  sanskrit: string;
  meaning: string;
}[] = [
  {
    id: "bindu",
    index: "01",
    title: "The Spark of Clarity",
    sanskrit: "Bindu · Jyoti",
    meaning:
      "A single warm-gold circle poised directly above the apex. In contrast to the sharp sculpted petals beneath it, the circle signifies wholeness, curiosity, and the instant a student sees the right path clearly.",
  },
  {
    id: "nib",
    index: "02",
    title: "Lotus Heart & Fountain-Pen Nib",
    sanskrit: "Lekhanī · Prajñā",
    meaning:
      "The central petal doubles as a classic calligrapher's nib with an elliptical breather eye, honouring scholarship, writing, examinations, and independent thought.",
  },
  {
    id: "wings",
    index: "03",
    title: "Sacred Lotus & Swan Wings",
    sanskrit: "Padma · Hamsa",
    meaning:
      "Mirrored outer petals rise along a constant negative-space channel, echoing the wings of Saraswati's swan (Hamsa), the traditional emblem of discernment (viveka): separating signal from noise.",
  },
  {
    id: "book",
    index: "04",
    title: "The Open Book",
    sanskrit: "Pustaka",
    meaning:
      "Two buoyant folio arcs cradle the emblem at the horizon, simultaneously resting lotus sepals over still water and the open pages of schools, universities, and lifelong learning.",
  },
];

const PALETTE = [
  { name: "Obsidian Ink", hex: "#16181D", role: "Primary typography & emblem" },
  { name: "Saras Gold", hex: "#B88C3E", role: "Wisdom bindu & fine accents" },
  { name: "Warm Alabaster", hex: "#F5F4EF", role: "Alternating editorial paper band" },
  { name: "Pure Canvas", hex: "#FFFFFF", role: "Primary calm whitespace" },
  { name: "Clarity Blue", hex: "#1f3a93", role: "Interactive links & actions" },
];

export function BrandShowcase() {
  const [surfaceId, setSurfaceId] = useState<(typeof SURFACES)[number]["id"]>("ivory");
  const [showGrid, setShowGrid] = useState(true);
  const [mono, setMono] = useState(false);
  const [layer, setLayer] = useState<SarasLayer>(null);

  const surface = SURFACES.find((s) => s.id === surfaceId) ?? SURFACES[0];

  return (
    <div className="space-y-16">
      {/* Official brand statement */}
      <div className="relative overflow-hidden rounded-[24px] bg-[#12151b] px-6 py-12 text-center text-white md:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-44"
          style={{ background: "radial-gradient(60% 100% at 50% 0%, rgba(31, 58, 147, 0.35) 0%, transparent 100%)" }}
        />
        <div className="relative">
          <div className="flex justify-center">
            <SarasMark size={44} tone="light" />
          </div>
          <p className="font-display mx-auto mt-6 max-w-3xl text-[1.45rem] font-semibold leading-snug tracking-[-0.02em] md:text-[1.85rem]">
            Inspired by Goddess Saraswati, SARAS connects students with schools, colleges, universities, scholarships, and career
            opportunities through one trusted education platform.
          </p>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/65">
            From discovering the right educational institution to exploring academic programmes, scholarships, and career
            opportunities, SARAS brings everything students need to shape their future into one accessible platform.
          </p>
        </div>
      </div>

      {/* Interactive anatomy specimen */}
      <div className="grid items-stretch gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col gap-4">
          <div
            className={`relative flex min-h-[380px] flex-1 flex-col items-center justify-center rounded-[24px] border p-10 transition-colors duration-300 md:min-h-[460px] ${surface.bg} ${surface.border}`}
          >
            <SarasMark size={220} tone={surface.tone} mono={mono} activeLayer={layer} showGrid={showGrid} />
            <div className="mt-8">
              <span
                className={`font-display text-[22px] font-semibold tracking-[0.34em] ${
                  surface.tone === "light" ? "text-white" : "text-[#16181d]"
                }`}
              >
                SARAS
              </span>
            </div>
            <p
              className={`mt-2 text-[11px] tracking-[0.14em] uppercase ${
                surface.tone === "light" ? "text-white/45" : "text-[#86868b]"
              }`}
            >
              64 × 64 Optical Grid · Symmetrical Bézier System
            </p>
          </div>

          {/* Specimen controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {SURFACES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSurfaceId(s.id)}
                  className="chip"
                  data-active={surfaceId === s.id}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowGrid((v) => !v)} className="chip" data-active={showGrid}>
                Grid
              </button>
              <button type="button" onClick={() => setMono((v) => !v)} className="chip" data-active={mono}>
                Mono
              </button>
            </div>
          </div>
        </div>

        {/* Click / hover symbolism layers */}
        <div className="flex flex-col justify-between rounded-[24px] border border-black/[0.08] bg-white p-6 md:p-8">
          <div>
            <p className="eyebrow">Symbolism &amp; anatomy</p>
            <h2 className="font-display mt-1.5 text-[1.6rem] font-semibold tracking-[-0.025em] text-[#16181d]">
              Four ideas, one calm gesture.
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#6e7178]">
              Hover or select any element below to isolate how it integrates into the mark.
            </p>

            <ul className="mt-6 divide-y divide-black/[0.07]" onMouseLeave={() => setLayer(null)}>
              {ANATOMY.map((item) => {
                const isSelected = layer === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setLayer(item.id)}
                      onFocus={() => setLayer(item.id)}
                      onClick={() => setLayer((cur) => (cur === item.id ? null : item.id))}
                      className={`flex w-full items-start gap-4 py-4 text-left transition-opacity ${
                        layer && !isSelected ? "opacity-45" : "opacity-100"
                      }`}
                    >
                      <span className="mt-0.5 font-display text-[13px] font-semibold text-[#b88c3e] tabular-nums">
                        {item.index}
                      </span>
                      <div>
                        <p className="text-[15px] font-semibold text-[#16181d]">
                          {item.title}{" "}
                          <span className="ml-1 font-normal text-[#86868b]">: {item.sanskrit}</span>
                        </p>
                        <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">{item.meaning}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          {layer && (
            <button
              type="button"
              onClick={() => setLayer(null)}
              className="mt-3 self-start text-[12.5px] font-medium text-[#1f3a93] hover:underline"
            >
              Show complete mark
            </button>
          )}
        </div>
      </div>

      {/* Lockups & scale legibility */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-black/[0.07] bg-white p-12">
          <SarasLockup size="lg" tone="dark" />
          <p className="mt-6 text-[12px] text-[#86868b]">Primary horizontal lockup: light surface</p>
        </div>
        <div className="flex flex-col items-center justify-center rounded-[22px] bg-[#14171d] p-12">
          <SarasLockup size="lg" tone="light" />
          <p className="mt-6 text-[12px] text-white/50">Reversed horizontal lockup: dark surface</p>
        </div>
      </div>

      <div className="rounded-[22px] border border-black/[0.07] bg-white p-6 md:p-8">
        <p className="eyebrow">Optical legibility test</p>
        <p className="mt-1 text-[14px] text-[#6e7178]">
          Built with wide, uniform channels so the emblem holds crisp form from browser tab to campus banner.
        </p>
        <div className="mt-8 flex flex-wrap items-end justify-around gap-8 border-t border-black/[0.06] pt-8">
          {[16, 24, 36, 56, 88].map((px) => (
            <div key={px} className="flex flex-col items-center gap-3">
              <SarasMark size={px} />
              <span className="text-[11px] text-[#86868b] tabular-nums">{px}px</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-[#14171d] shadow-md">
              <SarasMark size={38} tone="light" />
            </span>
            <span className="text-[11px] text-[#86868b]">App icon</span>
          </div>
        </div>
      </div>

      {/* Brand colours */}
      <div>
        <p className="eyebrow">Brand colours</p>
        <h3 className="font-display mt-1 text-[1.35rem] font-semibold tracking-[-0.02em] text-[#16181d]">The SARAS palette</h3>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#6e7178]">
          Calm whites and warm paper tones keep long reading comfortable, with deep ink for authority, clarity blue for actions,
          and muted gold reserved for the wisdom accent in the emblem.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PALETTE.map((sw) => (
            <li key={sw.hex} className="overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
              <span className="block h-16 w-full border-b border-black/[0.06]" style={{ backgroundColor: sw.hex }} aria-hidden />
              <div className="p-4">
                <p className="text-[14px] font-semibold text-[#16181d]">{sw.name}</p>
                <code className="mt-0.5 block text-[12px] text-[#424245]">{sw.hex}</code>
                <p className="mt-1 text-[12px] leading-snug text-[#6e7178]">{sw.role}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Typography</p>
          <h3 className="font-display mt-1 text-[1.35rem] font-semibold tracking-[-0.02em] text-[#16181d]">System type, set with care</h3>
          <div className="mt-5 divide-y divide-black/[0.06] overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
            <div className="px-5 py-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#86868b]">Display and headings</p>
              <p className="font-display mt-1.5 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#16181d]">
                Wisdom, Education &amp; Career
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#86868b]">Body and interface text</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#424245]">
                Clear, calm sentences help students compare institutions, programmes and fees without noise.
              </p>
            </div>
            <p className="px-5 py-4 text-[12.5px] leading-relaxed text-[#6e7178]">
              SARAS uses the device system sans stack throughout, so headings stay crisp and body text remains comfortable on
              every phone, tablet and computer.
            </p>
          </div>
        </div>

        <div>
          <p className="eyebrow">Approved usage</p>
          <h3 className="font-display mt-1 text-[1.35rem] font-semibold tracking-[-0.02em] text-[#16181d]">Using the mark correctly</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[18px] border border-black/[0.07] bg-white p-5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#1a7a45]">Please do</p>
              <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[#424245]">
                <li>Use the primary lockup on white or warm ivory surfaces.</li>
                <li>Use the reversed lockup on dark backgrounds, as shown above.</li>
                <li>Keep clear space around the emblem and keep its proportions unchanged.</li>
                <li>Give the mark at least 16 px of height in digital use.</li>
              </ul>
            </div>
            <div className="rounded-[18px] border border-black/[0.07] bg-white p-5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#9b1c1c]">Please avoid</p>
              <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[#424245]">
                <li>Recolouring the emblem outside the SARAS palette, or adding gradients, shadows or outlines.</li>
                <li>Stretching, squeezing, rotating or separating the emblem and wordmark.</li>
                <li>Placing the mark over busy photography or low-contrast backgrounds.</li>
                <li>Using the emblem for any service or product not operated by SARAS.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-[12px] leading-relaxed text-[#86868b]">
        © SARAS Education Pvt. Ltd. The SARAS name and emblem are official brand assets of SARAS and may not be copied, downloaded
        or reused without permission.
      </p>
    </div>
  );
}
