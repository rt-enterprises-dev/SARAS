"use client";
import { useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import { api } from "@/lib/api";
import { imageSrc } from "@/lib/site";
import { choices, day, Facts, FilterRow, FormDialog, Go, History, Loading, Message, money, Pager, PictureField, plainAmount, Status, useAction, useFilters, useLoad, type Row } from "./kit";
import { Button, Card, Empty, Notice, PageTitle, Select, Table, TextArea, TextInput } from "./ui";

const STATES = ["draft", "pending", "awaiting_payment", "scheduled", "active", "paused", "limit_reached", "expired", "rejected", "cancelled"];
const rate = (c: Row) => (c.views ? `${((c.clicks / c.views) * 100).toFixed(1)}%` : "–");

export function CampaignsPage({ state }: { state: string }) {
  const f = useFilters({ state });
  const { data, error } = useLoad<Row>(`/api/admin/campaigns${f.query}`);
  return (
    <>
      <PageTitle title="Advertising campaigns" description="An advert appears only when it is approved, fully paid and inside its dates. It always carries a label and never changes any ranking." action={<Go to="/admin/campaigns/new"><span className="btn btn-primary">New campaign</span></Go>} />
      <Card>
        <FilterRow f={f} selects={[{ name: "state", label: "State", options: choices(...STATES) }]} />
        {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="No campaigns" text="Add the advertiser first, then create a campaign." /> : (
          <Table head={["Campaign", "Advertiser", "Place", "Dates", "State", "Views", "Clicks"]}>
            {data.items.map((c: Row) => <tr key={c.id}><td className="px-2 py-2.5"><Go to={`/admin/campaigns/${c.id}`}>{c.name}</Go><span className="block text-[11.5px] text-[#6e7178]">{c.reference}</span></td><td className="px-2 py-2.5">{c.company}</td><td className="px-2 py-2.5">{c.place}</td><td className="px-2 py-2.5">{day(c.starts_on)} to {day(c.ends_on)}</td><td className="px-2 py-2.5"><Status value={c.state} /></td><td className="px-2 py-2.5 tabular-nums">{c.views}</td><td className="px-2 py-2.5 tabular-nums">{c.clicks}</td></tr>)}
          </Table>
        )}
        {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
      </Card>
    </>
  );
}

export function CampaignPage({ id }: { id: number }) {
  const router = useRouter();
  const { data, error, reload } = useLoad<Row>(`/api/admin/campaigns/${id}`);
  const [dialog, setDialog] = useState<"reject" | "cancel" | "renew" | "payment" | null>(null);
  const { busy, message, run } = useAction();
  if (!data) return <Loading error={error} />;
  const c = data.campaign;
  const act = (action: string) => run(() => api("POST", `/api/admin/campaigns/${id}/action`, { action }), "Saved.").then((ok) => ok && reload());
  const closed = c.state === "cancelled";
  const due = c.agreed_amount_minor - c.paid_minor;
  const waiting = data.payments.some((p: Row) => ["draft", "awaiting_payment", "payment_reported", "verification_pending"].includes(p.status));
  return (
    <>
      <p className="mb-3 text-[13px]"><Go to="/admin/campaigns">← Campaigns</Go></p>
      <PageTitle title={c.name} description={`${c.company} · ${c.reference}`} action={
        <div className="flex flex-wrap items-center gap-2">
          <Status value={c.state} />
          {!closed && <Go to={`/admin/campaigns/${id}/edit`}><span className="btn btn-secondary">Edit</span></Go>}
          {["draft", "rejected"].includes(c.approval_status) && !closed && <Button variant="secondary" disabled={busy} onClick={() => void act("submit")}>Send for approval</Button>}
          {c.approval_status !== "approved" && !closed && <Button disabled={busy} onClick={() => void act("approve")}>Approve</Button>}
          {c.approval_status === "pending" && !closed && <Button variant="danger" onClick={() => setDialog("reject")}>Reject</Button>}
          {c.approval_status === "approved" && !closed && c.state !== "expired" && <Button variant="secondary" disabled={busy} onClick={() => void act(c.is_paused ? "resume" : "pause")}>{c.is_paused ? "Resume" : "Pause"}</Button>}
          <Button variant="secondary" onClick={() => setDialog("renew")}>Renew</Button>
          {!closed && c.state !== "expired" && <Button variant="danger" onClick={() => setDialog("cancel")}>Cancel</Button>}
        </div>
      } />
      <div className="space-y-4">
        <Message value={message} />
        {c.rejection_reason && <Notice kind="error">Rejected: {c.rejection_reason}</Notice>}
        {!closed && due > 0 && <Notice kind="warn">{money(due, c.currency)} is not paid yet. The advert stays hidden until the payment is verified.</Notice>}
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Card title="Advert">
              {c.image_url ? <img src={imageSrc(c.image_url)} alt={c.image_alt ?? ""} className="mb-4 max-h-64 w-full rounded-[12px] border border-black/[0.08] bg-[#f5f4f0] object-contain" /> : <Notice>No picture yet. {c.recommended_size && `Best size: ${c.recommended_size}.`}</Notice>}
              <div className="mt-4"><Facts items={[["Label", c.label], ["Place", c.place], ["Link", c.target_url], ["First day", day(c.starts_on)], ["Last day", day(c.ends_on)], ["Agreed price", money(c.agreed_amount_minor, c.currency)], ["Maximum views", c.impression_limit], ["Notes", c.notes]]} /></div>
            </Card>
            <Card title="Payments" action={!closed && due > 0 && !waiting ? <Button variant="secondary" onClick={() => setDialog("payment")}>Add payment</Button> : undefined}>
              {data.payments.length === 0 ? <p className="text-[13px] text-[#6e7178]">No payments.</p> : <Table head={["Payment", "Amount", "Status", "Receipt"]}>{data.payments.map((p: Row) => <tr key={p.id}><td className="px-2 py-2.5"><Go to={`/admin/payments/${p.id}`}>{p.reference}</Go></td><td className="px-2 py-2.5 tabular-nums">{money(p.amount_minor, p.currency)}</td><td className="px-2 py-2.5"><Status value={p.status} /></td><td className="px-2 py-2.5">{p.receipt_id ? <Go to={`/admin/receipts/${p.receipt_id}`}>{p.receipt_number}</Go> : "–"}</td></tr>)}</Table>}
            </Card>
          </div>
          <div className="space-y-4">
            <Card title="Results">
              <Facts items={[["Views", String(c.views)], ["Clicks", String(c.clicks)], ["Clicks per view", rate(c)]]} />
              <p className="mt-3 text-[12px] text-[#6e7178]">Each visitor counts at most once an hour.</p>
              {data.daily.length > 0 && <div className="mt-4"><Table head={["Day", "Views", "Clicks"]}>{data.daily.map((x: Row) => <tr key={x.metric_date}><td className="px-2 py-2">{day(x.metric_date)}</td><td className="px-2 py-2 tabular-nums">{x.impressions}</td><td className="px-2 py-2 tabular-nums">{x.clicks}</td></tr>)}</Table></div>}
            </Card>
            <Card title="History"><History items={data.history} /></Card>
          </div>
        </div>
      </div>
      {(dialog === "reject" || dialog === "cancel") && <FormDialog title={dialog === "reject" ? "Reject campaign" : "Cancel campaign"} action={dialog === "reject" ? "Reject" : "Cancel campaign"} danger onClose={() => setDialog(null)} onDone={() => { setDialog(null); reload(); }} submit={(v) => api("POST", `/api/admin/campaigns/${id}/action`, { action: dialog, reason: v.reason })}><TextInput label="Reason" name="reason" required /></FormDialog>}
      {dialog === "renew" && <FormDialog title="Renew campaign" action="Create renewal" onClose={() => setDialog(null)} onDone={(r) => router.push(`/admin/campaigns/${r.id}`)} submit={(v) => api("POST", `/api/admin/campaigns/${id}/action`, { action: "renew", startsOn: v.startsOn })}><p className="text-[13.5px] text-[#424245]">Copies this campaign with the same length and price. It needs a new approval and payment.</p><TextInput label="First day" name="startsOn" type="date" required /></FormDialog>}
      {dialog === "payment" && <FormDialog title="Add payment" action="Add" onClose={() => setDialog(null)} onDone={(r) => router.push(`/admin/payments/${r.id}`)} submit={(v) => api("POST", "/api/admin/payments", { purpose: "advertising", campaignId: id, amount: v.amount })}><TextInput label={`Amount (${c.currency})`} name="amount" inputMode="decimal" defaultValue={plainAmount(due, c.currency)} required /></FormDialog>}
    </>
  );
}

export function CampaignEditor({ id }: { id: number | null }) {
  const router = useRouter();
  const existing = useLoad<Row>(id ? `/api/admin/campaigns/${id}` : null);
  const advertisers = useLoad<Row>("/api/admin/records/advertisers/options");
  const places = useLoad<Row>("/api/admin/records/ad-placements/options");
  const packages = useLoad<Row>("/api/admin/records/ad-packages?page=1");
  const [picture, setPicture] = useState<string | null | undefined>(undefined);
  const { busy, message, run } = useAction();
  if ((id && !existing.data) || !advertisers.data || !places.data || !packages.data) return <Loading error={existing.error || advertisers.error || places.error || packages.error} />;
  const c: Row = existing.data?.campaign ?? {};
  const image = picture === undefined ? (c.image_url ?? null) : picture;
  if (!id && advertisers.data.items.length === 0) return <><PageTitle title="New campaign" /><Empty title="Add an advertiser first" text="A campaign belongs to a company or institution." /><p className="mt-4 text-center"><Go to="/admin/records/advertisers/new">Add advertiser</Go></p></>;
  return (
    <>
      <p className="mb-3 text-[13px]"><Go to={id ? `/admin/campaigns/${id}` : "/admin/campaigns"}>← Back</Go></p>
      <PageTitle title={id ? `Edit ${c.name}` : "New campaign"} />
      <Card>
        <form className="grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget));
          let to = id;
          void run(async () => { to = (await api<Row>(id ? "PUT" : "POST", `/api/admin/campaigns${id ? `/${id}` : ""}`, { ...v, imageUrl: image })).id; }).then((ok) => ok && router.replace(`/admin/campaigns/${to}`));
        }}>
          {c.approval_status === "approved" && <Notice kind="warn">Changing the picture, link, place, label, name or dates sends this advert back for approval.</Notice>}
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Campaign name" name="name" defaultValue={c.name} hint="Visitors can see this" required />
            <Select label="Advertiser" name="advertiserId" defaultValue={c.advertiser_id ?? ""} required options={[{ value: "", label: "Choose" }, ...advertisers.data.items.map((o: Row) => ({ value: String(o.id), label: o.label }))]} />
            <Select label="Place on the website" name="placementId" defaultValue={c.placement_id ?? ""} required options={[{ value: "", label: "Choose" }, ...places.data.items.map((o: Row) => ({ value: String(o.id), label: o.label }))]} />
            <Select label="Package" name="packageId" defaultValue={c.package_id ?? ""} options={[{ value: "", label: "None" }, ...packages.data.items.map((o: Row) => ({ value: String(o.id), label: o.title }))]} />
            <Select label="Label on the advert" name="label" defaultValue={c.label ?? "Sponsored"} options={["Sponsored", "Advertisement", "Featured"].map((v) => ({ value: v, label: v }))} />
            <TextInput label="Link" name="targetUrl" type="url" placeholder="https://" defaultValue={c.target_url ?? ""} />
            <TextInput label="First day" name="startsOn" type="date" defaultValue={c.starts_on} required />
            <TextInput label="Last day" name="endsOn" type="date" defaultValue={c.ends_on} required />
            <TextInput label="Agreed price" name="amount" inputMode="decimal" hint="0 if it is free" defaultValue={c.currency ? plainAmount(c.agreed_amount_minor, c.currency) : ""} required />
            <TextInput label="Maximum views" name="impressionLimit" type="number" min={1} hint="Optional" defaultValue={c.impression_limit ?? ""} />
          </div>
          <PictureField label="Picture" value={image} onChange={setPicture} />
          <TextInput label="Picture description" name="imageAlt" hint="For people who cannot see it" defaultValue={c.image_alt ?? ""} />
          <TextArea label="Private notes" name="notes" rows={2} defaultValue={c.notes ?? ""} />
          <Message value={message} />
          <div><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
        </form>
      </Card>
    </>
  );
}

export function AdCalendar() {
  const { data, error } = useLoad<Row>("/api/admin/ad-calendar");
  return (
    <>
      <PageTitle title="Advertising calendar" description="Which places are booked from today." />
      {!data ? <Loading error={error} /> : (
        <div className="space-y-4">
          {data.places.map((p: Row) => {
            const booked = data.booked.filter((b: Row) => b.placement_id === p.id);
            const now = booked.filter((b: Row) => b.approval_status === "approved" && b.starts_on <= data.today).length;
            const room = p.is_exclusive ? 1 : p.max_slots;
            return (
              <Card key={p.id} title={p.label} action={<span className="text-[12.5px] text-[#6e7178]">{p.is_active ? `${Math.max(0, room - now)} of ${room} free today` : "Switched off"}</span>}>
                {booked.length === 0 ? <p className="text-[13px] text-[#6e7178]">Nothing booked.</p> : <Table head={["Campaign", "Advertiser", "Dates", "State"]}>{booked.map((b: Row) => <tr key={b.id}><td className="px-2 py-2.5"><Go to={`/admin/campaigns/${b.id}`}>{b.name}</Go></td><td className="px-2 py-2.5">{b.company}</td><td className="px-2 py-2.5">{day(b.starts_on)} to {day(b.ends_on)}</td><td className="px-2 py-2.5"><Status value={b.approval_status} /></td></tr>)}</Table>}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
