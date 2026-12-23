"use client";
import { useState } from "react";
import Link from "@/shims/next-link";
import { api } from "@/lib/api";
import { before, day, FilterRow, Go, History, Loading, Message, money, Pager, useAction, useFilters, useLoad, when, type Row } from "./kit";
import { Button, Card, Empty, Notice, PageTitle, Pill, Stat, Table } from "./ui";

/** A number that leads to the records behind it. */
const Figure = ({ to, label, value, hint }: { to: string; label: string; value: string | number; hint?: string }) => (
  <Link href={to} className="block rounded-[14px] transition-shadow hover:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.4)]"><Stat label={label} value={value} hint={hint} /></Link>
);

export function Dashboard() {
  const { data, error } = useLoad<Row>("/api/admin/dashboard");
  if (!data) return <Loading error={error} />;
  const { counts: n, money: m, settings: s } = data;
  const cur = s.currency;
  const todo: [number, string, string][] = [
    [n.payments_to_check, "payments to check in your bank account", "/admin/payments?status=open"],
    [n.listing_requests, "listing requests to review", "/admin/requests?kind=listing"],
    [n.new_enquiries, "new enquiries", "/admin/requests?status=new"],
    [n.corrections, "corrections or complaints", "/admin/requests?kind=correction"],
    [n.follow_ups, "follow-ups due today or earlier", "/admin/requests?due=1&status="],
    [n.expiring_final, `subscriptions ending within ${s.final} days`, "/admin/subscriptions?status=expiring"],
    [n.pending_subscriptions, "subscriptions waiting to start", "/admin/subscriptions?status=pending"],
    [n.ads_to_approve, "advertisements to approve", "/admin/campaigns?state=pending"],
  ].filter(([c]) => (c as number) > 0) as [number, string, string][];
  return (
    <>
      <PageTitle title="Dashboard" description={`Counted live from the database. Today is ${day(data.today)} (${s.timezone}).`} />
      <div className="space-y-6">
        <Card title="Needs attention">
          {todo.length === 0 ? <p className="text-[13.5px] text-[#6e7178]">Nothing is waiting for you.</p> : (
            <ul className="divide-y divide-black/[0.06]">
              {todo.map(([count, text, to]) => <li key={text} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]"><span><strong className="mr-1.5 tabular-nums">{count}</strong>{text}</span><Go to={to}>Open</Go></li>)}
            </ul>
          )}
        </Card>
        <section aria-label="Directory" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          <Figure to="/admin/records/institutions" label="Institutions" value={n.institutions} hint={`${n.published} listings published in total`} />
          <Figure to="/admin/records/institutions?level=School" label="Schools" value={n.schools} />
          <Figure to="/admin/records/institutions?level=College" label="Colleges" value={n.colleges} />
          <Figure to="/admin/records/universities" label="Universities" value={n.universities} />
          <Figure to="/admin/records/consultancies" label="Consultancies" value={n.consultancies} />
          <Figure to="/admin/quality" label="Verified listings" value={n.verified} hint={`${n.unverified} not verified`} />
          <Figure to="/admin/subscriptions?status=active" label="Paid subscriptions" value={n.paid_subscriptions} hint={`${n.expiring_first} end within ${s.first} days, ${n.expired_subscriptions} expired`} />
          <Figure to="/admin/campaigns" label="Running adverts" value={n.running_ads} hint={`${n.expired_ads} finished`} />
        </section>
        <Card title="Money" action={<Go to="/admin/reports">Full report</Go>}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Verified revenue" value={money(m.revenue, cur)} hint={`${money(m.revenue_month, cur)} this month`} />
            <Stat label="Subscriptions" value={money(m.subscriptions, cur)} />
            <Stat label="Advertising" value={money(m.advertising, cur)} />
            <Stat label="Other" value={money(m.other, cur)} />
            <Stat label="Refunds" value={money(m.refunds, cur)} />
            <Stat label="Expenses" value={money(m.expenses, cur)} />
            <Stat label="Adjustments" value={money(m.adjustments, cur)} />
            <Stat label="Estimated profit" value={money(m.profit, cur)} hint="Revenue − refunds − expenses − adjustments" />
          </div>
          <p className="mt-4 text-[12.5px] text-[#6e7178]">Not counted as revenue: {money(m.pending, cur)} in {n.pending_payments} unverified {n.pending_payments === 1 ? "payment" : "payments"}. Estimated profit is not audited accounting.</p>
        </Card>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Subscriptions ending soon">
            {data.expiring.length === 0 ? <p className="text-[13px] text-[#6e7178]">None end within {s.first} days.</p> : (
              <Table head={["Listing", "Plan", "Last day", "Days left"]}>
                {data.expiring.map((x: Row) => <tr key={x.id}><td className="px-2 py-2.5"><Go to={`/admin/subscriptions/${x.id}`}>{x.listing}</Go></td><td className="px-2 py-2.5">{x.plan}</td><td className="px-2 py-2.5">{day(before(x.expires_on))}</td><td className="px-2 py-2.5 tabular-nums">{x.days_left}</td></tr>)}
              </Table>
            )}
          </Card>
          <Card title="Latest activity" action={<Go to="/admin/audit">See all</Go>}><History items={data.recent} /></Card>
        </div>
      </div>
    </>
  );
}

export function QualityPage() {
  const { data, error, reload } = useLoad<Row>("/api/admin/quality");
  const [open, setOpen] = useState<string | null>(null);
  const { busy, message, run } = useAction();
  return (
    <>
      <PageTitle title="Data checks" description="What to correct or confirm next, most urgent first." action={<Button variant="secondary" disabled={busy} onClick={() => void run(() => api("POST", "/api/admin/quality/links", {}), (r) => (r.checked ? `Checked ${r.checked} websites. ${r.failed} did not open.` : "No listing has a website address yet.")).then(reload)}>{busy ? "Checking…" : "Check 10 website links"}</Button>} />
      <div className="space-y-4">
        <Message value={message} />
        {!data ? <Loading error={error} /> : data.checks.map((c: Row) => (
          <Card key={c.key}>
            <button type="button" className="flex w-full items-center justify-between gap-4 text-left" aria-expanded={open === c.key} disabled={!c.count} onClick={() => setOpen(open === c.key ? null : c.key)}>
              <span><span className="block text-[14px] font-medium text-[#16181d]">{c.label}</span><span className="block text-[12.5px] text-[#6e7178]">{c.help}</span></span>
              <Pill tone={c.count === 0 ? "green" : "amber"}>{c.count === 0 ? "None" : c.count}</Pill>
            </button>
            {open === c.key && (
              <ul className="mt-3 grid gap-x-6 gap-y-1.5 border-t border-black/[0.07] pt-3 text-[13px] sm:grid-cols-2">
                {c.sample.map((r: Row) => <li key={r.id}><Go to={`/admin/records/${c.entity}/${r.id}`}>{r.title}</Go>{r.note && <span className="ml-1.5 break-all text-[#6e7178]">{r.note}</span>}</li>)}
                {c.count > c.sample.length && <li className="text-[#6e7178]">and {c.count - c.sample.length} more</li>}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}

export function AuditPage() {
  const f = useFilters();
  const { data, error } = useLoad<Row>(`/api/admin/audit${f.query}`);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <PageTitle title="Activity log" description="Every important change, with who made it and when. This log is permanent: nobody can edit or delete it." />
      <Card>
        <FilterRow f={f} selects={[{ name: "area", label: "Area", options: [["auth", "Sign-in"], ["content", "Content"], ["verification", "Verification"], ["subscription", "Subscriptions"], ["payment", "Payments"], ["plan", "Plans and prices"], ["expense", "Expenses"], ["campaign", "Advertising"], ["enquiry", "Inbox"], ["site", "Website text"], ["media", "Files"], ["settings", "Settings"]].map(([value, label]) => ({ value, label })) }]} />
        {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="Nothing found" text="Try another search." /> : (
          <ul className="divide-y divide-black/[0.06]">
            {data.items.map((x: Row) => (
              <li key={x.id} className="py-3 text-[13px]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 text-[#16181d]">{x.summary}</span>
                  {(x.before_value || x.after_value) && <button type="button" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">Details</button>}
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#6e7178]">{when(x.created_at)} · {x.actor_email} · {x.action}</p>
                {open === x.id && (
                  <div className="mt-2 grid gap-3 md:grid-cols-2">
                    {([["Before", x.before_value], ["After", x.after_value]] as const).map(([label, v]) => <div key={label}><p className="text-[11.5px] font-medium text-[#6e7178]">{label}</p><pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-[#f5f4f0] p-3 text-[11.5px]">{v ? JSON.stringify(v, null, 2) : "–"}</pre></div>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
      </Card>
      <div className="mt-4"><Notice>To keep a copy, use Settings, Data, Download everything.</Notice></div>
    </>
  );
}
