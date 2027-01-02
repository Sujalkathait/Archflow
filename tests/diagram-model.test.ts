// Diagram model + API validation tests. Run: bun test tests/
// Standalone zip layout: src/diagram.ts + src/validation.ts (same code as the space).
import { describe, expect, test } from "bun:test";
import {
  PALETTES, TYPE_ORDER, explainOf, nodeHeight, templateFor,
} from "../src/diagram";
import {
  CURRENT_DIAGRAM_VERSION, DiagramValidationError, parseDiagramData,
} from "../src/validation";

describe("diagram model (MVP: exactly 5 types)", () => {
  test("exactly five diagram types, each with a palette and example", () => {
    expect(TYPE_ORDER).toEqual(["architecture", "er", "class", "sequence", "flowchart"]);
    for (const type of TYPE_ORDER) {
      expect(PALETTES[type].length).toBeGreaterThan(0);
      const example = templateFor(type, "ecommerce");
      expect(example.data.nodes.length).toBeGreaterThan(2);
      expect(example.data.edges.length).toBeGreaterThan(0);
    }
  });

  test("every example edge points at a real node and explains itself", () => {
    for (const type of TYPE_ORDER) {
      const { data } = templateFor(type, "ecommerce");
      const ids = new Set(data.nodes.map((n) => n.id));
      for (const edge of data.edges) {
        expect(ids.has(edge.source)).toBe(true);
        expect(ids.has(edge.target)).toBe(true);
      }
      for (const node of data.nodes) {
        expect(explainOf(node).length).toBeGreaterThan(10);
        expect(nodeHeight(node)).toBeGreaterThan(0);
      }
    }
  });

  test("architecture palette has no duplicate labels", () => {
    const labels = PALETTES.architecture.map((i) => i.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  test("Shortly HLD sample has the full flow with proper brand icons", () => {
    const { name, data } = templateFor("architecture", "urlshortener");
    expect(name).toContain("Shortly");
    const titles = data.nodes.map((n) => n.title);
    for (const want of ["Client", "React Frontend", "Vercel", "Node.js Backend/API", "Render", "Upstash Redis Cache", "Neon PostgreSQL", "Short Code Generator"]) {
      expect(titles).toContain(want);
    }
    // Proper library icons: Redis, PostgreSQL, backend module, key generator.
    const iconByTitle = Object.fromEntries(data.nodes.map((n) => [n.title, n.icon]));
    expect(iconByTitle).toMatchObject({
      "Client": "client",
      "React Frontend": "react",
      "Vercel": "vercel",
      "Node.js Backend/API": "nodejs",
      "Render": "render",
      "Short Code Generator": "auth",
      "Upstash Redis Cache": "upstash",
      "Neon PostgreSQL": "neon",
    });
    expect(data.settings?.iconStyle).toBe("3d");
    const labels = data.edges.map((e) => e.label).join(" ");
    expect(labels).toContain("302 redirect");
    expect(labels).toContain("generate short code");
    const ids = new Set(data.nodes.map((n) => n.id));
    for (const edge of data.edges) {
      expect(ids.has(edge.source)).toBe(true);
      expect(ids.has(edge.target)).toBe(true);
    }
    // Sample survives save validation, incl. sticky note node.
    const { data: saved } = parseDiagramData(JSON.stringify({ version: 2, nodes: data.nodes, edges: data.edges }));
    expect(saved.nodes.length).toBe(data.nodes.length);
  });

  test("simple style fields survive validation", () => {
    const payload = JSON.stringify({
      version: 2,
      nodes: [{ id: "a", kind: "sticky", title: "Note", subtitle: "", x: 0, y: 0, w: 190, h: 120,
        fields: [], tone: "amber", fillColor: "#fef08a", strokeColor: "#1c1917", strokeWidth: 2.4,
        strokeStyle: "dashed", opacity: 0.8, textAlign: "left", edgeStyle: "sharp", locked: true },
        { id: "b", kind: "draw", title: "Drawing", subtitle: "", x: 0, y: 200, w: 50, h: 40,
        fields: [], tone: "stone", points: "0,0 10,10 50,40" }],
      edges: [], settings: { canvasBg: "#fff7ed" },
    });
    const { data } = parseDiagramData(payload);
    expect(data.nodes[0]?.locked).toBe(true);
    expect(data.settings?.canvasBg).toBe("#fff7ed");
  });

  test("blank template is empty for every type", () => {
    for (const type of TYPE_ORDER) {
      expect(templateFor(type, "blank").data.nodes).toEqual([]);
    }
  });
});

describe("API payload validation", () => {
  const valid = JSON.stringify({
    version: CURRENT_DIAGRAM_VERSION,
    nodes: [{ id: "a", kind: "brand", title: "API", subtitle: "", x: 0, y: 0, w: 160, fields: [], tone: "teal", icon: "gateway" }],
    edges: [],
    settings: { viewport: { x: 0, y: 0, k: 1 } },
  });

  test("accepts a valid v2 payload and normalises schemaVersion alias", () => {
    const { data } = parseDiagramData(valid);
    expect(data.version).toBe(CURRENT_DIAGRAM_VERSION);
    const aliased = parseDiagramData(valid.replace('"version"', '"schemaVersion"'));
    expect(aliased.data.version).toBe(CURRENT_DIAGRAM_VERSION);
  });

  test("accepts legacy v1 (no version) and upgrades it", () => {
    const legacy = JSON.stringify({ nodes: [], edges: [] });
    expect(parseDiagramData(legacy).data.version).toBe(CURRENT_DIAGRAM_VERSION);
  });

  test("arrow chooser kinds and explicit motion survive validation", () => {
    const node = { id: "a", kind: "brand", title: "A", subtitle: "", x: 0, y: 0, w: 100, fields: [], tone: "teal" };
    const other = { ...node, id: "b", title: "B", x: 240 };
    const payload = JSON.stringify({
      version: CURRENT_DIAGRAM_VERSION,
      nodes: [node, other],
      edges: [
        { id: "plain", source: "a", target: "b", label: "calls", style: "solid", marker: "arrow", arrowKind: "plain", motion: false, route: "curved" },
        { id: "motion", source: "b", target: "a", label: "async flow", style: "dashed", marker: "open", arrowKind: "dashed-motion", motion: true, route: "elbow", speed: "fast", packetColor: "#f97316" },
      ],
    });
    const { data } = parseDiagramData(payload);
    expect(data.edges[0]?.arrowKind).toBe("plain");
    expect(data.edges[0]?.motion).toBe(false);
    expect(data.edges[1]?.arrowKind).toBe("dashed-motion");
    expect(data.edges[1]?.motion).toBe(true);
    expect(() => parseDiagramData(payload.replace('"arrowKind":"plain"', '"arrowKind":"sparkly"')))
      .toThrow(/VALIDATION_ERROR/);
  });

  test("rejects future format versions with VALIDATION_ERROR", () => {
    expect(() => parseDiagramData(JSON.stringify({ version: 99, nodes: [], edges: [] })))
      .toThrow(/VALIDATION_ERROR/);
  });

  test("rejects duplicate ids, dangling edges, non-finite coords", () => {
    const node = { id: "a", kind: "brand", title: "A", subtitle: "", x: 0, y: 0, w: 100, fields: [], tone: "teal" };
    expect(() => parseDiagramData(JSON.stringify({ nodes: [node, node], edges: [] }))).toThrow(/Duplicate/);
    expect(() => parseDiagramData(JSON.stringify({
      nodes: [node],
      edges: [{ id: "e1", source: "a", target: "ghost", label: "", style: "solid", marker: "arrow" }],
    }))).toThrow(/does not exist/);
    expect(() => parseDiagramData('{"nodes":[{"id":"a","kind":"brand","title":"A","x":null,"y":0,"w":100,"tone":"teal"}],"edges":[]}'))
      .toThrow(DiagramValidationError);
  });

  test("rejects prototype-pollution keys and oversize payloads", () => {
    expect(() => parseDiagramData('{"nodes":[],"edges":[],"__proto__":{"polluted":true}}'))
      .toThrow(/forbidden key/);
    expect(() => parseDiagramData("x".repeat(2_000_001))).toThrow(/PAYLOAD_TOO_LARGE/);
  });

  test("enforces node/edge caps", () => {
    const nodes = Array.from({ length: 501 }, (_, i) => ({
      id: `n${i}`, kind: "brand", title: "N", subtitle: "", x: 0, y: 0, w: 100, fields: [], tone: "teal",
    }));
    expect(() => parseDiagramData(JSON.stringify({ nodes, edges: [] }))).toThrow(/VALIDATION_ERROR/);
  });
});
