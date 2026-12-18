"use client";
// Advertising management: placements, packages, advertisers, campaigns, approvals, analytics.
import { useEffect, useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import Link from "@/shims/next-link";
import {
  LIMITS,
  PAYMENT_STATUS_LABEL,
  campaignAnalytics,
  campaignStatus,
  listPayments,
  listAdvertisers,
  listCampaigns,
  listPackages,
  listPlacements,
  renewCampaign,
  saveAdvertiser,
  saveCampaign,
  savePackage,
  savePlacement,
  todayStr,
  transitionCampaign,
  type Advertiser,
  type Campaign,
  type CampaignStatus,
  type Package,
  type Placement,
  type PaymentStatus,
} from "@/lib/admin-store";
import { Button, Card, Check, Empty, ImageField, Notice, PageTitle, Pill, Select, Stat, Table, TextArea, TextInput, fmtDate, fmtNpr, useAdminSync } from "@/components/admin/ui";

export const PAGE_KEYS: { value: string; label: string }[] = [
  { value: "home", label: "Homepage" },
  { value: "colleges", label: "Colleges" },
  { value: "schools", label: "Schools" },
  { value: "universities", label: "Universities" },
  { value: "degree", label: "Degrees" },
  { value: "scholarship", label: "Scholarships" },
  { value: "consultancy", label: "Study abroad" },
  { value: "jobs", label: "Jobs & internships" },
  { value: "notes", label: "Study notes" },
  { value: "past-papers", label: "Past papers" },
  { value: "early-childhood", label: "Children's schools" },
  { value: "general", label: "Other pages" },
];

const STATUS_TONE: Record<CampaignStatus, "green" | "blue" | "amber" | "red" | "gray"> = {
  active: "green",
  scheduled: "blue",
  approved: "blue",
  pending_payment: "amber",
  paused: "amber",
  submitted: "amber",
  pending: "amber",
  draft: "gray",
  rejected: "red",
  expired: "gray",
  cancelled: "red",
};

const PAYMENT_LABEL: Record<PaymentStatus, string> = PAYMENT_STATUS_LABEL;
const PLACEMENT_POS = [
  { value: "hero-banner", label: "Homepage hero banner" },
  { value: "page-banner", label: "Page banner (category pages)" },
  { value: "listing-card", label: "Sponsored listing card" },
];
export const ADVERTISER_CATEGORIES = ["School / College / University", "Study-abroad consultancy", "Bank", "Technology", "Laptop & computer retail", "Internet provider", "Publisher", "Bookshop", "Stationery", "Educational technology", "Training centre", "Other legitimate business"];

function placementLabel(placements: Placement[], id: string) {
  const p = placements.find((x) => x.id === id);
  return p ? `${p.label}` : "Not listed";
}
function advertiserName(list: Advertiser[], id: string) {
  return list.find((a) => a.id === id)?.company ?? "Not listed";
}

/* ------------------------------------------------------------------ */
/* Overview and campaign list                                           */
/* ------------------------------------------------------------------ */
export function AdsOverview() {
  useAdminSync();
  const router = useRouter();
  const a = campaignAnalytics();
  const placements = listPlacements();
  const advertisers = listAdvertisers();
  const payments = listPayments();
  const [filter, setFilter] = useState<string>("");
  const rows = a.rows.filter((r) => !filter || r.status === filter);
  return (
    <>
      <PageTitle
        title="Advertising"
        description="Every advertisement needs Super Admin approval before it can show. Figures come from measured impression and click records only."
        action={<Button onClick={() => router.push("/admin/advertising/campaigns/new")}>New campaign</Button>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Campaigns" value={a.total} />
        <Stat label="Active now" value={a.active} />
        <Stat label="Awaiting approval" value={a.pendingApproval} />
        <Stat label="Revenue (paid)" value={fmtNpr(a.revenue)} hint={`Unpaid / partly paid: ${fmtNpr(a.pendingRevenue)}`} />
        <Stat label="Impressions" value={a.impressions.toLocaleString("en-US")} hint="Measured" />
        <Stat label="Clicks" value={a.clicks.toLocaleString("en-US")} hint="Measured" />
        <Stat label="Click-through rate" value={`${a.ctr.toFixed(2)}%`} hint="Clicks ÷ impressions" />
        <Stat label="Placements" value={placements.filter((p) => p.active).length} hint="Active positions" />
      </div>
      <div className="mb-5 flex flex-wrap gap-2 text-[13px]">
        <Link href="/admin/advertising/calendar" className="chip">Inventory calendar</Link>
        <Link href="/admin/advertising/payments" className="chip">Payments ({payments.length})</Link>
        <Link href="/admin/advertising/report" className="chip">Business report</Link>
        <Link href="/admin/advertising/placements" className="chip">Placements</Link>
        <Link href="/admin/advertising/packages" className="chip">Packages</Link>
        <Link href="/admin/advertising/advertisers" className="chip">Advertisers ({advertisers.length})</Link>
      </div>
      <Card title="Campaigns" action={
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]">
          <option value="">All statuses</option>
          {(["draft", "submitted", "approved", "pending_payment", "scheduled", "active", "paused", "expired", "rejected", "cancelled"] as CampaignStatus[]).map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
      }>
        {a.rows.length === 0 ? (
          <Empty title="No campaigns yet" text="Create an advertiser, then a campaign. Nothing is shown publicly until you approve it." />
        ) : rows.length === 0 ? (
          <Empty title="No campaigns with this status" text="Choose another status." />
        ) : (
          <Table head={["Campaign", "Advertiser", "Placement", "Dates", "Status", "Impr.", "Clicks", "CTR", "Payment", ""]}>
            {rows.map(({ campaign: c, status, ctr }) => (
              <tr key={c.id}>
                <td className="px-2 py-3 font-medium">{c.name}</td>
                <td className="px-2 py-3 text-[#424245]">{advertiserName(advertisers, c.advertiserId)}</td>
                <td className="px-2 py-3 text-[#424245]">{placementLabel(placements, c.placementId)}</td>
                <td className="px-2 py-3 text-[#424245] whitespace-nowrap">{fmtDate(c.startDate)} – {fmtDate(c.endDate)}</td>
                <td className="px-2 py-3"><Pill tone={STATUS_TONE[status]}>{status.replace("_", " ")}</Pill></td>
                <td className="px-2 py-3 tabular-nums">{c.impressions}</td>
                <td className="px-2 py-3 tabular-nums">{c.clicks}</td>
                <td className="px-2 py-3 tabular-nums">{ctr.toFixed(2)}%</td>
                <td className="px-2 py-3 text-[#424245]">{PAYMENT_LABEL[c.paymentStatus]}</td>
                <td className="px-2 py-3 text-right"><Link href={`/admin/advertising/campaigns/${c.id}`} className="font-medium text-[#1f3a93] hover:underline">Manage</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Campaign form                                                        */
/* ------------------------------------------------------------------ */
type CForm = {
  advertiserId: string;
  name: string;
  packageId: string;
  placementId: string;
  creative: string | null;
  targetUrl: string;
  startDate: string;
  endDate: string;
  price: string;
  paymentStatus: PaymentStatus;
  paymentNote: string;
  impressionLimit: string;
};

function todayPlus(days: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function CampaignForm({ campaign }: { campaign?: Campaign }) {
  const router = useRouter();
  const advertisers = listAdvertisers();
  const placements = listPlacements().filter((p) => p.active);
  const packages = listPackages().filter((p) => p.available);
  const [f, setF] = useState<CForm>(() =>
    campaign
      ? {
          advertiserId: campaign.advertiserId,
          name: campaign.name,
          packageId: campaign.packageId ?? "",
          placementId: campaign.placementId,
          creative: campaign.creative,
          targetUrl: campaign.targetUrl,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
          price: String(campaign.price),
          paymentStatus: campaign.paymentStatus,
          paymentNote: campaign.paymentNote,
          impressionLimit: campaign.impressionLimit ? String(campaign.impressionLimit) : "",
        }
      : {
          advertiserId: advertisers[0]?.id ?? "",
          name: "",
          packageId: "",
          placementId: placements[0]?.id ?? "",
          creative: null,
          targetUrl: "",
          startDate: todayPlus(0),
          endDate: todayPlus(30),
          price: "0",
          paymentStatus: "unpaid",
          paymentNote: "",
          impressionLimit: "",
        },
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const pl = placements.find((p) => p.id === f.placementId);
  const set = <K extends keyof CForm>(k: K, v: CForm[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!f.creative) {
      setDims(null);
      return;
    }
    const img = new Image();
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = f.creative;
  }, [f.creative]);

  const applyPackage = (id: string) => {
    const pk = packages.find((p) => p.id === id);
    if (!pk) {
      set("packageId", "");
      return;
    }
    setF((p) => {
      const base = /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) ? new Date(`${p.startDate}T00:00:00Z`) : new Date();
      base.setUTCDate(base.getUTCDate() + pk.durationDays);
      const nextEnd = Number.isNaN(base.getTime()) ? todayPlus(pk.durationDays) : base.toISOString().slice(0, 10);
      return {
        ...p,
        packageId: id,
        price: String(pk.price),
        endDate: nextEnd,
        impressionLimit: pk.impressionLimit ? String(pk.impressionLimit) : "",
        placementId: pk.placementIds.includes(p.placementId) || pk.placementIds.length === 0 ? p.placementId : pk.placementIds[0],
      };
    });
  };

  const ratioWarning = dims && pl ? (() => {
    const [aw, ah] = pl.aspect.split(":").map(Number);
    const target = aw / ah;
    const actual = dims.w / dims.h;
    return Math.abs(actual - target) / target > 0.05
      ? `Image is ${dims.w}×${dims.h} px. This placement is ${pl.aspect} (recommended ${pl.recommendedSize}). It will be cropped to fit.`
      : null;
  })() : null;

  const submit = (andSubmit: boolean) => {
    setError("");
    setSaved("");
    const res = saveCampaign(campaign?.id ?? null, {
      advertiserId: f.advertiserId,
      name: f.name.trim(),
      packageId: f.packageId || null,
      placementId: f.placementId,
      creative: f.creative,
      targetUrl: f.targetUrl.trim(),
      startDate: f.startDate,
      endDate: f.endDate,
      price: Number(f.price) || 0,
      paymentStatus: f.paymentStatus,
      paymentNote: f.paymentNote.trim(),
      impressionLimit: f.impressionLimit ? Number(f.impressionLimit) : null,
    });
    if (!res.ok) {
      setError(res.error ?? "Could not save.");
      return;
    }
    if (andSubmit && res.id) {
      const sub = transitionCampaign(res.id, "submit");
      if (!sub.ok) {
        setError(sub.error ?? "Could not submit.");
        return;
      }
    }
    if (campaign) setSaved(andSubmit ? "Saved and submitted for approval." : "Saved.");
    else router.push("/admin/advertising");
  };

  if (advertisers.length === 0) {
    return (
      <>
        <PageTitle title="New campaign" />
        <Empty title="Add an advertiser first" text="Campaigns belong to an advertiser record." />
        <div className="mt-4"><Button onClick={() => router.push("/admin/advertising/advertisers")}>Go to advertisers</Button></div>
      </>
    );
  }

  return (
    <>
      <PageTitle title={campaign ? campaign.name : "New campaign"} description="A new campaign is saved as a draft. Submit it for approval; only approved campaigns are shown." action={<Link href="/admin/advertising" className="text-[13px] font-medium text-[#1f3a93] hover:underline">← Advertising</Link>} />
      <form onSubmit={(e) => { e.preventDefault(); submit(false); }} className="space-y-5" noValidate>
        {error && <Notice kind="error">{error}</Notice>}
        {saved && <Notice kind="success">{saved}</Notice>}
        <Card title="Campaign">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Advertiser *" value={f.advertiserId} onChange={(e) => set("advertiserId", e.target.value)} options={advertisers.map((a) => ({ value: a.id, label: a.company }))} />
            <TextInput label="Campaign name *" value={f.name} onChange={(e) => set("name", e.target.value)} />
            <Select label="Package (optional)" value={f.packageId} onChange={(e) => applyPackage(e.target.value)} options={[{ value: "", label: packages.length ? "No package – custom" : "No packages configured" }, ...packages.map((p) => ({ value: p.id, label: `${p.name} – ${fmtNpr(p.price)} / ${p.durationDays} days` }))]} />
            <Select
              label="Placement *"
              value={f.placementId}
              onChange={(e) => set("placementId", e.target.value)}
              options={placements.map((p) => ({ value: p.id, label: `${p.label} · ${p.aspect}${p.exclusive ? " · exclusive" : ""}` }))}
              hint={pl ? `Recommended ${pl.recommendedSize}` : undefined}
            />
            <TextInput label="Start date *" type="date" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} />
            <TextInput label="End date *" type="date" value={f.endDate} onChange={(e) => set("endDate", e.target.value)} />
            <TextInput label="Price (NPR)" type="number" min={0} value={f.price} onChange={(e) => set("price", e.target.value)} />
            <TextInput label="Impression limit" hint="optional" type="number" min={1} value={f.impressionLimit} onChange={(e) => set("impressionLimit", e.target.value)} />
            <TextInput label="Destination link" hint="https://" value={f.targetUrl} onChange={(e) => set("targetUrl", e.target.value)} />
          </div>
        </Card>
        <Card title="Advertisement creative">
          <ImageField label="Advertisement image *" value={f.creative} onChange={(v) => set("creative", v)} maxBytes={LIMITS.creativeBytes} hint={`JPG, PNG or WebP · max ${Math.round(LIMITS.creativeBytes / 1024)} KB`} />
          {ratioWarning && <div className="mt-4"><Notice kind="warn">{ratioWarning}</Notice></div>}
          {dims && !ratioWarning && <p className="mt-3 text-[12.5px] text-[#1a7a45]">Image size {dims.w}×{dims.h} px matches the placement.</p>}
        </Card>
        <Card title="Payment record">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Initial payment status" value={f.paymentStatus === "confirmed" ? "unpaid" : f.paymentStatus} onChange={(e) => set("paymentStatus", e.target.value as PaymentStatus)} options={Object.entries(PAYMENT_LABEL).filter(([k]) => k !== "confirmed").map(([value, label]) => ({ value, label }))} />
            <TextInput label="Payment reference" hint="receipt or bank reference" value={f.paymentNote} onChange={(e) => set("paymentNote", e.target.value)} />
          </div>
          <p className="mt-3 text-[12px] text-[#86868b]">Paid campaigns must have payment manually verified in <strong>Advertising → Payments</strong> (or on the campaign detail page) before they activate. Payment never approves a campaign creative.</p>
        </Card>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{campaign ? "Save" : "Save as draft"}</Button>
          {!campaign && <Button variant="outline" onClick={() => submit(true)}>Save and submit for approval</Button>}
          <Button variant="secondary" onClick={() => router.push("/admin/advertising")}>Cancel</Button>
        </div>
      </form>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Campaign detail and approval workflow                                */
/* ------------------------------------------------------------------ */
export function CampaignDetail({ id }: { id: string }) {
  useAdminSync();
  const c = listCampaigns().find((x) => x.id === id);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const [renewDays, setRenewDays] = useState("30");
  const [renewStart, setRenewStart] = useState(todayStr());
  const [paidRef, setPaidRef] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [cancelNote, setCancelNote] = useState("");
  if (!c) return <Empty title="Campaign not found" text="It may have been cancelled or removed." />;

  const status = campaignStatus(c);
  const advertisers = listAdvertisers();
  const placements = listPlacements();
  const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0;
  const act = (action: Parameters<typeof transitionCampaign>[1], note = "", ok = "Done.") => {
    const r = transitionCampaign(id, action, note);
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  };

  return (
    <>
      <PageTitle title={c.name} description={`${advertiserName(advertisers, c.advertiserId)} · ${placementLabel(placements, c.placementId)}`} action={<div className="flex gap-3 text-[13px]">{c.approval !== "approved" && !c.cancelled && <Link href={`/admin/advertising/campaigns/${id}/edit`} className="font-medium text-[#1f3a93] hover:underline">Edit</Link>}<Link href="/admin/advertising" className="font-medium text-[#1f3a93] hover:underline">← Advertising</Link></div>} />
      {msg && <div className="mb-5"><Notice kind={msg.kind === "error" ? "error" : "success"}>{msg.text}</Notice></div>}
      <div className="mb-5 flex flex-wrap gap-2">
        <Pill tone={STATUS_TONE[status]}>Display: {status.replace("_", " ")}</Pill>
        <Pill tone="gray">Approval: {c.approval}</Pill>
        <Pill tone="gray">Payment: {PAYMENT_LABEL[c.paymentStatus]}</Pill>
        {c.paused && <Pill tone="amber">Paused</Pill>}
      </div>
      {status === "pending_payment" && (
        <div className="mb-5">
          <Notice kind="warn">
            Creative is approved, but this paid campaign is <strong>not active yet</strong> because payment has not been manually confirmed. Confirm payment below or in <Link href="/admin/advertising/payments" className="font-semibold underline">Advertising → Payments</Link>.
          </Notice>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Impressions" value={c.impressions} hint="Measured" />
        <Stat label="Clicks" value={c.clicks} hint="Measured" />
        <Stat label="Click-through" value={`${ctr.toFixed(2)}%`} />
        <Stat label="Price" value={fmtNpr(c.price)} />
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card title="Approval and display">
          <div className="flex flex-col gap-3">
            {c.cancelled ? (
              <p className="text-[13px] font-medium text-[#9b1c1c]">This campaign is cancelled and cannot be reactivated. Create a renewal draft to run it again.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(c.approval === "draft" || c.approval === "rejected") && <Button onClick={() => act("submit", "", "Submitted for approval.")}>Submit for approval</Button>}
                {(c.approval === "submitted" || c.approval === "pending") && (
                  <Button onClick={() => act("approve", "", c.price > 0 && c.paymentStatus !== "confirmed" ? "Approved. Awaiting manual payment confirmation before activation." : "Approved. It will show during its dates.")}>
                    Approve
                  </Button>
                )}
                {c.approval === "approved" && !c.paused && <Button variant="secondary" onClick={() => act("pause", "", "Paused. Impressions stop.")}>Pause</Button>}
                {c.approval === "approved" && c.paused && <Button onClick={() => act("resume", "", "Resumed.")}>Resume</Button>}
              </div>
            )}
            {!c.cancelled && (c.approval === "submitted" || c.approval === "pending") && (
              <div className="grid gap-2 rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-3">
                <TextInput label="Rejection reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Shown to the advertiser; e.g. creative does not meet guidelines" />
                <div><Button variant="danger" onClick={() => { act("reject", reason, "Rejected."); setReason(""); }}>Reject advertisement</Button></div>
              </div>
            )}
            {c.rejectionReason && <p className="text-[13px] text-[#9b1c1c]">Rejected: {c.rejectionReason}</p>}
            <p className="text-[12.5px] text-[#6e7178]">
              Dates: {fmtDate(c.startDate)} – {fmtDate(c.endDate)}{c.impressionLimit ? ` · impression limit ${c.impressionLimit}` : ""}.
              Approved campaigns show only inside these dates, stop automatically at expiry, and rotate fairly with other campaigns in the same placement.
            </p>
          </div>
        </Card>

        <Card title="Payment, renewal and cancellation">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <TextInput label="Payment reference" value={paidRef} onChange={(e) => setPaidRef(e.target.value)} placeholder="Receipt or bank reference" />
              <div><Button variant="secondary" onClick={() => { act("markPaid", paidRef || c.paymentNote, "Payment recorded as paid."); setPaidRef(""); }}>Mark as paid</Button></div>
            </div>
            <div className="grid gap-2">
              <TextInput label="Refund note" value={refundNote} onChange={(e) => setRefundNote(e.target.value)} />
              <div><Button variant="outline" onClick={() => { if (!refundNote.trim()) { setMsg({ kind: "error", text: "Enter a refund note." }); return; } act("markRefunded", refundNote, "Refund recorded."); setRefundNote(""); }}>Record refund</Button></div>
            </div>
            <div className="grid gap-2 border-t border-black/[0.07] pt-4">
              <div className="grid grid-cols-2 gap-2">
                <TextInput label="Renew for (days)" type="number" min={1} value={renewDays} onChange={(e) => setRenewDays(e.target.value)} />
                <TextInput label="New start date" type="date" value={renewStart} onChange={(e) => setRenewStart(e.target.value)} />
              </div>
              <div><Button variant="secondary" onClick={() => {
                const r = renewCampaign(id, Number(renewDays) || 30, renewStart);
                setMsg(r.ok ? { kind: "success", text: "Renewal drafted. Submit it for approval from the Advertising list." } : { kind: "error", text: r.error ?? "Could not renew." });
              }}>Create renewal draft</Button></div>
            </div>
            {!c.cancelled && (
              <div className="grid gap-2 border-t border-black/[0.07] pt-4">
                <TextInput label="Cancellation note" value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} />
                <div><Button variant="danger" onClick={() => { if (window.confirm("Cancel this campaign? It stops showing immediately and cannot be re-activated.")) { act("cancel", cancelNote, "Cancelled."); } }}>Cancel campaign</Button></div>
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Card title="Creative">
          {c.creative ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.creative} alt={c.name} className="w-full rounded-[12px] border border-black/[0.07] object-cover" />
          ) : (
            <Empty title="No creative uploaded" text="A campaign cannot be submitted without an advertisement image." />
          )}
          {c.targetUrl && <p className="mt-3 break-all text-[12.5px] text-[#424245]">Destination: {c.targetUrl}</p>}
        </Card>
        <Card title="History">
          <ol className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {c.history.length === 0 && <li className="text-[13px] text-[#6e7178]">No history.</li>}
            {c.history.map((h, i) => (
              <li key={i} className="border-l-2 border-black/[0.08] pl-3 text-[13px]">
                <p className="font-medium text-[#16181d]">{h.note}</p>
                <p className="text-[12px] text-[#86868b]">{new Date(h.at).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} · {h.actor}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Placements                                                           */
/* ------------------------------------------------------------------ */
export function PlacementAdmin() {
  useAdminSync();
  const [editing, setEditing] = useState<Placement | "new" | null>(null);
  const list = listPlacements();
  return (
    <>
      <PageTitle title="Advertising placements" description="Positions where advertisements can appear. Changes apply to the public site immediately." action={<Button onClick={() => setEditing("new")}>New placement</Button>} />
      <Card>
        <Table head={["Position", "Pages", "Format", "Size", "Slots", "Exclusive", "Active", ""]}>
          {list.map((p) => (
            <tr key={p.id}>
              <td className="px-2 py-3 font-medium">{p.label}</td>
              <td className="px-2 py-3 text-[#424245]">{p.pages.includes("*") ? "All pages" : p.pages.map((k) => PAGE_KEYS.find((x) => x.value === k)?.label ?? k).join(", ")}</td>
              <td className="px-2 py-3 text-[#424245]">{p.format}</td>
              <td className="px-2 py-3 text-[#424245]">{p.aspect} · {p.recommendedSize}</td>
              <td className="px-2 py-3 tabular-nums">{p.maxSlots}</td>
              <td className="px-2 py-3">{p.exclusive ? "Yes" : "No"}</td>
              <td className="px-2 py-3">{p.active ? <Pill tone="green">Active</Pill> : <Pill tone="gray">Inactive</Pill>}</td>
              <td className="px-2 py-3 text-right"><button type="button" onClick={() => setEditing(p)} className="font-medium text-[#1f3a93] hover:underline">Edit</button></td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && <PlacementForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PlacementForm({ initial, onClose }: { initial: Placement | null; onClose: () => void }) {
  const [f, setF] = useState<Omit<Placement, "id">>(() => {
    const { id: _id, ...rest } = initial ?? { id: "", key: "", label: "", pages: ["home"], position: "listing-card" as const, format: "Sponsored listing card", aspect: "16:9", recommendedSize: "800 × 450 px", maxSlots: 1, exclusive: false, active: true };
    void _id;
    return rest;
  });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const set = <K extends keyof Omit<Placement, "id">>(k: K, v: Omit<Placement, "id">[K]) => setF((p) => ({ ...p, [k]: v }));
  const togglePage = (k: string) => set("pages", f.pages.includes(k) ? f.pages.filter((x) => x !== k) : [...f.pages, k]);
  return (
    <div className="mt-6">
      <Card title={initial ? `Edit: ${initial.label}` : "New placement"}>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Position name *" value={f.label} onChange={(e) => set("label", e.target.value)} />
          <Select label="Placement type" value={f.position} onChange={(e) => set("position", e.target.value as Placement["position"])} options={PLACEMENT_POS} />
          <TextInput label="Format" value={f.format} onChange={(e) => set("format", e.target.value)} />
          <TextInput label="Aspect ratio" hint="e.g. 4:1" value={f.aspect} onChange={(e) => set("aspect", e.target.value)} />
          <TextInput label="Recommended size" value={f.recommendedSize} onChange={(e) => set("recommendedSize", e.target.value)} />
          <TextInput label="Slots shown at once" type="number" min={1} max={10} value={String(f.maxSlots)} onChange={(e) => set("maxSlots", Number(e.target.value) || 1)} />
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 text-[12.5px] font-medium text-[#424245]">Pages</legend>
          <div className="mb-3">
            <Check label="All pages (site-wide)" checked={f.pages.includes("*")} onChange={(v) => set("pages", v ? ["*"] : ["home"])} />
          </div>
          {!f.pages.includes("*") && (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {PAGE_KEYS.map((p) => <Check key={p.value} label={p.label} checked={f.pages.includes(p.value)} onChange={() => togglePage(p.value)} />)}
            </div>
          )}
        </fieldset>
        <div className="mt-5 flex flex-wrap gap-5">
          <Check label="Exclusive (only one campaign at a time)" checked={f.exclusive} onChange={(v) => set("exclusive", v)} />
          <Check label="Active" checked={f.active} onChange={(v) => set("active", v)} />
        </div>
        {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}
        {ok && <div className="mt-4"><Notice kind="success">{ok}</Notice></div>}
        <div className="mt-5 flex gap-3">
          <Button onClick={() => {
            const r = savePlacement(initial?.id ?? null, f);
            if (!r.ok) { setErr(r.error ?? ""); return; }
            setOk("Saved."); setErr(""); setTimeout(onClose, 400);
          }}>Save placement</Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Packages                                                             */
/* ------------------------------------------------------------------ */
export function PackageAdmin() {
  useAdminSync();
  const [editing, setEditing] = useState<Package | "new" | null>(null);
  const list = listPackages();
  const placements = listPlacements();
  return (
    <>
      <PageTitle title="Advertising packages" description="Packages are configured by you. No prices are set by default; enter the rates you have agreed." action={<Button onClick={() => setEditing("new")}>New package</Button>} />
      <Card>
        {list.length === 0 ? (
          <Empty title="No packages yet" text="Create packages such as a 30-day homepage banner or a 90-day exclusive category sponsorship." />
        ) : (
          <Table head={["Package", "Price", "Duration", "Positions", "Impr. limit", "Renewable", "Available", ""]}>
            {list.map((p) => (
              <tr key={p.id}>
                <td className="px-2 py-3 font-medium">{p.name}</td>
                <td className="px-2 py-3 tabular-nums">{fmtNpr(p.price)}</td>
                <td className="px-2 py-3">{p.durationDays} days</td>
                <td className="px-2 py-3 text-[#424245]">{p.placementIds.map((id) => placements.find((x) => x.id === id)?.label).filter(Boolean).join(", ") || "Any"}</td>
                <td className="px-2 py-3">{p.impressionLimit ?? "Not listed"}</td>
                <td className="px-2 py-3">{p.renewable ? "Yes" : "No"}</td>
                <td className="px-2 py-3">{p.available ? <Pill tone="green">Yes</Pill> : <Pill tone="gray">No</Pill>}</td>
                <td className="px-2 py-3 text-right"><button type="button" onClick={() => setEditing(p)} className="font-medium text-[#1f3a93] hover:underline">Edit</button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <PackageForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PackageForm({ initial, onClose }: { initial: Package | null; onClose: () => void }) {
  const placements = listPlacements();
  const [f, setF] = useState<Omit<Package, "id">>(() => {
    const { id: _id, ...rest } = initial ?? {
      id: "",
      name: "",
      price: 0,
      durationDays: 30,
      placementIds: [],
      features: [],
      impressionLimit: null,
      renewable: true,
      available: true,
      creativeSize: "",
      startDate: null,
      endDate: null,
      exclusive: false,
      negotiable: false,
      notes: "",
    };
    void _id;
    return rest;
  });
  const [featuresText, setFeaturesText] = useState(() => (initial?.features ?? []).join("\n"));
  const [err, setErr] = useState("");
  const set = <K extends keyof Omit<Package, "id">>(k: K, v: Omit<Package, "id">[K]) => setF((p) => ({ ...p, [k]: v }));
  return (
    <div className="mt-6">
      <Card title={initial ? `Edit: ${initial.name}` : "New package"}>
        <div className="grid gap-4 md:grid-cols-3">
          <TextInput label="Package name *" value={f.name} onChange={(e) => set("name", e.target.value)} />
          <TextInput label="Price (NPR)" type="number" min={0} value={String(f.price)} onChange={(e) => set("price", Number(e.target.value) || 0)} />
          <TextInput label="Duration (days)" type="number" min={1} max={730} value={String(f.durationDays)} onChange={(e) => set("durationDays", Number(e.target.value) || 1)} />
          <TextInput label="Creative size" hint="e.g. 1600 × 400 px" value={f.creativeSize ?? ""} onChange={(e) => set("creativeSize", e.target.value)} />
          <TextInput label="Offer start date" type="date" value={f.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || null)} />
          <TextInput label="Offer end date" type="date" value={f.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || null)} />
          <TextInput label="Impression limit" hint="optional" type="number" min={1} value={f.impressionLimit ? String(f.impressionLimit) : ""} onChange={(e) => set("impressionLimit", e.target.value ? Number(e.target.value) : null)} />
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 text-[12.5px] font-medium text-[#424245]">Available positions (none selected = any)</legend>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {placements.map((p) => (
              <Check key={p.id} label={p.label} checked={f.placementIds.includes(p.id)} onChange={(v) => set("placementIds", v ? [...f.placementIds, p.id] : f.placementIds.filter((x) => x !== p.id))} />
            ))}
          </div>
        </fieldset>
        <div className="mt-5"><TextArea label="Package features" hint="one per line" value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} /></div>
        <div className="mt-5 flex flex-wrap gap-5">
          <Check label="Exclusive package" checked={Boolean(f.exclusive)} onChange={(v) => set("exclusive", v)} />
          <Check label="Price negotiable / custom" checked={Boolean(f.negotiable)} onChange={(v) => set("negotiable", v)} />
          <Check label="Renewal available" checked={f.renewable} onChange={(v) => set("renewable", v)} />
          <Check label="Available to book" checked={f.available} onChange={(v) => set("available", v)} />
        </div>
        {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}
        <div className="mt-5 flex gap-3">
          <Button onClick={() => { const r = savePackage(initial?.id ?? null, { ...f, features: featuresText.split("\n").map((s) => s.trim()).filter(Boolean) }); if (!r.ok) { setErr(r.error ?? ""); return; } onClose(); }}>Save package</Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Advertisers                                                          */
/* ------------------------------------------------------------------ */
export function AdvertiserAdmin() {
  useAdminSync();
  const [editing, setEditing] = useState<Advertiser | "new" | null>(null);
  const list = listAdvertisers();
  const campaigns = listCampaigns();
  return (
    <>
      <PageTitle title="Advertisers" description="Companies that buy advertising. Registration is managed by you; advertisers cannot create accounts yet." action={<Button onClick={() => setEditing("new")}>New advertiser</Button>} />
      <Card>
        {list.length === 0 ? (
          <Empty title="No advertisers yet" text="Add a company before creating a campaign." />
        ) : (
          <Table head={["Company", "Category", "Contact", "Campaigns", "Status", ""]}>
            {list.map((a) => (
              <tr key={a.id}>
                <td className="px-2 py-3 font-medium">{a.company}</td>
                <td className="px-2 py-3 text-[#424245]">{a.category}</td>
                <td className="px-2 py-3 text-[#424245]">{a.contactName}{a.email ? ` · ${a.email}` : ""}</td>
                <td className="px-2 py-3 tabular-nums">{campaigns.filter((c) => c.advertiserId === a.id).length}</td>
                <td className="px-2 py-3">{a.active ? <Pill tone="green">Active</Pill> : <Pill tone="gray">Inactive</Pill>}</td>
                <td className="px-2 py-3 text-right"><button type="button" onClick={() => setEditing(a)} className="font-medium text-[#1f3a93] hover:underline">Edit</button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <AdvertiserForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AdvertiserForm({ initial, onClose }: { initial: Advertiser | null; onClose: () => void }) {
  const [f, setF] = useState(() => ({
    company: initial?.company ?? "",
    category: initial?.category ?? ADVERTISER_CATEGORIES[0],
    contactName: initial?.contactName ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    notes: initial?.notes ?? "",
    active: initial?.active ?? true,
  }));
  const [err, setErr] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  return (
    <div className="mt-6">
      <Card title={initial ? `Edit: ${initial.company}` : "New advertiser"}>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Company name *" value={f.company} onChange={(e) => set("company", e.target.value)} />
          <Select label="Category" value={f.category} onChange={(e) => set("category", e.target.value)} options={ADVERTISER_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <TextInput label="Contact person" value={f.contactName} onChange={(e) => set("contactName", e.target.value)} />
          <TextInput label="Email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
          <TextInput label="Phone" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
          <TextInput label="Address" value={f.address} onChange={(e) => set("address", e.target.value)} />
        </div>
        <div className="mt-4"><TextArea label="Internal notes" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
        <div className="mt-4"><Check label="Active advertiser" checked={f.active} onChange={(v) => set("active", v)} /></div>
        {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}
        <div className="mt-5 flex gap-3">
          <Button onClick={() => { const r = saveAdvertiser(initial?.id ?? null, f); if (!r.ok) { setErr(r.error ?? ""); return; } onClose(); }}>Save advertiser</Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </Card>
    </div>
  );
}

