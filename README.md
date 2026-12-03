# Ingat-Ingat

Ingat-ingat lupa? Biar Ingat-Ingat yang ingat.

Ingat-Ingat helps elderly family members remember daily tasks through gentle
reminders, while keeping the whole family in the loop.

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project structure

- `app/` - Next.js App Router pages
- `app/(mum)/` - mum-facing pages with large buttons and text
- `app/(family)/` - family dashboard pages
- `components/` - shared UI components
- `lib/supabase/` - Supabase client setup (browser, server, middleware)
- `lib/telegram/` - Telegram bot utilities
- `lib/ai/` - AI model calls

## Key routes

- `/` - landing page
- `/mak` - mum-facing home
- `/keluarga` - family dashboard
