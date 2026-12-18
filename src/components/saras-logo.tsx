// Official SARAS geometric emblem & architectural wordmark.
// Inspired by Goddess Saraswati : fusing four timeless symbols on a 64×64 grid:
//  • bindu : luminous gold spark of clarity & illumination (Jyoti)
//  • nib   : central lotus petal sculpted into a calligrapher's fountain-pen nib (Lekhani)
//  • wings : sweeping outer lotus petals echoing the Hamsa swan of discernment
//  • book  : mirrored resting folio base forming an open book (Pustaka)

export type SarasLayer = "bindu" | "nib" | "wings" | "book" | null;

export function SarasMark({
  size = 26,
  tone = "dark",
  mono = false,
  activeLayer = null,
  showGrid = false,
  className = "",
}: {
  size?: number;
  tone?: "dark" | "light";
  mono?: boolean;
  activeLayer?: SarasLayer;
  showGrid?: boolean;
  className?: string;
}) {
  const ink = tone === "light" ? "#FFFFFF" : "#16181D";
  const gold = mono ? ink : tone === "light" ? "#D4A959" : "#B88C3E";
  const guide = tone === "light" ? "rgba(255,255,255,0.22)" : "rgba(22,24,29,0.16)";
  const guideGold = tone === "light" ? "rgba(212,169,89,0.55)" : "rgba(184,140,62,0.5)";

  const op = (layer: Exclude<SarasLayer, null>) =>
    activeLayer === null || activeLayer === layer ? 1 : 0.16;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {showGrid && (
        <g strokeWidth="0.35" strokeDasharray="1.4 1.2">
          <rect x="6" y="6" width="52" height="52" stroke={guide} />
          <line x1="32" y1="2" x2="32" y2="62" stroke={guideGold} strokeDasharray="none" strokeWidth="0.4" />
          <line x1="2" y1="32.3" x2="62" y2="32.3" stroke={guide} />
          <line x1="6" y1="48.2" x2="58" y2="48.2" stroke={guide} />
          <circle cx="32" cy="32" r="26" stroke={guide} />
          <circle cx="32" cy="32.3" r="16" stroke={guide} />
          <circle cx="32" cy="9" r="5.3" stroke={guideGold} />
          <line x1="9.6" y1="22.8" x2="32" y2="48.2" stroke={guide} />
          <line x1="54.4" y1="22.8" x2="32" y2="48.2" stroke={guide} />
        </g>
      )}

      {/* 1. Bindu : poised spark of wisdom (Jyoti) */}
      <circle
        cx="32"
        cy="9"
        r="2.65"
        fill={gold}
        style={{ opacity: op("bindu"), transition: "opacity 280ms ease" }}
      />

      {/* 2. Central petal / fountain-pen nib (Lekhani) */}
      <path
        fill={activeLayer === "nib" && !mono ? gold : ink}
        style={{ opacity: op("nib"), transition: "opacity 280ms ease, fill 280ms ease" }}
        d="M31.55 14.2C24.8 22.2 21.6 29.8 22.6 37C23.4 42.1 26.8 45.8 32 48.2C37.2 45.8 40.6 42.1 41.4 37C42.4 29.8 39.2 22.2 32.45 14.2L32.48 29.52A2.25 2.85 0 1 1 31.52 29.52L31.55 14.2Z"
      />

      {/* 3. Symmetrical lotus petals & Hamsa swan wings */}
      <g
        fill={activeLayer === "wings" && !mono ? gold : ink}
        style={{ opacity: op("wings"), transition: "opacity 280ms ease, fill 280ms ease" }}
      >
        <path d="M25.2 46.2C22.1 43.2 20.4 39.2 20 34.4C19.4 28.4 15.4 24.4 9.6 22.8C9.8 34.2 15.8 42.6 25.2 46.2Z" />
        <path d="M38.8 46.2C41.9 43.2 43.6 39.2 44 34.4C44.6 28.4 48.6 24.4 54.4 22.8C54.2 34.2 48.2 42.6 38.8 46.2Z" />
      </g>

      {/* 4. Open-book folio base (Pustaka) */}
      <g
        fill={activeLayer === "book" && !mono ? gold : ink}
        style={{ opacity: op("book"), transition: "opacity 280ms ease, fill 280ms ease" }}
      >
        <path d="M31 50.6C24 47.2 14.8 46.6 6 48.2C11.2 53.6 20.2 55.4 30.5 53.5C30.9 52.6 31 51.6 31 50.6Z" />
        <path d="M33 50.6C40 47.2 49.2 46.6 58 48.2C52.8 53.6 43.8 55.4 33.5 53.5C33.1 52.6 33 51.6 33 50.6Z" />
      </g>
    </svg>
  );
}

export function SarasLockup({
  size = "sm",
  tone = "dark",
  mono = false,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  tone?: "dark" | "light";
  mono?: boolean;
  className?: string;
}) {
  const cfg = {
    sm: { icon: 24, text: "text-[14px] tracking-[0.22em]", gap: "gap-2", divider: "h-3.5" },
    md: { icon: 28, text: "text-[16px] tracking-[0.24em]", gap: "gap-2.5", divider: "h-4" },
    lg: { icon: 42, text: "text-[24px] tracking-[0.28em]", gap: "gap-3.5", divider: "h-6" },
  }[size];

  const textColor = tone === "light" ? "text-white" : "text-[#16181D]";
  const ruleColor = tone === "light" ? "bg-white/20" : "bg-black/14";

  return (
    <span className={`inline-flex items-center ${cfg.gap} ${className}`}>
      <SarasMark size={cfg.icon} tone={tone} mono={mono} className="shrink-0" />
      <span aria-hidden className={`w-px ${cfg.divider} ${ruleColor}`} />
      <span className={`font-display font-semibold leading-none ${cfg.text} ${textColor}`}>SARAS</span>
    </span>
  );
}
