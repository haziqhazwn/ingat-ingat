# 001 — Animate toast enter and exit

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `471460c`
- **Severity**: MEDIUM
- **Category**: Missed opportunities (state change that teleports)
- **Estimated scope**: 2 files, ~55 lines

## Problem

Toasts are the sole feedback channel for every action in this app (mark paid, remind sent, edit saved, every error). They currently appear instantly on mount and vanish instantly on removal — the user gets no motion cue at the bottom edge of the screen, and for the primary user (a woman in her 50s, not tech-savvy, on Android) an instantly-vanishing toast is easy to miss entirely.

Current code — `components/Toast.tsx:58` (insertion and instant removal on timeout):

```tsx
      const id = counterRef.current + 1;
      counterRef = id;
      setToasts((prev) => [...prev, { id, message, type, action }]);

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
      }, durationMs);
```

`components/Toast.tsx:67` (instant removal on dismiss):

```tsx
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);
```

`components/Toast.tsx:79` (rendered toast — no transition classes):

```tsx
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-5 py-3 text-base font-semibold shadow-lg ${
```

Toasts sit in a fixed bottom-anchored column (`components/Toast.tsx:74-77`). Nothing in `app/globals.css` defines toast motion.

Purpose of the animation: **preventing a jarring change** (content appearing/vanishing with no bridge) and **spatial consistency** (the toast enters and exits the same bottom edge it lives on). Frequency: occasional — standard animation is appropriate.

## Target

- **Enter** (pure CSS, no JS): `opacity: 0` + `translate: 0 0.75rem` → settled, **250ms** `var(--ease-out)`, via `@starting-style` on the toast element.
- **Exit**: add a `.toast-leaving` class, animate to `opacity: 0` + `translate: 0 0.5rem` (same bottom edge), **180ms** `var(--ease-out)`, with `pointer-events: none` so a dying toast can't be tapped; remove the element from state after **180ms**.
- **Reduced motion**: keep the opacity fade (feedback must survive), drop all movement, 150ms.
- Toasts are the documented duration exception (under 300ms here anyway); exits are faster than entrances so the toast leaves before the user finishes reading.

Uses CSS **transitions** (not keyframes) so rapidly-stacked toasts retarget smoothly — keyframes would restart from zero on re-render.

## Repo conventions to follow

- All motion CSS lives in `app/globals.css` after the `body` rule, with a single `@media (prefers-reduced-motion: reduce)` block at the bottom of the file (`app/globals.css:72-78`). Extend that block; do not add a second one.
- The app's deceleration curve is already `cubic-bezier(0.16, 1, 0.3, 1)` — used by `.paid-panel` (`app/globals.css:61`). Promote it to a token instead of hand-typing it again. Design tokens live in the `@theme` block (`app/globals.css:3-13`); Tailwind v4 emits `@theme` values as real CSS custom properties, so `var(--ease-out)` resolves in plain CSS. Defining `--ease-out` also upgrades Tailwind's `ease-out` utility to the app curve — the `ease-out` *class* is used nowhere in the repo (verified), and the two `ease-out` keywords already in `globals.css` are CSS keywords, unaffected.
- Exemplar to imitate — `.paid-panel` entrance (`app/globals.css:60-62`):

  ```css
  .paid-panel {
    animation: paid-panel-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  ```

## Steps

### 1. Add the easing token — `app/globals.css:3` (`@theme` block)

```css
@theme {
  --color-krim: #fbf7ef;
  --color-biru: #5fa8c9;
  --color-biru-lembut: #e3f1f8;
  --color-biru-tua: #2d6a85;
  --color-hijau: #6fae7c;
  --color-hijau-lembut: #e7f4ea;
  --color-hijau-tua: #357a45;
  --color-utama: #4a9bb8;
  --color-teks: #3d4f58;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}
```

(Only the last line is new.)

### 2. Add toast motion — `app/globals.css`, insert after the `.paid-check-mark path` rule (line 70) and **before** the reduced-motion media query:

```css
.toast {
  transition:
    opacity 250ms var(--ease-out),
    translate 250ms var(--ease-out);
}

@starting-style {
  .toast {
    opacity: 0;
    translate: 0 0.75rem;
  }
}

.toast-leaving {
  opacity: 0;
  translate: 0 0.5rem;
  pointer-events: none;
  transition-duration: 180ms;
}
```

Note: `pointer-events: none` in `.toast-leaving` intentionally overrides the `pointer-events-auto` Tailwind class — unlayered CSS beats Tailwind's `@layer utilities` in the cascade, so this works as written.

### 3. Extend the reduced-motion block — `app/globals.css:72`, so the final block reads:

```css
@media (prefers-reduced-motion: reduce) {
  .paid-overlay,
  .paid-panel,
  .paid-check,
  .paid-check-mark path {
    animation: none;
  }

  .toast {
    transition: opacity 150ms var(--ease-out);
  }

  @starting-style {
    .toast {
      opacity: 0;
      translate: 0;
    }
  }

  .toast-leaving {
    translate: 0;
    transition-duration: 150ms;
  }
}
```

The `translate: 0` resets are required: without them, the base `@starting-style` (which sets `translate: 0 0.75rem`) still applies under reduced motion, since the reduced-motion rule only overrides conflicting properties when explicitly restated.

### 4. Defer removal — `components/Toast.tsx`

Add a module constant above the component (near line 44, after the type definitions):

```tsx
const TOAST_EXIT_MS = 180;
```

Add state + guard ref inside `ToastProvider` (after `const counterRef = useRef(0);`, line 47):

```tsx
  const [leavingIds, setLeavingIds] = useState<number[]>([]);
  const leavingRef = useRef<Set<number>>(new Set());
```

Add `removeToast` (before `showToast`):

```tsx
  const removeToast = useCallback((id: number) => {
    if (leavingRef.current.has(id)) return;
    leavingRef.current.add(id);
    setLeavingIds((prev) => [...prev, id]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, TOAST_EXIT_MS);
  }, []);
```

The ref guard prevents a double timeout when the auto-dismiss fires and the user taps the toast's action button in the same instant (both paths would otherwise call removal twice).

Replace the timeout body inside `showToast` (line 60-62) — call the deferred removal instead of filtering directly:

```tsx
      window.setTimeout(() => {
        removeToast(id);
      }, durationMs);
```

(`showToast`'s dependency array becomes `[removeToast]`.)

Replace `dismissToast` (line 67-69):

```tsx
  const dismissToast = useCallback(
    (id: number) => {
      removeToast(id);
    },
    [removeToast]
  );
```

### 5. Apply the classes — `components/Toast.tsx:79` (rendered toast element)

```tsx
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast ${
              leavingIds.includes(toast.id) ? "toast-leaving" : ""
            } pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-5 py-3 text-base font-semibold shadow-lg ${
```

The rest of the element (line 82 onward) is unchanged. The `aria-live="polite"` container (line 75) is unchanged — screen readers announce on insertion regardless of the animation.

## Boundaries

- Do NOT touch any component other than `components/Toast.tsx`, and within it only the removal logic and the rendered element's className. Do not restyle the toast.
- Do NOT animate the container, the stacking collapse when a toast unmounts, or the action button.
- Do NOT add new dependencies.
- Do NOT rename the existing `dismissToast` export usage — it stays API-compatible.
- The exit duration in JS (`TOAST_EXIT_MS = 180`) must match the CSS `transition-duration: 180ms` in `.toast-leaving`. If either changes, change both.
- If the code you find does not match the excerpts above (drift since commit `471460c`), STOP and report instead of improvising.

## Verification

- **Mechanical**: `npm run build` — compiles with no type or lint errors. Then `npm run dev` for the feel checks.
- **Feel check** (run on `/list`, the easiest trigger):
  - Mark a bill as paid → the toast rises from the bottom edge and settles in ~250ms. It must start fast and decelerate — if it eases in (slow start), the token is not applied.
  - Tap "Undo" on the toast → it fades and sinks back down the same edge in ~180ms, then is removed. No blink-out.
  - Fire two toasts in quick succession (mark paid, then immediately undo from the first toast's action) → the first toast's animation never restarts; both animate independently.
  - Chrome DevTools → Animations panel, set playback to 10%: enter shows opacity and translate running together on the same curve; no overshoot past the resting position.
  - DevTools → Rendering panel → emulate `prefers-reduced-motion: reduce`: toasts fade in/out with no vertical movement, and the toast is still clearly visible (feedback preserved).
  - `aria-live` still announces (VoiceOver/TalkBack behavior unchanged — nothing in the DOM structure changed).
  - Known degradation: `@starting-style` requires Chrome/WebView 117+ (Oct 2023). On older WebViews the toast appears at its final position with no enter animation and exits via the transition (class change) — acceptable; do not add a JS fallback.
- **Done when**: enter and exit both animate in normal mode, fade-only under reduced motion, build passes, and rapid double-triggering causes no double-removal or restart (verify via the guard: tap the action button at the same moment the 7s `marked_paid_toast` timeout would fire).
