import { desc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, Flash } from "@/components/admin/forms";
import { updateMessageAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox", robots: { index: false, follow: false } };

const STATUSES = ["new", "in_progress", "resolved", "archived"];

export default async function AdminInboxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const messages = await db.select().from(s.contactMessages).orderBy(desc(s.contactMessages.createdAt)).limit(100);

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Enquiries</p>
        <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.026em] text-[#16181d]">Inbox</h1>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-[#6e7178]">
          Messages from the contact form, membership enquiries, admission requests, score evidence and job applications.
        </p>
      </header>

      <Flash error={sp.error} saved={sp.saved} />

      {messages.length === 0 ? (
        <AdminCard>
          <p className="py-8 text-center text-[13px] text-[#6e7178]">No messages yet.</p>
        </AdminCard>
      ) : (
        <div className="space-y-3">
          {messages.map((m) => (
            <AdminCard key={m.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] ${m.status === "new" ? "bg-[#1f3a93]/10 text-[#18307a]" : "bg-black/[0.05] text-[#6e7178]"}`}>
                      {m.status.replace("_", " ")}
                    </span>
                    <p className="text-[14px] font-semibold text-[#16181d]">{m.subject || "Enquiry"}</p>
                  </div>
                  <p className="mt-1 text-[12px] text-[#6e7178]">
                    {m.name} · <a href={`mailto:${m.email}`} className="text-[#1f3a93] hover:underline">{m.email}</a>
                    {m.phone ? ` · ${m.phone}` : ""} · {formatDate(m.createdAt)}
                  </p>
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap rounded-[10px] bg-[#fbfbfa] px-3.5 py-3 text-[13px] leading-relaxed text-[#424245]">
                {m.message}
              </p>

              <form action={updateMessageAction} className="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={m.id} />
                <div>
                  <label htmlFor={`status-${m.id}`} className="block text-[11.5px] font-medium text-[#424245]">
                    Status
                  </label>
                  <select
                    id={`status-${m.id}`}
                    name="status"
                    defaultValue={m.status}
                    className="mt-1 rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
                  >
                    {STATUSES.map((x) => (
                      <option key={x} value={x}>
                        {x.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 pb-1.5 text-[12.5px] text-[#424245]">
                  <input type="checkbox" name="isRead" defaultChecked={m.isRead} className="h-4 w-4 accent-[#1f3a93]" />
                  Mark as read
                </label>
                <div className="min-w-[200px] flex-1">
                  <label htmlFor={`note-${m.id}`} className="block text-[11.5px] font-medium text-[#424245]">
                    Internal note
                  </label>
                  <input
                    id={`note-${m.id}`}
                    name="adminNote"
                    defaultValue={m.adminNote ?? ""}
                    className="mt-1 w-full rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
                  />
                </div>
                <button type="submit" className="rounded-[9px] bg-[#16181d] px-3.5 py-2 text-[12.5px] font-medium text-white">
                  Update
                </button>
              </form>
            </AdminCard>
          ))}
        </div>
      )}
    </div>
  );
}
