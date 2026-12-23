// Collects the title, description and heading of every fixed page from the website itself,
// so the server and the browser always say the same thing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vite = await createServer({ root, configFile: false, resolve: { alias: { "@": path.join(root, "src") } }, server: { middlewareMode: true, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { resolveRoute, formatTitle } = await vite.ssrLoadModule("/src/App.tsx");
  const S = await vite.ssrLoadModule("/src/lib/site.ts");
  const { REDIRECTS } = await vite.ssrLoadModule("/server/pages.ts");
  const pages = {};
  const known = { ...S.LIST_PAGES, ...S.STATIC_PAGES, ...S.TOOL_PAGES, ...S.LEGAL_PAGES };
  // Pages that keep their heading in their own file.
  const HEADINGS = { "": "Find the right college. Without the guesswork.", notes: "Study notes & learning materials", "past-papers": "Past & model exam papers", "early-childhood": "Early childhood & schools" };
  const HIDDEN = new Set(["search", "shortlist"]);
  // Everything in the menus counts as well, so a page can never be linked but unknown to the server.
  const linked = [...S.NAV_PRIMARY, ...S.NAV_MORE, ...S.FOOTER_GROUPS.flatMap((g) => g.links)].map((l) => l.href.split("?")[0].slice(1)).filter((k) => !k.includes("/"));
  for (const key of new Set(["", ...Object.keys(known), ...linked])) {
    if (S.RETIRED_SECTIONS.has(key) || REDIRECTS[`/${key}`]) continue;
    const { meta } = await resolveRoute(`/${key}`, {});
    if (!meta || /not found/i.test(String(meta.title))) throw new Error(`/${key} is linked or listed, but the website has no such page.`);
    const info = known[key];
    const heading = HEADINGS[key] ?? info?.h1 ?? info?.title;
    if (!heading) throw new Error(`/${key} has no heading. Add it to HEADINGS in scripts/static-pages.mjs.`);
    const shared = [meta.openGraph?.images].flat().map((x) => (typeof x === "string" ? x : x?.url)).find(Boolean) ?? info?.banner;
    const image = /\/images\/[\w./-]+/.exec(String(shared ?? ""))?.[0] ?? "/images/hero-campus.jpg";
    pages[`/${key}`] = { title: formatTitle(meta), description: String(meta.description ?? S.SITE.description), heading, index: !HIDDEN.has(key), image };
  }
  fs.writeFileSync(path.join(root, "server/generated/static-pages.json"), `${JSON.stringify(pages, null, 1)}\n`);
  console.log(`Wrote ${Object.keys(pages).length} fixed pages.`);
} finally {
  await vite.close();
}
