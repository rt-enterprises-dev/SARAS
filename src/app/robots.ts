import type { MetadataRoute } from "next";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Personal workspaces, parameterised result pages and form endpoints add
        // no crawl value and would dilute the index.
        disallow: ["/admin", "/admin/", "/shortlist", "/api/", "/search", "/compare?slugs="],
      },
    ],
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
    host: CANONICAL_ORIGIN,
  };
}
