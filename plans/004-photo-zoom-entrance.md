# 004 — Animate the photo zoom modal entrance

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `c12f259` (clean working tree)
- **Severity**: MEDIUM
- **Category**: Missed opportunities (spatially-connected UI with no motion)
- **Estimated scope**: 2 files, ~20 lines

## Problem

On the result page, tapping the bill photo slams a full-black overlay with the image teleported into it — no fade, no transition. The same interaction in a native app feels like the photo *grew* into view.

Current code — `components/mum/ResultView.tsx:494-516`:

```tsx
      {photoZoom && photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("photo_alt")}
          onClick={() => setPhotoZoom(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setPhotoZoom(false)}
            aria-label={t("close_photo")}
            className={`absolute right-4 top-4 flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/90 text-teks shadow-md transition duration-150 active:scale-[0.97] ${FOCUS_RING}`}
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
          <img
            src={photo}
            alt={t("photo_alt")}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
```

Purpose of the animation: **preventing a jarring change** (an image teleporting onto a black screen) and **spatial consistency** with the app's other modals (all three family-dashboard dialogs already enter via `paid-overlay`/`paid-panel`, plans 001-002). Frequency: occasional — mum taps the photo whenever she wants to check the bill against the original letter. Standard animation is appropriate.

## Target

- **Overlay**: reuse the existing `paid-overlay` class — opacity 0 → 1, **200ms `ease-out`** (`app/globals.css:64-66`), already reduced-motion-safe. Zero new CSS. This matches every other dialog in the app.
- **Image**: a new `zoom-in` keyframe — `opacity: 0`, `scale(0.92)` → settled, **250ms** `cubic-bezier(0.16, 1, 0.3, 1)` (the repo's curve, matching `.paid-panel`). The image is a centered modal, so scaling from center is correct (modals are exempt from trigger-origin rules). Never `scale(0)` — 0.92 + fade reads as "the photo was here and settled", not "it appeared from nothing".

Exit stays instant (tap or Escape unmounts immediately) — closing a fullscreen photo should get out of the way, and a CSS-only exit would need deferred unmounting in JS, out of scope.

## Repo conventions to follow

- Keyframes grouped near the top of `app/globals.css` (lines 26-62), class rules after them (64-82), one reduced-motion block at the bottom (104-128). Follow the grouping.
- Animation shorthands spell out the curve explicitly (`cubic-bezier(0.16, 1, 0.3, 1)`), exactly like `.paid-panel` at `app/globals.css:68-70`.
- Class-reuse exemplar — the family dialogs prepend the animation class as the first className token; see `app/(family)/dashboard/page.tsx:886` (`className="paid-overlay fixed inset-0 z-50 ..."`).

## Steps

### 1. New keyframe — `app/globals.css`, insert after the `paid-card-in` keyframe block (after line 62, before `.paid-overlay`):

```css
@keyframes zoom-in {
  from {
    opacity: 0;
    transform: scale(0.92);
  }
}
```

### 2. New class rule — `app/globals.css`, insert after `.paid-card-in` (after line 82, before `.toast`):

```css
.zoom-image {
  animation: zoom-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
}
```

### 3. Reduced motion — `app/globals.css:104-111`, add `.zoom-image` to the existing selector list:

```css
  .paid-overlay,
  .paid-panel,
  .paid-check,
  .paid-check-mark path,
  .paid-card-in,
  .zoom-image {
    animation: none;
  }
```

(`.paid-overlay` is already in the list — the reused overlay class needs no change.)

### 4. Overlay class — `components/mum/ResultView.tsx:500`:

```tsx
          className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
```

### 5. Image class — `components/mum/ResultView.tsx:510-514`:

```tsx
          <img
            src={photo}
            alt={t("photo_alt")}
            className="zoom-image max-h-full max-w-full object-contain"
          />
```

Nothing else in the block changes — the close button, `aria` attributes, Escape handling (`components/mum/ResultView.tsx:91-98`), and the `photoZoom` state logic are untouched.

## Boundaries

- Do NOT touch the zoom trigger thumbnail (`components/mum/ResultView.tsx:223-245`) — it already has press feedback (`active:scale-[0.98]`).
- Do NOT animate the close button, the exit, or the underlying page.
- Do NOT rename the `paid-*` classes; reuse is the established pattern.
- Do NOT add new dependencies or JS.
- If the code you find does not match the excerpts above (drift since commit `c12f259`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): `npx.cmd next typegen` then `npx.cmd tsc --noEmit` — no errors. A full `npm.cmd run build` in a junctioned worktree fails with `Could not find the Next.js package` — environmental, not a plan failure.
- **Feel check** (main tree, `npm run dev`): photograph or voice-add a bill, land on the result page, tap the photo → the black overlay fades in over 200ms while the image settles from 92% scale in 250ms. In the DevTools Animations panel at 10% speed: fade and scale run together on one curve, no overshoot. Tap the photo / press Escape → instant dismissal, no exit animation. DevTools → Rendering → `prefers-reduced-motion: reduce`: overlay and image appear instantly.
- **Done when**: the zoom feels like the photo settles into view (not a slam), the exit is still instant, and tsc passes.
