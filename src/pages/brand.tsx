import { BrandShowcase } from "@/components/brand-showcase";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/ui";
import { breadcrumbJsonLd, canonical } from "@/lib/seo";
import { TOOL_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

const META = TOOL_PAGES.brand;

export const metadata = {
  title: META.title,
  description: META.description,
  keywords: META.keywords,
  alternates: { canonical: canonical("/brand") },
  openGraph: {
    type: "website" as const,
    url: canonical("/brand"),
    siteName: "SARAS",
    title: `${META.h1} | SARAS`,
    description: META.description,
    images: [{ url: "/images/saras-lockup.svg", alt: "SARAS emblem and wordmark lockup" }],
  },
};

export default function BrandPage() {
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ImageObject",
            name: "SARAS emblem",
            description: META.description,
            url: canonical("/brand"),
            contentUrl: `${canonical("/")}/images/saras-mark.svg`,
            encodingFormat: "image/svg+xml",
            creator: { "@type": "Organization", name: "SARAS" },
            keywords: "Saraswati, lotus, hamsa swan, open book, fountain pen nib, bindu, education logo",
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: META.h1 ?? "Brand & Logo", path: "/brand" },
          ]),
        ]}
      />
      <PageHero
        title={META.title}
        h1={META.h1}
        eyebrow={META.eyebrow}
        description={META.intro ?? META.description}
        variant="tint"
      />
      <div className="container py-12 md:py-16">
        <BrandShowcase />
      </div>
    </>
  );
}
