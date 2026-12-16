import { asc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, Flash } from "@/components/admin/forms";
import { saveSettingsAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Site settings", robots: { index: false, follow: false } };

const GROUPS: { title: string; description: string; match: (key: string) => boolean }[] = [
  { title: "Contact details", description: "Shown in the footer, contact page and structured data.", match: (k) => k.startsWith("contact_") },
  { title: "Homepage SEO", description: "Title, description and social image for the landing page.", match: (k) => k.startsWith("seo_home_") },
  { title: "Social profiles", description: "Only added links are displayed.", match: (k) => k.startsWith("social_") },
  { title: "FAQs", description: "JSON array of {question, answer}. Rendered on the homepage and /faqs.", match: (k) => k === "site_faq" },
  { title: "Legal & policy pages", description: "About, privacy, disclaimer, advertising, pricing. Basic HTML is allowed.", match: (k) => k.startsWith("legal_") },
];

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await db.select().from(s.siteConfig).orderBy(asc(s.siteConfig.key));

  const grouped = GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => g.match(r.key)) }));
  const handled = new Set(grouped.flatMap((g) => g.rows.map((r) => r.key)));
  const other = rows.filter((r) => !handled.has(r.key));

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Configuration</p>
        <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.026em] text-[#16181d]">Site settings</h1>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-[#6e7178]">
          Contact details, social links, homepage SEO and the legal pages. Changes go live immediately.
        </p>
      </header>

      <Flash error={sp.error} saved={sp.saved} />

      <form action={saveSettingsAction} className="space-y-4">
        {grouped.map((group) => (
          <AdminCard key={group.title} title={group.title} description={group.description}>
            {group.rows.length === 0 ? (
              <p className="text-[12.5px] text-[#6e7178]">No keys in this group yet.</p>
            ) : (
              <div className="space-y-3">
                {group.rows.map((row) => {
                  const isLong = row.value.length > 90 || row.key.startsWith("legal_") || row.key === "site_faq";
                  return (
                    <div key={row.key}>
                      <input type="hidden" name="__keys" value={row.key} />
                      <label htmlFor={row.key} className="block text-[12px] font-medium text-[#424245]">
                        {row.key}
                      </label>
                      {isLong ? (
                        <textarea
                          id={row.key}
                          name={`value__${row.key}`}
                          rows={row.key === "site_faq" ? 10 : 5}
                          defaultValue={row.value}
                          spellCheck={false}
                          className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 font-mono text-[12px] leading-relaxed outline-none focus:border-[#1f3a93] focus:bg-white"
                        />
                      ) : (
                        <input
                          id={row.key}
                          name={`value__${row.key}`}
                          defaultValue={row.value}
                          className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </AdminCard>
        ))}

        {other.length > 0 && (
          <AdminCard title="Other keys" description="Additional configuration values.">
            <div className="space-y-3">
              {other.map((row) => (
                <div key={row.key}>
                  <input type="hidden" name="__keys" value={row.key} />
                  <label htmlFor={row.key} className="block text-[12px] font-medium text-[#424245]">
                    {row.key}
                  </label>
                  <input
                    id={row.key}
                    name={`value__${row.key}`}
                    defaultValue={row.value}
                    className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
                  />
                </div>
              ))}
            </div>
          </AdminCard>
        )}

        <AdminCard title="Add a setting" description="Create a new key, or overwrite an existing one.">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="__newKey" className="block text-[12px] font-medium text-[#424245]">
                Key
              </label>
              <input
                id="__newKey"
                name="__newKey"
                placeholder="e.g. contact_phone"
                className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="__newValue" className="block text-[12px] font-medium text-[#424245]">
                Value
              </label>
              <input
                id="__newValue"
                name="__newValue"
                className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
              />
            </div>
          </div>
        </AdminCard>

        <div className="sticky bottom-4 z-10 flex items-center justify-end rounded-[14px] border border-black/[0.08] bg-white/95 px-4 py-3 backdrop-blur">
          <button type="submit" className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]">
            Save settings
          </button>
        </div>
      </form>
    </div>
  );
}
