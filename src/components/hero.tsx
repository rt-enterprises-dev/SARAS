"use client";
/* eslint-disable @next/next/no-img-element */
// Full-bleed architectural photographic hero with quiet Apple-style minimalism.
// All copy, CTAs, background photography and visibility flags are CMS-editable
// via the `landing_sections` ("hero") record in PostgreSQL.
import Link from "@/shims/next-link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { HeroSearch } from "@/components/client";
import { Counter, EASE, Magnetic, TextReveal } from "@/components/motion";
import { SarasMark } from "@/components/saras-logo";
import { imageSrc } from "@/lib/site";

export type HeroStat = { label: string; value: number };

export type HeroContent = {
  eyebrow?: string;
  titleLine1?: string;
  titleLine2?: string;
  subtitle?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  imageUrl?: string;
  imageAlt?: string;
  showCrest?: boolean;
  showSearch?: boolean;
  showStats?: boolean;
};

export function Hero({
  stats,
  popular,
  content,
}: {
  stats: HeroStat[];
  popular: string[];
  content?: HeroContent;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });

  const imgScale = useTransform(scrollYProgress, [0, 1], [1.0, 1.09]);
  const imgY = useTransform(scrollYProgress, [0, 1], [0, 64]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, 28]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.88], [1, 0.15]);

  const eyebrow = content?.eyebrow ?? "SARAS · Wisdom & Direction";
  const titleLine1 = content?.titleLine1 ?? "Find the right college.";
  const titleLine2 = content?.titleLine2 ?? "Without the guesswork.";
  const subtitle =
    content?.subtitle ??
    "Schools, colleges, universities, scholarships, and student jobs across Nepal, curated with clarity in one calm place.";
  const primaryLabel = content?.primaryCtaLabel ?? "Browse colleges";
  const primaryHref = content?.primaryCtaHref ?? "/colleges";
  const secondaryLabel = content?.secondaryCtaLabel ?? "Take match quiz";
  const secondaryHref = content?.secondaryCtaHref ?? "/match";
  const bgImage = imageSrc(content?.imageUrl || "/images/hero-campus.jpg") || "/images/hero-campus.jpg";
  const showCrest = content?.showCrest ?? true;
  const showSearch = content?.showSearch ?? true;
  const showStats = content?.showStats ?? true;

  return (
    <section
      ref={ref}
      className="relative flex min-h-[82svh] flex-col justify-between overflow-hidden bg-[#12151a] text-white md:min-h-[88svh]"
    >
      {/* Background campus photograph with gentle entrance zoom & scroll parallax */}
      <motion.div
        aria-hidden
        initial={reduce ? undefined : { scale: 1.06, opacity: 0.72 }}
        animate={reduce ? undefined : { scale: 1, opacity: 1 }}
        transition={{ duration: 1.35, ease: EASE }}
        className="pointer-events-none absolute inset-0"
      >
        <motion.img
          src={bgImage}
          alt={content?.imageAlt ?? ""}
          fetchPriority="high"
          decoding="async"
          style={reduce ? undefined : { scale: imgScale, y: imgY }}
          className="h-full w-full object-cover object-center will-change-transform"
        />
      </motion.div>

      {/* Editorial neutral charcoal scrim */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(12, 15, 20, 0.50) 0%, rgba(12, 15, 20, 0.44) 38%, rgba(12, 15, 20, 0.58) 72%, rgba(12, 15, 20, 0.80) 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(ellipse 68% 54% at 50% 44%, rgba(10, 13, 18, 0.36) 0%, transparent 72%)",
        }}
      />

      {/* Centered editorial headline, search bar & quiet primary actions */}
      <motion.div
        style={reduce ? undefined : { y: contentY, opacity: contentOpacity }}
        className="container relative z-10 flex flex-1 flex-col items-center justify-center pb-14 pt-20 text-center md:pb-20 md:pt-28"
      >
        {(showCrest || eyebrow) && (
          <motion.div
            initial={reduce ? undefined : { opacity: 0, y: 8, scale: 0.94 }}
            animate={reduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="flex flex-col items-center gap-2.5"
          >
            {showCrest && (
              <Link href="/brand" aria-label="About the SARAS emblem" className="transition-transform duration-300 hover:scale-105">
                <SarasMark size={34} tone="light" />
              </Link>
            )}
            {eyebrow && (
              <p className="text-[11.5px] font-medium uppercase tracking-[0.24em] text-white/78">
                {eyebrow}
              </p>
            )}
          </motion.div>
        )}

        <h1 className="font-display mx-auto mt-5 max-w-4xl text-[2.55rem] font-semibold leading-[1.03] tracking-[-0.036em] text-white drop-shadow-[0_2px_24px_rgba(0,0,0,0.28)] sm:text-[3.5rem] md:text-[4.6rem]">
          <TextReveal text={titleLine1} delay={0.1} />
          {titleLine2 && (
            <>
              <br />
              <TextReveal text={titleLine2} delay={0.24} />
            </>
          )}
        </h1>

        {subtitle && (
          <motion.p
            initial={reduce ? undefined : { opacity: 0, y: 10, filter: "blur(6px)" }}
            animate={reduce ? undefined : { opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.8, delay: 0.44, ease: EASE }}
            className="mx-auto mt-5 max-w-xl text-[16px] font-normal leading-[1.5] tracking-[-0.01em] text-white/84 md:text-[19px]"
          >
            {subtitle}
          </motion.p>
        )}

        {showSearch && (
          <motion.div
            initial={reduce ? undefined : { opacity: 0, y: 12 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.54, ease: EASE }}
            className="mt-8 w-full"
          >
            <HeroSearch popular={popular} variant="hero" />
          </motion.div>
        )}

        {(primaryLabel || secondaryLabel) && (
          <motion.div
            initial={reduce ? undefined : { opacity: 0, y: 10 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.66, ease: EASE }}
            className="mt-7 flex flex-wrap items-center justify-center gap-3"
          >
            {primaryLabel && primaryHref && (
              <Magnetic>
                <Link href={primaryHref} className="btn btn-primary !shadow-[0_6px_24px_rgba(31,58,147,0.36)]">
                  {primaryLabel}
                </Link>
              </Magnetic>
            )}
            {secondaryLabel && secondaryHref && (
              <Link
                href={secondaryHref}
                className="btn !bg-white/14 !text-white !backdrop-blur-md !ring-1 !ring-white/25 hover:!bg-white/22"
              >
                {secondaryLabel}
              </Link>
            )}
          </motion.div>
        )}
      </motion.div>

      {/* Bottom hairline metrics bar */}
      {showStats && stats.length > 0 && (
        <div className="relative z-10 border-t border-white/15 bg-black/22 backdrop-blur-md">
          <motion.dl
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.72 } } }}
            className="container grid grid-cols-2 gap-y-5 py-5 text-center md:grid-cols-4 md:py-6"
          >
            {stats.map((st) => (
              <motion.div
                key={st.label}
                variants={
                  reduce
                    ? {}
                    : {
                        hidden: { opacity: 0, y: 10 },
                        show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
                      }
                }
                className="px-2"
              >
                <dd className="font-display text-[1.5rem] font-semibold leading-none tracking-[-0.03em] text-white md:text-[1.85rem]">
                  <Counter value={st.value} />
                </dd>
                <dt className="mt-1.5 text-[11.5px] font-medium text-white/65">{st.label}</dt>
              </motion.div>
            ))}
          </motion.dl>
        </div>
      )}
    </section>
  );
}
