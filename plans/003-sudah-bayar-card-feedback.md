# 003 — Make "Sudah bayar" feel satisfying on mum's list

- **Status**: DONE (executed, reviewed, applied to working tree; `next build` passes)
- **Commit**: `471460c` (working tree already includes plan 001's toast changes — the excerpts below match the current files)
- **Severity**: MEDIUM
- **Category**: Missed opportunities (rare, high-emotion moment rendered flat)
- **Estimated scope**: 2 files, ~35 lines

## Problem

Marking a bill as paid is the highest-emotion moment in mum's app — bill done, relief. Today it feels like nothing happened to the card itself: the instant the PATCH succeeds, the item's card teleports from the "Belum bayar" / "Lewat" section into the "Sudah" section at the bottom, fully recolored, with the big green button gone. No motion, no haptic. Only the toast (animated separately, plan 001) acknowledges it.

Current code — `app/(mum)/list/page.tsx:120-136`:

```tsx
  async function markAsPaid(item: Item) {
    setMarkingId(item.id);
    try {
      const ok = await patchItemStatus(item, "sudah_bayar");
      if (!ok) return;
      showToast(t("marked_paid_toast"), "success", 7000, {
        label: t("undo"),
        onClick: () => {
          void undoMarkPaid(item);
        },
      });
    } catch (error) {
      showToast(getErrorMessage(error, t("mark_paid_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }
```

Current card markup — `app/(mum)/list/page.tsx:228-237`:

```tsx
                      <li
                        key={item.id}
                        className={`rounded-2xl border-2 p-6 shadow-sm ${
                          isPaid
                            ? "border-hijau/30 bg-hijau-lembut/60 opacity-80"
                            : isLewat
                              ? "border-red-300 bg-red-50"
                              : "border-biru/30 bg-white"
                        }`}
                      >
```

Current badge markup — `app/(mum)/list/page.tsx:278-282`:

```tsx
                              <span
                                className={`rounded-full px-3 py-0.5 text-base font-bold ${badgeClass}`}
                              >
                                {badgeText}
                              </span>
```

**Critical structural fact:** the `groups` memo (`app/(mum)/list/page.tsx:65-92`) re-sorts items between three `<ul>` lists by status. When an item becomes paid it moves to a *different parent element*, so React **unmounts and remounts the `<li>`**. Consequences the executor must understand:

- A `transition-colors` on the `<li>` would be dead code — the fresh node mounts with its final classes, and CSS transitions never run on mount.
- An *animation* on the remounted card **will** run — but it would also run for every already-paid card on every page load, which is decoration on a screen mum visits daily. That is why this plan gates the animation on a `justPaidId` marker that is only set by a successful `markAsPaid`.

Purpose of the animation: **state indication + delight** (marking a bill paid is a few-times-a-month moment — the delight budget applies) and **preventing a jarring change** (the teleport into the "Sudah" section gets a soft arrival instead of a blink). Feedback also via haptics, which work even when mum isn't looking at the screen.

## Target

When `markAsPaid` succeeds, four things happen within ~550ms:

1. **Haptic**: `vibrate(50)` immediately — matching the existing save-success haptic in `components/mum/ResultView.tsx:210`.
2. **Card arrival**: the remounted card in the "Sudah" section enters via a new keyframe `paid-card-in` — `opacity: 0`, `transform: translateY(0.25rem)` → settled, **250ms** `cubic-bezier(0.16, 1, 0.3, 1)` (the repo's curve, matching `.paid-panel`).
3. **Badge pop**: the "Sudah bayar" badge pops using the existing `.paid-check` class — `paid-check-pop`, scale 0.5 + opacity 0 → settled, **450ms with 0.1s delay** (existing values, `app/globals.css:65-67`). The built-in delay sequences it after the card's arrival.
4. **Toast** rises from the bottom edge (already done — plan 001, do not touch).

Undo restores instantly with no animation (a correction should not celebrate). Page loads show no pops (marker is null). Reduced motion: all of it off (extends the existing `animation: none` block).

## Repo conventions to follow

- Keyframes grouped near the top of `app/globals.css` (lines 26-55), class rules after them (57-91), one reduced-motion block at the bottom (93-116). Follow the grouping: add the keyframe next to the other `paid-*` keyframes, the class rule next to `.paid-check-mark path`.
- Animation shorthands spell out the curve explicitly (`cubic-bezier(0.16, 1, 0.3, 1)`), exactly like `.paid-panel` at `app/globals.css:61-63`.
- Haptic exemplar — `components/mum/ResultView.tsx:55-59`:

  ```tsx
  function vibrate(ms: number | number[] = 10) {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(ms);
    }
  }
  ```

## Steps

### 1. New keyframe — `app/globals.css`, insert after the `paid-check-draw` keyframe block (after line 55, before `.paid-overlay`):

```css
@keyframes paid-card-in {
  from {
    opacity: 0;
    transform: translateY(0.25rem);
  }
}
```

### 2. New class rule — `app/globals.css`, insert after `.paid-check-mark path` (after line 71, before `.toast`):

```css
.paid-card-in {
  animation: paid-card-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
}
```

### 3. Reduced motion — `app/globals.css:94-99`, add `.paid-card-in` to the existing selector list:

```css
  .paid-overlay,
  .paid-panel,
  .paid-check,
  .paid-check-mark path,
  .paid-card-in {
    animation: none;
  }
```

### 4. Haptic helper — `app/(mum)/list/page.tsx`, add a module-level function above `export default function ListPage()` (after the `CATEGORY_ICONS` / `ItemGroup` definitions, around line 42). Copy of the `ResultView.tsx:55-59` exemplar:

```tsx
function vibrate(ms: number | number[] = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(ms);
  }
}
```

### 5. Marker state — `app/(mum)/list/page.tsx:46`, after the `markingId` state:

```tsx
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [justPaidId, setJustPaidId] = useState<string | null>(null);
```

### 6. Set the marker on success — `app/(mum)/list/page.tsx:120-136`, so `markAsPaid` reads:

```tsx
  async function markAsPaid(item: Item) {
    setMarkingId(item.id);
    try {
      const ok = await patchItemStatus(item, "sudah_bayar");
      if (!ok) return;
      vibrate(50);
      setJustPaidId(item.id);
      window.setTimeout(() => {
        setJustPaidId((current) =>
          current === item.id ? null : current
        );
      }, 2000);
      showToast(t("marked_paid_toast"), "success", 7000, {
        label: t("undo"),
        onClick: () => {
          void undoMarkPaid(item);
        },
      });
    } catch (error) {
      showToast(getErrorMessage(error, t("mark_paid_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }
```

(Only the `vibrate(50)` / `setJustPaidId` / `window.setTimeout` block is new.) The 2000ms clear window is far longer than the animations (both done by 550ms); clearing the marker after they finish causes no visual change because the animations have already run to identity. The functional check in the timeout prevents a late clear from wiping a newer marker when two bills are marked in quick succession. React batches the `setItems` (inside `patchItemStatus`) and `setJustPaidId` into one render, so the remounted card mounts with its animation class already applied.

### 7. Card entrance class — `app/(mum)/list/page.tsx:228-237`:

```tsx
                      <li
                        key={item.id}
                        className={`${
                          isPaid && item.id === justPaidId
                            ? "paid-card-in"
                            : ""
                        } rounded-2xl border-2 p-6 shadow-sm ${
                          isPaid
                            ? "border-hijau/30 bg-hijau-lembut/60 opacity-80"
                            : isLewat
                              ? "border-red-300 bg-red-50"
                              : "border-biru/30 bg-white"
                        }`}
                      >
```

### 8. Badge pop class — `app/(mum)/list/page.tsx:278-282`:

```tsx
                              <span
                                className={`rounded-full px-3 py-0.5 text-base font-bold ${badgeClass} ${
                                  isPaid && item.id === justPaidId
                                    ? "paid-check"
                                    : ""
                                }`}
                              >
                                {badgeText}
                              </span>
```

## Boundaries

- Do NOT touch `undoMarkPaid` — undo restores instantly with no animation, deliberately.
- Do NOT add a `transition-colors` to the `<li>` — the card remounts on status change, so it would be dead code (see structural fact above).
- Do NOT animate the card's departure from its old section or the section reordering — that needs exit-animation JS (AnimatePresence-style), out of scope for CSS-only.
- Do NOT touch the toast (plan 001 owns it) or the family dashboard's mark-paid flow.
- Do NOT add new dependencies.
- If the code you find does not match the excerpts above, STOP and report instead of improvising.

## Verification

- **Mechanical** (in an isolated worktree with node_modules junctioned): run `npx.cmd next typegen` first, then `npx.cmd tsc --noEmit` — no errors. A full `npm.cmd run build` in a junctioned worktree fails with `Could not find the Next.js package` — environmental (also fails at base commit), not a plan failure.
- **Feel check** (main tree, `npm run dev`, on `/list` as mum, ideally on a real Android phone where haptics work):
  - Mark a bill paid → phone buzzes (~50ms), the card settles into the "Sudah" section over 250ms (fades in, rises 0.25rem), the "Sudah bayar" badge pops at ~100ms in, toast rises at the bottom edge. One coordinated moment, done by ~550ms.
  - **Reload the page** → the already-paid cards must NOT pop and must NOT animate — this is the critical check for the `justPaidId` gate. A pop on every load means the gate is broken.
  - Mark a bill paid, then tap Undo on the toast within 7s → the card returns instantly, no animation, no buzz.
  - Mark two bills paid within 2s → both animate, each exactly once; the first card's animation is not restarted by the second.
  - In the DevTools Animations panel at 10% speed: card fade and rise run together on one curve; badge pop starts after the card is mostly settled.
  - DevTools → Rendering → `prefers-reduced-motion: reduce`: card appears in place instantly, no badge pop; the phone still vibrates (haptics are not motion — they stay).
- **Done when**: the moment feels like a small celebration on mark, nothing animates on load or undo, and tsc passes.
