"use client";
// Compact sort selector for directory listings. Keeps `sort` in the query string
// so every sorted view is shareable and crawlable.
import { usePathname, useRouter, useSearchParams } from "@/shims/next-navigation";

export type SortOption = { value: string; label: string };

export function SortControl({ value, options }: { value?: string; options: SortOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onChange = (next: string) => {
    const sp = new URLSearchParams(searchParams.toString());
    if (next && next !== "featured") sp.set("sort", next);
    else sp.delete("sort");
    sp.delete("page");
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Sort results</span>
      <select
        value={value ?? "featured"}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 appearance-none rounded-full border border-black/[0.1] bg-white pl-3.5 pr-8 text-[12.5px] font-medium text-[#16181d] outline-none transition-colors hover:border-black/[0.22] focus:border-[#1f3a93]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-2.5 h-3 w-3 text-[#6e7178]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        aria-hidden
      >
        <path d="m6 9 6 6 6-6" strokeLinecap="round" />
      </svg>
    </label>
  );
}
