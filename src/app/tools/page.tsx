import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { JsonLd } from "@/components/json-ld";
import { ToolsClient, type DeadlineItem } from "@/components/tools-client";
import { PageHero } from "@/components/ui";
import { breadcrumbJsonLd, canonical, webApplicationJsonLd } from "@/lib/seo";
import { formatDate, TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.tools;

export const metadata = {
  title: META.title,
  description: META.description,
  keywords: META.keywords,
  alternates: { canonical: canonical("/tools") },
  openGraph: {
    type: "website" as const,
    url: canonical("/tools"),
    siteName: "SARAS",
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [{ url: META.banner!, width: 1374, height: 1145, alt: META.bannerAlt! }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [META.banner!],
  },
};

function cleanDateLabel(raw: string | null): string {
  if (!raw) return "";
  const formatted = formatDate(raw);
  return formatted || raw;
}

export default async function ToolsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const [exams, scholarships] = await Promise.all([
    db.select().from(s.exams).orderBy(asc(s.exams.title)),
    db.select().from(s.scholarships).orderBy(asc(s.scholarships.orderNo), desc(s.scholarships.createdAt)).limit(25),
  ]);

  const deadlines: DeadlineItem[] = [];

  for (const e of exams) {
    const raw = e.closingDate || e.examDate || null;
    if (!raw) continue;
    deadlines.push({
      id: `exam-${e.id}`,
      kind: "Exam",
      title: e.title,
      href: `/exams/${e.slug}`,
      dateLabel: e.closingDate ? `Form closes ${cleanDateLabel(e.closingDate)}` : `Exam ${cleanDateLabel(e.examDate)}`,
      rawDate: raw,
      subtitle: e.conductedBy || e.levelName,
    });
  }

  for (const sc of scholarships) {
    if (!sc.applicationDeadline || !sc.applicationDeadline.trim()) continue;
    const raw = sc.applicationDeadline.trim();
    const parsed = new Date(raw);
    deadlines.push({
      id: `schol-${sc.id}`,
      kind: "Scholarship",
      title: sc.name,
      href: `/scholarship/${sc.slug}`,
      dateLabel: cleanDateLabel(raw),
      rawDate: Number.isNaN(parsed.getTime()) ? null : raw,
      subtitle: sc.category,
    });
  }

  deadlines.sort((a, b) => {
    const ta = a.rawDate ? new Date(a.rawDate).getTime() : Number.POSITIVE_INFINITY;
    const tb = b.rawDate ? new Date(b.rawDate).getTime() : Number.POSITIVE_INFINITY;
    return ta - tb;
  });

  return (
    <>
      <JsonLd
        data={[
          webApplicationJsonLd(
            "SARAS Student Toolkit",
            META.description,
            "/tools",
            [
              "NEB / SEE GPA to percentage converter with degree eligibility preview",
              "Entrance exam practice questions for CSIT, BIT, CMAT, BBA, IOE and CEE",
              "Tuition, scholarship and cost-of-attendance calculator in NPR",
              "Pomodoro focus timer with session tracking",
              "Live admission, exam and scholarship deadline calendar",
            ],
          ),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: META.h1 ?? "Student Tools", path: "/tools" },
          ]),
        ]}
      />
      <PageHero
        title={META.title}
        h1={META.h1}
        eyebrow={META.eyebrow}
        description={META.intro ?? META.description}
        image={META.banner}
        imageAlt={META.bannerAlt}
      />
      <div className="container py-10 md:py-12">
        <ToolsClient initialTab={sp.tab} deadlines={deadlines} />
      </div>
    </>
  );
}
