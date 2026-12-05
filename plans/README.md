# Animation Plans

Plans produced by `improve-animations`. Execute with any agent, or `improve-animations execute <plan>`.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Toast enter/exit](001-toast-enter-exit.md) | MEDIUM | DONE |
| 002 | [Confirm dialog entrances](002-confirm-dialog-entrances.md) | MEDIUM | DONE |
| 003 | ["Sudah bayar" card feedback](003-sudah-bayar-card-feedback.md) | MEDIUM | DONE |

## Recommended order

1. `002-confirm-dialog-entrances.md` — no dependencies, zero new CSS.
2. `003-sudah-bayar-card-feedback.md` — no dependencies on 001/002 (uses explicit curves and existing keyframes).

Plans are stamped with the commit they were written against; each plan's excerpts must match before executing. Plans 002/003 were written against the working tree at `471460c` including plan 001's applied changes.
