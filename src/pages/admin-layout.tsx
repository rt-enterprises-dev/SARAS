import type { Metadata } from "@/shims/next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SARAS Admin",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[#f5f4f0] text-[#16181d]">{children}</div>;
}
