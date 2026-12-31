<div align="center">

<img src="brand/logo.svg" alt="ArchFlow logo" width="420" />

# ArchFlow

**Design systems. Draw the flow.**

A dashboard-first diagram studio for system design — exactly five diagram
types, done well. Choose the diagram you want to make, then build it on a
blank canvas with a large 3D icon library, proper arrows, motion, and
HD video export.

![Version](https://img.shields.io/badge/version-1.4.0-teal)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![React](https://img.shields.io/badge/React-19-61dafb)
![Diagrams](https://img.shields.io/badge/diagram%20types-5-orange)

</div>

---

## What is ArchFlow?

ArchFlow is a diagram builder for students and engineers who need clean
system-design diagrams for projects, vivas, presentations, and learning.
It opens on a **dashboard** where you choose which diagram to create —
no template wall, no sign-up, no clutter. The canvas and the icon
library are the main thing; examples are there when you want a head start.

Everything runs in the browser. Saved diagrams are stored locally
(`localStorage`) with the same validation and conflict handling as the
hosted version, so the app works fully offline.

## The five diagram types

| Type | What it is for | Notation |
|---|---|---|
| **Architecture / HLD** | High-level system design: clients, gateways, services, databases, queues | Sync, async, data-flow, request/response arrows |
| **ER Diagram** | Database design: entities, fields, keys, relationships | Crow's Foot 1–1, 1–many, many–many; PK / FK / UK |
| **Class Diagram** | OOP design: classes, attributes, methods | Inheritance, aggregation, composition, dependency; `+ - # ~` visibility |
| **Sequence Diagram** | Request flow between actors over time | Sync, async, return, and self messages; `alt` / `opt` / `loop` / `par` |
| **Flowchart** | Process logic with decisions and branches | Start/end, process, decision, input/output; Yes/No branches |

Each type ships with a curated, editable example (E-commerce HLD,
E-commerce Orders ER, Library System class diagram, Login Flow sequence,
Password Reset flowchart) with a written explanation for every component.

## Features

- **Dashboard** — "Create new diagram — choose type" cards with real saved
  counts, Recent and My Diagrams with search, type filter, and sorting.
  Every card shows a real mini-preview of the diagram. Open, rename,
  duplicate, export, or delete (with confirmation). Import JSON from the
  dashboard.
- **3D icon library** — 130+ recognizable service and brand icons
  (databases, cloud, DevOps, system-design components), grouped by
  category with search, favourites, and recents. Icon style switch:
  **3D / Flat / Sketch**.
- **Arrow type chooser** — choose the arrow *before* you connect, from
  big cards with live animated previews: **Plain**, **Motion** (packet
  dots flow along the arrow), **Dashed**, **Dashed Motion**, **Data
  Flow**, **Request/Response**, **Bidirectional**, plus Straight /
  Curved / Elbow routes and the correct notation for each diagram type.
  Your choice is remembered; existing arrows can be restyled one by one
  or all at once. Colour, thickness, packet colour, and speed included.
- **Write anywhere** — free text on the canvas in all five types,
  double-tap an arrow to label it, double-tap a node to rename it.
  Handwritten, Clean Sans, and Mono fonts with size, bold, and colour.
- **Play Flow** — step through the connections in order with captions,
  progress dots, and speed control. Built for presentations and vivas.
- **Explanation panel** — every component listed with its icon and a
  short, editable explanation. Exports and videos can include the panel
  beside the diagram.
- **HD Save Video** — record the animated diagram as a real video:
  **HD 720p**, **Full HD 1080p** (1920×1080, 12 Mbps, 30 fps — the
  default), or **vertical Full HD 1080×1920** for Reels. MP4 where the
  browser supports it, otherwise WebM (the dialog tells you before
  recording). Preview player, estimated size, title card, and a big
  Download button — on phones, Share / Save to Photos appears when file
  sharing is available.
- **Export** — PNG at 1x / 2x / 3x (transparent option, copy to
  clipboard), SVG, PDF, and JSON download/import with size and schema
  guards.
- **Mobile-first editor** — Excalidraw-style floating toolbar,
  bottom-sheet icon library, pinch zoom, two-finger pan, long-press
  menus, lasso multi-select, and keyboard-safe editing. Desktop gets
  keyboard shortcuts (`?`), minimap, alignment guides, align/distribute,
  and grouping.
- **Safe saving** — debounced autosave with retry, a local draft backup
  that survives reloads, and revision locking: if a diagram changed in
  another tab you choose keep-mine / load-server / save-copy instead of
  silently overwriting.
- **Professional flat design** — balanced colours, consistent spacing
  and typography, polished light and dark themes. No gradients, glow,
  or glass; no fake Pro upsells or notification bells.

## Quick start

### Option 1 — just open it (no install)

Open **`index.html`** in any modern browser. It is one self-contained
file — app, styles, font, logo, and favicon are all inlined — and it
works offline. You can copy it anywhere and it still runs.

> Saved diagrams live in the browser you opened the file with. To move
> them, use **Export → Download JSON** as a backup and **Import** to
> bring them back.

### Option 2 — run locally (development)

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/Sujalkathait/Archflow.git
cd Archflow
npm install
npm run dev
```

Then open **http://localhost:5173** in your browser.

Other scripts:

```bash
npm run build      # rebuild the single-file index.html from src/
npm run typecheck  # TypeScript check (strict)
npm test           # model + validation tests (needs Bun: https://bun.sh)
```

## How to use

1. On the dashboard, pick a diagram type — or start from an example.
2. Tap or drag icons from the library onto the canvas; rename them with
   a double-tap.
3. Press the **Arrow** button, choose an arrow type (Plain, Motion,
   Dashed, …), then connect two components. Double-tap an arrow to
   write its label.
4. Add free text anywhere with the Text tool, and open the
   **Explanation** panel to describe each component.
5. Press **Play Flow** to walk through the design step by step.
6. Export as PNG, SVG, PDF, or JSON — or use **Export → Save Video**
   for an HD video of the flow.

Your work autosaves as you go and appears on the dashboard under
**My Diagrams**.

## Tech stack

| Layer | Choice |
|---|---|
| Language | TypeScript (strict) |
| Frontend | React 19, Tailwind CSS v4, TanStack Query |
| Canvas | Hand-rolled SVG — exports render exactly like the screen |
| Validation | Zod (diagram format v2, size caps, conflict/error codes) |
| Storage | Browser `localStorage` in this repo; same API contract as the hosted version |
| Video | Canvas capture + MediaRecorder (MP4/WebM) |
| Build | esbuild + Tailwind CLI → single-file `index.html` |
| Tests | Bun test (`tests/`) |

## Project structure

```
Archflow/
├── index.html            # the whole app in one file — open it and go
├── README.md             # this file
├── ARCHITECTURE.md       # data model, API design, security notes
├── CONTRIBUTING.md       # ground rules for changes
├── package.json          # scripts and dependencies (v1.4.0)
├── brand/                # logo and favicon files (SVG; PNG as .b64.txt)
├── build.mjs             # builds index.html from src/
├── serve.mjs             # tiny local server for `npm run dev`
├── tsconfig.json
├── tests/
│   └── diagram-model.test.ts   # model + validation tests
└── src/
    ├── App.tsx           # dashboard + editor (canvas, arrows, export, video)
    ├── brand.tsx         # logo, tagline, favicon — brand identity
    ├── diagram.ts        # diagram model, palettes, examples
    ├── icons.tsx         # 3D / Flat / Sketch icon set
    ├── api.ts            # save/list/duplicate/rename/delete (localStorage)
    ├── validation.ts     # Zod payload validation
    ├── ErrorBoundary.tsx
    ├── shims.tsx         # standalone helpers
    ├── main.tsx          # React entry point
    ├── theme.css         # Tailwind, light/dark themes, mobile sheets
    └── assets/           # logo/favicon SVGs; PNG + font as base64 modules
```

> Note: PNG images and the handwritten font are stored as base64 text
> modules (`src/assets/*-png.ts`, `caveat-woff2.ts`, `brand/*.png.b64.txt`)
> so the repository stays plain UTF-8. The build uses them as-is;
> decode the base64 if you need the binary file.

## Data format and API

Diagrams are saved as versioned JSON (format **v2**): nodes, edges
(including the chosen `arrowKind` and motion settings), viewport, and
Play Flow steps. Every save and import is validated — name length,
payload size (≤ 2 MB), node/edge caps, unique IDs, existing endpoints,
bounded JSON depth, and prototype-pollution keys are all checked.
Labels are always rendered as text, never HTML.

The storage layer exposes a small typed API — `listDiagrams`,
`getDiagram`, `saveDiagram` (with optimistic locking via
`expected_revision`), `duplicateDiagram`, `renameDiagram`,
`deleteDiagram` — with stable error codes (`VALIDATION_ERROR`,
`NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`). See
[`ARCHITECTURE.md`](ARCHITECTURE.md) for the full model, the REST
mapping for a future server version, and security notes.

There is no account system, cloud sync, or payment feature in this
MVP — by design. Keep any public deployment private or demo-only until
real authentication exists.

## Tests

```bash
npm test           # bun test tests/ — diagram model + validation
npm run typecheck  # TypeScript strict check
npm run build      # production single-file build
```

## Contributing

Contributions that deepen the five diagram types are welcome; new
diagram types and account/payment features are out of scope for the
MVP. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) first — mobile
first, every visible control must work, and run the tests plus a
production build before proposing changes.

## License

No license file has been added yet. Until one is added, all rights are
reserved by the author.

---

<div align="center">

**ArchFlow** — Design systems. Draw the flow.

</div>
