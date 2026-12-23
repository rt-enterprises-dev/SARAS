# Putting SARAS online

Follow the steps in order. Everything here uses free plans, and nothing upgrades or charges you by itself.

You will make two free accounts: **Supabase** (database and files) and **Cloudflare** (the website).

You need [Node.js](https://nodejs.org) version 22.19 or newer, and [VS Code](https://code.visualstudio.com).

> The website has been tested on Cloudflare's own runtime with a real PostgreSQL database, on a test computer.
> It has **not** yet been tested with real Supabase and Cloudflare accounts. The two places where that could
> matter are marked **First-time check**.

---

## 1. Open the project

1. Download this project and unzip it.
2. In VS Code choose **File, Open Folder** and pick the folder.
3. Choose **Terminal, New Terminal**. Type every command below there.

```powershell
npm install
```

---

## 2. Create the database (Supabase)

1. Go to <https://supabase.com>, sign up, and choose **New project**.
2. Pick the region **South Asia (Mumbai)**.
3. Choose a long database password with **only letters and numbers**, because symbols cause trouble in step 5. Save it in a password manager.

### Connect your computer

1. In Supabase open **Project Settings, Database, SSL Configuration** and choose **Download certificate**.
2. Make a folder called `certs` in this project and save the file there as `supabase-ca.crt`.
3. Create your private settings file:

   ```powershell
   Copy-Item .env.example .env
   code .env
   ```

4. In Supabase press **Connect**, choose **Session pooler**, and copy the address into `.env` after `DATABASE_URL=`. Replace `[YOUR-PASSWORD]` with your database password.

Never share `.env`, and never upload it to GitHub.

### Create the tables, the starter directory and your admin

```powershell
node scripts/db.mjs status
node scripts/db.mjs migrate
node scripts/db.mjs seed
node scripts/db.mjs create-admin
```

- `seed` adds 66 schools and colleges, 15 universities and the other starter content. All of it is marked **Unverified**.
- `create-admin` asks for your email and a password (12 characters or more, with upper case, lower case and a number). If you forget the password, run it again with the same email.

---

## 3. See the real website on your own computer

```powershell
npm run build:live
npm run serve
```

Open <http://localhost:4600>. The admin is at <http://localhost:4600/admin>. This uses your real database, so changes you make are real. Press **Ctrl + C** to stop.

---

## 4. Create the file storage (Supabase)

Open **Storage** and choose **New bucket** twice. The names must be exactly:

| Name | Public bucket |
| --- | --- |
| `saras-public` | Off |
| `saras-private` | Off |

Leave both closed. The website's server reads the files and passes on only the ones visitors may see.

---

## 5. Create the website (Cloudflare)

1. Go to <https://dash.cloudflare.com> and sign up.
2. Sign in from the terminal:

   ```powershell
   npx wrangler@4 login
   ```

3. Create the project. It prints your website address, for example `https://saras.pages.dev`:

   ```powershell
   npx wrangler@4 pages project create saras --production-branch main
   ```

4. Connect the database. In Supabase press **Connect**, choose **Direct connection**, copy the address and put your password in it. Use single quotes:

   ```powershell
   npx wrangler@4 hyperdrive create saras-db --caching-disabled --connection-string='postgresql://postgres:PASSWORD@db.xxxx.supabase.co:5432/postgres'
   ```

   It prints an **id**.

   **First-time check:** if this command complains about a *certificate*, see "Certificate problem" at the end.

5. Open `wrangler.jsonc` and fill in three values:

   | Replace | With |
   | --- | --- |
   | `YOUR-SITE-ADDRESS` | your website address without `https://` |
   | `YOUR-PROJECT` | the first part of your Supabase address (Project Settings, Data API) |
   | `YOUR-HYPERDRIVE-ID` | the id from the last step |

   If you will use your own domain, write that domain here. The `pages.dev` address still works for testing, and search engines are told to ignore it. If you write the `pages.dev` address, search engines may list the site as soon as it is online.

6. Add two secrets. Each command asks for the value:

   ```powershell
   npx wrangler@4 pages secret put SUPABASE_SECRET_KEY
   npx wrangler@4 pages secret put CRON_SECRET
   ```

   - `SUPABASE_SECRET_KEY`: in Supabase, **Project Settings, API Keys**, the secret key that starts with `sb_secret_`.
   - `CRON_SECRET`: 40 random letters and numbers from your password manager. Keep it for step 6.

7. Build and put it online:

   ```powershell
   npm run build:live
   npx wrangler@4 pages deploy --branch main
   ```

Repeat these last two commands whenever the code changes. Changes you make in the admin need no deploy.

---

## 6. Switch on the nightly job

It marks finished memberships as expired just after midnight in Nepal. If it ever fails, visitors still see the right thing, because benefits always follow the dates.

Open `workers/nightly/wrangler.jsonc`, write your website address in place of `YOUR-SITE-ADDRESS`, then:

```powershell
npx wrangler@4 deploy --config workers/nightly/wrangler.jsonc
npx wrangler@4 secret put CRON_SECRET --config workers/nightly/wrangler.jsonc
```

Use the same `CRON_SECRET` as before.

---

## 7. Check that it works

1. Open your website, then open `/notes` directly in a new tab.
2. Send a test message from `/register-institution`. It must appear in the admin **Inbox**.
3. In the admin open **Media library** and upload a picture. **First-time check:** this is the first time the site talks to real Supabase file storage.
4. Open **Settings** and check the business name, email, currency and timezone.
5. Make your first backup: see [`BACKUPS.md`](BACKUPS.md).

Then go through [`LAUNCH-CHECKLIST.md`](LAUNCH-CHECKLIST.md).

---

## What the free plans include

Checked on 22 December 2026. Plans change, so look at each company's pricing page before you rely on this.

| | Free plan | When it is used up |
| --- | --- | --- |
| Supabase database | 500 MB (the starter content uses about 12 MB) | New records are refused |
| Supabase files | 1 GB | Uploads are refused |
| Supabase traffic | 5 GB a month | Supabase asks you to upgrade |
| Supabase backups | **None** | You make them yourself: see `BACKUPS.md` |
| Cloudflare requests | 100,000 a day | Visitors see an error until midnight UTC |
| Cloudflare processing | 10 ms for each request | SARAS needs about 7 ms or less. Uploads of several MB need more and may fail |
| Cloudflare builds | 500 a month | Only counts if you connect GitHub |

Supabase **pauses a free project after a week without activity**. The nightly job uses the database every day, which should prevent that. If it does pause, open the project in Supabase and restore it.

If SARAS outgrows this, Supabase Pro costs from $25 a month and includes daily backups. Cloudflare's paid Workers plan costs from $5 a month.

---

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "SARAS could not load right now" | Run `node scripts/db.mjs status`. If that works, check the Hyperdrive id in `wrangler.jsonc` |
| "File storage is not set up yet" | `SUPABASE_URL` or `SUPABASE_SECRET_KEY` is missing (step 5) |
| "File storage could not save the file" | Check the two bucket names (step 4) and the secret key |
| A change in the admin is not visible | Wait one minute and reload |
| You forgot the admin password | `node scripts/db.mjs create-admin` with the same email |

### Certificate problem

Supabase signs its database certificate itself. If Cloudflare refuses it, give Cloudflare the certificate you downloaded in step 2:

```powershell
npx wrangler@4 cert upload certificate-authority --ca-cert certs/supabase-ca.crt --name supabase-ca
```

It prints a certificate id. Switch the certificate on, then create the connection with it:

```powershell
npx cf hyperdrive mtls bind --mtls-certificate-id CERTIFICATE-ID --enabled
npx wrangler@4 hyperdrive create saras-db --caching-disabled --connection-string='postgresql://postgres:PASSWORD@db.xxxx.supabase.co:5432/postgres' --ca-certificate-id CERTIFICATE-ID --sslmode verify-full
```
