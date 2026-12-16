import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, StatCard } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { adminCounts } from "@/lib/admin/entities";
import { formatDate } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin dashboard", robots: { index: false, follow: false } };

export default async function AdminDashboardPage() {
  const user = await requireAdmin();
  const [counts, recentNotes, recentPapers, recentMessages] = await Promise.all([
    adminCounts(),
    db.select().from(s.studyNotes).orderBy(desc(s.studyNotes.updatedAt)).limit(5),
    db.select().from(s.examPapers).orderBy(desc(s.examPapers.updatedAt)).limit(5),
    db.select().from(s.contactMessages).orderBy(desc(s.contactMessages.createdAt)).limit(5),
  ]);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Dashboard</p>
        <h1 className="font-display mt-1 text-[1.7rem] font-semibold tracking-[-0.03em] text-[#16181d]">
          Welcome back, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-[13px] text-[#6e7178]">
          Every section of the public site is editable here — institutions, scores, notes, papers, landing copy, SEO and
          the inbox.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Institutions" value={counts.institutions} href="/admin/institutions" hint="Schools, colleges & early childhood" />
        <StatCard label="Universities" value={counts.universities} href="/admin/universities" />
        <StatCard label="Degrees" value={counts.degrees} href="/admin/degrees" />
        <StatCard label="CMS pages" value={counts.pages} href="/admin/cms-pages" hint={`${counts.sections} landing sections`} />
        <StatCard label="Study notes" value={counts.notes} href="/admin/study-notes" hint={`${counts.notesPublished} published`} />
        <StatCard label="Exam papers" value={counts.papers} href="/admin/exam-papers" hint={`${counts.papersVerified} authenticity verified`} />
        <StatCard label="Inbox" value={counts.newMessages} href="/admin/inbox" hint={`${counts.messages} total messages`} />
        <StatCard label="Media files" value="↗" href="/admin/media" hint="Logos, PDFs & images" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <AdminCard
          title="Landing page"
          description="Change hero copy, course categories, section order and visibility without touching code."
          action={
            <Link href="/admin/landing" className="btn btn-secondary !min-h-[34px] !px-3.5 !text-[12px]">
              Edit sections
            </Link>
          }
        >
          <ul className="divide-y divide-black/[0.06] text-[13px]">
            <li className="flex items-center justify-between py-2">
              <span className="text-[#424242]">Top Colleges by Course</span>
              <Link href="/admin/landing/top_colleges_by_course" className="font-medium text-[#1f3a93] hover:underline">
                Edit
              </Link>
            </li>
            <li className="flex items-center justify-between py-2">
              <span className="text-[#424242]">Hero banner & search</span>
              <Link href="/admin/landing/hero" className="font-medium text-[#1f3a93] hover:underline">
                Edit
              </Link>
            </li>
            <li className="flex items-center justify-between py-2">
              <span className="text-[#424242]">College logo slideshow</span>
              <Link href="/admin/landing/marquee" className="font-medium text-[#1f3a93] hover:underline">
                Edit
              </Link>
            </li>
            <li className="flex items-center justify-between py-2">
              <span className="text-[#424242]">Site SEO title & description</span>
              <Link href="/admin/settings" className="font-medium text-[#1f3a93] hover:underline">
                Edit
              </Link>
            </li>
          </ul>
        </AdminCard>

        <AdminCard title="Quality checks" description="Guardrails that keep published information trustworthy.">
          <ul className="space-y-2 text-[13px]">
            <li className="flex items-start justify-between gap-3 rounded-[10px] bg-[#fbfbfa] px-3 py-2">
              <span className="text-[#424245]">Notes pending subject review</span>
              <span className="font-semibold tabular-nums text-[#8b6829]">{Math.max(0, counts.notes - counts.notesPublished)}</span>
            </li>
            <li className="flex items-start justify-between gap-3 rounded-[10px] bg-[#fbfbfa] px-3 py-2">
              <span className="text-[#424245]">Past papers awaiting authenticity check</span>
              <span className="font-semibold tabular-nums text-[#8b6829]">{Math.max(0, counts.papers - counts.papersVerified)}</span>
            </li>
            <li className="flex items-start justify-between gap-3 rounded-[10px] bg-[#fbfbfa] px-3 py-2">
              <span className="text-[#424245]">Score records editable</span>
              <Link href="/admin/scores" className="font-medium text-[#1f3a93] hover:underline">
                Open score manager
              </Link>
            </li>
            <li className="rounded-[10px] bg-[#fdf8ee] px-3 py-2 text-[12px] leading-relaxed text-[#6d5423]">
              Publish a paper as a <span className="font-semibold">past paper</span> only when its year and source are
              confirmed. Otherwise use “Model paper”.
            </li>
          </ul>
        </AdminCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <AdminCard title="Recent notes" action={<Link href="/admin/study-notes" className="text-[12px] font-medium text-[#1f3a93]">All</Link>}>
          {recentNotes.length === 0 ? (
            <p className="text-[13px] text-[#6e7178]">No notes yet.</p>
          ) : (
            <ul className="space-y-2 text-[13px]">
              {recentNotes.map((n) => (
                <li key={n.id} className="flex items-start justify-between gap-3">
                  <Link href={`/admin/study-notes/${n.id}`} className="line-clamp-2 text-[#16181d] hover:text-[#1f3a93]">
                    {n.title}
                  </Link>
                  <span className="shrink-0 text-[11px] text-[#6e7178]">{n.isVerified ? "Reviewed" : "Pending"}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Recent papers" action={<Link href="/admin/exam-papers" className="text-[12px] font-medium text-[#1f3a93]">All</Link>}>
          {recentPapers.length === 0 ? (
            <p className="text-[13px] text-[#6e7178]">No papers yet. Add one only with a verifiable source.</p>
          ) : (
            <ul className="space-y-2 text-[13px]">
              {recentPapers.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3">
                  <Link href={`/admin/exam-papers/${p.id}`} className="line-clamp-2 text-[#16181d] hover:text-[#1f3a93]">
                    {p.title}
                  </Link>
                  <span className="shrink-0 text-[11px] text-[#6e7178]">{p.examYear}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Latest enquiries" action={<Link href="/admin/inbox" className="text-[12px] font-medium text-[#1f3a93]">Inbox</Link>}>
          {recentMessages.length === 0 ? (
            <p className="text-[13px] text-[#6e7178]">No messages yet.</p>
          ) : (
            <ul className="space-y-2 text-[13px]">
              {recentMessages.map((m) => (
                <li key={m.id} className="min-w-0">
                  <p className="truncate font-medium text-[#16181d]">{m.subject || "Enquiry"}</p>
                  <p className="truncate text-[11.5px] text-[#6e7178]">
                    {m.name} · {formatDate(m.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
