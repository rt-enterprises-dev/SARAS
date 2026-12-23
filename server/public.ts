// What visitors receive: only published records and only the columns listed here.
// A new private column can never leak by accident, because nothing is sent unless it is named.
//
// PostgreSQL writes the finished text in one query and the server only passes it on. Cloudflare's
// free plan gives each request 10 ms of processing; building this in the server needed about 50.
import { json, type Ctx, type Row } from "./core";
import { liveAds } from "./ads";

const COLUMNS = {
  institutions: "id slug name levels institute_type established_year website_url featured_img logo logo_source logo_verified logo_size logo_position brochure description content meta_description faqs fee_structure placement scholarship facilities gallery programs contacts admissions rankings boards streams google_map_url district city street country school_categories age_group_label min_age_months max_age_months classes_offered curriculum_type learning_environment has_transportation transportation_verified transportation_note admission_requirements admission_status admission_deadline admission_url faculty_info faculty_verified verification_status verified_at source_url source_note order_no is_verified is_referable created_at updated_at province email whatsapp banner_image banner_alt accreditation social_facebook social_instagram social_linkedin student_support next_review_on",
  universities: "id slug fullname country state city street postal_code established_on type_of_institute qs_ranking the_ranking order_no description meta_description logo logo_source logo_verified logo_size logo_position featured_image contact videos gallery programs levels verification_status verified_at source_url source_note created_at updated_at next_review_on",
  consultancies: "id slug title destination location city district street country featured_image logo logo_source logo_verified logo_size logo_position description meta_description contact email whatsapp website_url google_map_url video_url pinned order_no is_verified courses created_at registration_number licence_number licence_authority licence_valid_until licence_verified licence_verified_at verification_status verified_at source_url source_note next_review_on",
  degrees: "id slug title short_name description content featured_image meta_description order_no created_at",
  disciplines: "id slug title description content featured_image meta_description order_no",
  programs: "id slug title code duration credits language eligibility_criteria fee curriculum learning_outcomes delivery_type delivery_mode careers meta_description level_name created_at verification_status",
  scholarships: "id slug name category description amount application_deadline author contact_info meta_description featured_image order_no created_at provider eligibility education_level location application_url opens_on deadline_on verification_status verified_at source_url source_note",
  exams: "id slug title category_name level_name description meta_description affiliation conducted_by syllabus past_question exam_type full_marks pass_marks questions_count question_type duration normal_fee late_fee exam_date opening_date closing_date status created_at verification_status verified_at source_url source_note",
  short_courses: "id slug title description thumbnail_image price duration is_featured likes_count institution_name location course_type content class_time start_date class_days seats_available meta_description is_premium created_at verification_status source_url source_note",
  vacancies: "id slug title organization description content featured_image pdf_file meta_description author job_type work_mode location stipend category deadline created_at eligibility apply_url apply_email deadline_on is_sample is_sponsored verification_status source_url",
  study_notes: "id slug title education_level institution_id university_id degree_id program_name academic_year semester subject chapter_number chapter_title topic note_type summary content key_concepts formulas questions cover_image pdf_url tags author_name reviewer_name source_reference source_url is_verified verified_at status meta_description view_count download_count created_at updated_at",
  exam_papers: "id slug title paper_kind education_level board_or_body institution_id university_id degree_id exam_id program_name subject subject_code exam_year exam_year_bs exam_cycle semester full_marks pass_marks duration_minutes questions_content pdf_url has_solution solution_content solution_pdf_url solution_verified source_name source_url authenticity_verified verified_at verification_note status meta_description download_count created_at updated_at",
  cms_pages: "id slug title eyebrow subtitle hero_image hero_image_alt template blocks content show_in_nav nav_label nav_order show_in_footer footer_group meta_title meta_description og_image keywords no_index status published_at created_at updated_at",
  admission_deadlines: "id institution_id degree_id title opens_on closes_on exam_on notice source_url source_note verification_status verified_at next_review_on",
  institution_scores: "id entity_type entity_id academic_performance academic_verified academic_note academic_source infrastructure infrastructure_verified infrastructure_note infrastructure_source faculty_quality faculty_verified faculty_note faculty_source course_availability course_verified course_note course_source practical_extracurricular practical_verified practical_note practical_source student_support support_verified support_note support_source accessibility_environment accessibility_verified accessibility_note accessibility_source weights overall_score verified_criteria_count methodology_version last_verified_at created_at updated_at",
  landing_sections: "key label eyebrow title title_line_2 subtitle primary_cta_label primary_cta_href secondary_cta_label secondary_cta_href image_url image_alt is_visible sort_order config updated_at",
} as const;
type Table = keyof typeof COLUMNS;

const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
const TODAY = "(SELECT day FROM clock)";

/** x.featured_img AS "featuredImg", and so on. "changed" replaces a column or adds one. */
function columns(table: Table, a: string, changed: Record<string, string> = {}): string {
  const names: string[] = COLUMNS[table].split(" ");
  return [...new Set([...names, ...Object.keys(changed)])].map((n) => `${changed[n] ?? `${a}.${n}`} AS "${camel(n)}"`).join(", ");
}
const list = (sql: string) => `(SELECT coalesce(json_agg(q), '[]'::json) FROM (${sql}) q)`;
const map = (sql: string) => `(SELECT coalesce(json_object_agg(q.k, q.v), '{}'::json) FROM (${sql}) q)`;

/** "Verified" stops being shown on the day the next review is due. */
const status = (a: string) => `CASE WHEN ${a}.verification_status = 'verified' AND ${a}.next_review_on < ${TODAY} THEN 'expired' ELSE ${a}.verification_status END`;

/**
 * Benefits follow the dates, not the stored status, so an expired plan can never keep its benefits
 * because a nightly job was late. A benefit that is switched off on every plan is not a paid
 * benefit, so everyone keeps it.
 */
const on = (key: string) => `EXISTS (SELECT 1 FROM switched v WHERE v.plan_id = p.id AND v.feature_key = '${key}')`;
const paid = (key: string) => `EXISTS (SELECT 1 FROM switched v WHERE v.feature_key = '${key}')`;
const WITH = `WITH clock AS (
  SELECT ($1::timestamptz AT TIME ZONE (SELECT value #>> '{}' FROM admin_settings WHERE key = 'timezone'))::date AS day
), member AS (
  SELECT DISTINCT ON (kind, owner) kind, owner, plan_id FROM (
    SELECT CASE WHEN s.institution_id IS NOT NULL THEN 'institution' WHEN s.university_id IS NOT NULL THEN 'university' ELSE 'consultancy' END AS kind,
      coalesce(s.institution_id, s.university_id, s.consultancy_id) AS owner, s.plan_id, p.rank
    FROM subscriptions s JOIN plans p ON p.id = s.plan_id
    WHERE s.status = 'active' AND s.starts_on <= ${TODAY} AND s.expires_on > ${TODAY}
  ) running ORDER BY kind, owner, rank DESC
), switched AS (
  SELECT plan_id, feature_key, limit_value FROM plan_feature_values WHERE enabled
), benefit AS (
  SELECT p.id AS plan_id, p.is_base, ${on("featured_badge")} AS featured,
    CASE WHEN NOT ${paid("gallery_photos")} THEN NULL WHEN ${on("gallery_photos")} THEN (SELECT v.limit_value FROM switched v WHERE v.plan_id = p.id AND v.feature_key = 'gallery_photos') ELSE 0 END AS photos,
    (NOT ${paid("wide_banner")} OR ${on("wide_banner")}) AS banner,
    (NOT ${paid("social_links")} OR ${on("social_links")}) AS social
  FROM plans p
)`;
const plan = (kind: string, a: string) => `LEFT JOIN member m ON m.kind = '${kind}' AND m.owner = ${a}.id JOIN benefit b ON b.plan_id = coalesce(m.plan_id, (SELECT plan_id FROM benefit WHERE is_base))`;

function build(preview: boolean): string {
  const shown = (a: string, column = "publish_status") => (preview ? `${a}.${column} IN ('published', 'draft')` : `${a}.${column} = 'published'`);
  const published = { status: "'published'::text" };

  const facts = (kind: string, table: string, a: string, contact: boolean, extra = "") => `SELECT '${kind}:' || ${a}.slug AS k, json_build_object(
      'status', ${status(a)}, 'source', coalesce(${a}.source_note, ''), 'sourceUrl', coalesce(${a}.source_url, ''), 'verifiedAt', CASE WHEN ${status(a)} = 'verified' THEN ${a}.verified_at END, 'expiresAt', ${a}.next_review_on,
      'featured', b.featured, 'whatsapp', ${contact ? `coalesce(${a}.whatsapp, '')` : "''"}, 'email', ${contact ? `coalesce(${a}.email, '')` : "''"}, 'studentSupport', ${kind === "institution" ? `coalesce(${a}.student_support, '')` : "''"}${extra}) AS v
    FROM ${table} ${a} ${plan(kind, a)} WHERE ${shown(a)}`;
  const licence = `, 'licence', json_build_object('registrationNumber', coalesce(k.registration_number, ''), 'licenceNumber', coalesce(k.licence_number, ''), 'licenceAuthority', coalesce(k.licence_authority, ''),
      'licenceValidUntil', k.licence_valid_until, 'licenceVerified', k.licence_verified, 'licenceVerifiedAt', k.licence_verified_at,
      'representations', (SELECT coalesce(json_agg(json_build_object('id', r.id::text, 'universityName', r.university_name, 'country', coalesce(r.country, ''), 'claimSource', r.claim_source, 'evidenceNote', coalesce(r.evidence_note, ''), 'verified', r.is_verified, 'checkedAt', r.checked_at) ORDER BY r.id), '[]'::json) FROM consultancy_representations r WHERE r.consultancy_id = k.id))`;
  const source = (table: string) => map(`SELECT t.slug AS k, json_build_object('sourceReference', coalesce(t.source_note, ''), 'sourceUrl', coalesce(t.source_url, ''), 'reviewStatus', CASE WHEN t.verification_status = 'verified' THEN 'reviewed' ELSE 'pending_review' END) AS v FROM ${table} t WHERE ${shown("t")}`);
  // A job disappears the day after its deadline, whether or not anyone archived it.
  const open = `${shown("j")}${preview ? "" : ` AND (j.deadline_on IS NULL OR j.deadline_on >= ${TODAY})`}`;

  const store: Record<string, string> = {
    siteConfig: map("SELECT key AS k, value AS v FROM site_config"),
    popularSearches: list("SELECT term, position FROM popular_searches ORDER BY position, id"),
    landingSections: list(`SELECT ${columns("landing_sections", "t")} FROM landing_sections t ORDER BY t.sort_order, t.key`),
    cmsPages: list(`SELECT ${columns("cms_pages", "t", published)} FROM cms_pages t WHERE ${shown("t", "status")} ORDER BY t.nav_order, t.id`),
    studyNotes: list(`SELECT ${columns("study_notes", "t", published)} FROM study_notes t WHERE ${shown("t", "status")} ORDER BY t.id`),
    examPapers: list(`SELECT ${columns("exam_papers", "t", published)} FROM exam_papers t WHERE ${shown("t", "status")} ORDER BY t.id`),
    institutions: list(`SELECT ${columns("institutions", "i", {
      verification_status: status("i"),
      is_verified: `(${status("i")}) = 'verified'`,
      gallery: "CASE WHEN b.photos IS NULL THEN i.gallery ELSE (SELECT coalesce(jsonb_agg(g.photo ORDER BY g.n), '[]'::jsonb) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(i.gallery) = 'array' THEN i.gallery ELSE '[]'::jsonb END) WITH ORDINALITY AS g(photo, n) WHERE g.n <= b.photos) END",
      banner_image: "CASE WHEN b.banner THEN i.banner_image END",
      social_facebook: "CASE WHEN b.social THEN i.social_facebook END",
      social_instagram: "CASE WHEN b.social THEN i.social_instagram END",
      social_linkedin: "CASE WHEN b.social THEN i.social_linkedin END",
    })} FROM institutions i ${plan("institution", "i")} WHERE ${shown("i")} ORDER BY i.order_no NULLS LAST, i.name`),
    universities: list(`SELECT ${columns("universities", "u", { verification_status: status("u") })} FROM universities u WHERE ${shown("u")} ORDER BY u.order_no NULLS LAST, u.fullname`),
    consultancies: list(`SELECT ${columns("consultancies", "k", { verification_status: status("k"), is_verified: `(${status("k")}) = 'verified'` })} FROM consultancies k WHERE ${shown("k")} ORDER BY k.order_no NULLS LAST, k.title`),
    programs: list(`SELECT ${columns("programs", "g", {
      degrees: "(SELECT coalesce(json_agg(json_build_object('title', d.title, 'short_name', d.short_name, 'slug', d.slug) ORDER BY d.order_no NULLS LAST, d.id), '[]'::json) FROM program_degrees x JOIN degrees d ON d.id = x.degree_id WHERE x.program_id = g.id AND d.publish_status = 'published')",
      universities: "(SELECT coalesce(json_agg(json_build_object('fullname', u.fullname, 'slug', u.slug) ORDER BY u.order_no NULLS LAST, u.id), '[]'::json) FROM program_universities x JOIN universities u ON u.id = x.university_id WHERE x.program_id = g.id AND u.publish_status = 'published')",
    })} FROM programs g WHERE ${shown("g")} ORDER BY g.id`),
    institutionScores: list(`SELECT ${columns("institution_scores", "t")} FROM institution_scores t WHERE t.verified_criteria_count > 0 ORDER BY t.id`),
    degrees: list(`SELECT ${columns("degrees", "t")} FROM degrees t WHERE ${shown("t")} ORDER BY t.order_no NULLS LAST, t.title`),
    disciplines: list(`SELECT ${columns("disciplines", "t")} FROM disciplines t WHERE ${shown("t")} ORDER BY t.order_no NULLS LAST, t.title`),
    institutionDegrees: list(`SELECT x.institution_id AS "institutionId", x.degree_id AS "degreeId" FROM institution_degrees x JOIN institutions i ON i.id = x.institution_id JOIN degrees d ON d.id = x.degree_id WHERE ${shown("i")} AND ${shown("d")} ORDER BY 1, 2`),
    institutionUniversities: list(`SELECT x.institution_id AS "institutionId", x.university_id AS "universityId" FROM institution_universities x JOIN institutions i ON i.id = x.institution_id JOIN universities u ON u.id = x.university_id WHERE ${shown("i")} AND ${shown("u")} ORDER BY 1, 2`),
    degreeDisciplines: list(`SELECT x.degree_id AS "degreeId", x.discipline_id AS "disciplineId" FROM degree_disciplines x JOIN degrees d ON d.id = x.degree_id JOIN disciplines f ON f.id = x.discipline_id WHERE ${shown("d")} AND ${shown("f")} ORDER BY 1, 2`),
    scholarships: list(`SELECT ${columns("scholarships", "t", { application_deadline: "coalesce(t.deadline_on::text, t.application_deadline)" })} FROM scholarships t WHERE ${shown("t")} ORDER BY t.order_no NULLS LAST, t.name`),
    exams: list(`SELECT ${columns("exams", "t")} FROM exams t WHERE ${shown("t")} ORDER BY t.id`),
    shortCourses: list(`SELECT ${columns("short_courses", "t")} FROM short_courses t WHERE ${shown("t")} ORDER BY t.id`),
    vacancies: list(`SELECT ${columns("vacancies", "j", { deadline: "coalesce(j.deadline_on::text, j.deadline)" })} FROM vacancies j WHERE ${open} ORDER BY j.is_sample, j.created_at DESC NULLS LAST, j.id`),
    admissionDeadlines: list(`SELECT ${columns("admission_deadlines", "t", { verification_status: status("t") })} FROM admission_deadlines t WHERE ${shown("t")} AND (t.institution_id IS NULL OR EXISTS (SELECT 1 FROM institutions i WHERE i.id = t.institution_id AND ${shown("i")})) ORDER BY coalesce(t.closes_on, t.exam_on, t.opens_on), t.id`),
    localities: list("SELECT district, name, kind FROM localities ORDER BY district, name"),
  };
  const meta: Record<string, string> = {
    listings: map([facts("institution", "institutions", "i", true), facts("university", "universities", "u", false), facts("consultancy", "consultancies", "k", true, licence)].join(" UNION ALL ")),
    jobs: map(`SELECT j.slug AS k, json_build_object('sponsored', j.is_sponsored, 'isSample', j.is_sample, 'applyUrl', coalesce(j.apply_url, ''), 'applyEmail', coalesce(j.apply_email, ''), 'experience', coalesce(j.eligibility, '')) AS v FROM vacancies j WHERE ${open}`),
    sources: `json_build_object('scholarship', ${source("scholarships")}, 'exam', ${source("exams")}, 'shortCourse', ${source("short_courses")})`,
  };
  const object = (parts: Record<string, string>) => `json_build_object(${Object.entries(parts).map(([k, v]) => `'${k}', ${v}`).join(", ")})`;
  return `${WITH} SELECT body, md5(body) AS tag FROM (SELECT ${object({ today: TODAY, preview: String(preview), store: object(store), meta: object(meta), ads: list(liveAds(TODAY)) })}::text AS body) finished`;
}
const PUBLISHED = build(false);
const WITH_DRAFTS = build(true);

/** For the signed-in admin only: lays unpublished text over the published text. */
async function addDrafts(c: Ctx, data: Row): Promise<Row> {
  for (const d of await c.db.query("SELECT entity, entity_key, data FROM content_drafts")) {
    if (d.entity === "config") data.store.siteConfig[d.entity_key] = d.data;
    else {
      const section = Object.fromEntries(Object.entries({ key: d.entity_key, label: d.entity_key, ...d.data }).map(([k, v]) => [camel(k), v]));
      data.store.landingSections = [...data.store.landingSections.filter((s: Row) => s.key !== d.entity_key), section];
    }
  }
  return data;
}

/** Cloudflare may mark a compressed answer as "weak" (W/), which is still the same version. */
export const sameVersion = (asked: string | null, tag: string | null) => Boolean(asked && tag) && (asked as string).split(",").some((t) => t.trim().replace(/^W\//, "") === (tag as string).replace(/^W\//, ""));

export async function catalogue(c: Ctx): Promise<Response> {
  const preview = c.url.searchParams.get("preview") === "1" && Boolean(c.admin);
  const [row] = await c.db.query<{ body: string; tag: string }>(preview ? WITH_DRAFTS : PUBLISHED, [c.now.toISOString()]);
  if (preview) return json(await addDrafts(c, JSON.parse(row.body)));
  const etag = `"${row.tag}"`;
  const headers = { "content-type": "application/json; charset=utf-8", etag, "cache-control": "public, max-age=0, must-revalidate", "x-content-type-options": "nosniff" };
  if (sameVersion(c.req.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });
  return new Response(row.body, { headers });
}
