// A short message under the menu, for example about a deadline or a holiday. It is written in the
// admin under Website content, Notice, and disappears by itself after its last day.
import { safeHref } from "@/lib/site";
import { isPast } from "@/lib/site-data";
import Link from "@/shims/next-link";

export function NoticeBar({ config }: { config: Record<string, string> }) {
  const text = config.site_notice_text?.trim();
  if (!text || isPast(config.site_notice_until)) return null;
  const href = safeHref(config.site_notice_link?.trim());
  return (
    <div role="region" aria-label="Notice" className="border-b border-[#b88c3e]/30 bg-[#fdf8ee]">
      <p className="container py-2.5 text-center text-[13px] leading-relaxed text-[#6d5423]">
        {text}
        {href && (
          <>
            {" "}
            <Link href={href} className="font-medium underline underline-offset-2">
              Read more
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
