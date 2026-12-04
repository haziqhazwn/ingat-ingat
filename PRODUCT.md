# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Mak** — the primary user: an elderly mother in Malaysia. Not technical; needs big buttons, huge text, one action per screen, Bahasa Melayu voice input and audio read-outs. No login on her phone.
- **The family** — siblings who monitor bills from a dashboard, register as "anak" accounts (name + password), and get Telegram notifications.
- **Hackathon judges / audience** — the app is being shown at a hackathon whose brief is to solve a real people problem for people the builder knows best. Currently built for one family only.

## Product Purpose

Ingat-Ingat helps Mak manage bills and official letters in Malaysia. She photographs a letter; an AI vision model (ilmu-vision) extracts the type, sender, amount, due date and next steps, and explains it in simple Bahasa Melayu with text-to-speech. Automated Telegram reminders go out 3 days before a due date, on the day, and when overdue, so nothing gets forgotten and the whole family stays in the loop. Success: Mak independently handles her bills; the family never misses a due date.

## Positioning

Built around one real elderly Malay speaker rather than a generic audience: no login for Mak, one action per screen, Malay voice input, and the family loop lives in Telegram — the channel the family already uses — not a chat app they must adopt.

## Operating Context

- Malaysia: bills and official letters arrive in Malay (some English); currency MYR; dates in haribulan form.
- Bilingual BM/EN: a "BM | EN" pill toggle on the web (localStorage `ingat_ingat_language`, BM default); each Telegram member picks a language at bot connect.
- Telegram is the family's reminder channel; Mak can tap "Sudah bayar" in Telegram itself.
- Installed as a PWA on Android Chrome home screens.
- Deployed on Vercel with a reminder cron at 8am/6pm Malaysia time.

## Capabilities and Constraints

- Photo capture ("Ambil Gambar") with AI vision extraction and simple-Malay explanation.
- Text-to-speech read-out ("Dengar"); ILMU TTS as fallback to browser speech synthesis.
- Voice-add: say "duit kutu 200 setiap 5 haribulan" to create a recurring item.
- Mum's bill list grouped by status (Lewat / Belum bayar / Sudah bayar) with a huge "Sudah bayar" button.
- Family dashboard: editing, deletion, manual "Ingatkan" nudge, mark-paid on a sibling's behalf, photo deletion for privacy.
- Telegram connect per member via QR deep link; bill photos stored in a private Supabase `letters` bucket and never committed to the repo.
- Supabase auth to come; server routes currently use the service-role client.
- Undecided: whether the product ever generalizes beyond this one family.

## Brand Commitments

- Name: **Ingat-Ingat**. Tagline: "Ingat-ingat lupa? Selesai."
- Warm soft blue/green Tailwind palette (as built).

## Evidence on Hand

- README.md documents the full product, routes, and deploy checklist.
- No screenshots yet: `docs/screenshots/` is empty. No testimonials, customers, or metrics — do not fabricate any.

## Product Principles

1. Mak's independence first: every screen must be usable by a non-technical elderly user without help.
2. One action per screen; huge targets; nothing that punishes a wrong tap.
3. Bahasa Melayu is the primary language; English is a toggle, never the default.
4. Meet the family inside Telegram — reminders arrive where they already look.
5. Privacy by default: bill photos are private, deletable, and never leave the family's control.

## Accessibility & Inclusion

Senior-friendly by requirement: large text, large buttons, one action per screen, audio read-outs of written content, and voice input as an alternative to typing.
