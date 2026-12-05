# 002 — Animate confirm dialog entrances on the family dashboard

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `471460c`
- **Severity**: MEDIUM
- **Category**: Cohesion & tokens (one system, three dialogs)
- **Estimated scope**: 1 file, 4 line edits, zero new CSS

## Problem

The family dashboard has three modal dialogs. One — `PaidSuccessDialog` — already animates in beautifully using the `paid-overlay` / `paid-panel` classes defined in `app/globals.css`. The other two pop onto the screen instantly, right next to it:

`app/(family)/dashboard/page.tsx:755-765` — `PaidConfirmDialog` (shown when a sibling taps "Pay for Mak"):

```tsx
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-confirm-title"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
```

`app/(family)/dashboard/page.tsx:814-824` — `ConfirmDialog` (shown when deleting a bill or its photo) has the identical two elements:

```tsx
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
```

Purpose of the animation: **preventing a jarring change** (a dialog blinking into existence) and **cohesion** (all three dialogs sharing one entrance language). Frequency: occasional — standard animation is appropriate.

The fix is to apply the existing animation classes to these two dialogs. No new CSS is written; the classes already exist and are already reduced-motion-safe.

## Target

Each dialog's overlay gets `paid-overlay` and its panel gets `paid-panel`:

- Overlay: `paid-overlay-in` — opacity 0 → 1, **200ms `ease-out`** (`app/globals.css:57-59`)
- Panel: `paid-panel-in` — `opacity: 0`, `scale(0.96)`, `translateY(0.5rem)` → settled, **300ms `cubic-bezier(0.16, 1, 0.3, 1)`** (`app/globals.css:61-63`)

Both durations are inside the modal exception (200–500ms). Modals are exempt from origin rules — they appear centered; `transform-origin: center` is correct.

## Repo conventions to follow

- Motion classes live in `app/globals.css`; the reduced-motion block there (`app/globals.css:93-99`) already sets `animation: none` for `.paid-overlay` and `.paid-panel` — nothing to add.
- Exemplar to imitate — `PaidSuccessDialog` in the same file, `app/(family)/dashboard/page.tsx:886-894`, which already does exactly this:

  ```tsx
    <div
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      ...
    >
      <div
        className="paid-panel w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
  ```

  Note the pattern: the animation class is prepended to the existing className, first token, before the layout utilities.

## Steps

### 1. `app/(family)/dashboard/page.tsx:756` (PaidConfirmDialog overlay)

```tsx
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
```

### 2. `app/(family)/dashboard/page.tsx:763` (PaidConfirmDialog panel)

```tsx
        className="paid-panel w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
```

### 3. `app/(family)/dashboard/page.tsx:815` (ConfirmDialog overlay)

```tsx
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
```

### 4. `app/(family)/dashboard/page.tsx:822` (ConfirmDialog panel)

```tsx
        className="paid-panel w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
```

No other changes. Do not touch `PaidSuccessDialog` (lines 886-894) — it already has these classes. Do not touch `app/globals.css`.

## Boundaries

- Do NOT rename the `paid-*` classes to something generic. The names are legacy-paid-specific but renaming is a refactor outside motion scope — leave them.
- Do NOT add exit animations. All three dialogs (including the exemplar `PaidSuccessDialog`) unmount instantly on cancel/close; that is the established behavior and a CSS-only exit would require deferring unmount in JS, which is out of scope.
- Do NOT add new CSS, new dependencies, or changes to any other component.
- If the code you find does not match the excerpts above (drift since commit `471460c`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): run `npx.cmd next typegen` first (generates `.next/types`), then `npx.cmd tsc --noEmit` — no errors. A full `npm.cmd run build` in a junctioned worktree fails with `Could not find the Next.js package` — that failure is environmental (Turbopack refuses packages outside the worktree root) and also occurs at the base commit; it is not a plan failure.
- **Feel check** (main tree, `npm run dev`, log in as a family member on `/dashboard`):
  - Tap the trash icon on any bill card → the ConfirmDialog fades in over 200ms while the panel settles from 96% scale — it must not blink into existence.
  - Tap "Pay for Mak" on any unpaid bill → the PaidConfirmDialog enters with the identical motion.
  - Complete a mark-paid → the PaidSuccessDialog enters exactly as before (regression check — the exemplar is untouched).
  - All three dialogs must be indistinguishable in entrance timing and curve.
  - Escape / tap-outside / Cancel still dismiss instantly (no behavior change).
  - DevTools → Rendering panel → emulate `prefers-reduced-motion: reduce`: all dialogs appear instantly (existing `animation: none` handling).
- **Done when**: all three dialogs share one entrance, build/tsc pass, and no markup, logic, or exit behavior changed.
