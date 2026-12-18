import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const { store } = await server.ssrLoadModule("/src/db/store.ts");
  const queries = await server.ssrLoadModule("/src/lib/queries.ts");
  const { getLandingSections } = await server.ssrLoadModule("/src/lib/landing-cms.ts");
  const { normalizePunctuation } = await server.ssrLoadModule("/src/lib/site.ts");

  const groups = queries.topCollegesByCourse();
  assert.deepEqual(groups.map((g) => g.id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(groups.map((g) => g.colleges.length), [5, 5, 5, 5, 4, 5]);
  assert.equal(groups.find((g) => g.id === 5).totalColleges, 4, "BHM has exactly four real eligible college records");
  for (const group of groups) {
    assert.equal(new Set(group.colleges.map((c) => c.id)).size, group.colleges.length, `${group.shortName} has no duplicate rows`);
    for (const college of group.colleges) {
      const row = store.institutions.find((i) => i.id === college.id);
      assert.ok(row?.levels.includes("College"));
      assert.ok(store.institutionDegrees.some((link) => link.institutionId === row.id && link.degreeId === group.id));
      assert.ok(queries.isRecommendationEligible(row, "College"));
      assert.equal(college.href, `/colleges/${row.slug}`);
    }
  }
  assert.equal(queries.topCollegesByCourse({ courses: ["5", "Bachelors of Hotel Management", "BHM"] }).length, 1, "Legacy BHM title and stable ID resolve to one degree");
  assert.equal(queries.topCollegesByCourse({ collegesPerCourse: 3 })[0].colleges.length, 3, "Admin item limits remain configurable");

  const schoolSets = queries.schoolRecommendations();
  const [science, management, secondary, early] = schoolSets.categories;
  assert.deepEqual(
    schoolSets.categories.map((c) => c.title),
    [
      "Suggested Schools for +2 Science",
      "Suggested Schools for +2 Management",
      "Suggested Secondary Schools",
      "Suggested Early Childhood and Primary Schools",
    ],
  );
  const earlyStages = ["Playgroup", "Nursery", "Kindergarten", "Pre-Primary", "Montessori", "Primary"];
  const qualifies = {
    science: (s) => s.stages.includes("Higher Secondary") && s.streams.includes("Science"),
    management: (s) => s.stages.includes("Higher Secondary") && s.streams.includes("Management"),
    secondary: (s) => s.stages.includes("Secondary"),
    early: (s) => s.stages.some((stage) => earlyStages.includes(stage)),
  };
  for (const category of schoolSets.categories) {
    assert.ok(category.schools.length > 0 && category.schools.length <= 4, `${category.title} holds one to four schools`);
    for (const school of category.schools) {
      assert.ok(qualifies[category.id](school), `${school.name} belongs in ${category.title}`);
      assert.deepEqual(school.levels, ["School"], "only school records appear in school suggestions");
      assert.equal(school.href, `/schools/${school.slug}`);
    }
  }
  const shown = [...schoolSets.categories.flatMap((c) => c.schools), ...schoolSets.closer];
  assert.equal(new Set(shown.map((s) => s.id)).size, shown.length, "no school is recommended twice");
  const schoolOnly = store.institutions.filter((i) => i.levels.length === 1 && i.levels[0] === "School");
  assert.equal(shown.length, schoolOnly.length, "every school record appears exactly once across both school sections");
  assert.equal(schoolSets.closer.length, 8, "Schools Worth a Closer Look fills two complete rows of four");

  assert.equal(queries.getInstitution("prasadi-academy", "College"), null);
  assert.ok(queries.getInstitution("prasadi-academy", "School"));
  assert.ok(queries.getInstitution("st-xavier-s-college", "School"));
  assert.ok(queries.getInstitution("st-xavier-s-college", "College"));
  assert.equal(queries.getDegree("bachelors-of-hotel-management")?.title, "Bachelor of Hotel Management");
  assert.equal(queries.getProgram("bachelors-of-hotel-management-program")?.title, "Bachelor of Hotel Management");

  const original = store.institutions.find((i) => i.id === 13);
  const originalStatus = original.verificationStatus;
  for (const status of ["sample", "rejected", "suspended", "archived"]) {
    original.verificationStatus = status;
    assert.equal(queries.topCollegesByCourse().flatMap((g) => g.colleges).some((c) => c.id === 13), false);
  }
  original.verificationStatus = originalStatus;

  const sections = getLandingSections();
  const byKey = Object.fromEntries(sections.map((s) => [s.key, s]));
  const suggestedIndex = sections.findIndex((s) => s.key === "suggested_schools");
  assert.equal(sections[suggestedIndex + 1].key, "featured_schools", "Closer-look schools follow suggested schools directly");
  assert.equal(byKey.suggested_schools.title, "Suggested Schools");
  assert.equal(byKey.featured_schools.title, "Schools Worth a Closer Look");
  assert.equal(byKey.featured_colleges.title, "Colleges worth a closer look");
  assert.equal(byKey.suggested_schools.config.limit, 4);
  assert.equal(byKey.featured_schools.config.limit, 8);
  assert.equal(byKey.featured_colleges.config.limit, 8);
  assert.equal(normalizePunctuation("A useful detail — confirm directly"), "A useful detail: confirm directly");
  assert.equal(normalizePunctuation("A -- B"), "A: B");
  assert.equal(normalizePunctuation("Grades 11–12"), "Grades 11–12");
  console.log("PASS: college and school panels, category membership, no repeats, complete grids, preserved URLs and punctuation.");
} finally {
  await server.close();
}
