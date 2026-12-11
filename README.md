# Nomoy CRM

A phone-first CRM for the people you meet. Scan a business card, and Nomoy reads it, saves the contact, tags the event you're at and tracks every follow-up. Built for a small team, installable on iPhone and Android, and it works on desktop too.

**Stack:** Next.js 16 (PWA) · Supabase (Postgres, Auth, Storage) · Claude (card reading) · Gmail API · Cloudflare Workers

## Features

| | |
|---|---|
| **Scan cards** | Camera → AI reads name, title, company, phones, emails, address → review → save. Front and back supported. Duplicate warning. |
| **Rapid-fire / offline** | At an exhibition, snap card after card. Scans queue on the phone (IndexedDB) and upload when online; they appear in **Today → Check scanned cards**. |
| **Bulk upload** | Upload many card photos at once (web), or run `npm run import-cards` on a folder. |
| **Events** | Create "Gitex 2026" once; every scan is tagged with the event, date and GPS. See who you met at each event. |
| **Contact timeline** | Notes, calls, meetings, WhatsApp and emails in one history. "Last contacted" updates automatically. |
| **Follow-ups & "to send"** | Tasks with due dates; Today shows overdue, due today and the next 7 days, plus people gone cold (45+ days). |
| **Gmail sync** | Each person connects their Gmail. Emails to or from known contacts are logged automatically every 15 min; nothing else is stored. |
| **Digital cards** | `shourya.nomoy.co`: a public card with Save Contact (vCard), call, WhatsApp, email, a QR code, NFC tag writing, "share your details back" (creates a contact + follow-up), and view stats. |
| **Team** | Email + password accounts. Admins create accounts, reset passwords and remove access (Me → Team). Public sign-up is disabled. Contacts are shared with the whole team. |
| **Export** | CSV export of all contacts. |

## Setup

### 1. Supabase
1. Create a project, then run `supabase/migrations/*.sql` (SQL editor, or `npx supabase db push`).
2. **Auth → Providers → Email**: turn off "Allow new users to sign up".
3. **Auth → URL configuration**: Site URL `https://crm.nomoy.co`.

### 2. Deploy to Cloudflare Workers
No server or tunnel needed: the app runs on Cloudflare Workers, and Supabase is the database, login and file storage.

1. Put the public settings in `deploy.env` (Supabase URL and anon key, `NEXT_PUBLIC_APP_URL=https://crm.nomoy.co`, `NEXT_PUBLIC_CARD_DOMAIN=nomoy.co`, `NEXT_PUBLIC_CARD_SUBDOMAINS=true`). They're built into the app.
2. Set the secrets once:
   ```bash
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put ANTHROPIC_API_KEY        # when you want AI card reading
   npx wrangler secret put GOOGLE_CLIENT_ID         # Gmail sync (optional)
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
3. Deploy:
   ```bash
   set -a; . ./deploy.env; set +a; npm run cf:deploy
   ```
`wrangler.jsonc` attaches the custom domain `crm.nomoy.co` and the route `*.nomoy.co/*`, which serves digital cards like `shourya.nomoy.co`. For the card subdomains, add a proxied DNS record `*` (for example AAAA `100::`). Your existing records such as `app` and `www` keep working, because a specific record always beats the wildcard. A cron trigger checks Gmail every 15 minutes.

### 4. Gmail (optional)
Google Cloud Console → APIs → enable **Gmail API** → OAuth consent screen (**Internal** if you're on Google Workspace, so no Google review is needed) → Credentials → OAuth client (Web) with the redirect URI `https://crm.nomoy.co/api/gmail/callback`. Put the ID and secret in the env.

### 5. Accounts
Public sign-up is off (Supabase → Auth → disable sign-ups). Admins create everyone's account from **Me → Team** and can reset passwords there. Everyone can change their own password under **Me → Change password**.

## Install on a phone
- **iPhone:** open in Safari → Share → *Add to Home Screen*
- **Android:** Chrome → ⋮ → *Install app*

## Bulk import card photos
```bash
npm run import-cards -- ./card-photos --owner you@nomoy.co --event "Gitex 2026"
```
Name back sides `x-back.jpg` next to `x-front.jpg` to pair them. Imported cards are marked "needs review".

## Development
```bash
npx supabase start          # local Postgres/Auth/Storage (Docker)
npm run dev
```
`NOMOY_FAKE_AI=1` in `.env.local` returns a fixed card instead of calling the AI (local tests only, never set it in production).
