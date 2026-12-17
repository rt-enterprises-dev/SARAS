// Renders the real app (server-side) for public and admin routes. Verifies: pages render,
// unauthorized visitors get the sign-in screen, and no placeholder text leaks into output.
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
import assert from "node:assert/strict";

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
const setLoc = (hash) => {
  globalThis.window = { location: { hash, pathname: "/", search: "", href: "http://localhost/" + hash }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), scrollTo() {}, history: { pushState() {}, replaceState() {}, back() {}, forward() {} } };
  globalThis.document = globalThis.document ?? { title: "", querySelector: () => null, getElementById: () => null, createElement: () => ({}) };
};

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const out = [];
let fails = 0;
const check = (name, ok, detail = "") => { out.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail && !ok ? `\n      -> ${detail}` : ""}`); if (!ok) fails++; };

try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const { default: App } = await server.ssrLoadModule("/src/App.tsx");
  const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

  // Seed a Super Admin, one organization, one campaign.
  await A.createSuperAdmin("boss@example.com", "Correct-Horse-9");
  A.saveListing(null, { kind: "college", name: "Seed College", district: "Lalitpur", locality: "", address: "", phones: ["01-5000000"], whatsapp: "", email: "", website: "", mapUrl: "", logo: null, image: null, description: "Seeded for UI test", courses: [{ name: "BBA", duration: "4 years", fee: "" }], admissions: "", scholarships: "", facilities: "", status: "published", featured: false, category: "Private", instituteType: "Private", establishedYear: 2005, province: "" });
  const org = A.listListings()[0];
  A.saveAdvertiser(null, { company: "Seed Bank", category: "Bank", contactName: "", email: "", phone: "", address: "", notes: "", active: true });
  const adv = A.listAdvertisers()[0];
  A.saveCampaign(null, { advertiserId: adv.id, name: "Seed Banner", packageId: null, placementId: A.listPlacements()[0].id, creative: "data:image/png;base64,iVBORw0KGgo=", targetUrl: "", startDate: plus(0), endDate: plus(30), price: 0, paymentStatus: "unpaid", paymentNote: "", impressionLimit: null });
  const camp = A.listCampaigns()[0];

  const render = (hash) => { setLoc(hash); return renderToString(React.createElement(App)); };
  const bad = (h) => (/>\s*undefined\s*</.test(h) || /\bNaN\b/.test(h.replace(/<script[\s\S]*?<\/script>/g, "")) || /\[object Object\]/.test(h));

  // Unauthorized: no session → sign-in screen, no admin data.
  sessionStorage.clear();
  let h = render("#/admin/organizations");
  check("Unauthenticated /admin/organizations shows sign-in", /Super Admin sign in/.test(h));
  check("Unauthenticated view does not expose organization data", !/Seed College/.test(h));

  // Sign in (creates a session the same way the form does).
  await A.login("boss@example.com", "Correct-Horse-9");

  const adminRoutes = [
    ["#/admin", "Dashboard"],
    ["#/admin/organizations", "Organizations"],
    ["#/admin/organizations/new", "New organization"],
    [`#/admin/organizations/${org.id}`, "Seed College"],
    [`#/admin/organizations/${org.id}/edit`, "Seed College"],
    ["#/admin/jobs", "Jobs &amp; internships"],
    ["#/admin/jobs/new", "New job listing"],
    ["#/admin/advertising", "Advertising"],
    ["#/admin/advertising/campaigns/new", "New campaign"],
    [`#/admin/advertising/campaigns/${camp.id}`, "Seed Banner"],
    ["#/admin/advertising/placements", "Advertising placements"],
    ["#/admin/advertising/packages", "Advertising packages"],
    ["#/admin/advertising/advertisers", "Advertisers"],
    ["#/admin/locations", "Locations"],
    ["#/admin/categories", "Categories"],
    ["#/admin/enquiries", "Enquiries"],
    ["#/admin/audit", "Audit log"],
    ["#/admin/settings", "Settings"],
  ];
  for (const [route, expect] of adminRoutes) {
    try {
      const html = render(route);
      check(`Admin ${route.replace("#", "")} renders "${expect}"`, html.includes(expect) && !bad(html), `missing "${expect}" or placeholder text`);
    } catch (e) {
      check(`Admin ${route.replace("#", "")} renders`, false, e.message.split("\n")[0]);
    }
  }
  const notFound = render("#/admin/does-not-exist");
  check("Unknown admin route shows admin not-found, not a crash", /Admin page not found/.test(notFound));

  // Public pages still render, now including store-backed data.
  for (const [route, expect] of [["#/", "Saras · Wisdom"], ["#/colleges", "Colleges in Nepal"], ["#/schools", "Schools in Nepal"], ["#/jobs", "Student jobs"], ["#/notes", "Study notes"], ["#/search?q=Seed", "Seed College"]]) {
    try {
      const html = render(route);
      check(`Public ${route.replace("#", "") || "/"} renders`, html.includes(expect) && !bad(html), `missing "${expect}"`);
    } catch (e) {
      check(`Public ${route} renders`, false, e.message.split("\n")[0]);
    }
  }
  const colleges = render("#/colleges");
  check("Colleges page shows the Nepal location finder", /Location in Nepal/.test(colleges));
  check("Colleges page lists the admin-created college", /Seed College/.test(colleges));
  check("Admin pages do not show the public header (separate shell)", !/Find my match/.test(render("#/admin")));

  // Sign out clears the session; admin is locked again.
  A.logout();
  check("After sign-out the admin shows sign-in again", /Super Admin sign in/.test(render("#/admin")));
} catch (e) {
  check("suite", false, e.stack?.split("\n").slice(0, 3).join(" | ") ?? String(e));
} finally {
  await server.close();
}
console.log(out.join("\n"));
console.log(`\n${out.length - fails}/${out.length} passed`);
process.exit(fails ? 1 : 0);
