// Nepal location hierarchy: Province → District → Locality (municipality / rural municipality / city).
// Provinces and the 77 districts are the established administrative divisions of Nepal.
// Official municipalities and wards are NOT hardcoded here: starter city names from
// catalog-seed.ts are synced as "Other / Locality", and the Super Admin adds confirmed
// municipalities and localities in Admin → Locations.

export type Province = { slug: string; name: string; districts: string[] };

export const PROVINCES: Province[] = [
  {
    slug: "koshi",
    name: "Koshi Province",
    districts: ["Bhojpur", "Dhankuta", "Ilam", "Jhapa", "Khotang", "Morang", "Okhaldhunga", "Panchthar", "Sankhuwasabha", "Solukhumbu", "Sunsari", "Taplejung", "Terhathum", "Udayapur"],
  },
  {
    slug: "madhesh",
    name: "Madhesh Province",
    districts: ["Bara", "Dhanusha", "Mahottari", "Parsa", "Rautahat", "Saptari", "Sarlahi", "Siraha"],
  },
  {
    slug: "bagmati",
    name: "Bagmati Province",
    districts: ["Bhaktapur", "Chitwan", "Dhading", "Dolakha", "Kathmandu", "Kavrepalanchok", "Lalitpur", "Makwanpur", "Nuwakot", "Ramechhap", "Rasuwa", "Sindhuli", "Sindhupalchok"],
  },
  {
    slug: "gandaki",
    name: "Gandaki Province",
    districts: ["Baglung", "Gorkha", "Kaski", "Lamjung", "Manang", "Mustang", "Myagdi", "Nawalpur", "Parbat", "Syangja", "Tanahun"],
  },
  {
    slug: "lumbini",
    name: "Lumbini Province",
    districts: ["Arghakhanchi", "Banke", "Bardiya", "Dang", "Gulmi", "Kapilvastu", "Palpa", "Parasi", "Pyuthan", "Rolpa", "Rukum East", "Rupandehi"],
  },
  {
    slug: "karnali",
    name: "Karnali Province",
    districts: ["Dailekh", "Dolpa", "Humla", "Jajarkot", "Jumla", "Kalikot", "Mugu", "Rukum West", "Salyan", "Surkhet"],
  },
  {
    slug: "sudurpashchim",
    name: "Sudurpashchim Province",
    districts: ["Achham", "Baitadi", "Bajhang", "Bajura", "Dadeldhura", "Darchula", "Doti", "Kailali", "Kanchanpur"],
  },
];

export const ALL_DISTRICTS: string[] = PROVINCES.flatMap((p) => p.districts);

export function provinceOfDistrict(district: string | null | undefined): Province | null {
  if (!district) return null;
  return PROVINCES.find((p) => p.districts.includes(district)) ?? null;
}

export const LOCALITY_TYPES = [
  "Metropolitan City",
  "Sub-Metropolitan City",
  "Municipality",
  "Rural Municipality",
  "Other / Locality",
] as const;
