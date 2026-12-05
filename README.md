# Ingat-Ingat

> Ingat-ingat lupa? Selesai.

Ingat-Ingat helps an elderly parent ("Mak") manage bills and official letters
in Malaysia. She takes a photo of a letter, the app reads it and explains it
in simple Bahasa Melayu (with text-to-speech), and everyone gets gentle
Telegram reminders before due dates — so nothing gets forgotten and the whole
family stays in the loop.

## Who it's for

- **Mak** — the primary user. Big buttons, huge text, one action per screen,
  Malay voice input and audio read-outs. No login needed on her phone.
- **The family** — siblings monitor everything from a dashboard: upcoming and
  overdue bills, reminders sent, and a manual "Ingatkan" nudge. Each sibling
  registers once ("Daftar sebagai Anak") and logs in with name + password.

## Languages (BM / EN)

- **Web**: a small "BM | EN" pill toggle at the bottom of every page (not on
  the login page) switches the whole UI. Stored in localStorage as
  `ingat_ingat_language` ("bm" default). The AI bill-photo explanation also
  follows this setting (JSON keys stay Malay, values switch language).
- **Telegram**: each member picks a language right after connecting via
  `/start <code>` (🇲🇾 / 🇬🇧 buttons). Stored in
  `family_members.language` and used for every bot message, menu, and
  reminder — independent from the web setting.

## What it does

- 📷 **Ambil Gambar** — photograph a bill or letter; an AI vision model
  (ilmu-vision) extracts the type, sender, amount, due date and next steps,
  explained in simple Malay
- 🔊 **Dengar** — the explanation is read aloud (browser speech synthesis,
  with ILMU TTS as fallback)
- 🎤 **Tambah secara suara** — say "duit kutu 200 setiap 5 haribulan" and a
  recurring item is created from the voice input
- 💬 **Telegram reminders** — 3 days before, on the day, and when overdue;
  Mak can tap "Sudah bayar" right in Telegram and the family is notified
- 📋 **Senarai bil** — mum's simple list grouped by status (Lewat / Belum
  bayar / Sudah bayar) with a huge "Sudah bayar" button
- 📊 **Papan pemantau** — the family dashboard with editing, deletion, manual
  reminders and photo deletion (privacy)
- 📱 **PWA** — installable on Android Chrome home screens

## Screenshots

| Screen | Description |
| --- | --- |
| Home (mum) | Big "Ambil Gambar" camera button, next bill card |
| Result | Photo + simple explanation cards, Dengar / Simpan / Betulkan |
| List | Bills grouped by status with Sudah bayar buttons |
| Dashboard (family) | Lewat / Akan datang / Sudah bayar sections |
| Connect | Telegram deep link + QR code per family member |

_Screenshots to be added: place PNGs in `docs/screenshots/` and reference them here._

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack, TypeScript)
- [Tailwind CSS v4](https://tailwindcss.com) — warm soft blue/green palette
- [Supabase](https://supabase.com) — Postgres, storage (private `letters`
  bucket), service-role server clients (auth to come)
- [ILMU API](https://docs.ilmu.ai) — vision OCR, chat, and TTS models
  (Malaysian-hosted)
- Telegram Bot API — reminders and bill updates
- date-fns (Malay locale), lucide-react, qrcode
- Hand-written service worker (PWA) — Turbopack ignores webpack PWA plugins

## Project structure

- `app/` - Next.js App Router pages and API routes
- `app/(mum)/` - mum-facing pages with large buttons and text
- `app/(family)/` - family dashboard pages (behind the access-code gate)
- `app/api/` - server-side API routes (items, analyze, tts, family, telegram,
  reminders)
- `components/` - shared UI components
- `lib/` - utilities (supabase, telegram, ai, reminders, speech, dates)
- `supabase/migrations/` - SQL schema migrations
- `public/` - manifest, service worker, icons

## Set up locally

```bash
git clone <repo>
cd ingat-ingat
npm install
cp .env.local.example .env.local
# fill in the values (see below)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Mum's home is `/`; the
family area starts at `/login`.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only; used by API routes (never expose) |
| `TELEGRAM_BOT_TOKEN` | from @BotFather |
| `TELEGRAM_BOT_USERNAME` | bot username without @ |
| `FAMILY_ACCESS_CODE` | legacy fallback login code (members normally log in with name + password) |
| `FAMILY_AUTH_SECRET` | HMAC secret signing the family-auth cookies; required for login and Mum's device cookie (generate: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`) |
| `CRON_SECRET` | bearer token for `/api/reminders/run` |
| `ILMU_API_KEY` | ILMU API key (vision, chat, TTS) |

### Database

Apply the migration in the Supabase SQL editor (or `supabase db push`):

```sql
-- supabase/migrations/001_initial_schema.sql
-- supabase/migrations/002_member_auth.sql  (password + phone columns)
-- supabase/migrations/003_item_paid_tracking.sql  (paid_by + paid_at columns)
-- supabase/migrations/004_bot_language.sql  (language column, default 'bm')
```

This creates `family_members`, `items`, `reminders_sent`, RLS policies
(authenticated read/write — the server routes currently use the service-role
client until auth is added), and the private `letters` storage bucket.

### Testing on a phone through ngrok

`next.config.ts` includes `allowedDevOrigins` for ngrok hostnames — without
it, the dev server blocks the tunnelled JS and buttons appear dead. See the
"Testing on a phone through ngrok" section above in this file for details.

## Deploy checklist

1. **Push to GitHub** — no bill photos are committed; images live only in
   Supabase storage
2. **Import into Vercel** — `vercel.json` schedules the reminder cron at
   8am/6pm Malaysia time (00:00/10:00 UTC)
3. **Set every env var** from `.env.production.example` in Vercel project
   settings. In particular set `CRON_SECRET` — Vercel Cron then automatically
   sends it as the `Authorization: Bearer` header on every cron request, and
   `/api/reminders/run` rejects anything without it (the family cookie also
   works for manual triggers). Never put the secret inside `vercel.json`,
   which is committed to the repo. Also set `FAMILY_AUTH_SECRET` — without it
   login and Mum's device cookie cannot be signed and the app stays locked
   out.
4. **Apply the migration** to the production Supabase project
5. **Register the Telegram webhook** (see below)
6. **Connect family members** — log in, open Sambung Telegram, add members,
   and have everyone (including Mak) start the bot from the QR deep link
7. **Smoke test** — take a photo, save the item, tap "Hantar peringatan
   sekarang" on the dashboard, and confirm the Telegram message arrives
8. **Install the PWA** — open the site on Android Chrome and "Add to Home
   screen"

## Telegram webhook management

After deploying (or whenever the domain changes), point the bot at the new
deployment. Replace `<DOMAIN>`, `<TOKEN>` and `<SECRET>` with your values:

```bash
# Set the webhook
curl -F "url=https://<DOMAIN>/api/telegram/webhook" \
  -F "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  https://api.telegram.org/bot<TOKEN>/setWebhook

# Verify it is registered and see recent delivery errors
curl https://api.telegram.org/bot<TOKEN>/getWebhookInfo

# Remove it (e.g. when switching back to local development)
curl -F "url=" https://api.telegram.org/bot<TOKEN>/setWebhook
```

The webhook verifies the `x-telegram-bot-api-secret-token` header when
`TELEGRAM_WEBHOOK_SECRET` is set. Keep the local and production webhooks
pointed at only one deployment at a time — registering a new URL replaces
the old one automatically.

## Key routes

- `/` - mum's home screen (take a photo of a bill/letter)
- `/voice-add` - add a recurring item by voice
- `/result` - AI reading result for the last photo
- `/list` - mum's bill list grouped by status
- `/login` - family login / registration (name + password, "anak" accounts)
- `/dashboard` - family monitoring dashboard (shows the logged-in sibling's
  Telegram connection status; "Ingatkan" notifies both the sibling and Mak)
- `/connect` - connect family members to Telegram (QR code)
- `/add` - family manual add item form
- `GET/POST/PATCH /api/items` - item list, create, update (by `id` in body)
- `GET/PATCH/DELETE /api/items/[id]` - single item operations
- `DELETE /api/items/[id]/photo` - delete an item's stored photo
- `POST /api/analyze` - AI reading of bill/letter photos (FormData, "image" field)
- `POST /api/analyze-voice` - extract a recurring item from Malay voice text
- `POST /api/tts` - text-to-speech in Malay (audio/mpeg)
- `POST /api/family/auth/register` - register an "anak" account (name, phone,
  password — scrypt-hashed in `family_members.password`)
- `POST/DELETE /api/family/auth/login` - member login / logout (sets the
  family cookie; session is the member id in localStorage
  `ingat_ingat_member_id`)
- `GET /api/family/auth/session?id=` - validate a member session (re-grants
  the family cookie)
- `POST /api/family/login` - legacy access-code login (sets the same cookie)
- `GET /api/family` - family summary (members + items, gated)
- `GET/POST /api/family/members` - list/create family members (gated)
- `POST /api/family/remind` - "Ingatkan": sends Telegram to the logged-in
  sibling and to Mak (gated)
- `POST /api/family/mark-paid` - "Sudah Bayar" on a sibling's behalf: marks
  the item paid (items.paid_by / paid_at), notifies Mak and the other
  siblings on Telegram (gated)
- `GET /api/telegram/mum-link` - Mak's Telegram connection status + deep
  link for the button on mum's home page
- `GET/POST /api/reminders/run` - run the automated reminder check (cookie or CRON_SECRET)
- `POST /api/telegram/webhook` - Telegram bot webhook
