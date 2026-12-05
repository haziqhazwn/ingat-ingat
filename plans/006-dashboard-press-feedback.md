# 006 — Press feedback on dashboard buttons

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `6ea64d3` (clean working tree)
- **Severity**: LOW
- **Category**: Cohesion (one press language across both halves of the app)
- **Estimated scope**: 1 file, 6 className edits, zero new CSS

## Problem

Every primary button in mum's half of the app presses down when tapped — `components/Button.tsx:11` and the home/list page buttons all carry `transition duration-150 ... active:scale-[0.97]`. The family dashboard's own buttons don't: they only animate their background color, so under the thumb the dashboard feels stiffer than the rest of the app.

Current code — `app/(family)/dashboard/page.tsx:1278` (`ActionButton`, used for "Pay for Mak" / "Remind" / "Edit" on every bill card):

```tsx
      className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-colors focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60 ${tones[tone]}`}
```

Same pattern (no press scale) on five dialog buttons:

`app/(family)/dashboard/page.tsx:777` (PaidConfirmDialog — confirm):

```tsx
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-hijau-tua text-lg font-bold text-white shadow-md transition-colors hover:bg-hijau-tua/90 disabled:opacity-60"
```

`app/(family)/dashboard/page.tsx:786` (PaidConfirmDialog — cancel):

```tsx
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition-colors hover:bg-krim disabled:opacity-60"
```

`app/(family)/dashboard/page.tsx:834` (ConfirmDialog — delete confirm):

```tsx
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-red-600 text-lg font-bold text-white shadow-md transition-colors hover:bg-red-500 disabled:opacity-60"
```

`app/(family)/dashboard/page.tsx:843` (ConfirmDialog — cancel):

```tsx
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition-colors hover:bg-krim disabled:opacity-60"
```

`app/(family)/dashboard/page.tsx:940` (PaidSuccessDialog — close):

```tsx
          className="mt-6 h-12 w-full rounded-2xl bg-biru-tua text-lg font-bold text-white shadow-md transition-colors hover:bg-biru/80"
```

Purpose of the animation: **feedback** — confirming the interface heard the tap. Frequency: tens of times/day, which is the near-imperceptible tier — `scale(0.97)` at 150ms is exactly the subtlety that tier allows (the floor of the 0.95–0.98 range). This is a consistency fix, not new motion design.

## Target

Each button: `transition-colors` → `transition duration-150`, and gains `active:scale-[0.97]`. Tailwind's `transition` (unlike `transition-colors`) includes `transform` and `opacity`, so the press scale and the `disabled:opacity-60` state both animate. This is byte-for-byte the established pattern.

## Repo conventions to follow

Exemplar — `components/Button.tsx:11`, the base style every other button in the app already uses:

```tsx
const baseStyles =
  "inline-flex items-center justify-center gap-3 rounded-2xl font-bold transition duration-150 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
```

Copy its motion tokens exactly: `transition duration-150` + `active:scale-[0.97]`. Do not invent different values.

## Steps

In `app/(family)/dashboard/page.tsx`, make exactly these six edits (order: `transition duration-150` where `transition-colors` was, and add `active:scale-[0.97]` after `disabled:opacity-60` — matching the exemplar's position of `active:` after the focus-ring utilities; for line 940, which has no `disabled:` class, add it at the end of the className):

### 1. Line 1278 (ActionButton)

```tsx
      className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition duration-150 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60 active:scale-[0.97] ${tones[tone]}`}
```

### 2. Line 777 (PaidConfirmDialog — confirm)

```tsx
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-hijau-tua text-lg font-bold text-white shadow-md transition duration-150 hover:bg-hijau-tua/90 disabled:opacity-60 active:scale-[0.97]"
```

### 3. Line 786 (PaidConfirmDialog — cancel)

```tsx
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition duration-150 hover:bg-krim disabled:opacity-60 active:scale-[0.97]"
```

### 4. Line 834 (ConfirmDialog — delete confirm)

```tsx
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-red-600 text-lg font-bold text-white shadow-md transition duration-150 hover:bg-red-500 disabled:opacity-60 active:scale-[0.97]"
```

### 5. Line 843 (ConfirmDialog — cancel)

```tsx
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition duration-150 hover:bg-krim disabled:opacity-60 active:scale-[0.97]"
```

### 6. Line 940 (PaidSuccessDialog — close)

```tsx
          className="mt-6 h-12 w-full rounded-2xl bg-biru-tua text-lg font-bold text-white shadow-md transition duration-150 hover:bg-biru/80 active:scale-[0.97]"
```

No other changes. No CSS is added — this plan touches zero CSS files.

## Boundaries

- Do NOT touch `components/Button.tsx` — it is the exemplar and already correct.
- Do NOT touch the edit-form buttons (`app/(family)/dashboard/page.tsx:1170-1195`) — editing a bill is occasional, not tens/day; leave them as `transition-colors`.
- Do NOT touch the remaining small `transition-colors` buttons (refresh `:560`, error-retry `:618`, delete icon `:1041`) — icon-only and occasional, out of scope.
- Do NOT add hover transforms — only hover color classes already present, which stay.
- Do NOT change durations or scale values — 150ms / 0.97 are the app's established press tokens.
- If the code you find does not match the excerpts above (drift since commit `6ea64d3`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): `npx.cmd next typegen` then `npx.cmd tsc --noEmit` — no errors. A full build in a junctioned worktree fails with `Could not find the Next.js package` — environmental, not a plan failure.
- **Feel check** (main tree, `npm run dev`, log in on `/dashboard`, ideally touch device or DevTools device emulation):
  - Press and hold "Pay for Mak" or "Edit" on a bill card → the button visibly shrinks ~3% while pressed and springs back on release. Release must feel immediate, not sluggish.
  - Open the delete confirm dialog → press and hold the red confirm button → same press-down. Same for cancel and the success dialog's close button.
  - Compare against any button on mum's pages (`/`, `/list`) — press feel must now be indistinguishable.
  - Tap a disabled (busy) button → no scale, no pointer feedback — unchanged.
- **Done when**: dashboard presses match the rest of the app, tsc passes, and no hover, duration, or scale values were invented.
