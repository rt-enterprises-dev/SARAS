import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsBlocks } from "@/components/cms-blocks";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs } from "@/components/ui-extras";
import { getCmsPage } from "@/lib/queries";
import { breadcrumbJsonLd, canonical } from "@/lib/seo";
import { formatDate, imageSrc } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCmsPage(slug);
  if (!page) return { title: "Page not found" };
  const description = page.metaDescription || page.subtitle || `${page.title} — SARAS.`;
  const image = imageSrc(page.ogImage) || imageSrc(page.heroImage) || "/images/edu-campus-life.jpg";
  return {
    title: page.metaTitle || page.title,
    description,
    keywords: page.keywords,
    alternates: { canonical: canonical(`/p/${page.slug}`) },
    robots: page.noIndex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "article",
      url: canonical(`/p/${page.slug}`),
      siteName: "SARAS",
      title: `${page.metaTitle || page.title} | SARAS`,
      description,
      images: [{ url: image, width: 1536, height: 1024, alt: page.heroImageAlt || page.title }],
    },
    twitter: { card: "summary_large_image", title: page.metaTitle || page.title, description, images: [image] },
  };
}

export default async function CmsPageView({ params }: Props) {
  const { slug } = await params;
  const page = await getCmsPage(slug);
  if (!page) notFound();

  const hero = imageSrc(page.heroImage);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: page.title,
            description: page.metaDescription || page.subtitle || page.title,
            url: canonical(`/p/${page.slug}`),
            image: hero || undefined,
            datePublished: page.publishedAt ? new Date(page.publishedAt).toISOString() : undefined,
            dateModified: new Date(page.updatedAt).toISOString(),
            author: { "@type": "Organization", name: "SARAS Editorial" },
            publisher: { "@id": `${canonical("/")}/#organization` },
            inLanguage: "en",
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.title, path: `/p/${page.slug}` },
          ]),
        ]}
      />

      <article>
        {hero ? (
          <header className="relative overflow-hidden bg-[#12151b]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hero} alt={page.heroImageAlt || page.title} className="absolute inset-0 h-full w-full object-cover opacity-45" />
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ background: "linear-gradient(180deg, rgba(18,21,27,0.55) 0%, rgba(18,21,27,0.48) 45%, rgba(18,21,27,0.86) 100%)" }}
            />
            <div className="container relative py-14 text-white md:py-20">
              {page.eyebrow && <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#e6c47e]">{page.eyebrow}</p>}
              <h1 className="font-display mt-2.5 max-w-3xl text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.03em] sm:text-[2.6rem] md:text-[3.1rem]">
                {page.title}
              </h1>
              {page.subtitle && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/80 md:text-[17px]">{page.subtitle}</p>}
              <p className="mt-4 text-[12px] text-white/55">
                SARAS Editorial{page.publishedAt ? ` · ${formatDate(page.publishedAt)}` : ""}
              </p>
            </div>
          </header>
        ) : (
          <header className="border-b border-black/[0.07] bg-white">
            <div className="container py-12 md:py-16">
              {page.eyebrow && <p className="eyebrow text-[#8b6829]">{page.eyebrow}</p>}
              <h1 className="font-display mt-2 max-w-3xl text-[2rem] font-semibold leading-[1.07] tracking-[-0.03em] text-[#16181d] md:text-[2.8rem]">
                {page.title}
              </h1>
              {page.subtitle && <p className="lead mt-3 max-w-2xl">{page.subtitle}</p>}
            </div>
          </header>
        )}

        <div className="container max-w-3xl py-8 md:py-12">
          <Breadcrumbs items={[{ label: page.title }]} />
          <div className="mt-6">
            <CmsBlocks blocks={page.blocks} />
          </div>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.07] pt-6">
            <p className="text-[12px] text-[#6e7178]">
              Last updated {formatDate(page.updatedAt)} · Written by SARAS Editorial
            </p>
            <div className="flex flex-wrap gap-3 text-[13px]">
              <Link href="/colleges" className="font-medium text-[#1f3a93] hover:underline">
                Colleges
              </Link>
              <Link href="/schools" className="font-medium text-[#1f3a93] hover:underline">
                Schools
              </Link>
              <Link href="/notes" className="font-medium text-[#1f3a93] hover:underline">
                Study notes
              </Link>
            </div>
          </footer>
        </div>
      </article>
    </>
  );
}
