"use client";
// Every message from the website, with its follow-up, log and ready-made replies.
import { useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import { api } from "@/lib/api";
import { choices, CommunicationLog, day, EmailComposer, Facts, FilterRow, FormDialog, Go, Loading, Message, Pager, Status, useAction, useFilters, useLoad, when, type Row } from "./kit";
import { Button, Card, Empty, Notice, PageTitle, Select, Table, TextArea, TextInput } from "./ui";

const STATUSES = ["new", "in_progress", "waiting_response", "awaiting_payment", "resolved", "rejected", "closed"];
const REPLY: Record<string, string> = { listing_new: "registration_response", missing_institution: "registration_response", correction_listing: "correction_response", correction_course: "correction_response", correction_scholarship: "correction_response", listing_update: "correction_response", membership: "membership_information", advertising: "advertising_enquiry" };

export function InboxPage({ initial }: { initial: { status: string; kind: string; due: string } }) {
  const f = useFilters(initial);
  const { data, error } = useLoad<Row>(`/api/admin/requests${f.query}`);
  const kinds: Record<string, string> = data?.kinds ?? {};
  return (
    <>
      <PageTitle title="Inbox" description="Requests, corrections, enquiries and complaints from the website. SARAS never sends email by itself: you reply from Gmail and note it here." />
      <Card>
        <FilterRow f={f} selects={[
          { name: "status", label: "Status", options: [{ value: "open", label: "Open" }, ...choices(...STATUSES)] },
          { name: "kind", label: "Kind", options: [{ value: "listing", label: "All listing requests" }, { value: "correction", label: "All corrections and complaints" }, ...Object.entries(kinds).map(([value, label]) => ({ value, label }))] },
          { name: "due", label: "Follow-up", options: [{ value: "1", label: "Due today or earlier" }] },
        ]} />
        {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="Nothing here" text="New messages from the website appear here straight away." /> : (
          <Table head={["From", "About", "Kind", "Status", "Follow up", "Received"]}>
            {data.items.map((m: Row) => (
              <tr key={m.id} className={m.status === "new" ? "font-medium" : ""}>
                <td className="px-2 py-2.5"><Go to={`/admin/requests/${m.id}`}>{m.name}</Go><span className="block text-[11.5px] font-normal text-[#6e7178]">{m.email}</span></td>
                <td className="px-2 py-2.5">{m.organization_name || m.subject}</td>
                <td className="px-2 py-2.5 font-normal">{kinds[m.kind]}</td>
                <td className="px-2 py-2.5"><Status value={m.status} /></td>
                <td className="px-2 py-2.5 font-normal">{m.follow_up_on ? day(m.follow_up_on) : "–"}</td>
                <td className="px-2 py-2.5 font-normal">{when(m.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
      </Card>
    </>
  );
}

export function RequestPage({ id }: { id: number }) {
  const router = useRouter();
  const { data, error, reload } = useLoad<Row>(`/api/admin/requests/${id}`);
  const inst = useLoad<Row>("/api/admin/records/institutions/options");
  const settings = useLoad<Row>("/api/admin/settings");
  const [removing, setRemoving] = useState(false);
  const { busy, message, run } = useAction();
  if (!data || !settings.data) return <Loading error={error || settings.error} />;
  const m = data.enquiry;
  const today = settings.data.today;
  const update = (patch: Row, done = "Saved.") => run(() => api("PUT", `/api/admin/requests/${id}`, patch), done).then((ok) => ok && reload());
  const canCreate = ["listing_new", "missing_institution"].includes(m.kind) && !m.institution_id;
  return (
    <>
      <p className="mb-3 text-[13px]"><Go to="/admin/requests">← Inbox</Go></p>
      <PageTitle title={m.organization_name || m.subject || m.name} description={`${data.kindLabel} · ${m.reference} · received ${when(m.created_at)}`} action={<Status value={m.status} />} />
      <div className="space-y-4">
        <Message value={message} />
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Card title="Message">
              <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#16181d]">{m.message}</p>
              <div className="mt-5 border-t border-black/[0.07] pt-4">
                <Facts items={[["Name", m.name], ["Email", <a key="e" className="text-[#1f3a93] hover:underline" href={`mailto:${m.email}`}>{m.email}</a>], ["Phone", m.phone], ["Subject", m.subject], ...Object.entries(m.details ?? {}).map(([k, v]): [string, string] => [data.detailLabels[k] ?? k, String(v)])]} />
              </div>
              <p className="mt-4 text-[12px] text-[#6e7178]">The sender wrote these details. They are not checked yet.</p>
            </Card>
            <Card title="Reply by email"><EmailComposer key={m.id} to={m.email} today={today} enquiryId={id} suggested={REPLY[m.kind] ?? "general_response"} values={{ name: m.name, reference: m.reference, institution: m.organization_name ?? m.institution_name, plan: m.details?.plan, duration: m.details?.period }} onLogged={reload} /></Card>
            <CommunicationLog items={data.communications} enquiryId={id} today={today} onChange={reload} />
          </div>
          <div className="space-y-4">
            <Card title="Next step">
              <form key={`${m.updated_at}`} className="grid gap-4" onSubmit={(e) => {
                e.preventDefault();
                const v = Object.fromEntries(new FormData(e.currentTarget));
                void update({ status: v.status, followUpOn: v.followUpOn, adminNote: v.adminNote, institutionId: v.institutionId });
              }}>
                <Select label="Status" name="status" defaultValue={m.status} options={choices(...STATUSES)} />
                <TextInput label="Follow up on" name="followUpOn" type="date" defaultValue={m.follow_up_on ?? ""} />
                <Select key={inst.data ? "ready" : "loading"} label="Related institution" name="institutionId" defaultValue={m.institution_id ?? ""} options={[{ value: "", label: "None" }, ...(inst.data?.items ?? []).map((o: Row) => ({ value: String(o.id), label: o.hint ? `${o.label} (${o.hint})` : o.label }))]} />
                <TextArea label="Private notes" name="adminNote" defaultValue={m.admin_note ?? ""} />
                <div><Button type="submit" disabled={busy}>Save</Button></div>
              </form>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-black/[0.07] pt-4">
                {canCreate && <Button variant="secondary" disabled={busy} onClick={() => { let to = 0; void run(async () => { to = (await api<Row>("POST", `/api/admin/requests/${id}/listing`, {})).id; }).then((ok) => ok && router.push(`/admin/records/institutions/${to}`)); }}>Create draft listing</Button>}
                {m.institution_id && <Go to={`/admin/records/institutions/${m.institution_id}`}><span className="btn btn-secondary">Open listing</span></Go>}
                {["membership", "listing_new", "institution"].includes(m.kind) && <Go to="/admin/subscriptions"><span className="btn btn-secondary">New subscription</span></Go>}
              </div>
              {canCreate && <p className="mt-3 text-[12.5px] text-[#6e7178]">The draft stays hidden and unverified until you check and publish it.</p>}
            </Card>
            {data.earlier.length > 0 && (
              <Card title="Earlier messages from this person">
                <ul className="space-y-2 text-[13px]">{data.earlier.map((x: Row) => <li key={x.id}><Go to={`/admin/requests/${x.id}`}>{x.subject || x.reference}</Go> <span className="text-[#6e7178]">{day(x.created_at)}</span></li>)}</ul>
              </Card>
            )}
            <Card title="Privacy"><p className="mb-3 text-[13px] leading-relaxed text-[#6e7178]">If someone asks SARAS to delete their message, delete it here. The activity log keeps only the reference.</p><Button variant="danger" onClick={() => setRemoving(true)}>Delete message</Button></Card>
          </div>
        </div>
      </div>
      {removing && <FormDialog title="Delete this message" action="Delete" danger onClose={() => setRemoving(false)} submit={() => api("DELETE", `/api/admin/requests/${id}`)} onDone={() => router.replace("/admin/requests")}><Notice kind="warn">This cannot be undone. The message, its details and its communication log are removed.</Notice></FormDialog>}
    </>
  );
}
