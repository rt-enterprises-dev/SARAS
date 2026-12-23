// Fills an empty database with the SARAS starter directory (src/db/starter-catalogue.json).
// Everything goes in as "unverified", and sample jobs stay marked as samples.
import type { Db, Row } from "../server/core";

const snake = (s: string) => s.replace(/([A-Z])/g, (m) => `_${m.toLowerCase()}`).replace(/([a-z])(\d+)$/, "$1_$2");
const snakeRow = (r: Row): Row => Object.fromEntries(Object.entries(r).map(([k, v]) => [snake(k), v]));

export async function insertAll(db: Db, table: string, rows: Row[]): Promise<void> {
  if (!rows.length) return;
  const known = new Set((await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [table])).map((r) => r.column_name as string));
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => known.has(k));
  // Columns that are missing in a row must keep the database default, so only send complete columns.
  const complete = columns.filter((k) => rows.every((r) => r[k] !== undefined));
  await db.query(`INSERT INTO ${table} (${complete.join(", ")}) SELECT ${complete.join(", ")} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)`, [JSON.stringify(rows)]);
}

export async function seedStarter(db: Db, data: Row): Promise<{ skipped: boolean; institutions: number }> {
  const [existing] = await db.query<{ n: number }>("SELECT ((SELECT count(*) FROM institutions) + (SELECT count(*) FROM universities) + (SELECT count(*) FROM site_config))::int AS n");
  if (existing.n > 0) return { skipped: true, institutions: 0 };
  const published = (rows: Row[], extra: (r: Row) => Row = () => ({})) => rows.map((r) => ({ ...snakeRow(r), publish_status: "published", verification_status: "unverified", ...extra(r) }));
  await db.tx(async (t) => {
    await insertAll(t, "site_config", Object.entries(data.siteConfig as Row).map(([key, value]) => ({ key, value })));
    await insertAll(t, "popular_searches", data.popularSearches);
    await insertAll(t, "districts", data.districts.map((d: Row) => ({ name: d.name })));
    await insertAll(t, "localities", data.localities.map((l: Row) => ({ district: l.district, name: l.name, kind: l.type })));
    await insertAll(t, "disciplines", published(data.disciplines));
    await insertAll(t, "degrees", published(data.degrees));
    await insertAll(t, "degree_disciplines", data.degreeDisciplines.map(snakeRow));
    await insertAll(t, "universities", published(data.universities));
    await insertAll(t, "institutions", published(data.institutions, (r) => ({ is_verified: false, province: data.provinceByDistrict[r.district] ?? null })));
    await insertAll(t, "institution_degrees", data.institutionDegrees.map(snakeRow));
    await insertAll(t, "institution_universities", data.institutionUniversities.map(snakeRow));
    await insertAll(t, "programs", published(data.programs, () => ({ degrees: null, universities: null })));
    const degreeId = new Map(data.degrees.map((d: Row) => [d.slug, d.id]));
    await insertAll(t, "program_degrees", data.programs.flatMap((p: Row) => (p.degrees ?? []).filter((d: Row) => degreeId.has(d.slug)).map((d: Row) => ({ program_id: p.id, degree_id: degreeId.get(d.slug) }))));
    await insertAll(t, "consultancies", published(data.consultancies, () => ({ is_verified: false })));
    await insertAll(t, "scholarships", published(data.scholarships, (r) => ({ source_note: data.sourceMeta.scholarship[r.slug] || null })));
    await insertAll(t, "exams", published(data.exams, (r) => ({ source_note: data.sourceMeta.exam[r.slug] || null })));
    await insertAll(t, "short_courses", published(data.shortCourses, (r) => ({ source_note: data.sourceMeta.shortCourse[r.slug] || null })));
    await insertAll(t, "vacancies", published(data.vacancies, (r) => ({ is_sample: data.jobMeta[r.slug]?.isSample === true })));
    await insertAll(t, "study_notes", data.studyNotes.map((r: Row) => ({ ...snakeRow(r), is_verified: false })));
    await insertAll(t, "exam_papers", data.examPapers.map(snakeRow));
    await insertAll(t, "cms_pages", data.cmsPages.map(snakeRow));
    for (const table of ["study_notes", "exam_papers", "cms_pages"]) await t.query(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT max(id) FROM ${table}))`);
  });
  return { skipped: false, institutions: data.institutions.length };
}
