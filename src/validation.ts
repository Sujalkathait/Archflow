// Diagram payload validation — the API contract for saved diagram JSON.
//
// Wire format (the `data` string stored per diagram):
//   { "version": 2, "nodes": [...], "edges": [...], "settings": {...} }
// Version history:
//   v1 — no `version` field (original format). Still accepted on save/open
//        and upgraded in memory; the next save writes v2.
//   v2 — explicit version field (current).
// Anything newer than CURRENT_VERSION is rejected with a clear error rather
// than silently mangled, so a future format can migrate deliberately.

import { z } from "zod";

export const CURRENT_DIAGRAM_VERSION = 2;
export const MAX_NODES = 500;
export const MAX_EDGES = 1000;
export const MAX_DATA_BYTES = 2_000_000;

const finite = z.number().finite();

const ident = z.string().regex(/^[A-Za-z0-9_-]{1,60}$/, "must be a simple identifier");

const nodeSchema = z.object({
  id: z.string().min(1).max(120),
  kind: ident,
  title: z.string().max(500),
  subtitle: z.string().max(500).default(""),
  x: finite,
  y: finite,
  w: finite.positive().max(5000),
  h: finite.positive().max(5000).optional(),
  fields: z.array(z.string().max(500)).max(200).default([]),
  tone: z.string().min(1).max(40),
  icon: ident.optional(),
  font: z.enum(["hand", "sans", "mono"]).optional(),
  fontSize: finite.positive().max(200).optional(),
  bold: z.boolean().optional(),
  color: z.string().max(40).optional(),
  explain: z.string().max(2000).optional(),
  group: z.string().max(120).optional(),
  fillColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  strokeColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  strokeWidth: finite.min(0.5).max(12).optional(),
  strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  opacity: finite.min(0.1).max(1).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  edgeStyle: z.enum(["sharp", "round"]).optional(),
  locked: z.boolean().optional(),
  points: z.string().max(20000).optional(),
}).passthrough();

const edgeSchema = z.object({
  id: z.string().min(1).max(120),
  source: z.string().min(1).max(120),
  target: z.string().min(1).max(120),
  label: z.string().max(500).default(""),
  style: z.enum(["solid", "dashed"]).default("solid"),
  marker: z.string().min(1).max(40),
  arrowKind: z.enum([
    "plain", "motion", "dashed", "dashed-motion", "data-flow",
    "request-response", "bidirectional",
    "arch-sync", "arch-async",
    "er-one-one", "er-one-many", "er-one-one-or-many", "er-many-many",
    "er-zero-or-one-many",
    "class-association", "class-inheritance", "class-realization",
    "class-aggregation", "class-composition", "class-dependency",
    "seq-sync", "seq-async", "seq-return", "seq-self",
    "flow-next", "flow-yes", "flow-no", "flow-loop",
  ]).optional(),
  startMarker: z.string().max(40).optional(),
  seqY: finite.optional(),
  labelT: finite.min(0).max(1).optional(),
  motion: z.boolean().optional(),
  speed: z.enum(["slow", "normal", "fast"]).optional(),
  packetColor: z.string().max(40).optional(),
  route: z.enum(["straight", "elbow", "curved"]).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  width: finite.min(0.5).max(12).optional(),
  startLabel: z.string().max(60).optional(),
  endLabel: z.string().max(60).optional(),
}).passthrough();

const settingsSchema = z.object({
  font: z.enum(["hand", "sans", "mono"]).optional(),
  sketch: z.boolean().optional(),
  iconStyle: z.enum(["3d", "flat", "sketch"]).optional(),
  canvasBg: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  viewport: z.object({ x: finite, y: finite, k: finite.positive().max(10) }).optional(),
}).passthrough().optional();

const playFlowStepSchema = z.object({
  edgeId: z.string().min(1).max(120),
  caption: z.string().max(500),
}).passthrough();

const diagramDataSchema = z.object({
  version: z.number().int().positive().optional(),
  /** Alias accepted on import; normalised to `version` on save. */
  schemaVersion: z.number().int().positive().optional(),
  nodes: z.array(nodeSchema).max(MAX_NODES),
  edges: z.array(edgeSchema).max(MAX_EDGES),
  settings: settingsSchema,
  playFlowSteps: z.array(playFlowStepSchema).max(MAX_EDGES).optional(),
}).passthrough();

export type DiagramDataInput = z.infer<typeof diagramDataSchema>;

export type ApiErrorCode =
  | "VALIDATION_ERROR" | "NOT_FOUND" | "CONFLICT" | "PAYLOAD_TOO_LARGE";

/** Error envelope: the message is prefixed with a stable machine code,
 *  e.g. "CONFLICT: This diagram changed elsewhere…". The client maps the
 *  code to a clear toast / conflict dialog. */
export class DiagramValidationError extends Error {
  code: ApiErrorCode;
  constructor(message: string, code: ApiErrorCode = "VALIDATION_ERROR") {
    super(`${code}: ${message}`);
    this.name = "DiagramValidationError";
    this.code = code;
  }
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 12;

/** Import hardening: bounded depth + prototype-pollution guard. */
function assertSafeShape(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new DiagramValidationError("Diagram JSON is nested too deeply. Nothing was saved.");
  }
  if (Array.isArray(value)) {
    for (const item of value) assertSafeShape(item, depth + 1);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new DiagramValidationError(`Diagram JSON contains a forbidden key "${key}". Nothing was saved.`);
      }
      assertSafeShape(v, depth + 1);
    }
  }
}

/**
 * Parse + validate a saved-diagram JSON string.
 * Returns the normalised payload stamped with the current version, ready to
 * store. Throws DiagramValidationError with a user-readable message.
 */
export function parseDiagramData(raw: string): { data: DiagramDataInput; json: string } {
  if (raw.length > MAX_DATA_BYTES) {
    throw new DiagramValidationError(
      `Diagram is too large to save (limit ${Math.round(MAX_DATA_BYTES / 1_000_000)} MB). Remove some components and try again.`,
      "PAYLOAD_TOO_LARGE",
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DiagramValidationError("Diagram data is not valid JSON. Nothing was saved.");
  }
  assertSafeShape(parsed);
  const result = diagramDataSchema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join(".") || "data";
    throw new DiagramValidationError(
      `Diagram data failed validation at ${path}: ${issue?.message ?? "invalid shape"}. Nothing was saved.`,
    );
  }
  const data = result.data;
  const version = data.version ?? data.schemaVersion ?? 1;
  if (version > CURRENT_DIAGRAM_VERSION) {
    throw new DiagramValidationError(
      `This diagram uses format v${version}, but this version of ArchFlow supports up to v${CURRENT_DIAGRAM_VERSION}. Update ArchFlow to open it.`,
    );
  }
  const nodeIds = new Set<string>();
  for (const node of data.nodes) {
    if (nodeIds.has(node.id)) {
      throw new DiagramValidationError(`Duplicate component id "${node.id}". Nothing was saved.`);
    }
    nodeIds.add(node.id);
  }
  for (const edge of data.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      throw new DiagramValidationError(
        "A connection points at a component that does not exist. Nothing was saved.",
      );
    }
  }
  const { schemaVersion: _alias, ...rest } = data;
  const normalised: DiagramDataInput = { ...rest, version: CURRENT_DIAGRAM_VERSION };
  return { data: normalised, json: JSON.stringify(normalised) };
}
