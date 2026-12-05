# 007 — Fade in content when the skeleton resolves

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `6ea64d3` (clean working tree)
- **Severity**: LOW
- **Category**: Missed opportunities (state change that teleports)
- **Estimated scope**: 3 files, ~15 lines

## Problem

Both list surfaces show a pulsing skeleton while data loads, then the real content **snaps in fully-formed in a single frame**. The skeleton's steady pulse followed by an instant hard swap reads as a flash.

Current code — `app/(mum)/list/page.tsx:177-191` (mum's bill list):

```tsx
      {items === null ? (
        <SkeletonList rows={3} buttonPlaceholder />
      ) : groups.length === 0 ? (
        <div className="rounded-3xl bg-hijau-lembut p-6 text-center">
          <p className="text-2xl font-bold text-teks">{t("no_bills_at_all")}</p>
        </div>
      ) : (
        <>
          {!hasOverdue && (
            <p className="rounded-2xl bg-hijau-lembut px-5 py-4 text-lg font-semibold text-hijau-tua ring-1 ring-hijau/30">
              {t("no_overdue_note")}
            </p>
          )}

          <div className="space-y-10">
```

Current code — `app/(family)/dashboard/page.tsx:630-645` (family dashboard):

```tsx
      ) : sections.length === 0 ? (
        summary.items.length === 0 && (
          <div className="rounded-2xl border-2 border-biru/30 bg-white p-6 text-center shadow-sm">
```

```tsx
      ) : (
        <div className="space-y-8">
```

Purpose of the animation: **preventing a jarring change** — bridging skeleton → content with a brief fade. Frequency: once per page load, never re-triggered by in-page updates, so even though these pages are visited often, the motion is near-imperceptible-tier by construction (200ms, opacity only, once).

## Target

A single new CSS class `.content-in` — a **200ms opacity-only fade** on element insertion via `@starting-style`, applied to the containers that replace the skeleton. Pure opacity: no movement, no layout, GPU-composited.

Mechanics the executor must understand:

- `@starting-style` fires **once, when the element is inserted into the DOM**. These containers mount exactly when the fetch resolves (`items`/`summary` flips from `null`), so the fade plays at the skeleton→content swap.
- The containers stay mounted across later state updates (marking paid, editing, refreshing) — React re-renders don't re-insert them, so the fade **never replays** on in-page updates. Only a full page load / navigation replays it.
- Elements without the class are unaffected; older browsers without `@starting-style` (Chrome < 117) simply show content instantly — graceful degradation.

**Reduced motion: no override needed, by design.** The transition animates opacity only — there is no movement to drop, and an opacity fade is comprehension-aiding feedback that reduced-motion guidance says to keep. (Contrast with the toast, which drops its translate under reduced motion because it *has* movement.)

## Repo conventions to follow

- Transition-based rules (`@starting-style` + `transition`) live after the keyframe/class section in `app/globals.css` — the `.toast` block (lines 84-102) is the direct exemplar:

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
  ```

  Place the new rule right after `.toast-leaving` (line 102) and before the `@media (prefers-reduced-motion: reduce)` block (line 104), extending the same pattern with the same `--ease-out` token.

## Steps

### 1. New rule — `app/globals.css`, insert after the `.toast-leaving` block (after line 102, before the reduced-motion media query):

```css
.content-in {
  transition: opacity 200ms var(--ease-out);
}

@starting-style {
  .content-in {
    opacity: 0;
  }
}
```

### 2. `app/(mum)/list/page.tsx:180` (empty state — replaces the skeleton when there are no bills):

```tsx
        <div className="content-in rounded-3xl bg-hijau-lembut p-6 text-center">
```

### 3. `app/(mum)/list/page.tsx:186` (no-overdue note — mounts in the same render as the list, fades in sync):

```tsx
            <p className="content-in rounded-2xl bg-hijau-lembut px-5 py-4 text-lg font-semibold text-hijau-tua ring-1 ring-hijau/30">
```

### 4. `app/(mum)/list/page.tsx:191` (the groups container — the main skeleton→content swap):

```tsx
          <div className="content-in space-y-10">
```

### 5. `app/(family)/dashboard/page.tsx:632` (empty state):

```tsx
          <div className="content-in rounded-2xl border-2 border-biru/30 bg-white p-6 text-center shadow-sm">
```

### 6. `app/(family)/dashboard/page.tsx:645` (sections container):

```tsx
        <div className="content-in space-y-8">
```

## Boundaries

- Do NOT add the class to the skeleton (`SkeletonList`) — the pulse is already correct.
- Do NOT stagger the cards or animate them individually — one fade per container; a stagger on a frequently-visited list would make data feel slow to arrive.
- Do NOT add the class to the stats pill bar (`app/(family)/dashboard/page.tsx:529`) or the Telegram card (`:571`) — they have no skeleton counterpart, so there is no swap to bridge.
- Do NOT add a reduced-motion override — see Target; opacity-only is kept by design.
- Do NOT touch the sticky section headers or card internals.
- If the code you find does not match the excerpts above (drift since commit `6ea64d3`), STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): `npx.cmd next typegen` then `npx.cmd tsc --noEmit` — no errors. A full build in a junctioned worktree fails with `Could not find the Next.js package` — environmental, not a plan failure.
- **Feel check** (main tree, `npm run dev`, DevTools → Network → throttling "Slow 3G" so the skeleton is visible for a second or two):
  - Load `/list` → skeleton pulses → when data lands, the sections fade in over ~200ms instead of snapping. Same on `/dashboard` (log in first).
  - **Critical check**: mark a bill paid on `/list` → the list re-renders with NO fade replay (container stays mounted). Also tap the dashboard refresh button → sections re-render with no fade replay. A fade here means the class landed on the wrong element or a remount is happening.
  - Navigate away and back to `/list` → the fade plays again (fresh mount — correct).
  - DevTools → Rendering → `prefers-reduced-motion: reduce` → the fade still plays (opacity-only, no movement — intended).
- **Done when**: the skeleton resolves with one soft fade per page load, never on in-page updates, and tsc passes.
