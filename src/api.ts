// Standalone storage for ArchFlow.
//
// In the hosted ArchFlow space, saved diagrams live in a server database
// behind typed actions. This downloadable version has no server, so the
// exact same API contract is backed by the browser's localStorage instead:
// list / get / save (optimistic-locking revision + conflict) / duplicate /
// rename / delete, with the same Zod payload validation and the same
// error-code prefixes (VALIDATION_ERROR / NOT_FOUND / CONFLICT /
// PAYLOAD_TOO_LARGE). Diagrams stay on your own computer, in the browser
// you opened index.html with.

import { DiagramValidationError, parseDiagramData } from "./validation";

export type DiagramType =
  | "architecture"
  | "er"
  | "class"
  | "sequence"
  | "flowchart";

const TYPES: DiagramType[] = ["architecture", "er", "class", "sequence", "flowchart"];

interface StoredDiagram {
  id: number;
  name: string;
  type: DiagramType;
  data: string;
  revision: number;
  created_at: string;
  updated_at: string;
}

const KEY = "archflow-diagrams-v1";

function readAll(): StoredDiagram[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<StoredDiagram>[];
    if (!Array.isArray(parsed)) return [];
    // Migrate rows saved by older standalone versions (no revision yet).
    return parsed
      .filter((r) => r && typeof r.id === "number" && typeof r.data === "string")
      .map((r) => ({
        id: r.id as number,
        name: typeof r.name === "string" && r.name ? r.name : "Untitled",
        type: TYPES.includes(r.type as DiagramType) ? (r.type as DiagramType) : "architecture",
        data: r.data as string,
        revision: typeof r.revision === "number" && r.revision > 0 ? r.revision : 1,
        created_at: r.created_at ?? r.updated_at ?? new Date().toISOString(),
        updated_at: r.updated_at ?? new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function writeAll(rows: StoredDiagram[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(rows));
  } catch {
    throw new Error(
      "PAYLOAD_TOO_LARGE: Browser storage is full, so the diagram was not saved. Export JSON as a backup, delete some saved diagrams, then try again.",
    );
  }
}

// Same capped mini-preview geometry the server returns, so dashboard
// cards draw a real thumbnail of each saved diagram.
function thumbnailOf(data: string): {
  node_count: number;
  edge_count: number;
  thumbnail: {
    nodes: { id: string; x: number; y: number; w: number; h: number; tone: string; kind: string }[];
    edges: { source: string; target: string }[];
  };
} {
  try {
    const parsed = JSON.parse(data) as { nodes?: unknown[]; edges?: unknown[] };
    const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
    const num = (v: unknown, fallback: number) =>
      typeof v === "number" && Number.isFinite(v) ? v : fallback;
    const nodes = rawNodes.slice(0, 28).flatMap((raw) => {
      if (!raw || typeof raw !== "object") return [];
      const n = raw as Record<string, unknown>;
      if (typeof n.id !== "string") return [];
      return [{
        id: n.id.slice(0, 120),
        x: num(n.x, 0), y: num(n.y, 0),
        w: Math.min(5000, Math.max(8, num(n.w, 160))),
        h: Math.min(5000, Math.max(8, num(n.h, 84))),
        tone: typeof n.tone === "string" ? n.tone.slice(0, 40) : "stone",
        kind: typeof n.kind === "string" ? n.kind.slice(0, 60) : "service",
      }];
    });
    const ids = new Set(nodes.map((n) => n.id));
    const edges = rawEdges.slice(0, 80).flatMap((raw) => {
      if (!raw || typeof raw !== "object") return [];
      const e = raw as Record<string, unknown>;
      return typeof e.source === "string" && typeof e.target === "string" &&
        ids.has(e.source) && ids.has(e.target)
        ? [{ source: e.source, target: e.target }] : [];
    }).slice(0, 40);
    return { node_count: rawNodes.length, edge_count: rawEdges.length, thumbnail: { nodes, edges } };
  } catch {
    return { node_count: 0, edge_count: 0, thumbnail: { nodes: [], edges: [] } };
  }
}

function cleanName(name: string): string {
  const clean = name.trim().slice(0, 120);
  if (!clean) throw new DiagramValidationError("Diagram name cannot be empty.");
  return clean;
}

export const api = {
  async listDiagrams(_args: Record<string, never> = {}) {
    const diagrams = readAll()
      .slice()
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        revision: r.revision,
        ...thumbnailOf(r.data),
        updated_at: r.updated_at,
      }));
    return { diagrams };
  },

  async getDiagram(args: { id: number }) {
    const row = readAll().find((r) => r.id === args.id);
    if (!row) {
      throw new Error("NOT_FOUND: That diagram no longer exists. It may have been deleted.");
    }
    return {
      diagram: {
        id: row.id,
        name: row.name,
        type: row.type,
        data: row.data,
        revision: row.revision,
        updated_at: row.updated_at,
      },
    };
  },

  async saveDiagram(args: {
    id: number | null;
    name: string;
    type: DiagramType;
    data: string;
    expected_updated_at?: string | null;
    expected_revision?: number | null;
  }) {
    const name = cleanName(args.name);
    if (!TYPES.includes(args.type)) {
      throw new DiagramValidationError(`Unknown diagram type "${args.type}". Nothing was saved.`);
    }
    // Same validation + normalisation as the server (schemaVersion v2).
    const { json } = parseDiagramData(args.data);
    const rows = readAll();
    const now = new Date().toISOString();
    if (args.id != null) {
      const row = rows.find((r) => r.id === args.id);
      if (row) {
        const revisionMismatch =
          args.expected_revision != null && row.revision !== args.expected_revision;
        const timeMismatch =
          args.expected_updated_at != null && row.updated_at !== args.expected_updated_at;
        if (revisionMismatch || timeMismatch) {
          throw new Error(
            "CONFLICT: This diagram changed elsewhere since you opened it, so your save was not applied.",
          );
        }
        row.name = name;
        row.type = args.type;
        row.data = json;
        row.revision += 1;
        row.updated_at = now;
        writeAll(rows);
        return { id: row.id, revision: row.revision, updated_at: now };
      }
    }
    const id = rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    rows.push({ id, name, type: args.type, data: json, revision: 1, created_at: now, updated_at: now });
    writeAll(rows);
    return { id, revision: 1, updated_at: now };
  },

  async duplicateDiagram(args: { id: number }) {
    const rows = readAll();
    const source = rows.find((r) => r.id === args.id);
    if (!source) {
      throw new Error("NOT_FOUND: That diagram no longer exists. It may have been deleted.");
    }
    const now = new Date().toISOString();
    const name = `${source.name} copy`.slice(0, 120);
    const id = rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    rows.push({ ...source, id, name, revision: 1, created_at: now, updated_at: now });
    writeAll(rows);
    return { id, name, revision: 1 };
  },

  async renameDiagram(args: { id: number; name: string }) {
    const name = cleanName(args.name);
    const rows = readAll();
    const row = rows.find((r) => r.id === args.id);
    if (!row) {
      throw new Error("NOT_FOUND: That diagram no longer exists. It may have been deleted.");
    }
    row.name = name; // content, revision and updated_at untouched (same as server)
    writeAll(rows);
    return { id: args.id, name };
  },

  async deleteDiagram(args: { id: number }) {
    const rows = readAll();
    if (!rows.some((r) => r.id === args.id)) {
      throw new Error("NOT_FOUND: That diagram no longer exists. It may have been deleted.");
    }
    writeAll(rows.filter((r) => r.id !== args.id));
    return { ok: true };
  },
};
