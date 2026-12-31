# Contributing to ArchFlow

ArchFlow is MVP-5: five diagram types (HLD, ER, Class, Sequence,
Flowchart) done perfectly. Contributions that deepen those five are
welcome; new diagram types or account/payment features are out of scope.

## Ground rules

- Every visible control must work — no dead buttons, no fake features.
- Mobile first: verify at 390×844 and 360×740 (portrait + landscape),
  44px+ touch targets, no clipped toolbars, sheets above the phone's
  bottom bar and keyboard.
- Desktop must not regress: floating pill toolbar, keyboard shortcuts,
  selection-only Properties.
- Diagram JSON changes need a format-version bump + migration note in
  `ARCHITECTURE.md`, and validation tests in `tests/`.
- Labels are text, never HTML. Imports stay size/depth/schema guarded.
- Run `bun test tests/` and a production build before proposing changes.
