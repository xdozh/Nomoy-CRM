# Nomoy CRM — Build Plan

> Status: **Plan only, nothing is built yet.** Review it, answer the open questions at the bottom, and building starts after that.

## 1. The idea in one line

A personal CRM built for the phone. At an event you snap a business card, and Nomoy turns it into a contact with name, title, company, phone, email, address and location. Then it tracks what you talked about, when you last spoke, what happens next and what you still owe them. It also reads your email to keep that history up to date on its own, and it gives you your own digital business card to share.

**Design rule:** every main action is **one tap from the home screen, with two taps at most**.

---

## 2. Research: existing open-source CRMs

| CRM | Stack | License | Good | Not a fit because |
|---|---|---|---|---|
| **Twenty** | NestJS, React, Postgres, Redis | AGPL | Most modern UI, the open-source "Salesforce alternative", about 45k GitHub stars, has Gmail sync | Heavy to self-host (Docker, Redis, workers), desktop-first, no card scanning, AGPL |
| **Atomic CRM** (Marmelab) | React, react-admin, shadcn/ui, **Supabase** | MIT | Already runs on Supabase, small codebase, clean UI, permissive license | Desktop-first, no card scanning, email capture is basic |
| **EspoCRM** | PHP, MySQL | AGPL | Mature and easy to install | Dated UI, no mobile app, PHP stack |
| **Krayin** | Laravel | MIT | Simple pipeline CRM | Sales-pipeline focus, desktop UI |
| **SuiteCRM / Odoo** | PHP / Python | AGPL / LGPL | Very full-featured | Far too complex for this use case |
| **QardQntac** | Self-hosted card scanner | MIT | AI card extraction, vCard and CardDAV export | A scanner only, not a CRM |

Commercial tools we are effectively competing with: **CamCard, Blinq, HubSpot scanner, Covve, Popl**. They cover scanning and digital cards, but they cost money per seat and lock in your data.

### Recommendation
**Build Nomoy as a new app on Supabase, using Atomic CRM as a reference** for its data model and Supabase patterns (MIT lets us copy freely). Don't fork Twenty. It is too heavy, it is desktop-first, and its AGPL license limits what we can do later. None of the existing open-source CRMs is phone-first or scans cards well, and those are the two things you care about most.

---

## 3. Tech stack ("not too technical, not too stupid")

| Layer | Choice | Why |
|---|---|---|
| App | **Next.js (React) + TypeScript as a PWA** | One codebase gives you the phone app and the website. Install it to your home screen from Safari or Chrome, with no App Store needed. It opens the camera directly. |
| UI | **Tailwind + shadcn/ui**, bottom tab bar on mobile, sidebar on desktop | Modern, clean and fast. Dark mode is free. |
| Database / auth / files | **Supabase** (Postgres, Auth, Storage, Edge Functions, Row-Level Security) | One service for everything, with a generous free tier |
| Card scanning | Phone camera → image → **vision LLM** (Claude Haiku for speed and cost) → structured JSON | Much more accurate than classic OCR on stylish or multilingual cards. It also splits the address cleanly and guesses the company website. |
| Location | Geocode the card's address (Google Maps or OpenStreetMap Nominatim) and record **where you scanned it** (GPS) plus the **event** | Lets you see "who did I meet at Expo X" on a map |
| Email | Gmail API / Microsoft Graph / IMAP, plus a Supabase scheduled function | See section 6 |
| Hosting | **Vercel** (free tier) for the app, Supabase for the backend | Push to GitHub and it deploys |
| Later (optional) | **Expo / React Native** wrapper | Only if we need things a PWA can't do well, such as background sync or NFC on iPhone |

### A correction on Supabase's free tier
The free plan is **500 MB of database, 1 GB of file storage and 5 GB of bandwidth**, not 5 GB of storage. Free projects also **pause after 7 days without activity**. For a personal CRM, 500 MB holds roughly 100k+ contacts and notes, which is plenty. Card photos are what use up storage. We compress them to about 150 KB, so 1 GB holds about 6,000 cards. Once you use it daily, the **Pro plan ($25/mo)** removes pausing and gives 8 GB of database and 100 GB of files. **Start on free and upgrade when you rely on it.**

---

## 4. Features

### MVP (phase 1–2)
1. **Scan a card.** The big camera button is always visible. You can capture the front and back. The AI fills in the contact form, and you check it and tap Save. That takes about 5 seconds per card.
   - **Batch / event mode:** pick "I'm at *Expo XYZ*" once, then scan 30 cards in a row. Each one is tagged with the event, date and GPS automatically.
   - **Works offline.** Scans queue on the phone and sync when you're back online, because exhibition Wi-Fi is bad.
   - **Duplicate detection** by email, phone or name and company, offering "merge?"
   - The original card photo is kept on the contact.
2. **Contact page:** name, title, company, phones (tap to call or WhatsApp), emails, website, LinkedIn, address with a map link, tags, where and when you met.
3. **Notes / interactions timeline:** "Met at Expo, interested in X, has 3 sites in Dubai." Quick add by typing or **voice note → transcript** (phase 3). Each entry has a type (met, call, email, meeting, WhatsApp) and a date.
4. **Last contacted:** updated automatically from any interaction or email. The list shows "🔴 45 days since last touch."
5. **Next step and follow-ups:** "Send brochure by Friday" becomes a task with a due date. The **Today** screen shows what's due or overdue, with reminders (web push).
6. **Owed items / "to send":** a checklist per contact (quote, catalogue, samples). Tick each one off when sent.
7. **Search everything** with one search bar: name, company, notes, event.
8. **Events:** a list of exhibitions you've attended, with everyone you met there.
9. **Export / import:** CSV and vCard. Your data is never locked in.

### Phase 3 — Email capture
10. **Connect your email account(s).** Nomoy reads incoming and sent mail **only from or to people who are already contacts** (or domains you allow). Each matching email becomes an interaction on the timeline and updates last contacted.
11. **AI summary** of each email thread as a one-liner, plus **suggested follow-ups** ("They asked for pricing, so add a task?").
12. Optional: **"new person emailing you, add as contact?"** inbox.

### Phase 4 — Your digital business card
13. A **public card page** at `nomoy.app/c/shourya` (or your own domain) showing your photo, logo, title, contact buttons, links and **Save Contact (vCard)**.
14. A **QR code** to show on your phone or print. Also **Apple Wallet / Google Wallet pass** with the QR, and an **NFC tag** write (Android; iPhone through the NFC sticker or card itself).
15. **Two-way exchange:** when someone opens your card, they can leave their details, which then appear in your CRM as a new contact tagged with the event.
16. Several cards (for example, one per company) and analytics on views and saves.

### Phase 5 — Nice to have
- Voice notes with transcription and AI summary
- "Reconnect" nudges ("You haven't spoken to 12 people from Expo X in 60 days")
- Map view of contacts
- WhatsApp quick message templates
- Team sharing (more users, shared contacts) if PSS Tec staff want it
- Calendar sync (meetings become interactions)
- LinkedIn enrichment

---

## 5. Data model (Supabase / Postgres)

```
users            (Supabase auth)
companies        id, name, website, industry, address, logo_url
contacts         id, owner_id, company_id, first/last name, title, emails[], phones[],
                 website, linkedin, address, lat, lng, tags[], source (scan/email/manual/card-exchange),
                 met_at_event_id, met_at_location, card_image_front/back,
                 last_contacted_at, next_step, next_step_due, created_at
events           id, owner_id, name, venue, city, start/end date
interactions     id, contact_id, type (note/met/call/email/meeting/whatsapp), occurred_at,
                 summary, body, email_message_id
tasks            id, contact_id, title, kind (follow_up / to_send), due_at, done_at
email_accounts   id, owner_id, provider (gmail/outlook/imap), encrypted tokens, last_sync
email_messages   id, account_id, contact_id, thread_id, from, to, subject, snippet, sent_at, direction
digital_cards    id, owner_id, slug, display fields, theme, views, saves
card_exchanges   id, digital_card_id, submitted details, created contact_id
```
Row-Level Security means each user only ever sees their own rows. Full-text search uses Postgres `tsvector`.

---

## 6. Email integration (the part with the most hidden complexity)

The right approach depends on **what hosts your email** (open question 1):

| Your email is on | How we connect | Notes |
|---|---|---|
| **Google Workspace** (custom domain on Gmail) | Gmail API + OAuth, push notifications through Pub/Sub | If the OAuth app is marked **"Internal"** to your Workspace, Google's expensive security review is **not** needed. |
| **Microsoft 365 / Outlook** | Microsoft Graph + webhooks | Straightforward and free |
| **cPanel / Zoho / other hosting** | **IMAP** with an app password, polled every 5–10 min | Works with any provider and is the simplest. |

Privacy design: store only metadata, the snippet and the AI summary for **matched contacts**, and don't copy your whole mailbox. Tokens are encrypted in Supabase Vault. Disconnecting deletes everything.

---

## 7. UX / screens (mobile first)

Bottom tab bar: **Today · Contacts · [📷 Scan] · Events · Me**

- **Today:** overdue and due follow-ups, people to reconnect with, recent email activity
- **Scan** (centre button, large): camera opens instantly → captures → AI fills the form → Save. A "Next card" button for batch mode.
- **Contacts:** search bar at the top, filter chips (event, tag, overdue), swipe a row to call or log a note
- **Contact detail:** header with quick actions (Call · WhatsApp · Email · Note · Task), then the timeline
- **Events:** active event toggle, people met per event
- **Me:** my digital card(s) with a large QR, settings, email accounts, export

Desktop uses the same app with a sidebar and wider tables, which is better for bulk editing and reviewing.

---

## 8. Build phases and rough timeline

| Phase | What | Est. effort* |
|---|---|---|
| 0 | Repo, Supabase project, auth (email magic link + Google), design system, PWA shell, deploy to Vercel | 1–2 days |
| 1 | Contacts, companies, notes, tasks, last contacted, search, Today screen | 3–4 days |
| 2 | **Card scanning** (camera, AI extraction, review screen, batch/event mode, offline queue, dedupe, geocode) | 3–4 days |
| 3 | Email integration (one provider first) + AI summaries and suggested follow-ups | 4–5 days |
| 4 | Digital business card (public page, vCard, QR, Wallet pass, card exchange) | 3 days |
| 5 | Polish: push reminders, voice notes, map, import/export, reconnect nudges | ongoing |

*Working sessions with Claude Code, not calendar time. **A usable MVP (phases 0–2) is the first milestone.**

## 9. Running costs (personal use)

| Item | Cost |
|---|---|
| Supabase | Free → $25/mo when relied on daily |
| Vercel | Free |
| AI card scanning (Claude Haiku vision) | Well under 1¢ per card; about $1–3/mo even for heavy event months |
| AI email summaries | About $1–5/mo depending on volume |
| Domain (optional, for the digital card) | About $10–15/yr |
| Apple Wallet passes (optional) | Needs an Apple Developer account at $99/yr. Google Wallet is free. |

---

## 10. Open questions for you

1. **Which email provider** is your work email on: Google Workspace, Microsoft 365, or something else (cPanel, Zoho)? This decides section 6.
2. **Just you, or a team?** Is this personal only, or should colleagues share contacts later? It affects the data model now.
3. **Name check:** Is it **"Nomoy CRM"**, and should the repo be `nomoy-crm`?
4. **GitHub:** should the new repo go under your personal account or an organisation, and should it be **private**?
5. **Digital card domain:** do you want to use your own domain (for example `card.psstec.com`) or a Nomoy subdomain?
6. Do you already have a Supabase account, or should the setup steps assume a fresh one?
7. Is a PWA (installed from the browser) OK to start with, or do you need it in the App Store / Play Store from day one?
