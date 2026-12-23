// Site text, homepage sections, private settings, email templates, dashboard and exports.
import { actor, audit, bad, day, email, getSettings, html, idParam, int, like, missing, must, paging, param, pick, readJson, siteImage, text, today, webUrl, type Ctx, type Db, type Row } from "./core";
import { expireDue } from "./memberships";

/* ------------------------------------------------------------------ */
/* Site text (public) with drafts and history                          */
/* ------------------------------------------------------------------ */
const CONFIG_KEY = /^(contact|social|brand|nav|footer|seo|legal|site)_[a-z0-9_-]{1,70}$/;

function checkConfig(key: string, value: unknown): string {
  if (!CONFIG_KEY.test(key)) throw bad(`"${key}" is not a known setting.`);
  const label = key.replace(/_/g, " ");
  if (key === "contact_email") return email(value, "Email") ?? "";
  if (key.startsWith("social_")) return webUrl(value, label) ?? "";
  if (key === "site_notice_until") return day(value, "Last day") ?? "";
  if (key === "site_notice_text") return text(value, "Message", { max: 240 }) ?? "";
  if (key === "site_notice_link") {
    const s = text(value, "Link", { max: 400 }) ?? "";
    if (s && !/^(\/(?!\/)|https:\/\/)/.test(s)) throw bad("The link must start with / or https://");
    return s;
  }
  if (key === "brand_logo" || key === "brand_favicon" || key.endsWith("_og_image")) return siteImage(value, label) ?? "";
  if (key === "brand_accent") {
    const s = text(value, "Colour", { max: 7 }) ?? "";
    if (s && !/^#[0-9a-f]{6}$/i.test(s)) throw bad("The colour must look like #1f3a93.");
    return s;
  }
  if (/^(nav_|footer_groups)/.test(key) || key === "site_faq") {
    const s = text(value, label, { max: 60_000 }) ?? "";
    if (!s) return "";
    let parsed: unknown;
    try {
      parsed = JSON.parse(s);
    } catch {
      throw bad(`${label} is not in the right format.`);
    }
    if (!Array.isArray(parsed)) throw bad(`${label} must be a list.`);
    html(s.replace(/\\"/g, '"'), label);
    if (/"href"\s*:\s*"(?!\/(?!\/)|https?:\/\/|mailto:|tel:)/i.test(s)) throw bad("Menu links must start with / or https://");
    return s;
  }
  return (key.startsWith("legal_") ? html(value, label) : text(value, label, { max: 4000 })) ?? "";
}

export async function getSite(c: Ctx) {
  const config = Object.fromEntries((await c.db.query("SELECT key, value FROM site_config ORDER BY key")).map((r) => [r.key, r.value]));
  const drafts = await c.db.query("SELECT * FROM content_drafts ORDER BY entity, entity_key");
  const sections = await c.db.query("SELECT * FROM landing_sections ORDER BY sort_order");
  const history = await c.db.query("SELECT id, entity, entity_key, actor_email, created_at FROM content_revisions ORDER BY id DESC LIMIT 60");
  return { config, drafts, sections, history };
}

async function keepRevision(db: Db, c: Ctx, entity: string, key: string, snapshot: unknown) {
  await db.query("INSERT INTO content_revisions (entity, entity_key, snapshot, actor_email) VALUES ($1,$2,$3::jsonb,$4)", [entity, key, JSON.stringify(snapshot), actor(c).email]);
}

const SECTION_TEXT = ["label", "eyebrow", "title", "title_line_2", "subtitle", "primary_cta_label", "primary_cta_href", "secondary_cta_label", "secondary_cta_href", "image_alt"] as const;
function checkSection(v: Row): Row {
  const out: Row = {};
  for (const k of SECTION_TEXT) out[k] = text(v[k], k.replace(/_/g, " "), { max: 400 });
  for (const k of ["primary_cta_href", "secondary_cta_href"]) if (out[k] && !/^(\/(?!\/)|#|https:\/\/)/.test(out[k])) throw bad("Button links must start with / or https://");
  out.image_url = siteImage(v.image_url, "Picture");
  out.is_visible = v.is_visible !== false;
  out.sort_order = int(v.sort_order, "Position", { max: 1000 }) ?? 0;
  if (v.config && (typeof v.config !== "object" || Array.isArray(v.config))) throw bad("The extra options are not in the right format.");
  html(JSON.stringify(v.config ?? {}).replace(/\\"/g, '"'), "Extra options");
  out.config = v.config ?? {};
  return out;
}

async function publishSection(db: Db, c: Ctx, key: string, s: Row) {
  const [before] = await db.query("SELECT * FROM landing_sections WHERE key = $1", [key]);
  if (before) await keepRevision(db, c, "section", key, before);
  await db.query(
    `INSERT INTO landing_sections (key, label, eyebrow, title, title_line_2, subtitle, primary_cta_label, primary_cta_href, secondary_cta_label, secondary_cta_href, image_url, image_alt, is_visible, sort_order, config, updated_by, updated_at)
     VALUES ($1, coalesce($2,$1), $3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,now())
     ON CONFLICT (key) DO UPDATE SET label = excluded.label, eyebrow = excluded.eyebrow, title = excluded.title, title_line_2 = excluded.title_line_2, subtitle = excluded.subtitle, primary_cta_label = excluded.primary_cta_label, primary_cta_href = excluded.primary_cta_href,
       secondary_cta_label = excluded.secondary_cta_label, secondary_cta_href = excluded.secondary_cta_href, image_url = excluded.image_url, image_alt = excluded.image_alt, is_visible = excluded.is_visible, sort_order = excluded.sort_order, config = excluded.config, updated_by = excluded.updated_by, updated_at = now()`,
    [key, s.label, s.eyebrow, s.title, s.title_line_2, s.subtitle, s.primary_cta_label, s.primary_cta_href, s.secondary_cta_label, s.secondary_cta_href, s.image_url, s.image_alt, s.is_visible, s.sort_order, JSON.stringify(s.config), actor(c).id],
  );
}

/** Saves a draft, publishes, or throws a draft away. Works for site text and homepage sections. */
export async function saveSite(c: Ctx) {
  const b = await readJson(c.req);
  const mode = pick(b.mode, ["draft", "publish", "discard"] as const, "action");
  const entity = pick(b.entity, ["config", "section"] as const, "section");
  return c.db.tx(async (db) => {
    const done: string[] = [];
    if (entity === "section") {
      const key = must(b.key, "Section", 60);
      if (!/^[a-z0-9_-]+$/.test(key)) throw bad("Unknown section.");
      if (mode !== "discard") {
        const s = checkSection((b.value ?? {}) as Row);
        if (mode === "publish") await publishSection(db, c, key, s);
        else await db.query("INSERT INTO content_drafts (entity, entity_key, data) VALUES ('section',$1,$2::jsonb) ON CONFLICT (entity, entity_key) DO UPDATE SET data = excluded.data, updated_at = now()", [key, JSON.stringify(s)]);
      }
      if (mode !== "draft") await db.query("DELETE FROM content_drafts WHERE entity = 'section' AND entity_key = $1", [key]);
      done.push(key);
    } else {
      for (const [key, raw] of Object.entries((b.values ?? {}) as Row)) {
        const value = mode === "discard" ? "" : checkConfig(key, raw);
        if (mode === "publish") {
          const [before] = await db.query("SELECT value FROM site_config WHERE key = $1", [key]);
          if (before?.value !== value) {
            if (before) await keepRevision(db, c, "config", key, before.value);
            await db.query("INSERT INTO site_config (key, value, updated_at) VALUES ($1,$2,now()) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()", [key, value]);
            done.push(key);
          }
        } else if (mode === "draft") {
          await db.query("INSERT INTO content_drafts (entity, entity_key, data) VALUES ('config',$1,$2::jsonb) ON CONFLICT (entity, entity_key) DO UPDATE SET data = excluded.data, updated_at = now()", [key, JSON.stringify(value)]);
          done.push(key);
        } else done.push(key);
        if (mode !== "draft") await db.query("DELETE FROM content_drafts WHERE entity = 'config' AND entity_key = $1", [key]);
      }
    }
    if (done.length) await audit(db, actor(c), { action: `site.${mode}`, entity: `site_${entity}`, id: done.length === 1 ? done[0] : null, summary: `${mode === "publish" ? "Published" : mode === "draft" ? "Saved a draft of" : "Discarded the draft of"} ${done.join(", ").replace(/_/g, " ")}` });
    return { ok: true, changed: done.length };
  });
}

/** Brings back an earlier version. The version being replaced is kept too. */
export async function restore(c: Ctx) {
  return c.db.tx(async (db) => {
    const [rev] = await db.query("SELECT * FROM content_revisions WHERE id = $1", [idParam(c)]);
    if (!rev) throw missing("Version");
    if (rev.entity === "section") await publishSection(db, c, rev.entity_key, checkSection(rev.snapshot));
    else if (rev.entity === "config") {
      const [before] = await db.query("SELECT value FROM site_config WHERE key = $1", [rev.entity_key]);
      if (before) await keepRevision(db, c, "config", rev.entity_key, before.value);
      await db.query("INSERT INTO site_config (key, value, updated_at) VALUES ($1,$2,now()) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()", [rev.entity_key, checkConfig(rev.entity_key, rev.snapshot)]);
    } else throw bad("Open the page itself to bring back an earlier version.");
    await audit(db, actor(c), { action: "site.restored", entity: `site_${rev.entity}`, id: rev.entity_key, summary: `Restored an earlier version of ${String(rev.entity_key).replace(/_/g, " ")}` });
    return { ok: true };
  });
}

/* ------------------------------------------------------------------ */
/* Private business settings and email templates                       */
/* ------------------------------------------------------------------ */
export async function readSettings(c: Ctx) {
  const settings = await getSettings(c.db);
  const [qr] = settings.payment_qr_media_id ? await c.db.query("SELECT id, original_name FROM media_assets WHERE id = $1", [settings.payment_qr_media_id]) : [];
  return { settings, qr: qr ?? null, today: today(c, settings), templates: await c.db.query("SELECT * FROM message_templates ORDER BY name") };
}

export async function saveSettings(c: Ctx) {
  const v = ((await readJson(c.req)).values ?? {}) as Row;
  const next: Row = {};
  const put = (key: string, fn: (x: unknown) => unknown) => {
    if (key in v) next[key] = fn(v[key]);
  };
  put("timezone", (x) => {
    const tz = must(x, "Timezone", 60);
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
    } catch {
      throw bad("That timezone is not known. Use a name such as Asia/Kathmandu.");
    }
    return tz;
  });
  put("currency", (x) => {
    const code = must(x, "Currency", 3).toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) throw bad("Use a 3-letter currency code such as NPR.");
    return code;
  });
  for (const k of ["business_name", "business_address", "business_phone", "payment_account_name"]) put(k, (x) => text(x, k.replace(/_/g, " "), { max: 200 }) ?? "");
  put("business_email", (x) => email(x, "Business email") ?? "");
  for (const k of ["receipt_footer", "payment_instructions"]) put(k, (x) => text(x, k.replace(/_/g, " "), { max: 2000 }) ?? "");
  put("payment_qr_media_id", (x) => int(x, "QR picture"));
  put("reminder_days_first", (x) => int(x, "First reminder", { min: 1, max: 180 }) ?? 30);
  put("reminder_days_final", (x) => int(x, "Final reminder", { min: 1, max: 60 }) ?? 7);
  put("max_image_mb", (x) => int(x, "Picture limit", { min: 1, max: 10 }) ?? 3);
  put("max_document_mb", (x) => int(x, "Document limit", { min: 1, max: 20 }) ?? 8);
  return c.db.tx(async (db) => {
    const before = (await getSettings(db)) as unknown as Row;
    const changed = Object.keys(next).filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(next[k] ?? null));
    for (const k of changed) await db.query("INSERT INTO admin_settings (key, value) VALUES ($1,$2::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()", [k, JSON.stringify(next[k])]);
    if (changed.length) await audit(db, actor(c), { action: "settings.updated", entity: "admin_settings", summary: `Changed ${changed.join(", ").replace(/_/g, " ")}`, before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: Object.fromEntries(changed.map((k) => [k, next[k]])) });
    return { ok: true, changed };
  });
}

export async function saveTemplate(c: Ctx) {
  const b = await readJson(c.req);
  const [row] = await c.db.query("UPDATE message_templates SET subject = $2, body = $3, updated_at = now() WHERE key = $1 RETURNING name", [c.params.key, must(b.subject, "Subject", 300), must(b.body, "Message", 8000)]);
  if (!row) throw missing("Template");
  await audit(c.db, actor(c), { action: "template.updated", entity: "message_templates", id: c.params.key, summary: `Changed the email "${row.name}"` });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */
export async function dashboard(c: Ctx) {
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  await expireDue(c.db, date);
  const [counts] = await c.db.query(
    `SELECT
      (SELECT count(*) FROM institutions)::int AS institutions,
      (SELECT count(*) FROM institutions WHERE levels ? 'School')::int AS schools,
      (SELECT count(*) FROM institutions WHERE levels ? 'College')::int AS colleges,
      (SELECT count(*) FROM universities)::int AS universities,
      (SELECT count(*) FROM consultancies)::int AS consultancies,
      ((SELECT count(*) FROM institutions WHERE publish_status = 'published') + (SELECT count(*) FROM universities WHERE publish_status = 'published') + (SELECT count(*) FROM consultancies WHERE publish_status = 'published'))::int AS published,
      ((SELECT count(*) FROM institutions WHERE verification_status = 'verified') + (SELECT count(*) FROM universities WHERE verification_status = 'verified') + (SELECT count(*) FROM consultancies WHERE verification_status = 'verified'))::int AS verified,
      ((SELECT count(*) FROM institutions WHERE verification_status <> 'verified') + (SELECT count(*) FROM universities WHERE verification_status <> 'verified') + (SELECT count(*) FROM consultancies WHERE verification_status <> 'verified'))::int AS unverified,
      (SELECT count(*) FROM contact_messages WHERE status IN ('new','in_progress','waiting_response') AND kind IN ('listing_new','listing_update','verification','course_addition','missing_institution'))::int AS listing_requests,
      (SELECT count(*) FROM contact_messages WHERE status = 'new' AND kind NOT IN ('newsletter','listing_new','listing_update','verification','course_addition','missing_institution','correction_listing','correction_course','correction_scholarship','removal','complaint'))::int AS new_enquiries,
      (SELECT count(*) FROM contact_messages WHERE status IN ('new','in_progress','waiting_response') AND kind IN ('correction_listing','correction_course','correction_scholarship','removal','complaint'))::int AS corrections,
      (SELECT count(*) FROM contact_messages WHERE follow_up_on <= $1::date AND status NOT IN ('resolved','rejected','closed'))::int AS follow_ups,
      (SELECT count(*) FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.status = 'active' AND s.starts_on <= $1::date AND s.expires_on > $1::date AND s.agreed_amount_minor > 0)::int AS paid_subscriptions,
      (SELECT count(*) FROM subscriptions WHERE status = 'active' AND expires_on > $1::date AND expires_on <= $1::date + $2::int)::int AS expiring_first,
      (SELECT count(*) FROM subscriptions WHERE status = 'active' AND expires_on > $1::date AND expires_on <= $1::date + $3::int)::int AS expiring_final,
      (SELECT count(*) FROM subscriptions WHERE status = 'expired')::int AS expired_subscriptions,
      (SELECT count(*) FROM subscriptions WHERE status = 'pending')::int AS pending_subscriptions,
      (SELECT count(*) FROM payments WHERE status IN ('awaiting_payment','payment_reported','verification_pending'))::int AS pending_payments,
      (SELECT count(*) FROM payments WHERE status IN ('payment_reported','verification_pending'))::int AS payments_to_check,
      (SELECT count(*) FROM payments WHERE status IN ('verified','partially_refunded','refunded'))::int AS verified_payments,
      (SELECT count(*) FROM ad_campaigns WHERE approval_status = 'approved' AND cancelled_at IS NULL AND NOT is_paused AND starts_on <= $1::date AND ends_on >= $1::date)::int AS running_ads,
      (SELECT count(*) FROM ad_campaigns WHERE approval_status = 'pending' AND cancelled_at IS NULL)::int AS ads_to_approve,
      (SELECT count(*) FROM ad_campaigns WHERE approval_status = 'approved' AND cancelled_at IS NULL AND ends_on < $1::date)::int AS expired_ads`,
    [date, settings.reminder_days_first, settings.reminder_days_final],
  );
  const month = `${date.slice(0, 7)}-01`;
  const [money] = await c.db.query(
    `SELECT
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('verified','partially_refunded','refunded') AND currency = $1)::bigint AS revenue,
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('verified','partially_refunded','refunded') AND currency = $1 AND paid_on >= $2::date)::bigint AS revenue_month,
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('verified','partially_refunded','refunded') AND currency = $1 AND purpose = 'subscription')::bigint AS subscriptions,
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('verified','partially_refunded','refunded') AND currency = $1 AND purpose = 'advertising')::bigint AS advertising,
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('verified','partially_refunded','refunded') AND currency = $1 AND purpose = 'other')::bigint AS other,
      (SELECT coalesce(sum(amount_minor),0) FROM refunds WHERE currency = $1)::bigint AS refunds,
      (SELECT coalesce(sum(amount_minor),0) FROM financial_adjustments WHERE currency = $1)::bigint AS adjustments,
      (SELECT coalesce(sum(amount_minor),0) FROM expenses WHERE currency = $1 AND voided_at IS NULL)::bigint AS expenses,
      (SELECT coalesce(sum(amount_minor),0) FROM payments WHERE status IN ('awaiting_payment','payment_reported','verification_pending') AND currency = $1)::bigint AS pending`,
    [settings.currency, month],
  );
  const expiring = await c.db.query(
    "SELECT s.id, s.reference, s.expires_on, s.expires_on - $1::date AS days_left, p.name AS plan, coalesce(i.name, u.fullname, k.title) AS listing FROM subscriptions s JOIN plans p ON p.id = s.plan_id LEFT JOIN institutions i ON i.id = s.institution_id LEFT JOIN universities u ON u.id = s.university_id LEFT JOIN consultancies k ON k.id = s.consultancy_id WHERE s.status = 'active' AND s.expires_on > $1::date AND s.expires_on <= $1::date + $2::int ORDER BY s.expires_on LIMIT 10",
    [date, settings.reminder_days_first],
  );
  const recent = await c.db.query("SELECT id, action, entity, entity_id, summary, actor_email, created_at FROM audit_logs ORDER BY id DESC LIMIT 8");
  return { today: date, settings: { currency: settings.currency, timezone: settings.timezone, first: settings.reminder_days_first, final: settings.reminder_days_final }, counts, money: { ...money, profit: money.revenue - money.refunds - money.expenses - money.adjustments }, expiring, recent };
}

/* ------------------------------------------------------------------ */
/* Data quality                                                        */
/* ------------------------------------------------------------------ */
export async function quality(c: Ctx) {
  const date = today(c, await getSettings(c.db));
  const checks: { key: string; label: string; help: string; entity: string; sql: string; dated?: boolean }[] = [
    { key: "duplicates", label: "Possible duplicate institutions", help: "Same name after removing spaces and punctuation.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE lower(regexp_replace(name,'[^a-zA-Z0-9]','','g')) IN (SELECT lower(regexp_replace(name,'[^a-zA-Z0-9]','','g')) FROM institutions WHERE publish_status <> 'archived' GROUP BY 1 HAVING count(*) > 1) AND publish_status <> 'archived' ORDER BY name" },
    { key: "review", label: "Verified, but due for another check", help: "The next review date has passed. The website already shows these as not verified.", entity: "institutions", dated: true, sql: "SELECT id, name AS title, next_review_on::text AS note FROM institutions WHERE verification_status = 'verified' AND next_review_on < $1::date ORDER BY next_review_on" },
    { key: "scholarships", label: "Scholarships past their deadline", help: "The website marks these as closed.", entity: "scholarships", dated: true, sql: "SELECT id, name AS title, deadline_on::text AS note FROM scholarships WHERE publish_status = 'published' AND deadline_on < $1::date ORDER BY deadline_on" },
    { key: "jobs", label: "Jobs past their deadline", help: "The website no longer shows these.", entity: "jobs", dated: true, sql: "SELECT id, title, deadline_on::text AS note FROM vacancies WHERE publish_status = 'published' AND deadline_on < $1::date ORDER BY deadline_on" },
    { key: "deadlines", label: "Admission dates that have passed", help: "Archive these or add the next intake.", entity: "admission-deadlines", dated: true, sql: "SELECT id, title, coalesce(exam_on, closes_on)::text AS note FROM admission_deadlines WHERE publish_status = 'published' AND greatest(closes_on, exam_on, opens_on) < $1::date ORDER BY closes_on" },
    { key: "links", label: "Website links that did not open", help: "From the last link check.", entity: "institutions", sql: "SELECT i.id, i.name AS title, i.website_url AS note FROM institutions i JOIN link_checks l ON l.url = i.website_url WHERE NOT l.is_ok ORDER BY i.name" },
    { key: "contact", label: "No contact details", help: "No website, email or phone number.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE publish_status = 'published' AND website_url IS NULL AND email IS NULL AND coalesce(jsonb_array_length(contacts), 0) = 0 ORDER BY order_no NULLS LAST, name" },
    { key: "affiliation", label: "Colleges with no university linked", help: "Check who awards the degree.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE publish_status = 'published' AND levels ? 'College' AND NOT EXISTS (SELECT 1 FROM institution_universities x WHERE x.institution_id = institutions.id) ORDER BY name" },
    { key: "source", label: "No source recorded", help: "Add where the information came from.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE publish_status = 'published' AND source_url IS NULL ORDER BY order_no NULLS LAST, name" },
    { key: "courses", label: "Incomplete course information", help: "No course or stage is listed.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE publish_status = 'published' AND coalesce(jsonb_array_length(programs), 0) = 0 AND NOT EXISTS (SELECT 1 FROM institution_degrees x WHERE x.institution_id = institutions.id) ORDER BY name" },
    { key: "unverified", label: "Not verified yet", help: "Shown as \"Unverified\" on the website.", entity: "institutions", sql: "SELECT id, name AS title, district AS note FROM institutions WHERE publish_status = 'published' AND verification_status <> 'verified' ORDER BY order_no NULLS LAST, name" },
  ];
  const results = [];
  for (const { sql, dated, ...info } of checks) {
    const rows = await c.db.query(sql, dated ? [date] : []);
    results.push({ ...info, count: rows.length, sample: rows.slice(0, 50) });
  }
  return { checks: results };
}

/** Opens a few official websites and records whether they answered. */
export async function checkLinks(c: Ctx) {
  const rows = await c.db.query("SELECT DISTINCT i.website_url AS url, l.checked_at FROM institutions i LEFT JOIN link_checks l ON l.url = i.website_url WHERE i.website_url IS NOT NULL ORDER BY l.checked_at NULLS FIRST LIMIT 10");
  const results = await Promise.all(rows.map(async ({ url }) => {
    const host = new URL(url).hostname;
    if (!host.includes(".") || /^[\d.]+$|:|\.(local|internal|localhost)$/i.test(host)) return { url, ok: false, status: null };
    try {
      const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "SARAS link check" } });
      await res.body?.cancel();
      return { url, ok: res.status < 400 || res.status === 403 || res.status === 429, status: res.status };
    } catch {
      return { url, ok: false, status: null };
    }
  }));
  for (const r of results) await c.db.query("INSERT INTO link_checks (url, is_ok, status_code, checked_at) VALUES ($1,$2,$3,now()) ON CONFLICT (url) DO UPDATE SET is_ok = excluded.is_ok, status_code = excluded.status_code, checked_at = now()", [r.url, r.ok, r.status]);
  return { checked: results.length, failed: results.filter((r) => !r.ok).length };
}

/* ------------------------------------------------------------------ */
/* Seven-criterion score (kept from the current site)                  */
/* ------------------------------------------------------------------ */
const CRITERIA = [["academic_performance", "academic"], ["infrastructure", "infrastructure"], ["faculty_quality", "faculty"], ["course_availability", "course"], ["practical_extracurricular", "practical"], ["student_support", "support"], ["accessibility_environment", "accessibility"]] as const;

export async function getScore(c: Ctx) {
  const [row] = await c.db.query("SELECT * FROM institution_scores WHERE entity_type = $1 AND entity_id = $2", [pick(c.params.type, ["institution", "university"] as const, "type"), idParam(c)]);
  return { score: row ?? null };
}

export async function saveScore(c: Ctx) {
  const type = pick(c.params.type, ["institution", "university"] as const, "type");
  const id = idParam(c);
  const b = await readJson(c.req);
  const row: Row = {};
  let total = 0;
  let checked = 0;
  for (const [score, prefix] of CRITERIA) {
    const v = (b[score] ?? {}) as Row;
    const value = int(v.score, score.replace(/_/g, " "), { max: 100 });
    const note = text(v.note, "Note", { max: 600 });
    const source = text(v.source, "Source", { max: 400 });
    const verified = v.verified === true;
    if (verified && (value === null || !note || !source)) throw bad(`${score.replace(/_/g, " ")} needs a score, a note and a source before it can be confirmed.`);
    Object.assign(row, { [score]: value, [`${prefix}_verified`]: verified, [`${prefix}_note`]: note, [`${prefix}_source`]: source });
    if (verified && value !== null) {
      total += value;
      checked += 1;
    }
  }
  row.verified_criteria_count = checked;
  row.overall_score = checked ? Math.round(total / checked) : null;
  return c.db.tx(async (db) => {
    const [exists] = await db.query(type === "institution" ? "SELECT name AS title FROM institutions WHERE id = $1" : "SELECT fullname AS title FROM universities WHERE id = $1", [id]);
    if (!exists) throw missing();
    const keys = Object.keys(row);
    await db.query(
      `INSERT INTO institution_scores (entity_type, entity_id, last_verified_at, updated_by, ${keys.join(", ")}) VALUES ($1,$2,now(),$3,${keys.map((_, i) => `$${i + 4}`).join(",")})
       ON CONFLICT (entity_type, entity_id) DO UPDATE SET last_verified_at = now(), updated_at = now(), updated_by = excluded.updated_by, ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}`,
      [type, id, actor(c).id, ...keys.map((k) => row[k])],
    );
    await audit(db, actor(c), { action: "score.updated", entity: type === "institution" ? "institutions" : "universities", id, summary: `${exists.title}: score ${row.overall_score ?? "not published"} from ${checked} of 7 criteria`, after: row });
    return { overall: row.overall_score, checked };
  });
}

/* ------------------------------------------------------------------ */
/* Audit log and full export                                           */
/* ------------------------------------------------------------------ */
export async function auditList(c: Ctx) {
  const { page, size, offset } = paging(c, 50);
  const values: unknown[] = [];
  const where: string[] = [];
  if (param(c, "q")) where.push(`(summary ILIKE $${values.push(like(param(c, "q")))} OR action ILIKE $${values.length})`);
  if (param(c, "area")) where.push(`action LIKE $${values.push(`${param(c, "area").replace(/[^a-z]/g, "")}.%`)}`);
  if (param(c, "from")) where.push(`created_at >= $${values.push(day(param(c, "from"), "From date"))}::date`);
  const sql = `FROM audit_logs${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  const items = await c.db.query(`SELECT * ${sql} ORDER BY id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n ${sql}`, values);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)) };
}

/** Everything except passwords and sessions, as one file the owner can keep. */
export async function exportAll(c: Ctx): Promise<Response> {
  const tables = (await c.db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")).map((r) => r.tablename as string).filter((t) => /^[a-z_]+$/.test(t) && !["admin_sessions", "rate_limits", "preview_files"].includes(t));
  const parts = tables.map((t) => `SELECT '${t}' AS k, (SELECT coalesce(json_agg(x), '[]'::json) FROM ${t === "admin_users" ? "(SELECT id, email, name, role, is_active, created_at FROM admin_users)" : t} x) AS v`);
  const [file] = await c.db.query<{ body: string }>(`SELECT json_build_object('exportedAt', $1::text, 'tables', json_object_agg(k, v))::text AS body FROM (${parts.join(" UNION ALL ")}) q`, [c.now.toISOString()]);
  await audit(c.db, actor(c), { action: "data.exported", entity: "database", summary: "Downloaded a full data export" });
  return new Response(file.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "content-disposition": `attachment; filename="saras-export-${c.now.toISOString().slice(0, 10)}.json"` } });
}
