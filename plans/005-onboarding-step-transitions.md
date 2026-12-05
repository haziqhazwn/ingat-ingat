# 005 — Animate onboarding step transitions

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `c12f259` (clean working tree)
- **Severity**: LOW
- **Category**: Missed opportunities (rare/first-run moment rendered flat)
- **Estimated scope**: 2 files, ~20 lines

## Problem

The first-run onboarding is the app's one allowed delight moment, and it currently swaps step content instantly: tapping "Next" blinks the icon, title, and paragraph to the next step with no bridge, and the full-screen overlay itself takes over the home page in a single frame.

Current code — `components/mum/Onboarding.tsx:68-97`:

```tsx
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-10 bg-krim px-6 py-10">
      <button
        type="button"
        onClick={finish}
        className="absolute right-4 top-4 rounded-xl px-4 py-3 text-sm font-semibold text-teks/80 underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
      >
        {t("onboarding_skip")}
      </button>

      <div className="flex items-center gap-2">
        {STEPS.map((_, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full ${
              index === step ? "bg-utama" : "bg-utama/30"
            }`}
          />
        ))}
      </div>

      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
          <Icon className="h-12 w-12" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl font-bold text-teks">{t(current.titleKey)}</h2>
          <p className="text-xl text-teks/70">{t(current.textKey)}</p>
        </div>
      </div>
```

Frequency: **rare / first-time** — onboarding shows once per device (localStorage `ingat:onboarding-done`). This is the only tier where any delight is allowed, and even here the motion stays restrained: 250ms, 0.5rem slide.

Purpose of the animation: **preventing a jarring change** (content teleporting between steps) and **explanation** — sliding from the right (the reading direction for both bm and en) teaches "there is more ahead", which matters for a 50s non-tech-savvy first-time user. The overlay fade-in prevents the takeover flash when the component mounts after the localStorage check resolves.

## Target

- **Overlay**: reuse the existing `paid-overlay` class — opacity 0 → 1, **200ms `ease-out`** (`app/globals.css:64-66`), already reduced-motion-safe. Zero new CSS; matches every other modal entrance in the app.
- **Step swap**: key the content block on `step` and animate it with a new `step-in` keyframe — `opacity: 0`, `transform: translateX(0.5rem)` → settled, **250ms** `cubic-bezier(0.16, 1, 0.3, 1)` (repo curve). The key change remounts the subtree, which replays the animation on every "Next".
- **Dots**: `transition-colors duration-200` so the active dot crossfades (color change, no movement).

Exit (Done/Skip) stays instant — when she's finished, the app should appear immediately. One entrance per container: no stagger between icon, title, and text.

## Repo conventions to follow

- Keyframes grouped near the top of `app/globals.css` (lines 26-62), class rules after them (64-82), one reduced-motion block at the bottom (104-128). Follow the grouping.
- Animation shorthands spell out the curve explicitly, exactly like `.paid-panel` at `app/globals.css:68-70`.
- Class-reuse exemplar — prepend the animation class as the first className token; see `app/(family)/dashboard/page.tsx:886`.

## Steps

### 1. New keyframe — `app/globals.css`, insert after the `paid-card-in` keyframe block (after line 62, before `.paid-overlay`):

```css
@keyframes step-in {
  from {
    opacity: 0;
    transform: translateX(0.5rem);
  }
}
```

### 2. New class rule — `app/globals.css`, insert after `.paid-card-in` (after line 82, before `.toast`):

```css
.step-swap {
  animation: step-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
}
```

### 3. Reduced motion — `app/globals.css:104-111`, add `.step-swap` to the existing selector list:

```css
  .paid-overlay,
  .paid-panel,
  .paid-check,
  .paid-check-mark path,
  .paid-card-in,
  .step-swap {
    animation: none;
  }
```

(`.paid-overlay` is already in the list — the reused overlay class needs no change. The dots' `transition-colors` stays under reduced motion: color-only feedback with no movement is kept by design.)

### 4. Overlay class — `components/mum/Onboarding.tsx:69`:

```tsx
    <div className="paid-overlay fixed inset-0 z-40 flex flex-col items-center justify-center gap-10 bg-krim px-6 py-10">
```

### 5. Keyed content block — `components/mum/Onboarding.tsx:89`, add `key={step}` and the `step-swap` class to the existing div:

```tsx
      <div
        key={step}
        className="step-swap flex flex-col items-center gap-6 text-center"
      >
```

The `key={step}` is what replays the animation: React unmounts the old subtree and mounts a new one whenever the key changes, so each "Next" gets a fresh entrance. Dots, buttons, and skip link are outside this div and stay put.

### 6. Dots — `components/mum/Onboarding.tsx:80-86`:

```tsx
          <span
            key={index}
            className={`h-3 w-3 rounded-full transition-colors duration-200 ${
              index === step ? "bg-utama" : "bg-utama/30"
            }`}
          />
```

## Boundaries

- Do NOT animate the exit — Done/Skip dismisses instantly and unmounts the whole overlay (`setDismissed(true)` / localStorage write); deferred unmount is out of scope.
- Do NOT stagger icon/title/text — one entrance per container, 250ms total.
- Do NOT touch the Next/Done buttons (already have press feedback) or the skip link.
- Do NOT reverse the slide direction or add a slide on back — there is no back navigation.
- Do NOT add new dependencies or JS beyond the `key={step}` attribute.
- If the code you find does not match the excerpts above (drift since commit `c12f259`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): `npx.cmd next typegen` then `npx.cmd tsc --noEmit` — no errors. A full `npm.cmd run build` in a junctioned worktree fails with `Could not find the Next.js package` — environmental, not a plan failure.
- **Feel check** (main tree, `npm run dev`): onboarding only shows when localStorage lacks the flag — in DevTools console run `localStorage.removeItem("ingat:onboarding-done")` then reload the home page. Confirm:
  - The overlay fades in over ~200ms instead of flashing over the page.
  - Tapping "Next" twice: icon, title, and paragraph slide in together from the right in ~250ms, starting fast and decelerating; dots crossfade; the buttons and dots do not move.
  - Tapping "Selesai/Skip" (Done/Skip): the overlay vanishes instantly and the home page is immediately usable.
  - DevTools → Animations panel at 10%: opacity and translateX run together on one curve, no overshoot.
  - DevTools → Rendering → `prefers-reduced-motion: reduce`: steps swap instantly (no slide), overlay appears instantly; buttons still respond.
  - Re-run onboarding a second time after clearing the flag — animations must not double-fire or stack (key remount guarantees a clean replay).
- **Done when**: each step change reads as one deliberate 250ms gesture, the first mount fades in, dismissal is instant, and tsc passes.
