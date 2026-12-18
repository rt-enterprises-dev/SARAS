"use client";
// Super Admin console: setup, sign-in (with lockout), session expiry, sidebar and routing.
import { useEffect, useState, type ReactNode } from "react";
import Link from "@/shims/next-link";
import { usePathname, useRouter, useSearchParams } from "@/shims/next-navigation";
import { SarasLockup, SarasMark } from "@/components/saras-logo";
import {
  STAFF_ROLE_LABEL,
  createSuperAdmin,
  currentRole,
  getSession,
  hasSuperAdmin,
  login,
  logout,
  validatePasswordStrength,
} from "@/lib/admin-store";
import { Button, Notice, TextInput, useAdminSync } from "@/components/admin/ui";
import { OrgDetail, OrgForm, OrgList } from "@/components/admin/OrgAdmin";
import { CatalogueAdmin } from "@/components/admin/CatalogueAdmin";
import { ResourcesAdmin } from "@/components/admin/ResourcesAdmin";
import { ContentAdmin } from "@/components/admin/ContentAdmin";
import { JobDetail, JobForm, JobList } from "@/components/admin/JobsAdmin";
import { AdsOverview, AdvertiserAdmin, CampaignDetail, CampaignForm, PackageAdmin, PlacementAdmin } from "@/components/admin/AdsAdmin";
import { AdsCalendarAdmin, BusinessReportAdmin, PaymentsAdmin } from "@/components/admin/AdsCalendarPayments";
import { AuditAdmin, CategoriesAdmin, Dashboard, EnquiriesAdmin, LocationsAdmin, SettingsAdmin } from "@/components/admin/OpsAdmin";
import { listListings, listCampaigns, loadData } from "@/lib/admin-store";
import { CollegeSchoolAdmin, MediaLibraryAdmin, StaffAdmin } from "@/components/admin/AdminExtras";
import { InstitutionAccountsAdmin, ProfileSubmissionsAdmin, RegistrationRequestsAdmin, SubscriptionAdmin } from "@/components/admin/InstitutionAdmin";

const NAV: { href: string; label: string; match: string }[] = [
  { href: "/admin", label: "Dashboard", match: "/admin" },
  { href: "/admin/colleges", label: "Colleges", match: "/admin/colleges" },
  { href: "/admin/schools", label: "Schools", match: "/admin/schools" },
  { href: "/admin/organizations", label: "Organizations", match: "/admin/organizations" },
  { href: "/admin/registrations", label: "Registration requests", match: "/admin/registrations" },
  { href: "/admin/institutions", label: "Institution accounts", match: "/admin/institutions" },
  { href: "/admin/subscriptions", label: "Subscriptions", match: "/admin/subscriptions" },
  { href: "/admin/submissions", label: "Institution submissions", match: "/admin/submissions" },
  { href: "/admin/catalogue", label: "Academic catalogue", match: "/admin/catalogue" },
  { href: "/admin/resources", label: "Resources", match: "/admin/resources" },
  { href: "/admin/jobs", label: "Jobs", match: "/admin/jobs" },
  { href: "/admin/advertising", label: "Advertising", match: "/admin/advertising" },
  { href: "/admin/enquiries", label: "Enquiries", match: "/admin/enquiries" },
  { href: "/admin/content", label: "Website content", match: "/admin/content" },
  { href: "/admin/media", label: "Media library", match: "/admin/media" },
  { href: "/admin/locations", label: "Locations", match: "/admin/locations" },
  { href: "/admin/staff", label: "Users & staff", match: "/admin/staff" },
  { href: "/admin/settings", label: "Settings", match: "/admin/settings" },
  { href: "/admin/audit", label: "Audit log", match: "/admin/audit" },
];

export function AdminConsole() {
  const [version, setVersion] = useState(0);
  const [ready, setReady] = useState<"setup" | "login" | "in">(() => {
    if (!hasSuperAdmin()) return "setup";
    return getSession() ? "in" : "login";
  });

  // Session expiry: check every minute while the console is open.
  useEffect(() => {
    const t = setInterval(() => {
      if (ready === "in" && !getSession()) {
        setReady("login");
      }
    }, 60_000);
    return () => clearInterval(t);
  }, [ready]);

  const onAuthed = () => {
    setVersion((v) => v + 1);
    setReady("in");
  };

  if (ready === "setup") return <AuthShell title="Create the Super Admin account" description="This single account controls the whole website. Choose a strong password and keep it private."><SetupForm onDone={onAuthed} /></AuthShell>;
  if (ready === "login") return <AuthShell title="Super Admin sign in" description="Sign in to manage listings, jobs, advertising and website content."><LoginForm onDone={onAuthed} /></AuthShell>;

  return <Shell key={version} onSignOut={() => { logout(); setReady("login"); }} />;
}

function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-[#f5f4f0] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><SarasLockup size="md" /></div>
        <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.4)] md:p-8">
          <h1 className="font-display text-[1.5rem] font-semibold tracking-[-0.025em] text-[#16181d]">{title}</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">{description}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-5 text-center text-[12.5px] text-[#6e7178]"><Link href="/" className="font-medium text-[#1f3a93] hover:underline">← Back to the public site</Link></p>
      </div>
    </div>
  );
}

function SetupForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="grid gap-4" onSubmit={async (e) => {
      e.preventDefault();
      setErr("");
      if (pw !== pw2) { setErr("The passwords do not match."); return; }
      setBusy(true);
      const r = await createSuperAdmin(email, pw);
      setBusy(false);
      if (!r.ok) { setErr(r.error ?? "Could not create the account."); return; }
      onDone();
    }}>
      {err && <Notice kind="error">{err}</Notice>}
      <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <TextInput label="Password" type="password" autoComplete="new-password" hint="12+ characters, upper, lower and a number" value={pw} onChange={(e) => setPw(e.target.value)} required />
      <TextInput label="Repeat password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      {pw && validatePasswordStrength(pw) && <p className="text-[12px] text-[#86868b]">{validatePasswordStrength(pw)}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create Super Admin"}</Button>
    </form>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="grid gap-4" onSubmit={async (e) => {
      e.preventDefault();
      setErr("");
      setBusy(true);
      const r = await login(email, pw);
      setBusy(false);
      if (!r.ok) { setErr(r.lockedMinutes ? `${r.error} Try again in about ${r.lockedMinutes} minute(s).` : (r.error ?? "Sign-in failed.")); setPw(""); return; }
      onDone();
    }}>
      {err && <Notice kind="error">{err}</Notice>}
      <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <TextInput label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
      <Button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      <p className="text-[11.5px] leading-relaxed text-[#86868b]">Five failed attempts lock sign-in for 15 minutes. Sessions end after 8 hours.</p>
    </form>
  );
}

function Shell({ onSignOut }: { onSignOut: () => void }) {
  useAdminSync();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const user = getSession()?.email ?? "";
  const path = pathname.replace(/\/+$/, "") || "/admin";
  const parts = path.split("/").filter(Boolean); // ["admin", ...]
  const rest = parts.slice(1);
  const d = loadData();
  const pending = d.campaigns.filter((c) => !c.cancelled && (c.approval === "submitted" || c.approval === "pending")).length;
  const pendingVerif = listListings().filter((l) => l.verification.status === "pending").length;
  const pendingRegs = (d.registrationRequests ?? []).filter((r) => r.status === "submitted" || r.status === "under_review").length;
  const pendingSubs = (d.profileSubmissions ?? []).filter((s) => s.status === "pending").length;
  const roleLabel = STAFF_ROLE_LABEL[currentRole()];

  let body: ReactNode;
  const [a, b, c] = rest;
  if (rest.length === 0 || (rest.length === 1 && a === "login")) body = <Dashboard />;
  else if (a === "colleges" || a === "schools") {
    body = <CollegeSchoolAdmin kind={a === "colleges" ? "college" : "school"} />;
  } else if (a === "media") body = <MediaLibraryAdmin />;
  else if (a === "registrations") body = <RegistrationRequestsAdmin />;
  else if (a === "institutions") body = <InstitutionAccountsAdmin />;
  else if (a === "subscriptions") body = <SubscriptionAdmin />;
  else if (a === "submissions") body = <ProfileSubmissionsAdmin />;
  else if (a === "staff") body = <StaffAdmin />;
  else if (a === "organizations") {
    if (!b) body = <OrgList />;
    else if (b === "new") {
      const kind = searchParams.get("kind");
      body = <OrgForm key={kind ?? "new"} initialKind={kind === "school" || kind === "college" || kind === "university" || kind === "preschool" ? kind : "college"} />;
    }
    else if (c === "edit") {
      const found = listListings().find((l) => l.id === b);
      if (found) body = <OrgForm key={found.id} listing={found} />;
    } else if (!c) body = <OrgDetail key={b} id={b} />;
  } else if (a === "catalogue" && !b) body = <CatalogueAdmin />;
  else if (a === "resources" && !b) body = <ResourcesAdmin />;
  else if (a === "content" && !b) body = <ContentAdmin />;
  else if (a === "jobs") {
    if (!b) body = <JobList />;
    else if (b === "new") body = <JobForm key="new" />;
    else if (c === "edit") {
      const found = loadData().jobs.find((j) => j.id === b);
      if (found) body = <JobForm key={found.id} job={found} />;
    } else if (!c) body = <JobDetail key={b} id={b} />;
  } else if (a === "advertising") {
    if (!b) body = <AdsOverview />;
    else if (b === "calendar") body = <AdsCalendarAdmin />;
    else if (b === "payments") body = <PaymentsAdmin />;
    else if (b === "report") body = <BusinessReportAdmin />;
    else if (b === "placements") body = <PlacementAdmin />;
    else if (b === "packages") body = <PackageAdmin />;
    else if (b === "advertisers") body = <AdvertiserAdmin />;
    else if (b === "campaigns") {
      if (c === "new") body = <CampaignForm key="new" />;
      else if (c && rest[3] === "edit") {
        const found = listCampaigns().find((x) => x.id === c);
        if (found) body = <CampaignForm key={found.id} campaign={found} />;
      } else if (c && !rest[3]) body = <CampaignDetail key={c} id={c} />;
    }
  } else if (a === "locations") body = <LocationsAdmin />;
  else if (a === "categories") body = <CategoriesAdmin />;
  else if (a === "enquiries") body = <EnquiriesAdmin />;
  else if (a === "audit") body = <AuditAdmin />;
  else if (a === "settings") body = <SettingsAdmin />;

  if (body === undefined) {
    body = (
      <div className="rounded-[16px] border border-black/[0.08] bg-white p-8 text-center">
        <p className="font-display text-[1.2rem] font-semibold">Admin page not found</p>
        <Link href="/admin" className="mt-3 inline-block text-[13px] font-medium text-[#1f3a93] hover:underline">Back to the dashboard</Link>
      </div>
    );
  }

  const isActive = (m: string) => (m === "/admin" ? path === "/admin" : path.startsWith(m));

  return (
    <div className="mx-auto flex min-h-screen max-w-[1500px] flex-col gap-6 bg-[#f5f4f0] px-4 py-5 text-[#16181d] lg:flex-row lg:px-6">
      <aside className="lg:sticky lg:top-5 lg:h-[calc(100vh-40px)] lg:w-60 lg:shrink-0">
        <div className="flex h-full flex-col rounded-[16px] border border-black/[0.08] bg-white p-3">
          <div className="flex items-center gap-2.5 px-2 pb-3 pt-1">
            <SarasMark size={26} />
            <div className="min-w-0">
              <p className="font-display text-[14px] font-semibold leading-none tracking-[0.08em] text-[#16181d]">SARAS</p>
              <p className="mt-1 text-[10.5px] uppercase tracking-[0.12em] text-[#6e7178]">{roleLabel}</p>
            </div>
          </div>
          <nav aria-label="Admin" className="flex-1 overflow-y-auto">
            <ul className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={isActive(item.match) ? "page" : undefined} className={`flex items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-[12.5px] font-medium transition-colors ${isActive(item.match) ? "bg-[#f5f4f0] text-[#16181d]" : "text-[#424245] hover:bg-[#f5f4f0] hover:text-[#16181d]"}`}>
                    <span>{item.label}</span>
                    {item.href === "/admin/advertising" && pending > 0 && <span className="rounded-full bg-[#b88c3e]/20 px-1.5 text-[10.5px] text-[#8b6829]">{pending}</span>}
                    {item.href === "/admin/organizations" && pendingVerif > 0 && <span className="rounded-full bg-[#b88c3e]/20 px-1.5 text-[10.5px] text-[#8b6829]">{pendingVerif}</span>}
                    {item.href === "/admin/registrations" && pendingRegs > 0 && <span className="rounded-full bg-[#b88c3e]/20 px-1.5 text-[10.5px] text-[#8b6829]">{pendingRegs}</span>}
                    {item.href === "/admin/submissions" && pendingSubs > 0 && <span className="rounded-full bg-[#b88c3e]/20 px-1.5 text-[10.5px] text-[#8b6829]">{pendingSubs}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-3 border-t border-black/[0.07] pt-3">
            <Link href="/" className="block rounded-[9px] px-2.5 py-2 text-[12.5px] font-medium text-[#1f3a93] hover:bg-[#f5f4f0]">View public site ↗</Link>
            <div className="mt-1 flex items-center justify-between gap-2 rounded-[9px] px-2.5 py-2">
              <p className="truncate text-[11px] text-[#6e7178]" title={user}>{user}</p>
              <button type="button" onClick={() => { onSignOut(); router.push("/admin"); }} className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#424245] hover:bg-black/[0.09]">Sign out</button>
            </div>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 pb-10">{body}</main>
    </div>
  );
}

