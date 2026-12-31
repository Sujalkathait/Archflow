# ArchFlow Architecture

## Product boundary (MVP-5)

Exactly five diagram types — Architecture/HLD, ER, Class, Sequence,
Flowchart. No auth, accounts, cloud sync, or payments in the MVP.
Curated examples per type (E-commerce HLD, E-commerce Orders ER,
Library System class, Login Flow sequence, Password Reset flowchart),
each with per-node explanations, are the content moat.

## Diagram data model (saved JSON, format v2)

```jsonc
{
  "version": 2,              // schemaVersion accepted as an import alias
  "nodes": [{                // id, kind, title (label), subtitle,
    "id": "n1", "kind": "brand", "title": "API Gateway",
    "x": 0, "y": 0, "w": 160, "h": 134,
    "icon": "gateway", "tone": "amber", "fields": [],
    "explain": "…", "font": "sans", "group": "g1"
  }],
  "edges": [{                // id, source, target, label, style,
    "id": "e1", "source": "n1", "target": "n2",
    "label": "calls", "style": "solid", "marker": "arrow",
    "arrowKind": "motion", "startMarker": "none", "route": "curved",
    "seqY": 120, "motion": true, "speed": "normal",
    "color": "#2563eb", "width": 1.9, "packetColor": "#14b8a6"
  }],
  "settings": { "font": "sans", "iconStyle": "3d",
                "viewport": { "x": 0, "y": 0, "k": 1 } },
  "playFlowSteps": [{ "edgeId": "e1", "caption": "calls" }]
}
```

Arrow choice: `arrowKind` records the exact chooser card (plain, motion,
dashed, dashed-motion, data-flow, request-response, bidirectional, or a
notation kind such as er-one-many / class-inheritance / seq-return);
`motion` is explicit true/false on chosen arrows (absent = legacy edge
following the global Motion toggle). The remembered next-arrow choice is
a per-diagram-type browser preference, not diagram data.

Format history: v1 = no version field (still accepted, upgraded on save);
v2 = explicit version. Newer-than-supported versions are rejected with a
clear error instead of being silently mangled.

Validation on every save/import: name 1–120 chars, payload ≤ 2 MB,
nodes ≤ 500, edges ≤ 1000, unique node ids, edge endpoints exist,
finite coordinates, identifier-only kind/icon, bounded JSON depth,
prototype-pollution keys rejected. Labels are always rendered as text
(never innerHTML); SVG export strips scripts/handlers defensively.

## API (implemented as typed Space actions)

| Action | Purpose |
|---|---|
| `listDiagrams` | Summaries (id, name, type, revision, updated_at, capped thumbnail geometry), newest first |
| `getDiagram` | One diagram + revision/updated_at (conflict tokens) |
| `saveDiagram` | Create or update; validates payload, optimistic locking via `expected_revision` |
| `duplicateDiagram` | Copy a saved diagram |
| `deleteDiagram` | Permanent delete |

Error envelope: thrown messages are prefixed with a stable code —
`VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE` — and
the client surfaces each as a clear toast (conflicts open a
keep-mine / load-server / save-copy dialog). Autosave debounces ~800 ms
with retry backoff on transient failures; a local draft backup in
browser storage survives reloads.

Recommended REST mapping for a public repo:
`GET /api/diagrams`, `POST /api/diagrams`, `GET /api/diagrams/:id`,
`PATCH /api/diagrams/:id` (with `expected_revision`),
`DELETE /api/diagrams/:id`, `POST /api/diagrams/:id/duplicate`,
`GET /api/diagrams/:id/export`, `POST /api/diagrams/import`,
`GET /healthz`.

## Storage schema

```
diagrams(
  id          integer PK,        -- uuid in the Postgres version
  name        text,
  type        enum(architecture|er|class|sequence|flowchart),
  data        text (JSON v2),    -- jsonb in Postgres
  revision    integer,           -- optimistic locking, +1 per update
  created_at, updated_at         -- + deleted_at (soft delete) in Postgres
)
```

## Security warning (read before any public deployment)

There is **no authentication** in the MVP. A public deployment of this
API would let anyone who can reach it list, edit, and delete every
diagram. Keep it private/demo-only, or put it behind a workspace token,
until real auth (sessions + per-user ownership checks on every action)
is added. Do not expose it publicly as-is.

## Repo checklist (future GitHub)

- [ ] CI: typecheck + `bun test` + Playwright mobile smoke (390×844, 360×740)
- [ ] Auth + ownership before any public API
- [ ] Postgres migration (schema above) + soft delete
- [ ] Rate limiting on save/import; payload caps already enforced
- [ ] Screenshots/GIF of the five examples in README
- [ ] Licence + CONTRIBUTING (present) + issue templates
