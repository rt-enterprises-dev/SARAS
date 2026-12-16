import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AdminCard, Flash, StatCard } from "@/components/admin/forms";
import { recountScoresAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getScoreMap } from "@/lib/queries";
import { placeLabel } from "@/lib/copy";

export const dynamic = "force-dynamic";
export const metadata = { title: "SARAS scores", robots: { index: false, follow: false } };

export default async function AdminScoresPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;

  const [institutions, universities] = await Promise.all([
    db.select().from(s.institutions).orderBy(asc(s.institutions.name)).limit(240),
    db.select().from(s.universities).orderBy(asc(s.universities.fullname)).limit(80),
  ]);

  const [instScores, uniScores] = await Promise.all([
    getScoreMap(institutions.map((i) => i.id), "institution"),
    getScoreMap(universities.map((u) => u.id), "university"),
  ]);

  const scored = [...instScores.values()].filter((v) => v.overall !== null).length;
  const verified = [...instScores.values()].filter((v) => v.verifiedCount > 0).length;

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#6e7178]">Phase 4</p>
        <h1 className="font-display mt-1 text-[1.6rem] font-semibold tracking-[-0.026em] text-[#16181d]">SARAS institutional scores</h1>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-[#6e7178]">
          Seven criteria, each rated 0–100 and individually verified. The overall score is the weighted average of
          verified criteria only. Never enter a value you cannot support with evidence — leave a criterion blank and
          unverified instead.
        </p>
      </header>

      <Flash error={sp.error} saved={sp.saved} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Institutions with a score" value={scored} hint={`${institutions.length} institutions total`} />
        <StatCard label="With verified criteria" value={verified} />
        <StatCard label="Universities scored" value={[...uniScores.values()].filter((v) => v.overall !== null).length} />
        <StatCard label="Criteria per profile" value="7" hint="Weighted to 100" />
      </div>

      <AdminCard
        title="Recalculate stored totals"
        description="Recomputes the stored overall score and verified-criteria count from each record's current values. Useful after bulk edits."
        action={
          <form action={recountScoresAction}>
            <button type="submit" className="btn btn-secondary !min-h-[34px] !px-3.5 !text-[12px]">
              Recalculate
            </button>
          </form>
        }
      >
        <p className="text-[12.5px] leading-relaxed text-[#6e7178]">
          The public panel always recomputes the score live, so a stale stored total never changes what students see.
        </p>
      </AdminCard>

      <AdminCard title="Institutions" description="Open a record to edit its seven criteria, evidence and verification status.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-black/[0.08]">
                <th className="px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Institution</th>
                <th className="px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Location</th>
                <th className="px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Verified</th>
                <th className="px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Score</th>
                <th className="px-3 py-2 text-right text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6e7178]">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {institutions.map((i) => {
                const score = instScores.get(i.id);
                return (
                  <tr key={i.id} className="hover:bg-[#fbfbfa]">
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[#16181d]">{i.name}</p>
                      <p className="text-[11px] text-[#6e7178]">{i.instituteType ?? ""}</p>
                    </td>
                    <td className="px-3 py-2.5 text-[#424245]">{placeLabel(i)}</td>
                    <td className="px-3 py-2.5 tabular-nums text-[#424242]">{score?.verifiedCount ?? 0}/7</td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {score?.overall !== null && score?.overall !== undefined ? (
                        <span className="font-semibold text-[#16181d]">{score.overall}</span>
                      ) : (
                        <span className="text-[11px] uppercase tracking-[0.06em] text-[#8b6829]">Pending</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link href={`/admin/scores/institution/${i.id}`} className="font-medium text-[#1f3a93] hover:underline">
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <AdminCard title="Universities" description="The same seven criteria apply to affiliating universities.">
        <ul className="divide-y divide-black/[0.06] text-[13px]">
          {universities.slice(0, 30).map((u) => {
            const score = uniScores.get(u.id);
            return (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2">
                <span className="truncate text-[#16181d]">{u.fullname}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-[11.5px] text-[#6e7178] tabular-nums">
                    {score?.verifiedCount ?? 0}/7 · {score?.overall ?? "pending"}
                  </span>
                  <Link href={`/admin/scores/university/${u.id}`} className="font-medium text-[#1f3a93] hover:underline">
                    Edit
                  </Link>
                </span>
              </li>
            );
          })}
        </ul>
      </AdminCard>
    </div>
  );
}
