"use client";
import { useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import { api } from "@/lib/api";
import { before, choices, CommunicationLog, day, EmailComposer, Facts, FilterRow, FormDialog, Go, History, Loading, Message, money, Pager, plainAmount, Status, useAction, useFilters, useLoad, when, words, type Row } from "./kit";
import { Button, Card, Check, Empty, Notice, PageTitle, Pill, Select, Table, TextArea, TextInput } from "./ui";

const DURATIONS = [["weekly", "Weekly (7 days)"], ["monthly", "Monthly (1 month)"], ["yearly", "Yearly (365 days)"]] as const;
const PLANS = [{ value: "standard", label: "Standard" }, { value: "medium", label: "Medium" }, { value: "premium", label: "Premium" }];

/* ------------------------------------------------------------------ */
/* Plans, prices, offers, benefits                                     */
/* ------------------------------------------------------------------ */
export function PlansPage() {
  const { data, error, reload } = useLoad<Row>("/api/admin/plans");
  const [price, setPrice] = useState<Row | null>(null);
  const [plan, setPlan] = useState<Row | null>(null);
  const [offer, setOffer] = useState<Row | null>(null);
  const done = () => { setPrice(null); setPlan(null); setOffer(null); reload(); };
  if (!data) return <Loading error={error} />;
  const cur = data.currency;
  const current = (p: string, d: string) => data.prices.find((x: Row) => x.plan_id === p && x.duration === d && !x.effective_to);
  const unset = data.plans.some((p: Row) => DURATIONS.some(([d]) => !current(p.id, d)));
  const offerState = (o: Row) => (!o.is_active ? "Switched off" : o.ends_on < data.today ? "Ended" : o.starts_on > data.today ? "Not started" : "Running");
  return (
    <>
      <PageTitle title="Plans and prices" description="A new price is used for new subscriptions only. Subscriptions you already sold keep the price that was agreed." />
      <div className="space-y-6">
        {unset && <Notice kind="warn">Some prices are not set yet. You can only sell a plan after you set its price, or by entering an agreed amount.</Notice>}
        <div className="grid gap-4 xl:grid-cols-3">
          {data.plans.map((p: Row) => (
            <Card key={p.id} title={p.name} action={<Button variant="secondary" className="!min-h-[34px] !px-3 !text-[12.5px]" onClick={() => setPlan(p)}>Edit</Button>}>
              <p className="min-h-[2.5rem] text-[13px] leading-relaxed text-[#6e7178]">{p.description || "No description yet."}{!p.is_active && " This plan is not on sale."}</p>
              <ul className="mt-3 divide-y divide-black/[0.06]">
                {DURATIONS.map(([d, label]) => {
                  const c = current(p.id, d);
                  return (
                    <li key={d} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                      <span className="text-[#424245]">{label}</span>
                      <span className="flex items-center gap-3"><strong className="tabular-nums">{c ? money(c.amount_minor, c.currency) : "Not set"}</strong><button type="button" className="text-[12.5px] font-medium text-[#1f3a93] hover:underline" onClick={() => setPrice({ plan: p, duration: d, label, current: c })}>Change</button></span>
                    </li>
                  );
                })}
              </ul>
              <Benefits plan={p} data={data} onDone={reload} />
            </Card>
          ))}
        </div>
        <Card title="Offers" action={<Button variant="secondary" onClick={() => setOffer({ starts_on: data.today, ends_on: data.today, discount_type: "percent", is_active: true })}>New offer</Button>}>
          {data.offers.length === 0 ? <p className="text-[13px] text-[#6e7178]">No offers. An offer lowers the price between two dates.</p> : (
            <Table head={["Offer", "Applies to", "Discount", "Dates", "State", ""]}>
              {data.offers.map((o: Row) => (
                <tr key={o.id}>
                  <td className="px-2 py-2.5 font-medium">{o.name}</td>
                  <td className="px-2 py-2.5">{[o.plan_id ? words(o.plan_id) : "All plans", o.duration ? words(o.duration) : "all periods"].join(", ")}</td>
                  <td className="px-2 py-2.5">{o.discount_type === "percent" ? `${o.discount_value}%` : money(o.discount_value, cur)}</td>
                  <td className="px-2 py-2.5">{day(o.starts_on)} to {day(o.ends_on)}</td>
                  <td className="px-2 py-2.5"><Pill tone={offerState(o) === "Running" ? "green" : "gray"}>{offerState(o)}</Pill></td>
                  <td className="px-2 py-2.5 text-right"><button type="button" className="text-[12.5px] font-medium text-[#1f3a93] hover:underline" onClick={() => setOffer(o)}>Edit</button></td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Price history">
          {data.prices.length === 0 ? <p className="text-[13px] text-[#6e7178]">No prices have been set.</p> : (
            <Table head={["Plan", "Period", "Price", "From", "Until", "Reason", "By"]}>
              {data.prices.map((x: Row) => <tr key={x.id}><td className="px-2 py-2.5">{words(x.plan_id)}</td><td className="px-2 py-2.5">{words(x.duration)}</td><td className="px-2 py-2.5 tabular-nums">{money(x.amount_minor, x.currency)}</td><td className="px-2 py-2.5">{when(x.effective_from)}</td><td className="px-2 py-2.5">{x.effective_to ? when(x.effective_to) : <Pill tone="green">Current</Pill>}</td><td className="px-2 py-2.5">{x.note ?? "–"}</td><td className="px-2 py-2.5">{x.created_by_email ?? "–"}</td></tr>)}
            </Table>
          )}
        </Card>
      </div>
      {price && (
        <FormDialog title={`${price.plan.name}, ${price.label}`} action="Save price" onClose={() => setPrice(null)} onDone={done} submit={(v) => api("POST", `/api/admin/plans/${price.plan.id}/prices`, { duration: price.duration, amount: v.amount.trim() === "" ? null : v.amount, note: v.note })}>
          <TextInput label={`New price (${cur})`} name="amount" inputMode="decimal" hint="Leave empty to remove the price" defaultValue={price.current ? plainAmount(price.current.amount_minor, price.current.currency) : ""} autoFocus />
          <TextInput label="Reason" name="note" hint="Optional. Only you see it." />
        </FormDialog>
      )}
      {plan && (
        <FormDialog title={`Edit ${plan.name}`} action="Save" onClose={() => setPlan(null)} onDone={done} submit={(v) => api("PUT", `/api/admin/plans/${plan.id}`, { name: v.name, description: v.description, isActive: v.active !== "no" })}>
          <TextInput label="Name" name="name" defaultValue={plan.name} required />
          <TextArea label="Description" name="description" defaultValue={plan.description} />
          {!plan.is_base && <Select label="On sale" name="active" defaultValue={plan.is_active ? "yes" : "no"} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No, keep it for existing members only" }]} />}
        </FormDialog>
      )}
      {offer && (
        <FormDialog title={offer.id ? "Edit offer" : "New offer"} action="Save offer" onClose={() => setOffer(null)} onDone={done} submit={(v) => api(offer.id ? "PUT" : "POST", `/api/admin/offers${offer.id ? `/${offer.id}` : ""}`, { ...v, isActive: v.isActive === "yes" })}>
          <TextInput label="Name" name="name" defaultValue={offer.name} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Plan" name="planId" defaultValue={offer.plan_id ?? ""} options={[{ value: "", label: "All plans" }, ...PLANS]} />
            <Select label="Period" name="duration" defaultValue={offer.duration ?? ""} options={[{ value: "", label: "All periods" }, ...DURATIONS.map(([value, label]) => ({ value, label }))]} />
            <Select label="Discount type" name="discountType" defaultValue={offer.discount_type} options={[{ value: "percent", label: "Percent" }, { value: "amount", label: `Amount (${cur})` }]} />
            <TextInput label="Discount" name="discountValue" inputMode="decimal" required defaultValue={offer.discount_value ? (offer.discount_type === "amount" ? plainAmount(offer.discount_value, cur) : offer.discount_value) : ""} />
            <TextInput label="First day" name="startsOn" type="date" required defaultValue={offer.starts_on} />
            <TextInput label="Last day" name="endsOn" type="date" required defaultValue={offer.ends_on} />
          </div>
          <Select label="Active" name="isActive" defaultValue={offer.is_active ? "yes" : "no"} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
        </FormDialog>
      )}
    </>
  );
}

function Benefits({ plan, data, onDone }: { plan: Row; data: Row; onDone: () => void }) {
  const [edits, setEdits] = useState<Record<string, Row>>({});
  const { busy, message, run } = useAction();
  const value = (key: string): Row => ({ ...(data.values.find((v: Row) => v.plan_id === plan.id && v.feature_key === key) ?? { enabled: false, limit_value: null }), ...edits[key] });
  return (
    <div className="mt-4 border-t border-black/[0.07] pt-4">
      <p className="mb-2 text-[12.5px] font-medium text-[#424245]">Benefits</p>
      <div className="space-y-3">
        {data.features.map((f: Row) => {
          const v = value(f.key);
          return (
            <div key={f.key} title={f.description}>
              <Check label={f.label} checked={v.enabled} onChange={(on) => setEdits((e) => ({ ...e, [f.key]: { ...e[f.key], enabled: on } }))} />
              {f.value_type === "number" && v.enabled && <div className="ml-7 mt-1 max-w-[140px]"><TextInput label="How many" type="number" min={0} value={v.limit_value ?? ""} onChange={(e) => setEdits((x) => ({ ...x, [f.key]: { ...x[f.key], limit_value: e.target.value } }))} /></div>}
              <p className="ml-7 text-[11.5px] leading-snug text-[#6e7178]">{f.description}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11.5px] leading-snug text-[#6e7178]">Banners, photo limits and social links stay free for everyone until you switch them on for at least one plan. After that, only the plans you chose have them.</p>
      <div className="mt-3 space-y-2">
        <Message value={message} />
        <Button variant="secondary" disabled={busy || !Object.keys(edits).length} onClick={() => void run(() => api("PUT", `/api/admin/plans/${plan.id}/features`, { features: Object.keys(edits).map((key) => ({ key, enabled: value(key).enabled, limit: value(key).limit_value })) }), "Benefits saved.").then((ok) => { if (ok) { setEdits({}); onDone(); } })}>Save benefits</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */
export function SubscriptionsPage({ status }: { status: string }) {
  const router = useRouter();
  const f = useFilters({ status });
  const { data, error } = useLoad<Row>(`/api/admin/subscriptions${f.query}`);
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageTitle title="Subscriptions" description="A subscription starts only after its payment is verified. When it ends, the listing returns to Standard and keeps all of its information." action={<Button onClick={() => setCreating(true)}>New subscription</Button>} />
      <Card>
        <FilterRow f={f} selects={[{ name: "status", label: "Status", options: choices("pending", "active", "expiring", "scheduled", "paused", "expired", "cancelled") }, { name: "plan", label: "Plan", options: PLANS }]} />
        {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="No subscriptions" text="Start with New subscription after you agree a plan with an institution." /> : (
          <Table head={["Listing", "Reference", "Plan", "Agreed", "Status", "Last day"]}>
            {data.items.map((s: Row) => (
              <tr key={s.id}>
                <td className="px-2 py-2.5"><Go to={`/admin/subscriptions/${s.id}`}>{s.listing_name}</Go></td><td className="px-2 py-2.5">{s.reference}</td><td className="px-2 py-2.5">{s.plan_name}, {s.duration}</td><td className="px-2 py-2.5 tabular-nums">{money(s.agreed_amount_minor, s.currency)}</td><td className="px-2 py-2.5"><Status value={s.live_status} /></td>
                <td className="px-2 py-2.5">{s.expires_on ? `${day(before(s.expires_on))}${["active", "expiring"].includes(s.live_status) ? ` (${s.days_left} days left)` : ""}` : "–"}</td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
      </Card>
      {creating && <NewSubscription onClose={() => setCreating(false)} onDone={(r) => router.push(`/admin/subscriptions/${r.id}`)} />}
    </>
  );
}

function NewSubscription({ owner, renews, onClose, onDone }: { owner?: { type: string; id: number; name: string }; renews?: Row; onClose: () => void; onDone: (r: Row) => void }) {
  const [type, setType] = useState(owner?.type ?? "institution");
  const [plan, setPlan] = useState(renews?.plan_id ?? "medium");
  const [duration, setDuration] = useState(renews && renews.duration !== "custom" ? renews.duration : "monthly");
  const target = type === "institution" ? "institutions" : type === "university" ? "universities" : "consultancies";
  const options = useLoad<Row>(owner ? null : `/api/admin/records/${target}/options`);
  const quote = useLoad<Row>(duration === "custom" ? null : `/api/admin/quote?plan=${plan}&duration=${duration}`);
  const q = quote.data?.price;
  const cur = quote.data?.currency ?? "";
  return (
    <FormDialog title={renews ? `Renew ${renews.reference}` : "New subscription"} action="Create" wide onClose={onClose} onDone={onDone} submit={(v) => api("POST", "/api/admin/subscriptions", { ...v, ownerType: type, ownerId: owner?.id ?? v.ownerId, planId: plan, duration, renewsId: renews?.id })}>
      <div className="grid gap-4 sm:grid-cols-2">
        {owner ? <Facts items={[["Listing", owner.name]]} /> : (
          <>
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: "institution", label: "School or college" }, { value: "university", label: "University" }, { value: "consultancy", label: "Consultancy" }]} />
            <Select key={type} label="Listing" name="ownerId" required defaultValue="" options={[{ value: "", label: options.data ? "Choose" : "Loading…" }, ...(options.data?.items ?? []).map((o: Row) => ({ value: String(o.id), label: o.hint ? `${o.label} (${o.hint})` : o.label }))]} />
          </>
        )}
        <Select label="Plan" value={plan} onChange={(e) => setPlan(e.target.value)} options={PLANS} />
        <Select label="Period" value={duration} onChange={(e) => setDuration(e.target.value)} options={[...DURATIONS.map(([value, label]) => ({ value, label })), { value: "custom", label: "Custom dates" }]} />
      </div>
      {duration !== "custom" && quote.data && (q ? <Notice>Price today: <strong>{money(q.amount, cur)}</strong>{q.offer && ` with the offer “${q.offer.name}” (normally ${money(q.list, cur)})`}</Notice> : <Notice kind="warn">This plan has no price for this period yet. Enter the agreed amount below, or set the price first.</Notice>)}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Agreed amount" name="amount" inputMode="decimal" hint={duration === "custom" ? "Required. Use 0 for free." : "Only if it differs from the price"} required={duration === "custom"} />
        <TextInput label="First day" name="startsOn" type="date" hint={duration === "custom" ? undefined : "Empty: the day you activate it"} required={duration === "custom"} />
        {duration === "custom" && <TextInput label="First day without benefits" name="expiresOn" type="date" required />}
      </div>
      <TextArea label="Private notes" name="notes" rows={2} />
    </FormDialog>
  );
}

type Change = "extend" | "pause" | "resume" | "cancel" | "change_plan" | "set_dates";
const CHANGE: Record<Change, { title: string; action: string; help: string }> = {
  extend: { title: "Add days", action: "Add days", help: "The last day moves later. Any renewal you already sold moves by the same number of days." },
  pause: { title: "Pause", action: "Pause", help: "Benefits stop now. The days that are left are kept and continue when you resume." },
  resume: { title: "Resume", action: "Resume", help: "Benefits start again and the paused days are added back." },
  cancel: { title: "Cancel subscription", action: "Cancel it", help: "Benefits stop now. The listing, payments and history stay. If you owe money back, record a refund on the payment." },
  change_plan: { title: "Change plan", action: "Change plan", help: "The dates stay the same. If there is a price difference, add a payment for it." },
  set_dates: { title: "Change dates", action: "Save dates", help: "Use this only to correct a mistake or to follow a written agreement." },
};

export function SubscriptionPage({ id }: { id: number }) {
  const router = useRouter();
  const { data, error, reload } = useLoad<Row>(`/api/admin/subscriptions/${id}`);
  const [change, setChange] = useState<Change | null>(null);
  const [activating, setActivating] = useState(false);
  const [renewing, setRenewing] = useState(false);
  if (!data) return <Loading error={error} />;
  const s = data.subscription;
  const live = ["active", "expiring", "scheduled"].includes(s.live_status);
  const paid = data.payments.filter((p: Row) => p.status === "verified").reduce((n: number, p: Row) => n + p.amount_minor, 0);
  const owner = { type: s.institution_id ? "institution" : s.university_id ? "university" : "consultancy", id: s.institution_id ?? s.university_id ?? s.consultancy_id, name: s.listing_name };
  const lastPaid = data.payments.find((p: Row) => p.receipt_number);
  const done = () => { setChange(null); setActivating(false); reload(); };
  const ready = s.agreed_amount_minor === 0 || paid >= s.agreed_amount_minor;
  return (
    <>
      <p className="mb-3 text-[13px]"><Go to="/admin/subscriptions">← Subscriptions</Go></p>
      <PageTitle title={s.listing_name} description={`${s.plan_name} membership · ${s.reference}`} action={
        <div className="flex flex-wrap items-center gap-2">
          <Status value={s.live_status} />
          {s.status === "pending" && <Button disabled={!ready} onClick={() => setActivating(true)}>Activate</Button>}
          {(live || s.status === "paused" || s.status === "expired") && <Button variant={s.status === "expired" ? "primary" : "secondary"} onClick={() => setRenewing(true)}>Renew</Button>}
          {live && s.live_status !== "scheduled" && <Button variant="secondary" onClick={() => setChange("pause")}>Pause</Button>}
          {s.status === "paused" && <Button onClick={() => setChange("resume")}>Resume</Button>}
          {(live || s.status === "paused") && <><Button variant="secondary" onClick={() => setChange("extend")}>Add days</Button><Button variant="secondary" onClick={() => setChange("change_plan")}>Change plan</Button><Button variant="secondary" onClick={() => setChange("set_dates")}>Dates</Button></>}
          {(live || ["pending", "paused"].includes(s.status)) && <Button variant="danger" onClick={() => setChange("cancel")}>Cancel</Button>}
        </div>
      } />
      <div className="space-y-4">
        {s.status === "pending" && !ready && <Notice kind="warn">Waiting for payment. {money(paid, s.currency)} of {money(s.agreed_amount_minor, s.currency)} is verified. Open the payment below, check your bank account, and verify it there.</Notice>}
        {s.status === "pending" && ready && <Notice kind="success">{s.agreed_amount_minor === 0 ? "This plan is free." : "The payment is verified."} You can activate the subscription.</Notice>}
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Card title="Details">
              <Facts items={[["Plan", `${s.plan_name}, ${s.duration}`], ["Agreed amount", money(s.agreed_amount_minor, s.currency)], ["Normal price then", s.list_amount_minor != null && s.list_amount_minor !== s.agreed_amount_minor ? money(s.list_amount_minor, s.currency) : null], ["Offer", s.offer_name], ["First day", day(s.starts_on)], ["Last day with benefits", s.expires_on ? day(before(s.expires_on)) : "Not set"], ["Days left", live && s.live_status !== "scheduled" ? s.days_left : null], ["Created", when(s.created_at)], ["Notes", s.notes]]} />
            </Card>
            <Card title="Payments">
              {data.payments.length === 0 ? <p className="text-[13px] text-[#6e7178]">No payments.</p> : (
                <Table head={["Payment", "Amount", "Status", "Receipt"]}>
                  {data.payments.map((p: Row) => <tr key={p.id}><td className="px-2 py-2.5"><Go to={`/admin/payments/${p.id}`}>{p.reference}</Go></td><td className="px-2 py-2.5 tabular-nums">{money(p.amount_minor, p.currency)}</td><td className="px-2 py-2.5"><Status value={p.status} /></td><td className="px-2 py-2.5">{p.receipt_id ? <Go to={`/admin/receipts/${p.receipt_id}`}>{p.receipt_number}</Go> : "–"}</td></tr>)}
                </Table>
              )}
            </Card>
            <Card title="Email this institution"><EmailComposer to={s.listing_email ?? ""} today={data.today} subscriptionId={id} suggested={s.status === "pending" ? "payment_instructions" : s.live_status === "expired" ? "subscription_expired" : s.live_status === "expiring" ? "renewal_reminder" : "subscription_activated"} values={{ institution: s.listing_name, plan: s.plan_name, duration: s.duration, amount: money(s.agreed_amount_minor, s.currency), service: `${s.plan_name} membership, ${s.duration}`, reference: data.payments[0]?.reference ?? s.reference, start: s.starts_on ? day(s.starts_on) : "", last_day: s.expires_on ? day(before(s.expires_on)) : "", receipt: lastPaid?.receipt_number, transaction: lastPaid?.transaction_reference }} onLogged={reload} /></Card>
            <CommunicationLog items={data.communications} subscriptionId={id} today={data.today} onChange={reload} />
          </div>
          <div className="space-y-4">
            <Card title="History"><History items={data.events.map((e: Row) => ({ ...e, text: `${words(e.action)}${e.from_plan_id && e.from_plan_id !== e.to_plan_id ? ` from ${words(e.from_plan_id)} to ${words(e.to_plan_id)}` : ""}${e.to_expires_on && e.to_expires_on !== e.from_expires_on ? `. Last day: ${day(before(e.to_expires_on))}` : ""}${e.note ? `. ${e.note}` : ""}` }))} /></Card>
            <Card title="Other subscriptions of this listing">
              {data.others.length === 0 ? <p className="text-[13px] text-[#6e7178]">None.</p> : <ul className="space-y-2 text-[13px]">{data.others.map((o: Row) => <li key={o.id}><Go to={`/admin/subscriptions/${o.id}`}>{o.reference}</Go> {words(o.plan_id)}, {o.status}{o.expires_on ? `, last day ${day(before(o.expires_on))}` : ""}</li>)}</ul>}
            </Card>
          </div>
        </div>
      </div>
      {activating && (
        <FormDialog title="Activate subscription" action="Activate" onClose={() => setActivating(false)} onDone={done} submit={(v) => api("POST", `/api/admin/subscriptions/${id}/activate`, v)}>
          <p className="text-[13.5px] leading-relaxed text-[#424245]">{s.renews_id ? "If the earlier period is still running, this one starts when it ends." : "It starts today unless you choose another day."}</p>
          {s.duration !== "custom" && <TextInput label="First day" name="startsOn" type="date" defaultValue={s.starts_on ?? ""} />}
          <TextInput label="Reason" name="note" hint={s.agreed_amount_minor === 0 ? "Required because this plan is free" : "Optional"} required={s.agreed_amount_minor === 0} />
        </FormDialog>
      )}
      {change && (
        <FormDialog title={CHANGE[change].title} action={CHANGE[change].action} danger={change === "cancel"} onClose={() => setChange(null)} onDone={done} submit={(v) => api("POST", `/api/admin/subscriptions/${id}/change`, { ...v, action: change })}>
          <p className="text-[13.5px] leading-relaxed text-[#424245]">{CHANGE[change].help}</p>
          {change === "extend" && <TextInput label="Extra days" name="days" type="number" min={1} max={730} required />}
          {change === "change_plan" && <Select label="New plan" name="planId" options={PLANS.filter((p) => p.value !== s.plan_id)} />}
          {change === "set_dates" && <div className="grid gap-4 sm:grid-cols-2"><TextInput label="First day" name="startsOn" type="date" defaultValue={s.starts_on} required /><TextInput label="First day without benefits" name="expiresOn" type="date" defaultValue={s.expires_on} required /></div>}
          <TextInput label="Reason" name="note" required />
        </FormDialog>
      )}
      {renewing && <NewSubscription owner={owner} renews={s} onClose={() => setRenewing(false)} onDone={(r) => { setRenewing(false); router.push(`/admin/subscriptions/${r.id}`); }} />}
    </>
  );
}
