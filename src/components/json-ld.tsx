// Renders schema.org JSON-LD graphs. Server-only, no client JavaScript shipped.
import type { ReactNode } from "react";

export function JsonLd({ data }: { data: unknown }): ReactNode {
  if (!data) return null;
  const graphs = Array.isArray(data) ? data.filter(Boolean) : [data];
  if (!graphs.length) return null;
  return (
    <script
      type="application/ld+json"
      // Safe: content is generated from our own typed builders, with HTML-unsafe
      // characters escaped so a payload can never terminate the script tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(graphs.length === 1 ? graphs[0] : graphs)
          .replace(/</g, "\\u003c")
          .replace(/>/g, "\\u003e")
          .replace(/&/g, "\\u0026"),
      }}
    />
  );
}
