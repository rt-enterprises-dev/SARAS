// Refined academic crest & monogram emblems for SARAS.
// Used whenever an institution has not yet supplied an authorized official logo.
// Each name maps deterministically to a dignified academic palette and crisp
// heraldic silhouette tailored to its institution kind — zero third-party artwork,
// zero hooks (safe in both Server and Client Components).
import { useId } from "react";
import type { InstitutionKind } from "@/lib/media";

type Tone = {
  bg: string; // soft tint background for card covers / light surfaces
  fill: string; // primary crest body
  fillDark: string; // subtle lower gradient stop
  accent: string; // inner hairline / top star / motif
  ink: string; // initials color inside crest
};

const ACADEMIC_PALETTE: Tone[] = [
  { bg: "#EEF1F8", fill: "#1F3A6E", fillDark: "#162A52", accent: "#C9A55A", ink: "#FFFFFF" }, // Oxford Indigo & Gold
  { bg: "#F4EEEE", fill: "#6B2737", fillDark: "#4E1B27", accent: "#D1B075", ink: "#FFFFFF" }, // Heritage Burgundy
  { bg: "#ECF3EF", fill: "#234E3D", fillDark: "#18382B", accent: "#C8A96B", ink: "#FFFFFF" }, // Ivy Forest
  { bg: "#EFF1F4", fill: "#2C3542", fillDark: "#1D242E", accent: "#B89B62", ink: "#FFFFFF" }, // Academic Slate
  { bg: "#F3EFF6", fill: "#463265", fillDark: "#32224A", accent: "#CEAE73", ink: "#FFFFFF" }, // Chancellor Plum
  { bg: "#F6F1E8", fill: "#6E4F26", fillDark: "#4F381A", accent: "#DFC38C", ink: "#FFFFFF" }, // Antique Bronze
  { bg: "#EBF3F4", fill: "#1E4D57", fillDark: "#14373F", accent: "#C9AC72", ink: "#FFFFFF" }, // Deep Teal
  { bg: "#F4EFEA", fill: "#5C3A2E", fillDark: "#41281F", accent: "#CFAF76", ink: "#FFFFFF" }, // Terracotta Clay
];

const STOP = new Set(["of", "and", "the", "for", "in", "at", "on", "&", "-"]);

export function hashName(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

export function toneFor(name: string): Tone {
  return ACADEMIC_PALETTE[hashName(name) % ACADEMIC_PALETTE.length];
}

/** Extracts acronym in parentheses (2–4 chars) when present, else 2–3 main initials. */
export function initialsFor(name: string): string {
  const bracket = name.match(/\(([A-Za-z]{2,4})\)/);
  if (bracket) return bracket[1].toUpperCase();
  const words = name
    .replace(/\(.*?\)/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z]/g, ""))
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  if (words.length === 0) return "S";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  // Prefer 2 crisp letters unless it's a very short 3-word acronym-like name
  const letters = words.slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return letters || "S";
}

function fontSizeFor(initials: string): number {
  if (initials.length <= 2) return 20;
  if (initials.length === 3) return 15.5;
  return 12.2;
}

/**
 * Crisp geometric SVG academic crest with 5 distinct silhouettes:
 *  - college:     classical pointed-base heraldic shield with crown bar
 *  - university:  double-ring circular academic seal with cardinal ticks
 *  - school:      soft-shouldered open-book crest
 *  - early:       warm rounded-square emblem with gentle blossom/sun dot
 *  - consultancy: refined octagonal compass badge
 */
export function AcademicCrest({
  name,
  kind = "college",
  size = 44,
  className = "",
}: {
  name: string;
  kind?: InstitutionKind;
  size?: number;
  className?: string;
}) {
  const tone = toneFor(name);
  const initials = initialsFor(name);
  const fs = fontSizeFor(initials);
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gid = `crest-${hashName(name).toString(36)}-${kind}-${reactId}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone.fill} />
          <stop offset="100%" stopColor={tone.fillDark} />
        </linearGradient>
      </defs>

      {kind === "university" && (
        <>
          <circle cx="32" cy="32" r="28" fill={`url(#${gid})`} />
          <circle cx="32" cy="32" r="24" stroke={tone.accent} strokeOpacity="0.55" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="20.5" stroke={tone.accent} strokeOpacity="0.28" strokeWidth="0.75" strokeDasharray="2 2.2" />
          <circle cx="32" cy="11.5" r="1.5" fill={tone.accent} />
          <circle cx="32" cy="52.5" r="1.5" fill={tone.accent} />
          <text
            x="32"
            y="33.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={tone.ink}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontWeight="700"
            fontSize={fs - 1}
            letterSpacing="0.8"
          >
            {initials}
          </text>
        </>
      )}

      {kind === "college" && (
        <>
          <path
            d="M12 10.5C12 9.1 13.1 8 14.5 8H49.5C50.9 8 52 9.1 52 10.5V30.5C52 43.2 43.4 52.3 32 56.5C20.6 52.3 12 43.2 12 30.5V10.5Z"
            fill={`url(#${gid})`}
          />
          <path
            d="M16 12.5H48V30.2C48 40.9 40.9 48.6 32 52.2C23.1 48.6 16 40.9 16 30.2V12.5Z"
            stroke={tone.accent}
            strokeOpacity="0.55"
            strokeWidth="1.15"
          />
          <line x1="21" y1="18.5" x2="43" y2="18.5" stroke={tone.accent} strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="32" cy="15.4" r="1.4" fill={tone.accent} />
          <text
            x="32"
            y="34"
            textAnchor="middle"
            dominantBaseline="central"
            fill={tone.ink}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontWeight="700"
            fontSize={fs}
            letterSpacing="0.6"
          >
            {initials}
          </text>
        </>
      )}

      {kind === "school" && (
        <>
          <path
            d="M12 16C12 11.6 15.6 8 20 8H44C48.4 8 52 11.6 52 16V33C52 44 43.2 52.2 32 56C20.8 52.2 12 44 12 33V16Z"
            fill={`url(#${gid})`}
          />
          <path
            d="M16.2 16.5C16.2 14 18.2 12 20.7 12H43.3C45.8 12 47.8 14 47.8 16.5V32.6C47.8 41.6 40.7 48.5 32 51.8C23.3 48.5 16.2 41.6 16.2 32.6V16.5Z"
            stroke={tone.accent}
            strokeOpacity="0.52"
            strokeWidth="1.1"
          />
          {/* Minimal open-book glyph at top */}
          <path
            d="M25.5 19.2C27.8 18 30 18.1 32 19.3C34 18.1 36.2 18 38.5 19.2"
            stroke={tone.accent}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <text
            x="32"
            y="34.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={tone.ink}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontWeight="700"
            fontSize={fs}
            letterSpacing="0.6"
          >
            {initials}
          </text>
        </>
      )}

      {kind === "early" && (
        <>
          <rect x="7" y="7" width="50" height="50" rx="18" fill={`url(#${gid})`} />
          <rect x="11.5" y="11.5" width="41" height="41" rx="14" stroke={tone.accent} strokeOpacity="0.55" strokeWidth="1.15" />
          <circle cx="32" cy="18.2" r="2" fill={tone.accent} />
          <circle cx="26.5" cy="19.6" r="1.1" fill={tone.accent} fillOpacity="0.7" />
          <circle cx="37.5" cy="19.6" r="1.1" fill={tone.accent} fillOpacity="0.7" />
          <text
            x="32"
            y="35"
            textAnchor="middle"
            dominantBaseline="central"
            fill={tone.ink}
            fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
            fontWeight="700"
            fontSize={fs}
            letterSpacing="0.5"
          >
            {initials}
          </text>
        </>
      )}

      {kind === "consultancy" && (
        <>
          <path
            d="M21 7H43L57 21V43L43 57H21L7 43V21L21 7Z"
            fill={`url(#${gid})`}
          />
          <path
            d="M22.8 11.5H41.2L52.5 22.8V41.2L41.2 52.5H22.8L11.5 41.2V22.8L22.8 11.5Z"
            stroke={tone.accent}
            strokeOpacity="0.52"
            strokeWidth="1.1"
          />
          <circle cx="32" cy="16.5" r="1.4" fill={tone.accent} />
          <text
            x="32"
            y="33.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={tone.ink}
            fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
            fontWeight="700"
            fontSize={fs - 0.5}
            letterSpacing="0.7"
          >
            {initials}
          </text>
        </>
      )}
    </svg>
  );
}

/** Backward-compatible alias for compact monogram spots. */
export function Monogram({
  name,
  size = 40,
  kind = "college",
  rounded = "rounded-[10px]",
  className = "",
}: {
  name: string;
  size?: number;
  kind?: InstitutionKind;
  rounded?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center ${rounded} ${className}`}
      style={{ width: size, height: size }}
    >
      <AcademicCrest name={name} kind={kind} size={size} />
    </span>
  );
}
