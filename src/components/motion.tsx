"use client";
// Motion system for the SARAS interface.
//
// Principles:
//  • One easing curve for reveals, springs reserved for interactive state.
//  • Content-aware reveals: masked words, clipped images, choreographed grids.
//  • Scroll-linked depth (parallax + scale) instead of decoration.
//  • Fully disabled under prefers-reduced-motion, and never hides content from
//    crawlers or no-JS clients.
import Link from "@/shims/next-link";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

/** Primary easing for entrances : fast out, gentle settle. */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** Softer easing for large surfaces. */
export const EASE_SOFT = [0.4, 0, 0.2, 1] as const;

type RevealProps = {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  once?: boolean;
  blur?: boolean;
  duration?: number;
};

/* ------------------------------------------------------------------ */
/* Reveal on scroll                                                     */
/* ------------------------------------------------------------------ */
export function Reveal({ children, delay = 0, y = 16, className = "", once = true, blur = false, duration = 0.7 }: RevealProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, ...(blur ? { filter: "blur(8px)" } : {}) }}
      whileInView={{ opacity: 1, y: 0, ...(blur ? { filter: "blur(0px)" } : {}) }}
      viewport={{ once, amount: "some" }}
      transition={{ duration, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Choreographed grid                                                   */
/* ------------------------------------------------------------------ */
export function Stagger({ children, className = "", gap = 0.07, delay = 0 }: { children: ReactNode; className?: string; gap?: number; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: "some" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = "", y = 20, blur = false }: { children: ReactNode; className?: string; y?: number; blur?: boolean }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y, ...(blur ? { filter: "blur(6px)" } : {}) },
        show: { opacity: 1, y: 0, ...(blur ? { filter: "blur(0px)" } : {}), transition: { duration: 0.68, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Masked text reveal                                                   */
/* ------------------------------------------------------------------ */
export function TextReveal({
  text,
  className = "",
  as: Tag = "span",
  delay = 0,
  stagger = 0.05,
  duration = 0.85,
  trigger = "mount",
}: {
  text: string;
  className?: string;
  as?: "span" | "h1" | "h2" | "p" | "div";
  delay?: number;
  stagger?: number;
  duration?: number;
  trigger?: "mount" | "view";
}) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  const Wrapper = Tag as React.ElementType;

  if (reduce) return <Wrapper className={className}>{text}</Wrapper>;

  // The separator space must live OUTSIDE the mask, otherwise the browser
  // trims it inside the inline-block and the words run together.
  const inner = words.map((w, i) => (
    <Fragment key={`${w}-${i}`}>
      <span
        className="inline-block overflow-hidden align-bottom"
        style={{ paddingBottom: "0.14em", marginBottom: "-0.14em" }}
      >
        <motion.span
          className="inline-block will-change-transform"
          initial={{ y: "108%" }}
          {...(trigger === "view"
            ? { whileInView: { y: "0%" }, viewport: { once: true, amount: "some" } }
            : { animate: { y: "0%" } })}
          transition={{ duration, delay: delay + i * stagger, ease: EASE }}
        >
          {w}
        </motion.span>
      </span>
      {i < words.length - 1 ? " " : null}
    </Fragment>
  ));

  return <Wrapper className={className}>{inner}</Wrapper>;
}

/* ------------------------------------------------------------------ */
/* Clipped image reveal                                                 */
/* ------------------------------------------------------------------ */
export function ImageReveal({
  children,
  className = "",
  delay = 0,
  duration = 0.95,
  from = "100%",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  from?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      style={{ overflow: "hidden" }}
      initial={{ clipPath: `inset(0 0 ${from} 0)` }}
      whileInView={{ clipPath: "inset(0 0 0% 0)" }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Scroll-linked depth                                                  */
/* ------------------------------------------------------------------ */
/** Slowly scales its child as it travels through the viewport. */
export function ScrollScale({ children, className = "", from = 1.08, to = 1 }: { children: ReactNode; className?: string; from?: number; to?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [from, to]);
  return (
    <div ref={ref} className={className}>
      <motion.div style={reduce ? undefined : { scale }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  );
}

/** Drifts its child against the scroll direction. */
export function Parallax({ children, distance = 40, className = "" }: { children: ReactNode; distance?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  return (
    <div ref={ref} className={className}>
      <motion.div style={reduce ? undefined : { y }}>{children}</motion.div>
    </div>
  );
}

/** Reads scroll progress across a section, for progress rings or parallax headers. */
export function useSectionProgress(ref: React.RefObject<HTMLElement | null>) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  return scrollYProgress;
}

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */
export function Counter({ value, suffix = "", prefix = "", duration = 1.5 }: { value: number; suffix?: string; prefix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: "some" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Interaction                                                          */
/* ------------------------------------------------------------------ */
/** Cursor-following highlight. Deliberately faint so the layout stays calm. */
export function SpotlightCard({ children, className = "", tilt = false }: { children: ReactNode; className?: string; tilt?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 200, damping: 22, mass: 0.4 });
  const rotateY = useSpring(ry, { stiffness: 200, damping: 22, mass: 0.4 });

  return (
    <motion.div
      ref={ref}
      className={`spotlight ${className}`}
      style={tilt ? { rotateX, rotateY, transformPerspective: 1000 } : undefined}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${px * 100}%`);
        el.style.setProperty("--my", `${py * 100}%`);
        if (tilt) {
          rx.set((0.5 - py) * 2.5);
          ry.set((px - 0.5) * 2.5);
        }
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Cursor attraction for primary actions. */
export function Magnetic({ children, strength = 6, className = "" }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 240, damping: 20, mass: 0.35 });
  const y = useSpring(useMotionValue(0), { stiffness: 240, damping: 20, mass: 0.35 });

  if (reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ x, y }}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        x.set(((e.clientX - r.left) / r.width - 0.5) * strength);
        y.set(((e.clientY - r.top) / r.height - 0.5) * strength * 0.8);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Consistent press feedback for anything clickable. */
export function Pressable({
  children,
  className = "",
  href,
  onClick,
  type = "button",
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const reduce = useReducedMotion();
  const tap = reduce ? undefined : { scale: 0.975 };

  if (href) {
    return (
      <motion.span className="inline-flex" whileTap={tap}>
        <Link href={href} className={className} aria-label={ariaLabel}>
          {children}
        </Link>
      </motion.span>
    );
  }
  return (
    <motion.button type={type} onClick={onClick} disabled={disabled} className={className} whileTap={tap} aria-label={ariaLabel}>
      {children}
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* Chrome                                                               */
/* ------------------------------------------------------------------ */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 26, restDelta: 0.001 });
  return <motion.div className="scroll-progress" style={{ scaleX }} aria-hidden />;
}

export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.22, ease: EASE }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-[90] flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#424245] shadow-[0_2px_12px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.06] backdrop-blur transition-colors hover:text-[#1d1d1f]"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** Sticky sub-navigation with a segmented indicator and scroll-spy. */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const sections = items.map((it) => document.getElementById(it.id)).filter((el): el is HTMLElement => Boolean(el));
      if (!sections.length) return;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = sections.filter((el) => el.getBoundingClientRect().top <= 180);
      const current = atEnd && window.scrollY > 0 ? sections[sections.length - 1] : (passed[passed.length - 1] ?? sections[0]);
      setActive(current.id);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  return (
    <div className="sticky top-12 z-[55] -mx-1 mb-2 max-w-[100vw] overflow-x-auto border-b border-black/[0.07] bg-[#fbfbfd]/85 py-2 backdrop-blur-xl">
      <div className="tab-bar">
        {items.map((it) => (
          <a
            key={it.id}
            href={`#${it.id}`}
            onClick={(e) => {
              e.preventDefault();
              setActive(it.id);
              document.getElementById(it.id)?.scrollIntoView({ behavior: "smooth" });
            }}
            className="tab-pill"
            data-active={active === it.id}
          >
            {active === it.id && (
              <motion.span
                layoutId="section-nav-pill"
                className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            {it.label}
          </a>
        ))}
      </div>
    </div>
  );
}

/** Route-change transition: a fast, quiet settle. */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.36, ease: EASE }}>
      {children}
    </motion.div>
  );
}

export { Link, AnimatePresence, motion };
