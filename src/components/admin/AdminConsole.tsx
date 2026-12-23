"use client";
// The Super Admin console. Signing in, permissions and every change are handled by the server;
// this file only decides which screen to show.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SarasLockup, SarasMark } from "@/components/saras-logo";
import { api } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";
import Link from "@/shims/next-link";
import { usePathname, useSearchParams } from "@/shims/next-navigation";
import { AdCalendar, CampaignEditor, CampaignPage, CampaignsPage } from "./Advertising";
import { AuditPage, Dashboard, QualityPage } from "./Dashboard";
import { InboxPage, RequestPage } from "./Inbox";
import { signedOut, useAction, Message } from "./kit";
import { MediaPage } from "./MediaLibrary";
import { PlansPage, SubscriptionPage, SubscriptionsPage } from "./Memberships";
import { ExpensesPage, PaymentPage, PaymentsPage, ReceiptPage, ReportsPage } from "./Money";
import { RecordEditor, RecordList } from "./Records";
import { SettingsPage } from "./Settings";
import { SitePage } from "./Site";
import { Button, Notice, TextInput } from "./ui";

const NAV: { title: string; items: [string, string][] }[] = [
  { title: "", items: [["/admin", "Dashboard"], ["/admin/requests", "Inbox"]] },
  { title: "Directory", items: [["/admin/records/institutions", "Schools and colleges"], ["/admin/records/universities", "Universities"], ["/admin/records/consultancies", "Consultancies"], ["/admin/records/degrees", "Degrees"], ["/admin/records/disciplines", "Fields of study"], ["/admin/records/programs", "Programmes"], ["/admin/records/admission-deadlines", "Admission calendar"], ["/admin/quality", "Data checks"]] },
  { title: "Resources", items: [["/admin/records/scholarships", "Scholarships"], ["/admin/records/exams", "Entrance exams"], ["/admin/records/jobs", "Jobs"], ["/admin/records/short-courses", "Short courses"], ["/admin/records/notes", "Study notes"], ["/admin/records/papers", "Exam papers"]] },
  { title: "Business", items: [["/admin/subscriptions", "Subscriptions"], ["/admin/plans", "Plans and prices"], ["/admin/payments", "Payments"], ["/admin/expenses", "Expenses"], ["/admin/reports", "Reports"]] },
  { title: "Advertising", items: [["/admin/campaigns", "Campaigns"], ["/admin/ad-calendar", "Calendar"], ["/admin/records/advertisers", "Advertisers"], ["/admin/records/ad-packages", "Packages"], ["/admin/records/ad-placements", "Places"]] },
  { title: "Website", items: [["/admin/site", "Website content"], ["/admin/records/pages", "Guide pages"], ["/admin/records/popular-searches", "Popular searches"], ["/admin/media", "Media library"], ["/admin/records/localities", "Locations"]] },
  { title: "System", items: [["/admin/settings", "Settings"], ["/admin/audit", "Activity log"]] },
];

type Session = { signedIn: boolean; email?: string; needsSetup?: boolean; preview?: boolean };

export default function AdminConsole() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(() => {
    setError("");
    api<Session>("GET", "/api/admin/session").then(setSession, (e: Error) => setError(e.message));
  }, []);
  useEffect(refresh, [refresh]);
  useEffect(() => {
    const fn = () => setSession((s) => (s?.signedIn ? { signedIn: false, preview: s.preview } : s));
    signedOut.add(fn);
    return () => void signedOut.delete(fn);
  }, []);

  if (!session) {
    return (
      <AuthShell title="SARAS admin" description={error ? "" : SERVER_MODE ? "Connecting…" : "Starting the preview database. The first time takes a few seconds."}>
        {error ? <div className="grid gap-4"><Notice kind="error">{error}</Notice><Button onClick={refresh}>Try again</Button></div> : <div className="h-1 overflow-hidden rounded-full bg-black/[0.06]"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#1f3a93]" /></div>}
      </AuthShell>
    );
  }
  if (!session.signedIn) {
    if (session.needsSetup && !session.preview) {
      return <AuthShell title="No admin account yet" description="For safety, the first admin cannot be created from the website."><Notice>On your computer, in the project folder, run:<br /><code className="mt-1 block font-mono text-[12.5px]">node scripts/db.mjs create-admin</code></Notice></AuthShell>;
    }
    return session.needsSetup ? (
      <AuthShell title="Create the preview admin" description="This account exists only in this browser. Use any email and a password you do not use elsewhere."><SignIn setup onDone={refresh} /></AuthShell>
    ) : (
      <AuthShell title="Super Admin sign in" description="Sign in to manage listings, jobs, advertising and website content."><SignIn onDone={refresh} /></AuthShell>
    );
  }
  return <Shell session={session} onSignOut={() => void api("POST", "/api/admin/logout", {}).finally(refresh)} />;
}

function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f4f0] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><SarasLockup size="md" /></div>
        <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.4)] md:p-8">
          <h1 className="font-display text-[1.5rem] font-semibold tracking-[-0.025em] text-[#16181d]">{title}</h1>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-[#6e7178]">{description}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-5 text-center text-[12.5px]"><PublicLink className="font-medium text-[#1f3a93] hover:underline">← Back to the public site</PublicLink></p>
      </div>
    </div>
  );
}

/** On the live site this is a normal page load, because the admin does not load the public directory. */
function PublicLink({ className, children }: { className: string; children: ReactNode }) {
  return SERVER_MODE ? <a href="/" className={className}>{children}</a> : <Link href="/" className={className}>{children}</Link>;
}

function SignIn({ setup, onDone }: { setup?: boolean; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const { busy, message, run } = useAction();
  const mismatch = Boolean(setup && again && again !== password);
  return (
    <form className="grid gap-4" onSubmit={(e) => {
      e.preventDefault();
      if (setup && again !== password) return;
      void run(() => api("POST", setup ? "/api/admin/setup" : "/api/admin/login", { email, password })).then((ok) => (ok ? onDone() : setPassword("")));
    }}>
      <Message value={message} />
      <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <TextInput label="Password" type="password" autoComplete={setup ? "new-password" : "current-password"} hint={setup ? "At least 12 characters, with upper case, lower case and a number" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
      {setup && <TextInput label="Repeat password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />}
      {mismatch && <p role="alert" className="text-[12.5px] text-[#9b1c1c]">The passwords do not match.</p>}
      <Button type="submit" disabled={busy || mismatch}>{busy ? "Please wait…" : setup ? "Create admin" : "Sign in"}</Button>
      {!setup && <p className="text-[11.5px] leading-relaxed text-[#6e7178]">Five failed attempts lock sign-in for 15 minutes. Sessions end after 8 hours, or 2 hours without use.</p>}
    </form>
  );
}

function screen(parts: string[], params: URLSearchParams): ReactNode {
  const [a, b, c] = parts;
  const id = Number(b);
  switch (a) {
    case undefined: return <Dashboard />;
    case "requests": return b ? <RequestPage key={b} id={id} /> : <InboxPage key={params.toString()} initial={{ status: params.get("status") ?? "open", kind: params.get("kind") ?? "", due: params.get("due") ?? "" }} />;
    case "records":
      if (!b) break;
      return c ? <RecordEditor key={`${b}/${c}`} name={b} id={c === "new" ? null : Number(c)} /> : <RecordList key={`${b}?${params}`} name={b} level={params.get("level") ?? undefined} />;
    case "quality": return <QualityPage />;
    case "plans": return <PlansPage />;
    case "subscriptions": return b ? <SubscriptionPage key={b} id={id} /> : <SubscriptionsPage key={params.toString()} status={params.get("status") ?? ""} />;
    case "payments": return b ? <PaymentPage key={b} id={id} /> : <PaymentsPage key={params.toString()} status={params.get("status") ?? ""} />;
    case "receipts": if (b) return <ReceiptPage key={b} id={id} />; break;
    case "expenses": return <ExpensesPage />;
    case "reports": return <ReportsPage />;
    case "campaigns": return b === "new" ? <CampaignEditor id={null} /> : c === "edit" ? <CampaignEditor key={b} id={id} /> : b ? <CampaignPage key={b} id={id} /> : <CampaignsPage key={params.toString()} state={params.get("state") ?? ""} />;
    case "ad-calendar": return <AdCalendar />;
    case "site": return <SitePage />;
    case "media": return <MediaPage />;
    case "settings": return <SettingsPage preview={!SERVER_MODE} />;
    case "audit": return <AuditPage />;
  }
  return <Notice kind="warn">This admin page does not exist. <Link href="/admin" className="font-medium underline">Back to the dashboard</Link></Notice>;
}

function Shell({ session, onSignOut }: { session: Session; onSignOut: () => void }) {
  const path = usePathname().replace(/\/+$/, "") || "/admin";
  const params = useSearchParams();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  const active = (href: string) => (href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`));
  return (
    <div className="min-h-screen bg-[#f5f4f0]">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-6 px-4 py-5 text-[#16181d] lg:flex-row lg:px-6 print:block print:p-0">
        <aside className="lg:sticky lg:top-5 lg:h-[calc(100vh-40px)] lg:w-60 lg:shrink-0 print:hidden">
          <div className="flex h-full flex-col rounded-[16px] border border-black/[0.08] bg-white p-3">
            <div className="flex items-center gap-2.5 px-2 pb-3 pt-1">
              <SarasMark size={26} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[14px] font-semibold leading-none tracking-[0.08em] text-[#16181d]">SARAS</p>
                <p className="mt-1 text-[10.5px] uppercase tracking-[0.12em] text-[#6e7178]">Super Admin</p>
              </div>
              <button type="button" aria-expanded={menu} onClick={() => setMenu((v) => !v)} className="rounded-full bg-black/[0.05] px-3.5 py-2 text-[12.5px] font-medium lg:hidden">Menu</button>
            </div>
            <nav aria-label="Admin" className={`${menu ? "" : "hidden"} flex-1 overflow-y-auto lg:block`}>
              {NAV.map((g) => (
                <div key={g.title} className="mb-2">
                  {g.title && <p className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#6e7178]">{g.title}</p>}
                  <ul className="grid grid-cols-2 gap-0.5 lg:grid-cols-1">
                    {g.items.map(([href, label]) => (
                      <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} className={`block rounded-[9px] px-2.5 py-2 text-[12.5px] font-medium transition-colors ${active(href) ? "bg-[#f5f4f0] text-[#16181d]" : "text-[#424245] hover:bg-[#fbfbfa]"}`}>{label}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="mt-2 border-t border-black/[0.08] px-2 pt-3">
              <PublicLink className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">View public site ↗</PublicLink>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="truncate text-[11.5px] text-[#6e7178]">{session.email}</span>
                <button type="button" onClick={onSignOut} className="shrink-0 rounded-full bg-black/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-black/[0.09]">Sign out</button>
              </div>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 pb-16 print:pb-0">
          {session.preview && <div className="mb-5 print:hidden"><Notice kind="warn"><strong>Preview.</strong> This is the real admin running on a practice database inside this browser. Nothing you enter here reaches SARAS or any customer, so please do not enter real payments or personal details.</Notice></div>}
          {screen(path.split("/").filter(Boolean).slice(1), params)}
        </main>
      </div>
    </div>
  );
}
