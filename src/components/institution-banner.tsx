"use client";
/* eslint-disable @next/next/no-img-element */
// Institution cover header. The photograph, institution identity and logo are
// deliberately separate so long names never collide with the logo on small screens.
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { InstitutionLogo } from "@/components/institution-logo";
import { TextReveal } from "@/components/motion";
import type { InstitutionKind } from "@/lib/media";

export function InstitutionBanner({
  title,
  subtitle,
  image,
  imageAlt,
  imageNote,
  logo,
  logoKind = "college",
  logoSize = "large",
  logoPosition = "bottom-left",
  badges = [],
  children,
}: {
  title: string;
  subtitle?: string | null;
  image: string;
  imageAlt?: string | null;
  imageNote?: string | null;
  logo?: string | null;
  logoKind?: InstitutionKind;
  logoSize?: "small" | "medium" | "large";
  logoPosition?: "bottom-left" | "top-left";
  badges?: string[];
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const size = logoSize === "small" ? 64 : logoSize === "medium" ? 80 : 104;
  const showLogo = Boolean(logoKind || logo);
  const entrance = reduce ? undefined : { opacity: 0, y: 10 };

  return (
    <section className="border-b border-black/[0.07] bg-white">
      <div className="relative">
        <motion.div
          initial={reduce ? undefined : { opacity: 0.72, scale: 1.035 }}
          animate={reduce ? undefined : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="relative h-[220px] w-full overflow-hidden bg-[#12151b] md:h-[320px] lg:h-[380px]"
        >
          <motion.img
            src={image}
            alt={imageAlt || imageNote || `${title} campus`}
            initial={reduce ? undefined : { opacity: 0.65 }}
            animate={reduce ? undefined : { opacity: 1 }}
            transition={{ duration: 0.9 }}
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(18,21,27,0.10) 0%, rgba(18,21,27,0.22) 50%, rgba(18,21,27,0.72) 100%)" }}
          />
          {badges.length > 0 && (
            <div className="absolute right-4 top-4 flex max-w-[calc(100%-2rem)] flex-wrap justify-end gap-1.5 md:right-8 md:top-8">
              {badges.slice(0, 3).map((badge) => (
                <span key={badge} className="rounded-full bg-white/16 px-2.5 py-[3px] text-[11px] font-medium text-white backdrop-blur-md">
                  {badge}
                </span>
              ))}
            </div>
          )}
          {showLogo && logoPosition === "top-left" && (
            <motion.div
              initial={entrance}
              animate={reduce ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="absolute left-4 top-4 z-20 rounded-[14px] border-4 border-white bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.4)] md:left-8 md:top-8"
            >
              <InstitutionLogo name={title} logo={logo} kind={logoKind} size={size} />
            </motion.div>
          )}
        </motion.div>

        {showLogo && logoPosition === "bottom-left" && (
          <div className="absolute bottom-0 left-4 z-20 translate-y-1/2 md:left-8">
            <motion.div
              initial={entrance}
              animate={reduce ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="rounded-[18px] border-4 border-white bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.4)]"
            >
              <InstitutionLogo name={title} logo={logo} kind={logoKind} size={size} />
            </motion.div>
          </div>
        )}
      </div>

      <div className={`container pb-8 pt-8 md:pb-10 ${showLogo && logoPosition === "bottom-left" ? "pt-16 md:pt-24" : ""}`}>
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <motion.div
            initial={entrance}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="min-w-0 flex-1"
          >
            <h1 className="font-display text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#1d1d1f] md:text-[2.5rem]">
              <TextReveal text={title} stagger={0.03} duration={0.7} />
            </h1>
            {subtitle && <p className="mt-2 text-[15px] text-[#6e7178]">{subtitle}</p>}
          </motion.div>
          {children}
        </div>
        {imageNote && <p className="mt-4 text-[11.5px] text-[#6e7178]">{imageNote}</p>}
      </div>
    </section>
  );
}
