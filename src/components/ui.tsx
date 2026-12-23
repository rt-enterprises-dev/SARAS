/* eslint-disable @next/next/no-img-element */
// Apple-inspired UI kit: quiet cards, hairline rules, restrained pills, system type.
import Link from "@/shims/next-link";
import type { ReactNode } from "react";
import { FooterNewsletter } from "@/components/client";
import { Reveal } from "@/components/motion";
import { InstitutionCardCover, InstitutionLogo } from "@/components/institution-logo";
import { SarasLockup } from "@/components/saras-logo";
import type { InstitutionKind } from "@/lib/media";
import { SITE, brandCopy, getFooterGroups, imageSrc, qsHref, safeHttpUrl, sanitizeHtml } from "@/lib/site";

export function Placeholder({
  title,
  logo,
  kind = "college",
  className = "",
}: {
  title: string;
  logo?: string | null;
  kind?: InstitutionKind;
  className?: string;
}) {
  return <InstitutionCardCover name={title} logo={logo} kind={kind} className={className} />;
}

export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "blue" | "green" }) {
  const tones = {
    gray: "bg-black/[0.05] text-[#424245]",
    blue: "bg-[#1f3a93]/10 text-[#18307a]",
    green: "bg-[#1d8a4e]/10 text-[#1a7a45]",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-[3px] text-[11px] font-medium tracking-[-0.005em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function ItemCard({
  href,
  image,
  title,
  subtitle,
  body,
  badges = [],
  footer,
  aspect = "aspect-[16/10]",
  logo,
  logoKind,
  index = 0,
  eyebrow,
  quickAction,
  imageLabel,
  compact,
}: {
  href: string;
  image?: string | null;
  title: string;
  subtitle?: string | null;
  body?: string | null;
  badges?: string[];
  footer?: ReactNode;
  aspect?: string;
  logo?: string | null;
  logoKind?: InstitutionKind;
  index?: number;
  eyebrow?: string;
  quickAction?: ReactNode;
  imageLabel?: string;
  compact?: boolean;
}) {
  const img = imageSrc(image);
  const showCornerLogo = Boolean(img && (imageSrc(logo) || logoKind));
  return (
    <Reveal delay={Math.min(index, 8) * 0.04} y={16} className="h-full">
      <div className="group/card relative flex h-full flex-col">
        {quickAction}
        <Link href={href} className="group flex h-full flex-col">
          <div className={`relative ${aspect} overflow-hidden rounded-[18px] border border-black/[0.06] bg-[#f5f4f0]`}>
            {img ? (
              <img src={img} alt={title} loading="lazy" className="zoom-img h-full w-full object-cover" />
            ) : (
              <Placeholder title={title} logo={logo} kind={logoKind ?? "college"} />
            )}
            {imageLabel && <span className="absolute bottom-3 right-3 rounded-md bg-black/45 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.06em] text-white backdrop-blur">{imageLabel}</span>}
            {showCornerLogo && (
              <span className="absolute bottom-3 left-3">
                <InstitutionLogo name={title} logo={logo} kind={logoKind ?? "college"} size={42} />
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col pt-3.5">
            {eyebrow && <p className="caption mb-1">{eyebrow}</p>}
            {subtitle && <p className="text-[12px] font-medium tracking-[-0.005em] text-[#86868b]">{subtitle}</p>}
            <h3 className={`mt-0.5 flex items-start gap-1 ${compact ? "text-[15.5px] leading-[1.3]" : "text-[17px]"} font-semibold tracking-[-0.015em] text-[#1d1d1f] transition-colors group-hover:text-[#1f3a93]`}>
              <span className="line-clamp-2">{title}</span>
              <span className="arrow-nudge mt-[3px] shrink-0 text-[#c7c7cc] group-hover:text-[#1f3a93]" aria-hidden>
                ›
              </span>
            </h3>
            {body && <p className={`mt-1.5 line-clamp-2 leading-relaxed text-[#86868b] ${compact ? "text-[13px]" : "text-[14px]"}`}>{body}</p>}
            {badges.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {badges.slice(0, 3).map((b) => (
                  <Badge key={b}>{b}</Badge>
                ))}
              </div>
            )}
            {footer && <div className="mt-auto pt-2.5 text-[12px] text-[#86868b]">{footer}</div>}
          </div>
        </Link>
      </div>
    </Reveal>
  );
}

export function PageHero({
  title,
  description,
  count,
  countLabel,
  eyebrow,
  variant = "light",
  children,
  aside,
  image,
  imageAlt,
  h1,
  crumbs = "Home",
}: {
  title: string;
  description?: string | null;
  count?: number;
  countLabel?: string;
  eyebrow?: string;
  variant?: "light" | "tint";
  children?: ReactNode;
  aside?: ReactNode;
  image?: string | null;
  imageAlt?: string | null;
  h1?: string;
  crumbs?: string;
}) {
  const banner = imageSrc(image);
  const heading = h1 || title;

  if (banner) {
    return (
      <section className="relative overflow-hidden border-b border-black/[0.07] bg-[#12151b]">
        <img src={banner} alt={imageAlt || heading} className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(18,21,27,0.55) 0%, rgba(18,21,27,0.42) 45%, rgba(18,21,27,0.82) 100%)" }}
        />
        <div className="container relative py-12 text-white md:py-16">
          <nav className="mb-5 flex items-center gap-1.5 text-[12px] text-white/60" aria-label="Breadcrumb">
            <Link href="/" className="transition-colors hover:text-white">
              {crumbs}
            </Link>
            <span aria-hidden className="text-white/30">
              /
            </span>
            <span className="text-white/90">{heading}</span>
          </nav>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-3xl">
              {eyebrow && <p className="text-[12px] font-medium tracking-[0.04em] text-white/70">{eyebrow}</p>}
              <h1 className="font-display mt-2 text-[2.1rem] font-semibold leading-[1.05] tracking-[-0.03em] text-white md:text-[3rem]">
                {heading}
              </h1>
              {description && <p className="mt-3.5 max-w-2xl text-[15px] leading-relaxed text-white/78 md:text-[17px]">{description}</p>}
            </div>
            <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
              {typeof count === "number" && (
                <p className="rounded-full bg-white/12 px-3.5 py-1.5 text-[12.5px] text-white/90 backdrop-blur-md tabular-nums">
                  <span className="font-semibold text-white">{count.toLocaleString("en-US")}</span> {countLabel ?? "Results"}
                </p>
              )}
              {aside}
            </div>
          </div>
          {children && <div className="mt-7">{children}</div>}
        </div>
      </section>
    );
  }

  return (
    <section className={`border-b border-black/[0.07] ${variant === "tint" ? "bg-[#f5f4f0]" : "bg-white"}`}>
      <div className="container py-10 md:py-14">
        <nav className="mb-5 flex items-center gap-1.5 text-[12px] text-[#86868b]" aria-label="Breadcrumb">
          <Link href="/" className="transition-colors hover:text-[#16181d]">
            {crumbs}
          </Link>
          <span className="text-[#d2d2d7]" aria-hidden>
            /
          </span>
          <span className="text-[#16181d]">{heading}</span>
        </nav>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-3xl">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="font-display text-[2rem] font-semibold leading-[1.06] tracking-[-0.028em] text-[#16181d] md:text-[2.75rem]">
              {heading}
            </h1>
            {description && <p className="lead mt-3 max-w-2xl">{description}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
            {typeof count === "number" && (
              <p className="text-[13px] text-[#6e7178]">
                <span className="font-semibold text-[#16181d] tabular-nums">{count.toLocaleString("en-US")}</span>{" "}
                {countLabel ?? "Results"}
              </p>
            )}
            {aside}
          </div>
        </div>
        {children && <div className="mt-7">{children}</div>}
      </div>
    </section>
  );
}

export function SectionTitle({
  title,
  href,
  cta,
  eyebrow,
  description,
  dark = false,
}: {
  title: string;
  href?: string;
  cta?: string;
  eyebrow?: string;
  description?: string;
  dark?: boolean;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <Reveal y={12} className="max-w-2xl">
        {eyebrow && <p className={`eyebrow mb-2 ${dark ? "text-white/50" : ""}`}>{eyebrow}</p>}
        <h2
          className={`font-display text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.025em] md:text-[2.25rem] ${
            dark ? "text-white" : "text-[#1d1d1f]"
          }`}
        >
          {title}
        </h2>
        {description && <p className={`mt-2.5 text-[15px] leading-relaxed ${dark ? "text-white/60" : "text-[#86868b]"}`}>{description}</p>}
      </Reveal>
      {href && (
        <Link href={href} className={`link-arrow shrink-0 ${dark ? "!text-[#7f97e6]" : ""}`}>
          {cta ?? "View all"}
          <span aria-hidden>›</span>
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ title, message, href, linkLabel }: { title: string; message: string; href?: string; linkLabel?: string }) {
  return (
    <div className="rounded-[18px] border border-black/[0.07] bg-white px-6 py-16 text-center">
      <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-[#86868b]">{message}</p>
      {href && (
        <Link href={href} className="btn btn-primary mt-6">
          {linkLabel ?? "Browse all"}
        </Link>
      )}
    </div>
  );
}

export function Pagination({
  pathname,
  params,
  page,
  pages,
}: {
  pathname: string;
  params: Record<string, string | number | undefined | null>;
  page: number;
  pages: number;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => qsHref(pathname, { ...params, page: p });
  const link = "inline-flex items-center gap-1 text-[15px] font-medium text-[#1f3a93] transition-opacity hover:opacity-70";
  const off = "inline-flex items-center gap-1 text-[15px] font-medium text-[#c7c7cc]";
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-8 border-t border-black/[0.07] pt-6">
      {page > 1 ? (
        <Link href={href(page - 1)} className={link} aria-label="Previous page">
          <span aria-hidden>‹</span> Previous
        </Link>
      ) : (
        <span className={off}>
          <span aria-hidden>‹</span> Previous
        </span>
      )}
      <span className="text-[13px] text-[#86868b]">
        {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={link} aria-label="Next page">
          Next <span aria-hidden>›</span>
        </Link>
      ) : (
        <span className={off}>
          Next <span aria-hidden>›</span>
        </span>
      )}
    </nav>
  );
}

export function SafeHtml({
  html,
  className = "",
  rebrand = false,
}: {
  html?: string | null;
  className?: string;
  rebrand?: boolean;
}) {
  if (!html || !html.trim()) return null;
  const cleaned = sanitizeHtml(rebrand ? brandCopy(html) : html);
  return <div className={`prose-saras ${className}`} dangerouslySetInnerHTML={{ __html: cleaned }} />;
}

export function Facts({ items }: { items: { label: string; value?: string | null }[] }) {
  const rows = items.filter((i) => i.value && i.value.trim() && i.value !== "null");
  if (!rows.length) return null;
  return (
    <dl className="text-[14px]">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-6 border-b border-black/[0.07] py-2.5 last:border-0">
          <dt className="shrink-0 text-[#86868b]">{r.label}</dt>
          <dd className="text-right font-medium text-[#1d1d1f]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Row of quick-filter chips that set one query parameter. */
export function ChipRow({
  items,
  param,
  pathname,
  base = {},
  active,
  label,
  dark = false,
}: {
  items: { value: string; label: string }[];
  param: string;
  pathname: string;
  base?: Record<string, string | number | undefined | null>;
  active?: string;
  label?: string;
  dark?: boolean;
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && <span className={`mr-1 text-[12px] font-medium ${dark ? "text-white/70" : "text-[#6e7178]"}`}>{label}</span>}
      <Link href={qsHref(pathname, base)} className={`chip ${dark ? "chip-dark" : ""}`} data-active={!active}>
        All
      </Link>
      {items.map((it) => (
        <Link
          key={it.value}
          href={qsHref(pathname, { ...base, [param]: it.value })}
          className={`chip ${dark ? "chip-dark" : ""}`}
          data-active={active === it.value}
        >
          {it.label}
        </Link>
      ))}
    </div>
  );
}

/** Compact list view for directory results. */
export function ListRows({
  rows,
}: {
  rows: {
    href: string;
    title: string;
    subtitle?: string | null;
    body?: string | null;
    image?: string | null;
    logo?: string | null;
    logoKind?: InstitutionKind;
    badges?: string[];
    meta?: string | null;
  }[];
}) {
  if (!rows.length) return null;
  return (
    <ul className="overflow-hidden rounded-[18px] border border-black/[0.07] bg-white">
      {rows.map((r, i) => {
        const img = imageSrc(r.image);
        return (
          <li key={r.href + i} className="border-b border-black/[0.07] last:border-0">
            <Reveal delay={Math.min(i, 8) * 0.025} y={10}>
              <Link href={r.href} className="group flex items-center gap-4 p-4 transition-colors hover:bg-[#fbfbfa] md:gap-5 md:px-5">
                {img ? (
                  <span className="relative hidden h-[64px] w-[92px] shrink-0 overflow-hidden rounded-xl border border-black/[0.06] bg-[#f5f4f0] sm:block">
                    <img src={img} alt="" loading="lazy" className="zoom-img h-full w-full object-cover" />
                  </span>
                ) : (
                  <InstitutionLogo name={r.title} logo={r.logo} kind={r.logoKind ?? "college"} size={52} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold tracking-[-0.015em] text-[#1d1d1f] transition-colors group-hover:text-[#1f3a93]">
                    {r.title}
                  </span>
                  {r.subtitle && <span className="mt-0.5 block truncate text-[13px] text-[#86868b]">{r.subtitle}</span>}
                  {r.body && <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-[#86868b]">{r.body}</span>}
                </span>
                {(r.badges ?? []).length > 0 && (
                  <span className="hidden shrink-0 gap-1.5 md:flex">
                    {(r.badges ?? []).slice(0, 2).map((b) => (
                      <Badge key={b}>{b}</Badge>
                    ))}
                  </span>
                )}
                <span className="shrink-0 text-[#c7c7cc] transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-[#1f3a93]">
                  ›
                </span>
              </Link>
            </Reveal>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Editorial supporting copy at the foot of directory pages.
 * Adds topical depth and internal links for both readers and crawlers.
 */
export function SeoCopy({
  title,
  paragraphs,
  points,
  links,
}: {
  title: string;
  paragraphs: string[];
  points?: string[];
  links?: { href: string; label: string }[];
}) {
  return (
    <Reveal y={14}>
      <section className="mt-16 grid gap-10 border-t border-black/[0.07] pt-10 lg:grid-cols-[1.35fr_0.65fr]">
        <div>
          <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
            {title}
          </h2>
          <div className="mt-4 space-y-3.5">
            {paragraphs.map((para, i) => (
              <p key={i} className="max-w-3xl text-[15px] leading-[1.75] text-[#424245]">
                {para}
              </p>
            ))}
          </div>
          {points && points.length > 0 && (
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {points.map((pt) => (
                <li key={pt} className="flex items-start gap-2 text-[14px] leading-relaxed text-[#424245]">
                  <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b88c3e]" />
                  {pt}
                </li>
              ))}
            </ul>
          )}
        </div>
        {links && links.length > 0 && (
          <aside className="rounded-[18px] border border-black/[0.07] bg-[#f5f4f0] p-5">
            <p className="text-[12px] font-semibold text-[#16181d]">Related on SARAS</p>
            <ul className="mt-3 space-y-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[13.5px] text-[#1f3a93] hover:underline">
                    {l.label} ›
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </section>
    </Reveal>
  );
}

export function Footer({ config }: { config: Record<string, string> }) {
  const year = new Date().getFullYear();
  const socials = [
    { key: "social_facebook", label: "Facebook", href: safeHttpUrl(config.social_facebook) },
    { key: "social_instagram", label: "Instagram", href: safeHttpUrl(config.social_instagram) },
    { key: "social_linkedin", label: "LinkedIn", href: safeHttpUrl(config.social_linkedin) },
  ].filter((s): s is { key: string; label: string; href: string } => Boolean(s.href));

  const groups = getFooterGroups(config);
  const brandLogo = imageSrc(config.brand_logo);
  const contactEmail = config.contact_email || SITE.email;
  const phone = config.contact_phone?.trim();
  const address = config.contact_address?.trim() || "Kathmandu, Nepal";

  return (
    <footer className="border-t border-black/[0.07] bg-[#f5f4f0]">
      <div className="container py-14">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:grid-cols-5">
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" aria-label="SARAS home" className="inline-flex">
              {brandLogo ? <img src={brandLogo} alt="SARAS" className="h-8 w-auto" /> : <SarasLockup size="sm" />}
            </Link>
            <p className="mt-3.5 max-w-[230px] text-[12px] leading-relaxed text-[#6e7178]">
              {config.brand_statement?.trim() ||
                "Inspired by Goddess Saraswati. One trusted place for schools, colleges, universities, scholarships and student jobs in Nepal."}
            </p>
            <Link href="/brand" className="mt-2.5 inline-block text-[11.5px] font-medium text-[#8b6829] hover:underline">
              The SARAS mark &amp; logo ›
            </Link>
            <div className="mt-5">
              <FooterNewsletter />
            </div>
          </div>

          {groups.map((g) => (
            <div key={g.header}>
              <h4 className="text-[12px] font-semibold text-[#16181d]">{g.header}</h4>
              <ul className="mt-3 space-y-2">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[12px] text-[#6e7178] transition-colors hover:text-[#16181d] hover:underline">
                      {l.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="text-[12px] font-semibold text-[#16181d]">Contact</h4>
            <ul className="mt-3 space-y-2 text-[12px] text-[#6e7178]">
              <li>{address}</li>
              {phone && (
                <li>
                  <a href={`tel:${phone.replace(/\s+/g, "")}`} className="hover:text-[#16181d] hover:underline">
                    {phone}
                  </a>
                </li>
              )}
              <li>
                <a href={`mailto:${contactEmail}`} className="hover:text-[#16181d] hover:underline">
                  {contactEmail}
                </a>
              </li>
              <li>
                <Link href="/membership" className="hover:text-[#16181d] hover:underline">
                  List an institution
                </Link>
              </li>
              <li className="flex gap-3 pt-1">
                {socials.map((s) => (
                  <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-[#16181d] hover:underline">
                    {s.label}
                  </a>
                ))}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-black/[0.07] pt-5 text-[12px] text-[#6e7178] md:flex-row md:items-center md:justify-between">
          <p>Copyright © {year} SARAS Education Pvt. Ltd. All rights reserved. The SARAS name and emblem are trademarks of SARAS.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/terms-and-conditions" className="hover:text-[#16181d] hover:underline">
              Terms
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#16181d] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/disclaimer" className="hover:text-[#16181d] hover:underline">
              Disclaimer
            </Link>
            <Link href="/data-retention-policy" className="hover:text-[#16181d] hover:underline">
              Data Retention
            </Link>
            <Link href="/payments-and-subscriptions" className="hover:text-[#16181d] hover:underline">
              Payments
            </Link>
            <Link href="/refund-and-cancellation-policy" className="hover:text-[#16181d] hover:underline">
              Refunds
            </Link>
            <Link href="/advertising-policy" className="hover:text-[#16181d] hover:underline">
              Advertising Policy
            </Link>
            <Link href="/sponsored-content-disclosure" className="hover:text-[#16181d] hover:underline">
              Sponsored Disclosure
            </Link>
            <Link href="/listing-and-verification-policy" className="hover:text-[#16181d] hover:underline">
              Verification Policy
            </Link>
            <Link href="/content-correction-and-removal-policy" className="hover:text-[#16181d] hover:underline">
              Corrections
            </Link>
            <Link href="/contact-and-complaints-policy" className="hover:text-[#16181d] hover:underline">
              Complaints
            </Link>
            <Link href="/faqs" className="hover:text-[#16181d] hover:underline">
              FAQs
            </Link>
            <Link href="/contact" className="hover:text-[#16181d] hover:underline">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
