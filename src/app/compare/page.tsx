import { CompareClient } from "@/components/compare-client";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/ui";
import { breadcrumbJsonLd, canonical, webApplicationJsonLd } from "@/lib/seo";
import { TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.compare;

export const metadata = {
  title: META.title,
  description: META.description,
  keywords: META.keywords,
  alternates: { canonical: canonical("/compare") },
  openGraph: {
    type: "website" as const,
    url: canonical("/compare"),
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

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ slugs?: string }> }) {
  const sp = await searchParams;
  const initialSlugs = (sp.slugs ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);

  return (
    <>
      <JsonLd
        data={[
          webApplicationJsonLd(
            "SARAS College Comparison Tool",
            META.description,
            "/compare",
            [
              "Side-by-side comparison of up to three Nepali colleges",
              "Tuition fee and scholarship comparison",
              "Degrees offered and university affiliation",
              "Objective SARAS institutional scores and verified criteria",
              "Campus facilities matrix",
              "Shareable comparison links",
            ],
          ),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: META.h1 ?? "Compare Colleges", path: "/compare" },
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
        <CompareClient initialSlugs={initialSlugs} />
      </div>
    </>
  );
}
