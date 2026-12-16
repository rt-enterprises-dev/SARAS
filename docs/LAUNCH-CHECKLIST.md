# SARAS — Launch Checklist

Correctness items are already implemented in the codebase. This file lists what the code now
guarantees and the tasks only the SARAS team can complete.

---

## 1. Guaranteed by the codebase

- **No third-party content.** Copied prose, hotlinked media, PDFs, staff data and fabricated
  sample jobs/reviews have been removed. Photography is original or royalty-free and credited in
  `docs/IMAGE-CREDITS.md`.
- **No public reviews.** Anonymous reviews and star ratings are not part of this product: there is
  no table, API, UI or copy for them. The institutional assessment is the objective seven-criterion
  score in `src/lib/scoring.ts`.
- **No invented scores.** Nothing is seeded into `institution_scores`. A profile shows
  “Pending verification” until an administrator records evidence per criterion.
- **No invented papers.** `exam_papers` separates `past_paper`, `model_paper` and `sample_set`,
  and no papers are seeded. Each paper needs a source and an authenticity flag.
- **No copied study notes.** The starter notes are original summaries of standard curriculum
  facts, attributed to SARAS Editorial and marked “Pending subject review”.
- **Honest empty states** for jobs, papers, reviews and any category without verified data.
- **Correct HTTP semantics.** Unknown and retired routes return 404; `/api/reviews*` returns
  404 JSON; admin requires a session and redirects to `/admin/login`.
- **SEO fundamentals.** One H1 and one canonical per page, JSON-LD validated, sitemap of 865
  URLs without admin or retired routes, `robots.txt` disallowing `/admin`, `/api/`, `/search`
  and `/shortlist`.
- **Secure admin bootstrap.** No default password. `ADMIN_EMAIL` + `ADMIN_PASSWORD` (12+
  characters) are required to create the first account; passwords use scrypt, sessions use
  hashed random tokens in httpOnly cookies with a 7-day expiry.
- **Reproducibility.** `.env.example`, env-driven `drizzle.config.ts`, versioned migrations in
  `drizzle/`, `package-lock.json`, `.gitignore` and this README.

---

## 2. Before you launch — required

1. **Domain.** Confirm the production origin. It is set to `https://saras.edu.np` in
   `src/lib/site.ts` and drives canonicals, sitemap and structured data.
2. **Environment.** Copy `.env.example` to `.env`, set `DATABASE_URL`, `ADMIN_EMAIL` and a
   strong `ADMIN_PASSWORD`. Run `npx drizzle-kit migrate`. Sign in at `/admin/login`, then
   remove `ADMIN_PASSWORD` from the environment.
3. **Assets.** Confirm `public/images` (22 JPGs + 4 SVGs), `public/logos` and
   `public/uploads` are included in your deployment artefact. Run
   `node scripts/verify-assets.mjs`; it exits non-zero if anything is missing.
4. **Contact details.** Set phone, address and a working `hello@saras.edu.np` mailbox in
   `/admin/settings`, and add the SARAS social profiles when they exist.
5. **Verify institution facts.** Check each college's name, district, degrees and affiliation
   with the institution before publishing. Fee figures in programme data came from the imported
   snapshot and must be re-confirmed.
6. **Official logos.** A logo is an institution's trademark. Ask the college for a file it is
   authorised to publish, upload it in `/admin/media` (or import it from the official website in
   the record editor), then tick “Logo verified”. Until then, a neutral crest is shown.
7. **Score evidence.** Do not enter a criterion score without evidence. Record the source, tick
   the verified box, and leave unsupported criteria empty.
8. **Jobs and scholarships.** Add only employer-confirmed postings and provider-confirmed
   scholarships with an official source link.
9. **Legal review.** The privacy policy, disclaimer, advertising policy and pricing pages are
   plain-language drafts written for SARAS. Have a qualified lawyer in Nepal review them.
10. **Trademark.** Confirm the SARAS name and emblem are available for use, and register them if
    needed.
11. **Search engines.** Add your own analytics property, submit
    `https://saras.edu.np/sitemap.xml` in Google Search Console and Bing Webmaster Tools, and
    verify `/robots.txt`.
12. **Accessibility pass.** Keyboard-test the header, filters, dialogs and admin forms with
    real users, including a screen reader.

---

## 3. Not part of this product (by design)

- **Public star ratings or anonymous reviews.** Retired in favour of the objective score; a
  single unverifiable review can harm an institution permanently.
- **Seeded demonstration data.** There are no sample reviews, jobs, scores or papers. Empty
  states explain how content is added instead.
- **Copied past papers or textbooks.** Papers are linked or published only with permission and a
  verified source.
