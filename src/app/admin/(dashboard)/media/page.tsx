import { desc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, Flash } from "@/components/admin/forms";
import { deleteMediaAction, uploadMediaAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Media & logos", robots: { index: false, follow: false } };

export default async function AdminMediaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const assets = await db.select().from(s.mediaAssets).orderBy(desc(s.mediaAssets.createdAt)).limit(120);

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Assets</p>
        <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.026em] text-[#16181d]">Media &amp; logos</h1>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-[#6e7178]">
          Upload official institution logos, paper PDFs and editorial images. Logo files named after the institution slug
          are detected automatically across the site.
        </p>
      </header>

      <Flash error={sp.error} saved={sp.saved} notice={sp.path ? `Uploaded to ${sp.path} — paste that path into any image field.` : undefined} />

      <AdminCard title="Upload a file" description="PNG, JPEG, WebP, SVG logos and PDFs up to 5 MB.">
        <form action={uploadMediaAction} className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="file" className="block text-[12px] font-medium text-[#424245]">
              File
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,.pdf"
              required
              className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[12.5px] text-[#424245] outline-none file:mr-3 file:rounded-full file:border-0 file:bg-[#16181d] file:px-3 file:py-1.5 file:text-[12px] file:font-medium file:text-white focus:border-[#1f3a93] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="category" className="block text-[12px] font-medium text-[#424245]">
              Category
            </label>
            <select id="category" name="category" className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white">
              <option value="logo">Institution logo</option>
              <option value="image">Editorial image</option>
              <option value="banner">Banner image</option>
              <option value="pdf">Examination paper (PDF)</option>
            </select>
          </div>
          <div>
            <label htmlFor="filename" className="block text-[12px] font-medium text-[#424245]">
              File name (optional)
            </label>
            <input
              id="filename"
              name="filename"
              placeholder="Use the institution slug for logos, e.g. techspire-college-4jorzn"
              className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="altText" className="block text-[12px] font-medium text-[#424245]">
              Alt text
            </label>
            <input
              id="altText"
              name="altText"
              className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
            />
          </div>
          <div className="md:col-span-2">
            <button type="submit" className="btn btn-primary !min-h-[36px] !px-4 !text-[13px]">
              Upload
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard title={`Library (${assets.length})`} description="Every uploaded file, newest first.">
        {assets.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[#6e7178]">No uploads yet.</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {assets.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-black/[0.08] bg-[#fbfbfa] text-[9px] font-semibold uppercase text-[#6e7178]">
                  {a.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.url} alt={a.altText ?? ""} className="h-full w-full object-contain" />
                  ) : (
                    "PDF"
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#16181d]">{a.originalName}</p>
                  <p className="truncate text-[11.5px] text-[#6e7178]">
                    {a.url} · {(a.sizeBytes / 1024).toFixed(0)} KB · {a.category} · {formatDate(a.createdAt)}
                  </p>
                </div>
                <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-[12px] font-medium text-[#1f3a93] hover:underline">
                  Open
                </a>
                <form action={deleteMediaAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className="text-[12px] font-medium text-[#9b1c1c] hover:underline">
                    Delete
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
