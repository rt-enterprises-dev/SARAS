import type { ReactNode } from "react";
import { InstitutionLogo } from "@/components/institution-logo";
import type { InstitutionKind } from "@/lib/media";

export type ProfileHeaderPreviewProps = {
  name: string;
  logo?: string | null;
  bannerImage?: string | null;
  logoSize?: "small" | "medium" | "large";
  logoPosition?: "bottom-left" | "top-left";
  kind?: InstitutionKind;
  children?: ReactNode;
};

/** A small, collision-free preview of the public institution header. */
export function ProfileHeaderPreview({
  name,
  logo,
  bannerImage,
  logoSize = "large",
  logoPosition = "bottom-left",
  kind = "college",
  children,
}: ProfileHeaderPreviewProps) {
  const size = logoSize === "small" ? 64 : logoSize === "medium" ? 80 : 104;
  // Show the same fallback crest as the public profile when no custom logo is uploaded.
  const showLogo = true;
  return (
    <div className="overflow-visible rounded-[16px] border border-black/[0.08] bg-white">
      <div className="relative h-36 overflow-hidden rounded-t-[15px] bg-[#12151b]">
        {bannerImage ? (
          <img src={bannerImage} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-[12px] text-white/60">Cover photograph preview</div>
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
        {showLogo && logoPosition === "top-left" && (
          <div className="absolute left-3 top-3 z-10 rounded-[10px] border-2 border-white bg-white shadow-sm">
            <InstitutionLogo name={name || "Institution"} logo={logo} kind={kind} size={size} />
          </div>
        )}
      </div>
      {showLogo && logoPosition === "bottom-left" && (
        <div className="relative z-10 -mt-10 ml-4 w-fit rounded-[12px] border-2 border-white bg-white shadow-[0_8px_20px_-12px_rgba(0,0,0,0.35)]">
          <InstitutionLogo name={name || "Institution"} logo={logo} kind={kind} size={size} />
        </div>
      )}
      <div className={`px-4 pb-4 ${showLogo && logoPosition === "bottom-left" ? "pt-3" : "pt-4"}`}>
        <p className="font-display text-[18px] font-semibold leading-tight tracking-[-0.02em] text-[#16181d]">{name || "Institution name"}</p>
        <p className="mt-1 text-[12px] text-[#6e7178]">Location and category appear here on the public profile.</p>
        {children}
      </div>
    </div>
  );
}
