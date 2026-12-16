// Idempotent CMS seed for SARAS (Phase 2 & 3):
//  1. Seeds `landing_sections` with the 12 editable homepage sections (skips existing keys
//     so admin edits are never overwritten).
//  2. Seeds default homepage SEO keys in `site_config` (skips existing keys).
//  3. Assigns cohesive locally hosted editorial photographs to all 11 `disciplines`
//     (only where `featured_image` is currently null/empty).
//  4. Updates `legal_advertising_policy` to reflect the objective scoring policy (no public reviews).
//
// Run:  npx tsx src/db/seed-cms.ts
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { disciplines, landingSections, siteConfig } from "./schema";
import { DEFAULT_LANDING_SECTIONS } from "../lib/landing-cms";
import { disciplineImage } from "../lib/media";

async function main() {
  console.log("Seeding SARAS CMS defaults & discipline imagery...");

  let sectionsInserted = 0;
  for (const sec of DEFAULT_LANDING_SECTIONS) {
    const res = await db
      .insert(landingSections)
      .values({
        key: sec.key,
        label: sec.label,
        eyebrow: sec.eyebrow,
        title: sec.title,
        titleLine2: sec.titleLine2,
        subtitle: sec.subtitle,
        primaryCtaLabel: sec.primaryCtaLabel,
        primaryCtaHref: sec.primaryCtaHref,
        secondaryCtaLabel: sec.secondaryCtaLabel,
        secondaryCtaHref: sec.secondaryCtaHref,
        imageUrl: sec.imageUrl,
        imageAlt: sec.imageAlt,
        isVisible: sec.isVisible,
        sortOrder: sec.sortOrder,
        config: sec.config,
      })
      .onConflictDoNothing()
      .returning({ key: landingSections.key });
    if (res.length > 0) sectionsInserted++;
  }
  console.log(`  landing_sections: ${sectionsInserted} inserted (${DEFAULT_LANDING_SECTIONS.length} total defaults)`);

  const seoDefaults: { key: string; value: string }[] = [
    {
      key: "seo_home_title",
      value: "SARAS — Best Colleges, Schools & Universities in Nepal | Student Jobs",
    },
    {
      key: "seo_home_description",
      value:
        "Compare colleges, schools, universities, degrees, scholarships, entrance exams and student jobs in Nepal. Find fees, affiliations, locations and objective institutional scores in one place.",
    },
    {
      key: "seo_home_og_image",
      value: "/images/hero-campus.jpg",
    },
  ];
  for (const row of seoDefaults) {
    await db
      .insert(siteConfig)
      .values({ key: row.key, value: row.value, updatedAt: new Date() })
      .onConflictDoNothing();
  }
  console.log("  site_config SEO defaults ensured.");

  // Align advertising policy with the objective scoring model (no public reviews).
  await db
    .insert(siteConfig)
    .values({
      key: "legal_advertising_policy",
      value: `<h2>Advertising Policy</h2>
<p>SARAS keeps educational information separate from paid promotion.</p>
<ul>
  <li>Paid placements are labelled clearly and never alter an institution's factual profile.</li>
  <li>Institutional scores and match percentages are never sold; they reflect verified criteria and documented profile data.</li>
  <li>SARAS does not publish anonymous public reviews or unverified ratings. Institutions may submit updated, verifiable documentation to refresh their objective score.</li>
</ul>`,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteConfig.key,
      set: {
        value: `<h2>Advertising Policy</h2>
<p>SARAS keeps educational information separate from paid promotion.</p>
<ul>
  <li>Paid placements are labelled clearly and never alter an institution's factual profile.</li>
  <li>Institutional scores and match percentages are never sold; they reflect verified criteria and documented profile data.</li>
  <li>SARAS does not publish anonymous public reviews or unverified ratings. Institutions may submit updated, verifiable documentation to refresh their objective score.</li>
</ul>`,
        updatedAt: new Date(),
      },
    });
  console.log("  legal_advertising_policy updated.");

  // Assign cohesive local editorial images to disciplines when unset.
  const discRows = await db.select().from(disciplines);
  let discUpdated = 0;
  for (const d of discRows) {
    if (!d.featuredImage || !d.featuredImage.trim()) {
      const img = disciplineImage(d.slug, d.title);
      await db.update(disciplines).set({ featuredImage: img }).where(eq(disciplines.id, d.id));
      discUpdated++;
    }
  }
  console.log(`  disciplines: ${discUpdated}/${discRows.length} assigned local editorial images.`);

  console.log("CMS seed complete.");
}

main()
  .catch((err) => {
    console.error("CMS seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
