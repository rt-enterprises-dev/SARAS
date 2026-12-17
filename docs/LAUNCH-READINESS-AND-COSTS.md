# SARAS — Launch Readiness & Zero-Budget Cost Report (Phase 3.7 & 3.8)

**Overall production readiness status: NOT READY FOR PRODUCTION LAUNCH.**

This report is deliberately honest. The Phase 1, 2, and 3 workflows have been built and verified inside the **React + Vite browser prototype** (`/home/user/sandbox`), **not** inside the live Next.js + PostgreSQL production repository. **Do not deploy this Vite single-file bundle as the live SARAS website.**

---

## 1. Production repository & environment status (why production integration stopped)

| Requirement | Status in this sandbox | What is missing |
| --- | --- | --- |
| Production repository (`rt-enterprises-dev/SARAS`, commit `e585d1c`) | Read-only public GitHub URL only; local workspace is the Vite preview | Writable local checkout / feature branch of the Next.js 16 repo + PR/push access |
| PostgreSQL 15+ database & `DATABASE_URL` | **Unavailable** (`psql` / `postgres` absent, no `DATABASE_URL`) | Staging PostgreSQL database + verified `pg_dump` backup of live data |
| Server-side admin auth (`scrypt` + `httpOnly` cookie) | Exists in Next.js repo, **not active** in Vite prototype | Port Phase 1–3 APIs & server actions behind `requireAdmin()` |
| Private server-side file storage | **Unavailable** (documents are metadata only; proofs use data URLs in `localStorage`) | Private object storage (e.g. Cloudflare R2 / S3 / private volume) with authenticated downloads |
| Server-side rate limiting & audit log | **Unavailable** (session-only in prototype) | Server middleware + `audit_logs` PostgreSQL table (`drizzle/0001_saras_phases_1_2_3.sql`) |
| Headless browser (Chromium / Playwright) | **Unavailable** | Real browser run on desktop, tablet, and mobile viewports |

---

## 2. Phase 3.7 Launch readiness checklist

| # | Check | Prototype status | Production status | Notes |
| --- | --- | --- | --- | --- |
| 1 | Public page rendering | Tested via Vite SSR (no errors, no `[object Object]`) | **Needs verification** | Next.js SSR render on staging needed |
| 2 | Mobile responsiveness | Existing responsive CSS preserved; **no headless browser available** | **Needs testing** | Test 375px, 768px, 1280px in real browser |
| 3 | Broken links | Fixed 6 broken degree links in `tools-client.tsx`; fixed `.prose-saras` internal links; verified route matrix | **Needs crawl** | Run full link crawl after porting |
| 4 | Missing images | 22 illustrative Pexels JPGs + 4 brand SVGs present in `public/images/` | **Needs verification** | Must be committed to Next.js repo and pass `scripts/verify-assets.mjs` |
| 5 | Search | Fixed `searchWithFacets` `type` chip filtering; tested | **Needs verification** | Verify PostgreSQL `ilike`/indexes on staging |
| 6 | Filters | Province, district, type, degree, university, top/suggested colleges, consultancy district wired | **Needs verification** | Extend `LocationFinder` to universities/consultancies/jobs if desired |
| 7 | Pagination | Preserved across directory listings | **Needs verification** | Verify with full 140+ college dataset |
| 8 | Institution details | All 6 verification statuses, evidence, WhatsApp/email, consultancy licence & representation shown | **Needs verification** | Verify all 91 starter records (see `STARTER-RECORDS-AUDIT.md`) |
| 9 | Enquiry forms | Honeypot, session rate limit (5/10m), consent checkbox added; preview jobs blocked from fake apply | **Blocked** | Must enforce server-side rate limiting & spam protection (e.g. Cloudflare Turnstile free tier) |
| 10 | Admin authentication | Prototype PBKDF2 + 5-fail lockout + 8h session | **Blocked** | Browser `localStorage` is insecure; port to Next.js `scrypt` + `httpOnly` cookie |
| 11 | Unauthorized access | Unauthenticated `/admin/*` shows sign-in; no org data leaked in SSR | **Blocked** | Must enforce `requireAdmin()` on every server action & API route |
| 12 | File upload validation | Magic-byte check (JPG/PNG/WebP) + size caps in prototype; removed raw `<iframe>` map HTML in consultancy detail | **Needs server check** | Also harden `importLogoAction` in Next.js repo against SSRF/private IPs and verify MIME/bytes server-side |
| 13 | Database integrity | Draft additive migration + rollback prepared (`drizzle/0001_saras_phases_1_2_3.sql`) | **Blocked** | Take `pg_dump`, run migration on staging, verify zero data loss |
| 14 | SEO metadata | Dynamic titles/descriptions updated (unsupported "Best College" / "Top 10" removed) | **Needs verification** | Verify Next.js `generateMetadata` + Open Graph |
| 15 | Sitemap | Not emitted by Vite single-file build | **Verify in Next.js** | Add new legal pages & `/suggested-colleges` to `src/app/sitemap.ts` |
| 16 | Robots configuration | Not emitted by Vite single-file build | **Verify in Next.js** | Confirm `/admin`, `/api/`, `/search`, `/shortlist` remain disallowed in `src/app/robots.ts` |
| 17 | Canonical URLs & routing | **Hash routing (`#/...`) in Vite prototype is NOT suitable for SEO indexing** | **Use Next.js App Router** | Production must serve clean URLs (`/colleges`, `/colleges/[slug]`, etc.) with `<link rel="canonical">` |
| 18 | Performance | Vite build succeeds (`dist/index.html` ~1.1 MB single-file preview bundle) | **Needs measurement** | Run Lighthouse / Core Web Vitals on staged Next.js build |

---

## 3. Zero-budget / near-zero-budget launch plan

> **No eternal-free guarantee:** Free tiers for hosting, databases, email, analytics, and storage can change prices, pause inactive projects, or reduce quotas at any time. Monitor usage monthly and keep regular backups.

### Recommended low-cost / free-tier stack (no paid services added without approval)
- **Code & CI:** Existing Next.js + PostgreSQL + Drizzle ORM + Tailwind CSS on GitHub (free private/public repo).
- **Hosting (Next.js):** Existing VPS/server if already owned, or free tier on a Next.js-capable host (note: some free tiers restrict commercial use or enforce sleep/bandwidth limits — check current terms before running commercial ads; a small VPS like NPR ~600–1,000/month is often safer once revenue starts).
- **Database (PostgreSQL):** Existing PostgreSQL instance or free-tier managed Postgres (typical free tiers cap storage around 0.5 GB and compute hours).
- **DNS, TLS & basic spam/DDoS:** Cloudflare Free plan (DNS, HTTPS, basic WAF) + Cloudflare Turnstile (free CAPTCHA alternative) on enquiry forms.
- **File storage (public creatives & private documents):** Keep public creatives on existing storage or Cloudflare R2 (10 GB/mo free tier, zero egress; requires card on file — approve before enabling). Store **private** documents (licences, payment proofs) in a private bucket with signed/authenticated downloads only.
- **Payments:** **Manual verification only** (bank transfer / ConnectIPS / Fonepay QR to your business account, confirmed in Admin → Advertising → Payments). Zero payment-gateway integration fees at launch.
- **Analytics:** Privacy-friendly free analytics (or built-in server-side campaign impression/click counters + Google Search Console, free). Do not add ad networks.
- **Backups:** Automated nightly `pg_dump` script run via cron/GitHub Actions storing encrypted dumps outside the database host.

### Realistic unavoidable costs (approximate — verify current Nepal pricing)

| Item | Estimated cost | Frequency | Notes |
| --- | --- | --- | --- |
| **Domain: `.com.np`** | NPR 0 (free) | Free | Requires Nepali business registration certificate; verify eligibility at `register.com.np`. (`.edu.np` is generally restricted to educational institutions.) |
| **Domain: `.com` (optional alternative)** | ~USD $10–$15 (~NPR 1,350–2,050) | Yearly | Useful if you want a global domain without `.np` restrictions. |
| **Business registration (Private Firm / Pvt. Ltd.)** | ~NPR 1,000–15,000+ (plus govt/ward fees) | Initial + renewal | Depends on entity type & authorized capital; required before B2B invoicing. |
| **PAN registration** | NPR 0 (govt fee) | One-time | Required at IRD for invoicing and tax filing. |
| **Legal & CA review (one-time launch check)** | ~NPR 10,000–35,000 (varies widely) | One-time / periodic | Review of 8 policies, 2083 consultancy regulation boundary, B2B ad agreement, and VAT/TDS treatment. |
| **Annual tax / audit filing (CA)** | ~NPR 5,000–25,000+ | Yearly | Required once registered as a company/firm (even at low turnover). |
| **Hosting + PostgreSQL (once outgrowing free tier or if free tier disallows commercial use)** | ~USD $4–$10/mo (~NPR 550–1,400/mo) | Monthly | Entry VPS or starter managed Postgres + app host. |
| **Custom-domain email (`hello@...`)** | NPR 0 (Zoho Mail free tier, up to 5 users, webmail) or ~USD $1–$6/user/mo | Monthly | Required for professional replies and contact credibility. |
| **Payment gateway (NOT added yet)** | NPR 0 at launch | Later (Phase 4) | Manual bank/QR verification first; avoid recurring gateway fees until volume justifies it. |
