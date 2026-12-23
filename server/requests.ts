// Public requests and the admin inbox. Every form on the website ends up in one place.
import {
  actor, audit, bad, conflict, day, email, getSettings, HttpError, idParam, int, json, like, limit, missing, must, mustDay, paging, param, pick, readJson, slugify, text, today,
  type Ctx, type Row,
} from "./core";

export const REQUEST_KINDS = {
  general: "General enquiry",
  institution: "Question for an institution",
  listing_new: "New listing request",
  listing_update: "Listing update",
  verification: "Verification request",
  course_addition: "Course to add",
  correction_listing: "Listing correction",
  correction_course: "Course correction",
  correction_scholarship: "Scholarship correction",
  missing_institution: "Missing institution",
  advertising: "Advertising enquiry",
  membership: "Membership enquiry",
  job: "Job application",
  complaint: "Complaint",
  removal: "Content removal request",
  newsletter: "Newsletter sign-up",
} as const;
type Kind = keyof typeof REQUEST_KINDS;
const KINDS = Object.keys(REQUEST_KINDS) as Kind[];
export const STATUSES = ["new", "in_progress", "waiting_response", "awaiting_payment", "resolved", "rejected", "closed"] as const;
const PUBLIC_STATUS: Record<string, string> = {
  new: "Received. We have not looked at it yet.", in_progress: "We are checking it.", waiting_response: "We need more information. Please check your email.", awaiting_payment: "Waiting for payment.",
  resolved: "Done.", rejected: "Not accepted. Please check your email for the reason.", closed: "Closed.",
};
/** The only extra answers a form may send. Anything else is ignored. */
const DETAILS: Record<string, string> = {
  level: "Type", ownership: "Ownership", province: "Province", district: "District", city: "Municipality or area", address: "Address", website: "Website", officialEmail: "Official email", officialPhone: "Official phone",
  courses: "Courses", role: "Role of the sender", evidence: "Proof offered", changes: "What should change", source: "Official source", courseName: "Course", courseLevel: "Course level", duration: "Duration", fee: "Fee",
  affiliation: "Affiliated university", pages: "Pages", dates: "Dates", plan: "Plan", period: "Period", scholarship: "Scholarship", pageUrl: "Page address", college: "College or programme", portfolio: "CV or portfolio",
};

const newReference = () => {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return `REQ-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => alphabet[b % alphabet.length]).join("")}`;
};

export async function submit(c: Ctx): Promise<Response> {
  const b = await readJson(c.req, 40_000);
  // Bots fill hidden fields and submit instantly. They get a normal-looking answer and nothing is stored.
  const tooFast = typeof b.elapsedMs === "number" && b.elapsedMs >= 0 && b.elapsedMs < 800;
  if (text(b.website_hp, "Field", { max: 500 }) || tooFast) return json({ ok: true, reference: newReference() }, 201);

  const kind = KINDS.includes(b.kind) ? (b.kind as Kind) : "general";
  const address = email(b.email, "Email address", true) as string;
  const name = must(b.name, "Name", 120);
  const message = must(b.message, "Message", 4000);
  if ((message.match(/https?:\/\//gi) ?? []).length > 5) throw bad("Please use at most 5 links in a message.");
  if (b.consent !== true) throw bad("Please agree to the Privacy Policy before sending.");
  await limit(c, "request", c.ip, 5, 600);
  await limit(c, "request-day", c.ip, 25, 86_400);
  await limit(c, "request-email", address, 10, 86_400);

  const details: Row = {};
  for (const key of Object.keys(DETAILS)) {
    const value = text(b.details?.[key], DETAILS[key], { max: 1500 });
    if (value) details[key] = value;
  }
  const slug = text(b.institutionSlug, "Institution", { max: 120 });
  const [inst] = slug ? await c.db.query("SELECT id, name FROM institutions WHERE slug = $1 AND publish_status = 'published'", [slug]) : [];
  const reference = newReference();
  await c.db.query(
    `INSERT INTO contact_messages (reference, kind, name, email, phone, subject, message, organization_name, details, institution_id, consent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)`,
    [reference, kind, name, address, text(b.phone, "Phone", { max: 40 }), text(b.subject, "Subject", { max: 200 }) ?? REQUEST_KINDS[kind], message, text(b.organizationName, "Organization", { max: 160 }) ?? inst?.name ?? null, JSON.stringify(details), inst?.id ?? null, c.now.toISOString()],
  );
  return json({ ok: true, reference }, 201);
}

/** Lets a sender see the progress of their own request. Needs both the reference and the same email. */
export async function publicStatus(c: Ctx) {
  await limit(c, "request-status", c.ip, 15, 600);
  const b = await readJson(c.req, 2_000);
  const [row] = await c.db.query("SELECT reference, kind, status, organization_name, created_at, updated_at FROM contact_messages WHERE upper(reference) = upper($1) AND lower(email) = $2", [must(b.reference, "Reference", 20), email(b.email, "Email address", true)]);
  if (!row) throw new HttpError(404, "No request matches that reference and email address.");
  return { reference: row.reference, kind: REQUEST_KINDS[row.kind as Kind], organization: row.organization_name, status: PUBLIC_STATUS[row.status], sentAt: row.created_at, updatedAt: row.updated_at };
}

/* ------------------------------------------------------------------ */
/* Admin inbox                                                         */
/* ------------------------------------------------------------------ */
export async function list(c: Ctx) {
  const { page, size, offset } = paging(c);
  const values: unknown[] = [];
  const where: string[] = [];
  const status = param(c, "status");
  if (status === "open") where.push("m.status IN ('new','in_progress','waiting_response','awaiting_payment')");
  else if (status) where.push(`m.status = $${values.push(status)}`);
  const kind = param(c, "kind");
  if (kind === "listing") where.push("m.kind IN ('listing_new','listing_update','verification','course_addition','missing_institution')");
  else if (kind === "correction") where.push("m.kind IN ('correction_listing','correction_course','correction_scholarship','removal','complaint')");
  else if (kind) where.push(`m.kind = $${values.push(kind)}`);
  else where.push("m.kind <> 'newsletter'");
  if (param(c, "due") === "1") where.push(`m.follow_up_on <= $${values.push(today(c, await getSettings(c.db)))}::date AND m.status NOT IN ('resolved','rejected','closed')`);
  if (param(c, "q")) where.push(`(m.name ILIKE $${values.push(like(param(c, "q")))} OR m.email ILIKE $${values.length} OR m.organization_name ILIKE $${values.length} OR m.reference ILIKE $${values.length} OR m.subject ILIKE $${values.length})`);
  const sql = `FROM contact_messages m WHERE ${where.join(" AND ")}`;
  const items = await c.db.query(`SELECT m.id, m.reference, m.kind, m.name, m.email, m.subject, m.organization_name, m.status, m.follow_up_on, m.created_at ${sql} ORDER BY (m.status = 'new') DESC, m.id DESC LIMIT ${size} OFFSET ${offset}`, values);
  const [count] = await c.db.query<{ n: number }>(`SELECT count(*)::int AS n ${sql}`, values);
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)), kinds: REQUEST_KINDS };
}

export async function get(c: Ctx) {
  const id = idParam(c);
  const [row] = await c.db.query("SELECT m.*, i.name AS institution_name, s.reference AS subscription_reference, x.reference AS campaign_reference FROM contact_messages m LEFT JOIN institutions i ON i.id = m.institution_id LEFT JOIN subscriptions s ON s.id = m.subscription_id LEFT JOIN ad_campaigns x ON x.id = m.campaign_id WHERE m.id = $1", [id]);
  if (!row) throw missing("Request");
  return {
    enquiry: row, kindLabel: REQUEST_KINDS[row.kind as Kind], detailLabels: DETAILS,
    communications: await c.db.query("SELECT * FROM communication_logs WHERE enquiry_id = $1 ORDER BY happened_on DESC, id DESC", [id]),
    earlier: await c.db.query("SELECT id, reference, kind, subject, status, created_at FROM contact_messages WHERE lower(email) = lower($1) AND id <> $2 AND kind <> 'newsletter' ORDER BY id DESC LIMIT 10", [row.email, id]),
  };
}

export async function update(c: Ctx) {
  const b = await readJson(c.req);
  const next: Row = {};
  if ("status" in b) next.status = pick(b.status, STATUSES, "status");
  if ("adminNote" in b) next.admin_note = text(b.adminNote, "Notes", { max: 4000 });
  if ("followUpOn" in b) next.follow_up_on = day(b.followUpOn, "Follow-up date");
  if ("institutionId" in b) next.institution_id = int(b.institutionId, "Institution");
  if ("subscriptionId" in b) next.subscription_id = int(b.subscriptionId, "Subscription");
  if ("campaignId" in b) next.campaign_id = int(b.campaignId, "Campaign");
  const keys = Object.keys(next);
  if (!keys.length) throw bad("There is nothing to change.");
  return c.db.tx(async (db) => {
    const id = idParam(c);
    const [before] = await db.query("SELECT * FROM contact_messages WHERE id = $1 FOR UPDATE", [id]);
    if (!before) throw missing("Request");
    await db.query(`UPDATE contact_messages SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, is_read = true, updated_at = now() WHERE id = $1`, [id, ...keys.map((k) => next[k])]);
    await audit(db, actor(c), { action: "enquiry.updated", entity: "contact_messages", id, summary: `${before.reference}: changed ${keys.join(", ").replace(/_/g, " ")}`, before: { status: before.status }, after: next.status ? { status: next.status } : undefined });
    return { ok: true };
  });
}

export async function addCommunication(c: Ctx) {
  const b = await readJson(c.req);
  const enquiryId = int(b.enquiryId, "Request");
  const subscriptionId = int(b.subscriptionId, "Subscription");
  if (!enquiryId && !subscriptionId) throw bad("Choose what this message belongs to.");
  const me = actor(c);
  const [row] = await c.db.query("INSERT INTO communication_logs (enquiry_id, subscription_id, channel, summary, happened_on, actor_id, actor_email) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id", [
    enquiryId, subscriptionId, pick(b.channel, ["email_sent", "email_received", "phone", "follow_up", "payment_instructions", "other"] as const, "type"), must(b.summary, "Summary", 4000), mustDay(b.happenedOn, "Date"), me.id, me.email,
  ]);
  return row;
}

/** Turns a request into an unpublished, unverified draft. Nothing goes public until it is checked. */
export async function createListing(c: Ctx) {
  return c.db.tx(async (db) => {
    const id = idParam(c);
    const [m] = await db.query("SELECT * FROM contact_messages WHERE id = $1 FOR UPDATE", [id]);
    if (!m) throw missing("Request");
    if (!["listing_new", "missing_institution"].includes(m.kind)) throw bad("Only a new listing request can become a listing.");
    if (m.institution_id) throw conflict("A listing was already created from this request.");
    const name = must(m.organization_name, "Institution name", 160);
    const [same] = await db.query("SELECT id, name FROM institutions WHERE lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g')) = lower(regexp_replace($1, '[^a-zA-Z0-9]', '', 'g'))", [name]);
    if (same) throw conflict(`"${same.name}" is already in the directory. Link this request to it instead.`);
    const d = m.details as Row;
    if (d.level === "University") throw bad("This request is for a university. Add it under Universities, then link the request.");
    const level = d.level === "College" ? "College" : d.level === "Early childhood" ? "Early Childhood" : "School";
    const base = slugify(name) || "institution";
    const [taken] = await db.query("SELECT 1 AS x FROM institutions WHERE slug = $1", [base]);
    const http = (v: unknown) => (typeof v === "string" && /^https?:\/\/[^\s]+$/i.test(v) ? v : null);
    const [row] = await db.query(
      `INSERT INTO institutions (slug, name, levels, institute_type, province, district, city, street, website_url, email, contacts, country, source_note, publish_status, created_at, updated_at)
       VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,'Nepal',$12,'draft',now(),now()) RETURNING id`,
      [taken ? `${base}-${id}` : base, name, JSON.stringify([level]), ["Private", "Public", "Community"].includes(d.ownership) ? d.ownership : null, d.province ?? null, d.district ?? null, d.city ?? null, d.address ?? null, http(d.website), d.officialEmail ?? null, JSON.stringify(d.officialPhone ? [{ contact_number: d.officialPhone }] : []), `From request ${m.reference}. Not checked yet.`],
    );
    await db.query("UPDATE contact_messages SET institution_id = $2, status = 'in_progress', is_read = true, updated_at = now() WHERE id = $1", [id, row.id]);
    await audit(db, actor(c), { action: "content.created", entity: "institutions", id: row.id, summary: `Created the draft "${name}" from ${m.reference}` });
    return { id: row.id };
  });
}

/** For privacy requests: removes the message and its log. The audit keeps only the reference. */
export async function remove(c: Ctx) {
  return c.db.tx(async (db) => {
    const [row] = await db.query("DELETE FROM contact_messages WHERE id = $1 RETURNING id, reference, kind", [idParam(c)]);
    if (!row) throw missing("Request");
    await audit(db, actor(c), { action: "enquiry.deleted", entity: "contact_messages", id: row.id, summary: `Deleted ${row.reference} and its personal data` });
    return { ok: true };
  });
}
