import Link from "next/link";
import type { ReactNode } from "react";
import { SarasMark } from "@/components/saras-logo";
import { logoutAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "▦" },
  { href: "/admin/institutions", label: "Institutions", icon: "🏛" },
  { href: "/admin/universities", label: "Universities", icon: "🎓" },
  { href: "/admin/degrees", label: "Degrees", icon: "📜" },
  { href: "/admin/disciplines", label: "Disciplines", icon: "🧭" },
  { href: "/admin/scores", label: "SARAS scores", icon: "◉" },
  { href: "/admin/study-notes", label: "Study notes", icon: "📝" },
  { href: "/admin/exam-papers", label: "Exam papers", icon: "📄" },
  { href: "/admin/landing", label: "Landing sections", icon: "🏠" },
  { href: "/admin/cms-pages", label: "CMS pages", icon: "📚" },
  { href: "/admin/scholarships", label: "Scholarships", icon: "🎯" },
  { href: "/admin/exams", label: "Entrance exams", icon: "🗓" },
  { href: "/admin/vacancies", label: "Student jobs", icon: "💼" },
  { href: "/admin/consultancies", label: "Consultancies", icon: "🌍" },
  { href: "/admin/short-courses", label: "Short courses", icon: "⚡" },
  { href: "/admin/media", label: "Media & logos", icon: "🖼" },
  { href: "/admin/inbox", label: "Inbox", icon: "✉" },
  { href: "/admin/settings", label: "Site settings", icon: "⚙" },
];

export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="mx-auto flex min-h-screen max-w-[1500px] flex-col gap-6 px-4 py-5 lg:flex-row lg:px-6">
      <aside className="lg:sticky lg:top-5 lg:h-[calc(100vh-40px)] lg:w-60 lg:shrink-0">
        <div className="flex h-full flex-col rounded-[16px] border border-black/[0.08] bg-white p-3">
          <div className="flex items-center gap-2.5 px-2 pb-3 pt-1">
            <SarasMark size={26} />
            <div className="min-w-0">
              <p className="font-display text-[14px] font-semibold leading-none tracking-[0.08em] text-[#16181d]">SARAS</p>
              <p className="mt-1 text-[10.5px] uppercase tracking-[0.12em] text-[#6e7178]">Admin console</p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto">
            <ul className="space-y-0.5">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[12.5px] font-medium text-[#424245] transition-colors hover:bg-[#f5f4f0] hover:text-[#16181d]"
                  >
                    <span aria-hidden className="w-4 text-center text-[12px] opacity-70">
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-3 border-t border-black/[0.07] pt-3">
            <Link href="/" className="block rounded-[9px] px-2.5 py-2 text-[12.5px] font-medium text-[#1f3a93] hover:bg-[#f5f4f0]">
              View public site ↗
            </Link>
            <div className="mt-1 flex items-center justify-between gap-2 rounded-[9px] px-2.5 py-2">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-[#16181d]">{user.name}</p>
                <p className="truncate text-[10.5px] text-[#6e7178]">{user.email}</p>
              </div>
              <form action={logoutAction}>
                <button type="submit" className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#424245] hover:bg-black/[0.09]">
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pb-10">{children}</main>
    </div>
  );
}
