"use client";
// Nepal-wide location discovery: Province → District, plus locality search.
// Selecting a location updates the URL (?district=…) so results stay shareable and crawlable.
import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "@/shims/next-navigation";
import { PROVINCES, provinceOfDistrict } from "@/lib/nepal";
import { loadData } from "@/lib/admin-store";
import { useAdminSync } from "@/components/admin/ui";

export function LocationFinder({ paramDistrict = "district" }: { paramDistrict?: string }) {
  const version = useAdminSync();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const district = sp.get(paramDistrict) ?? "";
  const province = PROVINCES.find((p) => p.slug === sp.get("province")) ?? provinceOfDistrict(district);

  const localities = useMemo(() => loadData().localities.filter((l) => l.district === district), [district, version]);

  const go = (next: { province?: string; district?: string }) => {
    const params = new URLSearchParams(sp.toString());
    params.delete("page");
    if (next.province !== undefined) {
      if (next.province) params.set("province", next.province);
      else params.delete("province");
    }
    if (next.district !== undefined) {
      if (next.district) params.set(paramDistrict, next.district);
      else params.delete(paramDistrict);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const selectClass =
    "h-10 w-full appearance-none rounded-[10px] bg-[#f5f5f7] px-3 text-[13px] font-medium text-[#1d1d1f] outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-[#1f3a93]/40";

  return (
    <div className="rounded-[18px] border border-black/[0.07] bg-white p-3" role="search" aria-label="Find by location in Nepal">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#6e7178] md:col-span-2">Location in Nepal</p>
        <div className="md:col-span-4">
          <label htmlFor="loc-province" className="sr-only">Province</label>
          <select
            id="loc-province"
            className={selectClass}
            value={province?.slug ?? ""}
            onChange={(e) => go({ province: e.target.value, district: "" })}
          >
            <option value="">All provinces</option>
            {PROVINCES.map((p) => (
              <option key={p.slug} value={p.slug}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4">
          <label htmlFor="loc-district" className="sr-only">District</label>
          <select
            id="loc-district"
            className={selectClass}
            value={district}
            onChange={(e) => go({ district: e.target.value, province: provinceOfDistrict(e.target.value)?.slug ?? province?.slug ?? "" })}
          >
            <option value="">{province ? `All districts in ${province.name}` : "All districts"}</option>
            {(province ? province.districts : PROVINCES.flatMap((p) => p.districts)).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
          {(district || province) && (
            <button type="button" onClick={() => go({ district: "", province: "" })} className="chip">
              Clear location
            </button>
          )}
        </div>
      </div>
      {localities.length > 0 && (
        <p className="mt-2.5 text-[12px] text-[#6e7178]">
          Localities in {district}: {localities.map((l) => l.name).join(", ")}. Search by a locality name to refine results.
        </p>
      )}
    </div>
  );
}
