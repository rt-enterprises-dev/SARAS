export default function Loading() {
  return (
    <div className="container py-10" aria-busy="true" aria-live="polite">
      <div className="h-4 w-24 animate-pulse rounded-full bg-[#f0f0f2]" />
      <div className="mt-4 h-10 w-2/3 animate-pulse rounded-2xl bg-[#f0f0f2] md:w-1/2" />
      <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded-full bg-[#f0f0f2]" />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-3xl border border-black/[0.07]">
            <div className="relative aspect-[16/10] overflow-hidden bg-[#f0f0f2]">
              <div className="shimmer absolute inset-0" />
            </div>
            <div className="space-y-2 p-4">
              <div className="h-3 w-16 animate-pulse rounded-full bg-[#f0f0f2]" />
              <div className="h-4 w-4/5 animate-pulse rounded-full bg-[#f0f0f2]" />
              <div className="h-3 w-2/3 animate-pulse rounded-full bg-[#f0f0f2]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
