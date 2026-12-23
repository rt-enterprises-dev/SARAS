// Membership plans, prices, offers, benefits and subscriptions.
//
// Period rules
//   weekly  = 7 days, monthly = one calendar month, yearly = 365 days.
//   A period starts at the beginning of starts_on and ends at the beginning of expires_on,
//   both in the business timezone. expires_on is therefore the first day without benefits.
//   Pausing stops the clock: the unused days are added back when the plan resumes.
import {
  actor, addDays, addMonth, audit, bad, conflict, day, daysBetween, formatMoney, getSettings, idParam, int, missing, money, must, nextNumber, paging, param, like,
  pick, readJson, text, today, type Admin, type Ctx, type Db, type Row,
} from "./core";

export const DURATIONS = ["weekly", "monthly", "yearly"] as const;
export type Duration = (typeof DURATIONS)[number];
const DURATION_LABEL: Record<string, string> = { weekly: "1 week", monthly: "1 month", yearly: "1 year", custom: "custom period" };

export function periodEnd(start: string, duration: Duration): string {
  return duration === "weekly" ? addDays(start, 7) : duration === "yearly" ? addDays(start, 365) : addMonth(start);
}

/* ------------------------------------------------------------------ */
/* Who a subscription belongs to                                       */
/* ------------------------------------------------------------------ */
export const OWNERS = {
  institution: { column: "institution_id", table: "institutions", title: "name" },
  university: { column: "university_id", table: "universities", title: "fullname" },
  consultancy: { column: "consultancy_id", table: "consultancies", title: "title" },
} as const;
export type OwnerType = keyof typeof OWNERS;
const OWNER_JOIN = "LEFT JOIN institutions i ON i.id = s.institution_id LEFT JOIN universities u ON u.id = s.university_id LEFT JOIN consultancies k ON k.id = s.consultancy_id";
const OWNER_NAME = "coalesce(i.name, u.fullname, k.title)";
const ownerOf = (s: Row): { type: OwnerType; id: number } =>
  s.institution_id ? { type: "institution", id: s.institution_id } : s.university_id ? { type: "university", id: s.university_id } : { type: "consultancy", id: s.consultancy_id };

/* ------------------------------------------------------------------ */
/* Plans, prices, offers, benefits                                     */
/* ------------------------------------------------------------------ */
export async function listPlans(c: Ctx) {
  const settings = await getSettings(c.db);
  const [plans, prices, offers, features, values] = [
    await c.db.query("SELECT * FROM plans ORDER BY rank"),
    await c.db.query("SELECT p.*, a.email AS created_by_email FROM plan_prices p LEFT JOIN admin_users a ON a.id = p.created_by ORDER BY p.id DESC"),
    await c.db.query("SELECT * FROM plan_offers ORDER BY ends_on DESC, id DESC"),
    await c.db.query("SELECT * FROM plan_features ORDER BY sort_order"),
    await c.db.query("SELECT * FROM plan_feature_values"),
  ];
  return { plans, prices, offers, features, values, currency: settings.currency, today: today(c, settings) };
}

export async function updatePlan(c: Ctx) {
  const b = await readJson(c.req);
  const id = c.params.id;
  return c.db.tx(async (db) => {
    const [before] = await db.query("SELECT * FROM plans WHERE id = $1 FOR UPDATE", [id]);
    if (!before) throw missing("Plan");
    const next = { name: must(b.name ?? before.name, "Name", 60), description: text(b.description ?? before.description, "Description", { max: 600 }) ?? "", is_active: b.isActive === undefined ? before.is_active : b.isActive === true };
    if (before.is_base && !next.is_active) throw bad("The Standard plan is where expired plans return, so it must stay active.");
    await db.query("UPDATE plans SET name = $2, description = $3, is_active = $4, updated_at = now() WHERE id = $1", [id, next.name, next.description, next.is_active]);
    await audit(db, actor(c), { action: "plan.updated", entity: "plans", id, summary: `Updated the ${next.name} plan`, before: { name: before.name, description: before.description, is_active: before.is_active }, after: next });
    return { ok: true };
  });
}

/** Closes the current price and starts a new one. Old prices and existing subscriptions never change. */
export async function setPrice(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const duration = pick(b.duration, DURATIONS, "duration");
  const amount = b.amount === null || b.amount === "" ? null : money(b.amount, settings.currency, "Price", { zero: true });
  const note = text(b.note, "Reason", { max: 300 });
  return c.db.tx(async (db) => {
    const [plan] = await db.query("SELECT id, name FROM plans WHERE id = $1 FOR UPDATE", [c.params.id]);
    if (!plan) throw missing("Plan");
    const [current] = await db.query("SELECT * FROM plan_prices WHERE plan_id = $1 AND duration = $2 AND effective_to IS NULL", [plan.id, duration]);
    if (current && amount !== null && current.amount_minor === amount && current.currency === settings.currency) throw bad("That is already the current price.");
    if (!current && amount === null) throw bad("There is no price to remove.");
    if (current) await db.query("UPDATE plan_prices SET effective_to = greatest(now(), effective_from) WHERE id = $1", [current.id]);
    if (amount !== null) await db.query("INSERT INTO plan_prices (plan_id, duration, amount_minor, currency, note, created_by) VALUES ($1,$2,$3,$4,$5,$6)", [plan.id, duration, amount, settings.currency, note, actor(c).id]);
    await audit(db, actor(c), {
      action: "plan.price_changed", entity: "plans", id: plan.id,
      summary: `${plan.name}, ${DURATION_LABEL[duration]}: ${current ? formatMoney(current.amount_minor, current.currency) : "no price"} to ${amount === null ? "no price" : formatMoney(amount, settings.currency)}`,
      before: current ? { amount_minor: current.amount_minor, currency: current.currency } : null, after: amount === null ? null : { amount_minor: amount, currency: settings.currency, note },
    });
    return { ok: true };
  });
}

export async function setFeatures(c: Ctx) {
  const b = await readJson(c.req);
  const list = Array.isArray(b.features) ? (b.features as Row[]) : [];
  return c.db.tx(async (db) => {
    const [plan] = await db.query("SELECT id, name FROM plans WHERE id = $1 FOR UPDATE", [c.params.id]);
    if (!plan) throw missing("Plan");
    const known = new Map((await db.query("SELECT key, value_type, label FROM plan_features")).map((x) => [x.key, x]));
    const before = await db.query("SELECT feature_key, enabled, limit_value FROM plan_feature_values WHERE plan_id = $1 ORDER BY feature_key", [plan.id]);
    for (const item of list) {
      const def = known.get(String(item.key));
      if (!def) throw bad("Unknown benefit.");
      const enabled = item.enabled === true;
      const value = def.value_type === "number" && enabled ? int(item.limit, def.label, { max: 500 }) : null;
      if (def.value_type === "number" && enabled && value === null) throw bad(`Enter a number for "${def.label}".`);
      await db.query("INSERT INTO plan_feature_values (plan_id, feature_key, enabled, limit_value) VALUES ($1,$2,$3,$4) ON CONFLICT (plan_id, feature_key) DO UPDATE SET enabled = excluded.enabled, limit_value = excluded.limit_value", [plan.id, def.key, enabled, value]);
    }
    const after = await db.query("SELECT feature_key, enabled, limit_value FROM plan_feature_values WHERE plan_id = $1 ORDER BY feature_key", [plan.id]);
    await audit(db, actor(c), { action: "plan.benefits_changed", entity: "plans", id: plan.id, summary: `Changed the benefits of the ${plan.name} plan`, before, after });
    return { ok: true };
  });
}

export async function saveOffer(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const type = pick(b.discountType, ["percent", "amount"] as const, "discount type");
  const value = type === "percent" ? int(b.discountValue, "Discount", { min: 1, max: 100 }) : money(b.discountValue, settings.currency, "Discount");
  if (!value) throw bad("Enter a discount.");
  const starts = day(b.startsOn, "Start date");
  const ends = day(b.endsOn, "End date");
  if (!starts || !ends) throw bad("Choose a start and end date.");
  if (ends < starts) throw bad("The end date cannot be before the start date.");
  const values = [must(b.name, "Name", 100), b.planId ? pick(b.planId, ["standard", "medium", "premium"] as const, "plan") : null, b.duration ? pick(b.duration, DURATIONS, "duration") : null, type, value, starts, ends, b.isActive !== false];
  const id = c.params.id ? idParam(c) : null;
  return c.db.tx(async (db) => {
    const [row] = id
      ? await db.query("UPDATE plan_offers SET name=$1, plan_id=$2, duration=$3, discount_type=$4, discount_value=$5, starts_on=$6, ends_on=$7, is_active=$8 WHERE id=$9 RETURNING *", [...values, id])
      : await db.query("INSERT INTO plan_offers (name, plan_id, duration, discount_type, discount_value, starts_on, ends_on, is_active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *", values);
    if (!row) throw missing("Offer");
    await audit(db, actor(c), { action: id ? "offer.updated" : "offer.created", entity: "plan_offers", id: row.id, summary: `${id ? "Updated" : "Created"} the offer "${row.name}"`, after: row });
    return { id: row.id };
  });
}

/** The price a customer would pay today, with the best running offer applied. */
async function priceFor(db: Db, planId: string, duration: Duration, currency: string, date: string) {
  const [price] = await db.query("SELECT amount_minor FROM plan_prices WHERE plan_id = $1 AND duration = $2 AND currency = $3 AND effective_to IS NULL", [planId, duration, currency]);
  if (!price) return null;
  const list = price.amount_minor as number;
  const offers = await db.query("SELECT * FROM plan_offers WHERE is_active AND starts_on <= $1 AND ends_on >= $1 AND (plan_id IS NULL OR plan_id = $2) AND (duration IS NULL OR duration = $3)", [date, planId, duration]);
  let best: { id: number; name: string; amount: number } | null = null;
  for (const o of offers) {
    const amount = o.discount_type === "percent" ? list - Math.round((list * o.discount_value) / 100) : Math.max(0, list - o.discount_value);
    if (!best || amount < best.amount) best = { id: o.id, name: o.name, amount };
  }
  return { list, amount: best ? best.amount : list, offer: best };
}

export async function quote(c: Ctx) {
  const settings = await getSettings(c.db);
  const duration = pick(param(c, "duration"), DURATIONS, "duration");
  const date = today(c, settings);
  const price = await priceFor(c.db, param(c, "plan"), duration, settings.currency, date);
  return { price, currency: settings.currency, startsOn: date, expiresOn: periodEnd(date, duration) };
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */
/** The status people see. An active plan past its expiry is "expired" even if the nightly job has not run. */
const LIVE_STATUS = (n: string, soon: string) => `CASE WHEN s.status = 'active' AND s.expires_on <= ${n}::date THEN 'expired' WHEN s.status = 'active' AND s.starts_on > ${n}::date THEN 'scheduled' WHEN s.status = 'active' AND s.expires_on <= ${n}::date + ${soon}::int THEN 'expiring' ELSE s.status END`;

export async function listSubscriptions(c: Ctx) {
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  await expireDue(c.db, date);
  const { page, size, offset } = paging(c);
  const values: unknown[] = [date, settings.reminder_days_first];
  const where: string[] = [];
  if (param(c, "q")) where.push(`(${OWNER_NAME} ILIKE $${values.push(like(param(c, "q")))} OR s.reference ILIKE $${values.length})`);
  if (param(c, "status")) where.push(`${LIVE_STATUS("$1", "$2")} = $${values.push(param(c, "status"))}`);
  if (param(c, "plan")) where.push(`s.plan_id = $${values.push(param(c, "plan"))}`);
  const sql = `FROM subscriptions s ${OWNER_JOIN} JOIN plans p ON p.id = s.plan_id${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  // Every parameter is used in both queries so their types are always known.
  const items = await c.db.query(`SELECT s.*, ${OWNER_NAME} AS listing_name, p.name AS plan_name, ${LIVE_STATUS("$1", "$2")} AS live_status, s.expires_on - $1::date AS days_left ${sql} ORDER BY s.id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n, max($1::date) AS d, max($2::int) AS r ${sql}`, values);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)), today: date };
}

export async function getSubscription(c: Ctx) {
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  await expireDue(c.db, date);
  const id = idParam(c);
  const [sub] = await c.db.query(`SELECT s.*, ${OWNER_NAME} AS listing_name, coalesce(i.email, u.contact->>'email', k.email) AS listing_email, p.name AS plan_name, ${LIVE_STATUS("$2", "$3")} AS live_status, s.expires_on - $2::date AS days_left, o.name AS offer_name FROM subscriptions s ${OWNER_JOIN} JOIN plans p ON p.id = s.plan_id LEFT JOIN plan_offers o ON o.id = s.offer_id WHERE s.id = $1`, [id, date, settings.reminder_days_first]);
  if (!sub) throw missing("Subscription");
  const owner = ownerOf(sub);
  return {
    subscription: sub,
    events: await c.db.query("SELECT * FROM subscription_events WHERE subscription_id = $1 ORDER BY id DESC", [id]),
    payments: await c.db.query("SELECT p.*, r.number AS receipt_number, r.id AS receipt_id FROM payments p LEFT JOIN receipts r ON r.payment_id = p.id WHERE p.subscription_id = $1 ORDER BY p.id DESC", [id]),
    communications: await c.db.query("SELECT * FROM communication_logs WHERE subscription_id = $1 ORDER BY happened_on DESC, id DESC", [id]),
    others: await c.db.query(`SELECT s.id, s.reference, s.plan_id, s.status, s.starts_on, s.expires_on, s.agreed_amount_minor, s.currency FROM subscriptions s WHERE s.${OWNERS[owner.type].column} = $1 AND s.id <> $2 ORDER BY s.id DESC`, [owner.id, id]),
    today: date,
  };
}

async function record(db: Db, who: Admin | { id: null; email: string }, action: string, before: Row, after: Row, name: string, note: string | null) {
  await db.query(
    "INSERT INTO subscription_events (subscription_id, action, from_plan_id, to_plan_id, from_status, to_status, from_expires_on, to_expires_on, note, actor_id, actor_email) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    [after.id, action, before.plan_id ?? null, after.plan_id, before.status ?? null, after.status, before.expires_on ?? null, after.expires_on ?? null, note, who.id, who.email],
  );
  const brief = (s: Row) => ({ plan: s.plan_id, status: s.status, starts_on: s.starts_on, expires_on: s.expires_on });
  await audit(db, who, { action: `subscription.${action}`, entity: "subscriptions", id: after.id, summary: `${name}: ${action.replace(/_/g, " ")}${note ? `. ${note}` : ""}`, before: before.id ? brief(before) : undefined, after: brief(after) });
}

export async function createSubscription(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const me = actor(c);
  const ownerType = pick(b.ownerType, ["institution", "university", "consultancy"] as const, "listing type");
  const ownerId = int(b.ownerId, "Listing", { min: 1 });
  if (!ownerId) throw bad("Choose a listing.");
  const planId = pick(b.planId, ["standard", "medium", "premium"] as const, "plan");
  const duration = pick(b.duration, [...DURATIONS, "custom"] as const, "duration");
  const startsOn = day(b.startsOn, "Start date");
  const expiresOn = day(b.expiresOn, "Expiry date");
  if (duration === "custom") {
    if (!startsOn || !expiresOn) throw bad("A custom period needs a start date and an expiry date.");
    if (expiresOn <= startsOn) throw bad("The expiry date must be after the start date.");
  }
  return c.db.tx(async (db) => {
    const o = OWNERS[ownerType];
    const [owner] = await db.query(`SELECT id, ${o.title} AS name FROM ${o.table} WHERE id = $1`, [ownerId]);
    if (!owner) throw missing("Listing");
    const [plan] = await db.query("SELECT * FROM plans WHERE id = $1", [planId]);
    if (!plan?.is_active) throw bad("That plan is not on sale.");
    const price = duration === "custom" ? null : await priceFor(db, planId, duration, settings.currency, date);
    const custom = b.amount === undefined || b.amount === null || b.amount === "" ? null : money(b.amount, settings.currency, "Agreed amount", { zero: true });
    if (custom === null && !price) throw bad(`There is no ${settings.currency} price for ${plan.name}, ${DURATION_LABEL[duration]}. Set one under Plans and prices, or enter the agreed amount.`);
    const agreed = custom ?? price!.amount;
    const year = Number(date.slice(0, 4));
    const [sub] = await db.query(
      `INSERT INTO subscriptions (reference, ${o.column}, plan_id, duration, status, starts_on, expires_on, list_amount_minor, agreed_amount_minor, currency, offer_id, renews_id, notes, created_by)
       VALUES ($1,$2,$3,$4,'pending',$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [await nextNumber(db, "SUB", year), ownerId, planId, duration, startsOn, duration === "custom" ? expiresOn : null, price?.list ?? null, agreed, settings.currency, custom === null ? (price?.offer?.id ?? null) : null, int(b.renewsId, "Renewal"), text(b.notes, "Notes", { max: 2000 }), me.id],
    );
    await record(db, me, b.renewsId ? "renewal_created" : "created", {}, sub, owner.name, null);
    let paymentId: number | null = null;
    if (agreed > 0) {
      const [payment] = await db.query(
        "INSERT INTO payments (reference, purpose, payer_name, service_label, subscription_id, amount_minor, currency, status, created_by) VALUES ($1,'subscription',$2,$3,$4,$5,$6,'awaiting_payment',$7) RETURNING id",
        [await nextNumber(db, "PAY", year), owner.name, `${plan.name} membership, ${DURATION_LABEL[duration]}`, sub.id, agreed, settings.currency, me.id],
      );
      paymentId = payment.id;
    }
    return { id: sub.id, paymentId };
  });
}

/** Locks the subscription and its listing, so two actions can never run on it at the same time. */
async function lock(db: Db, id: number): Promise<{ sub: Row; name: string }> {
  const [sub] = await db.query("SELECT * FROM subscriptions WHERE id = $1 FOR UPDATE", [id]);
  if (!sub) throw missing("Subscription");
  const owner = ownerOf(sub);
  const o = OWNERS[owner.type];
  const [row] = await db.query(`SELECT ${o.title} AS name FROM ${o.table} WHERE id = $1 FOR UPDATE`, [owner.id]);
  return { sub, name: row.name };
}

async function noOverlap(db: Db, sub: Row, start: string, end: string, date: string): Promise<void> {
  const owner = ownerOf(sub);
  const [other] = await db.query(
    `SELECT reference, starts_on, expires_on FROM subscriptions WHERE ${OWNERS[owner.type].column} = $1 AND id <> $2 AND status IN ('active','paused') AND expires_on > $5::date AND starts_on < $4::date AND expires_on > $3::date LIMIT 1`,
    [owner.id, sub.id, start, end, date],
  );
  if (other) throw conflict(`This listing already has ${other.reference}, which runs from ${other.starts_on} to ${addDays(other.expires_on, -1)}. Renew, change or cancel that one first.`);
}

export async function activate(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  return c.db.tx(async (db) => {
    const { sub, name } = await lock(db, idParam(c));
    if (sub.status !== "pending") throw conflict(`This subscription is already ${sub.status}.`);
    const note = text(b.note, "Reason", { max: 500 });
    let paymentId: number | null = null;
    if (sub.agreed_amount_minor > 0) {
      const paid = await db.query("SELECT id, amount_minor FROM payments WHERE subscription_id = $1 AND status = 'verified' ORDER BY id", [sub.id]);
      const total = paid.reduce((n, p) => n + p.amount_minor, 0);
      if (total < sub.agreed_amount_minor) throw conflict(paid.length ? `Verified payments come to ${formatMoney(total, sub.currency)}, but ${formatMoney(sub.agreed_amount_minor, sub.currency)} was agreed.` : "There is no verified payment for this subscription yet. Check your bank account and verify the payment first.");
      paymentId = paid[paid.length - 1].id;
    } else if (!note) {
      throw bad("This plan is free. Write the reason before activating it.");
    }
    let start = day(b.startsOn, "Start date") ?? sub.starts_on;
    if (!start) {
      start = date;
      if (sub.renews_id) {
        const [old] = await db.query("SELECT status, expires_on FROM subscriptions WHERE id = $1", [sub.renews_id]);
        // A renewal continues where the current period ends, so no paid day is lost.
        if (old && old.status === "active" && old.expires_on > date) start = old.expires_on as string;
      }
    }
    const end = sub.duration === "custom" ? (sub.expires_on as string) : periodEnd(start as string, sub.duration);
    if (end <= date) throw bad("With that start date the period would already be over.");
    await noOverlap(db, sub, start as string, end, date);
    const [after] = await db.query("UPDATE subscriptions SET status = 'active', starts_on = $2, expires_on = $3, activation_payment_id = $4, updated_at = now() WHERE id = $1 RETURNING *", [sub.id, start, end, paymentId]);
    await record(db, actor(c), sub.renews_id ? "renewed" : "activated", sub, after, name, note);
    return { ok: true, startsOn: start, expiresOn: end };
  });
}

/** When a period gets longer, later periods that were already sold move by the same number of days. */
async function moveLater(db: Db, c: Ctx, sub: Row, from: string, days: number, name: string): Promise<void> {
  const owner = ownerOf(sub);
  const later = await db.query(`SELECT * FROM subscriptions WHERE ${OWNERS[owner.type].column} = $1 AND id <> $2 AND status = 'active' AND starts_on >= $3::date ORDER BY starts_on DESC`, [owner.id, sub.id, from]);
  for (const x of later) {
    const [after] = await db.query("UPDATE subscriptions SET starts_on = $2, expires_on = $3, updated_at = now() WHERE id = $1 RETURNING *", [x.id, addDays(x.starts_on, days), addDays(x.expires_on, days)]);
    await record(db, actor(c), "moved", x, after, name, `Moved ${days} days because ${sub.reference} now ends later`);
  }
}

export async function changeSubscription(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const action = pick(b.action, ["extend", "pause", "resume", "cancel", "change_plan", "set_dates"] as const, "action");
  const note = must(b.note, "Reason", 500);
  return c.db.tx(async (db) => {
    const { sub, name } = await lock(db, idParam(c));
    const live = sub.status === "active" && sub.expires_on > date;
    const save = async (sql: string, values: unknown[], label: string) => {
      const [after] = await db.query(`UPDATE subscriptions SET ${sql}, updated_at = now() WHERE id = $1 RETURNING *`, [sub.id, ...values]);
      await record(db, actor(c), label, sub, after, name, note);
    };
    if (action === "cancel") {
      if (["cancelled", "expired"].includes(sub.status)) throw conflict(`This subscription is already ${sub.status}.`);
      await save("status = 'cancelled', paused_on = NULL", [], "cancelled");
    } else if (action === "pause") {
      if (!live || sub.starts_on > date) throw conflict("Only a running subscription can be paused.");
      await save("status = 'paused', paused_on = $2", [date], "paused");
    } else if (action === "resume") {
      if (sub.status !== "paused") throw conflict("This subscription is not paused.");
      const days = Math.max(0, daysBetween(sub.paused_on, date));
      await moveLater(db, c, sub, sub.expires_on, days, name);
      await save("status = 'active', paused_on = NULL, expires_on = $2", [addDays(sub.expires_on, days)], "resumed");
    } else if (action === "extend") {
      if (!live && sub.status !== "paused") throw conflict("This subscription has ended. Renew it instead.");
      const days = int(b.days, "Days", { min: 1, max: 730 });
      if (!days) throw bad("Enter the number of extra days.");
      await moveLater(db, c, sub, sub.expires_on, days, name);
      await save("expires_on = $2", [addDays(sub.expires_on, days)], "extended");
    } else if (action === "change_plan") {
      if (!live && sub.status !== "paused") throw conflict("Only a running or paused subscription can change plan.");
      const planId = pick(b.planId, ["standard", "medium", "premium"] as const, "plan");
      if (planId === sub.plan_id) throw bad("That is already the current plan.");
      const ranks = new Map((await db.query("SELECT id, rank FROM plans")).map((p) => [p.id, p.rank]));
      await save("plan_id = $2", [planId], ranks.get(planId) > ranks.get(sub.plan_id) ? "upgraded" : "downgraded");
    } else {
      if (!["active", "paused"].includes(sub.status)) throw conflict("Only a running or paused subscription has dates to change.");
      const start = day(b.startsOn, "Start date") ?? sub.starts_on;
      const end = day(b.expiresOn, "Expiry date") ?? sub.expires_on;
      if (end <= start) throw bad("The expiry date must be after the start date.");
      if (end > date) await noOverlap(db, sub, start, end, date);
      await save("starts_on = $2, expires_on = $3", [start, end], "dates_changed");
    }
    return { ok: true };
  });
}

/** Marks finished subscriptions as expired. Safe to run as often as you like. */
export async function expireDue(db: Db, date: string): Promise<number> {
  const [due] = await db.query("SELECT 1 AS x FROM subscriptions WHERE status = 'active' AND expires_on <= $1 LIMIT 1", [date]);
  if (!due) return 0;
  return db.tx(async (t) => {
    const rows = await t.query(`SELECT s.*, ${OWNER_NAME} AS listing_name FROM subscriptions s ${OWNER_JOIN} WHERE s.status = 'active' AND s.expires_on <= $1 FOR UPDATE OF s`, [date]);
    for (const s of rows) {
      const [after] = await t.query("UPDATE subscriptions SET status = 'expired', updated_at = now() WHERE id = $1 RETURNING *", [s.id]);
      await record(t, { id: null, email: "system" }, "expired", s, after, s.listing_name, "Returned to the Standard plan. The listing and its history were kept.");
    }
    return rows.length;
  });
}
