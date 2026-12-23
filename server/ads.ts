// Advertising campaigns. A campaign is shown only when it is approved, inside its dates,
// not paused or cancelled, under its view limit, and fully paid (unless it was agreed as free).
import { actor, addDays, audit, bad, conflict, daysBetween, getSettings, HttpError, idParam, int, json, like, limit, missing, money, must, mustDay, nextNumber, paging, param, pick, readJson, siteImage, text, today, webUrl, type Ctx, type Db, type Row } from "./core";

const PAID = "coalesce((SELECT sum(p.amount_minor) FROM payments p WHERE p.campaign_id = x.id AND p.status = 'verified'), 0)";
const VIEWS = "coalesce((SELECT sum(m.impressions) FROM ad_metrics_daily m WHERE m.campaign_id = x.id), 0)::int";
const CLICKS = "coalesce((SELECT sum(m.clicks) FROM ad_metrics_daily m WHERE m.campaign_id = x.id), 0)::int";
const STATE = `CASE
  WHEN x.cancelled_at IS NOT NULL THEN 'cancelled'
  WHEN x.approval_status <> 'approved' THEN x.approval_status
  WHEN x.ends_on < $1::date THEN 'expired'
  WHEN x.is_paused THEN 'paused'
  WHEN x.agreed_amount_minor > ${PAID} THEN 'awaiting_payment'
  WHEN x.impression_limit IS NOT NULL AND ${VIEWS} >= x.impression_limit THEN 'limit_reached'
  WHEN x.starts_on > $1::date THEN 'scheduled'
  ELSE 'active' END`;

export async function listCampaigns(c: Ctx) {
  const date = today(c, await getSettings(c.db));
  const { page, size, offset } = paging(c);
  const values: unknown[] = [date];
  const where: string[] = [];
  if (param(c, "q")) where.push(`(x.name ILIKE $${values.push(like(param(c, "q")))} OR a.company ILIKE $${values.length} OR x.reference ILIKE $${values.length})`);
  if (param(c, "state")) where.push(`${STATE} = $${values.push(param(c, "state"))}`);
  const sql = `FROM ad_campaigns x JOIN advertisers a ON a.id = x.advertiser_id JOIN ad_placements l ON l.id = x.placement_id${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  const items = await c.db.query(`SELECT x.*, a.company, l.label AS place, ${STATE} AS state, ${VIEWS} AS views, ${CLICKS} AS clicks, ${PAID}::bigint AS paid_minor ${sql} ORDER BY x.id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n, max($1::date) AS d ${sql}`, values);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)), today: date };
}

export async function getCampaign(c: Ctx) {
  const date = today(c, await getSettings(c.db));
  const id = idParam(c);
  const [campaign] = await c.db.query(`SELECT x.*, a.company, a.email AS advertiser_email, a.contact_name, l.label AS place, l.recommended_size, ${STATE} AS state, ${VIEWS} AS views, ${CLICKS} AS clicks, ${PAID}::bigint AS paid_minor FROM ad_campaigns x JOIN advertisers a ON a.id = x.advertiser_id JOIN ad_placements l ON l.id = x.placement_id WHERE x.id = $2`, [date, id]);
  if (!campaign) throw missing("Campaign");
  return {
    campaign,
    payments: await c.db.query("SELECT p.*, r.number AS receipt_number, r.id AS receipt_id FROM payments p LEFT JOIN receipts r ON r.payment_id = p.id WHERE p.campaign_id = $1 ORDER BY p.id DESC", [id]),
    daily: await c.db.query("SELECT metric_date, impressions, clicks FROM ad_metrics_daily WHERE campaign_id = $1 ORDER BY metric_date DESC LIMIT 60", [id]),
    history: await c.db.query("SELECT action, summary, actor_email, created_at FROM audit_logs WHERE entity = 'ad_campaigns' AND entity_id = $1 ORDER BY id DESC LIMIT 50", [String(id)]),
  };
}

/** How many approved campaigns already use this place on overlapping dates. */
async function checkSpace(db: Db, placementId: number, start: string, end: string, exceptId: number | null): Promise<void> {
  const [place] = await db.query("SELECT label, max_slots, is_exclusive FROM ad_placements WHERE id = $1 FOR UPDATE", [placementId]);
  if (!place) throw bad("Choose a place on the website.");
  const [used] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM ad_campaigns WHERE placement_id = $1 AND approval_status = 'approved' AND cancelled_at IS NULL AND starts_on <= $3 AND ends_on >= $2 AND id <> $4", [placementId, start, end, exceptId ?? 0]);
  if (used.n >= (place.is_exclusive ? 1 : place.max_slots)) throw conflict(`"${place.label}" is already full on those dates (${used.n} approved). Choose other dates or another place.`);
}

export async function saveCampaign(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const id = c.params.id ? idParam(c) : null;
  const next: Row = {
    advertiser_id: int(b.advertiserId, "Advertiser", { min: 1 }), placement_id: int(b.placementId, "Place", { min: 1 }), package_id: int(b.packageId, "Package"),
    name: must(b.name, "Name", 160), label: pick(b.label ?? "Sponsored", ["Advertisement", "Sponsored", "Featured"] as const, "label"), image_url: siteImage(b.imageUrl, "Picture"), image_alt: text(b.imageAlt, "Picture description"),
    target_url: webUrl(b.targetUrl, "Link"), starts_on: mustDay(b.startsOn, "Start date"), ends_on: mustDay(b.endsOn, "End date"), agreed_amount_minor: money(b.amount ?? 0, settings.currency, "Agreed price", { zero: true }),
    impression_limit: int(b.impressionLimit, "Maximum views", { min: 1 }), notes: text(b.notes, "Notes", { max: 2000 }),
  };
  if (!next.advertiser_id) throw bad("Choose an advertiser.");
  if (!next.placement_id) throw bad("Choose a place on the website.");
  if (next.ends_on < next.starts_on) throw bad("The end date cannot be before the start date.");
  return c.db.tx(async (db) => {
    const keys = Object.keys(next);
    if (!id) {
      const [row] = await db.query(`INSERT INTO ad_campaigns (reference, currency, ${keys.join(", ")}) VALUES ($1,$2,${keys.map((_, i) => `$${i + 3}`).join(",")}) RETURNING id, reference`, [await nextNumber(db, "ADV", Number(today(c, settings).slice(0, 4))), settings.currency, ...keys.map((k) => next[k])]);
      await audit(db, actor(c), { action: "campaign.created", entity: "ad_campaigns", id: row.id, summary: `${row.reference}: created "${next.name}"`, after: next });
      return { id: row.id };
    }
    const [before] = await db.query("SELECT * FROM ad_campaigns WHERE id = $1 FOR UPDATE", [id]);
    if (!before) throw missing("Campaign");
    if (before.cancelled_at) throw conflict("A cancelled campaign cannot be changed.");
    const changed = keys.filter((k) => (before[k] ?? null) !== (next[k] ?? null));
    if (!changed.length) return { id };
    const [paid] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM payments WHERE campaign_id = $1 AND status IN ('verified','partially_refunded','refunded')", [id]);
    if (paid.n && changed.includes("agreed_amount_minor")) throw conflict("This campaign already has a verified payment, so its price is fixed. Record a refund or a new payment instead.");
    // Anything visitors would see differently needs approving again.
    const again = before.approval_status === "approved" && changed.some((k) => ["image_url", "target_url", "placement_id", "starts_on", "ends_on", "label", "name"].includes(k));
    await db.query(`UPDATE ad_campaigns SET ${changed.map((k, i) => `${k} = $${i + 2}`).join(", ")}${again ? ", approval_status = 'pending', approved_at = NULL, approved_by = NULL" : ""}, updated_at = now() WHERE id = $1`, [id, ...changed.map((k) => next[k])]);
    await audit(db, actor(c), { action: "campaign.updated", entity: "ad_campaigns", id, summary: `${before.reference}: changed ${changed.join(", ").replace(/_/g, " ")}${again ? ". Needs approval again" : ""}`, before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: Object.fromEntries(changed.map((k) => [k, next[k]])) });
    return { id, needsApproval: again };
  });
}

export async function campaignAction(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const action = pick(b.action, ["submit", "approve", "reject", "pause", "resume", "cancel", "renew"] as const, "action");
  const reason = text(b.reason, "Reason", { max: 500 });
  return c.db.tx(async (db) => {
    const id = idParam(c);
    const [x] = await db.query("SELECT * FROM ad_campaigns WHERE id = $1 FOR UPDATE", [id]);
    if (!x) throw missing("Campaign");
    if (x.cancelled_at && action !== "renew") throw conflict("This campaign was cancelled.");
    const set = (sql: string, values: unknown[] = []) => db.query(`UPDATE ad_campaigns SET ${sql}, updated_at = now() WHERE id = $1`, [id, ...values]);
    if (action === "submit") {
      if (!["draft", "rejected"].includes(x.approval_status)) throw conflict("This campaign was already submitted.");
      await set("approval_status = 'pending', rejection_reason = NULL");
    } else if (action === "approve") {
      if (x.approval_status === "approved") throw conflict("This campaign is already approved.");
      if (!x.image_url) throw bad("Add a picture before approving.");
      if (x.ends_on < date) throw bad("This campaign has already ended.");
      await checkSpace(db, x.placement_id, x.starts_on, x.ends_on, id);
      await set("approval_status = 'approved', approved_by = $2, approved_at = now(), rejection_reason = NULL", [actor(c).id]);
    } else if (action === "reject") {
      if (!reason) throw bad("Write why this campaign is rejected.");
      await set("approval_status = 'rejected', rejection_reason = $2, approved_at = NULL, approved_by = NULL", [reason]);
    } else if (action === "pause" || action === "resume") {
      if (x.is_paused === (action === "pause")) throw conflict(`This campaign is ${x.is_paused ? "already paused" : "not paused"}.`);
      await set("is_paused = $2", [action === "pause"]);
    } else if (action === "cancel") {
      if (!reason) throw bad("Write why this campaign is cancelled.");
      await set("cancelled_at = now()");
    } else {
      const start = mustDay(b.startsOn, "Start date");
      const end = addDays(start, daysBetween(x.starts_on, x.ends_on));
      const [row] = await db.query(
        `INSERT INTO ad_campaigns (reference, advertiser_id, placement_id, package_id, name, label, image_url, image_alt, target_url, starts_on, ends_on, agreed_amount_minor, currency, impression_limit, renews_id)
         SELECT $2, advertiser_id, placement_id, package_id, name, label, image_url, image_alt, target_url, $3, $4, agreed_amount_minor, currency, impression_limit, id FROM ad_campaigns WHERE id = $1 RETURNING id, reference`,
        [id, await nextNumber(db, "ADV", Number(date.slice(0, 4))), start, end],
      );
      await audit(db, actor(c), { action: "campaign.renewed", entity: "ad_campaigns", id: row.id, summary: `${row.reference}: renewal of ${x.reference}, from ${start} to ${end}` });
      return { id: row.id };
    }
    await audit(db, actor(c), { action: `campaign.${action}`, entity: "ad_campaigns", id, summary: `${x.reference} "${x.name}": ${action}${reason ? `. ${reason}` : ""}` });
    return { ok: true };
  });
}

export async function calendar(c: Ctx) {
  const date = today(c, await getSettings(c.db));
  const from = param(c, "from") || date;
  const places = await c.db.query("SELECT id, label, max_slots, is_exclusive, is_active FROM ad_placements ORDER BY id");
  const booked = await c.db.query("SELECT x.id, x.reference, x.name, x.placement_id, x.starts_on, x.ends_on, x.approval_status, a.company FROM ad_campaigns x JOIN advertisers a ON a.id = x.advertiser_id WHERE x.cancelled_at IS NULL AND x.approval_status IN ('approved','pending') AND x.ends_on >= $1 ORDER BY x.starts_on", [from]);
  return { today: date, places, booked };
}

/* Public side */
/** The campaigns visitors may see on a given day, as one part of the public directory query. */
export const liveAds = (day: string) =>
  `SELECT x.id, x.name, x.label, x.image_url AS image, coalesce(x.image_alt, x.name) AS alt, x.target_url AS url,
     json_build_object('key', l.key, 'pages', l.pages, 'position', l.position, 'aspect', l.aspect, 'maxSlots', l.max_slots, 'exclusive', l.is_exclusive) AS placement
   FROM ad_campaigns x JOIN ad_placements l ON l.id = x.placement_id WHERE l.is_active AND (${STATE.split("$1::date").join(day)}) = 'active' ORDER BY ${VIEWS}, x.id`;

export async function recordAdEvent(c: Ctx): Promise<Response> {
  await limit(c, "ad", c.ip, 240, 3600);
  const b = await readJson(c.req, 1_000);
  const column = pick(b.type, ["view", "click"] as const, "event") === "view" ? "impressions" : "clicks";
  const id = int(b.id, "Campaign", { min: 1 });
  const date = today(c, await getSettings(c.db));
  // One view or click per visitor and campaign each hour, so reloading cannot inflate the numbers.
  try {
    await limit(c, `ad-${column}-${id}`, c.ip, 1, 3600);
  } catch (error) {
    if (error instanceof HttpError) return json({ ok: true, counted: false });
    throw error;
  }
  const live = await c.db.query(`SELECT x.id FROM ad_campaigns x WHERE x.id = $2 AND ${STATE} = 'active'`, [date, id]);
  if (!live.length) return json({ ok: true, counted: false });
  await c.db.query(`INSERT INTO ad_metrics_daily (campaign_id, metric_date, ${column}) VALUES ($1, $2, 1) ON CONFLICT (campaign_id, metric_date) DO UPDATE SET ${column} = ad_metrics_daily.${column} + 1`, [id, date]);
  return json({ ok: true, counted: true });
}
