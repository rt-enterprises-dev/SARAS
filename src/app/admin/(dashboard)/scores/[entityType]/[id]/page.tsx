import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, Flash } from "@/components/admin/forms";
import { saveScoreAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getScoreRow } from "@/lib/queries";
import { computeOverall, SCORE_CRITERIA, SCORE_METHODOLOGY, toScoreView } from "@/lib/scoring";
import { ScorePanel } from "@/components/score-panel";

export const dynamic = "force-dynamic";

export default async function ScoreEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ entityType: string; id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdmin();
  const { entityType: rawType, id } = await params;
  const sp = await searchParams;
  const entityType = rawType === "university" ? "university" : "institution";
  const entityId = Number.parseInt(id, 10);
  if (!Number.isFinite(entityId)) notFound();

  const entity =
    entityType === "university"
      ? (await db.select().from(s.universities).where(eq(s.universities.id, entityId)).limit(1))[0]
      : (await db.select().from(s.institutions).where(eq(s.institutions.id, entityId)).limit(1))[0];
  if (!entity) notFound();

  const row = await getScoreRow(entityId, entityType);
  const view = toScoreView(row, entityId, entityType);
  const computed = computeOverall(row);
  const name = "fullname" in entity ? entity.fullname : entity.name;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/scores" className="text-[12px] font-medium text-[#1f3a93] hover:underline">
            ← SARAS scores
          </Link>
          <h1 className="font-display mt-1.5 text-[1.5rem] font-semibold tracking-[-0.026em] text-[#16181d]">{name}</h1>
          <p className="mt-1 text-[12px] text-[#6e7178]">
            {entityType === "university" ? "University" : "Institution"} · ID {entityId} ·{" "}
            {row ? "Score record exists" : "No score record yet"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {entityType === "institution" && "slug" in entity && (
            <a href={`/colleges/${entity.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-[36px] !px-3.5 !text-[12.5px]">
              View profile ↗
            </a>
          )}
          <span className="rounded-full bg-black/[0.05] px-3 py-1.5 text-[12px] font-medium text-[#424245] tabular-nums">
            Stored overall: {computed.overall ?? "pending"}
          </span>
        </div>
      </header>

      <Flash error={sp.error} saved={sp.saved} />

      <AdminCard
        title="Seven criteria"
        description="Enter a rating only when you hold the evidence. Tick “verified” to make it count towards the overall score."
      >
        <form action={saveScoreAction} className="space-y-4">
          <input type="hidden" name="entityType" value={entityType} />
          <input type="hidden" name="entityId" value={String(entityId)} />

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.08]">
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Criterion</th>
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Weight</th>
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Score 0–100</th>
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Verified</th>
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Evidence note</th>
                  <th className="px-2 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {SCORE_CRITERIA.map((c) => {
                  const value = row ? (row[c.key] as number | null) : null;
                  const isVerified = row ? Boolean(row[c.verifiedField]) : false;
                  return (
                    <tr key={c.key} className="align-top">
                      <td className="px-2 py-3">
                        <p className="font-medium text-[#16181d]">{c.label}</p>
                        <p className="mt-0.5 max-w-[280px] text-[11px] leading-relaxed text-[#6e7178]">{c.description}</p>
                      </td>
                      <td className="px-2 py-3 tabular-nums text-[#424245]">{c.weight}%</td>
                      <td className="px-2 py-3">
                        <input
                          type="number"
                          name={`score__${c.key}`}
                          min={0}
                          max={100}
                          defaultValue={value ?? ""}
                          className="w-20 rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[13px] tabular-nums outline-none focus:border-[#1f3a93] focus:bg-white"
                        />
                      </td>
                      <td className="px-2 py-3">
                        <input type="checkbox" name={`verified__${c.key}`} defaultChecked={isVerified} className="mt-1 h-4 w-4 accent-[#1f3a93]" />
                      </td>
                      <td className="px-2 py-3">
                        <input
                          type="text"
                          name={`note__${c.key}`}
                          defaultValue={(row ? (row[c.noteField] as string | null) : null) ?? ""}
                          placeholder="What was checked"
                          className="w-full min-w-[180px] rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
                        />
                      </td>
                      <td className="px-2 py-3">
                        <input
                          type="text"
                          name={`source__${c.key}`}
                          defaultValue={(row ? (row[c.sourceField] as string | null) : null) ?? ""}
                          placeholder="e.g. official result sheet 2025"
                          className="w-full min-w-[170px] rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[12.5px] outline-none focus:border-[#1f3a93] focus:bg-white"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[12.5px] font-medium text-[#424245]" htmlFor="methodologyVersion">
              Methodology version
            </label>
            <input
              id="methodologyVersion"
              name="methodologyVersion"
              defaultValue={row?.methodologyVersion ?? "1.0"}
              className="w-24 rounded-[8px] border border-black/[0.12] bg-[#fbfbfa] px-2 py-1.5 text-[13px] outline-none focus:border-[#1f3a93] focus:bg-white"
            />
            <button type="submit" className="btn btn-primary ml-auto !min-h-[36px] !px-4 !text-[13px]">
              Save score
            </button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#6e7178]">
            The overall score is recalculated on save as the weighted average of verified criteria only. If nothing is
            verified, the profile shows “Pending verification” rather than a number.
          </p>
        </form>
      </AdminCard>

      <AdminCard title="Public preview" description="Exactly what students see on the profile page.">
        <ScorePanel view={view} />
      </AdminCard>

      <AdminCard title="Methodology published on the site">
        <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-[#424245]">
          <li>{SCORE_METHODOLOGY.summary}</li>
          {SCORE_METHODOLOGY.points.map((p) => (
            <li key={p} className="flex gap-2">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b88c3e]" />
              {p}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11.5px] text-[#6e7178]">{SCORE_METHODOLOGY.disclaimer}</p>
      </AdminCard>
    </div>
  );
}
