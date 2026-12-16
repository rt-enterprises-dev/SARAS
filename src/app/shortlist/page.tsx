import { JsonLd } from "@/components/json-ld";
import { ShortlistClient } from "@/components/shortlist-client";
import { PageHero } from "@/components/ui";
import { canonical, webApplicationJsonLd } from "@/lib/seo";
import { TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.shortlist;

export const metadata = {
  title: META.title,
  description: META.description,
  alternates: { canonical: canonical("/shortlist") },
  // Personal, localStorage-backed workspace — no indexable content.
  robots: { index: false, follow: true },
};

export default function ShortlistPage() {
  return (
    <>
      <JsonLd
        data={[
          webApplicationJsonLd(
            "SARAS Shortlist & Application Tracker",
            META.description,
            "/shortlist",
            [
              "Save colleges and schools to a personal shortlist",
              "Track application stage from research to admission",
              "Private per-college notes stored in your browser",
              "Admission document readiness checklist",
              "Send saved finalists to side-by-side comparison",
            ],
          ),
        ]}
      />
      <PageHero
        title={META.title}
        h1={META.h1}
        eyebrow={META.eyebrow}
        description={META.intro ?? META.description}
      />
      <div className="container py-10 md:py-12">
        <ShortlistClient />
      </div>
    </>
  );
}
