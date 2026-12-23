import Link from "@/shims/next-link";
import { store } from "@/db/store";
import { JsonLd } from "@/components/json-ld";
import { AdSlot } from "@/components/ads";
import { JobsClient, type JobItem } from "@/components/jobs-client";
import { PageHero } from "@/components/ui";
import { breadcrumbJsonLd, canonical, collectionPageJsonLd, jobPostingJsonLd } from "@/lib/seo";
import { publicVerificationLabel } from "@/lib/copy";
import { getJobMeta } from "@/lib/site-data";
import { isPreviewJob, TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.jobs;

export const metadata = {
  title: META.title,
  description: META.description,
  keywords: META.keywords,
  alternates: { canonical: canonical("/jobs") },
  openGraph: {
    type: "website" as const,
    url: canonical("/jobs"),
    siteName: "SARAS",
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [{ url: META.banner!, width: 1370, height: 1148, alt: META.bannerAlt! }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [META.banner!],
  },
};

export default function JobsPage() {
  const rows = [...store.vacancies].sort(
    (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || b.id - a.id,
  );
  const totalRow = { value: rows.length };
  const internRow = { value: rows.filter((r) => r.jobType === "Internship").length };
  const partRow = { value: rows.filter((r) => r.jobType === "Part-Time").length };
  const remoteRow = { value: rows.filter((r) => r.workMode === "Remote").length };

  const jobs: JobItem[] = rows.map((r) => {
    const meta = getJobMeta(r.slug);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      organization: r.organization,
      jobType: r.jobType ?? "Full-Time",
      workMode: r.workMode ?? "On-site",
      location: r.location ?? (r.workMode === "Remote" ? "Nepal (remote)" : "Nepal"),
      stipend: r.stipend,
      category: r.category,
      deadline: r.deadline,
      description: r.description,
      content: r.content,
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
      sponsored: meta?.sponsored ?? false,
      isSample: meta?.isSample ?? isPreviewJob(r),
      applyUrl: meta?.applyUrl,
      applyEmail: meta?.applyEmail,
      experience: meta?.experience,
      checked: publicVerificationLabel(r.verificationStatus),
    };
  });

  const liveJobs = jobs.filter((j) => !isPreviewJob(j));
  const allPreview = jobs.length > 0 && liveJobs.length === 0;
  const countLabel = allPreview ? "Preview roles" : "Open roles";

  const stats = [
    { label: allPreview ? "Preview roles" : "Open roles", value: allPreview ? Number(totalRow?.value ?? 0) : liveJobs.length },
    { label: "Internships", value: Number(internRow?.value ?? 0) },
    { label: "Part-time", value: Number(partRow?.value ?? 0) },
    { label: "Remote friendly", value: Number(remoteRow?.value ?? 0) },
  ];

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(META.title, META.description, "/jobs"),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: META.h1 ?? "Student Jobs & Internships", path: "/jobs" },
          ]),
          // Never emit JobPosting structured data for sample/preview records.
          ...liveJobs.map((j) =>
            jobPostingJsonLd({
              slug: j.slug,
              title: j.title,
              organization: j.organization,
              description: j.description,
              content: j.content,
              location: j.location,
              jobType: j.jobType,
              workMode: j.workMode,
              stipend: j.stipend,
              deadline: j.deadline,
              createdAt: j.createdAt,
            }),
          ),
        ]}
      />

      <PageHero
        title={META.title}
        h1={META.h1}
        eyebrow={META.eyebrow}
        description={META.intro ?? META.description}
        image={META.banner}
        imageAlt={META.bannerAlt}
        count={allPreview ? jobs.length : liveJobs.length}
        countLabel={countLabel}
      />

      {/* Snapshot strip: what a student can apply for right now */}
      <section className="border-b border-black/[0.07] bg-white">
        <div className="container grid grid-cols-2 gap-y-6 py-6 md:grid-cols-4">
          {stats.map((st) => (
            <div key={st.label} className="px-1 text-center md:text-left">
              <p className="font-display text-[1.6rem] font-semibold leading-none tracking-[-0.03em] text-[#16181d] tabular-nums">
                {st.value}
              </p>
              <p className="mt-1.5 text-[12px] text-[#6e7178]">{st.label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="container py-10 md:py-12">
        <div className="mb-6 empty:hidden">
          <AdSlot page="jobs" position="listing-card" />
        </div>
        {jobs.length === 0 ? (
          <div className="rounded-[20px] border border-black/[0.07] bg-white px-6 py-16 text-center">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.02em] text-[#16181d]">
              No opportunities are listed yet
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-[#6e7178]">
              SARAS publishes a role only after the employer confirms its details. If you run a company, school or
              campus that offers internships or student roles, send us the details and we will list it.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/contact?subject=Post%20an%20opportunity" className="btn btn-primary">
                Post an opportunity
              </Link>
              <Link href="/scholarship" className="btn btn-secondary">
                Browse scholarships
              </Link>
            </div>
          </div>
        ) : (
          <JobsClient jobs={jobs} />
        )}

        {/* Supporting copy: helps students and crawlers understand the board */}
        <section className="mt-14 grid gap-8 border-t border-black/[0.07] pt-10 md:grid-cols-3">
          <div className="md:col-span-2">
            <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.022em] text-[#16181d]">
              Student jobs, internships and freshers&apos; roles across Nepal
            </h2>
            <div className="prose-saras mt-3 text-[15px]">
              <p>
                This board lists internships, part-time roles, research fellowships and entry-level roles that employers
                offer to students and recent graduates in Nepal.
              </p>
              <p>
                Each listing shows the employer, work mode, location, stipend where it is published, the application
                deadline and a description. Use the filters to narrow the list, save roles to your browser, and send a
                short application through the form.
              </p>
              <p>
                SARAS does not charge students to apply. Always check the employer&apos;s details and never pay a fee to
                secure a role.
              </p>
            </div>
          </div>
          <aside className="space-y-4">
            <div className="rounded-[18px] border border-black/[0.07] bg-[#f5f4f0] p-5">
              <p className="text-[14px] font-semibold text-[#16181d]">Before you apply</p>
              <ul className="mt-2.5 space-y-1.5 text-[13px] text-[#6e7178]">
                <li>• Keep a one-page CV and a portfolio or project link ready</li>
                <li>• Note the deadline: most close within 2–4 weeks</li>
                <li>• Mention your program, semester and availability clearly</li>
              </ul>
            </div>
            <div className="rounded-[18px] border border-black/[0.07] bg-white p-5">
              <p className="text-[14px] font-semibold text-[#16181d]">Build your skills</p>
              <div className="mt-2.5 flex flex-col gap-1.5 text-[13px]">
                <Link href="/short-term-courses" className="text-[#1f3a93] hover:underline">
                  Short-term skill courses ›
                </Link>
                <Link href="/scholarship" className="text-[#1f3a93] hover:underline">
                  Scholarships open now ›
                </Link>
                <Link href="/tools?tab=practice" className="text-[#1f3a93] hover:underline">
                  Entrance practice questions ›
                </Link>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </>
  );
}
