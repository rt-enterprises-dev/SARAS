"use client";
// Cover banner and photo gallery editor for college, school and university profiles.
import { useState } from "react";
import type { GalleryImage, Listing } from "@/lib/admin-types";
import { LIMITS, saveProfileMedia, type Result } from "@/lib/admin-store";
import { Button, Card, ImageField, Notice, TextArea, TextInput } from "@/components/admin/ui";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { ProfileHeaderPreview } from "@/components/admin/ProfileHeaderPreview";

export function ProfileMediaEditor({ listing, onResult }: { listing: Listing; onResult: (r: Result, message: string) => void }) {
  const [banner, setBanner] = useState<string | null>(listing.bannerImage ?? null);
  const [bannerAlt, setBannerAlt] = useState(listing.bannerAlt ?? "");
  const [gallery, setGallery] = useState<GalleryImage[]>(listing.gallery ?? []);
  const [accreditation, setAccreditation] = useState(listing.accreditation ?? "");
  const [socials, setSocials] = useState({
    facebook: listing.socialFacebook ?? "",
    instagram: listing.socialInstagram ?? "",
    linkedin: listing.socialLinkedin ?? "",
  });

  const save = () => {
    const r = saveProfileMedia(listing.id, {
      bannerImage: banner,
      bannerAlt: bannerAlt.trim(),
      gallery,
      accreditation: accreditation.trim(),
      socialFacebook: socials.facebook.trim(),
      socialInstagram: socials.instagram.trim(),
      socialLinkedin: socials.linkedin.trim(),
    });
    onResult(r, "Cover banner, gallery and profile media saved.");
  };

  const kind = listing.kind === "university" ? "university" : listing.kind === "school" || listing.kind === "preschool" ? "school" : "college";

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Profile media is saved with the organization record. Save as draft or publish it from the profile page, then use Preview to check the public result.
      </Notice>

      <Card title="Cover banner">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <ImageField
              label="Wide campus or institution photograph"
              value={banner}
              onChange={setBanner}
              maxBytes={LIMITS.imageBytes}
              hint="JPG, PNG or WebP. A wide photograph works best. Leave empty to use the listing image."
            />
            <div className="mt-4">
              <TextInput label="Cover image alternative text" value={bannerAlt} onChange={(e) => setBannerAlt(e.target.value)} hint="Describe the image for screen readers" />
            </div>
          </div>
          <ProfileHeaderPreview
            name={listing.name}
            logo={listing.logo}
            bannerImage={banner}
            logoSize={listing.logoSize ?? "large"}
            logoPosition={listing.logoPosition ?? "bottom-left"}
            kind={kind}
          />
        </div>
        <p className="mt-3 text-[12px] text-[#6e7178]">The institution name and location stay below the photograph. The logo is a separate element and never becomes part of the banner image.</p>
      </Card>

      <Card title="Photo gallery">
        <GalleryManager photos={gallery} onChange={setGallery} maxPhotos={24} />
      </Card>

      <Card title="Affiliation, accreditation and official links">
        <div className="grid gap-4 md:grid-cols-2">
          <TextArea label="Accreditation details" rows={4} value={accreditation} onChange={(e) => setAccreditation(e.target.value)} hint="Only enter accreditation confirmed with the awarding body" />
          <div className="space-y-3">
            <TextInput label="Facebook page" value={socials.facebook} onChange={(e) => setSocials((p) => ({ ...p, facebook: e.target.value }))} hint="https://" />
            <TextInput label="Instagram profile" value={socials.instagram} onChange={(e) => setSocials((p) => ({ ...p, instagram: e.target.value }))} hint="https://" />
            <TextInput label="LinkedIn page" value={socials.linkedin} onChange={(e) => setSocials((p) => ({ ...p, linkedin: e.target.value }))} hint="https://" />
          </div>
        </div>
      </Card>

      <Button onClick={save}>Save profile media</Button>
    </div>
  );
}
