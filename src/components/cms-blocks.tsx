/* eslint-disable @next/next/no-img-element */
// Phase 5/6 — renderer for CMS page blocks authored in the admin page builder.
// Supports hero, rich_text, image_text, cards, faq, cta, table and divider.
import Link from "@/shims/next-link";
import type { CmsBlock } from "@/db/schema";
import { imageSrc, sanitizeHtml } from "@/lib/site";

function RichText({ html }: { html: string }) {
  return <div className="prose-saras" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}

export function CmsBlocks({ blocks }: { blocks: CmsBlock[] }) {
  if (!blocks?.length) return null;

  return (
    <div className="space-y-10">
      {blocks.map((block, index) => {
        const key = block.id || `block-${index}`;
        const data = (block.data ?? {}) as Record<string, unknown>;

        switch (block.type) {
          case "rich_text":
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                {block.heading && (
                  <h2 className="font-display text-[1.5rem] font-semibold tracking-[-0.024em] text-[#16181d] md:text-[1.75rem]">
                    {block.heading}
                  </h2>
                )}
                {block.body && (
                  <div className="mt-3">
                    <RichText html={block.body} />
                  </div>
                )}
              </section>
            );

          case "image_text": {
            const img = imageSrc(block.imageUrl);
            return (
              <section key={key} id={block.id} className="scroll-mt-24 grid items-center gap-8 md:grid-cols-2">
                {img && (
                  <div className="overflow-hidden rounded-[18px] border border-black/[0.06] bg-[#f5f4f0]">
                    <img src={img} alt={block.imageAlt || block.heading || ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </div>
                )}
                <div>
                  {block.heading && (
                    <h2 className="font-display text-[1.4rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
                      {block.heading}
                    </h2>
                  )}
                  {block.body && (
                    <div className="mt-3">
                      <RichText html={block.body} />
                    </div>
                  )}
                  {block.ctaLabel && block.ctaHref && (
                    <Link href={block.ctaHref} className="link-arrow mt-5 inline-flex">
                      {block.ctaLabel} <span aria-hidden>›</span>
                    </Link>
                  )}
                </div>
              </section>
            );
          }

          case "cards": {
            const cards = Array.isArray(data.cards) ? (data.cards as { title: string; body: string }[]) : [];
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                {block.heading && (
                  <h2 className="font-display text-[1.4rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
                    {block.heading}
                  </h2>
                )}
                {block.body && <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[#6e7178]">{block.body}</p>}
                <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cards.map((c, i) => (
                    <li key={`${key}-${i}`} className="rounded-[16px] border border-black/[0.07] bg-white p-5">
                      <p className="text-[14.5px] font-semibold text-[#16181d]">{c.title}</p>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6e7178]">{c.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            );
          }

          case "faq": {
            const items = Array.isArray(data.items) ? (data.items as { question: string; answer: string }[]) : [];
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                {block.heading && (
                  <h2 className="font-display text-[1.4rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
                    {block.heading}
                  </h2>
                )}
                <div className="mt-5 divide-y divide-black/[0.07] overflow-hidden rounded-[16px] border border-black/[0.07] bg-white">
                  {items.map((f, i) => (
                    <details key={`${key}-${i}`} className="group px-5 py-4 open:bg-[#fbfbfa]">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                        <span className="text-[15px] font-medium tracking-[-0.012em] text-[#16181d]">{f.question}</span>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[13px] text-[#424245] transition-transform group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <div className="mt-2.5">
                        <RichText html={f.answer} />
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            );
          }

          case "table": {
            const head = Array.isArray(data.head) ? (data.head as string[]) : [];
            const rows = Array.isArray(data.rows) ? (data.rows as string[][]) : [];
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                {block.heading && (
                  <h2 className="font-display text-[1.4rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
                    {block.heading}
                  </h2>
                )}
                <div className="mt-4 overflow-x-auto rounded-[16px] border border-black/[0.07]">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[13.5px]">
                    <thead>
                      <tr className="bg-[#f5f4f0]">
                        {head.map((h) => (
                          <th key={h} className="px-4 py-3 font-semibold text-[#16181d]">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] bg-white">
                      {rows.map((r, i) => (
                        <tr key={`${key}-r-${i}`}>
                          {r.map((cell, j) => (
                            <td key={`${key}-c-${j}`} className="px-4 py-3 align-top text-[#424245]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          }

          case "cta":
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                <div className="rounded-[22px] bg-[#12151b] px-6 py-10 text-center text-white md:px-10">
                  {block.heading && (
                    <h2 className="font-display mx-auto max-w-xl text-[1.6rem] font-semibold leading-tight tracking-[-0.025em] md:text-[2rem]">
                      {block.heading}
                    </h2>
                  )}
                  {block.body && <p className="mx-auto mt-3 max-w-lg text-[14.5px] leading-relaxed text-white/70">{block.body}</p>}
                  {block.ctaLabel && block.ctaHref && (
                    <Link href={block.ctaHref} className="btn btn-lime mt-6">
                      {block.ctaLabel}
                    </Link>
                  )}
                </div>
              </section>
            );

          case "stats": {
            const stats = Array.isArray(data.stats) ? (data.stats as { label: string; value: string }[]) : [];
            return (
              <section key={key} id={block.id} className="scroll-mt-24">
                {block.heading && (
                  <h2 className="font-display text-[1.4rem] font-semibold tracking-[-0.022em] text-[#16181d] md:text-[1.6rem]">
                    {block.heading}
                  </h2>
                )}
                <dl className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
                  {stats.map((s, i) => (
                    <div key={`${key}-${i}`} className="rounded-[16px] border border-black/[0.07] bg-white p-5 text-center">
                      <dd className="font-display text-[1.6rem] font-semibold tracking-[-0.03em] text-[#16181d]">{s.value}</dd>
                      <dt className="mt-1 text-[12px] text-[#6e7178]">{s.label}</dt>
                    </div>
                  ))}
                </dl>
              </section>
            );
          }

          case "divider":
            return <hr key={key} className="border-black/[0.07]" />;

          default:
            return null;
        }
      })}
    </div>
  );
}
