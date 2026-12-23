// Turns a request for a web page into HTML: the built file from the browser build,
// filled in with the page's own title, description, short summary and page address.
// Used by Cloudflare (functions/[[path]].ts) and by the tests, so both behave the same.
import { describe, origin, render } from "./seo";
import type { Ctx, ServerOptions } from "./core";

const SECURITY: Record<string, string> = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};
export { SECURITY };

/** Old or second addresses. Search engines and saved links are sent to the one real page. */
export const REDIRECTS: Record<string, string> = { "/index.html": "/", "/institution": "/register-institution", "/top-colleges": "/suggested-colleges" };

export async function servePage(options: ServerOptions, request: Request, shell: () => Promise<string>): Promise<Response> {
  const url = new URL(request.url);
  const tidy = url.pathname.replace(/\/+$/, "") || "/";
  const target = REDIRECTS[tidy] ?? tidy;
  if (target !== url.pathname) return new Response(null, { status: 301, headers: { location: `${url.origin}${target}${url.search}` } });
  const c: Ctx = { ...options, req: request, url, params: {}, now: options.now ?? new Date(), ip: options.ip ?? "unknown", admin: null };
  const page = await describe(c);
  let html = render(await shell(), page, origin(c));
  // Tells the browser to fetch the directory early, so the page is full when React starts.
  if (page.status === 200 && !page.path.startsWith("/admin")) html = html.replace("</head>", '<link rel="preload" href="/api/public/catalogue" as="fetch" crossorigin="anonymous" /></head>');
  return new Response(request.method === "HEAD" ? null : html, {
    status: page.status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": page.status !== 200 || page.path.startsWith("/admin") ? "no-store" : "public, max-age=0, must-revalidate",
      ...(page.index ? {} : { "x-robots-tag": "noindex" }),
      ...SECURITY,
    },
  });
}

/** The built page with a short "could not reach the database" notice. Search engines come back later. */
export async function busyPage(shell: () => Promise<string>): Promise<Response> {
  return new Response(await shell(), { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "60", "cache-control": "no-store", ...SECURITY } });
}
