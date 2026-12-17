import type { Metadata } from "@/shims/next";
import Link from "@/shims/next-link";
import { SarasLockup } from "@/components/saras-logo";
import type { FormEvent } from "react";
import { useRouter } from "@/shims/next-navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: { error?: string; next?: string };
}) {
  const router = useRouter();
  const sp = searchParams;
  const bootstrap: { created: boolean; email: string; reason?: "no_credentials" | "weak_password" | "already_exists" } | null = {
    created: false,
    email: "",
    reason: "no_credentials",
  };
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const next = String(fd.get("next") ?? "/admin");
    const err = !email || !password ? "Enter your email and password." : "Those credentials do not match an active account.";
    router.push(`/admin/login?error=${encodeURIComponent(err)}&next=${encodeURIComponent(next)}`);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <SarasLockup size="md" />
        </div>
        <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.4)] md:p-8">
          <h1 className="font-display text-[1.5rem] font-semibold tracking-[-0.025em] text-[#16181d]">Admin sign in</h1>
          <p className="mt-1 text-[13px] text-[#6e7178]">
            Full-access content console. Everything on the public site is editable from here.
          </p>

          {sp.error && (
            <div className="mt-4 rounded-[10px] border border-[#c92a2a]/30 bg-[#fdf2f2] px-3.5 py-2.5 text-[13px] font-medium text-[#9b1c1c]">
              {sp.error}
            </div>
          )}

          {bootstrap?.created && (
            <div className="mt-4 rounded-[10px] border border-[#1d8a4e]/30 bg-[#f2fbf6] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#1a7a45]">
              <p className="font-semibold">First administrator created</p>
              <p className="mt-1">
                Sign in with <span className="font-mono">{bootstrap.email}</span> and the
                <span className="font-mono"> ADMIN_PASSWORD</span> you set in the environment. Keep that secret out of
                version control.
              </p>
            </div>
          )}

          {bootstrap && !bootstrap.created && bootstrap.reason !== "already_exists" && (
            <div className="mt-4 rounded-[10px] border border-[#b88c3e]/40 bg-[#fdf8ee] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#6d5423]">
              <p className="font-semibold">Finish setup to create the first administrator</p>
              <p className="mt-1">
                {bootstrap.reason === "weak_password"
                  ? "ADMIN_PASSWORD is too short. Use at least 12 characters."
                  : "Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment."}{" "}
                Add them to <span className="font-mono">.env</span> (see <span className="font-mono">.env.example</span>)
                and restart the server. No default password exists by design.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <input type="hidden" name="next" value={sp.next ?? "/admin"} />
            <div>
              <label htmlFor="email" className="block text-[12.5px] font-medium text-[#424245]">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                defaultValue={bootstrap?.email || ""}
                className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-[12.5px] font-medium text-[#424245]">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2.5 text-[14px] outline-none focus:border-[#1f3a93] focus:bg-white"
              />
            </div>
            <button type="submit" className="btn btn-primary w-full">
              Sign in
            </button>
          </form>

          <p className="mt-5 text-[11.5px] leading-relaxed text-[#6e7178]">
            Sessions are httpOnly, expire after 7 days, and admin pages are excluded from search engines and the
            sitemap.
          </p>
        </div>
        <p className="mt-5 text-center text-[12.5px] text-[#6e7178]">
          <Link href="/" className="font-medium text-[#1f3a93] hover:underline">
            ← Back to the public site
          </Link>
        </p>
      </div>
    </div>
  );
}
