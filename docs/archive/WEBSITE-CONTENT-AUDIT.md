# SARAS website content audit

## Design rule used for this work

No redesign was made. The existing colours, typography, spacing, cards, navigation, page
layouts, logo, motion, and component structure remain unchanged. This pass filled data,
restored the intended editorial photo filenames, and fixed data connections behind existing
screens.

## What is now in the website

### Public content

- 42 colleges, 25 schools (one institution is both a college and a school), and 15 universities.
- 11 disciplines, 38 degrees, and 43 academic programme guides.
- 12 scholarship guides and 10 entrance/board examination guides.
- 10 study-abroad consultancy starter listings and 12 short-course guides.
- 18 study notes and 12 clearly labelled original model/sample practice sets.
- 9 clearly labelled preview jobs. These are not live vacancies.
- Three original CMS guides, FAQs, legal/static pages, brand page, contact and membership pages.
- All 22 intended editorial JPG filenames, plus the existing SARAS SVG brand assets.

Institution names and locations are starter directory records. They remain unverified, and
the catalogue does not invent fees, phone numbers, facilities, rankings, academic scores,
scholarship deadlines, or genuine past papers.

### Existing student features that now have data behind them

- Homepage statistics, college slideshow, stage explorer, top colleges by course, featured
  colleges, disciplines, degrees rail, examinations, scholarships, and jobs ledger.
- Directory search, province/district location filtering, type/degree/university filters,
  sorting, pagination, and detail profiles.
- Multi-facet search, college comparison for up to three institutions, the match quiz,
  shortlist and document checklist, GPA converter, entrance practice, cost calculator,
  focus timer, and deadline view.
- Contact and enquiry forms that reach the Super Admin inbox in this prototype.

### Super Admin

- The starter catalogue is loaded into Organizations and Jobs, so the Super Admin can verify,
  edit, feature, suspend, archive, or restore records instead of starting from an empty console.
- Dashboard counts, organizations, universities, consultancies, employers, jobs, locations,
  categories, enquiries, audit log, settings, and password management.
- Advertising placements, packages, advertisers, campaign approval, scheduling, pausing,
  cancellation, renewal drafts, manual payment records, exclusivity, rotation, impressions,
  clicks, and click-through rate.

## What still needs to be added

1. **Verified directory data:** official logos, campus photos, contacts, websites, addresses,
   programmes, affiliations, seats, fees, scholarships, facilities, faculty, and admission dates.
2. **Real opportunities:** employer-confirmed jobs and internships, current scholarship notices
   with deadlines, official examination dates, and authenticated past papers with solutions.
3. **Admin content modules:** degrees, disciplines, programmes, scholarships, examinations,
   study notes, papers, short courses, CMS pages, homepage sections, media, and seven-criterion
   scores are not yet editable in this prototype console.
4. **Relationship editors:** a newly created college needs structured university and degree
   links. At present its courses are text, so matching, comparison, and course rankings cannot
   fully use it.
5. **Study abroad depth:** country hubs, international universities and courses, language-test
   and visa guidance, consultancy registration/licence fields, and representation evidence.
6. **Business systems:** subscriptions, invoices/receipts, a Nepal-suitable payment provider,
   refunds, sponsored articles, and broader revenue reporting.
7. **Editorial sections:** blogs, news, events, videos, and materials remain retired until
   original, reviewed material is ready.

## What should be improved, in priority order

1. **Move to the real backend.** This sandbox stores admin data in the browser. Production
   needs Next.js server authorization, PostgreSQL migrations, secure file storage, backups,
   rate limiting, spam protection, and a server-side audit log.
2. **Verify the starter catalogue district by district.** Replace illustrative cover photos
   with authorised campus photography and record the source and review date for every claim.
3. **Complete the Super Admin.** Add the missing content modules and structured relationship
   editors before adding public organization or advertiser registration.
4. **Finish advertising placement coverage.** The homepage banner, all-page banner, and
   school/college listing cards are connected. Jobs, notes, papers, early-childhood,
   universities, scholarships, and consultancy listing cards still need their existing slots
   inserted without changing those page designs.
5. **Improve trust and labelling.** The top-colleges card still says “SARAS score” for a
   profile-completeness value. It should say “Profile score” until seven-criterion evidence
   exists. Ad impressions should also use viewability rather than render counts.
6. **Improve discovery.** Extend the location finder to early childhood, universities,
   consultancies, and jobs; add municipalities and wards after confirming them; fix search
   type chips so they truly filter result groups.
7. **Improve student actions.** Add verified phone, WhatsApp, email, map, and institution
   enquiry actions only where the underlying contact data has been checked.
8. **Production SEO and performance.** Hash routes in this prototype are not suitable for
   indexing. The production site needs server-rendered routes, canonical metadata, sitemap,
   robots rules, structured data checks, image optimization, and Core Web Vitals testing.

## Verification performed

- `node tests/content-audit.test.mjs` checks counts, honesty rules, images, search, matching,
  comparison, and filled list/detail routes.
- `node tests/admin-logic.test.mjs` checks authentication, verification, publishing, jobs,
  advertising workflow, analytics, persistence, and audit logging.
- `node tests/admin-ui.ssr.test.mjs` checks every admin screen and unauthenticated access.
- TypeScript and the production build are run after the content changes.

No headless browser is available in this environment, so live browser interaction and visual
inspection were not claimed as tested.
