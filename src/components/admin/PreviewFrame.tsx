"use client";
// Device preview modal for unpublished website content. The public site runs in an
// iframe at desktop, tablet or mobile width so admins can check the real layout
// before publishing. Homepage drafts are shown with ?preview=1 and institution
// drafts through the signed-in preview route.
import { useEffect, useState } from "react";
import { Button } from "@/components/admin/ui";

const DEVICES = [
  { id: "desktop", label: "Desktop", width: "100%" },
  { id: "tablet", label: "Tablet", width: "768px" },
  { id: "mobile", label: "Mobile", width: "390px" },
] as const;

type DeviceId = (typeof DEVICES)[number]["id"];

export function sitePreviewUrl(route: string): string {
  if (typeof window === "undefined") return route;
  const path = route.startsWith("/") ? route : `/${route}`;
  return `${window.location.origin}${window.location.pathname}#${path}`;
}

export function PreviewFrame({ title, src, onClose }: { title: string; src: string; onClose: () => void }) {
  const [device, setDevice] = useState<DeviceId>("desktop");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const width = DEVICES.find((d) => d.id === device)?.width ?? "100%";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={onClose}
    >
      <div
        className="flex h-full max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_28px_70px_rgba(0,0,0,0.3)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] px-4 py-3">
          <p className="text-[14px] font-semibold text-[#16181d]">{title}</p>
          <div className="flex flex-wrap items-center gap-2">
            {DEVICES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDevice(d.id)}
                aria-pressed={device === d.id}
                className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  device === d.id ? "bg-[#1d1d1f] text-white" : "bg-[#f5f4f0] text-[#424245] hover:bg-[#eceae4]"
                }`}
              >
                {d.label}
              </button>
            ))}
            <a href={src} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">
              Open in new tab
            </a>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-[#f5f4f0] p-3 sm:p-4">
          <div
            className="mx-auto h-full overflow-hidden rounded-[14px] border border-black/[0.08] bg-white shadow-sm transition-[width] duration-300"
            style={{ width, maxWidth: "100%" }}
          >
            <iframe key={device} title={title} src={src} className="h-full w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
