// Small server-safe UI helpers shared by the Phase 5 pages.
import Link from "@/shims/next-link";

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-[#6e7178]" aria-label="Breadcrumb">
      <Link href="/" className="transition-colors hover:text-[#16181d]">
        Home
      </Link>
      {items.map((it, i) => (
        <span key={`${it.label}-${i}`} className="flex items-center gap-1.5">
          <span aria-hidden className="text-[#d2d2d7]">
            /
          </span>
          {it.href ? (
            <Link href={it.href} className="transition-colors hover:text-[#16181d]">
              {it.label}
            </Link>
          ) : (
            <span className="line-clamp-1 max-w-[240px] text-[#16181d]">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function StatusPill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "info" }) {
  const tones = {
    neutral: "bg-black/[0.05] text-[#424245]",
    good: "bg-[#1d8a4e]/10 text-[#1a7a45]",
    warn: "bg-[#b88c3e]/14 text-[#8b6829]",
    info: "bg-[#1f3a93]/10 text-[#18307a]",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function PolicyNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[16px] border border-black/[0.07] bg-[#fbfbfa] p-5">
      <p className="text-[14px] font-semibold text-[#16181d]">{title}</p>
      <div className="mt-1.5 text-[13px] leading-relaxed text-[#6e7178]">{children}</div>
    </div>
  );
}
