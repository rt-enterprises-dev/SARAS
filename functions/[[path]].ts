// Cloudflare Pages entry point. Pictures and scripts are served directly by Cloudflare
// (see public/_routes.json); everything else comes through here.
import { handle } from "../server/app";
import type { ServerOptions } from "../server/core";
import { supabaseFiles } from "../server/media";
import { connect } from "../server/pg";
import { busyPage, servePage } from "../server/pages";
import { sameVersion } from "../server/public";

interface Env {
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
  HYPERDRIVE?: { connectionString: string };
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  CRON_SECRET?: string;
  SITE_ORIGIN?: string;
}
interface Context {
  request: Request;
  env: Env;
  waitUntil(promise: Promise<unknown>): void;
}

const CACHE_SECONDS = 60; // how long visitors may see the directory from before an admin change

const isServerPath = (path: string) => path.startsWith("/api/") || path.startsWith("/media/") || path === "/sitemap.xml" || path === "/robots.txt";
const edgeCache = () => (globalThis as { caches?: { default?: Cache } }).caches?.default;

export const onRequest = async ({ request, env, waitUntil }: Context): Promise<Response> => {
  const url = new URL(request.url);
  const server = isServerPath(url.pathname);
  if (!server && request.method !== "GET" && request.method !== "HEAD") return new Response("Not allowed", { status: 405 });

  // The public directory is the same for everyone, so Cloudflare may keep a copy for a minute.
  const shareable = request.method === "GET" && ["/api/public/catalogue", "/sitemap.xml"].includes(url.pathname) && !url.search;
  const cache = shareable ? edgeCache() : undefined;
  const cacheKey = (path: string) => new Request(`${url.origin}${path}`);
  const kept = await cache?.match(cacheKey(url.pathname));
  if (kept) {
    const headers = new Headers(kept.headers);
    headers.set("cache-control", "public, max-age=0, must-revalidate");
    return sameVersion(request.headers.get("if-none-match"), kept.headers.get("etag")) ? new Response(null, { status: 304, headers }) : new Response(kept.body, { headers });
  }

  let connection: Awaited<ReturnType<typeof connect>> | null = null;
  const shell = async () => (await env.ASSETS.fetch(new URL("/", url.origin))).text();
  try {
    if (!env.HYPERDRIVE) throw new Error("The HYPERDRIVE binding is missing. See docs/SETUP.md.");
    connection = await connect(env.HYPERDRIVE.connectionString);
    const options: ServerOptions = {
      db: connection.db,
      files: env.SUPABASE_URL && env.SUPABASE_SECRET_KEY ? supabaseFiles(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY) : null,
      siteOrigin: env.SITE_ORIGIN,
      cronSecret: env.CRON_SECRET,
      ip: request.headers.get("cf-connecting-ip") ?? "unknown",
    };
    if (server) {
      const res = await handle(request, options);
      if (!res) return new Response("Not found", { status: 404 });
      if (cache && res.status === 200) {
        const copy = new Response(res.clone().body, res);
        copy.headers.set("cache-control", `public, max-age=${CACHE_SECONDS}`);
        waitUntil(cache.put(cacheKey(url.pathname), copy));
      }
      // After a change in the admin, the next visit shows it straight away.
      if (request.method !== "GET" && url.pathname.startsWith("/api/admin/") && res.ok) for (const path of ["/api/public/catalogue", "/sitemap.xml"]) waitUntil(edgeCache()?.delete(cacheKey(path)) ?? Promise.resolve());
      return res;
    }
    return await servePage(options, request, shell);
  } catch (error) {
    console.error("SARAS could not answer:", error instanceof Error ? error.message : error);
    if (server) return Response.json({ error: "SARAS is not available right now. Please try again in a few minutes." }, { status: 503, headers: { "retry-after": "60", "cache-control": "no-store" } });
    // 503 tells search engines to come back later instead of recording an empty page.
    return busyPage(shell);
  } finally {
    if (connection) waitUntil(connection.close().catch(() => undefined));
  }
};
