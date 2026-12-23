"use client";
// Shown only while the signed-in admin is looking at unpublished drafts.
import { useEffect, useState } from "react";
import { store } from "@/db/store";
import { loadCatalogue } from "@/lib/api";
import { useDataVersion } from "@/lib/site-data";
import { usePathname, useRouter } from "@/shims/next-navigation";

export function DraftRibbon({ wanted }: { wanted: boolean }) {
  useDataVersion();
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!wanted || store.showingDrafts) return;
    let live = true;
    loadCatalogue(true).catch(() => undefined).finally(() => live && setChecked(true));
    return () => {
      live = false;
    };
  }, [wanted]);

  if (!store.showingDrafts) {
    return wanted && checked ? (
      <div role="status" className="fixed inset-x-0 bottom-0 z-[120] bg-[#12151b] px-4 py-2.5 text-center text-[12.5px] font-medium text-white">
        Sign in to the admin to see unpublished drafts.
      </div>
    ) : null;
  }
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-[120] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-[#12151b] px-4 py-2.5 text-center text-[12.5px] font-medium text-white">
      <span>Draft preview. Only you can see unpublished changes.</span>
      <button
        type="button"
        className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25"
        onClick={() => {
          void loadCatalogue(false).then(() => router.replace(pathname, { scroll: false }));
        }}
      >
        Close preview
      </button>
    </div>
  );
}
