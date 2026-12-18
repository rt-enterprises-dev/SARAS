// Phase 4 : 7-criterion objective institutional score panel.
// Server component: renders the overall verified score, each criterion with
// verified / pending status, evidence notes and source references, plus the
// published methodology. No scores are invented: pending criteria show no value.
import Link from "@/shims/next-link";
import type { ScoreView } from "@/lib/scoring";
import { SCORE_METHODOLOGY, SCORE_CRITERIA, scoreBand } from "@/lib/scoring";
import { formatDate } from "@/lib/site";

const ICONS: Record<string, React.ReactNode> = {
  book: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5" />,
  building: <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 11h.01M15 11h.01" />,
  users: <path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 19v-1.5a3.5 3.5 0 0 0-2.6-3.4M16 4.2a3.5 3.5 0 0 1 0 6.6" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  spark: <path d="m12 3 2.1 5.6L20 10.5l-5.9 1.9L12 18l-2.1-5.6L4 10.5l5.9-1.9L12 3Z" />,
  heart: <path d="M12 20.5s-7.5-4.6-7.5-9.6A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 3.3c0 5-7.5 9.6-7.5 9.6Z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.2 8.8-1.9 4.6-4.5 1.8 1.9-4.6 4.5-1.8Z" />
    </>
  ),
};

function ScoreRing({ score, size = 132 }: { score: number | null; size?: number }) {
  const value = score ?? 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / 100);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(22,24,29,0.08)" strokeWidth="7" />
        {score !== null && (
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#1f3a93"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {score !== null ? (
          <>
            <span className="font-display text-[2.1rem] font-semibold leading-none tracking-[-0.03em] text-[#16181d] tabular-nums">
              {score}
            </span>
            <span className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">out of 100</span>
          </>
        ) : (
          <>
            <span className="font-display text-[15px] font-semibold leading-tight text-[#424245]">Pending</span>
            <span className="mt-1 px-3 text-center text-[10px] font-medium uppercase tracking-[0.1em] text-[#6e7178]">
              verification
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function ScorePanel({ view, compact = false }: { view: ScoreView; compact?: boolean }) {
  const band = scoreBand(view.overall);
  const toneClass =
    band.tone === "high"
      ? "bg-[#1d8a4e]/10 text-[#1a7a45]"
      : band.tone === "good"
        ? "bg-[#1f3a93]/10 text-[#18307a]"
        : band.tone === "mid"
          ? "bg-[#b88c3e]/14 text-[#8b6829]"
          : band.tone === "low"
            ? "bg-black/[0.05] text-[#424245]"
            : "bg-black/[0.05] text-[#6e7178]";

  return (
    <div>
      {/* Overall score */}
      <div className="flex flex-col items-start gap-6 border-b border-black/[0.07] pb-6 sm:flex-row sm:items-center">
        <ScoreRing score={view.overall} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${toneClass}`}>
              {band.label}
            </span>
            <span className="inline-flex items-center rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#424245]">
              {view.verifiedCount}/7 criteria verified
            </span>
            {view.lastVerifiedAt && (
              <span className="text-[11.5px] text-[#6e7178]">Last verified {formatDate(view.lastVerifiedAt)}</span>
            )}
          </div>
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#424245]">
            The score averages only the criteria SARAS has verified with evidence. Criteria without evidence are listed
            as pending and never estimated.
          </p>
          <p className="mt-2 text-[11.5px] text-[#6e7178]">
            Methodology v{view.methodologyVersion} · Independent assessment · Not an official government ranking
          </p>
        </div>
      </div>

      {/* Criteria breakdown */}
      <ul className={`mt-6 grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
        {view.criteria.map((c) => (
          <li
            key={c.key}
            className={`rounded-[14px] border p-4 ${
              c.verified ? "border-[#1f3a93]/18 bg-[#f5f7fd]" : "border-black/[0.07] bg-[#fbfbfa]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${
                    c.verified ? "bg-[#1f3a93] text-white" : "bg-black/[0.05] text-[#6e7178]"
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="h-[15px] w-[15px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {ICONS[c.icon]}
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold leading-snug text-[#16181d]">{c.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#6e7178]">Weight {c.weight}%</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                {c.verified && c.value !== null ? (
                  <p className="font-display text-[18px] font-semibold leading-none text-[#16181d] tabular-nums">{c.value}</p>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">
                    Pending
                  </span>
                )}
              </div>
            </div>
            {c.verified && c.value !== null && (
              <div className="mt-3 h-[4px] w-full overflow-hidden rounded-full bg-black/[0.07]">
                <div className="h-full rounded-full bg-[#1f3a93]" style={{ width: `${c.value}%` }} />
              </div>
            )}
            <p className="mt-2.5 text-[12px] leading-relaxed text-[#6e7178]">{c.note || c.description}</p>
            {c.verified && c.source && (
              <p className="mt-2 text-[11px] text-[#6e7178]">
                <span className="font-medium text-[#424245]">Evidence:</span> {c.source}
              </p>
            )}
            {!c.verified && (
              <p className="mt-2 text-[11px] text-[#6e7178]">
                <span className="font-medium text-[#424245]">Evidence required:</span> {c.evidence}
              </p>
            )}
          </li>
        ))}
      </ul>

      {/* Methodology */}
      <details className="group mt-6 rounded-[14px] border border-black/[0.07] bg-white p-4 open:bg-[#fbfbfa]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span className="text-[14px] font-semibold text-[#16181d]">{SCORE_METHODOLOGY.title}</span>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[13px] text-[#424245] transition-transform group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-[13px] leading-relaxed text-[#424245]">{SCORE_METHODOLOGY.summary}</p>
          <ul className="space-y-1.5">
            {SCORE_METHODOLOGY.points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#424245]">
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b88c3e]" />
                {p}
              </li>
            ))}
          </ul>
          <p className="text-[11.5px] leading-relaxed text-[#6e7178]">{SCORE_METHODOLOGY.disclaimer}</p>
          <p className="text-[11.5px] text-[#6e7178]">
            Criteria: {SCORE_CRITERIA.map((c) => `${c.short} ${c.weight}%`).join(" · ")}
          </p>
          <Link href="/about-us" className="inline-block text-[12.5px] font-medium text-[#1f3a93] hover:underline">
            How SARAS verifies information ›
          </Link>
        </div>
      </details>
    </div>
  );
}

/** Compact score badge for cards and tables. */
export function ScoreBadge({
  overall,
  verifiedCount,
  size = "md",
}: {
  overall: number | null;
  verifiedCount: number;
  size?: "sm" | "md";
}) {
  if (overall === null || verifiedCount === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-black/[0.05] font-medium text-[#6e7178] ${
          size === "sm" ? "px-2 py-0.5 text-[10.5px]" : "px-2.5 py-1 text-[11.5px]"
        }`}
      >
        Score pending
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#1f3a93]/10 font-semibold text-[#18307a] ${
        size === "sm" ? "px-2 py-0.5 text-[10.5px]" : "px-2.5 py-1 text-[11.5px]"
      } tabular-nums`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#1f3a93]" aria-hidden />
      SARAS {overall}/100
    </span>
  );
}
