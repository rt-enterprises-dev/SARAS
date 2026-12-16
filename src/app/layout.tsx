import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "@/components/client";
import { JsonLd } from "@/components/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { BackToTop, ScrollProgress } from "@/components/motion";
import { CompareDock, StudentProvider } from "@/components/student-context";
import { Footer } from "@/components/ui";
import { getSiteConfig, popularSearches } from "@/lib/queries";
import { SITE } from "@/lib/site";

// Layout reads CMS data on every request so header search and footer contacts stay live.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: "%s | SARAS" },
  description: SITE.description,
  applicationName: "SARAS",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: SITE.title,
    description: SITE.description,
    url: SITE.url,
    siteName: SITE.name,
    images: [{ url: "/images/hero-campus.jpg", width: 1408, height: 768, alt: SITE.name }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
    images: ["/images/hero-campus.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#fbfbfd",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [config, popular] = await Promise.all([getSiteConfig(), popularSearches()]);
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-[#1d1d1f] antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[999] focus:rounded-full focus:bg-[#1d1d1f] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
        >
          Skip to content
        </a>
        <StudentProvider>
          <JsonLd data={[organizationJsonLd(config), websiteJsonLd()]} />
        <ScrollProgress />
          <Header popular={popular} />
          <main id="main" className="min-h-[60vh]">
            {children}
          </main>
          <Footer config={config} />
          <CompareDock />
          <BackToTop />
        </StudentProvider>
      </body>
    </html>
  );
}
