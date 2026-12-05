# 008 — Gentle staggered entrance on the mum home screen

- **Status**: EXECUTED (verified — typecheck + motion captures pass)
- **Commit at planning time**: `c4612a3` (clean working tree)
- **Severity**: LOW
- **Category**: Hierarchy / orientation (page-load stagger)
- **Estimated scope**: 2 files, ~10 changed lines

## Problem

The home screen's four top-level blocks (greeting header, Bil & Surat card, next-bill card, Peringatan card) all animate on load via the existing `.section-in` class, but with values tuned for a different feel than the rest of the motion system:

- **Too slow**: 0.45s per block (app/globals.css:180) — the house duration for routine entrances is 200–250ms (`.toast`, `.content-in`, `.bill-card`).
- **Too much travel**: 12px rise (app/globals.css:175) — reads as a bigger entrance than the 8px `.bill-card` rise.
- **Barely staggered**: only two timing groups exist (`.section-in` immediate, `.section-in-delay` +90ms), and four of the five home-screen usages sit in the first group, so the screen arrives as one lump with a lone straggler.
- **Off-token easing**: `.section-in` hardcodes `cubic-bezier(0.16, 1, 0.3, 1)` instead of the `--ease-out` token (`cubic-bezier(0.23, 1, 0.32, 1)`, app/globals.css:21) that `.toast`, `.press`, and `.bill-card` already use.

Purpose of the motion: **orientation, not decoration**. Mak's eye should be led down the page once, in reading order — greeting first, then her primary action (Ambil Gambar), then the next bill, then reminders — and the page must be fully settled in under half a second so page-load choreography never feels like waiting. Frequency: once per navigation; never re-triggered by in-page updates.

## Target

Retune the existing `section-in` system in place — **no new parallel class, no new keyframes, no new easing** — so the home blocks rise in a 70ms stagger:

| Block | Element | Stagger index | Effective delay |
|---|---|---|---|
| Greeting header (greeting + tagline) | header wrapper div | 0 | 0ms |
| Bil & Surat card | `<section aria-labelledby="section-bills">` | 1 | 70ms |
| Next-bill card (skeleton and resolved content) | conditional card div | 2 | 140ms |
| Peringatan card | `<section aria-labelledby="section-reminders">` | 3 | 210ms |

Motion spec, all inside the requested ranges:

- **Rise**: 10px (from 12px), `translate` only — composited, zero layout shift (the existing keyframe already uses `translate`, not `transform`/`top`).
- **Duration**: 220ms (from 450ms).
- **Interval**: 70ms per step via the established `--stagger` custom property (`calc(var(--stagger, 0) * 70ms)`) — the exact pattern `.bill-card` already uses at app/globals.css:237.
- **Easing**: `var(--ease-out)` token — near-identical deceleration to the current hardcoded curve, now consistent with the rest of the system.
- **Total settle**: 210ms + 220ms = 430ms, capped — nothing after the Peringatan card waits on motion.

**Reduced motion: already satisfied by the existing rule.** app/globals.css:275 sets `.section-in { animation: none }` inside `@media (prefers-reduced-motion: reduce)`; `animation: none` resets the whole shorthand including the new stagger delay, so reduced-motion users get immediate, non-animated rendering. No new reduced-motion code is needed — the plan only verifies this path.

Mechanics the executor must understand:

- `animation: … both` keeps blocks at `opacity: 0` until their delayed start; the outer `div.content-in` (200ms page fade) still runs concurrently — the two compose without conflict (one is a transition on the container, the other keyframed animations on children).
- The next-bill card's skeleton and resolved-content divs are **different elements**: the skeleton animates on page load (stagger 2), and the resolved card re-runs `.section-in` once when the fetch lands and swaps the element in — the faster 220ms now doubles as a calm skeleton→content bridge, consistent with the `.content-in` pattern from plan 007. In-page updates after that (none currently re-mount the card) do not replay it.
- The dashboard greeting at app/(family)/dashboard/page.tsx:570 also uses `.section-in` with no `--stagger` (defaults to 0). It picks up the faster 220ms / 10px / token easing automatically — intended: same entrance language, no behavior change (its greeting-swap `key` remount still animates).

## Steps

### 1. `app/globals.css` — retune the keyframe (line 172–177)

Change the rise from 12px to 10px:

```css
/* 5. Home sections: gentle staggered rise on page load */
@keyframes section-in {
  from {
    opacity: 0;
    translate: 0 10px;
  }
}
```

### 2. `app/globals.css` — retune `.section-in` and remove `.section-in-delay` (lines 179–185)

Replace both rules with one stagger-aware rule:

```css
.section-in {
  animation: section-in 220ms var(--ease-out) calc(var(--stagger, 0) * 70ms) both;
}
```

`.section-in-delay` has exactly one usage (home Peringatan card, replaced in step 6) — delete the rule. It is not referenced in the reduced-motion block, so removal is safe there.

### 3. `app/(mum)/page.tsx:112` — move the header's animation from the h1 to its wrapper

The greeting header should arrive as one block (greeting + tagline). Move `section-in` from the h1 (line 115) to the wrapper div and give it stagger index 0 via inline custom property, following the `--stagger` convention from app/(mum)/list/page.tsx:246:

```tsx
      <div
        className="section-in space-y-2 text-center"
        style={{ "--stagger": 0 } as React.CSSProperties}
      >
        <h1
          key={greeting ?? "default"}
          className="text-3xl font-bold tracking-tight text-teks sm:text-4xl"
        >
          {greeting ?? t("greeting_default")}
        </h1>
        <p className="text-base text-teks/80">{t("tagline")}</p>
      </div>
```

Leave the `key` on the h1 untouched. Note: the key previously re-triggered the entrance when the greeting text changed (hour boundary, e.g. "Selamat pagi" → "Selamat petang"); with the class on the wrapper the text now swaps in place without replaying the entrance — acceptable and arguably better, since a background hour change should not re-choreograph the page.

### 4. `app/(mum)/page.tsx:133` — Bil & Surat card, stagger 1

```tsx
        <section
          aria-labelledby="section-bills"
          className="section-in rounded-3xl bg-white p-5 shadow-sm ring-1 ring-biru/10"
          style={{ "--stagger": 1 } as React.CSSProperties}
        >
```

### 5. `app/(mum)/page.tsx:194-228` — next-bill card, stagger 2

Both branches get the same index so the skeleton (page load) and the resolved card (data arrival) occupy the same slot:

```tsx
          <div
            className="section-in min-h-[11rem] animate-pulse space-y-3 rounded-3xl bg-white/60 p-6 ring-1 ring-biru/10"
            style={{ "--stagger": 2 } as React.CSSProperties}
            aria-hidden="true"
          >
```

```tsx
          <div
            className="section-in flex min-h-[11rem] items-start gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-biru/10"
            style={{ "--stagger": 2 } as React.CSSProperties}
          >
```

### 6. `app/(mum)/page.tsx:230` — Peringatan card, stagger 3 (replaces `.section-in-delay`)

```tsx
        <section
          aria-labelledby="section-reminders"
          className="section-in rounded-3xl bg-biru-lembut/70 p-5 ring-1 ring-biru/20"
          style={{ "--stagger": 3 } as React.CSSProperties}
        >
```

## Boundaries

- Do NOT touch any other home-screen element: the Onboarding and InstallPrompt components, the camera button / voice / manual links, the Telegram block, the error banner, all BM/EN copy, and all layout structure stay exactly as-is. The only JSX changes are class placement and inline `--stagger` values on the four blocks.
- Do NOT add a new keyframe, class, or easing curve — retune `section-in` and reuse `var(--ease-out)`.
- Do NOT add or change anything in the `@media (prefers-reduced-motion: reduce)` block — `.section-in { animation: none }` already covers the stagger.
- Do NOT add `will-change` — `animation` with `opacity`/`translate` is already composited and short-lived.
- Do NOT extend the stagger below the Peringatan card (error banner, Telegram block) — those are conditional/secondary and must not wait on motion.
- Do NOT set stagger values on the dashboard's `.section-in` usage (app/(family)/dashboard/page.tsx:570); it inherits the retuned duration at index 0 as-is.
- If the code you find does not match the excerpts above (drift since commit `c4612a3`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): `npx.cmd next typegen` then `npx.cmd tsc --noEmit` — no errors (the `as React.CSSProperties` casts are required for custom properties).
- **Motion capture** (main tree, `npm run dev`), per the animate reference — capture once normally and once with reduced motion, same URL and region:

  ```sh
  .opencode/skills/impeccable/scripts/impeccable.cmd motion-capture http://localhost:3000 --region ".content-in" --out-dir .impeccable/review/motion/normal
  .opencode/skills/impeccable/scripts/impeccable.cmd motion-capture http://localhost:3000 --region ".content-in" --reduced-motion --out-dir .impeccable/review/motion/reduced
  ```

  Inspect both filmstrips: normal shows the four blocks rising in ~70ms steps, each settling within ~220ms, all settled by ~430ms; reduced shows all blocks fully rendered from the first frame with no fade or rise. A block appearing blank or the stagger missing means the inline `--stagger` landed on the wrong element.
- **Feel check** on a phone-width viewport: reload the home screen — blocks should arrive in reading order without the page feeling like it is still loading; navigate away and back to confirm the entrance replays only on fresh navigation; watch the next-bill card swap from skeleton to content (fetch resolves) and confirm it is a single calm rise, not a flash.
- **Done when**: tsc passes, both captures show the correct behavior, and no unrelated element on the home screen changed.
