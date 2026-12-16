import { MatchClient } from "@/components/match-client";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/ui";
import { listDisciplines } from "@/lib/queries";
import { breadcrumbJsonLd, canonical, webApplicationJsonLd } from "@/lib/seo";
import { TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.match;

export const metadata = {
  title: META.title,
  description: META.description,
  keywords: META.keywords,
  alternates: { canonical: canonical("/match") },
  openGraph: {
    type: "website" as const,
    url: canonical("/match"),
    siteName: "SARAS",
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [{ url: META.banner!, width: 1536, height: 1024, alt: META.bannerAlt! }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [META.banner!],
  },
};

export default async function MatchPage() {
  const disciplines = await listDisciplines();
  return (
    <>
      <JsonLd
        data={[
          webApplicationJsonLd(
            "SARAS College Match Quiz",
            META.description,
            "/match",
            [
              "Four-question guided college matcher",
              "Scores colleges by level, discipline, location and institute type",
              "Match percentage with transparent reasons",
              "Save matches to a personal shortlist",
              "Send matches straight to side-by-side comparison",
            ],
          ),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: META.h1 ?? "College Match Quiz", path: "/match" },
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
      <div className="container py-12 md:py-16">
        <MatchClient disciplines={disciplines.map((d) => ({ id: d.id, title: d.title }))} />
      </div>
    </>
  );
}
