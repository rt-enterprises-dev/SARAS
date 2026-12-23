"use client";
import { useState } from "react";
import { SarasLockup } from "@/components/saras-logo";
import { useRouter } from "@/shims/next-navigation";
import { api } from "@/lib/api";
import { CheckField, choices, day, EmailComposer, Facts, FilterRow, FormDialog, Go, History, Loading, Message, money, openFile, Pager, plainAmount, Status, Upload, useAction, useFilters, useLoad, when, words, type Row } from "./kit";
import { Button, Card, Empty, Notice, PageTitle, Select, Stat, Table, TextArea, TextInput } from "./ui";

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */
export function PaymentsPage({ status }: { status: string }) {
  const router = useRouter();
  const f = useFilters({ status });
  const { data, error } = useLoad<Row>(`/api/admin/payments${f.query}`);
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageTitle title="Payments" description="A payment counts as revenue only after you find it in your own bank or payment account and verify it here." action={<Button onClick={() => setCreating(true)}>New payment</Button>} />
      <Card>
        <FilterRow f={f} selects={[{ name: "status", label: "Status", options: [{ value: "open", label: "Not verified yet" }, ...choices("draft", "awaiting_payment", "payment_reported", "verification_pending", "verified", "partially_refunded", "refunded", "rejected", "cancelled")] }, { name: "purpose", label: "Type", options: choices("subscription", "advertising", "other") }]} />
        {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="No payments" text="Creating a subscription adds its payment here automatically." /> : (
          <Table head={["Payer", "Payment", "For", "Amount", "Status", "Paid on", "Receipt"]}>
            {data.items.map((p: Row) => <tr key={p.id}><td className="px-2 py-2.5"><Go to={`/admin/payments/${p.id}`}>{p.payer_name}</Go></td><td className="px-2 py-2.5">{p.reference}</td><td className="px-2 py-2.5">{p.service_label}</td><td className="px-2 py-2.5 tabular-nums">{money(p.amount_minor, p.currency)}</td><td className="px-2 py-2.5"><Status value={p.status} /></td><td className="px-2 py-2.5">{p.paid_on ? day(p.paid_on) : "–"}</td><td className="px-2 py-2.5">{p.receipt_id ? <Go to={`/admin/receipts/${p.receipt_id}`}>{p.receipt_number}</Go> : "–"}</td></tr>)}
          </Table>
        )}
        {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
      </Card>
      {creating && (
        <FormDialog title="New payment" action="Create" onClose={() => setCreating(false)} onDone={(r) => router.push(`/admin/payments/${r.id}`)} submit={(v) => api("POST", "/api/admin/payments", { ...v, purpose: "other" })}>
          <Notice>Use this for other services. Payments for memberships and advertising start from the subscription or campaign.</Notice>
          <TextInput label="Payer" name="payerName" required />
          <TextInput label="For what" name="serviceLabel" required />
          <TextInput label="Amount" name="amount" inputMode="decimal" required />
          <TextArea label="Private notes" name="notes" rows={2} />
        </FormDialog>
      )}
    </>
  );
}

export function PaymentPage({ id }: { id: number }) {
  const { data, error, reload } = useLoad<Row>(`/api/admin/payments/${id}`);
  const settings = useLoad<Row>("/api/admin/settings");
  const [dialog, setDialog] = useState<"verify" | "refund" | "reject" | null>(null);
  const [notice, setNotice] = useState("");
  const { busy, message, run } = useAction();
  if (!data || !settings.data) return <Loading error={error || settings.error} />;
  const p = data.payment;
  const today = settings.data.today;
  const open = ["draft", "awaiting_payment", "payment_reported", "verification_pending"].includes(p.status);
  const done = ["verified", "partially_refunded", "refunded"].includes(p.status);
  const refunded = data.refunds.reduce((n: number, r: Row) => n + r.amount_minor, 0);
  const move = (status: string) => run(() => api("POST", `/api/admin/payments/${id}/status`, { status }), "Saved.").then((ok) => ok && reload());
  return (
    <>
      <p className="mb-3 text-[13px]"><Go to="/admin/payments">← Payments</Go></p>
      <PageTitle title={money(p.amount_minor, p.currency)} description={`${p.payer_name} · ${p.service_label} · ${p.reference}`} action={
        <div className="flex flex-wrap items-center gap-2">
          <Status value={p.status} />
          {open && p.status !== "payment_reported" && p.status !== "verification_pending" && <Button variant="secondary" disabled={busy} onClick={() => void move("payment_reported")}>They say they paid</Button>}
          {open && <Button onClick={() => setDialog("verify")}>Verify payment</Button>}
          {["payment_reported", "verification_pending"].includes(p.status) && <Button variant="danger" onClick={() => setDialog("reject")}>Reject</Button>}
          {p.status === "rejected" && <Button variant="secondary" disabled={busy} onClick={() => void move("awaiting_payment")}>Reopen</Button>}
          {open && <Button variant="secondary" disabled={busy} onClick={() => void move("cancelled")}>Cancel</Button>}
          {p.receipt_id && <Go to={`/admin/receipts/${p.receipt_id}`}><span className="btn btn-primary">Receipt {p.receipt_number}</span></Go>}
          {["verified", "partially_refunded"].includes(p.status) && <Button variant="secondary" onClick={() => setDialog("refund")}>Refund</Button>}
        </div>
      } />
      <div className="space-y-4">
        <Message value={message} />
        {notice && <Notice kind="warn">{notice}</Notice>}
        {p.status === "rejected" && <Notice kind="error">Rejected: {p.rejection_reason}</Notice>}
        {done && p.subscription_status === "pending" && <Notice kind="success">The payment is verified. <Go to={`/admin/subscriptions/${p.subscription_id}`}>Open the subscription to activate it.</Go></Notice>}
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Card title="Details">
              <Facts items={[["Payer", p.payer_name], ["For", p.service_label], ["Subscription", p.subscription_id && <Go to={`/admin/subscriptions/${p.subscription_id}`}>{p.subscription_reference}</Go>], ["Campaign", p.campaign_id && <Go to={`/admin/campaigns/${p.campaign_id}`}>Open campaign</Go>], ["Method", p.method], ["Transaction reference", p.transaction_reference], ["Paid on", p.paid_on ? day(p.paid_on) : null], ["Verified", p.verified_at ? `${when(p.verified_at)} by ${p.verified_by_email}` : null], ["Checked in", p.verification_note], ["Refunded", refunded ? money(refunded, p.currency) : null], ["Created", when(p.created_at)], ["Private notes", p.admin_notes]]} />
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-black/[0.07] pt-4">
                {p.evidence_media_id ? <Button variant="secondary" onClick={() => void run(() => openFile(`/api/admin/media/${p.evidence_media_id}/file`))}>Open {p.evidence_name}</Button> : <span className="text-[13px] text-[#6e7178]">No receipt file from the payer.</span>}
                {open && <Upload label={p.evidence_media_id ? "Replace file" : "Add their receipt"} accept="image/png,image/jpeg,image/webp,application/pdf" fields={{ visibility: "private", category: "payment", relatedEntity: "payments", relatedId: String(id) }} onDone={(file) => void run(() => api("PUT", `/api/admin/payments/${id}`, { evidenceMediaId: file.id }), "File added. It is private. It helps you find the payment, but it does not prove it.").then(reload)} />}
              </div>
            </Card>
            {data.refunds.length > 0 && <Card title="Refunds"><Table head={["Refund", "Amount", "Date", "Reason"]}>{data.refunds.map((r: Row) => <tr key={r.id}><td className="px-2 py-2.5">{r.reference}</td><td className="px-2 py-2.5 tabular-nums">{money(r.amount_minor, r.currency)}</td><td className="px-2 py-2.5">{day(r.refunded_on)}</td><td className="px-2 py-2.5">{r.reason}</td></tr>)}</Table></Card>}
            <Card title="Email the payer"><EmailComposer to="" today={today} subscriptionId={p.subscription_id ?? undefined} suggested={done ? "payment_confirmation" : "payment_instructions"} values={{ institution: p.payer_name, amount: money(p.amount_minor, p.currency), service: p.service_label, reference: p.reference, receipt: p.receipt_number, transaction: p.transaction_reference }} onLogged={reload} /></Card>
          </div>
          <Card title="History"><History items={data.history} /></Card>
        </div>
      </div>
      {dialog === "verify" && (
        <FormDialog title="Verify payment" action="Verify and create receipt" onClose={() => setDialog(null)} onDone={() => { setDialog(null); reload(); }} submit={(v) => api("POST", `/api/admin/payments/${id}/verify`, { ...v, checkedAccount: v.checkedAccount === "on" })}>
          <Notice kind="warn">First open your bank or payment app and find this money. This step cannot be undone. A mistake can only be corrected with a refund or an adjustment.</Notice>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label={`Amount received (${p.currency})`} name="amountReceived" inputMode="decimal" required hint={`Expected ${plainAmount(p.amount_minor, p.currency)}`} />
            <TextInput label="Paid on" name="paidOn" type="date" max={today} defaultValue={p.paid_on ?? today} required />
            <TextInput label="Payment method" name="method" defaultValue={p.method ?? ""} placeholder="For example Fonepay QR" required />
            <TextInput label="Transaction reference" name="transactionReference" defaultValue={p.transaction_reference ?? ""} required />
          </div>
          <TextInput label="Where you checked" name="checkedWhere" placeholder="For example bank statement, business account" required />
          <CheckField name="checkedAccount" label="I saw this money in our own account. I am not relying on a screenshot." />
        </FormDialog>
      )}
      {dialog === "reject" && <FormDialog title="Reject payment" action="Reject" danger onClose={() => setDialog(null)} onDone={() => { setDialog(null); reload(); }} submit={(v) => api("POST", `/api/admin/payments/${id}/status`, { status: "rejected", reason: v.reason })}><TextInput label="Reason" name="reason" required placeholder="For example: not found in our account" /></FormDialog>}
      {dialog === "refund" && (
        <FormDialog title="Record a refund" action="Record refund" danger onClose={() => setDialog(null)} onDone={(r) => { setDialog(null); if (r.subscriptionStillActive) setNotice("The full amount was refunded, but the subscription is still running. Open it and cancel it if that is what you agreed."); reload(); }} submit={(v) => api("POST", `/api/admin/payments/${id}/refund`, v)}>
          <p className="text-[13.5px] leading-relaxed text-[#424245]">Send the money back from your bank first, then record it here. At most {money(p.amount_minor - refunded, p.currency)} can be refunded.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label={`Amount (${p.currency})`} name="amount" inputMode="decimal" required />
            <TextInput label="Refunded on" name="refundedOn" type="date" max={today} defaultValue={today} required />
            <TextInput label="Method" name="method" />
            <TextInput label="Transaction reference" name="transactionReference" />
          </div>
          <TextInput label="Reason" name="reason" required />
        </FormDialog>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Receipt                                                             */
/* ------------------------------------------------------------------ */
export function ReceiptPage({ id }: { id: number }) {
  const { data, error } = useLoad<Row>(`/api/admin/receipts/${id}`);
  if (!data) return <Loading error={error} />;
  const r = data.receipt;
  const d = r.details;
  const refunded = data.refunds.reduce((n: number, x: Row) => n + x.amount_minor, 0);
  const line = (label: string, value: string | null) => value && <div className="flex justify-between gap-6 border-b border-black/[0.07] py-2.5"><dt className="text-[#6e7178]">{label}</dt><dd className="text-right font-medium">{value}</dd></div>;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Go to={`/admin/payments/${r.payment_id}`}>← Payment</Go>
        <Button onClick={() => { const t = document.title; document.title = `Receipt ${r.number}`; window.print(); document.title = t; }}>Print or save as PDF</Button>
      </div>
      <article className="mx-auto max-w-[720px] rounded-[16px] border border-black/[0.08] bg-white p-8 text-[14px] text-[#16181d] md:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-black/[0.1] pb-6">
          <div>
            <SarasLockup size="md" />
            <p className="mt-3 text-[13px] leading-relaxed text-[#424245]">{d.business.name}<br />{d.business.address}<br />{d.business.email}{d.business.phone && <><br />{d.business.phone}</>}</p>
          </div>
          <div className="text-right">
            <h1 className="font-display text-[1.5rem] font-semibold tracking-[-0.02em]">Payment receipt</h1>
            <p className="mt-1 text-[14px] font-medium">{r.number}</p>
            <p className="text-[13px] text-[#6e7178]">Issued {day(d.issued_on)}</p>
          </div>
        </header>
        <p className="mt-6 text-[13px] text-[#6e7178]">Received from</p>
        <p className="font-display text-[1.2rem] font-semibold">{d.payer}</p>
        <dl className="mt-5">
          {line("For", d.service)}
          {line("Plan", d.plan)}
          {line("Period", d.duration ? words(d.duration) : null)}
          {line("Subscription", d.subscription)}
          {line("Paid on", day(d.paid_on))}
          {line("Payment method", d.method)}
          {line("Transaction reference", d.transaction_reference)}
          {line("Our reference", d.payment_reference)}
          {line("Status", refunded ? (refunded >= d.amount_minor ? "Verified, later refunded in full" : `Verified, ${money(refunded, d.currency)} later refunded`) : "Verified")}
        </dl>
        <div className="mt-6 flex items-baseline justify-between rounded-[12px] bg-[#f5f4f0] px-5 py-4 print:border print:border-black/20">
          <span className="text-[14px]">Amount received</span>
          <strong className="font-display text-[1.5rem] tabular-nums tracking-[-0.02em]">{money(d.amount_minor, d.currency)}</strong>
        </div>
        {d.business.footer && <p className="mt-6 text-[12.5px] leading-relaxed text-[#6e7178]">{d.business.footer}</p>}
      </article>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Expenses and adjustments                                            */
/* ------------------------------------------------------------------ */
export function ExpensesPage() {
  const f = useFilters();
  const { data, error, reload } = useLoad<Row>(`/api/admin/expenses${f.query}`);
  const settings = useLoad<Row>("/api/admin/settings");
  const [edit, setEdit] = useState<Row | null>(null);
  const [voiding, setVoiding] = useState<Row | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [file, setFile] = useState<Row | null>(null);
  const { message, run } = useAction();
  const cur = settings.data?.settings.currency ?? "NPR";
  const today = settings.data?.today ?? "";
  const done = () => { setEdit(null); setVoiding(null); setAdjusting(false); setFile(null); reload(); };
  return (
    <>
      <PageTitle title="Expenses" description="What SARAS spends. A wrong entry is voided with a reason, so the history stays complete." action={<Button onClick={() => setEdit({})}>Add expense</Button>} />
      <div className="space-y-6">
        <Message value={message} />
        <Card>
          <FilterRow f={f} />
          {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="No expenses" text="Add hosting, domain, salaries, printing and other costs." /> : (
            <Table head={["Expense", "Category", "Amount", "Date", "File", ""]}>
              {data.items.map((x: Row) => (
                <tr key={x.id} className={x.voided_at ? "text-[#6e7178]" : ""}>
                  <td className="px-2 py-2.5"><span className={x.voided_at ? "line-through" : "font-medium"}>{x.description}</span><span className="block text-[11.5px] text-[#6e7178]">{x.reference}{x.voided_at && `. Voided: ${x.void_reason}`}</span></td>
                  <td className="px-2 py-2.5">{x.category}</td><td className={`px-2 py-2.5 tabular-nums ${x.voided_at ? "line-through" : ""}`}>{money(x.amount_minor, x.currency)}</td><td className="px-2 py-2.5">{day(x.spent_on)}</td>
                  <td className="px-2 py-2.5">{x.attachment_media_id ? <button type="button" className="font-medium text-[#1f3a93] hover:underline" onClick={() => void run(() => openFile(`/api/admin/media/${x.attachment_media_id}/file`))}>Open</button> : "–"}</td>
                  <td className="space-x-3 px-2 py-2.5 text-right text-[12.5px] font-medium">{!x.voided_at && <><button type="button" className="text-[#1f3a93] hover:underline" onClick={() => { setFile(x.attachment_media_id ? { id: x.attachment_media_id, original_name: x.attachment_name } : null); setEdit(x); }}>Edit</button><button type="button" className="text-[#9b1c1c] hover:underline" onClick={() => setVoiding(x)}>Void</button></>}</td>
                </tr>
              ))}
            </Table>
          )}
          {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
        </Card>
        <Card title="Adjustments" action={<Button variant="secondary" onClick={() => setAdjusting(true)}>Add adjustment</Button>}>
          <p className="mb-3 text-[13px] leading-relaxed text-[#6e7178]">For corrections that are not an expense or a refund, such as a bank fee or interest. A normal amount lowers the estimated profit. An amount with a minus sign raises it. Adjustments are permanent.</p>
          {data && data.adjustments.length > 0 && <Table head={["Adjustment", "Amount", "Date"]}>{data.adjustments.map((x: Row) => <tr key={x.id}><td className="px-2 py-2.5">{x.description}<span className="block text-[11.5px] text-[#6e7178]">{x.reference}</span></td><td className="px-2 py-2.5 tabular-nums">{money(x.amount_minor, x.currency)}</td><td className="px-2 py-2.5">{day(x.adjusted_on)}</td></tr>)}</Table>}
        </Card>
      </div>
      {edit && (
        <FormDialog title={edit.id ? "Edit expense" : "Add expense"} action="Save" onClose={() => { setEdit(null); setFile(null); }} onDone={done} submit={(v) => api(edit.id ? "PUT" : "POST", `/api/admin/expenses${edit.id ? `/${edit.id}` : ""}`, { ...v, attachmentMediaId: file?.id ?? null })}>
          <TextInput label="Description" name="description" defaultValue={edit.description} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Category" name="category" list="expense-categories" defaultValue={edit.category} required />
            <datalist id="expense-categories">{[...new Set(["Hosting", "Domain", "Salaries", "Marketing", "Office", "Travel", "Tax and fees", ...(data?.categories ?? [])])].map((c) => <option key={c} value={c} />)}</datalist>
            <TextInput label={`Amount (${cur})`} name="amount" inputMode="decimal" defaultValue={edit.amount_minor ? plainAmount(edit.amount_minor, edit.currency) : ""} required />
            <TextInput label="Date" name="spentOn" type="date" max={today} defaultValue={edit.spent_on ?? today} required />
            <TextInput label="Payment method" name="method" defaultValue={edit.method ?? ""} />
          </div>
          <TextInput label="Bill or reference number" name="reference" defaultValue={edit.external_reference ?? ""} />
          <TextArea label="Notes" name="notes" rows={2} defaultValue={edit.notes ?? ""} />
          <div className="flex flex-wrap items-center gap-3"><Upload label={file ? "Replace bill" : "Attach bill"} accept="image/png,image/jpeg,image/webp,application/pdf" fields={{ visibility: "private", category: "payment", relatedEntity: "expenses" }} onDone={setFile} />{file && <span className="text-[13px] text-[#6e7178]">{file.original_name}</span>}</div>
        </FormDialog>
      )}
      {voiding && <FormDialog title={`Void ${voiding.reference}`} action="Void" danger onClose={() => setVoiding(null)} onDone={done} submit={(v) => api("POST", `/api/admin/expenses/${voiding.id}/void`, v)}><p className="text-[13.5px] text-[#424245]">It stays in the list but is no longer counted.</p><TextInput label="Reason" name="reason" required /></FormDialog>}
      {adjusting && <FormDialog title="Add adjustment" action="Add" onClose={() => setAdjusting(false)} onDone={done} submit={(v) => api("POST", "/api/admin/adjustments", v)}><TextInput label="Description" name="description" required /><div className="grid gap-4 sm:grid-cols-2"><TextInput label={`Amount (${cur})`} name="amount" inputMode="decimal" hint="Use − to raise profit" required /><TextInput label="Date" name="adjustedOn" type="date" max={today} defaultValue={today} required /></div></FormDialog>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */
export function ReportsPage() {
  const settings = useLoad<Row>("/api/admin/settings");
  const today: string | undefined = settings.data?.today;
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [group, setGroup] = useState("month");
  const r = range ?? (today ? { from: `${today.slice(0, 4)}-01-01`, to: today } : null);
  const { data, error } = useLoad<Row>(r ? `/api/admin/report?from=${r.from}&to=${r.to}&group=${group}` : null);
  const { busy, message, run } = useAction();
  if (!today || !r) return <Loading error={settings.error} />;
  const cur = data?.currency ?? "NPR";
  const month = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = new Date(Date.parse(`${month}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const quick: [string, string, string][] = [["Today", today, today], ["This month", month, today], ["Last month", `${lastMonthEnd.slice(0, 7)}-01`, lastMonthEnd], ["This year", `${today.slice(0, 4)}-01-01`, today]];
  const group2 = (title: string, rows: Row[]) => (
    <Card title={title}>{rows.length === 0 ? <p className="text-[13px] text-[#6e7178]">Nothing in this period.</p> : <Table head={["", "Payments", "Amount"]}>{rows.map((x) => <tr key={x.label}><td className="px-2 py-2.5">{/^[a-z]+$/.test(x.label) ? words(x.label) : x.label}</td><td className="px-2 py-2.5 tabular-nums">{x.count}</td><td className="px-2 py-2.5 tabular-nums">{money(x.amount, cur)}</td></tr>)}</Table>}</Card>
  );
  return (
    <>
      <PageTitle title="Reports" description="Revenue is dated by the day it was paid, refunds by the day they were sent back." action={<div className="print:hidden"><Button variant="secondary" onClick={() => window.print()}>Print</Button></div>} />
      <div className="space-y-6">
        <Card className="print:hidden">
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput label="From" type="date" value={r.from} max={r.to} onChange={(e) => e.target.value && setRange({ ...r, from: e.target.value })} />
            <TextInput label="To" type="date" value={r.to} min={r.from} onChange={(e) => e.target.value && setRange({ ...r, to: e.target.value })} />
            <Select label="Group by" value={group} onChange={(e) => setGroup(e.target.value)} options={choices("day", "month", "year")} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">{quick.map(([label, from, to]) => <Button key={label} variant="secondary" className="!min-h-[34px] !px-3 !text-[12.5px]" onClick={() => setRange({ from, to })}>{label}</Button>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/[0.07] pt-4 text-[13px]">
            <span className="mr-1 text-[#6e7178]">Download for Excel:</span>
            {["payments", "refunds", "expenses", "adjustments", "subscriptions", "advertising"].map((t) => <button key={t} type="button" disabled={busy} className="font-medium text-[#1f3a93] hover:underline" onClick={() => void run(() => openFile(`/api/admin/report/csv?type=${t}&from=${r.from}&to=${r.to}`, `saras-${t}-${r.from}-to-${r.to}.csv`))}>{words(t)}</button>)}
          </div>
          <div className="mt-3 empty:hidden"><Message value={message} /></div>
        </Card>
        <p className="hidden text-[13px] print:block">{day(r.from)} to {day(r.to)}</p>
        {!data ? <Loading error={error} /> : (
          <>
            {data.otherCurrencies.length > 0 && <Notice kind="warn">There are also payments in {data.otherCurrencies.join(", ")}. This report counts only {cur}.</Notice>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Stat label="Revenue" value={money(data.totals.gross, cur)} /><Stat label="Refunds" value={money(data.totals.refunds, cur)} /><Stat label="After refunds" value={money(data.totals.net, cur)} /><Stat label="Expenses" value={money(data.totals.expenses, cur)} /><Stat label="Adjustments" value={money(data.totals.adjustments, cur)} /><Stat label="Estimated profit" value={money(data.totals.profit, cur)} />
            </div>
            <Notice>Estimated profit = revenue − refunds − expenses − adjustments, counting only what is recorded here. It is not audited and does not include tax. Not counted: {money(data.pending.amount, cur)} in {data.pending.count} unverified payments.</Notice>
            <Card title={`By ${group}`}>
              {data.periods.length === 0 ? <p className="text-[13px] text-[#6e7178]">Nothing in this period.</p> : <Table head={[words(group), "Revenue", "Refunds", "Expenses", "Adjustments", "Estimated profit"]}>{data.periods.map((x: Row) => <tr key={x.period}><td className="px-2 py-2.5 font-medium">{x.period}</td>{["revenue", "refunds", "expenses", "adjustments", "profit"].map((k) => <td key={k} className="px-2 py-2.5 tabular-nums">{money(x[k], cur)}</td>)}</tr>)}</Table>}
            </Card>
            <div className="grid gap-6 xl:grid-cols-2">{group2("Revenue by type", data.byPurpose)}{group2("Revenue by plan", data.byPlan)}{group2("Revenue by period length", data.byDuration)}{group2("Revenue by payer", data.byPayer)}{group2("Expenses by category", data.byExpenseCategory)}</div>
          </>
        )}
      </div>
    </>
  );
}
