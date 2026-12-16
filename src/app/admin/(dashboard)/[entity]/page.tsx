import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminCard, Flash } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { getEntity, listEntityRows } from "@/lib/admin/entities";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ entity: string }>; searchParams: Promise<Record<string, string | undefined>> };

function display(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return "…";
  const text = String(value);
  return text.length > 60 ? `${text.slice(0, 60)}…` : text;
}

export default async function AdminEntityListPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { entity: entityKey } = await params;
  const sp = await searchParams;
  const entity = getEntity(entityKey);
  if (!entity) notFound();

  const q = (sp.q ?? "").trim();
  const page = Number.parseInt(sp.page ?? "1", 10) || 1;
  const { rows, total, pages } = await listEntityRows(entity, { q, page, limit: 25 });

  const newHref = `/admin/${entity.key}/new`;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Content</p>
          <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.026em] text-[#16181d]">{entity.label}</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-[#6e7178]">{entity.description}</p>
        </div>
        {entity.canCreate !== false && (
          <Link href={newHref} className="btn btn-primary !min-h-[38px] !px-4 !text-[13px]">
            New {entity.singular.toLowerCase()}
          </Link>
        )}
      </header>

      <Flash error={sp.error} saved={sp.saved} deleted={sp.deleted} />

      <AdminCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <form method="get" action={`/admin/${entity.key}`} className="flex items-center gap-2">
            <input
              name="q"
              defaultValue={q}
              placeholder={`Search ${entity.label.toLowerCase()}…`}
              className="w-64 rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
            />
            <button type="submit" className="rounded-[9px] bg-[#16181d] px-3 py-2 text-[12.5px] font-medium text-white">
              Search
            </button>
            {q && (
              <Link href={`/admin/${entity.key}`} className="text-[12.5px] text-[#6e7178] hover:text-[#16181d]">
                Clear
              </Link>
            )}
          </form>
          <p className="text-[12px] text-[#6e7178] tabular-nums">
            {total} record{total === 1 ? "" : "s"}
            {q ? ` matching “${q}”` : ""}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-black/[0.08]">
                {entity.listFields.map((f, i) => (
                  <th key={`${f}-${i}`} className="px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">
                    {f}
                  </th>
                ))}
                <th className="px-3 py-2 text-right text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={entity.listFields.length + 1} className="px-3 py-8 text-center text-[13px] text-[#6e7178]">
                    No records yet.
                  </td>
                </tr>
              )}
              {rows.map((row) => {
                const id = String(row[entity.pk]);
                const publicHref = entity.publicPath?.(row);
                return (
                  <tr key={id} className="hover:bg-[#fbfbfa]">
                    {entity.listFields.map((f, i) => (
                      <td key={`${f}-${i}`} className="px-3 py-2.5 text-[#424245]">
                        {i === 0 ? (
                          <Link href={`/admin/${entity.key}/${id}`} className="font-medium text-[#16181d] hover:text-[#1f3a93]">
                            {display(row[f])}
                          </Link>
                        ) : (
                          display(row[f])
                        )}
                      </td>
                    ))}
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-3 text-[12px]">
                        {publicHref && (
                          <a href={publicHref} target="_blank" rel="noopener noreferrer" className="text-[#6e7178] hover:text-[#16181d]">
                            View
                          </a>
                        )}
                        <Link href={`/admin/${entity.key}/${id}`} className="font-medium text-[#1f3a93] hover:underline">
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-[12.5px]">
            <span className="text-[#6e7178]">
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link href={`/admin/${entity.key}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) }).toString()}`} className="rounded-full border border-black/[0.12] px-3 py-1.5 text-[#424245] hover:border-[#1f3a93]">
                  Previous
                </Link>
              )}
              {page < pages && (
                <Link href={`/admin/${entity.key}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) }).toString()}`} className="rounded-full border border-black/[0.12] px-3 py-1.5 text-[#424245] hover:border-[#1f3a93]">
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
