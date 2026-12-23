# SARAS

The education directory for Nepal: a public website and a Super Admin panel in one project.

- **Put it online:** [`docs/SETUP.md`](docs/SETUP.md)
- **Backups:** [`docs/BACKUPS.md`](docs/BACKUPS.md)
- **Before you launch:** [`docs/LAUNCH-CHECKLIST.md`](docs/LAUNCH-CHECKLIST.md)

## Try it without any account

```powershell
npm install
npm run build
npm run preview
```

This is the **preview**. It runs the same server code and a small PostgreSQL inside your browser, so every screen works, including `/#/admin`. Nothing you type there leaves your browser. The admin needs an internet connection the first time.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Work on the design with instant updates |
| `npm run build` | Build the preview (one file, `dist/index.html`) |
| `npm run build:live` | Build the real website for Cloudflare (`dist-cloudflare`) |
| `npm run serve` | Run the real website on your computer with the database from `.env` |
| `npm test` | Test security, payments, memberships, backups and web addresses. Needs no database |
| `npm run test:ui` | Check accessibility in a real browser. Run `npx playwright install chromium` once first |
| `npm run typecheck` | Check the code for type mistakes |
| `node scripts/db.mjs` | Database: `status`, `migrate`, `seed`, `create-admin`, `backup`, `restore` |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/pages`, `src/components` | The public website |
| `src/components/admin` | The admin panel |
| `server` | Sign-in, permissions, rules for payments and memberships, the public data |
| `database/migrations` | The database tables. Never change a file that was already used; add a new one |
| `functions`, `workers/nightly` | The connection to Cloudflare |
| `src/preview` | The practice server for the preview. It is never part of the live website |
| `src/db/starter-catalogue.json` | The starter directory |
| `docs/archive` | Notes about the earlier version |

## Rules the system enforces

- Only the admin can verify a payment, and only after confirming that the money is in the real account.
- One bank transaction can be verified only once, and one payment can start only one membership.
- Pending, rejected and cancelled payments are never counted as revenue.
- Receipts, refunds, price history and the activity log cannot be changed or deleted, not even by the admin.
- A finished membership returns to Standard. The listing and all of its information stay.
- Payment never changes verification, scores, the order of lists or recommendations.
- Secrets exist only on the server. The build stops if one ever ends up in the website files.

## Known limits

- **Colour contrast:** some small grey text is lighter than the accessibility guideline (WCAG AA) recommends. It is the original SARAS design, used in more than 300 places, and was left unchanged on purpose. All other automatic accessibility checks pass.
- **Emails** are prepared in the admin and sent by you from Gmail. SARAS does not send email.
- **One admin.** There are no staff, student or institution accounts.
