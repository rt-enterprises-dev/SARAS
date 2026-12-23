// Payments, receipts, refunds, expenses and reports.
// Only the admin can verify a payment, and only after checking the real account.
// Pending, rejected and cancelled payments are never counted as revenue.
import {
  actor, audit, bad, changes, conflict, currencyDigits, day, formatMoney, getSettings, idParam, int, like, missing, money, must, mustDay, nextNumber, paging, param, pick, readJson, text, today,
  type Ctx, type Db, type Row,
} from "./core";

const OPEN = ["draft", "awaiting_payment", "payment_reported", "verification_pending"] as const;
const PAID = "('verified','partially_refunded','refunded')";
const NEXT: Record<string, readonly string[]> = {
  draft: ["awaiting_payment", "cancelled"],
  awaiting_payment: ["payment_reported", "verification_pending", "cancelled"],
  payment_reported: ["verification_pending", "awaiting_payment", "rejected", "cancelled"],
  verification_pending: ["awaiting_payment", "rejected", "cancelled"],
  rejected: ["awaiting_payment", "cancelled"],
};

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */
export async function listPayments(c: Ctx) {
  const { page, size, offset } = paging(c);
  const values: unknown[] = [];
  const where: string[] = [];
  const status = param(c, "status");
  if (status === "open") where.push("p.status IN ('draft','awaiting_payment','payment_reported','verification_pending')");
  else if (status) where.push(`p.status = $${values.push(status)}`);
  if (param(c, "purpose")) where.push(`p.purpose = $${values.push(param(c, "purpose"))}`);
  if (param(c, "q")) where.push(`(p.payer_name ILIKE $${values.push(like(param(c, "q")))} OR p.reference ILIKE $${values.length} OR p.transaction_reference ILIKE $${values.length} OR r.number ILIKE $${values.length})`);
  const sql = `FROM payments p LEFT JOIN receipts r ON r.payment_id = p.id${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  const items = await c.db.query(`SELECT p.*, r.number AS receipt_number, r.id AS receipt_id ${sql} ORDER BY p.id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n ${sql}`, values);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)) };
}

export async function getPayment(c: Ctx) {
  const id = idParam(c);
  const [payment] = await c.db.query(
    `SELECT p.*, r.number AS receipt_number, r.id AS receipt_id, a.email AS verified_by_email, s.reference AS subscription_reference, s.status AS subscription_status, m.original_name AS evidence_name
     FROM payments p LEFT JOIN receipts r ON r.payment_id = p.id LEFT JOIN admin_users a ON a.id = p.verified_by LEFT JOIN subscriptions s ON s.id = p.subscription_id LEFT JOIN media_assets m ON m.id = p.evidence_media_id WHERE p.id = $1`,
    [id],
  );
  if (!payment) throw missing("Payment");
  return {
    payment,
    refunds: await c.db.query("SELECT * FROM refunds WHERE payment_id = $1 ORDER BY id DESC", [id]),
    history: await c.db.query("SELECT action, summary, actor_email, created_at FROM audit_logs WHERE entity = 'payments' AND entity_id = $1 ORDER BY id DESC LIMIT 50", [String(id)]),
  };
}

export async function createPayment(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const purpose = pick(b.purpose, ["subscription", "advertising", "other"] as const, "payment type");
  return c.db.tx(async (db) => {
    let payer = text(b.payerName, "Payer", { max: 160 });
    let label = text(b.serviceLabel, "Service", { max: 200 });
    const subscriptionId = purpose === "subscription" ? int(b.subscriptionId, "Subscription", { min: 1 }) : null;
    const campaignId = purpose === "advertising" ? int(b.campaignId, "Campaign", { min: 1 }) : null;
    if (purpose === "subscription") {
      const [s] = await db.query("SELECT s.reference, p.name AS plan, coalesce(i.name, u.fullname, k.title) AS payer FROM subscriptions s JOIN plans p ON p.id = s.plan_id LEFT JOIN institutions i ON i.id = s.institution_id LEFT JOIN universities u ON u.id = s.university_id LEFT JOIN consultancies k ON k.id = s.consultancy_id WHERE s.id = $1", [subscriptionId]);
      if (!s) throw bad("Choose a subscription.");
      payer ??= s.payer;
      label ??= `${s.plan} membership (${s.reference})`;
    }
    if (purpose === "advertising") {
      const [x] = await db.query("SELECT x.reference, x.name, a.company FROM ad_campaigns x JOIN advertisers a ON a.id = x.advertiser_id WHERE x.id = $1", [campaignId]);
      if (!x) throw bad("Choose a campaign.");
      payer ??= x.company;
      label ??= `Advertising: ${x.name} (${x.reference})`;
    }
    const amount = money(b.amount, settings.currency, "Amount");
    const [row] = await db.query(
      "INSERT INTO payments (reference, purpose, payer_name, service_label, subscription_id, campaign_id, amount_minor, currency, status, admin_notes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, reference",
      [await nextNumber(db, "PAY", Number(today(c, settings).slice(0, 4))), purpose, must(payer, "Payer", 160), must(label, "Service", 200), subscriptionId, campaignId, amount, settings.currency, b.draft === true ? "draft" : "awaiting_payment", text(b.notes, "Notes", { max: 2000 }), actor(c).id],
    );
    await audit(db, actor(c), { action: "payment.created", entity: "payments", id: row.id, summary: `${row.reference}: ${formatMoney(amount, settings.currency)} from ${payer}` });
    return row;
  });
}

async function lockPayment(db: Db, id: number): Promise<Row> {
  const [p] = await db.query("SELECT * FROM payments WHERE id = $1 FOR UPDATE", [id]);
  if (!p) throw missing("Payment");
  return p;
}

/** Details can change until a payment is verified. After that the database itself refuses. */
export async function updatePayment(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  return c.db.tx(async (db) => {
    const p = await lockPayment(db, idParam(c));
    const next: Row = {};
    if ("notes" in b) next.admin_notes = text(b.notes, "Notes", { max: 2000 });
    if (!(OPEN as readonly string[]).includes(p.status) && p.status !== "rejected") {
      if (Object.keys(b).some((k) => k !== "notes")) throw conflict("This payment is closed. Only its private notes can change.");
    } else {
      if ("amount" in b) next.amount_minor = money(b.amount, p.currency, "Amount");
      if ("method" in b) next.method = text(b.method, "Payment method", { max: 60 });
      if ("transactionReference" in b) next.transaction_reference = text(b.transactionReference, "Transaction reference", { max: 120 });
      if ("paidOn" in b) next.paid_on = day(b.paidOn, "Payment date");
      if ("evidenceMediaId" in b) next.evidence_media_id = int(b.evidenceMediaId, "Receipt file");
      if (next.paid_on && next.paid_on > today(c, settings)) throw bad("The payment date cannot be in the future.");
    }
    const diff = changes(p, next);
    if (!diff.keys.length) return { ok: true };
    await db.query(`UPDATE payments SET ${diff.keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`, [p.id, ...diff.keys.map((k) => next[k])]);
    await audit(db, actor(c), { action: "payment.updated", entity: "payments", id: p.id, summary: `${p.reference}: changed ${diff.keys.join(", ").replace(/_/g, " ")}`, before: diff.before, after: diff.after });
    return { ok: true };
  });
}

export async function movePayment(c: Ctx) {
  const b = await readJson(c.req);
  const status = pick(b.status, ["awaiting_payment", "payment_reported", "verification_pending", "rejected", "cancelled"] as const, "status");
  const reason = text(b.reason, "Reason", { max: 500 });
  if (status === "rejected" && !reason) throw bad("Write why this payment is rejected.");
  return c.db.tx(async (db) => {
    const p = await lockPayment(db, idParam(c));
    if (!NEXT[p.status]?.includes(status)) throw conflict(`A payment that is ${p.status.replace(/_/g, " ")} cannot become ${status.replace(/_/g, " ")}.`);
    await db.query("UPDATE payments SET status = $2, rejection_reason = $3, updated_at = now() WHERE id = $1", [p.id, status, status === "rejected" ? reason : null]);
    await audit(db, actor(c), { action: `payment.${status}`, entity: "payments", id: p.id, summary: `${p.reference}: ${status.replace(/_/g, " ")}${reason ? `. ${reason}` : ""}`, before: { status: p.status }, after: { status } });
    return { ok: true };
  });
}

/** Verifies once, issues exactly one receipt, and does both or neither. */
export async function verifyPayment(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const me = actor(c);
  if (b.checkedAccount !== true) throw bad("Confirm that you saw this money in your bank or payment account. A screenshot is not proof.");
  const method = must(b.method, "Payment method", 60);
  const transaction = must(b.transactionReference, "Transaction reference", 120);
  const paidOn = mustDay(b.paidOn, "Payment date");
  const where = must(b.checkedWhere, "Where you checked", 300);
  if (paidOn > date) throw bad("The payment date cannot be in the future.");
  return c.db.tx(async (db) => {
    const p = await lockPayment(db, idParam(c));
    if (["verified", "partially_refunded", "refunded"].includes(p.status)) throw conflict("This payment was already verified. Nothing was changed.");
    if (!(OPEN as readonly string[]).includes(p.status)) throw conflict(`This payment is ${p.status}. Reopen it before verifying.`);
    if (money(b.amountReceived, p.currency, "Amount received") !== p.amount_minor) throw bad(`The amount received does not match ${formatMoney(p.amount_minor, p.currency)}. Correct the payment first.`);
    await db.query(
      "UPDATE payments SET status = 'verified', method = $2, transaction_reference = $3, paid_on = $4, verification_note = $5, verified_at = $6, verified_by = $7, rejection_reason = NULL, updated_at = now() WHERE id = $1",
      [p.id, method, transaction, paidOn, where, c.now.toISOString(), me.id],
    );
    const [sub] = p.subscription_id ? await db.query("SELECT s.reference, s.duration, pl.name AS plan FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id WHERE s.id = $1", [p.subscription_id]) : [];
    const number = await nextNumber(db, "RCT", Number(date.slice(0, 4)));
    const details = {
      business: { name: settings.business_name, address: settings.business_address, email: settings.business_email, phone: settings.business_phone, footer: settings.receipt_footer },
      payer: p.payer_name, service: p.service_label, plan: sub?.plan ?? null, duration: sub?.duration ?? null, subscription: sub?.reference ?? null,
      amount_minor: p.amount_minor, currency: p.currency, method, transaction_reference: transaction, paid_on: paidOn, payment_reference: p.reference, issued_on: date,
    };
    const [receipt] = await db.query("INSERT INTO receipts (number, payment_id, details) VALUES ($1, $2, $3::jsonb) RETURNING id, number", [number, p.id, JSON.stringify(details)]);
    await audit(db, me, { action: "payment.verified", entity: "payments", id: p.id, summary: `${p.reference}: ${formatMoney(p.amount_minor, p.currency)} verified (${where}). Receipt ${number}`, before: { status: p.status }, after: { status: "verified", method, transaction_reference: transaction, paid_on: paidOn } });
    return { ok: true, receiptId: receipt.id, receiptNumber: receipt.number };
  });
}

export async function refundPayment(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const reason = must(b.reason, "Reason", 500);
  const on = day(b.refundedOn, "Refund date") ?? date;
  if (on > date) throw bad("The refund date cannot be in the future.");
  return c.db.tx(async (db) => {
    const p = await lockPayment(db, idParam(c));
    if (!["verified", "partially_refunded"].includes(p.status)) throw conflict("Only a verified payment can be refunded.");
    if (on < p.paid_on) throw bad("The refund date cannot be before the payment date.");
    const amount = money(b.amount, p.currency, "Refund amount");
    const [done] = await db.query<{ n: number }>("SELECT coalesce(sum(amount_minor), 0)::bigint AS n FROM refunds WHERE payment_id = $1", [p.id]);
    const left = p.amount_minor - done.n;
    if (amount > left) throw bad(`At most ${formatMoney(left, p.currency)} can still be refunded.`);
    const [row] = await db.query(
      "INSERT INTO refunds (reference, payment_id, amount_minor, currency, reason, method, transaction_reference, refunded_on, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING reference",
      [await nextNumber(db, "REF", Number(date.slice(0, 4))), p.id, amount, p.currency, reason, text(b.method, "Method", { max: 60 }), text(b.transactionReference, "Transaction reference", { max: 120 }), on, actor(c).id],
    );
    const status = amount === left ? "refunded" : "partially_refunded";
    await db.query("UPDATE payments SET status = $2, updated_at = now() WHERE id = $1", [p.id, status]);
    await audit(db, actor(c), { action: "payment.refunded", entity: "payments", id: p.id, summary: `${p.reference}: refunded ${formatMoney(amount, p.currency)} (${row.reference}). ${reason}`, before: { status: p.status }, after: { status, amount_minor: amount } });
    const [sub] = p.subscription_id ? await db.query("SELECT status FROM subscriptions WHERE id = $1", [p.subscription_id]) : [];
    return { ok: true, status, subscriptionStillActive: status === "refunded" && ["active", "paused"].includes(sub?.status) };
  });
}

/* ------------------------------------------------------------------ */
/* Receipts                                                            */
/* ------------------------------------------------------------------ */
export async function getReceipt(c: Ctx) {
  const [row] = await c.db.query("SELECT r.*, p.status AS payment_status FROM receipts r JOIN payments p ON p.id = r.payment_id WHERE r.id = $1", [idParam(c)]);
  if (!row) throw missing("Receipt");
  return { receipt: row, refunds: await c.db.query("SELECT reference, amount_minor, currency, refunded_on FROM refunds WHERE payment_id = $1 ORDER BY id", [row.payment_id]) };
}

/* ------------------------------------------------------------------ */
/* Expenses and adjustments                                            */
/* ------------------------------------------------------------------ */
export async function listExpenses(c: Ctx) {
  const { page, size, offset } = paging(c);
  const values: unknown[] = [];
  const where: string[] = [];
  if (param(c, "q")) where.push(`(e.description ILIKE $${values.push(like(param(c, "q")))} OR e.category ILIKE $${values.length} OR e.reference ILIKE $${values.length})`);
  const sql = `FROM expenses e${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
  const items = await c.db.query(`SELECT e.*, m.original_name AS attachment_name FROM (SELECT * ${sql} ORDER BY e.spent_on DESC, e.id DESC LIMIT ${size} OFFSET ${offset}) e LEFT JOIN media_assets m ON m.id = e.attachment_media_id ORDER BY e.spent_on DESC, e.id DESC`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n ${sql}`, values);
  const adjustments = await c.db.query("SELECT * FROM financial_adjustments ORDER BY adjusted_on DESC, id DESC LIMIT 100");
  const categories = (await c.db.query("SELECT DISTINCT category FROM expenses ORDER BY 1")).map((r) => r.category);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)), adjustments, categories };
}

export async function saveExpense(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const id = c.params.id ? idParam(c) : null;
  const next: Row = {
    description: must(b.description, "Description", 300), category: must(b.category, "Category", 60), amount_minor: money(b.amount, settings.currency, "Amount"), spent_on: mustDay(b.spentOn, "Date"),
    method: text(b.method, "Payment method", { max: 60 }), external_reference: text(b.reference, "Reference", { max: 120 }), attachment_media_id: int(b.attachmentMediaId, "Attachment"), notes: text(b.notes, "Notes", { max: 2000 }),
  };
  if (next.spent_on > today(c, settings)) throw bad("The expense date cannot be in the future.");
  return c.db.tx(async (db) => {
    const keys = Object.keys(next);
    if (!id) {
      const [row] = await db.query(`INSERT INTO expenses (reference, currency, created_by, ${keys.join(", ")}) VALUES ($1,$2,$3,${keys.map((_, i) => `$${i + 4}`).join(",")}) RETURNING id, reference`, [await nextNumber(db, "EXP", Number(next.spent_on.slice(0, 4))), settings.currency, actor(c).id, ...keys.map((k) => next[k])]);
      await audit(db, actor(c), { action: "expense.created", entity: "expenses", id: row.id, summary: `${row.reference}: ${formatMoney(next.amount_minor, settings.currency)} for ${next.description}`, after: next });
      return { id: row.id };
    }
    const [before] = await db.query("SELECT * FROM expenses WHERE id = $1 FOR UPDATE", [id]);
    if (!before) throw missing("Expense");
    if (before.voided_at) throw conflict("A voided expense cannot be changed.");
    const diff = changes(before, next);
    if (diff.keys.length) {
      await db.query(`UPDATE expenses SET ${diff.keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`, [id, ...diff.keys.map((k) => next[k])]);
      await audit(db, actor(c), { action: "expense.updated", entity: "expenses", id, summary: `${before.reference}: changed ${diff.keys.join(", ").replace(/_/g, " ")}`, before: diff.before, after: diff.after });
    }
    return { id };
  });
}

export async function voidExpense(c: Ctx) {
  const reason = must((await readJson(c.req)).reason, "Reason", 300);
  return c.db.tx(async (db) => {
    const [row] = await db.query("UPDATE expenses SET voided_at = now(), void_reason = $2, updated_at = now() WHERE id = $1 AND voided_at IS NULL RETURNING id, reference", [idParam(c), reason]);
    if (!row) throw conflict("This expense was already voided.");
    await audit(db, actor(c), { action: "expense.voided", entity: "expenses", id: row.id, summary: `${row.reference}: voided. ${reason}` });
    return { ok: true };
  });
}

export async function createAdjustment(c: Ctx) {
  const b = await readJson(c.req);
  const settings = await getSettings(c.db);
  const amount = money(b.amount, settings.currency, "Amount", { negative: true });
  const on = mustDay(b.adjustedOn, "Date");
  if (on > today(c, settings)) throw bad("The date cannot be in the future.");
  return c.db.tx(async (db) => {
    const [row] = await db.query("INSERT INTO financial_adjustments (reference, description, amount_minor, currency, adjusted_on, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, reference", [await nextNumber(db, "ADJ", Number(on.slice(0, 4))), must(b.description, "Description", 300), amount, settings.currency, on, actor(c).id]);
    await audit(db, actor(c), { action: "adjustment.created", entity: "financial_adjustments", id: row.id, summary: `${row.reference}: ${formatMoney(amount, settings.currency)}. ${b.description}` });
    return row;
  });
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */
async function range(c: Ctx) {
  const settings = await getSettings(c.db);
  const date = today(c, settings);
  const from = day(param(c, "from"), "From date") ?? `${date.slice(0, 4)}-01-01`;
  const to = day(param(c, "to"), "To date") ?? date;
  if (to < from) throw bad("The end date cannot be before the start date.");
  return { from, to, date, settings, currency: /^[A-Z]{3}$/.test(param(c, "currency")) ? param(c, "currency") : settings.currency };
}

export async function report(c: Ctx) {
  const { from, to, currency } = await range(c);
  const group = param(c, "group") === "day" ? "YYYY-MM-DD" : param(c, "group") === "year" ? "YYYY" : "YYYY-MM";
  const args = [from, to, currency];
  const revenueWhere = `p.status IN ${PAID} AND p.paid_on BETWEEN $1 AND $2 AND p.currency = $3`;
  const sum = async (sql: string) => (await c.db.query<{ n: number }>(sql, args))[0].n;

  const gross = await sum(`SELECT coalesce(sum(p.amount_minor),0)::bigint AS n FROM payments p WHERE ${revenueWhere}`);
  const refunds = await sum("SELECT coalesce(sum(amount_minor),0)::bigint AS n FROM refunds WHERE refunded_on BETWEEN $1 AND $2 AND currency = $3");
  const expenses = await sum("SELECT coalesce(sum(amount_minor),0)::bigint AS n FROM expenses WHERE voided_at IS NULL AND spent_on BETWEEN $1 AND $2 AND currency = $3");
  const adjustments = await sum("SELECT coalesce(sum(amount_minor),0)::bigint AS n FROM financial_adjustments WHERE adjusted_on BETWEEN $1 AND $2 AND currency = $3");
  const [pending] = await c.db.query("SELECT count(*)::int AS count, coalesce(sum(amount_minor),0)::bigint AS amount FROM payments WHERE status IN ('awaiting_payment','payment_reported','verification_pending') AND currency = $1", [currency]);

  const by = (label: string, joins = "") => c.db.query(`SELECT ${label} AS label, count(*)::int AS count, sum(p.amount_minor)::bigint AS amount FROM payments p ${joins} WHERE ${revenueWhere} GROUP BY 1 ORDER BY 3 DESC LIMIT 100`, args);
  const subs = "JOIN subscriptions s ON s.id = p.subscription_id JOIN plans pl ON pl.id = s.plan_id";
  const periods = await c.db.query(
    `WITH x AS (
       SELECT to_char(paid_on, '${group}') AS period, amount_minor AS revenue, 0::bigint AS refunds, 0::bigint AS expenses, 0::bigint AS adjustments FROM payments p WHERE ${revenueWhere}
       UNION ALL SELECT to_char(refunded_on, '${group}'), 0, amount_minor, 0, 0 FROM refunds WHERE refunded_on BETWEEN $1 AND $2 AND currency = $3
       UNION ALL SELECT to_char(spent_on, '${group}'), 0, 0, amount_minor, 0 FROM expenses WHERE voided_at IS NULL AND spent_on BETWEEN $1 AND $2 AND currency = $3
       UNION ALL SELECT to_char(adjusted_on, '${group}'), 0, 0, 0, amount_minor FROM financial_adjustments WHERE adjusted_on BETWEEN $1 AND $2 AND currency = $3)
     SELECT period, sum(revenue)::bigint AS revenue, sum(refunds)::bigint AS refunds, sum(expenses)::bigint AS expenses, sum(adjustments)::bigint AS adjustments FROM x GROUP BY 1 ORDER BY 1`,
    args,
  );
  return {
    from, to, currency, group: param(c, "group") || "month",
    totals: { gross, refunds, net: gross - refunds, expenses, adjustments, profit: gross - refunds - expenses - adjustments },
    pending,
    periods: periods.map((p) => ({ ...p, profit: p.revenue - p.refunds - p.expenses - p.adjustments })),
    byPurpose: await by("p.purpose"), byPlan: await by("pl.name", subs), byDuration: await by("s.duration", subs), byPayer: await by("p.payer_name"),
    byExpenseCategory: await c.db.query("SELECT category AS label, count(*)::int AS count, sum(amount_minor)::bigint AS amount FROM expenses WHERE voided_at IS NULL AND spent_on BETWEEN $1 AND $2 AND currency = $3 GROUP BY 1 ORDER BY 3 DESC", args),
    otherCurrencies: (await c.db.query(`SELECT DISTINCT currency FROM payments WHERE status IN ${PAID} AND currency <> $1`, [currency])).map((r) => r.currency),
  };
}

/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
export function csv(rows: Row[], columns: [string, string][]): string {
  const cell = (v: unknown) => {
    let s = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return `\uFEFF${[columns.map(([, label]) => cell(label)).join(","), ...rows.map((r) => columns.map(([key]) => cell(r[key])).join(","))].join("\r\n")}\r\n`;
}

export async function exportCsv(c: Ctx): Promise<Response> {
  const { from, to } = await range(c);
  const kind = pick(param(c, "type"), ["payments", "refunds", "expenses", "adjustments", "subscriptions", "advertising"] as const, "export");
  const amount = (col = "amount_minor") => col;
  const queries: Record<typeof kind, [string, [string, string][]]> = {
    payments: [`SELECT p.reference, r.number AS receipt, p.payer_name, p.purpose, p.service_label, ${amount("p.amount_minor")} AS amount, p.currency, p.status, p.method, p.transaction_reference, p.paid_on, p.verified_at FROM payments p LEFT JOIN receipts r ON r.payment_id = p.id WHERE coalesce(p.paid_on, p.created_at::date) BETWEEN $1 AND $2 ORDER BY p.id`, [["reference", "Payment"], ["receipt", "Receipt"], ["payer_name", "Payer"], ["purpose", "Type"], ["service_label", "Service"], ["amount", "Amount"], ["currency", "Currency"], ["status", "Status"], ["method", "Method"], ["transaction_reference", "Transaction"], ["paid_on", "Paid on"], ["verified_at", "Verified at"]]],
    refunds: [`SELECT f.reference, p.reference AS payment, p.payer_name, ${amount("f.amount_minor")} AS amount, f.currency, f.reason, f.refunded_on FROM refunds f JOIN payments p ON p.id = f.payment_id WHERE f.refunded_on BETWEEN $1 AND $2 ORDER BY f.id`, [["reference", "Refund"], ["payment", "Payment"], ["payer_name", "Payer"], ["amount", "Amount"], ["currency", "Currency"], ["reason", "Reason"], ["refunded_on", "Refunded on"]]],
    expenses: [`SELECT reference, description, category, ${amount()} AS amount, currency, spent_on, method, external_reference, CASE WHEN voided_at IS NULL THEN 'Recorded' ELSE 'Voided' END AS state, void_reason FROM expenses WHERE spent_on BETWEEN $1 AND $2 ORDER BY id`, [["reference", "Expense"], ["description", "Description"], ["category", "Category"], ["amount", "Amount"], ["currency", "Currency"], ["spent_on", "Date"], ["method", "Method"], ["external_reference", "Reference"], ["state", "State"], ["void_reason", "Void reason"]]],
    adjustments: [`SELECT reference, description, ${amount()} AS amount, currency, adjusted_on FROM financial_adjustments WHERE adjusted_on BETWEEN $1 AND $2 ORDER BY id`, [["reference", "Adjustment"], ["description", "Description"], ["amount", "Amount"], ["currency", "Currency"], ["adjusted_on", "Date"]]],
    subscriptions: [`SELECT s.reference, coalesce(i.name, u.fullname, k.title) AS listing, p.name AS plan, s.duration, s.status, s.starts_on, s.expires_on, ${amount("s.agreed_amount_minor")} AS amount, s.currency FROM subscriptions s JOIN plans p ON p.id = s.plan_id LEFT JOIN institutions i ON i.id = s.institution_id LEFT JOIN universities u ON u.id = s.university_id LEFT JOIN consultancies k ON k.id = s.consultancy_id WHERE s.created_at::date BETWEEN $1 AND $2 ORDER BY s.id`, [["reference", "Subscription"], ["listing", "Listing"], ["plan", "Plan"], ["duration", "Duration"], ["status", "Status"], ["starts_on", "Starts"], ["expires_on", "Expires"], ["amount", "Agreed amount"], ["currency", "Currency"]]],
    advertising: [`SELECT x.reference, a.company, x.name, l.label AS place, x.starts_on, x.ends_on, x.approval_status, ${amount("x.agreed_amount_minor")} AS amount, x.currency, coalesce(sum(m.impressions),0)::int AS views, coalesce(sum(m.clicks),0)::int AS clicks FROM ad_campaigns x JOIN advertisers a ON a.id = x.advertiser_id JOIN ad_placements l ON l.id = x.placement_id LEFT JOIN ad_metrics_daily m ON m.campaign_id = x.id WHERE x.starts_on <= $2 AND x.ends_on >= $1 GROUP BY x.id, a.company, l.label ORDER BY x.id`, [["reference", "Campaign"], ["company", "Advertiser"], ["name", "Name"], ["place", "Place"], ["starts_on", "Starts"], ["ends_on", "Ends"], ["approval_status", "Approval"], ["amount", "Agreed amount"], ["currency", "Currency"], ["views", "Views"], ["clicks", "Clicks"]]],
  };
  const [sql, columns] = queries[kind];
  // Amounts are written as normal decimals (1500.00), which spreadsheets add up correctly.
  const rows = (await c.db.query(sql, [from, to])).map((r) => ({ ...r, amount: (r.amount / 10 ** currencyDigits(r.currency)).toFixed(currencyDigits(r.currency)) }));
  const body = csv(rows, columns);
  await audit(c.db, actor(c), { action: "finance.exported", entity: "finance", summary: `Exported ${kind} from ${from} to ${to}` });
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="saras-${kind}-${from}-to-${to}.csv"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
