// The SARAS server: one function that turns a Request into a Response.
import * as ads from "./ads";
import * as auth from "./auth";
import * as content from "./content";
import { audit, getSettings, HttpError, json, today, type Ctx, type ServerOptions } from "./core";
import * as entities from "./entities";
import * as finance from "./finance";
import * as media from "./media";
import * as memberships from "./memberships";
import { catalogue } from "./public";
import * as requests from "./requests";
import { robots, sitemap } from "./seo";

type Handler = (c: Ctx) => Promise<unknown>;
type Route = { method: string; pattern: RegExp; names: string[]; handler: Handler; admin: boolean };
const routes: Route[] = [];

function on(spec: string, handler: Handler): void {
  const [method, path] = spec.split(" ");
  const names: string[] = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, n: string) => (names.push(n), "([^/]+)")).replace(/\*$/, ".+")}$`);
  // Every /api/admin/ address needs a signed-in admin, except the four that make signing in possible.
  const open = ["/api/admin/session", "/api/admin/login", "/api/admin/logout", "/api/admin/setup"];
  routes.push({ method, pattern, names, handler, admin: path.startsWith("/api/admin/") && !open.includes(path) });
}

/* Public */
on("GET /api/health", async (c) => ({ ok: true, database: (await c.db.query("SELECT 1 AS up"))[0].up === 1, storage: Boolean(c.files) }));
on("GET /api/public/catalogue", catalogue);
on("POST /api/public/requests", requests.submit);
on("POST /api/public/requests/status", requests.publicStatus);
on("POST /api/public/ad-events", ads.recordAdEvent);
on("GET /media/*", media.servePublic);
on("GET /sitemap.xml", sitemap);
on("GET /robots.txt", async (c) => robots(c));

/* Signing in */
on("GET /api/admin/session", auth.session);
on("POST /api/admin/login", auth.login);
on("POST /api/admin/logout", auth.logout);
on("POST /api/admin/setup", auth.previewSetup);
on("POST /api/admin/password", auth.changePassword);

/* Overview */
on("GET /api/admin/dashboard", content.dashboard);
on("GET /api/admin/quality", content.quality);
on("POST /api/admin/quality/links", content.checkLinks);
on("GET /api/admin/audit", content.auditList);
on("GET /api/admin/export", content.exportAll);

/* Catalogue and content */
on("GET /api/admin/definitions", async () => ({ entities: entities.definitions() }));
on("GET /api/admin/records/:key", entities.listRecords);
on("GET /api/admin/records/:key/options", entities.options);
on("POST /api/admin/records/:key", entities.saveRecord);
on("POST /api/admin/records/:key/publish", entities.setPublish);
on("GET /api/admin/records/:key/:id", entities.getRecord);
on("PUT /api/admin/records/:key/:id", entities.saveRecord);
on("DELETE /api/admin/records/:key/:id", entities.deleteRecord);
on("POST /api/admin/records/:key/:id/verification", entities.setVerification);
on("POST /api/admin/consultancies/:id/claims", entities.saveRepresentation);
on("DELETE /api/admin/claims/:id", entities.deleteRepresentation);
on("GET /api/admin/scores/:type/:id", content.getScore);
on("PUT /api/admin/scores/:type/:id", content.saveScore);
on("GET /api/admin/site", content.getSite);
on("POST /api/admin/site", content.saveSite);
on("POST /api/admin/site/restore/:id", content.restore);
on("GET /api/admin/settings", content.readSettings);
on("PUT /api/admin/settings", content.saveSettings);
on("PUT /api/admin/templates/:key", content.saveTemplate);

/* Files */
on("GET /api/admin/media", media.list);
on("POST /api/admin/media", media.upload);
on("PUT /api/admin/media/:id", media.edit);
on("POST /api/admin/media/:id/replace", media.replace);
on("GET /api/admin/media/:id/file", media.serveAdmin);
on("DELETE /api/admin/media/:id", media.remove);

/* Inbox */
on("GET /api/admin/requests", requests.list);
on("GET /api/admin/requests/:id", requests.get);
on("PUT /api/admin/requests/:id", requests.update);
on("DELETE /api/admin/requests/:id", requests.remove);
on("POST /api/admin/requests/:id/listing", requests.createListing);
on("POST /api/admin/communications", requests.addCommunication);

/* Memberships */
on("GET /api/admin/plans", memberships.listPlans);
on("PUT /api/admin/plans/:id", memberships.updatePlan);
on("POST /api/admin/plans/:id/prices", memberships.setPrice);
on("PUT /api/admin/plans/:id/features", memberships.setFeatures);
on("POST /api/admin/offers", memberships.saveOffer);
on("PUT /api/admin/offers/:id", memberships.saveOffer);
on("GET /api/admin/quote", memberships.quote);
on("GET /api/admin/subscriptions", memberships.listSubscriptions);
on("POST /api/admin/subscriptions", memberships.createSubscription);
on("GET /api/admin/subscriptions/:id", memberships.getSubscription);
on("POST /api/admin/subscriptions/:id/activate", memberships.activate);
on("POST /api/admin/subscriptions/:id/change", memberships.changeSubscription);

/* Money */
on("GET /api/admin/payments", finance.listPayments);
on("POST /api/admin/payments", finance.createPayment);
on("GET /api/admin/payments/:id", finance.getPayment);
on("PUT /api/admin/payments/:id", finance.updatePayment);
on("POST /api/admin/payments/:id/status", finance.movePayment);
on("POST /api/admin/payments/:id/verify", finance.verifyPayment);
on("POST /api/admin/payments/:id/refund", finance.refundPayment);
on("GET /api/admin/receipts/:id", finance.getReceipt);
on("GET /api/admin/expenses", finance.listExpenses);
on("POST /api/admin/expenses", finance.saveExpense);
on("PUT /api/admin/expenses/:id", finance.saveExpense);
on("POST /api/admin/expenses/:id/void", finance.voidExpense);
on("POST /api/admin/adjustments", finance.createAdjustment);
on("GET /api/admin/report", finance.report);
on("GET /api/admin/report/csv", finance.exportCsv);

/* Advertising */
on("GET /api/admin/campaigns", ads.listCampaigns);
on("POST /api/admin/campaigns", ads.saveCampaign);
on("GET /api/admin/campaigns/:id", ads.getCampaign);
on("PUT /api/admin/campaigns/:id", ads.saveCampaign);
on("POST /api/admin/campaigns/:id/action", ads.campaignAction);
on("GET /api/admin/ad-calendar", ads.calendar);

/** Runs every night. Benefits already follow the dates, so a late run changes nothing for visitors. */
export async function runDaily(c: Pick<Ctx, "db" | "now">) {
  const settings = await getSettings(c.db);
  const date = today(c as Ctx, settings);
  const expired = await memberships.expireDue(c.db, date);
  await c.db.query("DELETE FROM admin_sessions WHERE expires_at < $1", [c.now.toISOString()]);
  await c.db.query("DELETE FROM rate_limits WHERE window_start < $1::timestamptz - interval '2 days'", [c.now.toISOString()]);
  if (expired) await audit(c.db, { id: null, email: "system" }, { action: "system.daily", entity: "subscriptions", summary: `Nightly check: ${expired} subscription${expired === 1 ? "" : "s"} expired` });
  return { ok: true, date, expired };
}
on("POST /api/cron/daily", async (c) => {
  const given = c.req.headers.get("authorization") ?? "";
  if (!c.cronSecret || c.cronSecret.length < 24 || given !== `Bearer ${c.cronSecret}`) throw new HttpError(401, "Not allowed.");
  return runDaily(c);
});

/* ------------------------------------------------------------------ */
/* Errors people can act on, without leaking internals                 */
/* ------------------------------------------------------------------ */
const UNIQUE: Record<string, string> = {
  payments_verified_transaction_uidx: "Another payment was already verified with this transaction reference. Check for a duplicate.",
  subscriptions_activation_payment_id_key: "That payment already activated another subscription.",
  receipts_payment_id_key: "This payment already has a receipt.",
};

function explain(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  const e = error as { code?: string; constraint?: string; message?: string };
  if (e?.code === "23505") return json({ error: UNIQUE[e.constraint ?? ""] ?? (/slug/.test(e.constraint ?? "") ? "That web address is already used by another record." : "This already exists.") }, 409);
  if (e?.code === "23503") return json({ error: "This is still connected to other records, so it cannot be changed or deleted." }, 409);
  if (e?.code === "23514" || e?.code === "23502" || e?.code === "22P02" || e?.code === "22007" || e?.code === "22003") return json({ error: "Some of these details do not fit together. Please check them." }, 400);
  if (e?.code === "42501") return json({ error: e.message ?? "This record is permanent." }, 409);
  console.error("SARAS server error:", e?.code ?? "", e?.message ?? error);
  return json({ error: "Something went wrong on our side. Please try again." }, 500);
}

/** Returns null when the address is not one of ours, so the caller can serve the website. */
export async function handle(req: Request, options: ServerOptions): Promise<Response | null> {
  const url = new URL(req.url);
  const matching = routes.filter((r) => r.pattern.test(url.pathname));
  if (!matching.length) return url.pathname.startsWith("/api/") ? json({ error: "Not found." }, 404) : null;
  const method = req.method === "HEAD" ? "GET" : req.method;
  const route = matching.find((r) => r.method === method);
  if (!route) return json({ error: "Not allowed." }, 405, { allow: matching.map((r) => r.method).join(", ") });
  try {
    const c: Ctx = { ...options, req, url, now: options.now ?? new Date(), ip: options.ip ?? "unknown", admin: null, params: {} };
    const values = route.pattern.exec(url.pathname) ?? [];
    route.names.forEach((n, i) => (c.params[n] = decodeURIComponent(values[i + 1])));
    if (method !== "GET" && !url.pathname.startsWith("/api/cron/") && !options.previewMode) {
      // Browsers always say where a request came from. Other websites are refused, so they cannot act for a signed-in admin.
      const origin = req.headers.get("origin");
      if (origin !== url.origin && (!options.siteOrigin || origin !== options.siteOrigin)) throw new HttpError(403, "This request did not come from the SARAS website.");
      if (url.pathname.startsWith("/api/admin/") && req.headers.get("x-saras") !== "admin") throw new HttpError(403, "This request did not come from the SARAS admin.");
    }
    if (url.pathname.startsWith("/api/admin/") || url.searchParams.get("preview") === "1") c.admin = await auth.currentAdmin(c);
    if (route.admin && !c.admin) throw new HttpError(401, "Your session has ended. Please sign in again.");
    const result = await route.handler(c);
    return result instanceof Response ? result : json(result);
  } catch (error) {
    return explain(error);
  }
}
