# ArchFlow — Design systems. Draw the flow. (v1.4.0)

**Design systems. Draw the flow.**

Dashboard-first diagram studio for system-design work — exactly five
diagram types, done well (MVP-5): **Architecture / HLD, ER, Class,
Sequence, Flowchart**. You choose which diagram to make, then build it
yourself on a blank canvas with a big 3D icon library.

This zip is the **actual ArchFlow app source** (same code as the hosted
ArchFlow space), packaged to run standalone on your own laptop/phone.
The only change: saved diagrams are stored in your browser's
`localStorage` instead of a server database — same API contract, same
validation, same revision/conflict handling (see `ARCHITECTURE.md`).
No account or internet needed.

## Brand

The logo mark is a bold "A" (architecture) on a flat teal tile, crossed by
an orange motion arrow (the flow) with node ports where the arrow meets
the legs and a packet dot travelling through the middle. Flat colours
only, readable from 16px favicon to full-size lockup, on light and dark.

- Tagline: **Design systems. Draw the flow.**
- Assets in `brand/` (and `src/assets/`, where the app imports them):
  `logo.svg` / `logo-dark.svg` (lockup with wordmark + tagline),
  `favicon.svg`, `favicon-16.png`, `favicon-32.png`,
  `apple-touch-icon.png` (180×180), `logo-mark-512.png`
  (PNG/font binaries are stored as base64 text — `brand/*.png.b64.txt`
  and `src/assets/*-png.ts` / `caveat-woff2.ts` data-URI modules — so
  the repo stays UTF-8; decode the base64 to recover the binary file,
  the app build uses them as-is)
- In-app: dashboard header + footer (with logo downloads), editor top
  bar, loading state, empty state, export title header and the Save
  Video title card all carry the mark; `src/brand.tsx` is the single
  source of truth. The favicon is inlined into `index.html`, so the
  browser tab icon works offline too.
- Version: v1.4.0

## Run it (easiest way — no install)

1. Unzip `archflow.zip`.
2. Open the `archflow` folder.
3. Double-click **`index.html`**. Done — it opens in your browser.

`index.html` is one self-contained file (app + styles + handwritten font
+ logo/favicon all inlined). You can copy it anywhere, even send it to a friend, and it
still works offline.

> Saved diagrams live in the browser you opened the file with
> (localStorage). If you switch browsers or clear site data, use
> **Export → Download JSON** to keep a backup and **Import** to bring it back.

## Dashboard — choose your diagram

ArchFlow opens on the **dashboard**:

- **Create new diagram — choose type**: five big cards —
  HLD / Architecture, ER, Class, Sequence, Flowchart — each with a 3D
  icon, what it is for, its example name and your real saved count.
  Tap a card for a blank canvas, or **Start from example**.
- **Real stats**: total saved, count per type, last edited — always
  matching your actual list, never fake numbers.
- **Recent** and **My Diagrams**: search by name, filter by type
  (All/HLD/ER/Class/Sequence/Flowchart), sort Recent/Name/Type.
  Each card shows a real mini-preview thumbnail of the diagram, type
  badge, components/connections count, revision
  and edited time, with Open / Rename / Duplicate / Export JSON /
  Delete (with confirm).
- **Import JSON** from the dashboard header. Examples stay secondary —
  canvas and icons are the main thing.

## Editor

Professional flat design throughout — consistent spacing/typography,
clear button states, toast confirmations, polished light and dark
themes, no gradients/glow/glass and no fake Pro/bell/share extras.

- **Blank canvas first**; grouped **3D icon library** (130+ service/brand
  icons, hand-drawn inline SVG — no hotlinked logos) with search,
  category chips, favourites and recents. Icon style: **3D / Flat / Sketch**.
- **Arrow type chooser**: tap the toolbar **Arrow** button and choose
  the arrow type *before* connecting — big cards with live animated
  previews: **Plain** (simple solid, no motion), **Motion** (packet
  dots flow along it), **Dashed**, **Dashed Motion**, **Data Flow**,
  **Request/Response**, **Bidirectional**, plus Straight / Curved /
  Elbow routes and the per-diagram notation (HLD sync/async, ER Crow's
  Foot 1-1 / 1-many / many-many, Class inheritance / aggregation /
  composition / dependency, Sequence sync/async/return/self, Flowchart
  Yes/No). The choice is remembered per diagram type; select an
  existing arrow to restyle it, or apply a style to all arrows.
  Colour, thickness, packet colour and speed sit beside the chooser.
  Plain arrows never show packets; Motion arrows do.
- **Play Flow** steps through the flow with captions, progress dots
  and speed control (presentation/viva mode).
- **Write anywhere**: free text on the canvas in all five types,
  double-tap an arrow to label it, double-tap a node to rename —
  Handwritten / Clean Sans / Mono fonts, size/bold/colour.
- **Explanation panel**: every component with icon + short meaning,
  editable; exports/video can include it beside the diagram.
- **Mobile-perfect (Excalidraw-style)**: floating tool pill, bottom-sheet
  icon library (peek row / half / full), pinch zoom + two-finger pan,
  long-press context menu, lasso multi-select, double-tap rename above
  the keyboard, big connect ports and resize handles, no overlap at
  390px or smaller. Desktop: floating pill, selection-only Properties,
  shortcuts (`?`), space-drag pan, minimap, align/distribute, group.
- **Save / autosave**: autosave (debounced, retry on transient failure),
  local draft backup that survives reloads, revision locking — if a
  diagram changed in another tab you get a keep-mine / load-server /
  save-copy choice instead of a silent overwrite.

## Export & Save Video

- **PNG 1x / 2x / 3x**, transparent-background option, copy PNG to clipboard.
- **SVG** (sanitized), **PDF**, **JSON** download/copy + JSON import
  (size/depth/schema guarded).
- **Save Video (HD)**: Export → Save Video records the motion lines,
  packets and Play Flow as a real video — **MP4** where the browser
  supports it, otherwise **WebM** (the dialog says which before
  recording). Quality: **HD 720p**, **Full HD 1080p** (1920×1080,
  12 Mbps, 30 fps — the default) or **vertical Full HD 1080×1920**
  for Reels, rendered crisp at full output size with the estimated
  file size shown before recording. Speed, title card and optional
  Explanation panel included. After recording you get a preview player
  and a big **Download** button (`archflow-<diagram>-1080p.mp4`) — on
  phones, **Share / Save to Photos** appears when file sharing works,
  so you can save it straight from the workspace on mobile; on laptop
  it downloads normally. Works for all five diagram types.

## Run it as a dev project (optional)

Needs [Node.js](https://nodejs.org) 18+.

```bash
cd archflow
npm install     # once
npm run dev     # builds, then serves http://localhost:5173
```

Other scripts:

```bash
npm run build      # rebuild the single-file index.html from src/
npm run typecheck  # TypeScript check
npm test           # bun test tests/  (needs Bun: https://bun.sh)
```

## Folder structure

```
archflow/
├── index.html          ← the whole app in one file (double-click to run)
├── README.md           ← this file
├── ARCHITECTURE.md     ← data model, API design, security notes
├── CONTRIBUTING.md     ← ground rules for changes
├── package.json        ← dev scripts + dependencies (v1.4.0)
├── brand/              ← logo + favicon files (SVG + PNG as .b64.txt)
├── build.mjs           ← builds index.html from src/ (esbuild + Tailwind)
├── serve.mjs           ← tiny local server for `npm run dev`
├── tsconfig.json
├── tests/
│   └── diagram-model.test.ts  ← model + validation tests
└── src/
    ├── App.tsx         ← dashboard + editor UI (canvas, arrows, export, video)
    ├── brand.tsx       ← logo, tagline, favicon install (brand identity)
    ├── diagram.ts      ← diagram model, palettes, examples/templates
    ├── icons.tsx       ← 3D/Flat/Sketch brand + system icon set
    ├── api.ts          ← save/list/duplicate/rename/delete via localStorage
    ├── validation.ts   ← Zod payload validation (same as server)
    ├── ErrorBoundary.tsx
    ├── shims.tsx       ← standalone safe-area + base64 helpers
    ├── main.tsx        ← React entry point
    ├── theme.css       ← Tailwind + light/dark + mobile sheet styles
    └── assets/
        ├── caveat.woff2  ← handwritten font (inlined at build time)
        ├── logo.svg / logo-dark.svg / logo-mark-512.png
        └── favicon.svg / favicon-16.png / favicon-32.png / apple-touch-icon.png
```

## Tech stack

| Layer | Choice |
|---|---|
| Language | TypeScript (strict) everywhere |
| Frontend | React 19, Tailwind CSS v4, TanStack Query |
| Canvas | Hand-rolled SVG (exports render identically to screen) |
| API | Typed actions in the space; identical localStorage contract here |
| Validation | Zod (schemaVersion v2, caps, conflict/error codes) |
| Data | Browser localStorage (zip); SQLite/Drizzle in the space |
| Tests | `bun test tests/` |

Recommended stack for a future public repo: TypeScript + React + Vite +
Hono + Postgres (Neon/Supabase) + Drizzle + Zod + Vitest/Playwright.
See `ARCHITECTURE.md`. No auth in the MVP — keep any public deployment
private/demo-only until real auth exists.
