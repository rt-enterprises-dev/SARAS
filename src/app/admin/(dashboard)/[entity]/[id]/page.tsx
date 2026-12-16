import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminCard, FieldInput, Flash } from "@/components/admin/forms";
import { deleteEntityAction, importLogoAction, saveEntityAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getEntity, getEntityRow, groupFields } from "@/lib/admin/entities";

export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{ entity: string; id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function AdminEntityEditPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { entity: entityKey, id } = await params;
  const sp = await searchParams;
  const entity = getEntity(entityKey);
  if (!entity) notFound();

  const isNew = id === "new";
  if (isNew && entity.canCreate === false) notFound();
  const row = isNew ? null : await getEntityRow(entity, id);
  if (!isNew && !row) notFound();

  const groups = groupFields(entity.fields);
  const publicHref = row && entity.publicPath ? entity.publicPath(row) : null;
  const supportsLogoImport = ["institutions", "universities", "consultancies"].includes(entity.key);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/admin/${entity.key}`} className="text-[12px] font-medium text-[#1f3a93] hover:underline">
            ← {entity.label}
          </Link>
          <h1 className="font-display mt-1.5 text-[1.55rem] font-semibold tracking-[-0.026em] text-[#16181d]">
            {isNew ? `New ${entity.singular.toLowerCase()}` : String(row?.title ?? row?.name ?? row?.fullname ?? row?.label ?? entity.singular)}
          </h1>
          {row && <p className="mt-1 text-[12px] text-[#6e7178]">{entity.pk === "id" ? `ID ${row.id}` : `Key ${row[entity.pk]}`}</p>}
        </div>
        <div className="flex items-center gap-2">
          {publicHref && (
            <a href={publicHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-[36px] !px-3.5 !text-[12.5px]">
              View on site ↗
            </a>
          )}
        </div>
      </header>

      <Flash error={sp.error} saved={sp.saved} />

      <form action={saveEntityAction} className="space-y-4">
        <input type="hidden" name="__entity" value={entity.key} />
        <input type="hidden" name="__id" value={isNew ? "" : id} />

        {groups.map(([group, fields]) => (
          <AdminCard key={group} title={group}>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map((field) => (
                <FieldInput key={field.name} field={field} value={row ? row[field.name] : null} />
              ))}
            </div>
          </AdminCard>
        ))}

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-black/[0.08] bg-white/95 px-4 py-3 backdrop-blur">
          <p className="text-[12px] text-[#6e7178]">
            {isNew ? "Creating a new record. Slugs are made unique automatically." : "Changes publish as soon as you save."}
          </p>
          <div className="flex items-center gap-2">
            <Link href={`/admin/${entity.key}`} className="btn btn-secondary !min-h-[36px] !px-3.5 !text-[12.5px]">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]">
              {isNew ? "Create" : "Save changes"}
            </button>
          </div>
        </div>
      </form>

      {supportsLogoImport && row && (
        <AdminCard
          title="Official logo importer"
          description="Downloads the logo from the institution's official website into /uploads/logos and marks it as pending verification. Only import a logo you are authorised to publish."
        >
          <form action={importLogoAction} className="grid gap-3 md:grid-cols-[2fr_1fr_auto] md:items-end">
            <input type="hidden" name="entityType" value={entity.key === "institutions" ? "institution" : entity.key === "universities" ? "university" : "consultancy"} />
            <input type="hidden" name="entityId" value={String(row.id)} />
            <input type="hidden" name="slug" value={String(row.slug)} />
            <input type="hidden" name="back" value={`/admin/${entity.key}/${id}`} />
            <div>
              <label htmlFor="logoUrl" className="block text-[12.5px] font-medium text-[#424245]">
                Logo image URL
              </label>
              <input
                id="logoUrl"
                name="logoUrl"
                type="url"
                placeholder="https://example.edu.np/images/logo.png"
                className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
              />
            </div>
            <div>
              <p className="text-[12.5px] font-medium text-[#424245]">Current logo</p>
              <p className="mt-1 truncate text-[12px] text-[#6e7178]">{String(row.logo ?? "None")}</p>
            </div>
            <button type="submit" className="btn btn-secondary !min-h-[38px] !px-4 !text-[12.5px]">
              Import
            </button>
          </form>
          <p className="mt-2 text-[11.5px] leading-relaxed text-[#6e7178]">
            You can also upload a file in <Link href="/admin/media" className="font-medium text-[#1f3a93] hover:underline">Media &amp; logos</Link> and paste
            its path into the logo field above.
          </p>
        </AdminCard>
      )}

      {!isNew && entity.canDelete && (
        <AdminCard title="Danger zone" description="Deleting is permanent. Records referenced by other tables cannot be removed.">
          <form action={deleteEntityAction}>
            <input type="hidden" name="__entity" value={entity.key} />
            <input type="hidden" name="__id" value={id} />
            <button type="submit" className="rounded-[9px] border border-[#c92a2a]/40 px-3.5 py-2 text-[12.5px] font-medium text-[#9b1c1c] hover:bg-[#fdf2f2]">
              Delete {entity.singular.toLowerCase()}
            </button>
          </form>
        </AdminCard>
      )}
    </div>
  );
}
