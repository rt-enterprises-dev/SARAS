/* eslint-disable @next/next/no-img-element */
// Signed-in admin preview for a school or college profile that is not published yet.
// The draft is rendered with the real public profile component and is only visible
// while a Super Admin session exists in this browser.
import { notFound } from "@/shims/next-navigation";
import { store } from "@/db/store";
import { getSession, listingIsVerified, loadData, todayStr } from "@/lib/admin-store";
import { institutionStudyResources } from "@/lib/queries";
import { InstitutionDetail, UniversityDetail } from "@/pages/section-detail";

type Inst = Parameters<typeof InstitutionDetail>[0]["inst"];

export default function PreviewProfilePage({ slug }: { slug: string }) {
  if (!getSession()) {
    return (
      <section className="container py-16">
        <div className="mx-auto max-w-md rounded-[18px] border border-black/[0.07] bg-white p-6 text-center">
          <h1 className="font-display text-[1.35rem] font-semibold tracking-[-0.02em] text-[#16181d]">Admin preview</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#6e7178]">
            Sign in at <a href="#/admin/login" className="font-medium text-[#1f3a93] hover:underline">the admin panel</a> to preview
            unpublished profiles.
          </p>
        </div>
      </section>
    );
  }

  const listing = loadData().listings.find((l) => l.slug === slug);
  if (!listing || (listing.kind !== "college" && listing.kind !== "school" && listing.kind !== "preschool" && listing.kind !== "university")) notFound();

  const levels = listing.levels?.length ? listing.levels : listing.kind === "college" ? ["College"] : ["School"];
  const isVerified = listingIsVerified(listing, todayStr());
  const inst = {
    id: 100000 + listing.num,
    slug: listing.slug,
    name: listing.name,
    levels,
    instituteType: listing.instituteType || null,
    establishedYear: listing.establishedYear,
    websiteUrl: listing.website || null,
    featuredImg: listing.image,
    bannerImage: listing.bannerImage ?? null,
    logo: listing.logo,
    logoSource: listing.logo ? "institution_provided" : null,
    logoVerified: isVerified,
    brochure: null,
    description: listing.description || null,
    content: null,
    metaDescription: listing.description ? listing.description.slice(0, 160) : null,
    faqs: null,
    feeStructure: null,
    placement: null,
    scholarship: listing.scholarships || null,
    facilities: listing.facilities
      .split("\n")
      .map((title) => title.trim())
      .filter(Boolean)
      .map((title) => ({ title })),
    gallery: listing.gallery ?? [],
    bannerAlt: listing.bannerAlt ?? null,
    logoSize: listing.logoSize ?? "large",
    logoPosition: listing.logoPosition ?? "bottom-left",
    accreditation: listing.accreditation ?? null,
    socialFacebook: listing.socialFacebook ?? null,
    socialInstagram: listing.socialInstagram ?? null,
    socialLinkedin: listing.socialLinkedin ?? null,
    programs: listing.courses
      .filter((c) => c.name.trim())
      .map((c) => ({ title: c.name, fee: c.fee || null, duration: c.duration || null })),
    contacts: listing.phones.filter(Boolean).map((contact_number) => ({ contact_number })),
    admissions: listing.admissions ? [{ text: listing.admissions }] : null,
    rankings: null,
    boards: null,
    streams: null,
    googleMapUrl: listing.mapUrl || null,
    district: listing.district || null,
    city: listing.locality || null,
    street: listing.address || null,
    country: "Nepal",
    schoolCategories:
      listing.schoolCategories && listing.schoolCategories.length
        ? listing.schoolCategories
        : listing.category
          ? [listing.category]
          : [],
    ageGroupLabel: null,
    minAgeMonths: null,
    maxAgeMonths: null,
    classesOffered: [],
    curriculumType: null,
    learningEnvironment: null,
    hasTransportation: null,
    transportationVerified: false,
    transportationNote: null,
    admissionRequirements: listing.admissions || null,
    admissionStatus: "unverified",
    admissionDeadline: null,
    admissionUrl: null,
    facultyInfo: null,
    facultyVerified: false,
    verificationStatus: listing.verification.status,
    verifiedAt: listing.verification.verifiedAt ? new Date(listing.verification.verifiedAt) : null,
    sourceUrl: listing.verification.sourceUrl || null,
    sourceNote: listing.verification.source || null,
    orderNo: 50,
    isVerified,
    isReferable: false,
    createdAt: new Date(listing.createdAt),
    updatedAt: new Date(listing.updatedAt),
    degrees: (listing.degreeIds ?? [])
      .map((id) => store.degrees.find((d) => d.id === id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
      .map((d) => ({ id: d.id, title: d.title, slug: d.slug, shortName: d.shortName })),
    universities: (listing.universityIds ?? [])
      .map((id) => store.universities.find((u) => u.id === id))
      .filter((u): u is NonNullable<typeof u> => Boolean(u))
      .map((u) => ({ id: u.id, fullname: u.fullname, slug: u.slug, logo: u.logo })),
    related: [],
  } as unknown as Inst;

  const universityPreview = listing.kind === "university" ? ({
    id: 100000 + listing.num,
    slug: listing.slug,
    fullname: listing.name,
    country: "Nepal",
    state: listing.province || null,
    city: listing.locality || null,
    street: listing.address || null,
    postalCode: null,
    establishedOn: listing.establishedYear ? String(listing.establishedYear) : null,
    typeOfInstitute: listing.instituteType || null,
    qsRanking: null,
    theRanking: null,
    orderNo: 50,
    description: listing.description || null,
    metaDescription: listing.description ? listing.description.slice(0, 160) : null,
    logo: listing.logo,
    logoSource: listing.logo ? "institution_provided" : null,
    logoVerified: isVerified,
    logoSize: listing.logoSize ?? "large",
    logoPosition: listing.logoPosition ?? "bottom-left",
    featuredImage: listing.image,
    bannerImage: listing.bannerImage ?? null,
    bannerAlt: listing.bannerAlt ?? null,
    gallery: listing.gallery ?? [],
    accreditation: listing.accreditation ?? null,
    socialFacebook: listing.socialFacebook ?? null,
    socialInstagram: listing.socialInstagram ?? null,
    socialLinkedin: listing.socialLinkedin ?? null,
    contact: listing.website || listing.email || listing.phones.length
      ? { website_url: listing.website || undefined, email: listing.email || undefined, phone_number: listing.phones.filter(Boolean).join(", ") || undefined }
      : null,
    videos: null,
    programs: listing.courses.filter((course) => course.name.trim()).map((course) => ({ title: course.name, fee: course.fee || null, duration: course.duration || null })),
    levels: null,
    verificationStatus: listing.verification.status,
    verifiedAt: listing.verification.verifiedAt ? new Date(listing.verification.verifiedAt) : null,
    sourceUrl: listing.verification.sourceUrl || null,
    createdAt: new Date(listing.createdAt),
    updatedAt: new Date(listing.updatedAt),
    colleges: store.institutions
      .filter((inst) => (listing.universityIds ?? []).includes(inst.id))
      .map((inst) => ({ id: inst.id, name: inst.name, slug: inst.slug, levels: inst.levels, district: inst.district, featuredImg: inst.featuredImg, logo: inst.logo, isVerified: inst.isVerified })),
  } as unknown as NonNullable<Parameters<typeof UniversityDetail>[0]["preview"]>) : null;

  const section = listing.kind === "college" ? "colleges" : listing.kind === "university" ? "universities" : "schools";

  return (
    <>
      <div className="bg-[#12151b] px-4 py-2.5 text-center text-[12.5px] font-medium text-white">
        Draft preview: this {listing.status} profile is shown only while signed in to the admin panel.
      </div>
      {listing.kind === "university" && universityPreview ? (
        <UniversityDetail slug={listing.slug} preview={universityPreview} />
      ) : (
        <InstitutionDetail
          inst={inst}
          section={section}
          scoreRow={null}
          resources={institutionStudyResources(100000 + listing.num)}
        />
      )}
    </>
  );
}
