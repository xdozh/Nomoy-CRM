# Nomoy CRM

A phone-first CRM for the people you meet. Scan a business card, and Nomoy reads it, saves the contact, tags the event you're at and tracks every follow-up. Built for a small team, installable on iPhone and Android, and it works on desktop too.

**Stack:** Next.js 16 (PWA) · Supabase (Postgres, Auth, Storage) · Claude (card reading) · Gmail API · Docker + Cloudflare Tunnel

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
| **Team** | First sign-in becomes **Admin**. The admin invites members by email; nobody else can get in. Contacts are shared with the whole team. |
| **Export** | CSV export of all contacts. |

## Setup

### 1. Supabase
1. Create a project, then run `supabase/migrations/*.sql` (SQL editor, or `npx supabase db push`).
2. **Auth → Email templates → Magic Link** and **Confirm signup**: use `supabase/templates/otp.html` (it sends a 6-digit code, which works inside the installed iPhone app).
3. **Auth → URL configuration**: Site URL `https://app.nomoy.co`.

### 2. Environment
Copy `.env.example` to `.env` and fill it in.

### 3. Run it behind a Cloudflare Tunnel
On any always-on machine with Docker (a small VPS, an office PC, a NAS):
```bash
docker compose up -d --build
```
This runs three containers: **app** (Nomoy on port 3000), **cron** (checks Gmail every 15 min) and **cloudflared** (the tunnel).

In Cloudflare: **Zero Trust → Networks → Tunnels → Create tunnel** (type Cloudflared). Copy its token into `TUNNEL_TOKEN`. Then add these public hostnames:
| Hostname | Service |
|---|---|
| `app.nomoy.co` | `http://app:3000` |
| `*.nomoy.co` | `http://app:3000` |

The `*` route makes `shourya.nomoy.co` serve your card. Cloudflare creates the DNS records; for the wildcard, add a CNAME `*` → `<tunnel-id>.cfargotunnel.com` (proxied) if it isn't created automatically. Your existing records (www, mail, and so on) take priority over the wildcard. To update after a code change, run `git pull && docker compose up -d --build`.

### 4. Gmail (optional)
Google Cloud Console → APIs → enable **Gmail API** → OAuth consent screen (**Internal** if you're on Google Workspace, so no Google review is needed) → Credentials → OAuth client (Web) with the redirect URI `https://app.nomoy.co/api/gmail/callback`. Put the ID and secret in the env.

### 5. First sign-in
Open the app and sign in with your email. **The first account becomes Admin.** Then go to **Me → Team** to invite colleagues.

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
