"use client";
// Super Admin screens for institution accounts and subscription management.
import { useState } from "react";
import Link from "@/shims/next-link";
import {
  ORG_KINDS,
  REGISTRATION_STATUS_LABEL,
  activateSubscription,
  adjustSubscriptionExpiry,
  changeSubscriptionPlan,
  computeSubscriptionStatus,
  inviteInstitutionAccount,
  listInstitutionAccounts,
  listProfileSubmissions,
  listRegistrationRequests,
  loadData,
  renewSubscription,
  reviewInstitutionSubmission,
  reviewRegistrationRequest,
  setInstitutionAccountStatus,
  setSubscriptionStatus,
  subscriptionPlans,
  subscriptionRemainingDays,
  subscriptionFor,
  updateSubscriptionPlan,
  type Result,
} from "@/lib/admin-store";
import type { InstitutionRegistrationStatus, SubscriptionPlanId } from "@/lib/admin-types";
import { Button, Card, Empty, Notice, PageTitle, Pill, Select, Table, TextArea, TextInput, fmtDateTime, useAdminSync } from "@/components/admin/ui";

const DURATION_PRESETS = [30, 90, 180, 365];

export function InstitutionAccountsAdmin() {
  useAdminSync();
  const d = loadData();
  const [institutionId, setInstitutionId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"owner" | "manager">("manager");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [invites, setInvites] = useState<{ email: string; token: string }[]>([]);
  const report = (r: Result, ok: string) => setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });

  const institutions = d.listings.filter((l) => l.kind === "college" || l.kind === "school" || l.kind === "university" || l.kind === "preschool");
  const accounts = listInstitutionAccounts();

  return (
    <>
      <PageTitle
        title="Institution accounts"
        description="Give each college, school or university its own account so the institution can maintain its profile. The Super Admin keeps verification, publication and subscription control."
        action={<Link href="/admin/registrations" className="chip">Registration requests →</Link>}
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card title="Invite an institution account">
          <div className="space-y-4">
            <Select
              label="Institution"
              value={institutionId}
              onChange={(e) => setInstitutionId(e.target.value)}
              options={[{ value: "", label: "Choose an institution" }, ...institutions.map((i) => ({ value: i.id, label: `${i.name} (${i.district || "No district"})` }))]}
            />
            <TextInput label="Official email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="principal@college.edu.np" />
            <Select
              label="Access level"
              value={role}
              onChange={(e) => setRole(e.target.value as "owner" | "manager")}
              options={[
                { value: "owner", label: "Owner (full management of the profile)" },
                { value: "manager", label: "Manager (maintains profile and gallery)" },
              ]}
            />
            <Button
              onClick={async () => {
                if (!institutionId) { report({ ok: false, error: "Choose the institution first." }, "Invitation failed."); return; }
                const res = await inviteInstitutionAccount({ institutionId, email, role });
                if (!res.ok) { report(res, "Invitation failed."); return; }
                setInvites((prev) => [{ email: res.email ?? email, token: res.token ?? "" }, ...prev]);
                setEmail("");
                report({ ok: true }, `Invitation created for ${res.email ?? email}.`);
              }}
            >
              Create invitation
            </Button>
            {invites.length > 0 && (
              <div className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                <p className="text-[12.5px] font-medium text-[#16181d]">Invitation links</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#6e7178]">Invitation valid for 48 hours. This browser preview does not send email or share accounts with another device. Test activation here only; production invitations require a server and email delivery.</p>
                <ul className="mt-3 space-y-2">
                  {invites.map((i) => (
                    <li key={i.token} className="text-[12px]">
                      <p className="font-medium text-[#16181d]">{i.email}</p>
                      <code className="mt-0.5 block break-all rounded-[6px] bg-white p-2 text-[11.5px] text-[#424245]">{i.token}</code>
                      <Link href={`/institution?token=${encodeURIComponent(i.token)}`} className="mt-1 inline-block font-medium text-[#1f3a93] hover:underline">Open activation link</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>

        <Card title={`Accounts (${accounts.length})`}>
          {accounts.length === 0 ? (
            <Empty title="No institution accounts yet" text="Invite an institution using its official email address." />
          ) : (
            <div className="overflow-x-auto">
              <Table head={["Email", "Institution", "Role", "Status", "Last sign-in", ""]}>
                {accounts.map((a) => {
                  const listing = d.listings.find((l) => l.id === a.institutionId);
                  return (
                    <tr key={a.id}>
                      <td className="px-2 py-3 font-medium">{a.email}</td>
                      <td className="px-2 py-3 text-[#424245]">{listing?.name ?? "Unknown"}</td>
                      <td className="px-2 py-3">{a.role}</td>
                      <td className="px-2 py-3"><Pill tone={a.status === "active" ? "green" : a.status === "invited" ? "amber" : a.status === "suspended" ? "red" : "gray"}>{a.status}</Pill></td>
                      <td className="px-2 py-3 text-[#6e7178]">{a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : "Never"}</td>
                      <td className="px-2 py-3 text-right">
                        {a.status === "invited" && <button type="button" onClick={() => report(setInstitutionAccountStatus(a.id, "suspended"), "Invitation cancelled.")} className="text-[12.5px] font-medium text-[#9b1c1c] hover:underline">Cancel</button>}
                        {a.status === "invited" && a.inviteToken && (
                          <Link href={`/institution?token=${encodeURIComponent(a.inviteToken)}`} className="ml-2 text-[12.5px] font-medium text-[#1f3a93] hover:underline">
                            Open invitation
                          </Link>
                        )}
                        {a.status === "active" && <button type="button" onClick={() => report(setInstitutionAccountStatus(a.id, "suspended"), "Account suspended.")} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">Suspend</button>}
                        {a.status === "suspended" && <button type="button" onClick={() => report(setInstitutionAccountStatus(a.id, "active"), "Account reactivated.")} className="text-[12.5px] font-medium text-[#1a7a45] hover:underline">Reactivate</button>}
                        {a.status !== "revoked" && <button type="button" onClick={() => report(setInstitutionAccountStatus(a.id, "revoked"), "Access revoked.")} className="ml-2 text-[12.5px] font-medium text-[#9b1c1c] hover:underline">Revoke</button>}
                      </td>
                    </tr>
                  );
                })}
              </Table>
            </div>
          )}
          <p className="mt-4 text-[12px] leading-relaxed text-[#86868b]">
            Each account can only read and edit the institution it is assigned to. Verification, publication and subscription remain Super Admin decisions.
          </p>
        </Card>
      </div>
    </>
  );
}

export function SubscriptionAdmin() {
  useAdminSync();
  const d = loadData();
  const [institutionId, setInstitutionId] = useState("");
  const [planId, setPlanId] = useState<SubscriptionPlanId>("standard");
  const [days, setDays] = useState("365");
  const [startDate, setStartDate] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [expiry, setExpiry] = useState("");
  const [filterPlan, setFilterPlan] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const report = (r: Result, ok: string) => setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  const plans = subscriptionPlans();
  const institutions = d.listings.filter((l) => l.kind === "college" || l.kind === "school" || l.kind === "university" || l.kind === "preschool");
  const today = new Date().toISOString().slice(0, 10);

  const rows = institutions.map((l) => {
    const sub = subscriptionFor(l.id);
    const status = sub ? computeSubscriptionStatus(sub) : "expired";
    return { listing: l, sub, status, remaining: subscriptionRemainingDays(sub) };
  });
  const filtered = rows.filter((r) => (!filterPlan || r.sub?.planId === filterPlan) && (!filterStatus || r.status === filterStatus));
  const counts = {
    active: rows.filter((r) => r.status === "active").length,
    expiring: rows.filter((r) => r.status === "expiring_soon").length,
    expired: rows.filter((r) => r.status === "expired").length,
    suspended: rows.filter((r) => r.status === "suspended").length,
  };
  const selected = institutionId ? rows.find((r) => r.listing.id === institutionId) : undefined;

  return (
    <>
      <PageTitle
        title="Subscriptions"
        description="Assign plans to institutions, renew periods, adjust expiry dates and keep a full record of every change. A subscription is never proof of payment: confirm payments separately."
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Active subscriptions", value: counts.active },
          { label: "Expiring soon", value: counts.expiring },
          { label: "Expired", value: counts.expired },
          { label: "Suspended", value: counts.suspended },
        ].map((s) => (
          <div key={s.label} className="rounded-[14px] border border-black/[0.08] bg-white p-4">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">{s.label}</p>
            <p className="mt-1 text-[20px] font-semibold text-[#16181d] tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <Card title="Assign or renew a subscription">
            <div className="grid gap-3">
              <Select
                label="Institution"
                value={institutionId}
                onChange={(e) => { const picked = e.target.value; setInstitutionId(picked); const r = rows.find((x) => x.listing.id === picked); setPlanId((r?.sub?.planId ?? "standard") as SubscriptionPlanId); setPrice(String(r?.sub?.priceNpr ?? "")); }}
                options={[{ value: "", label: "Choose an institution" }, ...institutions.map((i) => ({ value: i.id, label: `${i.name} (${i.district || "No district"})` }))]}
              />
              <Select
                label="Plan"
                value={planId}
                onChange={(e) => { setPlanId(e.target.value as SubscriptionPlanId); const p = plans.find((x) => x.id === e.target.value); setPrice(String(p?.priceNpr ?? "")); }}
                options={plans.filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.name} · NPR ${p.priceNpr.toLocaleString("en-US")}` }))}
              />
              <div>
                <label className="text-[12.5px] font-medium text-[#16181d]">Duration in days</label>
                <div className="mt-1 flex flex-wrap gap-2">
                  {DURATION_PRESETS.map((preset) => (
                    <button key={preset} type="button" onClick={() => setDays(String(preset))} className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${days === String(preset) ? "bg-[#1d1d1f] text-white" : "bg-[#f5f4f0] text-[#424245] hover:bg-[#eceae4]"}`}>
                      {preset}
                    </button>
                  ))}
                </div>
                <input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} className="mt-2 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
              </div>
              {!selected?.sub && <TextInput label="Start date (optional)" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} hint="Leave empty to begin today." />}
              <TextInput label="Agreed amount (NPR)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} hint="Recorded for reporting only. Confirm the bank statement separately." />
              <TextArea label="Internal note" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => {
                  if (!institutionId) { report({ ok: false, error: "Choose an institution first." }, "Nothing saved."); return; }
                  report(
                    activateSubscription({ institutionId, planId, days: Number(days), startDate: startDate || undefined, priceNpr: Number(price) || 0, notes }),
                    selected?.sub ? "Subscription renewed." : "Subscription activated.",
                  );
                }}>
                  {selected?.sub ? "Renew subscription" : "Activate subscription"}
                </Button>
                <Button variant="secondary" onClick={() => {
                  if (!institutionId) { report({ ok: false, error: "Choose an institution first." }, "Nothing changed."); return; }
                  report(renewSubscription({ institutionId, planId, days: Number(days), priceNpr: Number(price) || 0, notes }), "Subscription renewed.");
                }}>
                  Renew only
                </Button>
              </div>
              {selected?.sub && (
                <p className="rounded-[10px] bg-[#fbfbfa] p-3 text-[12.5px] leading-relaxed text-[#6e7178]">
                  Current period: {selected.sub.startDate} to {selected.sub.expiryDate} ({selected.remaining} days remaining).
                  Renewing adds the chosen days to {selected.sub.expiryDate}, so remaining days are never lost. If the period has
                  expired, a new period starts from today.
                </p>
              )}
            </div>
          </Card>

          <Card title="Manage the selected subscription">
            {!selected?.sub ? (
              <p className="text-[13px] text-[#6e7178]">Select an institution with a subscription to change its plan, expiry or status.</p>
            ) : (
              <div className="grid gap-3">
                <Select
                  label="Change plan"
                  value={selected.sub.planId}
                  onChange={(e) => report(changeSubscriptionPlan(institutionId, e.target.value as SubscriptionPlanId, notes), "Plan updated.")}
                  options={plans.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name }))}
                />
                <div>
                  <label className="text-[12.5px] font-medium text-[#16181d]">Manually set expiry date</label>
                  <div className="mt-1 flex gap-2">
                    <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white" />
                    <Button variant="secondary" onClick={() => report(adjustSubscriptionExpiry(institutionId, expiry, notes), "Expiry date updated.")}>Set</Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => report(setSubscriptionStatus(institutionId, "suspended", notes), "Subscription suspended.")}>Suspend</Button>
                  <Button variant="secondary" onClick={() => report(setSubscriptionStatus(institutionId, "active", notes), "Subscription reactivated.")}>Reactivate</Button>
                  <Button variant="danger" onClick={() => {
                    if (window.confirm("Cancel this institution's subscription? The change is recorded in its history.")) {
                      report(setSubscriptionStatus(institutionId, "cancelled", notes), "Subscription cancelled.");
                    }
                  }}>Cancel</Button>
                </div>
                <p className="text-[12px] text-[#86868b]">Today is {today}.</p>
              </div>
            )}
          </Card>
        </div>

        <Card title="Institution subscriptions">
          <div className="mb-4 grid gap-3 md:grid-cols-2">
            <Select label="Filter by plan" value={filterPlan} onChange={(e) => setFilterPlan(e.target.value)} options={[{ value: "", label: "All plans" }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} />
            <Select label="Filter by status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "expiring_soon", label: "Expiring soon" }, { value: "expired", label: "Expired" }, { value: "suspended", label: "Suspended" }, { value: "cancelled", label: "Cancelled" }]} />
          </div>
          {filtered.length === 0 ? (
            <Empty title="No institutions match" text="Change the filters or assign a subscription." />
          ) : (
            <div className="overflow-x-auto">
              <Table head={["Institution", "Plan", "Status", "Expiry", "Days left", ""]}>
                {filtered.map((r) => {
                  const plan = r.sub ? plans.find((p) => p.id === r.sub?.planId) : undefined;
                  return (
                  <tr key={r.listing.id}>
                    <td className="px-2 py-3 font-medium">{r.listing.name}</td>
                    <td className="px-2 py-3">{plan?.name ?? (r.sub ? r.sub.planId : "None")}</td>
                    <td className="px-2 py-3"><Pill tone={r.status === "active" ? "green" : r.status === "expiring_soon" ? "amber" : r.status === "expired" || r.status === "cancelled" ? "red" : "gray"}>{r.status.replace(/_/g, " ")}</Pill></td>
                    <td className="px-2 py-3 text-[#6e7178]">{r.sub?.expiryDate ?? "Not subscribed"}</td>
                    <td className="px-2 py-3 tabular-nums text-[#6e7178]">{r.remaining}</td>
                    <td className="px-2 py-3 text-right">
                      <button type="button" onClick={() => { setInstitutionId(r.listing.id); setPlanId((r.sub?.planId ?? "standard") as SubscriptionPlanId); setPrice(String(r.sub?.priceNpr ?? "")); }} className="font-medium text-[#1f3a93] hover:underline">Manage</button>
                    </td>
                  </tr>
                  );
                })}
              </Table>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Plan benefits and limits">
          <div className="space-y-5">
            {plans.map((plan) => (
              <PlanEditor key={plan.id} plan={plan} onSaved={(message) => report({ ok: true }, message)} />
            ))}
          </div>
        </Card>
        <Card title="Recent subscription activity">
          {d.subscriptionHistory.length === 0 ? (
            <p className="text-[13px] text-[#6e7178]">No subscription changes recorded yet.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {d.subscriptionHistory.slice(0, 12).map((h) => {
                const listing = d.listings.find((l) => l.id === h.institutionId);
                return (
                  <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[13px]">
                    <span className="min-w-0 flex-1"><span className="font-medium capitalize text-[#16181d]">{h.action.replace(/_/g, " ")}</span> <span className="text-[#6e7178]">{listing?.name ?? h.institutionId} · {h.toPlanId} · {h.days} days</span></span>
                    <span className="shrink-0 text-[11.5px] text-[#86868b]">{h.actor} · {fmtDateTime(h.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function PlanEditor({ plan, onSaved }: { plan: ReturnType<typeof subscriptionPlans>[number]; onSaved: (ok: string) => void }) {
  const [name, setName] = useState(plan.name);
  const [description, setDescription] = useState(plan.description);
  const [benefits, setBenefits] = useState(plan.benefits.join("\n"));
  const [price, setPrice] = useState(String(plan.priceNpr));
  const [gallery, setGallery] = useState(String(plan.limits.galleryPhotos));
  const [featured, setFeatured] = useState(plan.limits.featuredPlacement);
  const [priority, setPriority] = useState(plan.limits.priorityVisibility);
  const [promo, setPromo] = useState(String(plan.limits.promotionalPlacements));
  const [active, setActive] = useState<boolean>(plan.active);

  return (
    <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
      <div className="grid gap-3 md:grid-cols-2">
        <TextInput label="Plan name" value={name} onChange={(e) => setName(e.target.value)} />
        <TextInput label="Price (NPR)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <div className="mt-3">
        <TextArea label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="mt-3">
        <TextArea label="Included benefits (one per line)" rows={4} value={benefits} onChange={(e) => setBenefits(e.target.value)} />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <TextInput label="Gallery photos allowed" type="number" value={gallery} onChange={(e) => setGallery(e.target.value)} />
        <TextInput label="Promotional placements" type="number" value={promo} onChange={(e) => setPromo(e.target.value)} />
        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2 text-[13px] text-[#424245]"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#1f3a93]" />Featured placement</label>
          <label className="flex items-center gap-2 text-[13px] text-[#424245]"><input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} className="accent-[#1f3a93]" />Priority visibility</label>
          <label className="flex items-center gap-2 text-[13px] text-[#424245]"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#1f3a93]" />Plan available</label>
        </div>
      </div>
      <div className="mt-3">
        <Button variant="secondary" onClick={() => {
          const r = updateSubscriptionPlan(plan.id, {
            name,
            description,
            benefits: benefits.split("\n"),
            priceNpr: Number(price) || 0,
            galleryPhotos: Number(gallery) || 0,
            featuredPlacement: featured,
            priorityVisibility: priority,
            promotionalPlacements: Number(promo) || 0,
            active,
          });
          if (r.ok) onSaved(`${plan.name} plan updated.`);
        }}>
          Save plan
        </Button>
      </div>
    </div>
  );
}

export function ProfileSubmissionsAdmin() {
  useAdminSync();
  const d = loadData();
  const [status, setStatus] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const rows = listProfileSubmissions(status ? (status as "pending" | "approved" | "changes_requested") : undefined);

  return (
    <>
      <PageTitle
        title="Institution submissions"
        description="Profile changes submitted by institution accounts. Approving publishes the submitted values on the public profile."
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Card>
        <div className="mb-4 max-w-xs">
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: "All submissions" }, { value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "changes_requested", label: "Changes requested" }]} />
        </div>
        {rows.length === 0 ? (
          <Empty title="No submissions" text="Institution account changes appear here for approval." />
        ) : (
          <ul className="space-y-4">
            {rows.map((s) => {
              const listing = d.listings.find((l) => l.id === s.institutionId);
              return (
                <li key={s.id} className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[#16181d]">{listing?.name ?? s.institutionId}</p>
                    <Pill tone={s.status === "approved" ? "green" : s.status === "changes_requested" ? "amber" : "blue"}>{s.status.replace(/_/g, " ")}</Pill>
                  </div>
                  <p className="mt-1 text-[12px] text-[#6e7178]">Submitted by {s.submittedBy} on {fmtDateTime(s.submittedAt)}</p>
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-white p-3 text-[12px] text-[#424245]">{JSON.stringify(s.changes, null, 2)}</pre>
                  {s.status === "pending" ? (
                    <div className="mt-3 grid gap-2">
                      <TextArea label="Note to the institution" rows={2} value={notes[s.id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <div className="flex flex-wrap gap-2">
                        <Button onClick={() => { const r = reviewInstitutionSubmission(s.id, "approved", notes[s.id] ?? ""); setMsg(r.ok ? { kind: "success", text: "Submission approved and published." } : { kind: "error", text: r.error ?? "Could not approve." }); }}>Approve and publish</Button>
                        <Button variant="secondary" onClick={() => { const r = reviewInstitutionSubmission(s.id, "changes_requested", notes[s.id] ?? ""); setMsg(r.ok ? { kind: "success", text: "Changes requested. The institution can see your note." } : { kind: "error", text: r.error ?? "Could not send." }); }}>Request changes</Button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-[12.5px] text-[#424245]">Reviewed by {s.reviewedBy ?? "administrator"}{s.adminNote ? `: ${s.adminNote}` : ""}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

const REG_STATUS_TONE: Record<InstitutionRegistrationStatus, "gray" | "blue" | "amber" | "green" | "red"> = {
  draft: "gray",
  submitted: "blue",
  under_review: "amber",
  more_info_required: "amber",
  approved: "green",
  rejected: "red",
  suspended: "red",
};

export function RegistrationRequestsAdmin() {
  useAdminSync();
  const d = loadData();
  const [statusFilter, setStatusFilter] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const rows = listRegistrationRequests(statusFilter ? (statusFilter as InstitutionRegistrationStatus) : undefined);
  const report = (r: Result, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action could not be completed." });

  return (
    <>
      <PageTitle
        title="Registration requests"
        description="Review self-service school, college and university registration and claim requests. Approving activates the representative's account; it never awards a verification badge automatically."
        action={<Link href="/admin/institutions" className="chip">← Institution accounts</Link>}
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Card>
        <div className="mb-4 max-w-xs">
          <Select
            label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All requests" },
              ...(Object.entries(REGISTRATION_STATUS_LABEL) as [InstitutionRegistrationStatus, string][]).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <Empty title="No registration requests" text="Applications submitted from /register-institution appear here for review." />
        ) : (
          <ul className="space-y-4">
            {rows.map((req) => {
              const candidates = d.listings.filter((l) => l.kind === req.kind && l.status !== "archived");
              const chosenTarget = targets[req.id] ?? req.targetListingId ?? "";
              const possibleDup =
                req.requestMode === "new_listing"
                  ? candidates.find((l) => l.name.trim().toLowerCase() === req.institutionName.trim().toLowerCase())
                  : undefined;
              const existingOwner = chosenTarget
                ? (d.institutionAccounts ?? []).find((a) => a.institutionId === chosenTarget && a.status === "active")
                : undefined;

              return (
                <li key={req.id} className="rounded-[16px] border border-black/[0.08] bg-[#fbfbfa] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11.5px] font-mono text-[#6e7178]">{req.id}</p>
                      <h3 className="text-[15.5px] font-semibold text-[#16181d]">{req.institutionName}</h3>
                      <p className="text-[12.5px] text-[#6e7178]">
                        {ORG_KINDS[req.kind]} · {req.requestMode === "claim_existing" ? "Claim existing listing" : "New listing request"} ·{" "}
                        {[req.locality, req.district, req.province].filter(Boolean).join(", ") || "No location"}
                      </p>
                    </div>
                    <Pill tone={REG_STATUS_TONE[req.status]}>{REGISTRATION_STATUS_LABEL[req.status]}</Pill>
                  </div>

                  {possibleDup && (
                    <Notice kind="warn">
                      Potential duplicate found in {ORG_KINDS[req.kind]}s: <strong>{possibleDup.name}</strong> ({possibleDup.district || "No district"}). You can link this request to that existing record below instead of creating a duplicate.
                    </Notice>
                  )}
                  {existingOwner && req.status !== "approved" && (
                    <Notice kind="warn">
                      Selected target listing already has an active representative ({existingOwner.email}). Confirm authority before approving.
                    </Notice>
                  )}

                  <dl className="grid gap-2 rounded-[12px] border border-black/[0.06] bg-white p-3.5 text-[12.5px] sm:grid-cols-2">
                    <div><dt className="text-[#6e7178]">Representative</dt><dd className="font-medium">{req.repName} ({req.repDesignation})</dd></div>
                    <div><dt className="text-[#6e7178]">Representative email &amp; phone</dt><dd className="font-medium">{req.repEmail}{req.repPhone ? ` · ${req.repPhone}` : ""}</dd></div>
                    <div><dt className="text-[#6e7178]">Official contact</dt><dd className="font-medium">{req.officialEmail || "Not provided"}{req.phone ? ` · ${req.phone}` : ""}</dd></div>
                    <div><dt className="text-[#6e7178]">Website</dt><dd className="font-medium break-all">{req.website || "Not provided"}</dd></div>
                    <div className="sm:col-span-2">
                      <dt className="text-[#6e7178]">Authorization evidence</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-[#16181d]">{req.evidenceSummary || "No text note"}</dd>
                      {req.evidenceDocDataUrl && (
                        <a
                          href={req.evidenceDocDataUrl}
                          download={req.evidenceDocName || `${req.id}-evidence`}
                          className="mt-1 inline-block font-medium text-[#1f3a93] hover:underline"
                        >
                          Inspect attached document ({req.evidenceDocName || "evidence file"}) ↗
                        </a>
                      )}
                    </div>
                  </dl>

                  {req.status !== "draft" && (
                    <div className="grid gap-3 pt-1 md:grid-cols-2">
                      <Select
                        label="Assign to SARAS institution record"
                        value={chosenTarget}
                        onChange={(e) => setTargets((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        options={[
                          { value: "", label: "Create new draft unverified listing on approval" },
                          ...candidates.map((c) => ({ value: c.id, label: `${c.name} (${c.district || "No district"})` })),
                        ]}
                      />
                      <TextInput
                        label="Review note / reason (required for More Info or Reject)"
                        value={notes[req.id] ?? req.adminNote}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {req.status === "submitted" && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          report(
                            reviewRegistrationRequest(req.id, "under_review", { note: notes[req.id] }),
                            `Marked ${req.id} under review.`,
                          )
                        }
                      >
                        Mark under review
                      </Button>
                    )}
                    {(req.status === "submitted" || req.status === "under_review") && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          report(
                            reviewRegistrationRequest(req.id, "more_info_required", { note: notes[req.id] }),
                            `Requested additional information for ${req.id}.`,
                          )
                        }
                      >
                        Request more information
                      </Button>
                    )}
                    {req.status !== "approved" && req.status !== "draft" && (
                      <Button
                        onClick={() =>
                          report(
                            reviewRegistrationRequest(req.id, "approved", {
                              note: notes[req.id],
                              targetListingId: chosenTarget || null,
                            }),
                            `Approved ${req.institutionName}. Representative account is active; verification remains unverified until audited.`,
                          )
                        }
                      >
                        Approve account
                      </Button>
                    )}
                    {req.status !== "rejected" && req.status !== "approved" && (
                      <Button
                        variant="danger"
                        onClick={() =>
                          report(
                            reviewRegistrationRequest(req.id, "rejected", { note: notes[req.id] }),
                            `Rejected ${req.id}.`,
                          )
                        }
                      >
                        Reject
                      </Button>
                    )}
                    {req.status === "approved" && (
                      <Button
                        variant="danger"
                        onClick={() =>
                          report(
                            reviewRegistrationRequest(req.id, "suspended", { note: notes[req.id] || "Suspended by administrator" }),
                            `Suspended registration and linked account for ${req.institutionName}.`,
                          )
                        }
                      >
                        Suspend access
                      </Button>
                    )}
                  </div>

                  {req.history.length > 0 && (
                    <details className="pt-1 text-[12px] text-[#6e7178]">
                      <summary className="cursor-pointer font-medium text-[#424245]">Action history ({req.history.length})</summary>
                      <ul className="mt-2 space-y-1 pl-2">
                        {req.history.map((h, i) => (
                          <li key={i}>
                            <strong>{REGISTRATION_STATUS_LABEL[h.status]}</strong> · {h.note} ({h.actor} · {fmtDateTime(h.at)})
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
