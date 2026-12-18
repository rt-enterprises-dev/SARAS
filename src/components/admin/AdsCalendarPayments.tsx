"use client";
// Phase 3.3, 3.4 & 3.6 : Advertising inventory calendar, manual payment verification,
// and measured business reporting. Zero fake bookings, zero fake sold-out statuses,
// and uploaded payment screenshots NEVER auto-confirm payment.
import { useState } from "react";
import Link from "@/shims/next-link";
import {
  LIMITS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABEL,
  businessReport,
  getAdvertisingCalendar,
  listAdvertisers,
  listCampaigns,
  listPayments,
  listPlacements,
  releaseReservation,
  savePaymentRecord,
  saveReservation,
  todayStr,
  verifyPayment,
  type PaymentRecord,
  type PaymentStatus,
} from "@/lib/admin-store";
import {
  Button,
  Card,
  Check,
  Empty,
  ImageField,
  Notice,
  PageTitle,
  Pill,
  Select,
  Stat,
  Table,
  TextArea,
  TextInput,
  fmtDate,
  fmtDateTime,
  fmtNpr,
  useAdminSync,
} from "@/components/admin/ui";

function addDays(base: string, days: number): string {
  const d = new Date(`${base}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const PAY_TONE: Record<PaymentStatus, "gray" | "amber" | "blue" | "green" | "red"> = {
  unpaid: "gray",
  proof_submitted: "amber",
  under_review: "blue",
  confirmed: "green",
  rejected: "red",
  refunded: "red",
};

/* ------------------------------------------------------------------ */
/* Advertising calendar & manual reservations                           */
/* ------------------------------------------------------------------ */
export function AdsCalendarAdmin() {
  useAdminSync();
  const today = todayStr();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDays(today, 60));
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const placements = listPlacements().filter((p) => p.active);
  const advertisers = listAdvertisers();
  const rows = getAdvertisingCalendar(from, to);

  // Manual reservation form
  const [placementId, setPlacementId] = useState(placements[0]?.id ?? "");
  const [advertiserId, setAdvertiserId] = useState("");
  const [advertiserName, setAdvertiserName] = useState("");
  const [label, setLabel] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 30));
  const [exclusive, setExclusive] = useState(false);
  const [notes, setNotes] = useState("");

  return (
    <>
      <PageTitle
        title="Advertising calendar"
        description="Real advertising inventory by placement and date range. Shows available slots, manual reservations, confirmed campaigns, pending-payment campaigns and expired campaigns. No fake bookings are displayed."
        action={<Link href="/admin/advertising" className="text-[13px] font-medium text-[#1f3a93] hover:underline">← Advertising</Link>}
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      {from && to && from > to && (
        <div className="mb-5"><Notice kind="warn">“From date” is after “To date”. Adjust the range to view overlapping bookings.</Notice></div>
      )}
      <Card className="mb-5">
        <div className="flex flex-wrap items-end gap-4">
          <TextInput label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextInput label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip" onClick={() => { setFrom(today); setTo(addDays(today, 30)); }}>Next 30 days</button>
            <button type="button" className="chip" onClick={() => { setFrom(today); setTo(addDays(today, 60)); }}>Next 60 days</button>
            <button type="button" className="chip" onClick={() => { setFrom(addDays(today, -30)); setTo(addDays(today, 90)); }}>Past 30 + Next 90</button>
          </div>
        </div>
      </Card>

      <div className="space-y-4 mb-6">
        {rows.map((row) => (
          <Card
            key={row.placement.id}
            title={row.placement.label}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {row.placement.exclusive && <Pill tone="blue">Exclusive placement</Pill>}
                {row.exclusiveBlocked ? (
                  <Pill tone="amber">Exclusive held in window</Pill>
                ) : (
                  <Pill tone={row.availableSlots > 0 ? "green" : "amber"}>
                    {row.availableSlots} of {row.placement.maxSlots} slot{row.placement.maxSlots === 1 ? "" : "s"} available
                  </Pill>
                )}
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap gap-4 text-[12px] text-[#6e7178]">
              <span>Confirmed: <strong className="text-[#16181d]">{row.confirmed.length}</strong></span>
              <span>Reserved: <strong className="text-[#16181d]">{row.reservations.length}</strong></span>
              <span>Pending payment: <strong className="text-[#16181d]">{row.pendingPayment.length}</strong></span>
              <span>Expired in window: <strong className="text-[#16181d]">{row.expired.length}</strong></span>
            </div>

            {row.campaigns.length === 0 && row.reservations.length === 0 ? (
              <p className="text-[13px] text-[#6e7178]">No campaigns or reservations overlap {fmtDate(from)} – {fmtDate(to)}.</p>
            ) : (
              <Table head={["Item", "Type", "Advertiser", "Start", "End", "Status", ""]}>
                {row.campaigns.map((x) => (
                  <tr key={x.campaign.id}>
                    <td className="px-2 py-2.5 font-medium">{x.campaign.name}</td>
                    <td className="px-2 py-2.5 text-[#424245]">Campaign</td>
                    <td className="px-2 py-2.5 text-[#424245]">{x.advertiserName}</td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(x.campaign.startDate)}</td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(x.campaign.endDate)}</td>
                    <td className="px-2 py-2.5">
                      <Pill tone={x.status === "active" ? "green" : x.status === "pending_payment" ? "amber" : x.status === "scheduled" ? "blue" : "gray"}>
                        {x.status.replace("_", " ")}
                      </Pill>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <Link href={`/admin/advertising/campaigns/${x.campaign.id}`} className="font-medium text-[#1f3a93] hover:underline">Manage</Link>
                    </td>
                  </tr>
                ))}
                {row.reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-2 py-2.5 font-medium">{r.label}</td>
                    <td className="px-2 py-2.5 text-[#424245]">{r.exclusive ? "Exclusive hold" : "Reservation"}</td>
                    <td className="px-2 py-2.5 text-[#424245]">{r.advertiserName || "Not listed"}</td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(r.startDate)}</td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{fmtDate(r.endDate)}</td>
                    <td className="px-2 py-2.5"><Pill tone="amber">Reserved</Pill></td>
                    <td className="px-2 py-2.5 text-right">
                      <button type="button" onClick={() => {
                        const res = releaseReservation(r.id);
                        setMsg(res.ok ? { kind: "success", text: `Reservation “${r.label}” released.` } : { kind: "error", text: res.error ?? "" });
                      }} className="font-medium text-[#9b1c1c] hover:underline">Release</button>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        ))}
      </div>

      <Card title="Reserve a placement manually">
        <p className="mb-4 text-[13px] text-[#6e7178]">
          Hold inventory for a prospective or confirmed advertiser. Exclusive reservations automatically block conflicting exclusive campaigns and holds in the same date range.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <Select label="Placement *" value={placementId} onChange={(e) => setPlacementId(e.target.value)} options={placements.map((p) => ({ value: p.id, label: `${p.label}${p.exclusive ? " (exclusive)" : ""}` }))} />
          <Select label="Advertiser (optional)" value={advertiserId} onChange={(e) => setAdvertiserId(e.target.value)} options={[{ value: "", label: "Or enter name below" }, ...advertisers.map((a) => ({ value: a.id, label: a.company }))]} />
          {!advertiserId && <TextInput label="Advertiser / prospect name" value={advertiserName} onChange={(e) => setAdvertiserName(e.target.value)} />}
          <TextInput label="Reservation label *" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Admission season hold" />
          <TextInput label="Start date *" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <TextInput label="End date *" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <div className="mt-4 space-y-3">
          <TextInput label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Check label="Exclusive hold (block overlapping campaigns and reservations in this placement)" checked={exclusive} onChange={setExclusive} />
        </div>
        <div className="mt-5">
          <Button onClick={() => {
            const r = saveReservation(null, {
              placementId,
              advertiserId: advertiserId || null,
              advertiserName,
              label,
              startDate,
              endDate,
              exclusive,
              notes,
            });
            setMsg(r.ok ? { kind: "success", text: "Placement reserved." } : { kind: "error", text: r.error ?? "Could not reserve." });
            if (r.ok) { setLabel(""); setNotes(""); }
          }}>
            Create reservation
          </Button>
        </div>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Manual payment management (Phase 3.4)                                */
/* ------------------------------------------------------------------ */
export function PaymentsAdmin() {
  useAdminSync();
  const payments = listPayments();
  const campaigns = listCampaigns();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const report = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });

  const filtered = payments.filter((p) => !filter || p.status === filter);
  const activePayment = payments.find((p) => p.id === selected) ?? null;

  return (
    <>
      <PageTitle
        title="Manual payments"
        description="Verify bank transfers, QR payments and receipts manually before paid advertising activates. An uploaded screenshot is never treated automatically as proof of payment."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setCreating((v) => !v)}>{creating ? "Close form" : "Record payment"}</Button>
            <Link href="/admin/advertising" className="self-center text-[13px] font-medium text-[#1f3a93] hover:underline">← Advertising</Link>
          </div>
        }
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      {creating && (
        <div className="mb-5">
          <PaymentForm campaigns={campaigns} onDone={() => setCreating(false)} onReport={report} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Card
          title={`Payment records (${payments.length})`}
          action={
            <select aria-label="Filter payment status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]">
              <option value="">All statuses</option>
              {(Object.keys(PAYMENT_STATUS_LABEL) as PaymentStatus[]).map((st) => (
                <option key={st} value={st}>{PAYMENT_STATUS_LABEL[st]}</option>
              ))}
            </select>
          }
        >
          {payments.length === 0 ? (
            <Empty title="No payment records yet" text="Paid campaigns automatically create an unpaid entry here. You can also record a payment manually." />
          ) : filtered.length === 0 ? (
            <Empty title="No payments with this status" text="Choose another status filter." />
          ) : (
            <Table head={["Campaign", "Advertiser", "Agreed price", "Status", "Receipt", ""]}>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="px-2 py-2.5 font-medium">{p.campaignName}</td>
                  <td className="px-2 py-2.5 text-[#424245]">{p.advertiserName}</td>
                  <td className="px-2 py-2.5 tabular-nums">{fmtNpr(p.agreedPrice)}</td>
                  <td className="px-2 py-2.5"><Pill tone={PAY_TONE[p.status]}>{PAYMENT_STATUS_LABEL[p.status]}</Pill></td>
                  <td className="px-2 py-2.5 font-mono text-[12px] text-[#6e7178]">{p.receiptNumber || "Not listed"}</td>
                  <td className="px-2 py-2.5 text-right">
                    <button type="button" onClick={() => setSelected(p.id)} className="font-medium text-[#1f3a93] hover:underline">Review</button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Verification & proof">
          {!activePayment ? (
            <p className="text-[13.5px] text-[#6e7178]">Select a payment record to inspect details, upload/view proof, or confirm payment.</p>
          ) : (
            <PaymentVerifyPanel key={`${activePayment.id}-${activePayment.updatedAt}`} payment={activePayment} onReport={report} />
          )}
        </Card>
      </div>
    </>
  );
}

function PaymentForm({ campaigns, onDone, onReport }: { campaigns: ReturnType<typeof listCampaigns>; onDone: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const chosen = campaigns.find((c) => c.id === campaignId);
  const [agreedPrice, setAgreedPrice] = useState(String(chosen?.price ?? 0));
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [transactionRef, setTransactionRef] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayStr());
  const [paymentProofName, setPaymentProofName] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState("");

  if (campaigns.length === 0) {
    return <Notice kind="info">Create a campaign first before recording a payment.</Notice>;
  }

  return (
    <Card title="Record payment submission">
      <p className="mb-4 text-[13px] text-[#6e7178]">
        New submissions with a proof screenshot are saved as <strong>Proof submitted</strong>: never confirmed automatically. After checking your actual bank/wallet statement, open the record and click <strong>Confirm payment</strong>.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        <Select
          label="Campaign *"
          value={campaignId}
          onChange={(e) => {
            setCampaignId(e.target.value);
            const next = campaigns.find((c) => c.id === e.target.value);
            if (next) setAgreedPrice(String(next.price));
          }}
          options={campaigns.map((c) => ({ value: c.id, label: `${c.name} (${fmtNpr(c.price)})` }))}
        />
        <TextInput label="Agreed price (NPR)" type="number" min={0} value={agreedPrice} onChange={(e) => setAgreedPrice(e.target.value)} />
        <Select label="Payment method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))} />
        <TextInput label="Transaction reference" value={transactionRef} onChange={(e) => setTransactionRef(e.target.value)} />
        <TextInput label="Payment date" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
        <TextInput label="Proof label / filename" value={paymentProofName} onChange={(e) => setPaymentProofName(e.target.value)} placeholder="e.g. nabil-transfer-slip.png" />
      </div>
      <div className="mt-4 space-y-4">
        <ImageField label="Payment proof screenshot (optional)" value={paymentProofUrl} onChange={setPaymentProofUrl} maxBytes={LIMITS.imageBytes} hint="Uploading a screenshot never confirms payment automatically" />
        <TextArea label="Administrator notes" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = savePaymentRecord(null, {
            campaignId,
            agreedPrice: Number(agreedPrice) || 0,
            paymentMethod,
            transactionRef,
            paymentDate: paymentDate || null,
            paymentProofName,
            paymentProofUrl,
            adminNotes,
          });
          onReport(r, "Payment recorded (awaiting manual verification).");
          if (r.ok) onDone();
        }}>Save payment record</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  );
}

function PaymentVerifyPanel({ payment, onReport }: { payment: PaymentRecord; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [method, setMethod] = useState(payment.paymentMethod || PAYMENT_METHODS[0]);
  const [ref, setRef] = useState(payment.transactionRef);
  const [receipt, setReceipt] = useState(payment.receiptNumber);
  const [date, setDate] = useState(payment.paymentDate ?? todayStr());
  const [notes, setNotes] = useState(payment.adminNotes);
  const [proofUrl, setProofUrl] = useState<string | null>(payment.paymentProofUrl);
  const [proofName, setProofName] = useState(payment.paymentProofName);

  const act = (st: "under_review" | "confirmed" | "rejected" | "refunded", label: string) => {
    const r = verifyPayment(payment.id, st, {
      paymentMethod: method,
      transactionRef: ref,
      receiptNumber: receipt,
      paymentDate: date || null,
      adminNotes: notes,
    });
    onReport(r, label);
  };

  return (
    <div className="space-y-4 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-[#16181d]">{payment.campaignName}</p>
          <p className="text-[#6e7178]">{payment.advertiserName} · {payment.packageName}</p>
        </div>
        <Pill tone={PAY_TONE[payment.status]}>{PAYMENT_STATUS_LABEL[payment.status]}</Pill>
      </div>
      <p className="text-[15px] font-semibold tabular-nums">{fmtNpr(payment.agreedPrice)}</p>

      {payment.status !== "confirmed" && payment.status !== "refunded" && (
        <div className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-3 space-y-3">
          <TextInput label="Proof label" value={proofName} onChange={(e) => setProofName(e.target.value)} />
          <ImageField label="Upload / replace proof screenshot" value={proofUrl} onChange={setProofUrl} maxBytes={LIMITS.imageBytes} />
          <Button variant="secondary" onClick={() => onReport(savePaymentRecord(payment.id, {
            campaignId: payment.campaignId,
            agreedPrice: payment.agreedPrice,
            paymentMethod: method,
            transactionRef: ref,
            paymentDate: date || null,
            paymentProofName: proofName,
            paymentProofUrl: proofUrl,
            receiptNumber: receipt,
            adminNotes: notes,
          }), "Proof saved (status remains unconfirmed until you verify).")}>
            Save proof only
          </Button>
        </div>
      )}

      {payment.paymentProofUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={payment.paymentProofUrl} alt={payment.paymentProofName || "Payment proof"} className="max-h-48 w-full rounded-[10px] border border-black/[0.08] object-contain bg-[#fbfbfa]" />
      )}

      <Select label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))} />
      <TextInput label="Transaction reference" value={ref} onChange={(e) => setRef(e.target.value)} />
      <TextInput label="Receipt number" value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="e.g. SARAS-2026-001" />
      <TextInput label="Payment date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <TextArea label="Administrator verification notes" value={notes} onChange={(e) => setNotes(e.target.value)} />

      <div className="flex flex-wrap gap-2">
        {payment.status !== "confirmed" && payment.status !== "refunded" && (
          <>
            <Button variant="secondary" onClick={() => act("under_review", "Marked under review.")}>Under review</Button>
            <Button onClick={() => act("confirmed", "Payment confirmed. Paid campaign can now run during its dates.")}>Confirm payment</Button>
            <Button variant="danger" onClick={() => act("rejected", "Payment rejected.")}>Reject</Button>
          </>
        )}
        {payment.status === "confirmed" && (
          <Button variant="outline" onClick={() => act("refunded", "Refund recorded.")}>Record refund</Button>
        )}
      </div>

      {payment.verifiedAt && (
        <p className="text-[12px] text-[#1a7a45]">Verified on {fmtDateTime(payment.verifiedAt)} by {payment.verifiedBy}.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Business reporting (Phase 3.6)                                       */
/* ------------------------------------------------------------------ */
export function BusinessReportAdmin() {
  useAdminSync();
  const r = businessReport();
  const today = todayStr();
  const cal = getAdvertisingCalendar(today, today);

  return (
    <>
      <PageTitle
        title="Business report"
        description="Actual figures computed strictly from stored records. No projections, forecasts, or synthetic metrics are shown."
        action={<Link href="/admin/advertising" className="text-[13px] font-medium text-[#1f3a93] hover:underline">← Advertising</Link>}
      />
      <div className="mb-5">
        <Notice kind="info">Data basis: <strong>Measured</strong> ({r.basis}). Advertising figures come directly from stored advertiser, campaign, payment, reservation and impression/click records. Institution subscriptions are managed separately in the Subscriptions section; advertising and subscription revenue must not be combined.</Notice>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Advertisers" value={r.advertisersTotal} hint={`${r.advertisersActive} active · measured`} />
        <Stat label="Active campaigns" value={r.campaignsActive} hint={`${r.campaignsTotal} total · measured`} />
        <Stat label="Pending approval" value={r.campaignsPendingApproval} hint="Measured" />
        <Stat label="Pending payment" value={r.campaignsPendingPayment} hint="Approved, unpaid · measured" />
        <Stat label="Confirmed payments" value={r.confirmedPaymentsCount} hint={`${fmtNpr(r.confirmedPaymentsTotal)} · measured`} />
        <Stat label="Outstanding payments" value={r.outstandingPaymentsCount} hint={`${fmtNpr(r.outstandingPaymentsTotal)} · measured`} />
        <Stat label="Advertising revenue" value={fmtNpr(r.advertisingRevenue)} hint="Confirmed only · measured" />
        <Stat label="Refunds recorded" value={fmtNpr(r.refundedPaymentsTotal)} hint={`${r.refundedPaymentsCount} record(s)`} />
        <Stat label="Impressions" value={r.impressions.toLocaleString("en-US")} hint="Measured" />
        <Stat label="Clicks" value={r.clicks.toLocaleString("en-US")} hint={`CTR ${r.ctr.toFixed(2)}% · measured`} />
        <Stat label="Available slots today" value={`${r.availableSlots} / ${r.totalSlots}`} hint={`${r.occupiedSlots} occupied · ${r.activePlacements} placements`} />
        <Stat label="Active reservations" value={r.activeReservations} hint="Measured" />
      </div>

      <Card title={`Available advertising inventory (${fmtDate(today)})`}>
        <Table head={["Placement", "Exclusive", "Capacity", "Occupied", "Available", "Status"]}>
          {cal.map((row) => (
            <tr key={row.placement.id}>
              <td className="px-2 py-2.5 font-medium">{row.placement.label}</td>
              <td className="px-2 py-2.5 text-[#424245]">{row.placement.exclusive ? "Yes" : "No"}</td>
              <td className="px-2 py-2.5 tabular-nums">{row.placement.maxSlots}</td>
              <td className="px-2 py-2.5 tabular-nums">{row.occupiedSlots}</td>
              <td className="px-2 py-2.5 tabular-nums">{row.availableSlots}</td>
              <td className="px-2 py-2.5">
                <Pill tone={row.availableSlots > 0 ? "green" : "amber"}>{row.availableSlots > 0 ? "Available" : "Occupied"}</Pill>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
