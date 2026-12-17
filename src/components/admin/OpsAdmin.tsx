"use client";
// Dashboard, locations, categories, enquiries (inbox), audit log and settings.
import { useMemo, useState } from "react";
import Link from "@/shims/next-link";
import { LOCALITY_TYPES, PROVINCES } from "@/lib/nepal";
import {
  LIMITS,
  ORG_KINDS,
  VERIFICATION_LABEL,
  addLocality,
  businessReport,
  campaignAnalytics,
  changePassword,
  deleteEnquiry,
  exportAdminBackup,
  isJobLive,
  listListings,
  listingIsVerified,
  listPlacements,
  loadData,
  lockoutState,
  removeLocality,
  setCategories,
  setSettings,
  todayStr,
  updateEnquiry,
  campaignStatus,
  type Enquiry,
} from "@/lib/admin-store";
import { Button, Card, Empty, Notice, PageTitle, Pill, Select, Stat, Table, TextArea, TextInput, fmtDateTime, fmtNpr, useAdminSync } from "@/components/admin/ui";
import { ADVERTISER_CATEGORIES } from "@/components/admin/AdsAdmin";

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */
export function Dashboard() {
  useAdminSync();
  const d = loadData();
  const today = todayStr();
  const a = campaignAnalytics();
  const rep = businessReport();
  const byKind = (k: string) => d.listings.filter((l) => l.kind === k).length;
  const verified = d.listings.filter((l) => listingIsVerified(l, today)).length;
  const unverified = d.listings.filter((l) => l.verification.status === "unverified").length;
  const pendingVerify = d.listings.filter((l) => l.verification.status === "pending").length;
  const published = d.listings.filter((l) => l.status === "published").length;
  const featured = d.listings.filter((l) => l.featured).length;
  const liveJobs = d.jobs.filter((j) => isJobLive(j, today) && !j.isSample).length;
  const previewJobs = d.jobs.filter((j) => isJobLive(j, today) && j.isSample).length;
  const pendingJobs = d.jobs.filter((j) => j.review === "pending").length;
  const newEnquiries = d.enquiries.filter((e) => e.status === "new").length;
  const unreviewedNotes = d.studyNotes.filter((n) => n.reviewStatus !== "reviewed").length;

  const notes: { tone: "amber" | "red" | "blue"; text: string; href: string }[] = [];
  if (a.pendingApproval > 0) notes.push({ tone: "amber", text: `${a.pendingApproval} campaign(s) waiting for approval`, href: "/admin/advertising" });
  if (a.pendingPayment > 0) notes.push({ tone: "amber", text: `${a.pendingPayment} approved paid campaign(s) awaiting payment confirmation`, href: "/admin/advertising/payments" });
  if (pendingVerify > 0) notes.push({ tone: "amber", text: `${pendingVerify} organization(s) pending review`, href: "/admin/organizations" });
  if (unverified > 0) notes.push({ tone: "blue", text: `${unverified} organization(s) are currently unverified`, href: "/admin/organizations" });
  if (pendingJobs > 0) notes.push({ tone: "amber", text: `${pendingJobs} job(s) waiting for review`, href: "/admin/jobs" });
  if (newEnquiries > 0) notes.push({ tone: "blue", text: `${newEnquiries} new enquiry(ies)`, href: "/admin/enquiries" });
  d.listings.forEach((l) => {
    if (l.verification.expiresAt && l.verification.expiresAt < today) notes.push({ tone: "red", text: `Verification expired: ${l.name}`, href: `/admin/organizations/${l.id}` });
  });
  d.campaigns.forEach((c) => {
    const s = campaignStatus(c, today);
    if (s === "active") {
      const days = Math.round((new Date(c.endDate).getTime() - new Date(today).getTime()) / 86400000);
      if (days <= 7) notes.push({ tone: "blue", text: `${c.name} ends in ${days} day(s)`, href: `/admin/advertising/campaigns/${c.id}` });
    }
  });

  return (
    <>
      <PageTitle title="Dashboard" description="Live counts from the records in this console. Nothing on this page is estimated or sample data." />
      <div className="mb-5">
        <Notice kind="warn">
          <strong>Prototype environment:</strong> This console currently stores records and sessions in browser storage. It is <strong>not</strong> a production backend — see <code>docs/LAUNCH-READINESS-AND-COSTS.md</code> for required server-side migration before launch.
        </Notice>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Organizations" value={d.listings.length} hint={`${published} published · measured`} />
        <Stat label="Verified / Unverified" value={`${verified} / ${unverified}`} hint={`${pendingVerify} pending review`} />
        <Stat label="Schools & preschools" value={byKind("school") + byKind("preschool")} hint={`${byKind("college")} colleges`} />
        <Stat label="Universities & consult." value={`${byKind("university")} / ${byKind("consultancy")}`} hint={`${byKind("employer")} employers`} />
        <Stat label="Degrees & programmes" value={`${d.degrees.length} / ${d.programs.length}`} hint={`${d.disciplines.length} disciplines`} />
        <Stat label="Notes & papers" value={`${d.studyNotes.length} / ${d.examPapers.length}`} hint={`${unreviewedNotes} notes awaiting review`} />
        <Stat label="Scholarships & exams" value={`${d.scholarships.length} / ${d.exams.length}`} hint={`${d.shortCourses.length} short courses`} />
        <Stat label="Live jobs" value={liveJobs} hint={`${previewJobs} preview · ${pendingJobs} pending · ${featured} featured orgs`} />
        <Stat label="Active campaigns" value={a.active} hint={`${a.pendingApproval} approval · ${a.pendingPayment} payment`} />
        <Stat label="Available ad slots" value={`${rep.availableSlots} / ${rep.totalSlots}`} hint={`${rep.activeReservations} active reservation(s)`} />
        <Stat label="Confirmed revenue" value={fmtNpr(a.revenue)} hint={`Outstanding: ${fmtNpr(a.pendingRevenue)}`} />
        <Stat label="New enquiries" value={newEnquiries} hint={`${d.enquiries.length} total · measured`} />
        <Stat label="Impressions" value={a.impressions.toLocaleString("en-US")} hint="Measured" />
        <Stat label="Clicks" value={a.clicks.toLocaleString("en-US")} hint={`CTR ${a.ctr.toFixed(2)}%`} />
        <Stat label="Advertisers" value={rep.advertisersTotal} hint={`${rep.advertisersActive} active`} />
        <Stat label="Subscriptions" value="Not built" hint="Deferred to Phase 4" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Notifications">
          {notes.length === 0 ? (
            <p className="text-[13.5px] text-[#6e7178]">Nothing needs attention.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {notes.slice(0, 12).map((n, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="flex items-center gap-2"><Pill tone={n.tone}>•</Pill>{n.text}</span>
                  <Link href={n.href} className="shrink-0 font-medium text-[#1f3a93] hover:underline">Open</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Quick actions">
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/organizations/new" className="chip">New organization</Link>
            <Link href="/admin/jobs/new" className="chip">New job</Link>
            <Link href="/admin/advertising/campaigns/new" className="chip">New campaign</Link>
            <Link href="/admin/advertising/advertisers" className="chip">Advertisers</Link>
            <Link href="/admin/locations" className="chip">Locations</Link>
            <Link href="/admin/audit" className="chip">Audit log</Link>
          </div>
          <p className="mt-5 text-[12.5px] text-[#86868b]">Placements configured: {listPlacements().filter((p) => p.active).length} active. Organizations listed without verification are shown as “Unverified”.</p>
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Locations                                                            */
/* ------------------------------------------------------------------ */
export function LocationsAdmin() {
  const version = useAdminSync();
  const d = loadData();
  const [district, setDistrict] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<string>(LOCALITY_TYPES[2]);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [filter, setFilter] = useState("");

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of listListings()) if (l.district) m.set(l.district, (m.get(l.district) ?? 0) + 1);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  return (
    <>
      <PageTitle title="Locations" description="Nepal's 7 provinces and 77 districts are built in. Add municipalities, rural municipalities and localities below. Only add places you have confirmed." />
      {msg && <div className="mb-5"><Notice kind={msg.kind === "error" ? "error" : "success"}>{msg.text}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card title="Add a locality">
          <div className="grid gap-4">
            <Select label="District" value={district} onChange={(e) => setDistrict(e.target.value)} options={[{ value: "", label: "Choose a district" }, ...PROVINCES.flatMap((p) => p.districts.map((x) => ({ value: x, label: `${x} (${p.name.replace(" Province", "")})` })))]} />
            <TextInput label="Locality name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kathmandu Metropolitan City" />
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value)} options={LOCALITY_TYPES.map((t) => ({ value: t, label: t }))} />
            <div><Button onClick={() => {
              const r = addLocality(district, name, type);
              setMsg(r.ok ? { kind: "success", text: "Locality added." } : { kind: "error", text: r.error ?? "" });
              if (r.ok) setName("");
            }}>Add locality</Button></div>
          </div>
        </Card>
        <Card title="Provinces and districts" action={<input aria-label="Filter districts" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]" />}>
          <div className="max-h-[520px] space-y-5 overflow-y-auto pr-1">
            {PROVINCES.map((p) => (
              <div key={p.slug}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">{p.name} · {p.districts.length} districts</p>
                <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-2">
                  {p.districts.filter((x) => !filter || x.toLowerCase().includes(filter.toLowerCase())).map((x) => (
                    <li key={x} className="flex justify-between">
                      <span>{x}</span>
                      <span className="text-[#86868b] tabular-nums">{counts.get(x) ?? 0} listed</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="mt-5">
        <Card title={`Localities (${d.localities.length})`}>
          {d.localities.length === 0 ? (
            <Empty title="No localities added" text="Add municipalities and wards you have confirmed. They appear in organization forms and the location finder." />
          ) : (
            <Table head={["Locality", "Type", "District", ""]}>
              {d.localities.map((l) => (
                <tr key={`${l.district}-${l.name}`}>
                  <td className="px-2 py-2.5 font-medium">{l.name}</td>
                  <td className="px-2 py-2.5 text-[#424245]">{l.type}</td>
                  <td className="px-2 py-2.5 text-[#424245]">{l.district}</td>
                  <td className="px-2 py-2.5 text-right"><button type="button" className="font-medium text-[#9b1c1c] hover:underline" onClick={() => { const r = removeLocality(l.district, l.name); setMsg(r.ok ? { kind: "success", text: "Locality removed." } : { kind: "error", text: r.error ?? "Could not remove." }); }}>Remove</button></td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Categories                                                           */
/* ------------------------------------------------------------------ */
export function CategoriesAdmin() {
  const d = loadData();
  const [org, setOrg] = useState(d.categories.org.join("\n"));
  const [job, setJob] = useState(d.categories.job.join("\n"));
  const [adv, setAdv] = useState(ADVERTISER_CATEGORIES.join("\n"));
  const [msg, setMsg] = useState("");
  return (
    <>
      <PageTitle title="Categories" description="Categories used in organization profiles and job listings. Removing a category does not change records that already use it." />
      {msg && <div className="mb-5"><Notice kind="success">{msg}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Organization categories">
          <TextArea label="One per line" value={org} onChange={(e) => setOrg(e.target.value)} />
          <div className="mt-4"><Button onClick={() => { const r = setCategories("org", org.split("\n")); setMsg(r.ok ? "Organization categories saved." : (r.error ?? "Could not save.")); }}>Save</Button></div>
        </Card>
        <Card title="Job categories">
          <TextArea label="One per line" value={job} onChange={(e) => setJob(e.target.value)} />
          <div className="mt-4"><Button onClick={() => { const r = setCategories("job", job.split("\n")); setMsg(r.ok ? "Job categories saved." : (r.error ?? "Could not save.")); }}>Save</Button></div>
        </Card>
        <Card title="Advertiser categories" className="lg:col-span-2">
          <p className="mb-3 text-[12.5px] text-[#86868b]">Used when creating advertisers. Shown for reference; edit in the source list when developing.</p>
          <TextArea label="Reference list" value={adv} readOnly onChange={(e) => setAdv(e.target.value)} />
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Enquiries (inbox)                                                    */
/* ------------------------------------------------------------------ */
export function EnquiriesAdmin() {
  const [items, setItems] = useState<Enquiry[]>(() => loadData().enquiries);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const refresh = () => setItems([...loadData().enquiries]);
  const list = items.filter((e) => !filter || e.status === filter);
  const sel = items.find((e) => e.id === open);
  return (
    <>
      <PageTitle title="Enquiries" description="Messages from the contact and enquiry forms. Personal details are shown only here, never on the public site." />
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card title={`Inbox (${items.length})`} action={
          <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]">
            <option value="">All</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="archived">Archived</option>
          </select>
        }>
          {list.length === 0 ? <Empty title="No enquiries" text="Messages sent through the contact form appear here." /> : (
            <ul className="divide-y divide-black/[0.06]">
              {list.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => setOpen(e.id)} className={`flex w-full flex-col gap-1 py-3 text-left ${open === e.id ? "text-[#1f3a93]" : ""}`}>
                    <span className="flex items-center justify-between gap-3 text-[14px] font-medium">{e.subject || "Enquiry"}<Pill tone={e.status === "new" ? "amber" : e.status === "resolved" ? "green" : "gray"}>{e.status.replace("_", " ")}</Pill></span>
                    <span className="text-[12.5px] text-[#6e7178]">{e.name} · {fmtDateTime(e.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Enquiry">
          {!sel ? <p className="text-[13.5px] text-[#6e7178]">Select an enquiry to read it.</p> : (
            <EnquiryDetail key={sel.id} enquiry={sel} onSaved={refresh} onDeleted={() => { setOpen(null); refresh(); }} />
          )}
        </Card>
      </div>
    </>
  );
}

function EnquiryDetail({ enquiry, onSaved, onDeleted }: { enquiry: Enquiry; onSaved: () => void; onDeleted: () => void }) {
  const [status, setStatus] = useState<Enquiry["status"]>(enquiry.status);
  const [note, setNote] = useState(enquiry.adminNote);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  return (
    <div className="space-y-4 text-[13.5px]">
      <p><span className="text-[#6e7178]">From:</span> {enquiry.name} · {enquiry.email}{enquiry.phone ? ` · ${enquiry.phone}` : ""}</p>
      <p><span className="text-[#6e7178]">Subject:</span> {enquiry.subject || "—"}{enquiry.organizationName ? ` · Org: ${enquiry.organizationName}` : ""}</p>
      {enquiry.consentAt && <p className="text-[12px] text-[#1a7a45]">Privacy consent recorded: {fmtDateTime(enquiry.consentAt)}</p>}
      <p className="whitespace-pre-line rounded-[12px] bg-[#fbfbfa] p-3 leading-relaxed">{enquiry.message}</p>
      <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as Enquiry["status"])} options={[{ value: "new", label: "New" }, { value: "in_progress", label: "In progress" }, { value: "resolved", label: "Resolved" }, { value: "archived", label: "Archived" }]} />
      <TextArea label="Internal note" value={note} onChange={(e) => setNote(e.target.value)} />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => {
          const r = updateEnquiry(enquiry.id, { status, adminNote: note.trim() });
          setMsg(r.ok ? { kind: "success", text: "Saved." } : { kind: "error", text: r.error ?? "Could not save." });
          if (r.ok) onSaved();
        }}>Save</Button>
        <a href={`mailto:${enquiry.email}`} className="btn btn-secondary">Reply by email</a>
        <Button variant="danger" onClick={() => {
          if (!window.confirm("Permanently delete this enquiry? Use this for privacy-deletion requests or data retention cleanup.")) return;
          const r = deleteEnquiry(enquiry.id);
          if (r.ok) onDeleted();
          else setMsg({ kind: "error", text: r.error ?? "Could not delete." });
        }}>Delete</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Audit log                                                            */
/* ------------------------------------------------------------------ */
export function AuditAdmin() {
  const [q, setQ] = useState("");
  const rows = loadData().audit.filter((a) => !q || `${a.action} ${a.entity} ${a.summary} ${a.actor}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageTitle title="Audit log" description="Every change made in this console, with the time and the signed-in administrator. Passwords and tokens are never recorded." />
      <Card action={<input aria-label="Search audit log" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]" />}>
        {rows.length === 0 ? <Empty title="No entries" text="Actions you take will be recorded here." /> : (
          <Table head={["When", "Who", "Action", "Entity", "Summary"]}>
            {rows.slice(0, 300).map((a, i) => (
              <tr key={i}>
                <td className="px-2 py-2.5 whitespace-nowrap text-[#424245]">{fmtDateTime(a.at)}</td>
                <td className="px-2 py-2.5 text-[#424245]">{a.actor}</td>
                <td className="px-2 py-2.5 font-mono text-[12px]">{a.action}</td>
                <td className="px-2 py-2.5 text-[#424245]">{a.entity}</td>
                <td className="px-2 py-2.5">{a.summary}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Settings                                                             */
/* ------------------------------------------------------------------ */
export function SettingsAdmin() {
  const d = loadData();
  const [vals, setVals] = useState({
    seo_home_title: d.settings.seo_home_title ?? "",
    seo_home_description: d.settings.seo_home_description ?? "",
    contact_email: d.settings.contact_email ?? "",
    contact_phone: d.settings.contact_phone ?? "",
    contact_address: d.settings.contact_address ?? "",
    social_facebook: d.settings.social_facebook ?? "",
    social_instagram: d.settings.social_instagram ?? "",
    social_linkedin: d.settings.social_linkedin ?? "",
  });
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const lock = lockoutState();
  const storageBytes = (() => {
    try {
      return new Blob([localStorage.getItem("saras:admin:data:v1") ?? ""]).size;
    } catch {
      return 0;
    }
  })();

  const saveSite = () => {
    const clean = Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v.trim()]));
    if (clean.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.contact_email)) { setMsg({ kind: "error", text: "Contact email is not valid." }); return; }
    for (const key of ["social_facebook", "social_instagram", "social_linkedin"] as const) {
      if (clean[key] && !/^https:\/\//i.test(clean[key])) {
        setMsg({ kind: "error", text: "Social profile links must start with https://." });
        return;
      }
    }
    const r = setSettings(clean);
    setMsg(r.ok ? { kind: "success", text: "Website settings saved and published." } : { kind: "error", text: r.error ?? "Could not save settings." });
  };

  return (
    <>
      <PageTitle title="Settings" description="Website identity, search metadata and the Super Admin password." />
      {msg && <div className="mb-5"><Notice kind={msg.kind === "error" ? "error" : "success"}>{msg.text}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Search metadata and contact">
          <div className="grid gap-4">
            <TextInput label="Homepage SEO title" value={vals.seo_home_title} onChange={(e) => setVals({ ...vals, seo_home_title: e.target.value })} hint="under 60 characters" />
            <TextArea label="Homepage meta description" value={vals.seo_home_description} onChange={(e) => setVals({ ...vals, seo_home_description: e.target.value })} hint="145–165 characters" />
            <TextInput label="Contact email" type="email" value={vals.contact_email} onChange={(e) => setVals({ ...vals, contact_email: e.target.value })} />
            <TextInput label="Contact phone" value={vals.contact_phone} onChange={(e) => setVals({ ...vals, contact_phone: e.target.value })} />
            <TextInput label="Office address" value={vals.contact_address} onChange={(e) => setVals({ ...vals, contact_address: e.target.value })} />
            <TextInput label="Facebook URL" hint="optional, https://" value={vals.social_facebook} onChange={(e) => setVals({ ...vals, social_facebook: e.target.value })} />
            <TextInput label="Instagram URL" hint="optional, https://" value={vals.social_instagram} onChange={(e) => setVals({ ...vals, social_instagram: e.target.value })} />
            <TextInput label="LinkedIn URL" hint="optional, https://" value={vals.social_linkedin} onChange={(e) => setVals({ ...vals, social_linkedin: e.target.value })} />
            <div><Button onClick={saveSite}>Save website settings</Button></div>
          </div>
        </Card>
        <Card title="Super Admin password">
          <form className="grid gap-4" onSubmit={async (e) => {
            e.preventDefault();
            if (next !== next2) { setMsg({ kind: "error", text: "New passwords do not match." }); return; }
            const r = await changePassword(cur, next);
            setMsg(r.ok ? { kind: "success", text: "Password changed." } : { kind: "error", text: r.error ?? "Could not change password." });
            if (r.ok) { setCur(""); setNext(""); setNext2(""); }
          }}>
            <TextInput label="Current password" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
            <TextInput label="New password" type="password" autoComplete="new-password" hint="12+ characters" value={next} onChange={(e) => setNext(e.target.value)} />
            <TextInput label="Repeat new password" type="password" autoComplete="new-password" value={next2} onChange={(e) => setNext2(e.target.value)} />
            <div><Button type="submit">Change password</Button></div>
          </form>
          <p className="mt-4 text-[12px] text-[#86868b]">Failed sign-ins: {lock.failed}. {lock.lockedUntil > Date.now() ? `Locked until ${fmtDateTime(new Date(lock.lockedUntil).toISOString())}.` : "Not locked."}</p>
        </Card>
        <Card title="Storage and limits" className="lg:col-span-2">
          <dl className="grid gap-3 text-[13.5px] md:grid-cols-3">
            <div><dt className="text-[#6e7178]">Admin data stored in this browser</dt><dd className="font-medium">{(storageBytes / 1024).toFixed(0)} KB (measured)</dd></div>
            <div><dt className="text-[#6e7178]">Image limits</dt><dd className="font-medium">Ad {Math.round(LIMITS.creativeBytes / 1024)} KB · photo {Math.round(LIMITS.imageBytes / 1024)} KB · logo {Math.round(LIMITS.logoBytes / 1024)} KB</dd></div>
            <div><dt className="text-[#6e7178]">Organization types</dt><dd className="font-medium">{Object.keys(ORG_KINDS).length} · Verification states {Object.keys(VERIFICATION_LABEL).length}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                const blob = new Blob([exportAdminBackup({ includePersonalData: false })], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `saras-catalogue-${todayStr()}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setMsg({ kind: "success", text: "Catalogue backup downloaded (credentials, enquiries and payment proofs excluded)." });
              }}
            >
              Export catalogue (no PII)
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const blob = new Blob([exportAdminBackup({ includePersonalData: true })], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `saras-full-backup-${todayStr()}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setMsg({ kind: "success", text: "Full JSON backup downloaded (password hashes excluded; contains enquiries/payment records — keep private)." });
              }}
            >
              Export full backup
            </Button>
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#86868b]">
            Security notice: this console stores its data in the browser. For production, the same records, file uploads, authorization checks and audit log must run on the server behind PostgreSQL. Do not treat browser storage as secure or permanent.
          </p>
        </Card>
      </div>
    </>
  );
}

