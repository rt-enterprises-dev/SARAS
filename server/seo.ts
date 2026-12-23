// Search engines: sitemap, robots.txt, and the page title, description and short summary that
// are written into the HTML before any JavaScript runs. Unknown addresses get a real 404.
import staticPages from "./generated/static-pages.json";
import { businessDay, getSettings, type Ctx, type Row } from "./core";
import { institutionPath } from "./entities";

type StaticPage = { title: string; description: string; heading: string; index: boolean; image?: string };
const DEFAULT_IMAGE = "/images/hero-campus.jpg";
const STATIC = staticPages as Record<string, StaticPage>;

export const origin = (c: Ctx) => c.siteOrigin ?? c.url.origin;
/** Test addresses such as *.pages.dev must not compete with the real domain in search results. */
const isTestAddress = (c: Ctx) => Boolean(c.siteOrigin) && c.url.origin !== c.siteOrigin;

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
const plain = (s: unknown) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

/* ------------------------------------------------------------------ */
/* Which addresses exist                                               */
/* ------------------------------------------------------------------ */
interface Detail { table: string; title: string; columns: string; image?: string; suffix?: string; where?: string; facts?: (r: Row) => [string, unknown][]; parent: string; type?: string; updated?: string }
const PUBLISHED = "publish_status = 'published'";
const DETAILS: Record<string, Detail> = {
  colleges: { table: "institutions", image: "featured_img", title: "name", columns: "levels, district, city, institute_type, website_url", where: `${PUBLISHED} AND levels ? 'College'`, parent: "Colleges", type: "CollegeOrUniversity", updated: "updated_at", facts: (r) => [["Location", [r.city, r.district].filter(Boolean).join(", ")], ["Ownership", r.institute_type], ["Website", r.website_url]] },
  schools: { table: "institutions", image: "featured_img", title: "name", columns: "levels, district, city, institute_type, website_url", where: `${PUBLISHED} AND (levels ? 'School' OR levels ? 'Early Childhood')`, parent: "Schools", type: "School", updated: "updated_at", facts: (r) => [["Location", [r.city, r.district].filter(Boolean).join(", ")], ["Ownership", r.institute_type], ["Website", r.website_url]] },
  universities: { table: "universities", image: "featured_image", title: "fullname", columns: "city, state, type_of_institute", where: PUBLISHED, parent: "Universities", type: "CollegeOrUniversity", updated: "updated_at", facts: (r) => [["Location", [r.city, r.state].filter(Boolean).join(", ")], ["Ownership", r.type_of_institute]] },
  degree: { table: "degrees", image: "featured_image", title: "title", columns: "short_name", where: PUBLISHED, parent: "Degrees", updated: "updated_at", facts: (r) => [["Short name", r.short_name]] },
  disciplines: { table: "disciplines", image: "featured_image", title: "title", columns: "id AS x", where: PUBLISHED, parent: "Fields of study", updated: "updated_at" },
  programs: { table: "programs", suffix: " programme guide", title: "title", columns: "duration, level_name, coalesce(description_text, '') AS description", where: PUBLISHED, parent: "Programmes", updated: "updated_at", facts: (r) => [["Level", r.level_name], ["Duration", r.duration]] },
  scholarship: { table: "scholarships", image: "featured_image", title: "name", columns: "provider, deadline_on, amount", where: PUBLISHED, parent: "Scholarships", updated: "updated_at", facts: (r) => [["Provider", r.provider], ["Deadline", r.deadline_on], ["Benefits", r.amount]] },
  consultancy: { table: "consultancies", image: "featured_image", title: "title", columns: "city, destination", where: PUBLISHED, parent: "Study abroad", updated: "updated_at", facts: (r) => [["City", r.city], ["Destinations", r.destination]] },
  "short-term-courses": { table: "short_courses", image: "thumbnail_image", title: "title", columns: "institution_name, duration", where: PUBLISHED, parent: "Skill courses", updated: "updated_at", facts: (r) => [["Provider", r.institution_name], ["Duration", r.duration]] },
  exams: { table: "exams", title: "title", columns: "conducted_by, exam_date", where: PUBLISHED, parent: "Entrance exams", updated: "updated_at", facts: (r) => [["Conducted by", r.conducted_by], ["Exam date", r.exam_date]] },
  vacancies: { table: "vacancies", image: "featured_image", title: "title", columns: "organization, job_type, location, deadline_on, is_sample", where: PUBLISHED, parent: "Jobs", updated: "updated_at", facts: (r) => [["Organization", r.organization], ["Type", r.job_type], ["Location", r.location], ["Deadline", r.deadline_on]] },
  notes: { table: "study_notes", image: "cover_image", title: "title", columns: "summary AS description, subject, academic_year", where: "status = 'published'", parent: "Study notes", updated: "updated_at", facts: (r) => [["Subject", r.subject], ["Class", r.academic_year]] },
  "past-papers": { table: "exam_papers", title: "title", columns: "coalesce(verification_note, '') AS description, subject, exam_year", where: "status = 'published'", parent: "Past and model papers", updated: "updated_at", facts: (r) => [["Subject", r.subject], ["Year", r.exam_year]] },
  p: { table: "cms_pages", image: "hero_image", title: "title", columns: "subtitle AS description, no_index, meta_title", where: "status = 'published'", parent: "Guides", updated: "updated_at" },
};
// Two tables have no plain "description" column, so theirs is named above.
DETAILS.programs.columns = "duration, level_name, coalesce(curriculum, careers, eligibility_criteria, '') AS description";
const hasDescription = (d: Detail) => / AS description/.test(d.columns);

export interface PageInfo { status: 200 | 404; path: string; title: string; description: string; heading: string; facts: [string, string][]; crumbs: { href: string; label: string }[]; index: boolean; type?: string; image: string }

const NOT_FOUND = (path: string): PageInfo => ({ status: 404, path, title: "Page not found | SARAS", description: "This page does not exist on SARAS.", heading: "Page not found", facts: [], crumbs: [], index: false, image: DEFAULT_IMAGE });

export async function describe(c: Ctx): Promise<PageInfo> {
  const path = c.url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/admin" || path.startsWith("/admin/")) return { status: 200, path, title: "SARAS admin", description: "", heading: "SARAS admin", facts: [], crumbs: [], index: false, image: DEFAULT_IMAGE };
  const page = STATIC[path];
  if (page) {
    const prefix = path === "/" ? "seo_home" : `seo_page_${path.slice(1)}`;
    const rows = await c.db.query("SELECT key, value FROM site_config WHERE key IN ($1, $2)", [`${prefix}_title`, `${prefix}_description`]);
    const find = (suffix: string) => (rows.find((r) => r.key.endsWith(suffix))?.value as string | undefined)?.trim() || undefined;
    const title = find("_title");
    return { status: 200, path, title: title ? (path === "/" ? title : `${title.replace(/ \| SARAS$/, "")} | SARAS`) : page.title, description: find("_description") ?? page.description, heading: page.heading, facts: [], crumbs: path === "/" ? [] : [{ href: "/", label: "Home" }], index: page.index && !isTestAddress(c), image: page.image ?? DEFAULT_IMAGE };
  }
  const [, section, slug, more] = path.split("/");
  const d = DETAILS[section];
  if (!d || !slug || more || !/^[a-z0-9-]{1,120}$/.test(slug)) return NOT_FOUND(path);
  const [row] = await c.db.query(`SELECT ${d.title} AS title, meta_description, ${d.image ?? "NULL::text"} AS share_image, ${hasDescription(d) ? "" : "description, "}${d.columns} FROM ${d.table} WHERE slug = $1 AND ${d.where}`, [slug]);
  if (!row) return NOT_FOUND(path);
  if (section === "vacancies" && row.deadline_on && row.deadline_on < businessDay(c.now, (await getSettings(c.db)).timezone)) return NOT_FOUND(path);
  const canonical = d.table === "institutions" ? institutionPath({ ...row, slug }) : path;
  const title = `${String(row.meta_title || row.title).replace(/ \| SARAS$/, "")}${d.suffix ?? ""} | SARAS`;
  const description = cut(plain(row.meta_description || row.description) || `${row.title} on SARAS, the education directory for Nepal.`, 300);
  return {
    status: 200, path: canonical, title, description: cut(description, 160), heading: row.title, type: d.type,
    facts: [["", cut(plain(row.description), 600)] as [string, unknown], ...(d.facts?.(row) ?? [])].filter(([, v]) => v).map(([k, v]) => [k, String(v)]),
    crumbs: [{ href: "/", label: "Home" }, { href: STATIC[`/${section}`] ? `/${section}` : section === "vacancies" ? "/jobs" : "/", label: d.parent }],
    index: !isTestAddress(c) && !row.no_index && !row.is_sample,
    // Its own picture if it has one, otherwise the picture of its section.
    image: /^\/(?!\/)/.test(row.share_image ?? "") ? row.share_image : (STATIC[section === "vacancies" ? "/jobs" : `/${section}`]?.image ?? DEFAULT_IMAGE),
  };
}

/** Writes the page details into the built HTML file. React replaces the summary when it starts. */
export function render(shell: string, info: PageInfo, base: string): string {
  const url = `${base}${info.path === "/" ? "/" : info.path}`;
  const setMeta = (html: string, attr: string, name: string, value: string) => html.replace(new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`), (_, a: string, b: string) => `${a}${esc(value)}${b}`);
  let out = shell
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(info.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, (_, a: string, b: string) => `${a}${esc(url)}${b}`);
  for (const [attr, name, value] of [
    ["name", "description", info.description], ["name", "robots", info.index ? "index, follow" : "noindex, nofollow"], ["property", "og:title", info.title], ["property", "og:description", info.description], ["property", "og:url", url],
    ["property", "og:image", `${base}${info.image}`], ["name", "twitter:title", info.title], ["name", "twitter:description", info.description], ["name", "twitter:image", `${base}${info.image}`],
  ]) out = setMeta(out, attr, name, value);
  const crumbs = info.crumbs.length
    ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [...info.crumbs, { href: info.path, label: info.heading }].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.label, item: `${base}${x.href}` })) }).replace(/</g, "\\u003c")}</script>`
    : "";
  if (info.path.startsWith("/admin")) return out;
  const summary = `<div class="container" data-server-summary style="padding-top:6rem;padding-bottom:5rem">
<nav aria-label="Breadcrumb" style="font-size:13px">${info.crumbs.map((x) => `<a href="${esc(x.href)}">${esc(x.label)}</a> / `).join("")}</nav>
<h1 class="font-display" style="font-size:2rem;font-weight:600;margin-top:.75rem">${esc(info.heading)}</h1>
<p style="margin-top:.75rem;max-width:44rem">${esc(info.facts.find(([k]) => !k)?.[1] ?? info.description)}</p>
<ul style="margin-top:1rem">${info.facts.filter(([k]) => k).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join("")}</ul>
</div>`;
  return out.replace(/<div id="root">\s*<\/div>/, () => `<div id="root">${summary}</div>${crumbs}`);
}

/* ------------------------------------------------------------------ */
/* Sitemap and robots                                                  */
/* ------------------------------------------------------------------ */
export async function sitemap(c: Ctx): Promise<Response> {
  const base = origin(c);
  const date = businessDay(c.now, (await getSettings(c.db)).timezone);
  const urls: { path: string; updated?: string }[] = Object.entries(STATIC).filter(([, p]) => p.index).map(([path]) => ({ path }));
  const parts = Object.entries(DETAILS).map(([section, d], i) => {
    const extra = section === "vacancies" ? ` AND NOT is_sample AND (deadline_on IS NULL OR deadline_on >= '${date}')` : section === "p" ? " AND NOT no_index" : section === "schools" ? " AND NOT levels ? 'College'" : "";
    return `SELECT ${i} AS n, '/${section}/' || slug AS path, to_char(${d.updated} AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS updated FROM ${d.table} WHERE ${d.where}${extra}`;
  });
  for (const r of await c.db.query(`${parts.join(" UNION ALL ")} ORDER BY n, path`)) urls.push({ path: r.path, updated: r.updated ?? undefined });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(base + (u.path === "/" ? "/" : u.path))}</loc>${u.updated ? `<lastmod>${u.updated}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
}

export function robots(c: Ctx): Response {
  const body = isTestAddress(c) ? "User-agent: *\nDisallow: /\n" : `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /search\nDisallow: /shortlist\n\nSitemap: ${origin(c)}/sitemap.xml\n`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
}
