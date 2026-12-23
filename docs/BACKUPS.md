# Backups

**Supabase's free plan does not make backups.** If something goes wrong and you have no copy of your own, the data is gone. Daily backups are included only from the Pro plan (from $25 a month).

## Make a backup

```powershell
node scripts/db.mjs backup
```

This saves every record in one file in the `backups` folder. Copy that file somewhere else as well, such as an external drive or a private cloud folder. It contains names, emails and payment details, so keep it private.

Do this **every week**, and always before you update the website or change many records.

Pictures and documents are not in this file. In Supabase open **Storage** and download the files from `saras-public` and `saras-private` once a month.

## Restore a backup

A backup can only be restored into a **new, empty** database, so it can never overwrite anything.

1. Create a new project in Supabase.
2. Put its address in `.env`, and save its certificate as `certs/supabase-ca.crt`.
3. Run:

   ```powershell
   node scripts/db.mjs migrate
   node scripts/db.mjs restore backups\NAME-OF-YOUR-FILE.json
   node scripts/db.mjs status
   ```

   Do not run `seed`. The restore already contains everything, including your admin account.
4. Create the two storage buckets again (`docs/SETUP.md`, step 4) and upload your saved files with the same folder names.
5. Create a new Hyperdrive connection, change the two Supabase values in `wrangler.jsonc`, add the new `SUPABASE_SECRET_KEY`, and deploy (`docs/SETUP.md`, step 5).

Try this once before you need it. Restoring is also tested automatically by `npm test`.

## If you use a free project

A free Supabase account can have two active projects, so you can keep your real one and one for testing a restore.
