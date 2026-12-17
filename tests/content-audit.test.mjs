// Content and rendering audit for the filled SARAS website.
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
globalThis.window = {
  location: { hash: "#/", pathname: "/", search: "", href: "http://localhost/" },
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  scrollTo() {}, history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
  fetch: async () => new Response("{}", { status: 599, headers: { "Content-Type": "application/json" } }),
};
globalThis.document = { title: "", querySelector: () => null, getElementById: () => null };

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
let fails = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `\n      -> ${detail}` : ""}`); if (!ok) fails++; };

try {
  const A = await server.ssrLoadModule("/src/lib/admin-store.ts");
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const { CATALOG_COUNTS } = await server.ssrLoadModule("/src/db/catalog-seed.ts");
  const { installRuntimeShims } = await server.ssrLoadModule("/src/shims/api.ts");
  const { topCollegesByCourse, searchWithFacets } = await server.ssrLoadModule("/src/lib/queries.ts");
  const { default: App } = await server.ssrLoadModule("/src/App.tsx");
  A.syncPublicStore();
  installRuntimeShims();

  console.log("Catalogue counts:", JSON.stringify({ ...CATALOG_COUNTS, notesTotal: store.studyNotes.length, adminListings: A.listListings().length, adminJobs: A.loadData().jobs.length }));
  check("Universities, colleges and schools are populated", store.universities.length >= 15 && store.institutions.filter(i => i.levels.includes("College")).length >= 40 && store.institutions.filter(i => i.levels.includes("School")).length >= 24);
  check("Academic catalogue is populated", store.disciplines.length === 11 && store.degrees.length >= 38 && store.programs.length >= 43);
  check("Resources and opportunities are populated", store.studyNotes.length >= 18 && store.examPapers.length >= 12 && store.scholarships.length >= 12 && store.exams.length >= 10 && store.consultancies.length >= 10 && store.shortCourses.length >= 12 && store.vacancies.length >= 9);
  check("Starter records are editable in Super Admin", A.listListings().length >= 90 && A.loadData().jobs.length >= 9);
  check("No invented scores, rankings, fees or contacts", store.institutionScores.length === 0 && store.institutions.every(i => !i.contacts?.length && !i.rankings?.length) && store.universities.every(u => u.qsRanking === null));
  check("Model papers are not presented as genuine past papers", store.examPapers.every(p => p.paperKind !== "past_paper" && p.authenticityVerified === false));
  check("Preview jobs are clearly labelled", store.vacancies.every(j => /Preview|sample/i.test(`${j.title} ${j.organization}`)));
  check("Top colleges by course has all six featured courses", topCollegesByCourse().length === 6, JSON.stringify(topCollegesByCourse().map(g => g.title)));
  check("Search finds institutions and notes", searchWithFacets("Kathmandu").institutions.length > 0 && searchWithFacets("Physics").notes.length > 0);

  const jpgs = readdirSync("public/images").filter(f => f.endsWith(".jpg"));
  check("All 22 intended editorial JPGs exist", jpgs.length === 22 && jpgs.every(f => { const b = readFileSync(`public/images/${f}`); return b[0] === 0xff && b[1] === 0xd8; }));
  check("Brand SVGs remain present", ["saras-lockup.svg", "saras-mark.svg", "saras-mark-light.svg", "saras-mark-mono.svg"].every(f => existsSync(`public/images/${f}`)));

  const match = await (await window.fetch("/api/match?level=bachelor&discipline=1&location=valley&type=any&priority=programs")).json();
  check("Match quiz returns real catalogue matches", match.matches.length > 0 && match.matches.every(m => m.reasons.length === 3), JSON.stringify(match).slice(0, 200));
  const compare = await (await window.fetch("/api/compare?q=Deerwalk")).json();
  check("Compare search finds populated colleges", compare.suggestions.some(s => s.name.includes("Deerwalk")));

  const render = (hash) => { window.location.hash = hash; return renderToString(React.createElement(App)); };
  const bad = (h) => /\[object Object\]|>\s*undefined\s*</.test(h);
  const routes = [
    ["#/", "Suggested Colleges by Course"],
    ["#/colleges", "Institute of Engineering"],
    ["#/top-colleges", "Suggested colleges by course"],
    ["#/suggested-colleges", "Suggested colleges by course"],
    ["#/schools", "Prasadi Academy"],
    ["#/early-childhood", "Early childhood"],
    ["#/universities", "Tribhuvan University"],
    ["#/degree", "BSc CSIT"],
    ["#/disciplines", "Information Technology"],
    ["#/programs", "Bachelor of Arts"],
    ["#/scholarship", "Government of Nepal Scholarship Notices"],
    ["#/exams", "IOE Entrance Examination"],
    ["#/consultancy", "IDP Education Nepal"],
    ["#/short-term-courses", "Web Development Fundamentals"],
    ["#/jobs", "Preview: Frontend Development Intern"],
    ["#/notes", "Study notes"],
    ["#/past-papers", "Class 11 Physics Model Set"],
    ["#/compare", "Compare colleges"],
    ["#/match", "Find your college match"],
    ["#/tools", "Student tools"],
    ["#/shortlist", "My shortlist"],
    ["#/brand", "The SARAS mark"],
    ["#/search?q=Kathmandu", "Schools &amp; colleges"],
    ["#/faqs", "Frequently asked questions"],
    ["#/admission", "Entrance"],
    ["#/contact", "Contact us"],
    ["#/membership", "For institutions"],
    ["#/about-us", "About SARAS"],
    ["#/colleges/institute-of-engineering-pulchowk-campus", "Institute of Engineering"],
    ["#/schools/prasadi-academy", "Prasadi Academy"],
    ["#/universities/tribhuvan-university", "Tribhuvan University"],
    ["#/degree/bachelor-of-science-in-computer-science-and-information-technology", "Bachelor of Science"],
    ["#/disciplines/information-technology-computer-studies-bjqgbz", "Information Technology"],
    ["#/programs/bachelor-of-information-technology-program", "Bachelor of Information Technology"],
    ["#/scholarship/government-of-nepal-scholarship-notices", "Government of Nepal Scholarship Notices"],
    ["#/exams/ioe-entrance-examination", "IOE Entrance Examination"],
    ["#/consultancy/idp-education-nepal", "IDP Education Nepal"],
    ["#/short-term-courses/web-development-fundamentals", "Web Development Fundamentals"],
    ["#/vacancies/preview-frontend-development-intern", "Frontend Development Intern"],
    ["#/notes/atomic-structure-and-periodic-trends", "Atomic Structure"],
    ["#/past-papers/class-11-physics-model-set", "Class 11 Physics Model Set"],
    ["#/p/how-to-choose-a-college-in-nepal", "How to choose"],
  ];
  for (const [route, expected] of routes) {
    try {
      const html = render(route);
      check(`${route.replace("#", "") || "/"} renders filled content`, html.includes(expected) && !bad(html), `missing ${expected}`);
    } catch (e) {
      check(`${route} renders`, false, e.message.split("\n")[0]);
    }
  }
} catch (e) {
  check("content suite", false, e.stack?.split("\n").slice(0, 3).join(" | ") ?? String(e));
} finally {
  await server.close();
}
console.log(fails ? `\n${fails} failed` : "\nContent audit passed");
process.exit(fails ? 1 : 0);
