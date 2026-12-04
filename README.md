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
- `POST /api/telegram/webhook` - Telegram bot webhook
- `POST /api/telegram/connect` - generate a Telegram deep link for a member
- `POST /api/analyze` - AI reading of bill/letter photos (FormData, "image" field)

## Telegram webhook setup

After deploying, register the webhook once:

```bash
curl -F "url=https://<your-domain>/api/telegram/webhook" \
  -F "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook
```
