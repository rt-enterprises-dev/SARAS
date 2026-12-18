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
  STAFF_ROLE_LABEL,
  currentRole,
  exportAdminBackup,
  getSession,
  importAdminBackup,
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
  computeSubscriptionStatus,
  type Enquiry,
} from "@/lib/admin-store";
import { Button, Card, Empty, ImageField, Notice, PageTitle, Pill, Select, Stat, Table, TextArea, TextInput, fmtDate, fmtDateTime, fmtNpr, useAdminSync } from "@/components/admin/ui";
import { getFooterGroups, getNavMore, getNavPrimary, type FooterGroup } from "@/lib/site";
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
  const subscriptionCounts = { active: 0, expiring_soon: 0, expired: 0, suspended: 0, cancelled: 0 };
  for (const subscription of d.subscriptions ?? []) {
    const status = computeSubscriptionStatus(subscription);
    subscriptionCounts[status] += 1;
  }
  const pendingSubmissions = (d.profileSubmissions ?? []).filter((submission) => submission.status === "pending").length;
  const pendingRegistrations = (d.registrationRequests ?? []).filter((r) => r.status === "submitted" || r.status === "under_review").length;
  const unreviewedNotes = d.studyNotes.filter((n) => n.reviewStatus !== "reviewed").length;

  const statusCounts = {
    published: d.listings.filter((l) => l.status === "published").length,
    draft: d.listings.filter((l) => l.status === "draft").length,
    archived: d.listings.filter((l) => l.status === "archived").length,
    verified: d.listings.filter((l) => l.verification.status === "verified").length,
    pending: d.listings.filter((l) => l.verification.status === "pending").length,
    rejected: d.listings.filter((l) => l.verification.status === "rejected").length,
    suspended: d.listings.filter((l) => l.verification.status === "suspended").length,
  };
  const publishedScholarships = d.scholarships.filter((s) => s.status === "published").length;
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = Date.now() - (11 - i) * 7 * 86400000;
    const end = start + 7 * 86400000;
    return d.audit.filter((a) => {
      const time = new Date(a.at).getTime();
      return time >= start && time < end;
    }).length;
  });
  const statusSeries = (status: string) =>
    Array.from({ length: 12 }, (_, i) => {
      const cutoff = Date.now() - (11 - i) * 7 * 86400000;
      return d.listings.filter((l) => l.status === status && new Date(l.createdAt).getTime() <= cutoff).length;
    });
  const notes: { tone: "amber" | "red" | "blue"; text: string; href: string }[] = [];
  if (a.pendingApproval > 0) notes.push({ tone: "amber", text: `${a.pendingApproval} campaign(s) waiting for approval`, href: "/admin/advertising" });
  if (a.pendingPayment > 0) notes.push({ tone: "amber", text: `${a.pendingPayment} approved paid campaign(s) awaiting payment confirmation`, href: "/admin/advertising/payments" });
  if (pendingVerify > 0) notes.push({ tone: "amber", text: `${pendingVerify} organization(s) pending review`, href: "/admin/organizations" });
  if (unverified > 0) notes.push({ tone: "blue", text: `${unverified} organization(s) are currently unverified`, href: "/admin/organizations" });
  if (pendingJobs > 0) notes.push({ tone: "amber", text: `${pendingJobs} job(s) waiting for review`, href: "/admin/jobs" });
  if (newEnquiries > 0) notes.push({ tone: "blue", text: `${newEnquiries} new enquiry(ies)`, href: "/admin/enquiries" });
  if (pendingRegistrations > 0) notes.push({ tone: "amber", text: `${pendingRegistrations} institution registration request(s) awaiting approval`, href: "/admin/registrations" });
  if (pendingSubmissions > 0) notes.push({ tone: "amber", text: `${pendingSubmissions} institution profile submission(s) awaiting review`, href: "/admin/submissions" });
  if (subscriptionCounts.expiring_soon > 0) notes.push({ tone: "amber", text: `${subscriptionCounts.expiring_soon} subscription(s) expiring within 30 days`, href: "/admin/subscriptions" });
  const draftCount = Object.keys(d.landingSectionDrafts ?? {}).length;
  if (draftCount > 0) notes.push({ tone: "amber", text: `${draftCount} unpublished homepage draft(s)`, href: "/admin/content" });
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
      <PageTitle title="Dashboard" description="Live counts from the records in this console. Nothing on this page is estimated or sample data." action={<Link href="/" className="chip">View live website</Link>} />
      <div className="mb-5">
        <Notice kind="warn">
          <strong>Prototype environment:</strong> This console currently stores records and sessions in browser storage. It is <strong>not</strong> a production backend: see <code>docs/LAUNCH-READINESS-AND-COSTS.md</code> for required server-side migration before launch.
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
        <Stat label="Institution status" value={`${statusCounts.published} / ${statusCounts.draft}`} hint={`published / draft · ${statusCounts.archived} archived`} />
        <Stat label="Verification" value={`${statusCounts.verified} verified`} hint={`${statusCounts.pending} pending · ${statusCounts.rejected} rejected · ${statusCounts.suspended} suspended`} />
        <Stat label="Scholarships" value={publishedScholarships} hint={`${d.scholarships.length} total records`} />
        <Stat label="Subscriptions" value={subscriptionCounts.active} hint={`${subscriptionCounts.expiring_soon} expiring soon · ${subscriptionCounts.expired} expired`} />
        <Stat label="Registration requests" value={pendingRegistrations} hint={`${(d.registrationRequests ?? []).length} total applications`} />
        <Stat label="Institution submissions" value={pendingSubmissions} hint="Pending administrator review" />
        <Stat label="New enquiries" value={newEnquiries} hint={`${d.enquiries.length} total · measured`} />
        <Stat label="Impressions" value={a.impressions.toLocaleString("en-US")} hint="Measured" />
        <Stat label="Clicks" value={a.clicks.toLocaleString("en-US")} hint={`CTR ${a.ctr.toFixed(2)}%`} />
        <Stat label="Advertisers" value={rep.advertisersTotal} hint={`${rep.advertisersActive} active`} />
        <Stat label="Payments" value="Manual" hint="Verified in Advertising" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Needs attention">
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
            <Link href="/admin/content" className="chip">Homepage sections</Link>
            <Link href="/admin/colleges" className="chip">Add college</Link>
            <Link href="/admin/schools" className="chip">Add school</Link>
            <Link href="/admin/catalogue" className="chip">Add course</Link>
            <Link href="/admin/resources" className="chip">Add scholarship</Link>
            <Link href="/admin/jobs" className="chip">Add job</Link>
            <Link href="/admin/settings" className="chip">Navigation &amp; brand</Link>
          </div>
          <p className="mt-5 text-[12.5px] text-[#86868b]">Placements configured: {listPlacements().filter((p) => p.active).length} active. Organizations listed without verification are shown as “Unverified”.</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Platform activity">
          <p className="mb-3 text-[12.5px] text-[#6e7178]">Administrative actions recorded per week, measured from the audit log.</p>
          <ActivityChart points={weeks} label="Actions" color="#1f3a93" />
        </Card>
        <Card title="Institution growth">
          <p className="mb-3 text-[12.5px] text-[#6e7178]">Published and draft institution records accumulated over time.</p>
          <div className="space-y-4">
            <div><p className="mb-1 text-[12px] font-medium text-[#424245]">Published</p><ActivityChart points={statusSeries("published")} label="Published" color="#1d8a4e" /></div>
            <div><p className="mb-1 text-[12px] font-medium text-[#424245]">Draft</p><ActivityChart points={statusSeries("draft")} label="Draft" color="#b88c3e" /></div>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Recent administrative activity">
          {d.audit.length === 0 ? (
            <p className="text-[13.5px] text-[#6e7178]">No actions have been recorded yet.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {d.audit.slice(0, 8).map((a, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[13px]">
                  <span className="min-w-0 flex-1"><span className="font-medium text-[#16181d]">{a.action}</span> <span className="text-[#6e7178]">{a.summary}</span></span>
                  <span className="shrink-0 text-[11.5px] text-[#86868b]">{a.actor} · {fmtDateTime(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent registrations and content updates">
          {[...d.listings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8).length === 0 ? (
            <p className="text-[13.5px] text-[#6e7178]">No institution records yet.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {[...d.listings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                  <span className="min-w-0 truncate"><Link href={`/admin/organizations/${l.id}`} className="font-medium text-[#1f3a93] hover:underline">{l.name}</Link> <span className="text-[#6e7178]">· {l.status}</span></span>
                  <span className="shrink-0 text-[11.5px] text-[#86868b]">{fmtDate(l.updatedAt)}</span>
                </li>
              ))}
            </ul>
          )}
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
      <p><span className="text-[#6e7178]">Subject:</span> {enquiry.subject || "Not listed"}{enquiry.organizationName ? ` · Org: ${enquiry.organizationName}` : ""}</p>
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

function ActivityChart({ points, label, color }: { points: number[]; label: string; color: string }) {
  const max = Math.max(1, ...points);
  return (
    <div>
      <div className="flex h-24 items-end gap-1.5" aria-label={`${label}: ${points.join(", ")}`}>
        {points.map((value, i) => (
          <div key={i} className="flex-1 rounded-t-[4px] transition-all" style={{ height: `${Math.max(4, Math.round((value / max) * 100))}%`, backgroundColor: color }} title={`${label}: ${value}`} />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10.5px] text-[#86868b]"><span>12 weeks ago</span><span>Today</span></div>
    </div>
  );
}

const SEO_SECTIONS: { value: string; label: string }[] = [
  { value: "colleges", label: "Colleges" },
  { value: "schools", label: "Schools" },
  { value: "universities", label: "Universities" },
  { value: "degree", label: "Degrees" },
  { value: "disciplines", label: "Fields of study" },
  { value: "programs", label: "Programmes" },
  { value: "scholarship", label: "Scholarships" },
  { value: "exams", label: "Entrance exams" },
  { value: "consultancy", label: "Study abroad" },
  { value: "short-term-courses", label: "Skill courses" },
  { value: "jobs", label: "Student jobs" },
  { value: "notes", label: "Study notes" },
  { value: "past-papers", label: "Past papers" },
  { value: "compare", label: "Compare colleges" },
  { value: "match", label: "Match quiz" },
  { value: "tools", label: "Student tools" },
  { value: "brand", label: "Brand and logo" },
];

function validHref(href: string): boolean {
  return href.startsWith("/") || /^https:\/\//i.test(href);
}

/** Parses "Label | /path" lines. Returns null when any non-empty line is malformed. */
function parseLinkLines(text: string): { label: string; href: string }[] | null {
  const out: { label: string; href: string }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1] || !validHref(parts[1])) return null;
    out.push({ label: parts[0], href: parts[1] });
  }
  return out.length > 0 ? out : null;
}

/** Parses "Group | Label | /path" lines into footer groups, preserving order. */
function parseFooterLines(text: string): FooterGroup[] | null {
  const groups: FooterGroup[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2] || !validHref(parts[2])) return null;
    const existing = groups.find((g) => g.header === parts[0]);
    if (existing) existing.links.push({ title: parts[1], href: parts[2] });
    else groups.push({ header: parts[0], links: [{ title: parts[1], href: parts[2] }] });
  }
  return groups.length > 0 ? groups : null;
}

function linkLines(links: { label: string; href: string }[]): string {
  return links.map((link) => `${link.label} | ${link.href}`).join("\n");
}

function footerLines(groups: FooterGroup[]): string {
  return groups.flatMap((g) => g.links.map((l) => `${g.header} | ${l.title} | ${l.href}`)).join("\n");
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
  const [navPrimaryText, setNavPrimaryText] = useState(() => linkLines(getNavPrimary(d.settings)));
  const [navMoreText, setNavMoreText] = useState(() => linkLines(getNavMore(d.settings)));
  const [footerText, setFooterText] = useState(() => footerLines(getFooterGroups(d.settings)));
  const [brandVals, setBrandVals] = useState({
    brand_accent: d.settings.brand_accent ?? "",
    brand_statement: d.settings.brand_statement ?? "",
    brand_heading_font: d.settings.brand_heading_font ?? "system",
  });
  const [brandLogo, setBrandLogo] = useState<string | null>(d.settings.brand_logo?.trim() ? d.settings.brand_logo : null);
  const [brandFavicon, setBrandFavicon] = useState<string | null>(d.settings.brand_favicon?.trim() ? d.settings.brand_favicon : null);
  const [seoSection, setSeoSection] = useState("colleges");
  const [seoTitle, setSeoTitle] = useState(d.settings.seo_page_colleges_title ?? "");
  const [seoDescription, setSeoDescription] = useState(d.settings.seo_page_colleges_description ?? "");
  const session = getSession();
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

  const saveNavigation = () => {
    const primary = parseLinkLines(navPrimaryText);
    const more = parseLinkLines(navMoreText);
    const footer = parseFooterLines(footerText);
    if (!primary || !more || !footer) {
      setMsg({ kind: "error", text: "Check the link lines: use “Label | /path” for menus and “Group | Label | /path” for the footer. Paths must start with / or https://." });
      return;
    }
    if (primary.length > 10 || more.length > 20) {
      setMsg({ kind: "error", text: "Keep up to 10 main menu links and 20 More menu links." });
      return;
    }
    const r = setSettings({
      nav_primary: JSON.stringify(primary),
      nav_more: JSON.stringify(more),
      footer_groups: JSON.stringify(footer),
    });
    setMsg(r.ok ? { kind: "success", text: "Navigation and footer links saved and published." } : { kind: "error", text: r.error ?? "Could not save navigation." });
  };

  const saveBrand = () => {
    const accent = brandVals.brand_accent.trim();
    if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) {
      setMsg({ kind: "error", text: "Brand accent colour must be a hex colour such as #1f3a93, or left empty for the default." });
      return;
    }
    const r = setSettings({
      brand_accent: accent,
      brand_statement: brandVals.brand_statement.trim(),
      brand_heading_font: brandVals.brand_heading_font === "serif" ? "serif" : "system",
      brand_logo: (brandLogo ?? "").trim(),
      brand_favicon: (brandFavicon ?? "").trim(),
    });
    setMsg(r.ok ? { kind: "success", text: "Brand settings saved and applied to the live website." } : { kind: "error", text: r.error ?? "Could not save brand settings." });
  };

  const saveSeoPage = () => {
    const r = setSettings({
      [`seo_page_${seoSection}_title`]: seoTitle.trim(),
      [`seo_page_${seoSection}_description`]: seoDescription.trim(),
    });
    setMsg(r.ok ? { kind: "success", text: "Search title saved for this page." } : { kind: "error", text: r.error ?? "Could not save the search title." });
  };

  const onSeoSection = (section: string) => {
    setSeoSection(section);
    setSeoTitle(d.settings[`seo_page_${section}_title`] ?? "");
    setSeoDescription(d.settings[`seo_page_${section}_description`] ?? "");
  };

  return (
    <>
      <PageTitle title="Settings" description="Website identity, navigation, brand, search metadata and the Super Admin password." />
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
                setMsg({ kind: "success", text: "Full JSON backup downloaded (password hashes excluded; contains enquiries/payment records: keep private)." });
              }}
            >
              Export full backup
            </Button>
            <label className="chip cursor-pointer">
              Restore JSON backup
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!window.confirm(`Restore SARAS data from "${file.name}"? Current records in this console will be replaced by the backup while keeping active passwords intact.`)) return;
                  const raw = await file.text();
                  const r = importAdminBackup(raw);
                  setMsg(r.ok ? { kind: "success", text: `Backup "${file.name}" restored and synced to the website.` } : { kind: "error", text: r.error ?? "Could not restore backup." });
                }}
              />
            </label>
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#86868b]">
            Security notice: this console stores its data in the browser. For production, the same records, file uploads, authorization checks and audit log must run on the server behind PostgreSQL. Do not treat browser storage as secure or permanent.
          </p>
        </Card>
        <Card title="Navigation and footer" className="lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <TextArea label="Main menu links" rows={8} value={navPrimaryText} onChange={(e) => setNavPrimaryText(e.target.value)} hint="One link per line: Label | /path (up to 10)" />
            <TextArea label="More menu links" rows={8} value={navMoreText} onChange={(e) => setNavMoreText(e.target.value)} hint="One link per line: Label | /path (up to 20)" />
            <TextArea label="Footer link columns" rows={10} value={footerText} onChange={(e) => setFooterText(e.target.value)} hint="One link per line: Group | Label | /path. Repeat the group name for more links in that column." />
            <div className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4 text-[12.5px] leading-relaxed text-[#6e7178]">
              <p className="font-medium text-[#16181d]">How this works</p>
              <p className="mt-1">These lines replace the header menus and footer columns on the live website. Keep paths internal (starting with /) unless they point to an official external page. Clearing a field restores the built-in SARAS menu.</p>
            </div>
          </div>
          <div className="mt-4"><Button onClick={saveNavigation}>Save navigation</Button></div>
        </Card>

        <Card title="Brand and identity" className="lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <TextInput label="Accent colour (hex)" value={brandVals.brand_accent} onChange={(e) => setBrandVals({ ...brandVals, brand_accent: e.target.value })} hint="Default #1f3a93. Links and primary buttons use this colour." />
              <input
                type="color"
                aria-label="Pick accent colour"
                value={/^#[0-9a-f]{6}$/i.test(brandVals.brand_accent.trim()) ? brandVals.brand_accent.trim() : "#1f3a93"}
                onChange={(e) => setBrandVals({ ...brandVals, brand_accent: e.target.value })}
                className="mt-2 h-9 w-16 cursor-pointer rounded-[8px] border border-black/[0.1] bg-white p-0.5"
              />
            </div>
            <Select
              label="Heading typography"
              value={brandVals.brand_heading_font}
              onChange={(e) => setBrandVals({ ...brandVals, brand_heading_font: e.target.value })}
              options={[
                { value: "system", label: "System sans (SARAS default)" },
                { value: "serif", label: "Serif headings" },
              ]}
            />
            <TextArea label="Footer brand statement" rows={3} value={brandVals.brand_statement} onChange={(e) => setBrandVals({ ...brandVals, brand_statement: e.target.value })} hint="Shown under the logo in the footer. Leave empty for the default SARAS statement." />
            <ImageField label="Custom header logo (optional)" value={brandLogo} onChange={setBrandLogo} maxBytes={LIMITS.logoBytes} hint="JPG, PNG or WebP. Replaces the SARAS lockup in the header and footer." />
            <ImageField label="Favicon (optional)" value={brandFavicon} onChange={setBrandFavicon} maxBytes={LIMITS.logoBytes} hint="Small square image used in the browser tab." />
            <div className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4 text-[12.5px] leading-relaxed text-[#6e7178]">
              <p className="font-medium text-[#16181d]">Brand page</p>
              <p className="mt-1">The public <Link href="/brand" className="font-medium text-[#1f3a93] hover:underline">Brand and Logo page</Link> presents the official identity and guidelines. Brand files are part of the website itself and are not offered for download.</p>
            </div>
          </div>
          <div className="mt-4"><Button onClick={saveBrand}>Save brand settings</Button></div>
        </Card>

        <Card title="Page search titles (SEO)" className="lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Page" value={seoSection} onChange={(e) => onSeoSection(e.target.value)} options={SEO_SECTIONS} />
            <TextInput label="Browser and search title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} hint="Leave empty to keep the built-in title." />
            <TextArea label="Meta description" rows={3} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} hint="Shown in search results. Leave empty to keep the built-in description." />
            <div className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4 text-[12.5px] leading-relaxed text-[#6e7178]">
              <p className="font-medium text-[#16181d]">Scope</p>
              <p className="mt-1">These titles apply to the browser tab, search results and social sharing for the chosen page. The on-page heading and layout do not change. Homepage title and description are edited in the card above.</p>
            </div>
          </div>
          <div className="mt-4"><Button onClick={saveSeoPage}>Save search title</Button></div>
        </Card>

        <Card title="Team access" className="lg:col-span-2">
          <dl className="grid gap-3 text-[13.5px] md:grid-cols-3">
            <div><dt className="text-[#6e7178]">Signed in as</dt><dd className="font-medium">{session?.email ?? "No active session"}</dd></div>
            <div><dt className="text-[#6e7178]">Active role</dt><dd className="font-medium">{STAFF_ROLE_LABEL[currentRole()]}</dd></div>
            <div><dt className="text-[#6e7178]">Staff accounts</dt><dd className="font-medium">{(d.staff ?? []).filter((s) => s.active).length} active + 1 Super Admin</dd></div>
          </dl>
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#86868b]">
            Manage named staff accounts and passwords under <Link href="/admin/staff" className="font-medium text-[#1f3a93] hover:underline">Users &amp; staff</Link>.
          </p>
        </Card>

      </div>
    </>
  );
}

