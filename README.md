# Ingat-Ingat

Ingat-ingat lupa? Biar Ingat-Ingat yang ingat.

Ingat-Ingat helps elderly family members remember daily tasks through gentle
reminders, while keeping the whole family in the loop.

## Getting started

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project structure

- `app/` - Next.js App Router pages
- `app/(mum)/` - mum-facing pages with large buttons and text
- `app/(family)/` - family dashboard pages
- `app/api/` - server-side API routes
- `components/` - shared UI components
- `lib/supabase/` - Supabase client setup (browser, server, admin, types)
- `lib/telegram/` - Telegram bot utilities
- `lib/ai/` - AI model calls
- `supabase/migrations/` - SQL schema migrations

## Key routes

- `/` - mum's home screen (take a photo of a bill/letter)
- `/voice-add` - add a recurring item by voice
- `/result` - AI reading result for the last photo
- `/list` - mum's bill list grouped by status
- `/login` - family access code login
- `/dashboard` - family monitoring dashboard
- `/connect` - connect family members to Telegram (QR code)
- `/add` - family manual add item form
- `GET/POST/PATCH /api/items` - item list, create, update (by `id` in body)
- `GET/PATCH/DELETE /api/items/[id]` - single item operations
- `POST /api/tts` - text-to-speech in Malay (audio/mpeg)
- `POST /api/analyze-voice` - extract a recurring item from Malay voice text
- `POST /api/family/login` - login with family access code (sets cookie)
- `GET /api/family` - family summary (members + items, gated)
- `GET/POST /api/family/members` - list/create family members (gated)
- `POST /api/family/remind` - send a Telegram reminder to mum (gated)
- `GET/POST /api/reminders/run` - run the automated reminder check (cookie or CRON_SECRET)
- `POST /api/telegram/webhook` - Telegram bot webhook
- `POST /api/telegram/connect` - generate a Telegram deep link for a member
- `POST /api/analyze` - AI reading of bill/letter photos (FormData, "image" field)

## Automated reminders

`checkAndSendReminders()` (in `lib/reminders/check-and-send.ts`) checks every
unpaid item and sends Telegram reminders 3 days before the due date, on the
day itself, and once overdue (marking it `lewat`). Duplicates are prevented via
the `reminders_sent` table. It runs through `GET/POST /api/reminders/run`,
which accepts either the family cookie or `Authorization: Bearer $CRON_SECRET`.

### Option 1: Vercel Cron (default)

`vercel.json` schedules the endpoint twice daily at 00:00 and 10:00 UTC
(8am and 6pm Malaysia time). Set `CRON_SECRET` in your Vercel project env —
Vercel Cron then sends it automatically as the Authorization header.

### Option 2: Supabase scheduled Edge Function

Create `supabase/functions/check-reminders/index.ts`:

```ts
Deno.serve(async () => {
  const res = await fetch(
    `${Deno.env.get("APP_URL")}/api/reminders/run`,
    { headers: { Authorization: `Bearer ${Deno.env.get("CRON_SECRET")}` } }
  );
  return new Response(await res.text(), { status: res.status });
});
```

Then schedule it (8am and 6pm Malaysia time, UTC+8):

```bash
supabase functions schedule check-reminders --cron "0 0,10 * * *"
```

### Manual trigger

The family dashboard has a "Hantar peringatan sekarang" button that calls the
same endpoint — useful for testing and as a backup if the cron doesn't fire.

## PWA (installable app)

Ingat-Ingat is installable on Android Chrome. The service worker is
hand-written at `public/sw.js` (cache-first for static assets and icons,
network-first for pages, API routes never cached) and registered by
`components/PwaRegister.tsx` — no next-pwa plugin, because this project
builds with Turbopack, which ignores webpack-based PWA plugins.

Mum's home page shows a "Pasang Ingat-Ingat di telefon" banner (via
`beforeinstallprompt`, remembered in `localStorage`).

To verify: deploy to Vercel, open the site on Android Chrome, tap
"Add to Home Screen" (or the Pasang banner), and confirm the app opens
standalone with the icon.

## Testing on a phone through ngrok

Next.js dev blocks cross-origin requests by default, so a tunnel like
`ngrok http 3000` serves pages with broken JavaScript (buttons appear but do
nothing). `next.config.ts` lists `allowedDevOrigins` for the common ngrok
hostnames (`*.ngrok-free.dev`, `*.ngrok.app`, `*.ngrok.io`). If your tunnel
uses a different domain, add it there and restart `npm run dev`.

## Telegram webhook setup

After deploying, register the webhook once:

```bash
curl -F "url=https://<your-domain>/api/telegram/webhook" \
  -F "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook
```
