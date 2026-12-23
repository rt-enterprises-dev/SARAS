"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { imageSrc } from "@/lib/site";
import { choices, FilterRow, FormDialog, Loading, Message, openFile, Pager, Upload, useAction, useFilters, useLoad, when, type Row } from "./kit";
import { Button, Card, Empty, Notice, PageTitle, Pill, TextInput } from "./ui";

const size = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function MediaPage() {
  const f = useFilters();
  const { data, error, reload } = useLoad<Row>(`/api/admin/media${f.query}`);
  const [editing, setEditing] = useState<Row | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const { message, run } = useAction();
  const done = () => { setEditing(null); setRemoving(null); reload(); };
  return (
    <>
      <PageTitle title="Media library" description="Pictures and documents. Large photos are made smaller before they are sent." action={
        <div className="flex flex-wrap gap-2">
          <Upload label="Upload picture" fields={{ visibility: "public", category: "image" }} onDone={reload} />
          <Upload label="Upload public PDF" accept="application/pdf" fields={{ visibility: "public", category: "document" }} onDone={reload} />
          <Upload label="Upload private file" accept="image/png,image/jpeg,image/webp,application/pdf" fields={{ visibility: "private", category: "document" }} onDone={reload} />
        </div>
      } />
      <div className="space-y-4">
        <Message value={message} />
        {data && !data.ready && <Notice kind="warn">File storage is not connected yet. Follow the storage step in docs/SETUP.md, then reload this page.</Notice>}
        <Card>
          <FilterRow f={f} selects={[{ name: "category", label: "Kind", options: choices("image", "logo", "banner", "document", "payment") }, { name: "visibility", label: "Who can open it", options: [{ value: "public", label: "Everyone" }, { value: "private", label: "Only the admin" }] }]} />
          {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="No files" text="Upload a picture to use it in listings, pages and adverts." /> : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {data.items.map((m: Row) => (
                <li key={m.id} className="overflow-hidden rounded-[14px] border border-black/[0.08] bg-white">
                  {m.visibility === "public" && m.mime_type.startsWith("image/") ? <img src={imageSrc(m.url)} alt={m.alt_text ?? ""} loading="lazy" className="h-36 w-full bg-[#f5f4f0] object-contain" /> : <div className="flex h-36 items-center justify-center bg-[#f5f4f0] text-[13px] font-medium text-[#424245]">{m.mime_type === "application/pdf" ? "PDF" : "Private picture"}</div>}
                  <div className="p-3 text-[12.5px]">
                    <p className="truncate font-medium" title={m.original_name}>{m.original_name}</p>
                    <p className="text-[#6e7178]">{size(m.size_bytes)}{m.width ? `, ${m.width} × ${m.height}` : ""}</p>
                    <p className="text-[#6e7178]">{when(m.created_at)}</p>
                    <div className="mt-1.5"><Pill tone={m.visibility === "public" ? "gray" : "amber"}>{m.visibility === "public" ? "Everyone" : "Only the admin"}</Pill></div>
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 font-medium">
                      <button type="button" className="text-[#1f3a93] hover:underline" onClick={() => void run(() => openFile(`/api/admin/media/${m.id}/file`))}>Open</button>
                      <button type="button" className="text-[#1f3a93] hover:underline" onClick={() => setEditing(m)}>Edit</button>
                      <button type="button" className="text-[#9b1c1c] hover:underline" onClick={() => setRemoving(m)}>Delete</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
          {data && data.total > 0 && <p className="mt-2 text-[12px] text-[#6e7178]">These files use {size(data.bytes)}. Supabase's free plan includes 1 GB of file storage.</p>}
        </Card>
      </div>
      {editing && (
        <FormDialog title={editing.original_name} action="Save" onClose={() => setEditing(null)} onDone={done} submit={async (v) => {
          await api("PUT", `/api/admin/media/${editing.id}`, { alt: v.alt });
          return {};
        }}>
          <TextInput label="Description" name="alt" hint="For people who cannot see the picture" defaultValue={editing.alt_text ?? ""} />
          <div>
            <p className="mb-2 text-[13px] text-[#6e7178]">Replace the file and keep its address, so every page that uses it is updated.</p>
            <ReplaceButton file={editing} onDone={done} />
          </div>
        </FormDialog>
      )}
      {removing && <FormDialog title="Delete file" action="Delete" danger onClose={() => setRemoving(null)} onDone={done} submit={() => api("DELETE", `/api/admin/media/${removing.id}`)}><p className="text-[13.5px] text-[#424245]">Delete “{removing.original_name}” for good? Files that are still in use are protected.</p></FormDialog>}
    </>
  );
}

function ReplaceButton({ file, onDone }: { file: Row; onDone: () => void }) {
  const { busy, message, run } = useAction();
  const [chosen, setChosen] = useState<File | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input type="file" aria-label="New file" accept={file.mime_type} onChange={(e) => setChosen(e.target.files?.[0] ?? null)} className="text-[13px]" />
      <Button variant="secondary" disabled={busy || !chosen} onClick={() => void run(async () => {
        const form = new FormData();
        form.set("file", chosen as File);
        return api("POST", `/api/admin/media/${file.id}/replace`, form);
      }).then((ok) => ok && onDone())}>{busy ? "Replacing…" : "Replace file"}</Button>
      <div className="w-full empty:hidden"><Message value={message} /></div>
    </div>
  );
}
