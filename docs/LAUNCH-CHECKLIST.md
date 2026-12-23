# Launch checklist

## Only you can do these

- [ ] Create the Supabase and Cloudflare accounts and follow [`SETUP.md`](SETUP.md).
- [ ] Get a domain. `saras.edu.np` did not exist on 22 December 2026, so `hello@saras.edu.np` cannot receive email yet. Set up a working address and change it in the admin under **Website content, Contact** and **Settings, Business**.
- [ ] Have a lawyer in Nepal read every policy page. Each one still says "Draft policy notice". Remove that line only after the review.
- [ ] Ask an accountant about receipts, VAT and PAN. SARAS receipts say that they are not tax invoices.
- [ ] Check that "SARAS Education Pvt. Ltd." in the footer is your registered company name.
- [ ] Check the licences of the photos. `IMAGE-CREDITS.md` and `STARTER-IMAGE-CREDITS.md` disagree about where they came from.
- [ ] Decide the membership prices and benefits (**Plans and prices**).

## Information to add or check

- [ ] Phone, website, fees, logo and own photos for the 66 schools and colleges. **Data checks** in the admin shows what is missing.
- [ ] The awarding university of every college. Three of the starter records were wrong and have been corrected; the others have not been checked.
- [ ] Real exam dates, scholarship deadlines, admission dates, jobs and past papers. The starter jobs are samples and the starter papers are practice sets.
- [ ] A teacher's review of the 18 study notes.

## Technical

- [ ] `npm test` and `npm run typecheck` pass.
- [ ] The checks in `SETUP.md`, step 7, work on the live address.
- [ ] A first backup is saved outside your computer, and you have tried restoring it.
- [ ] The nightly job ran: the Worker `saras-nightly` shows no errors in Cloudflare.
- [ ] The admin password is long, used nowhere else, and saved in a password manager.
- [ ] `.env`, `certs` and `backups` are not on GitHub. They are already in `.gitignore`.
- [ ] After launch, add the site and its `/sitemap.xml` to Google Search Console. Google decides by itself which pages it shows.
