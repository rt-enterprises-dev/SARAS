import Link from "@/shims/next-link";
import { NAV_PRIMARY } from "@/lib/site";

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] items-center bg-white">
      <div className="container relative py-16 text-center">
        <p className="eyebrow">Error 404</p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.035em] text-[#1d1d1f] md:text-[3.5rem]">
          This page took a <span>gap year.</span>
        </h1>
        <p className="lead mx-auto mt-4 max-w-md">
          We couldn&apos;t find what you were looking for. It may have moved, or the link is older than your course
          syllabus.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            Back home
          </Link>
          <Link href="/colleges" className="btn btn-secondary">
            Browse colleges
          </Link>
        </div>
        <div className="mx-auto mt-12 flex max-w-2xl flex-wrap items-center justify-center gap-2">
          {NAV_PRIMARY.map((n) => (
            <Link key={n.href} href={n.href} className="chip">
              {n.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
