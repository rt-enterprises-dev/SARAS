import { safeHttpUrl } from "@/lib/site";
import Link from "@/shims/next-link";
import { Reveal } from "@/components/motion";

export type ProgrammeRow = {
  title: string;
  duration?: string | null;
  fee?: string | null;
  href?: string | null;
};

export function ProfileAtAGlance({ degrees, affiliation, location, admission }: { degrees: number; affiliation: string | null; location: string; admission: string }) {
  const facts = [
    { label: "Degrees listed", value: String(degrees) },
    { label: "Affiliation", value: affiliation || "Not listed yet" },
    { label: "Location", value: location },
    { label: "Admission status", value: admission },
  ];
  return (
    <Reveal y={12}>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className="rounded-[16px] border border-black/[0.07] bg-[#fbfbfa] px-4 py-4 md:px-5">
            <dt className="text-[12px] font-medium text-[#6e7178]">{fact.label}</dt>
            <dd className="mt-1.5 text-[14px] font-semibold leading-snug text-[#16181d] md:text-[15px]">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </Reveal>
  );
}

export function ProgrammeTable({ programmes }: { programmes: ProgrammeRow[] }) {
  if (programmes.length === 0) {
    return <p className="text-[14px] leading-relaxed text-[#6e7178]">No programme details have been published yet. Contact the institution for current courses, fees and admission requirements.</p>;
  }
  return (
    <>
      <p className="mb-4 text-[13.5px] leading-relaxed text-[#6e7178]">Listed programmes are shown below. Duration and fees should be confirmed with the institution before applying.</p>
      <div className="max-w-full overflow-x-auto rounded-[14px] border border-black/[0.07]">
        <table className="w-full min-w-[460px] border-collapse text-left text-[13.5px]">
          <thead className="bg-[#f5f4f0] text-[#424245]">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Programme</th>
              <th scope="col" className="px-4 py-3 font-semibold">Duration</th>
              <th scope="col" className="px-4 py-3 font-semibold">Fees</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {programmes.map((programme, index) => (
              <tr key={`${programme.title}-${index}`} className="hover:bg-[#fbfbfa]">
                <th scope="row" className="px-4 py-4 font-medium text-[#16181d]">
                  {programme.href ? <Link href={programme.href} className="text-[#1f3a93] hover:underline">{programme.title} ›</Link> : programme.title}
                </th>
                <td className="whitespace-nowrap px-4 py-4 text-[#424245]">{programme.duration || "Not listed"}</td>
                <td className="px-4 py-4 text-[#424245]">{programme.fee || "Confirm with institution"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ProfileLinksCard({
  accreditation,
  facebook,
  instagram,
  linkedin,
}: {
  accreditation?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
}) {
  const links = [
    { label: "Facebook", href: safeHttpUrl(facebook) },
    { label: "Instagram", href: safeHttpUrl(instagram) },
    { label: "LinkedIn", href: safeHttpUrl(linkedin) },
  ].filter((link) => Boolean(link.href));
  if (!accreditation && links.length === 0) return null;
  return (
    <div className="rounded-[18px] border border-black/[0.07] bg-white p-5">
      <h3 className="mb-3 text-[15px] font-semibold text-[#1d1d1f]">Accreditation &amp; official links</h3>
      {accreditation && <p className="text-[13.5px] leading-relaxed text-[#424245]">{accreditation}</p>}
      {links.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {links.map((link) => (
            <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer nofollow" className="chip">
              {link.label} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
