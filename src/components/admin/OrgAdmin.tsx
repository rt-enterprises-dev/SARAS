"use client";
// Organization management: schools, colleges, universities, preschools, consultancies, employers.
// Supports all 6 verification statuses, evidence tracking, structured academic relationships,
// consultancy licence/representation records, and 7-criterion objective scores.
import { useMemo, useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import Link from "@/shims/next-link";
import { ALL_DISTRICTS, PROVINCES, provinceOfDistrict } from "@/lib/nepal";
import { SCORE_CRITERIA } from "@/lib/scoring";
import {
  LIMITS,
  ORG_KINDS,
  VERIFICATION_LABEL,
  addConsultancyRepresentation,
  addDocument,
  bulkSetListingStatus,
  emptyConsultancyEvidence,
  listListings,
  listingIsVerified,
  loadData,
  publicIdForListing,
  removeConsultancyRepresentation,
  saveConsultancyEvidence,
  saveListing,
  saveObjectiveScore,
  setConsultancyRepresentationVerified,
  setFeatured,
  setListingRelationships,
  setListingStatus,
  setVerification,
  todayStr,
  type AdminScoreEntry,
  type Listing,
  type OrgKind,
  type VerificationStatus,
} from "@/lib/admin-store";
import {
  Button,
  Card,
  Check,
  Empty,
  ImageField,
  Notice,
  PageTitle,
  Pill,
  Select,
  Table,
  Tabs,
  TextArea,
  TextInput,
  fmtDate,
  fmtDateTime,
  useAdminSync,
} from "@/components/admin/ui";

const TYPE_OPTIONS = [
  { value: "", label: "Not applicable" },
  { value: "Public", label: "Public" },
  { value: "Private", label: "Private" },
  { value: "Community", label: "Community" },
];

const VERIFY_TONE: Record<VerificationStatus, "green" | "amber" | "red" | "gray" | "blue"> = {
  verified: "green",
  pending: "amber",
  rejected: "red",
  sample: "blue",
  suspended: "red",
  unverified: "gray",
};

type Form = {
  kind: OrgKind;
  name: string;
  slug: string;
  category: string;
  instituteType: string;
  establishedYear: string;
  province: string;
  district: string;
  locality: string;
  address: string;
  phones: string;
  whatsapp: string;
  email: string;
  website: string;
  mapUrl: string;
  logo: string | null;
  image: string | null;
  bannerImage: string | null;
  gallery: GalleryImage[];
  logoSize: "small" | "medium" | "large";
  logoPosition: "bottom-left" | "top-left";
  description: string;
  courses: string;
  admissions: string;
  scholarships: string;
  facilities: string;
  studentSupport: string;
  status: Listing["status"];
};

function toForm(l?: Listing, initialKind: OrgKind = "college"): Form {
  return {
    kind: l?.kind ?? initialKind,
    name: l?.name ?? "",
    slug: "",
    category: l?.category ?? "",
    instituteType: l?.instituteType ?? "",
    establishedYear: l?.establishedYear ? String(l.establishedYear) : "",
    province: provinceOfDistrict(l?.district)?.slug ?? "",
    district: l?.district ?? "",
    locality: l?.locality ?? "",
    address: l?.address ?? "",
    phones: l?.phones.join(", ") ?? "",
    whatsapp: l?.whatsapp ?? "",
    email: l?.email ?? "",
    website: l?.website ?? "",
    mapUrl: l?.mapUrl ?? "",
    logo: l?.logo ?? null,
    image: l?.image ?? null,
    bannerImage: l?.bannerImage ?? null,
    gallery: l?.gallery ?? [],
    logoSize: l?.logoSize ?? "large",
    logoPosition: l?.logoPosition ?? "bottom-left",
    description: l?.description ?? "",
    courses: l?.courses.map((c) => [c.name, c.duration, c.fee].join(" | ")).join("\n") ?? "",
    admissions: l?.admissions ?? "",
    scholarships: l?.scholarships ?? "",
    facilities: l?.facilities ?? "",
    studentSupport: l?.studentSupport ?? "",
    status: l?.status ?? "draft",
  };
}

function parseCourses(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 80)
    .map((line) => {
      const [name = "", duration = "", fee = ""] = line.split("|").map((s) => s.trim());
      return { name, duration, fee };
    });
}

export function OrgList({ kindFilter }: { kindFilter?: OrgKind }) {
  const version = useAdminSync();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>(kindFilter ?? "");
  const [verif, setVerif] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkMsg, setBulkMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const rows = listListings();

  const counts = useMemo(() => {
    const c: Record<VerificationStatus, number> = { verified: 0, unverified: 0, pending: 0, rejected: 0, sample: 0, suspended: 0 };
    for (const r of rows) c[r.verification.status] = (c[r.verification.status] ?? 0) + 1;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, version]);

  const filtered = useMemo(
    () =>
      rows.filter((l) => {
        if (kind && l.kind !== kind) return false;
        if (verif && l.verification.status !== verif) return false;
        if (status && l.status !== status) return false;
        if (q.trim()) {
          const t = q.trim().toLowerCase();
          if (!`${l.name} ${l.district} ${l.locality} ${l.category}`.toLowerCase().includes(t)) return false;
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, q, kind, verif, status, version],
  );

  return (
    <>
      <PageTitle
        title={kindFilter ? `${ORG_KINDS[kindFilter]}s` : "Organizations"}
        description="Manage schools, colleges, universities, preschools, consultancies, employers, and other educational organizations. Verification is recorded separately and is never granted by payment."
        action={<Button onClick={() => router.push("/admin/organizations/new")}>New organization</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-2 text-[12px]">
        {(Object.keys(VERIFICATION_LABEL) as VerificationStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setVerif((cur) => (cur === st ? "" : st))}
            className="chip"
            data-active={verif === st}
          >
            {VERIFICATION_LABEL[st]} ({counts[st]})
          </button>
        ))}
      </div>
      <Card>
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <TextInput label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, district, category" />
          {!kindFilter && (
            <Select
              label="Type"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              options={[{ value: "", label: "All types" }, ...Object.entries(ORG_KINDS).map(([value, label]) => ({ value, label }))]}
            />
          )}
          <Select
            label="Verification"
            value={verif}
            onChange={(e) => setVerif(e.target.value)}
            options={[{ value: "", label: "All" }, ...Object.entries(VERIFICATION_LABEL).map(([value, label]) => ({ value, label }))]}
          />
          <Select
            label="Listing status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: "", label: "All" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
              { value: "archived", label: "Archived" },
            ]}
          />
        </div>
        {bulkMsg && <div className="mb-4"><Notice kind={bulkMsg.kind}>{bulkMsg.text}</Notice></div>}
        {selected.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-black/[0.08] bg-[#f5f4f0] px-4 py-2.5 text-[13px]">
            <span className="font-medium text-[#16181d]">{selected.length} selected</span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  const r = bulkSetListingStatus(selected, "published");
                  if (r.ok) { setBulkMsg({ kind: "success", text: `Published ${selected.length} record(s).` }); setSelected([]); }
                  else setBulkMsg({ kind: "error", text: r.error ?? "Bulk update failed." });
                }}
              >
                Publish selected
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const r = bulkSetListingStatus(selected, "draft");
                  if (r.ok) { setBulkMsg({ kind: "success", text: `Moved ${selected.length} record(s) to draft.` }); setSelected([]); }
                  else setBulkMsg({ kind: "error", text: r.error ?? "Bulk update failed." });
                }}
              >
                Move to draft
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (!window.confirm(`Archive ${selected.length} selected organization(s)?`)) return;
                  const r = bulkSetListingStatus(selected, "archived");
                  if (r.ok) { setBulkMsg({ kind: "success", text: `Archived ${selected.length} record(s).` }); setSelected([]); }
                  else setBulkMsg({ kind: "error", text: r.error ?? "Bulk update failed." });
                }}
              >
                Archive selected
              </Button>
              <button type="button" onClick={() => setSelected([])} className="px-2 text-[12px] text-[#6e7178] hover:underline">Clear</button>
            </div>
          </div>
        )}
        {rows.length === 0 ? (
          <Empty title="No organizations yet" text="Create the first organization profile. Only information you have checked should be published." />
        ) : filtered.length === 0 ? (
          <Empty title="No matching organizations" text="Change the search or filters." />
        ) : (
          <Table
            head={[
              <input
                key="all"
                type="checkbox"
                aria-label="Select all organizations"
                checked={filtered.length > 0 && filtered.every((l) => selected.includes(l.id))}
                onChange={(e) => setSelected(e.target.checked ? filtered.map((l) => l.id) : [])}
                className="accent-[#1f3a93]"
              />,
              "Name",
              "Type",
              "District",
              "Verification",
              "Status",
              "Featured",
              "",
            ]}
          >
            {filtered.map((l) => (
              <tr key={l.id}>
                <td className="px-2 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${l.name}`}
                    checked={selected.includes(l.id)}
                    onChange={(e) =>
                      setSelected((prev) => (e.target.checked ? [...prev, l.id] : prev.filter((id) => id !== l.id)))
                    }
                    className="accent-[#1f3a93]"
                  />
                </td>
                <td className="px-2 py-3 font-medium">{l.name}</td>
                <td className="px-2 py-3 text-[#424245]">{ORG_KINDS[l.kind]}</td>
                <td className="px-2 py-3 text-[#424245]">{l.district || "Not listed"}</td>
                <td className="px-2 py-3">
                  <Pill tone={VERIFY_TONE[l.verification.status]}>{VERIFICATION_LABEL[l.verification.status]}</Pill>
                </td>
                <td className="px-2 py-3">
                  <Pill tone={l.status === "published" ? "green" : l.status === "draft" ? "amber" : "gray"}>{l.status}</Pill>
                </td>
                <td className="px-2 py-3">{l.featured ? <Pill tone="blue">Featured</Pill> : <span className="text-[#86868b]">Not listed</span>}</td>
                <td className="px-2 py-3 text-right">
                  <Link href={`/admin/organizations/${l.id}`} className="font-medium text-[#1f3a93] hover:underline">
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

export function OrgForm({ listing, initialKind = "college" }: { listing?: Listing; initialKind?: OrgKind }) {
  const router = useRouter();
  const [f, setF] = useState<Form>(() => toForm(listing, initialKind));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const categories = loadData().categories.org;
  const localities = loadData().localities;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }));
  const districts = f.province ? PROVINCES.find((p) => p.slug === f.province)?.districts ?? [] : ALL_DISTRICTS;

  const submit = () => {
    setError("");
    setSaved("");
    const res = saveListing(listing?.id ?? null, {
      kind: f.kind,
      name: f.name.trim(),
      category: f.category,
      instituteType: f.instituteType,
      establishedYear: f.establishedYear ? Number(f.establishedYear) : null,
      district: f.district,
      province: provinceOfDistrict(f.district)?.name ?? "",
      locality: f.locality.trim(),
      address: f.address.trim(),
      phones: f.phones.split(",").map((p) => p.trim()).filter(Boolean),
      whatsapp: f.whatsapp.trim(),
      email: f.email.trim(),
      website: f.website.trim(),
      mapUrl: f.mapUrl.trim(),
      logo: f.logo,
      image: f.image,
      bannerImage: f.bannerImage,
      gallery: f.gallery,
      logoSize: f.logoSize,
      logoPosition: f.logoPosition,
      description: f.description.trim(),
      courses: parseCourses(f.courses),
      admissions: f.admissions.trim(),
      scholarships: f.scholarships.trim(),
      facilities: f.facilities.trim(),
      studentSupport: f.studentSupport.trim(),
      status: f.status,
      featured: listing?.featured ?? false,
      slug: f.slug.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? "Could not save.");
      return;
    }
    if (listing) {
      setSaved("Changes saved.");
    } else {
      router.push(`/admin/organizations/${res.id}`);
    }
  };

  return (
    <>
      <PageTitle
        title={listing ? listing.name : "New organization"}
        description="Only information you have checked should be entered. Verification, academic links, consultancy licences and scores are managed on the profile page."
        action={
          <Link href="/admin/organizations" className="text-[13px] font-medium text-[#1f3a93] hover:underline">
            ← All organizations
          </Link>
        }
      />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5" noValidate>
        {error && <Notice kind="error">{error}</Notice>}
        {saved && <Notice kind="success">{saved}</Notice>}

        <Card title="Basic information">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Organization type" value={f.kind} onChange={(e) => set("kind", e.target.value as OrgKind)} options={Object.entries(ORG_KINDS).map(([value, label]) => ({ value, label }))} />
            <TextInput label="Name *" value={f.name} onChange={(e) => set("name", e.target.value)} required />
            <Select label="Category" value={f.category} onChange={(e) => set("category", e.target.value)} options={[{ value: "", label: "Choose a category" }, ...categories.map((c) => ({ value: c, label: c }))]} />
            <Select label="Ownership" value={f.instituteType} onChange={(e) => set("instituteType", e.target.value)} options={TYPE_OPTIONS} />
            <TextInput label="Established year" type="number" value={f.establishedYear} onChange={(e) => set("establishedYear", e.target.value)} />
            <TextInput label="Web address (slug)" hint="optional" value={f.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto from name" />
          </div>
        </Card>

        <Card title="Location">
          <div className="grid gap-4 md:grid-cols-3">
            <Select label="Province" value={f.province} onChange={(e) => setF((p) => ({ ...p, province: e.target.value, district: "", locality: "" }))} options={[{ value: "", label: "All provinces" }, ...PROVINCES.map((p) => ({ value: p.slug, label: p.name }))]} />
            <Select label="District" value={f.district} onChange={(e) => { const dist = e.target.value; setF((p) => ({ ...p, district: dist, province: provinceOfDistrict(dist)?.slug ?? p.province, locality: "" })); }} options={[{ value: "", label: "Choose a district" }, ...districts.map((d) => ({ value: d, label: d }))]} />
            <div>
              <Select
                label="Locality"
                value={localities.some((l) => l.district === f.district && l.name === f.locality) ? f.locality : ""}
                onChange={(e) => set("locality", e.target.value)}
                options={[{ value: "", label: f.district ? "Choose or type below" : "Choose a district first" }, ...localities.filter((l) => l.district === f.district).map((l) => ({ value: l.name, label: `${l.name} (${l.type})` }))]}
              />
              <div className="mt-2">
                <TextInput label="Or type locality" hint="municipality / ward / area" value={f.locality} onChange={(e) => set("locality", e.target.value)} />
              </div>
            </div>
            <div className="md:col-span-2">
              <TextInput label="Address" value={f.address} onChange={(e) => set("address", e.target.value)} />
            </div>
            <TextInput label="Google Maps link" hint="https://" value={f.mapUrl} onChange={(e) => set("mapUrl", e.target.value)} />
          </div>
        </Card>

        <Card title="Contact details">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Phone numbers" hint="comma separated" value={f.phones} onChange={(e) => set("phones", e.target.value)} placeholder="01-4123456, 9801234567" />
            <TextInput label="WhatsApp number" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="9801234567" />
            <TextInput label="Email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
            <TextInput label="Official website" hint="https://" value={f.website} onChange={(e) => set("website", e.target.value)} />
          </div>
          <p className="mt-3 text-[12px] text-[#86868b]">Enter only contact details confirmed from the organization or its official website. Nothing is invented or filled automatically.</p>
        </Card>

        <Card title="Profile header">
          <p className="mb-4 text-[12.5px] leading-relaxed text-[#6e7178]">
            The institution name, the logo and the cover banner are edited separately. The logo is placed over the banner on the
            public profile and never inside the banner image itself.
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Institution name</p>
              <p className="mt-2 text-[14px] font-medium text-[#16181d]">{f.name || "Add the institution name in Basic information above"}</p>
              <p className="mt-1 text-[12px] text-[#6e7178]">Edit the name in Basic information. It is separate from the logo and cover photo.</p>
            </div>
            <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Logo</p>
              <ImageField label="Institution logo" value={f.logo} onChange={(v) => set("logo", v)} maxBytes={LIMITS.logoBytes} hint="Use only logos the organization is authorised to publish" />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Select
                  label="Logo size"
                  value={f.logoSize}
                  onChange={(e) => set("logoSize", e.target.value as "small" | "medium" | "large")}
                  options={[
                    { value: "small", label: "Small (64 px)" },
                    { value: "medium", label: "Medium (80 px)" },
                    { value: "large", label: "Large (104 px)" },
                  ]}
                />
                <Select
                  label="Logo position"
                  value={f.logoPosition}
                  onChange={(e) => set("logoPosition", e.target.value as "bottom-left" | "top-left")}
                  options={[
                    { value: "bottom-left", label: "Overlapping the banner, bottom left" },
                    { value: "top-left", label: "Inside the banner, top left" },
                  ]}
                />
              </div>
              <div className="mt-3">
                <ProfileHeaderPreview
                  name={f.name}
                  logo={f.logo}
                  bannerImage={f.bannerImage ?? f.image}
                  logoSize={f.logoSize}
                  logoPosition={f.logoPosition}
                  kind={f.kind === "university" ? "university" : f.kind === "school" || f.kind === "preschool" ? "school" : "college"}
                />
              </div>
              </div>
            </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Cover banner</p>
              <ImageField label="Wide campus photograph" value={f.bannerImage ?? null} onChange={(v) => set("bannerImage", v)} hint="Shown as a wide banner at the top of the public profile" />
            </div>
            <div className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Directory image</p>
              <ImageField label="Campus or listing image" value={f.image} onChange={(v) => set("image", v)} hint="Used on directory cards and when no cover banner is set" />
            </div>
          </div>
        </Card>

        <Card title="Photos & gallery">
          <p className="mb-4 text-[12.5px] leading-relaxed text-[#6e7178]">
            Add campus, classroom, library or event photographs here. Save the profile to keep the changes, then use Preview to check the public gallery.
          </p>
          <GalleryManager photos={f.gallery} onChange={(gallery) => set("gallery", gallery)} maxPhotos={24} />
        </Card>

        <Card title="Description, courses, facilities and support">
          <div className="grid gap-4">
            <TextArea label="About the organization" value={f.description} onChange={(e) => set("description", e.target.value)} />
            <TextArea label="Courses or services (display lines)" hint="one per line: name | duration | fee" value={f.courses} onChange={(e) => set("courses", e.target.value)} placeholder="BSc CSIT | 4 years | Confirm with institution" />
            <div className="grid gap-4 md:grid-cols-2">
              <TextArea label="Admission information" value={f.admissions} onChange={(e) => set("admissions", e.target.value)} />
              <TextArea label="Scholarships" value={f.scholarships} onChange={(e) => set("scholarships", e.target.value)} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <TextArea label="Facilities" hint="one per line" value={f.facilities} onChange={(e) => set("facilities", e.target.value)} />
              <TextArea label="Student support information" hint="counselling, library hours, accessibility" value={f.studentSupport} onChange={(e) => set("studentSupport", e.target.value)} />
            </div>
          </div>
        </Card>

        <Card title="Publication">
          <div className="grid gap-4 md:grid-cols-3">
            <Select label="Listing status" value={f.status} onChange={(e) => set("status", e.target.value as Listing["status"])} options={[{ value: "draft", label: "Draft (hidden from the public)" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} />
          </div>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit">{listing ? "Save changes" : "Create organization"}</Button>
          <Button variant="secondary" onClick={() => router.push("/admin/organizations")}>Cancel</Button>
        </div>
      </form>
    </>
  );
}

import { PreviewFrame, sitePreviewUrl } from "@/components/admin/PreviewFrame";
import { ProfileMediaEditor } from "@/components/admin/ProfileMediaEditor";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { ProfileHeaderPreview } from "@/components/admin/ProfileHeaderPreview";
import type { GalleryImage } from "@/lib/admin-types";

export function OrgDetail({ id }: { id: string }) {
  useAdminSync();
  const router = useRouter();
  const data = loadData();
  const listing = data.listings.find((l) => l.id === id);
  const [tab, setTab] = useState("verification");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  if (!listing) {
    return (
      <>
        <PageTitle title="Organization not found" />
        <Empty title="This record no longer exists" text="It may have been archived or removed." />
      </>
    );
  }

  const notifyMsg = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  const expired = Boolean(listing.verification.expiresAt && listing.verification.expiresAt < todayStr());

  const tabItems = [
    { id: "verification", label: "Verification & evidence" },
    ...(listing.kind === "college" || listing.kind === "school" ? [{ id: "links", label: "Academic links" }] : []),
    ...(listing.kind === "consultancy" ? [{ id: "consultancy", label: "Licence & representation" }] : []),
    ...(listing.kind === "college" || listing.kind === "school" || listing.kind === "preschool" || listing.kind === "university" ? [{ id: "score", label: "Objective score" }] : []),
    { id: "profile", label: "Profile" },
    { id: "media", label: "Cover & gallery" },
  ];

  return (
    <>
      <PageTitle
        title={listing.name}
        description={`${ORG_KINDS[listing.kind]} · ${listing.district || "No district"}${listing.locality ? ` · ${listing.locality}` : ""}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setPreviewOpen(true)}>Preview</Button>
            <Button variant="secondary" onClick={() => router.push(`/admin/organizations/${id}/edit`)}>Edit profile</Button>
            <Link href="/admin/organizations" className="self-center text-[13px] font-medium text-[#1f3a93] hover:underline">← All</Link>
          </div>
        }
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind === "error" ? "error" : "success"}>{msg.text}</Notice></div>}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Pill tone={VERIFY_TONE[listing.verification.status]}>{VERIFICATION_LABEL[listing.verification.status]}</Pill>
        <Pill tone={listing.status === "published" ? "green" : listing.status === "draft" ? "amber" : "gray"}>{listing.status}</Pill>
        {listing.featured && <Pill tone="blue">Featured</Pill>}
        {expired && <Pill tone="red">Verification expired</Pill>}
        {listingIsVerified(listing) && <Pill tone="green">Shown as verified</Pill>}
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {listing.status !== "published" && <Button onClick={() => notifyMsg(setListingStatus(listing.id, "published"), "Published.")}>Publish</Button>}
        {listing.status === "published" && <Button variant="secondary" onClick={() => notifyMsg(setListingStatus(listing.id, "draft"), "Unpublished (moved to draft).")}>Unpublish</Button>}
        <Button variant="secondary" onClick={() => {
          const nextFeatured = !listing.featured;
          notifyMsg(setFeatured(listing.id, nextFeatured), nextFeatured ? "Featured on directory." : "Removed from featured.");
        }}>
          {listing.featured ? "Remove featured" : "Feature listing"}
        </Button>
        {listing.status !== "archived" ? (
          <Button variant="danger" onClick={() => { if (window.confirm("Archive this listing? It will be hidden from the public but kept for records.")) notifyMsg(setListingStatus(listing.id, "archived"), "Archived."); }}>Archive</Button>
        ) : (
          <Button variant="secondary" onClick={() => notifyMsg(setListingStatus(listing.id, "draft"), "Restored to draft.")}>Restore to draft</Button>
        )}
      </div>

      <Tabs items={tabItems} active={tab} onChange={setTab} />

      {tab === "verification" && <VerificationPanel key={listing.id} listing={listing} onResult={notifyMsg} />}
      {tab === "links" && <AcademicLinksPanel key={listing.id} listing={listing} onResult={notifyMsg} />}
      {tab === "consultancy" && <ConsultancyPanel key={listing.id} listing={listing} onResult={notifyMsg} />}
      {tab === "score" && <ObjectiveScorePanel key={listing.id} listing={listing} onResult={notifyMsg} />}
      {tab === "media" && <ProfileMediaEditor listing={listing} onResult={notifyMsg} />}
      {tab === "profile" && (
        <Card>
          <dl className="grid gap-3 text-[13.5px] md:grid-cols-2">
            <Row k="Type" v={ORG_KINDS[listing.kind]} />
            <Row k="Category" v={listing.category || "Not listed"} />
            <Row k="Ownership" v={listing.instituteType || "Not listed"} />
            <Row k="Established" v={listing.establishedYear ? String(listing.establishedYear) : "Not listed"} />
            <Row k="Province" v={listing.province || "Not listed"} />
            <Row k="District" v={listing.district || "Not listed"} />
            <Row k="Locality" v={listing.locality || "Not listed"} />
            <Row k="Address" v={listing.address || "Not listed"} />
            <Row k="Phones" v={listing.phones.join(", ") || "Not listed"} />
            <Row k="WhatsApp" v={listing.whatsapp || "Not listed"} />
            <Row k="Email" v={listing.email || "Not listed"} />
            <Row k="Website" v={listing.website || "Not listed"} />
            <Row k="Linked universities" v={String(listing.universityIds?.length ?? 0)} />
            <Row k="Linked degrees" v={String(listing.degreeIds?.length ?? 0)} />
            <Row k="Linked programmes" v={String(listing.programIds?.length ?? 0)} />
            <Row k="Last updated" v={fmtDateTime(listing.updatedAt)} />
          </dl>
          <div className="mt-5">
            <Button variant="outline" onClick={() => router.push(`/admin/organizations/${id}/edit`)}>Edit profile</Button>
          </div>
        </Card>
      )}
      {previewOpen && (
        <PreviewFrame title={`Profile preview: ${listing.name}`} src={sitePreviewUrl(`/preview/${listing.slug}`)} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  );
}

function VerificationPanel({ listing, onResult }: { listing: Listing; onResult: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [vStatus, setVStatus] = useState<VerificationStatus>(listing.verification.status);
  const [vSource, setVSource] = useState(listing.verification.source);
  const [vSourceUrl, setVSourceUrl] = useState(listing.verification.sourceUrl ?? "");
  const [vExpiry, setVExpiry] = useState(listing.verification.expiresAt ?? "");
  const [vNotes, setVNotes] = useState(listing.verification.notes);
  const [docName, setDocName] = useState("");
  const [docKind, setDocKind] = useState("Registration / approval");
  const [docNote, setDocNote] = useState("");

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <Card title="Verification & evidence">
        <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">
          Verified means checked against a named official source with supporting evidence. Payments, sponsorships, and featured status never change this status.
        </p>
        <div className="grid gap-4">
          <Select label="Verification status" value={vStatus} onChange={(e) => setVStatus(e.target.value as VerificationStatus)} options={Object.entries(VERIFICATION_LABEL).map(([value, label]) => ({ value, label }))} />
          <TextInput label="Information source" hint="required to verify" value={vSource} onChange={(e) => setVSource(e.target.value)} placeholder="e.g. Official university affiliation letter dated 2026-01-10" />
          <TextInput label="Official source URL" hint="https:// (optional)" value={vSourceUrl} onChange={(e) => setVSourceUrl(e.target.value)} />
          <TextInput label="Verification expiry date" type="date" value={vExpiry} onChange={(e) => setVExpiry(e.target.value)} />
          <TextArea label="Reviewer notes" value={vNotes} onChange={(e) => setVNotes(e.target.value)} />
          <div>
            <Button onClick={() => {
              const r = setVerification(listing.id, vStatus, {
                source: vSource,
                sourceUrl: vSourceUrl,
                expiresAt: vExpiry || null,
                notes: vNotes,
              });
              onResult(r, `Verification set to “${VERIFICATION_LABEL[vStatus]}”.`);
            }}>
              Save verification
            </Button>
          </div>
          <p className="text-[12px] text-[#86868b]">
            Verified on: {fmtDate(listing.verification.verifiedAt)} · Last reviewed: {fmtDate(listing.verification.lastReviewedAt)} · Expires: {fmtDate(listing.verification.expiresAt)}
          </p>
        </div>
      </Card>

      <div className="grid gap-5">
        <Card title="Supporting documents">
          <p className="mb-3 text-[12.5px] text-[#86868b]">
            Record document metadata and what it checks. In this browser prototype files themselves are not uploaded to a server; store confidential files only in secure production storage.
          </p>
          <div className="grid gap-3">
            <TextInput label="Document name" value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="e.g. Ministry approval letter 2026" />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Document type" value={docKind} onChange={(e) => setDocKind(e.target.value)} />
              <TextInput label="Note / reference" value={docNote} onChange={(e) => setDocNote(e.target.value)} />
            </div>
            <div>
              <Button variant="secondary" onClick={() => {
                const r = addDocument(listing.id, docName, "", docKind, docNote);
                onResult(r, "Supporting document recorded.");
                if (r.ok) { setDocName(""); setDocNote(""); }
              }}>
                Record document
              </Button>
            </div>
          </div>
          <ul className="mt-4 divide-y divide-black/[0.06]">
            {listing.verification.documents.length === 0 && <li className="py-2 text-[13px] text-[#6e7178]">No documents recorded.</li>}
            {listing.verification.documents.map((d, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-2 text-[13px]">
                <span>
                  <span className="font-medium">{d.name}</span>
                  {(d.kind || d.note) && <span className="block text-[11.5px] text-[#6e7178]">{[d.kind, d.note].filter(Boolean).join(" · ")}</span>}
                </span>
                <span className="shrink-0 text-[#86868b]">{fmtDate(d.addedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Verification and edit history">
          {listing.history.length === 0 ? (
            <p className="text-[13px] text-[#6e7178]">No history yet.</p>
          ) : (
            <ol className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
              {listing.history.map((h, i) => (
                <li key={i} className="border-l-2 border-black/[0.08] pl-3 text-[13px]">
                  <p className="font-medium text-[#16181d]">{h.note}</p>
                  <p className="text-[12px] text-[#86868b]">{fmtDateTime(h.at)} · {h.actor}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}

function AcademicLinksPanel({ listing, onResult }: { listing: Listing; onResult: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const data = loadData();
  const universities = data.listings
    .filter((l) => l.kind === "university" && l.status !== "archived")
    .map((l) => ({ id: publicIdForListing(l), name: l.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const [uniIds, setUniIds] = useState<number[]>(listing.universityIds ?? []);
  const [degIds, setDegIds] = useState<number[]>(listing.degreeIds ?? []);
  const [progIds, setProgIds] = useState<number[]>(listing.programIds ?? []);
  const [filter, setFilter] = useState("");

  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const term = filter.trim().toLowerCase();

  return (
    <Card title="Structured academic relationships">
      <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">
        Link this institution directly to affiliating universities, degrees, and programmes. These links power directory filters, university pages, college comparison, the match quiz, and &ldquo;Suggested Colleges by Course&rdquo;.
      </p>
      <div className="mb-4 max-w-sm">
        <TextInput label="Filter degrees & programmes" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="e.g. CSIT, BBA, MBBS" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Affiliated universities ({uniIds.length})</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-[12px] border border-black/[0.07] p-3">
            {universities.map((u) => (
              <Check key={u.id} label={u.name} checked={uniIds.includes(u.id)} onChange={() => setUniIds((p) => toggle(p, u.id))} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Degrees offered ({degIds.length})</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-[12px] border border-black/[0.07] p-3">
            {data.degrees
              .filter((d) => !term || `${d.title} ${d.shortName}`.toLowerCase().includes(term))
              .map((d) => (
                <Check key={d.id} label={d.shortName ? `${d.shortName}: ${d.title}` : d.title} checked={degIds.includes(d.id)} onChange={() => setDegIds((p) => toggle(p, d.id))} />
              ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Programmes ({progIds.length})</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-[12px] border border-black/[0.07] p-3">
            {data.programs
              .filter((p) => !term || `${p.title} ${p.code}`.toLowerCase().includes(term))
              .map((p) => (
                <Check key={p.id} label={p.code ? `${p.code}: ${p.title}` : p.title} checked={progIds.includes(p.id)} onChange={() => setProgIds((prev) => toggle(prev, p.id))} />
              ))}
          </div>
        </div>
      </div>
      <div className="mt-5">
        <Button onClick={() => onResult(setListingRelationships(listing.id, { universityIds: uniIds, degreeIds: degIds, programIds: progIds }), "Academic relationships saved and published.")}>
          Save academic links
        </Button>
      </div>
    </Card>
  );
}

function ConsultancyPanel({ listing, onResult }: { listing: Listing; onResult: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const c = listing.consultancy ?? emptyConsultancyEvidence();
  const [regNo, setRegNo] = useState(c.registrationNumber);
  const [licNo, setLicNo] = useState(c.licenceNumber);
  const [licAuth, setLicAuth] = useState(c.licenceAuthority);
  const [licValid, setLicValid] = useState(c.licenceValidUntil ?? "");
  const [licVerified, setLicVerified] = useState(c.licenceVerified);
  const [licNote, setLicNote] = useState(c.licenceNote);
  const [dests, setDests] = useState(c.destinations.join(", "));

  const [repUni, setRepUni] = useState("");
  const [repCountry, setRepCountry] = useState("");
  const [repSource, setRepSource] = useState("Consultancy-provided claim");
  const [repNote, setRepNote] = useState("");

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Registration & licence record">
        <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">
          Do not mark a licence verified unless you have inspected the official record (for example via the Ministry of Education portal / gazetted authority). Under Nepal&rsquo;s 2083 Regulations, confirm the issuing authority and validity date carefully.
        </p>
        <div className="grid gap-4">
          <TextInput label="Business registration number" value={regNo} onChange={(e) => setRegNo(e.target.value)} />
          <TextInput label="Applicable licence number" value={licNo} onChange={(e) => setLicNo(e.target.value)} />
          <TextInput label="Licence issuing authority" value={licAuth} onChange={(e) => setLicAuth(e.target.value)} placeholder="e.g. Ministry of Education, Science and Technology" />
          <TextInput label="Licence valid until" type="date" value={licValid} onChange={(e) => setLicValid(e.target.value)} />
          <TextInput label="Destination countries" hint="comma separated" value={dests} onChange={(e) => setDests(e.target.value)} />
          <TextArea label="Evidence / reviewer note" value={licNote} onChange={(e) => setLicNote(e.target.value)} />
          <Check label="Licence verified against inspected evidence" checked={licVerified} onChange={setLicVerified} />
          <div>
            <Button onClick={() => {
              const r = saveConsultancyEvidence(listing.id, {
                registrationNumber: regNo,
                licenceNumber: licNo,
                licenceAuthority: licAuth,
                licenceValidUntil: licValid || null,
                licenceVerified: licVerified,
                licenceNote: licNote,
                destinations: dests.split(",").map((s) => s.trim()).filter(Boolean),
              });
              onResult(r, "Consultancy licence record saved.");
            }}>
              Save licence record
            </Button>
          </div>
          {c.licenceVerifiedAt && <p className="text-[12px] text-[#1a7a45]">Licence checked on {fmtDate(c.licenceVerifiedAt)}.</p>}
        </div>
      </Card>

      <Card title="University representation claims">
        <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">
          Public pages display unverified claims explicitly as &ldquo;Consultancy-provided claim: unverified&rdquo;. Mark verified only after inspecting official university evidence.
        </p>
        <div className="grid gap-3 rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4">
          <TextInput label="University name *" value={repUni} onChange={(e) => setRepUni(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput label="Country" value={repCountry} onChange={(e) => setRepCountry(e.target.value)} />
            <TextInput label="Claim source" value={repSource} onChange={(e) => setRepSource(e.target.value)} />
          </div>
          <TextInput label="Evidence note" value={repNote} onChange={(e) => setRepNote(e.target.value)} />
          <div>
            <Button variant="secondary" onClick={() => {
              const r = addConsultancyRepresentation(listing.id, { universityName: repUni, country: repCountry, claimSource: repSource, evidenceNote: repNote });
              onResult(r, "Representation claim added as unverified.");
              if (r.ok) { setRepUni(""); setRepCountry(""); setRepNote(""); }
            }}>
              Add claim
            </Button>
          </div>
        </div>
        <ul className="mt-4 divide-y divide-black/[0.06]">
          {c.representations.length === 0 && <li className="py-3 text-[13px] text-[#6e7178]">No representation claims recorded.</li>}
          {c.representations.map((rep) => (
            <li key={rep.id} className="flex flex-col gap-2 py-3 text-[13px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#16181d]">{rep.universityName}{rep.country ? ` (${rep.country})` : ""}</p>
                  <p className="text-[12px] text-[#6e7178]">{rep.claimSource}{rep.evidenceNote ? ` · ${rep.evidenceNote}` : ""}</p>
                </div>
                <Pill tone={rep.verified ? "green" : "amber"}>{rep.verified ? "Verified" : "Unverified claim"}</Pill>
              </div>
              <div className="flex gap-3 text-[12px]">
                <button type="button" className="font-medium text-[#1f3a93] hover:underline" onClick={() => {
                  const nextVerified = !rep.verified;
                  onResult(setConsultancyRepresentationVerified(listing.id, rep.id, nextVerified), nextVerified ? "Representation verified." : "Marked unverified.");
                }}>
                  {rep.verified ? "Mark unverified" : "Verify"}
                </button>
                <button type="button" className="font-medium text-[#9b1c1c] hover:underline" onClick={() => onResult(removeConsultancyRepresentation(listing.id, rep.id), "Removed.")}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function ObjectiveScorePanel({ listing, onResult }: { listing: Listing; onResult: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const entityType = listing.kind === "university" ? "university" : "institution";
  const entityId = publicIdForListing(listing);
  const existing = loadData().scores.find((s) => s.entityType === entityType && s.entityId === entityId);

  const [criteria, setCriteria] = useState<Record<string, AdminScoreEntry>>(() => {
    const out: Record<string, AdminScoreEntry> = {};
    for (const c of SCORE_CRITERIA) {
      out[c.key] = existing?.criteria[c.key] ?? { score: null, verified: false, note: "", source: "" };
    }
    return out;
  });

  const patch = (key: string, next: Partial<AdminScoreEntry>) =>
    setCriteria((prev) => ({ ...prev, [key]: { ...prev[key], ...next } }));

  return (
    <Card title="Seven-criterion objective score">
      <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">
        Only verified criteria contribute to the overall score. Unverified criteria are shown as &ldquo;Pending verification&rdquo;. Advertising and sponsorship never modify these values.
      </p>
      <div className="space-y-4">
        {SCORE_CRITERIA.map((c) => {
          const val = criteria[c.key];
          return (
            <div key={c.key} className="grid gap-3 rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-4">
                <p className="text-[13.5px] font-semibold text-[#16181d]">{c.label} <span className="font-normal text-[#6e7178]">({c.weight}%)</span></p>
                <p className="mt-0.5 text-[11.5px] text-[#6e7178]">{c.description}</p>
              </div>
              <div className="md:col-span-2">
                <TextInput label="Score (0–100)" type="number" min={0} max={100} value={val.score === null ? "" : String(val.score)} onChange={(e) => patch(c.key, { score: e.target.value === "" ? null : Number(e.target.value) })} />
              </div>
              <div className="md:col-span-3">
                <TextInput label="Evidence source" value={val.source} onChange={(e) => patch(c.key, { source: e.target.value })} />
              </div>
              <div className="md:col-span-3 space-y-2">
                <TextInput label="Note" value={val.note} onChange={(e) => patch(c.key, { note: e.target.value })} />
                <Check label="Verified" checked={val.verified} onChange={(v) => patch(c.key, { verified: v })} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button onClick={() => onResult(saveObjectiveScore(entityType, entityId, criteria), "Objective score saved.")}>
          Save objective score
        </Button>
        <p className="text-[13px] text-[#6e7178]">
          Current verified overall: <strong className="text-[#16181d]">{existing?.overallScore !== null && existing?.overallScore !== undefined ? `${existing.overallScore}/100` : "Pending"}</strong> ({existing?.verifiedCriteriaCount ?? 0}/7 criteria verified)
        </p>
      </div>
    </Card>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-6 border-b border-black/[0.06] pb-2">
      <dt className="text-[#6e7178]">{k}</dt>
      <dd className="text-right font-medium text-[#16181d]">{v}</dd>
    </div>
  );
}
