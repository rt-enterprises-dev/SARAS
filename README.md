# SARAS — Education & Careers Directory (Nepal)

SARAS is a Next.js + PostgreSQL directory for schools, colleges, universities, degrees,
scholarships, entrance exams, study notes, examination papers and student jobs in Nepal.
It includes an objective seven-criterion institutional scoring system and a full-access
admin CMS.

> **Honesty policy.** SARAS publishes only information it can support: verified facts,
> clearly labelled pending items, and no invented scores, reviews, papers or fees.
> See `docs/LAUNCH-CHECKLIST.md` and `docs/PROJECT-REVIEW.md`.

---

## 1. Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, Turbopack) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 via `src/app/globals.css` |
| Animation | `motion` (Motion for React) |
| Database | PostgreSQL 15 |
| ORM | Drizzle ORM + drizzle-kit (`drizzle/` migrations) |
| Auth | Custom admin sessions (scrypt password hashes, SHA-256 token hashes, httpOnly cookie) |

---

## 2. Getting started

```bash
# 1. Install exact dependency versions
npm ci

# 2. Create your environment file
cp .env.example .env
#    then edit .env and set DATABASE_URL plus ADMIN_EMAIL / ADMIN_PASSWORD

# 3. Create the schema (choose one)
npx drizzle-kit migrate          # apply the versioned migrations in ./drizzle
# or, during development only:
npx drizzle-kit push

# 4. Seed content (all idempotent)
npx tsx src/db/seed-cms.ts       # landing sections, SEO defaults, discipline imagery
npx tsx src/db/seed-phase5.ts    # starter study notes + original guide pages

# 5. Run
npm run dev                      # development
npm run build && npm start       # production
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string, used by the app and drizzle-kit |
| `ADMIN_EMAIL` | for first admin | Email for the bootstrap administrator |
| `ADMIN_PASSWORD` | for first admin | Password for the bootstrap administrator (min 12 characters) |

There is **no default administrator password**. If `ADMIN_EMAIL` / `ADMIN_PASSWORD` are
absent or the password is shorter than 12 characters, no account is created and the login
screen explains how to finish setup. Once an administrator exists, remove the password from
the environment or rotate it.

Migrations and credentials are **not** hardcoded anywhere: `drizzle.config.ts` reads
`DATABASE_URL` from the environment and throws if it is missing.

---

## 3. Administrator

* Sign in at `/admin/login`.
* The first account is created on first visit when the environment variables above are set and
  `admin_users` is empty.
* Sessions last 7 days, are stored as hashed tokens, and are revoked on sign-out.
* `/admin` is excluded from `robots.txt`, the sitemap, and page metadata.

The console covers: dashboard, institutions, universities, degrees, disciplines, scholarships,
exams, student jobs, study notes, exam papers, landing sections, CMS pages, consultancies,
short courses, the seven-criterion score manager, the media/logo library, the inbox, and site
settings.

---

## 4. Public routes

| Route | Purpose |
| --- | --- |
| `/` | CMS-editable homepage |
| `/colleges`, `/schools`, `/early-childhood` | Institution directories |
| `/colleges/[slug]`, `/schools/[slug]` | Institution profiles (score, admissions, resources) |
| `/universities`, `/universities/[slug]` | Universities and affiliations |
| `/degree`, `/disciplines`, `/programs` | Academic catalogues |
| `/notes`, `/notes/[slug]` | Study notes |
| `/past-papers`, `/past-papers/[slug]` | Past and model papers |
| `/p/[slug]` | CMS-built editorial pages |
| `/compare`, `/match`, `/tools`, `/shortlist` | Student tools |
| `/jobs` | Student jobs and internships |
| `/search` | Multi-facet search |
| `/brand` | Brand identity and logo assets |

---

## 5. Assets

Editorial photography lives in `public/images` (22 JPGs + 4 brand SVGs), official logos in
`public/logos` or `public/uploads/logos`, uploaded papers in `public/uploads/papers`.

**These binaries are part of the product and must be committed.** `.gitignore` deliberately
contains no rules for `*.jpg`, `*.png`, `public/` or `uploads/`. If an archive or export drops
them, restore them before deploying — the site degrades to gradient/crest placeholders, but the
editorial imagery will be missing.

Verify the build before shipping:

```bash
node scripts/verify-assets.mjs
```

It checks every `/images`, `/logos` and `/uploads` reference in `src/`, every file promised by
`docs/IMAGE-CREDITS.md`, and the presence of `.env.example`, `drizzle.config.ts`, `README.md`,
`.gitignore` and the migrations directory. It exits non-zero on any problem.

---

## 6. Data & verification policy

* **Scores** are computed by `src/lib/scoring.ts` from seven verified criteria only. No score is
  seeded; profiles show “Pending verification” until an administrator records evidence.
* **Reviews** are not part of the product. Public star ratings were removed by design.
* **Examination papers** are stored in `exam_papers` with an explicit `paper_kind`
  (`past_paper` / `model_paper` / `sample_set`), year, source and authenticity flag. No papers
  are seeded, because authenticity cannot be verified automatically.
* **Study notes** ship with a curriculum reference and a review state; unreviewed notes are
  clearly labelled.
* **Institution facts** come from the supplied directory snapshot. Verify before publishing.

---

## 7. Useful scripts

| Command | Purpose |
| --- | --- |
| `npx next typegen` | Generate route types |
| `npx tsc --noEmit` | Type-check |
| `npm run build` | Production build |
| `node scripts/verify-assets.mjs` | Asset and config verification |
| `npx drizzle-kit generate` | Create a new migration after schema changes |
| `npx drizzle-kit migrate` | Apply migrations |
| `npx tsx src/db/seed-cms.ts` | Landing sections, SEO defaults, discipline imagery |
| `npx tsx src/db/seed-phase5.ts` | Starter notes and guide pages |

---

## 8. Documentation

* `docs/PROJECT-REVIEW.md` — full review, findings, and the phased improvement roadmap.
* `docs/LAUNCH-CHECKLIST.md` — pre-launch tasks and what must be supplied by the team.
* `docs/IMAGE-CREDITS.md` — provenance and licence of every photograph.
