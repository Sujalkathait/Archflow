import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, bytesToBase64 } from "./shims";
import { api } from "./api";
import {
  FONT_STACKS, LEGENDS, PALETTES, TONES, TYPE_META, TYPE_ORDER, LIFELINE_LEN,
  DIAGRAM_DATA_VERSION, explainNodes, explainOf, isBoundaryKind, isTableKind, nodeHeight, templateFor, toneOf, uid,
  type ArrowKind, type DEdge, type DNode, type DiagramData, type DiagramType, type EdgeMarker,
  type FontKind, type PaletteItem, type TemplateVariant,
} from "./diagram";
import { Icon, KIND_ICON, RealIcon, RealIconGlyph } from "./icons";
import {
  ARCHFLOW_TAGLINE, ARCHFLOW_VERSION, ArchFlowLockup, ArchFlowLogo,
  archFlowLogoSvgGroup, brandAssets, drawArchFlowLogo,
} from "./brand";
import caveatUrl from "./assets/caveat-woff2";

// ---------- small helpers ----------

const trunc = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function wrapLines(s: string, per: number, max = 3): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > per && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, max);
}

interface Palette {
  ink: string; dim: string; edge: string; canvas: string; grid: string;
  labelBg: string; accent: string; body: string;
}
const paletteFor = (dark: boolean): Palette =>
  dark
    ? { ink: "#f3f6f9", dim: "#cbd5e1", edge: "#cbd5e1", canvas: "#11161d", grid: "#26313e", labelBg: "#171c23", accent: "#2dd4bf", body: "#171c23" }
    : { ink: "#171b21", dim: "#56616d", edge: "#3f4a56", canvas: "#fbfcfd", grid: "#dde4ea", labelBg: "#ffffff", accent: "#0f766e", body: "#ffffff" };

const BADGE_COLORS: Record<string, string> = {
  PK: "#b45309", FK: "#0369a1", UK: "#6d28d9", NULL: "#78716c",
};

/** Height of the branded title header in exports (logo + name + tagline),
 * shown when the Explanation panel / title header is enabled. Shared by
 * the SVG builder and the video packet overlay so they stay aligned. */
const EXPORT_TITLE_H = 76;

const MARKER_OPTIONS: { value: EdgeMarker; label: string }[] = [
  { value: "arrow", label: "Filled arrow" },
  { value: "open", label: "Open arrow (async)" },
  { value: "triangle", label: "Hollow triangle (UML)" },
  { value: "diamond", label: "Filled diamond (composition)" },
  { value: "diamondHollow", label: "Hollow diamond (aggregation)" },
  { value: "one", label: "Crow's Foot: one (bar)" },
  { value: "crow", label: "Crow's Foot: many" },
  { value: "zeroOrMany", label: "Crow's Foot: zero or many" },
  { value: "oneOrMany", label: "Crow's Foot: one or many" },
  { value: "zeroOrOne", label: "Crow's Foot: zero or one" },
  { value: "none", label: "None" },
];

// ---------- arrow type chooser model ----------
// One choice object drives the toolbar default, the pre-connect chooser,
// the selected-arrow editor, new connections and Apply-to-all. Style cards
// set line + motion; notation cards set the diagram's symbols and keep the
// current motion/route/controls; route cards combine with either.

type ArrowRoute = NonNullable<DEdge["route"]>;
type ArrowSpeed = NonNullable<DEdge["speed"]>;

interface ArrowChoice {
  id: ArrowKind | "custom";
  group: "style" | "notation" | "custom";
  label: string;
  blurb: string;
  style: "solid" | "dashed";
  marker: EdgeMarker;
  startMarker: EdgeMarker;
  motion: boolean;
  route: ArrowRoute;
  color?: string;
  width?: number;
  packetColor?: string;
  speed: ArrowSpeed;
  text?: string;
}

const STYLE_ARROW_CARDS: ArrowChoice[] = [
  {
    id: "plain", group: "style", label: "Plain",
    blurb: "Simple solid arrow. No motion — clean for print and docs.",
    style: "solid", marker: "arrow", startMarker: "none", motion: false,
    route: "straight", packetColor: "#14b8a6", speed: "normal", text: "calls",
  },
  {
    id: "motion", group: "style", label: "Motion",
    blurb: "Solid arrow with flowing packets showing direction.",
    style: "solid", marker: "arrow", startMarker: "none", motion: true,
    route: "straight", packetColor: "#14b8a6", speed: "normal", text: "calls",
  },
  {
    id: "dashed", group: "style", label: "Dashed",
    blurb: "Async / event style. No motion.",
    style: "dashed", marker: "open", startMarker: "none", motion: false,
    route: "straight", packetColor: "#f97316", speed: "normal", text: "event",
  },
  {
    id: "dashed-motion", group: "style", label: "Dashed Motion",
    blurb: "Dashed async line with packets flowing along it.",
    style: "dashed", marker: "open", startMarker: "none", motion: true,
    route: "straight", packetColor: "#f97316", speed: "normal", text: "async flow",
  },
  {
    id: "data-flow", group: "style", label: "Data Flow",
    blurb: "Thick blue line + motion for heavy data movement.",
    style: "solid", marker: "arrow", startMarker: "none", motion: true,
    route: "straight", color: "#2563eb", width: 4, packetColor: "#2563eb",
    speed: "normal", text: "data flow",
  },
  {
    id: "request-response", group: "style", label: "Request / Response",
    blurb: "Arrowheads both ends — a call and its reply.",
    style: "solid", marker: "arrow", startMarker: "arrow", motion: true,
    route: "straight", packetColor: "#14b8a6", speed: "normal",
    text: "request / response",
  },
  {
    id: "bidirectional", group: "style", label: "Bidirectional",
    blurb: "Arrows both ends — traffic flows both ways.",
    style: "solid", marker: "arrow", startMarker: "arrow", motion: true,
    route: "straight", packetColor: "#7c3aed", speed: "normal", text: "two-way",
  },
];

interface Preset {
  id: ArrowKind; label: string; blurb: string;
  style: "solid" | "dashed"; marker: EdgeMarker; startMarker: EdgeMarker;
  text?: string; width?: number; color?: string;
}
const PRESETS: Record<DiagramType, Preset[]> = {
  architecture: [
    { id: "arch-sync", label: "Synchronous call", blurb: "Solid arrow — caller waits for the reply.", style: "solid", marker: "arrow", startMarker: "none", text: "sync call" },
    { id: "arch-async", label: "Asynchronous event", blurb: "Dashed open arrow — fire-and-forget event.", style: "dashed", marker: "open", startMarker: "none", text: "event" },
    { id: "request-response", label: "Request / Response", blurb: "Heads both ends — request out, response back.", style: "solid", marker: "arrow", startMarker: "arrow", text: "request / response" },
    { id: "data-flow", label: "Data flow (thick)", blurb: "Thick blue line for bulk data movement.", style: "solid", marker: "arrow", startMarker: "none", text: "data flow", width: 4, color: "#2563eb" },
    { id: "bidirectional", label: "Bidirectional", blurb: "Heads both ends — two-way traffic.", style: "solid", marker: "arrow", startMarker: "arrow", text: "two-way" },
  ],
  er: [
    { id: "er-one-one", label: "One to one (1 — 1)", blurb: "Each row matches exactly one row.", style: "solid", marker: "one", startMarker: "one", text: "1 — 1" },
    { id: "er-one-many", label: "One to many (1 — 0..*)", blurb: "One parent, zero or many children.", style: "solid", marker: "zeroOrMany", startMarker: "one", text: "1 — 0..*" },
    { id: "er-one-one-or-many", label: "One to one-or-many (1 — 1..*)", blurb: "One parent, at least one child.", style: "solid", marker: "oneOrMany", startMarker: "one", text: "1 — 1..*" },
    { id: "er-many-many", label: "Many to many (* — *)", blurb: "Crow's feet both ends.", style: "solid", marker: "crow", startMarker: "crow", text: "* — *" },
    { id: "er-zero-or-one-many", label: "Zero-or-one to many", blurb: "Optional parent, zero or many children.", style: "solid", marker: "zeroOrMany", startMarker: "zeroOrOne", text: "0..1 — 0..*" },
  ],
  class: [
    { id: "class-association", label: "Association", blurb: "Plain solid line — classes know each other.", style: "solid", marker: "none", startMarker: "none", text: "Association" },
    { id: "class-inheritance", label: "Inheritance (child → parent)", blurb: "Hollow triangle points at the parent class.", style: "solid", marker: "triangle", startMarker: "none", text: "Inheritance" },
    { id: "class-realization", label: "Realization (class → interface)", blurb: "Dashed line, hollow triangle at the interface.", style: "dashed", marker: "triangle", startMarker: "none", text: "Realization" },
    { id: "class-aggregation", label: "Aggregation (part → whole)", blurb: "Hollow diamond at the whole; parts can outlive it.", style: "solid", marker: "none", startMarker: "diamondHollow", text: "Aggregation" },
    { id: "class-composition", label: "Composition (part → whole)", blurb: "Filled diamond at the whole; parts die with it.", style: "solid", marker: "none", startMarker: "diamond", text: "Composition" },
    { id: "class-dependency", label: "Dependency", blurb: "Dashed arrow — uses, but does not own.", style: "dashed", marker: "arrow", startMarker: "none", text: "Dependency" },
  ],
  sequence: [
    { id: "seq-sync", label: "Synchronous message", blurb: "Solid filled arrow — sender waits.", style: "solid", marker: "arrow", startMarker: "none" },
    { id: "seq-async", label: "Asynchronous message", blurb: "Open arrowhead — sender carries on.", style: "solid", marker: "open", startMarker: "none" },
    { id: "seq-return", label: "Return message", blurb: "Dashed arrow back to the caller.", style: "dashed", marker: "arrow", startMarker: "none" },
    { id: "seq-self", label: "Self message", blurb: "Connect a participant to itself — loop arrow.", style: "solid", marker: "arrow", startMarker: "none" },
  ],
  flowchart: [
    { id: "flow-next", label: "Next step", blurb: "Plain flow arrow to the next step.", style: "solid", marker: "arrow", startMarker: "none", text: "" },
    { id: "flow-yes", label: "Yes branch", blurb: "Decision branch labelled Yes.", style: "solid", marker: "arrow", startMarker: "none", text: "Yes" },
    { id: "flow-no", label: "No branch", blurb: "Decision branch labelled No.", style: "solid", marker: "arrow", startMarker: "none", text: "No" },
    { id: "flow-loop", label: "Loop back", blurb: "Dashed arrow returning to an earlier step.", style: "dashed", marker: "arrow", startMarker: "none", text: "loop" },
  ],
};

const ROUTE_CARDS: { route: ArrowRoute; label: string; blurb: string }[] = [
  { route: "straight", label: "Straight", blurb: "Direct line" },
  { route: "curved", label: "Curved", blurb: "Smooth bend" },
  { route: "elbow", label: "Elbow", blurb: "Right angles" },
];

function notationChoice(preset: Preset, current: ArrowChoice): ArrowChoice {
  return {
    id: preset.id, group: "notation", label: preset.label, blurb: preset.blurb,
    style: preset.style, marker: preset.marker, startMarker: preset.startMarker,
    // Notation sets the symbols; motion/route/controls stay as the user set
    // them, so Plain + ER 1-N and Motion + ER 1-N are both one tap away.
    motion: current.motion, route: current.route,
    color: preset.color ?? current.color,
    width: preset.width ?? current.width,
    packetColor: current.packetColor, speed: current.speed, text: preset.text,
  };
}

function styleChoice(card: ArrowChoice, current: ArrowChoice, type: DiagramType): ArrowChoice {
  return {
    ...card,
    route: type === "sequence" ? "straight" : current.route,
    speed: current.speed,
  };
}

function defaultArrowChoice(type: DiagramType): ArrowChoice {
  if (type === "architecture") return { ...STYLE_ARROW_CARDS[1]! };
  const seed: ArrowChoice = { ...STYLE_ARROW_CARDS[1]! };
  const preset = type === "er" ? PRESETS.er[1]!
    : type === "class" ? PRESETS.class[0]!
    : type === "sequence" ? PRESETS.sequence[0]!
    : PRESETS.flowchart[0]!;
  return notationChoice(preset, seed);
}

const ARROW_KINDS = new Set<string>([
  ...STYLE_ARROW_CARDS.map((c) => c.id),
  ...Object.values(PRESETS).flatMap((list) => list.map((p) => p.id)),
]);

function arrowChoiceFromEdge(edge: DEdge, type: DiagramType): ArrowChoice {
  const motion = edge.motion !== false;
  const overlay = (base: ArrowChoice): ArrowChoice => ({
    ...base,
    style: edge.style, marker: edge.marker,
    startMarker: edge.startMarker ?? "none",
    motion, route: type === "sequence" ? "straight" : (edge.route ?? "straight"),
    color: edge.color, width: edge.width,
    packetColor: edge.packetColor ?? base.packetColor,
    speed: edge.speed ?? "normal",
  });
  if (edge.arrowKind) {
    const styleCard = STYLE_ARROW_CARDS.find((c) => c.id === edge.arrowKind);
    if (styleCard) return overlay({ ...styleCard });
    const preset = PRESETS[type].find((p) => p.id === edge.arrowKind)
      ?? Object.values(PRESETS).flat().find((p) => p.id === edge.arrowKind);
    if (preset) return overlay(notationChoice(preset, defaultArrowChoice(type)));
  }
  // Legacy edge: infer the closest card from its geometry + motion.
  const preset = PRESETS[type].find((p) =>
    p.style === edge.style && p.marker === edge.marker &&
    p.startMarker === (edge.startMarker ?? "none"));
  if (preset && type !== "architecture") {
    return overlay(notationChoice(preset, defaultArrowChoice(type)));
  }
  const styleCard = STYLE_ARROW_CARDS.find((c) =>
    c.style === edge.style && c.marker === edge.marker &&
    c.startMarker === (edge.startMarker ?? "none") && c.motion === motion &&
    (c.id !== "data-flow" || (edge.width ?? 0) >= 3.5));
  if (styleCard) return overlay({ ...styleCard });
  return overlay({
    id: "custom", group: "custom", label: "Custom arrow",
    blurb: "Fine-tuned ends — pick a card to restyle it.",
    style: edge.style, marker: edge.marker,
    startMarker: edge.startMarker ?? "none", motion,
    route: edge.route ?? "straight", packetColor: "#14b8a6", speed: "normal",
  });
}

function arrowPatch(choice: ArrowChoice): Partial<DEdge> {
  return {
    arrowKind: choice.id === "custom" ? undefined : choice.id,
    style: choice.style, marker: choice.marker, startMarker: choice.startMarker,
    motion: choice.motion,
    route: choice.route === "straight" ? undefined : choice.route,
    color: choice.color, width: choice.width,
    packetColor: choice.packetColor, speed: choice.speed,
  };
}

const ARROW_STORAGE_KEY = "archflow-arrow-choice";

function loadArrowChoice(type: DiagramType): ArrowChoice {
  const fallback = defaultArrowChoice(type);
  try {
    const raw = window.localStorage.getItem(ARROW_STORAGE_KEY);
    if (!raw) return fallback;
    const all = JSON.parse(raw) as Record<string, Partial<ArrowChoice>>;
    const saved = all[type];
    if (!saved || typeof saved.id !== "string") return fallback;
    const styleCard = STYLE_ARROW_CARDS.find((c) => c.id === saved.id);
    const preset = PRESETS[type].find((p) => p.id === saved.id);
    if (!styleCard && !preset) return fallback;
    const base = styleCard ? { ...styleCard } : notationChoice(preset!, fallback);
    const hex = (v: unknown) => typeof v === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : undefined;
    return {
      ...base,
      motion: typeof saved.motion === "boolean" ? saved.motion : base.motion,
      route: type === "sequence" ? "straight"
        : saved.route === "elbow" || saved.route === "curved" ? saved.route : "straight",
      color: hex(saved.color),
      width: typeof saved.width === "number" && saved.width >= 0.5 && saved.width <= 12
        ? saved.width : base.width,
      packetColor: hex(saved.packetColor) ?? base.packetColor,
      speed: saved.speed === "slow" || saved.speed === "fast" ? saved.speed : "normal",
    };
  } catch {
    return fallback;
  }
}

function persistArrowChoice(type: DiagramType, choice: ArrowChoice) {
  try {
    const raw = window.localStorage.getItem(ARROW_STORAGE_KEY);
    const all = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    all[type] = {
      id: choice.id, motion: choice.motion, route: choice.route,
      color: choice.color, width: choice.width,
      packetColor: choice.packetColor, speed: choice.speed,
    };
    window.localStorage.setItem(ARROW_STORAGE_KEY, JSON.stringify(all));
  } catch { /* storage blocked: choice still applies this session */ }
}

const CHOOSER_BLURB: Record<DiagramType, string> = {
  architecture: "System design — services, databases, queues, scaling.",
  er: "Database tables, keys and relationships.",
  class: "OOP classes, inheritance and associations.",
  sequence: "Who calls whom, step by step over time.",
  flowchart: "Decisions, loops and process flow.",
};

const EXAMPLE_LABEL: Record<DiagramType, string> = {
  architecture: "E-commerce HLD",
  er: "E-commerce Orders",
  class: "Library System",
  sequence: "Login Flow",
  flowchart: "Password Reset",
};

// ---------- SVG marker shapes (drawn manually so exports match) ----------

function trimLen(kind: EdgeMarker | undefined): number {
  switch (kind) {
    case "arrow": case "open": return 11;
    case "triangle": return 16;
    case "diamond": case "diamondHollow": return 17;
    case "crow": case "zeroOrMany": case "oneOrMany": return 17;
    default: return 0;
  }
}

function MarkerShape({ kind, x, y, angle, color, bg }: {
  kind: EdgeMarker | undefined; x: number; y: number; angle: number; color: string; bg: string;
}) {
  if (!kind || kind === "none") return null;
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const px = -uy, py = ux;
  const pt = (back: number, side: number) => `${x - ux * back + px * side},${y - uy * back + py * side}`;
  const common = { stroke: color, strokeWidth: 1.8, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (kind) {
    case "arrow":
      return <polygon points={`${x},${y} ${pt(13, 6)} ${pt(13, -6)}`} fill={color} {...common} />;
    case "open":
      return <polyline points={`${pt(13, 6)} ${x},${y} ${pt(13, -6)}`} fill="none" {...common} />;
    case "triangle":
      return <polygon points={`${x},${y} ${pt(17, 9)} ${pt(17, -9)}`} fill={bg} {...common} />;
    case "diamond":
      return <polygon points={`${x},${y} ${pt(9, 7)} ${pt(18, 0)} ${pt(9, -7)}`} fill={color} {...common} />;
    case "diamondHollow":
      return <polygon points={`${x},${y} ${pt(9, 7)} ${pt(18, 0)} ${pt(9, -7)}`} fill={bg} {...common} />;
    case "one":
      return <line x1={x - ux * 7 + px * 9} y1={y - uy * 7 + py * 9} x2={x - ux * 7 - px * 9} y2={y - uy * 7 - py * 9} {...common} />;
    case "crow":
    case "zeroOrMany":
    case "oneOrMany": {
      const ox = x - ux * 18, oy = y - uy * 18;
      return (
        <g {...common} fill="none">
          <line x1={ox} y1={oy} x2={x} y2={y} />
          <line x1={ox} y1={oy} x2={x + px * 10} y2={y + py * 10} />
          <line x1={ox} y1={oy} x2={x - px * 10} y2={y - py * 10} />
          {kind === "zeroOrMany" && (
            <circle cx={x - ux * 26} cy={y - uy * 26} r={5.5} fill={bg} />
          )}
          {kind === "oneOrMany" && (
            <line x1={x - ux * 25 + px * 9} y1={y - uy * 25 + py * 9} x2={x - ux * 25 - px * 9} y2={y - uy * 25 - py * 9} />
          )}
        </g>
      );
    }
    case "zeroOrOne":
      return (
        <g {...common} fill="none">
          <circle cx={x - ux * 17} cy={y - uy * 17} r={5.5} fill={bg} />
          <line x1={x - ux * 7 + px * 9} y1={y - uy * 7 + py * 9} x2={x - ux * 7 - px * 9} y2={y - uy * 7 - py * 9} />
        </g>
      );
    default:
      return null;
  }
}

/** Live preview of an arrow choice: the real line, symbols and route, with
 * packets actually travelling it when the choice has motion. */
function ArrowPreview({ choice, dark, large = false }: {
  choice: ArrowChoice; dark: boolean; large?: boolean;
}) {
  const lineColor = choice.color ?? (dark ? "#f5f5f4" : "#44403c");
  const packetColor = choice.packetColor ?? (choice.style === "dashed" ? "#f97316" : "#14b8a6");
  const dur = choice.speed === "slow" ? 3.2 : choice.speed === "fast" ? 0.9 : 1.8;
  const self = choice.id === "seq-self";
  const path = self
    ? "M 34 38 V 14 H 104 V 38 H 48"
    : choice.route === "elbow"
      ? "M 12 36 H 70 V 16 H 128"
      : choice.route === "curved"
        ? "M 12 34 Q 70 2 128 24"
        : "M 12 26 H 128";
  const end = self ? { x: 42, y: 38, angle: Math.PI }
    : choice.route === "elbow" ? { x: 128, y: 16, angle: 0 }
    : choice.route === "curved" ? { x: 128, y: 24, angle: Math.atan2(22, 58) }
    : { x: 128, y: 26, angle: 0 };
  const start = self ? { x: 34, y: 38, angle: Math.PI / 2 }
    : choice.route === "elbow" ? { x: 12, y: 36, angle: Math.PI }
    : choice.route === "curved" ? { x: 12, y: 34, angle: Math.atan2(32, -58) }
    : { x: 12, y: 26, angle: Math.PI };
  const bothHeads = choice.marker === "arrow" && choice.startMarker === "arrow";
  return (
    <svg viewBox="0 0 140 52" className={large ? "h-14 w-full" : "h-11 w-full"}
      role="img" aria-label={`${choice.label} arrow preview${choice.motion ? " with motion" : ", no motion"}`}
      data-arrow-preview={choice.id} data-motion={choice.motion ? "on" : "off"}>
      <path d={path} fill="none" stroke={lineColor}
        strokeWidth={Math.min(5, Math.max(2, choice.width ?? 2.2))}
        strokeDasharray={choice.style === "dashed" ? "7 5" : undefined}
        strokeLinecap="round" strokeLinejoin="round" />
      {choice.motion && (
        <g className="af-motion-preview" pointerEvents="none">
          <path d={path} fill="none" stroke={packetColor} strokeWidth={2.6}
            strokeDasharray="2 11" strokeLinecap="round" className="af-flow"
            style={{ animationDuration: `${dur * 0.55}s` }} />
          <circle r={5} fill={packetColor} stroke="#ffffff" strokeWidth={2}>
            <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={path} />
          </circle>
          <circle r={3.4} fill={packetColor} fillOpacity={0.65}>
            <animateMotion dur={`${dur}s`} begin={`${-dur / 2}s`} repeatCount="indefinite" path={path} />
          </circle>
          {bothHeads && (
            <circle r={4} fill={packetColor} fillOpacity={0.85} stroke="#ffffff" strokeWidth={1.6}>
              <animateMotion dur={`${dur}s`} begin={`${-dur / 4}s`} repeatCount="indefinite"
                path={path} keyPoints="1;0" keyTimes="0;1" calcMode="linear" />
            </circle>
          )}
        </g>
      )}
      <MarkerShape kind={choice.marker} x={end.x} y={end.y} angle={end.angle}
        color={lineColor} bg="var(--surface)" />
      <MarkerShape kind={choice.startMarker} x={start.x} y={start.y} angle={start.angle}
        color={lineColor} bg="var(--surface)" />
    </svg>
  );
}

// ---------- node rendering ----------

interface NodeShapeProps {
  node: DNode; dark: boolean; selected: boolean; inMulti: boolean;
  connectSource: boolean; showLifeline: boolean; diagramFont: FontKind;
  iconStyle: "3d" | "flat" | "sketch"; viewK: number;
  onPointerDown: (e: RPointerEvent, node: DNode) => void;
  onDoubleClickNode: (node: DNode) => void;
  onPortPointerDown: (e: RPointerEvent, node: DNode) => void;
  onResizePointerDown: (e: RPointerEvent, node: DNode) => void;
}

function NodeShapeInner({ node, dark, selected, inMulti, connectSource, showLifeline, diagramFont, iconStyle, viewK, onPointerDown, onDoubleClickNode, onPortPointerDown, onResizePointerDown }: NodeShapeProps) {
  const C = paletteFor(dark);
  const tone = toneOf(node);
  const fill = node.fillColor ?? (dark ? tone.dark : tone.light);
  const head = node.strokeColor ?? (dark ? tone.headDark : tone.head);
  const dash = node.strokeStyle === "dashed" ? "8 5" : node.strokeStyle === "dotted" ? "2 5" : undefined;
  const corner = node.edgeStyle === "sharp" ? 0 : 10;
  const h = nodeHeight(node);
  const { x, y, w } = node;
  const cx = x + w / 2;
  const stroke = selected || connectSource ? C.accent : head;
  const sw = selected || connectSource ? Math.max(2.6, node.strokeWidth ?? 0) : (node.strokeWidth ?? 1.8);
  const fontFamily = FONT_STACKS[node.font ?? diagramFont];
  const iconName = node.icon ?? KIND_ICON[node.kind] ?? "service";
  const ports = (
    <g className="export-remove" pointerEvents="none">
      {[[cx, y], [cx, y + h], [x, y + h / 2], [x + w, y + h / 2]].map(([px, py], i) => (
        <circle key={i} cx={px} cy={py} r={4} fill={C.body} stroke={head} strokeWidth={1.8} />
      ))}
    </g>
  );

  const outline = (selected || inMulti) && (
    <g className="export-remove" pointerEvents="none">
      <rect x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx={12}
        fill="none" stroke={C.accent} strokeWidth={1.8} />
      {([[x - 5, y - 5], [x + w + 5, y - 5], [x - 5, y + h + 5]] as [number, number][]).map(([hx, hy], i) => (
        <rect key={i} x={hx - 4} y={hy - 4} width={8} height={8} rx={2}
          fill={C.body} stroke={C.accent} strokeWidth={1.6} />
      ))}
    </g>
  );

  let body: React.ReactNode = null;

  if (isBoundaryKind(node.kind)) {
    const isFragment = node.kind !== "boundary";
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} rx={10} fill={fill} fillOpacity={dark ? 0.35 : 0.45}
          stroke={head} strokeWidth={sw} strokeDasharray="8 5" />
        {isFragment && (
          <>
            <path d={`M ${x} ${y + 22} L ${x + node.kind.length * 9 + 34} ${y + 22} L ${x + node.kind.length * 9 + 22} ${y} L ${x} ${y} Z`}
              fill={head} />
            <text x={x + 10} y={y + 15} fontSize={11} fontWeight={700} fill="#ffffff" letterSpacing={1}>
              {node.kind.toUpperCase()}
            </text>
          </>
        )}
        {!isFragment && (
          <rect x={x + 10} y={y + 9} width={Math.min(w - 20, node.title.length * 8.4 + 22)} height={24}
            rx={12} fill={head} />
        )}
        <text x={isFragment ? x + node.kind.length * 9 + 44 : x + 21} y={y + (isFragment ? 16 : 25)}
          fontSize={13} fontWeight={700} fill={isFragment ? C.ink : "#ffffff"}
          fontFamily={fontFamily} letterSpacing={isFragment ? 0 : 0.4}>
          {trunc(node.title, Math.max(10, Math.floor(w / 8)))}
        </text>
      </>
    );
  } else if (isTableKind(node.kind)) {
    const firstMethod = node.fields.findIndex((f) => f.includes("("));
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} rx={8} fill={C.body} stroke={stroke} strokeWidth={sw} />
        <path d={`M ${x} ${y + 34} L ${x} ${y + 8} Q ${x} ${y} ${x + 8} ${y} L ${x + w - 8} ${y} Q ${x + w} ${y} ${x + w} ${y + 8} L ${x + w} ${y + 34} Z`}
          fill={head} />
        <rect x={x + 7} y={y + 5} width={24} height={24} rx={6} fill="#ffffff" />
        <g transform={`translate(${x + 9}, ${y + 7}) scale(${20 / 48})`}>
          <RealIconGlyph name={iconName} />
        </g>
        <text x={x + 38} y={y + 22} fontSize={14.5} fontWeight={700} fill="#ffffff" fontFamily={fontFamily}>
          {trunc(node.title, 21)}
        </text>
        {node.subtitle && (
          <text x={x + w - 10} y={y + 22} fontSize={10.5} fontStyle="italic" fill="#ffffff" textAnchor="end">
            {node.subtitle}
          </text>
        )}
        {node.fields.map((field, i) => {
          const m = field.match(/\[(PK|FK|UK|NULL)\]\s*$/);
          const badge = m?.[1];
          const text = badge ? field.replace(/\s*\[(PK|FK|UK|NULL)\]\s*$/, "") : field;
          const fy = y + 58 + i * 20;
          return (
            <g key={i}>
              {i === firstMethod && i > 0 && (
                <line x1={x} y1={fy - 15} x2={x + w} y2={fy - 15} stroke={head} strokeWidth={1.2} />
              )}
              <text x={x + 12} y={fy} fontSize={12.5} fill={C.ink} fontFamily="ui-monospace, monospace">
                {trunc(text, badge ? 26 : 32)}
              </text>
              {badge && (
                <>
                  <rect x={x + w - 48} y={fy - 12} width={38} height={16} rx={3} fill={BADGE_COLORS[badge]} />
                  <text x={x + w - 29} y={fy} fontSize={9.5} fontWeight={700} fill="#ffffff" textAnchor="middle">
                    {badge}
                  </text>
                </>
              )}
            </g>
          );
        })}
        {node.fields.length === 0 && (
          <text x={x + 12} y={y + 58} fontSize={12} fill={C.dim}>No fields yet</text>
        )}
      </>
    );
  } else if (node.kind === "participant" || node.kind === "actor") {
    body = (
      <>
        {showLifeline && (
          <line x1={cx} y1={y + h} x2={cx} y2={y + LIFELINE_LEN} stroke={head}
            strokeWidth={1.6} strokeDasharray="7 5" />
        )}
        <rect x={x} y={y} width={w} height={h} rx={10} fill={fill} stroke={stroke} strokeWidth={sw} />
        <g transform={`translate(${cx - 17}, ${y + 4}) scale(${34 / 48})`}>
          <RealIconGlyph name={iconName} />
        </g>
        <text x={cx} y={y + 56} fontSize={13.5} fontWeight={700} fill={C.ink} textAnchor="middle" fontFamily={fontFamily}>
          {trunc(node.title, 20)}
        </text>
        {ports}
      </>
    );
  } else if (node.kind === "brand") {
    if (iconStyle === "3d") {
      // 3D icon node: big shaded icon on an isometric tile, label under it.
      const iconSize = Math.min(w * 0.6, 106);
      const tileY = y + h - 58;
      body = (
        <>
          {(selected || connectSource) && (
            <rect className="export-remove" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={14}
              fill="none" stroke={C.accent} strokeWidth={1.8} strokeDasharray="6 4" />
          )}
          <ellipse cx={cx} cy={tileY + 30} rx={w * 0.34} ry={9} fill="#000000" fillOpacity={dark ? 0.45 : 0.16} />
          <polygon points={`${cx - w * 0.36},${tileY + 14} ${cx},${tileY + 30} ${cx},${tileY + 42} ${cx - w * 0.36},${tileY + 26}`}
            fill={head} />
          <polygon points={`${cx + w * 0.36},${tileY + 14} ${cx},${tileY + 30} ${cx},${tileY + 42} ${cx + w * 0.36},${tileY + 26}`}
            fill={dark ? tone.head : tone.headDark} />
          <polygon points={`${cx - w * 0.36},${tileY + 14} ${cx},${tileY - 2} ${cx + w * 0.36},${tileY + 14} ${cx},${tileY + 30}`}
            fill={fill} stroke={head} strokeWidth={1.4} strokeLinejoin="round" />
          <g transform={`translate(${cx - iconSize / 2}, ${tileY + 8 - iconSize}) scale(${iconSize / 48})`}
            style={{ filter: "drop-shadow(0 5px 4px rgba(0,0,0,0.30))" }}>
            <RealIconGlyph name={iconName} />
          </g>
          <text x={cx} y={y + h - 16} fontSize={Math.max(13, Math.min(16, w * 0.1))} fontWeight={700}
            fill={C.ink} textAnchor="middle" fontFamily={fontFamily}>
            {trunc(node.title, Math.max(10, Math.floor(w / 8)))}
          </text>
          {node.subtitle && (
            <text x={cx} y={y + h - 1} fontSize={10.5} fill={C.dim} textAnchor="middle">
              {trunc(node.subtitle, Math.max(12, Math.floor(w / 6.2)))}
            </text>
          )}
          {ports}
        </>
      );
    } else {
      // Flat / Sketch: logo card, name under the icon.
      const iconSize = Math.min(w * 0.42, 64);
      body = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={12} fill={C.body} stroke={stroke} strokeWidth={sw} />
          <rect x={x} y={y} width={w} height={6} rx={3} fill={head} />
          <g transform={`translate(${cx - iconSize / 2}, ${y + 14}) scale(${iconSize / 48})`}>
            <RealIconGlyph name={iconName} />
          </g>
          <text x={cx} y={y + h - 26} fontSize={14.5} fontWeight={700} fill={C.ink} textAnchor="middle" fontFamily={fontFamily}>
            {trunc(node.title, Math.max(10, Math.floor(w / 8)))}
          </text>
          {node.subtitle && (
            <text x={cx} y={y + h - 10} fontSize={10.5} fill={C.dim} textAnchor="middle">
              {trunc(node.subtitle, Math.max(12, Math.floor(w / 6.2)))}
            </text>
          )}
          {ports}
        </>
      );
    }
    } else if (node.kind === "text") {
    const size = node.fontSize ?? 22;
    const lines = node.title.split("\n");
    body = (
      <>
        {(selected || connectSource) && (
          <rect className="export-remove" x={x - 4} y={y - 2} width={w + 8} height={h + 4} rx={6}
            fill="none" stroke={C.accent} strokeWidth={1.4} strokeDasharray="5 4" />
        )}
        {lines.map((line, i) => (
          <text key={i} x={node.textAlign === "center" ? cx : node.textAlign === "right" ? x + w - 2 : x + 2}
            textAnchor={node.textAlign === "center" ? "middle" : node.textAlign === "right" ? "end" : "start"}
            y={y + size + i * size * 1.3} fontSize={size}
            fontWeight={node.bold ? 800 : 600} fill={node.color ?? C.ink} fontFamily={fontFamily}>
            {line || " "}
          </text>
        ))}
      </>
    );
  } else if (["rect", "ellipse", "diamondShape", "line"].includes(node.kind)) {
    const size = node.fontSize ?? 16;
    const lines = wrapLines(node.title, Math.max(8, Math.floor(w / (size * 0.55))), 4);
    const textY = y + h / 2 - ((lines.length - 1) * size * 1.25) / 2 + size * 0.36;
    let shape: React.ReactNode = null;
    if (node.kind === "rect") {
      shape = <rect x={x} y={y} width={w} height={h} rx={corner} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
    } else if (node.kind === "ellipse") {
      shape = <ellipse cx={cx} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
    } else if (node.kind === "diamondShape") {
      shape = <polygon points={`${cx},${y} ${x + w},${y + h / 2} ${cx},${y + h} ${x},${y + h / 2}`}
        fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />;
    } else {
      shape = <line x1={x} y1={y + h} x2={x + w} y2={y} stroke={node.strokeColor ?? node.color ?? head} strokeWidth={node.strokeWidth ?? 3} strokeDasharray={dash} strokeLinecap="round" />;
    }
    body = (
      <>
        {shape}
        {node.kind !== "line" && lines.map((line, i) => (
          <text key={i} x={node.textAlign === "left" ? x + 12 : node.textAlign === "right" ? x + w - 12 : cx}
            y={textY + i * size * 1.25} fontSize={size}
            fontWeight={node.bold ? 800 : 600} fill={node.color ?? C.ink}
            textAnchor={node.textAlign === "left" ? "start" : node.textAlign === "right" ? "end" : "middle"} fontFamily={fontFamily}>
            {line}
          </text>
        ))}
        {ports}
      </>
    );
    } else if (["terminator", "process", "decision", "io", "subprocess", "document", "connector"].includes(node.kind)) {
    const lines = wrapLines(node.title, node.kind === "decision" ? 15 : 24, 3);
    const textY = y + h / 2 - ((lines.length - 1) * 17) / 2 + 5;
    let shape: React.ReactNode = null;
    if (node.kind === "terminator") {
      shape = <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    } else if (node.kind === "decision") {
      shape = <polygon points={`${cx},${y} ${x + w},${y + h / 2} ${cx},${y + h} ${x},${y + h / 2}`}
        fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
    } else if (node.kind === "io") {
      shape = <polygon points={`${x + 20},${y} ${x + w},${y} ${x + w - 20},${y + h} ${x},${y + h}`}
        fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
    } else if (node.kind === "document") {
      shape = <path d={`M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - 12} Q ${x + w * 0.75} ${y + h + 4} ${cx} ${y + h - 8} Q ${x + w * 0.25} ${y + h - 20} ${x} ${y + h - 12} Z`}
        fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
    } else if (node.kind === "connector") {
      shape = <circle cx={cx} cy={y + h / 2} r={27} fill={fill} stroke={stroke} strokeWidth={sw} />;
    } else {
      shape = (
        <>
          <rect x={x} y={y} width={w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          {node.kind === "subprocess" && (
            <>
              <line x1={x + 15} y1={y} x2={x + 15} y2={y + h} stroke={stroke} strokeWidth={sw} />
              <line x1={x + w - 15} y1={y} x2={x + w - 15} y2={y + h} stroke={stroke} strokeWidth={sw} />
            </>
          )}
        </>
      );
    }
    body = (
      <>
        {shape}
        {lines.map((line, i) => (
          <text key={i} x={cx} y={textY + i * 17} fontSize={13.5} fontWeight={600}
            fill={C.ink} textAnchor="middle" fontFamily={fontFamily}>{line}</text>
        ))}
      </>
    );
  } else if (node.kind === "sticky") {
    const lines = wrapLines(node.title, Math.max(8, Math.floor(w / 9)), 6);
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} rx={corner} fill={node.fillColor ?? "#fef08a"}
          stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        <path d={`M ${x + w - 22} ${y + h} L ${x + w} ${y + h - 22} L ${x + w} ${y + h} Z`} fill="#000000" fillOpacity={0.12} />
        {lines.map((line, i) => (
          <text key={i} x={x + 14} y={y + 30 + i * 20} fontSize={15} fontWeight={600}
            fill={node.color ?? "#422006"} fontFamily={fontFamily}>{line}</text>
        ))}
        {(node.fields ?? []).map((f, i) => (
          <text key={`f${i}`} x={x + 14} y={y + 30 + lines.length * 20 + 6 + i * 19} fontSize={13}
            fill={node.color ?? "#713f12"} fontFamily={fontFamily}>{trunc(f, 30)}</text>
        ))}
        {ports}
      </>
    );
  } else if (node.kind === "draw") {
    const pts = (node.points ?? "").trim();
    body = (
      <>
        {pts
          ? <polyline points={pts} transform={`translate(${x}, ${y})`} fill="none"
              stroke={node.strokeColor ?? node.color ?? head} strokeWidth={node.strokeWidth ?? 3}
              strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
          : <circle cx={cx} cy={y + h / 2} r={4} fill={head} />}
      </>
    );
  } else if (node.kind === "note") {
    body = (
      <>
        <path d={`M ${x} ${y} L ${x + w - 18} ${y} L ${x + w} ${y + 18} L ${x + w} ${y + h} L ${x} ${y + h} Z`}
          fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <path d={`M ${x + w - 18} ${y} L ${x + w - 18} ${y + 18} L ${x + w} ${y + 18}`}
          fill="none" stroke={stroke} strokeWidth={sw} />
        <text x={x + 12} y={y + 22} fontSize={13} fontWeight={700} fill={C.ink} fontFamily={fontFamily}>{trunc(node.title, 22)}</text>
        {node.fields.map((f, i) => (
          <text key={i} x={x + 12} y={y + 44 + i * 18} fontSize={12} fill={C.dim}>{trunc(f, 28)}</text>
        ))}
      </>
    );
  } else {
    // Architecture component card: category stripe, real icon tile, name, tag.
    const tile = 50;
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} rx={12} fill={fill} stroke={stroke} strokeWidth={sw} />
        <path d={`M ${x + 6} ${y} L ${x + 12} ${y} L ${x + 12} ${y + h} L ${x + 6} ${y + h} A 12 12 0 0 1 ${x} ${y + h - 12} L ${x} ${y + 12} A 12 12 0 0 1 ${x + 6} ${y} Z`}
          fill={head} />
        <rect x={x + 18} y={y + (h - tile) / 2} width={tile} height={tile} rx={11}
          fill={C.body} stroke={head} strokeWidth={1.4} />
        <g transform={`translate(${x + 22}, ${y + (h - tile) / 2 + 4}) scale(${42 / 48})`}
          style={iconStyle === "3d" ? { filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.30))" } : undefined}>
          <RealIconGlyph name={iconName} />
        </g>
        <text x={x + 80} y={node.subtitle ? y + h / 2 - 3 : y + h / 2 + 5}
          fontSize={15} fontWeight={700} fill={C.ink} fontFamily={fontFamily}>
          {trunc(node.title, Math.max(10, Math.floor((w - 88) / 8.4)))}
        </text>
        {node.subtitle && (
          <text x={x + 80} y={y + h / 2 + 17} fontSize={11.5} fill={C.dim}>
            {trunc(node.subtitle, Math.max(12, Math.floor((w - 88) / 6.4)))}
          </text>
        )}
        {ports}
      </>
    );
  }

  return (
    <g className="af-node" role="button" tabIndex={0} opacity={node.opacity ?? 1}
      aria-label={`Component ${node.title}${node.locked ? " (locked)" : ""}`}
      onPointerDown={(e) => onPointerDown(e, node)}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClickNode(node); }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPointerDown(
            { stopPropagation: () => {}, shiftKey: e.shiftKey, clientX: 0, clientY: 0, pointerId: -1 } as RPointerEvent,
            node,
          );
        }
      }}>
      <title>{node.title}</title>
      {/* Full-bbox hit area: 3D icon nodes have transparent gaps a fingertip
          would otherwise fall through to the canvas. */}
      <rect className="export-remove" x={x} y={y} width={w} height={h} fill="transparent" />
      {outline}
      {body}
      {node.locked && (
        <g className="export-remove" pointerEvents="none" transform={`translate(${x + w - 20}, ${y + 4})`}>
          <rect width={16} height={16} rx={4} fill={C.body} stroke={head} strokeWidth={1.2} />
          <path d="M5 8V6a3 3 0 0 1 6 0v2M4 8h8v6H4Z" fill="none" stroke={head} strokeWidth={1.4} />
        </g>
      )}
      {(selected || connectSource) && (() => {
        // Screen-constant touch targets: ~44px hit circles whatever the zoom.
        const hitR = Math.min(46, Math.max(15, 23 / viewK));
        const dotR = Math.min(9, Math.max(4, 6 / viewK));
        const pts: [number, number][] = [[cx, y], [cx, y + h], [x, y + h / 2], [x + w, y + h / 2]];
        return (
          <g className="export-remove">
            {pts.map(([px, py], i) => (
              <g key={i} role="button" aria-label={`Connect from ${node.title}`}
                style={{ cursor: "crosshair", touchAction: "none" }}
                onPointerDown={(e) => onPortPointerDown(e, node)}>
                <circle cx={px} cy={py} r={hitR} fill="transparent" />
                <circle cx={px} cy={py} r={dotR} fill={C.body} stroke={C.accent}
                  strokeWidth={Math.max(1.6, 2.2 / viewK)} pointerEvents="none" />
              </g>
            ))}
            {selected && !connectSource && (
              <g role="button" aria-label={`Resize ${node.title}`}
                style={{ cursor: "nwse-resize", touchAction: "none" }}
                onPointerDown={(e) => onResizePointerDown(e, node)}>
                <circle cx={x + w + 5} cy={y + h + 5} r={hitR} fill="transparent" />
                <rect x={x + w + 5 - dotR} y={y + h + 5 - dotR} width={dotR * 2} height={dotR * 2}
                  rx={dotR * 0.45} fill={C.body} stroke={C.accent}
                  strokeWidth={Math.max(1.6, 2.2 / viewK)} pointerEvents="none" />
              </g>
            )}
          </g>
        );
      })()}
    </g>
  );
}

// Memoised so pinch/pan (transform-only) and dragging one node do not
// re-render every other node on a 30+ component canvas. viewK only matters
// for the selected/connect-source node (its port sizes), so it is compared
// only then.
const NodeShape = memo(NodeShapeInner, (a, b) =>
  a.node === b.node && a.dark === b.dark && a.selected === b.selected &&
  a.inMulti === b.inMulti && a.connectSource === b.connectSource &&
  a.showLifeline === b.showLifeline && a.diagramFont === b.diagramFont &&
  a.iconStyle === b.iconStyle &&
  (!(a.selected || a.connectSource) || Math.abs(a.viewK - b.viewK) < 0.02));

/**
 * Lazy category section for the icon library: tiles (each an inline SVG)
 * only enter the DOM when the section scrolls near the viewport, so the
 * ~130-tile library does not pay full render cost up front. Search and
 * category-filter views render directly (small result sets).
 */
function LazyCategory({ title, count, children }: {
  title: string; count: number; children: () => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) setVisible(true); },
      { rootMargin: "500px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return (
    <div ref={ref} className="mb-3">
      <h3 className="mb-2 mt-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.09em] text-[var(--dim)]">
        {title}
      </h3>
      {visible ? children() : (
        <div aria-hidden="true" className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-3">
          {Array.from({ length: Math.min(count, 8) }).map((_, i) => (
            <div key={i} className="h-[104px] rounded-2xl border border-[var(--border)] bg-[var(--surface2)] opacity-50 lg:h-[98px]" />
          ))}
        </div>
      )}

    </div>
  );
}

// ---------- main app ----------

interface Snapshot { type: DiagramType; name: string; nodes: DNode[]; edges: DEdge[]; font: FontKind; iconStyle: "3d" | "flat" | "sketch" }
type Tool = "select" | "hand" | "rect" | "diamond" | "ellipse" | "arrow" | "line" | "text" | "eraser" | "lasso" | "draw" | "sticky" | "lock";
type Selection = { kind: "node" | "edge"; id: string } | null;

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function boundsOf(data: DiagramData, type: DiagramType) {
  if (data.nodes.length === 0) return { minX: 0, minY: 0, maxX: 900, maxY: 600 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const nd of data.nodes) {
    minX = Math.min(minX, nd.x); minY = Math.min(minY, nd.y);
    maxX = Math.max(maxX, nd.x + nd.w);
    const bottom = type === "sequence" && (nd.kind === "participant" || nd.kind === "actor")
      ? nd.y + LIFELINE_LEN : nd.y + nodeHeight(nd);
    maxY = Math.max(maxY, bottom);
  }
  return { minX, minY, maxX, maxY };
}

export function App() {
  const initial = useMemo(() => templateFor("architecture", "blank"), []);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("archflow-theme");
      if (saved) return saved === "dark";
    } catch { /* storage blocked */ }
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  });
  const [type, setType] = useState<DiagramType>("architecture");
  const [name, setName] = useState(initial.name);
  const [nodes, setNodes] = useState<DNode[]>(initial.data.nodes);
  const [edges, setEdges] = useState<DEdge[]>(initial.data.edges);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [savedUpdatedAt, setSavedUpdatedAt] = useState<string | null>(null);
  const [savedRevision, setSavedRevision] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);
  // Dashboard-first on load (matches the zip): chooser cards first, then
  // the editor. A restored local draft still loads underneath it.
  const [showDashboard, setShowDashboard] = useState(true);
  const [showChooser, setShowChooser] = useState(false);
  const [dashSort, setDashSort] = useState<"recent" | "name" | "type">("recent");
  const [renameId, setRenameId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState("");
  const [diagramSearch, setDiagramSearch] = useState("");
  const [diagramTypeFilter, setDiagramTypeFilter] = useState<"all" | DiagramType>("all");
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Blank canvas — tap an icon to start");
  const [selection, setSelection] = useState<Selection>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSource, setConnectSource] = useState<string | null>(null);
  const [view, setView] = useState({ x: 24, y: 24, k: 0.8 });
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [snap, setSnap] = useState(true);
  const [autosave, setAutosave] = useState(true);
  const [showDiagrams, setShowDiagrams] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [tool, setToolState] = useState<Tool>("select");
  const [diagramFont, setDiagramFont] = useState<FontKind>("sans");
  const [canvasBg, setCanvasBg] = useState<string>("");
  const [iconStyle, setIconStyle] = useState<"3d" | "flat" | "sketch">("3d");
  const sketch = iconStyle === "sketch";
  const [motion, setMotion] = useState<boolean>(() =>
    typeof window === "undefined" || !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  // Arrow chooser: the remembered choice for the next connection (per
  // diagram type, persisted), plus the chooser panel's working choice.
  const [nextArrowChoice, setNextArrowChoice] = useState<ArrowChoice>(
    () => loadArrowChoice("architecture"));
  const [chooserChoice, setChooserChoice] = useState<ArrowChoice>(
    () => loadArrowChoice("architecture"));
  const [showArrowChooser, setShowArrowChooser] = useState(false);
  const [arrowChooserEdgeId, setArrowChooserEdgeId] = useState<string | null>(null);
  const [playStep, setPlayStep] = useState<number | null>(null);
  const [playPlaying, setPlayPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<"slow" | "normal" | "fast">("normal");
  const [preview, setPreview] = useState<{ x: number; y: number; targetId: string | null } | null>(null);
  const connectDragRef = useRef<{ sourceId: string; moved: boolean } | null>(null);
  const [showExplain, setShowExplain] = useState(false);
  const [exportExplain, setExportExplain] = useState(true);
  const [exportTransparent, setExportTransparent] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const lastEdgeTapRef = useRef<{ id: string; at: number } | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [favIcons, setFavIcons] = useState<string[]>(() => {
    try { return JSON.parse(window.localStorage.getItem("archflow-fav-icons") ?? "[]") as string[]; } catch { return []; }
  });
  const [recentIcons, setRecentIcons] = useState<string[]>(() => {
    try { return JSON.parse(window.localStorage.getItem("archflow-recent-icons") ?? "[]") as string[]; } catch { return []; }
  });
  // Video export
  const [showVideo, setShowVideo] = useState(false);
  const [videoSize, setVideoSize] = useState<"720p" | "1080p" | "vertical">("1080p");
  const [videoSpeed, setVideoSpeed] = useState<"slow" | "normal" | "fast">("normal");
  const [videoExplain, setVideoExplain] = useState(true);
  const [videoTitle, setVideoTitle] = useState(true);
  const [videoPhase, setVideoPhase] = useState<"options" | "recording" | "done">("options");
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoResult, setVideoResult] = useState<{
    url: string; blob: Blob; size: number; duration: number; format: string;
    filename: string; width: number; height: number; bitrate: number;
  } | null>(null);
  const videoCancelRef = useRef(false);

  // ----- mobile-perfect shell state -----
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches);
  const [sheetSnap, setSheetSnap] = useState<"peek" | "half" | "full">("peek");
  const [sheetDragH, setSheetDragH] = useState<number | null>(null);
  const [propsOpen, setPropsOpen] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showDesktopMore, setShowDesktopMore] = useState(false);
  const [showShapes, setShowShapes] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ nodeId: string; x: number; y: number } | null>(null);
  const [lasso, setLasso] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [kbInset, setKbInset] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All");
  const [libDrag, setLibDrag] = useState<{ item: PaletteItem; x: number; y: number } | null>(null);
  const [libLiftKey, setLibLiftKey] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Track the on-screen keyboard so edit bars/sheets sit above it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      setKbInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    };
    onResize();
    vv.addEventListener("resize", onResize);
    vv.addEventListener("scroll", onResize);
    return () => {
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", onResize);
    };
  }, []);

  useEffect(() => { setActiveCategory("All"); }, [type]);

  // Each diagram type remembers its own arrow choice.
  useEffect(() => {
    const loaded = loadArrowChoice(type);
    setNextArrowChoice(loaded);
    setChooserChoice(loaded);
    setShowArrowChooser(false);
    setArrowChooserEdgeId(null);
  }, [type]);

  function setTool(t: Tool) {
    setToolState(t);
    setConnectMode(t === "arrow");
    if (t !== "arrow") setConnectSource(null);
  }

  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const menuSheetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: "node" | "pan"; startX: number; startY: number; moved: boolean;
    orig: Map<string, { x: number; y: number }>; origView: { x: number; y: number };
    pointerType?: string; nodeId?: string;
  } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; view: { x: number; y: number; k: number }; cx: number; cy: number } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const longPressRef = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number; nodeId: string } | null>(null);
  const lastTapRef = useRef<{ nodeId: string; at: number; x: number; y: number } | null>(null);
  const resizeRef = useRef<{ nodeId: string; startX: number; startY: number; origW: number; origH: number; moved: boolean } | null>(null);
  const lassoRef = useRef<{ x1: number; y1: number } | null>(null);
  const spaceRef = useRef(false);
  const paletteRef = useRef<HTMLElement | null>(null);
  const sheetDragRef = useRef<{ startY: number; startH: number; moved: boolean } | null>(null);
  const sheetSwipeRef = useRef<{ startY: number } | null>(null);
  const libPressRef = useRef<{
    item: PaletteItem; key: string; startX: number; startY: number;
    timer: ReturnType<typeof setTimeout>; dragging: boolean;
  } | null>(null);
  const suppressTileClickRef = useRef(0);

  function cancelLongPress() {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current.timer);
      longPressRef.current = null;
    }
  }
  const clipboardRef = useRef<DiagramData | null>(null);
  const coalesceRef = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const savingRef = useRef(false);
  const stateRef = useRef({ type, name, nodes, edges, savedId, savedUpdatedAt, savedRevision, dirty, diagramFont, iconStyle, view, canvasBg });
  stateRef.current = { type, name, nodes, edges, savedId, savedUpdatedAt, savedRevision, dirty, diagramFont, iconStyle, view, canvasBg };

  // Bundled handwritten font (Caveat) for diagram text.
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `@font-face { font-family: 'ArchFlow Hand'; src: url(${caveatUrl}) format('woff2'); font-weight: 400 700; font-display: swap; }`;
    document.head.appendChild(style);
    return () => { style.remove(); };
  }, []);

  const queryClient = useQueryClient();
  const savedList = useQuery({ queryKey: ["diagrams"], queryFn: () => api.listDiagrams({}) });

  const C = paletteFor(dark);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = selection?.kind === "node" ? nodeById.get(selection.id) : undefined;
  const selectedEdge = selection?.kind === "edge" ? edges.find((e) => e.id === selection.id) : undefined;

  useEffect(() => {
    try { window.localStorage.setItem("archflow-theme", dark ? "dark" : "light"); } catch { /* ignore */ }
  }, [dark]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // ----- history -----
  const snapshot = (): Snapshot => clone({ type, name, nodes, edges, font: diagramFont, iconStyle });
  function pushHistory(coalesceKey?: string) {
    const now = Date.now();
    if (coalesceKey && coalesceRef.current.key === coalesceKey && now - coalesceRef.current.at < 900) {
      coalesceRef.current.at = now;
      return;
    }
    coalesceRef.current = { key: coalesceKey ?? "", at: now };
    setPast((p) => [...p.slice(-59), snapshot()]);
    setFuture([]);
  }
  function applySnapshot(s: Snapshot) {
    setType(s.type); setName(s.name); setNodes(clone(s.nodes)); setEdges(clone(s.edges));
    setDiagramFont(s.font ?? "sans"); setIconStyle(s.iconStyle ?? "3d");
    setSelection(null); setMulti([]); setDirty(true);
  }
  function undo() {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture((f) => [snapshot(), ...f]);
    applySnapshot(prev);
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast((p) => [...p, snapshot()]);
    applySnapshot(next);
  }

  // ----- view -----
  // Height of canvas actually visible on a phone (library peek + tool pill
  // float over the bottom), so fit/place/zoom centre in the visible area.
  function visibleCanvasH(wrap: HTMLDivElement) {
    return isMobile ? Math.max(180, wrap.clientHeight - 284) : wrap.clientHeight;
  }
  function fitTo(data: DiagramData, forType: DiagramType) {
    const wrap = wrapRef.current;
    if (!wrap || wrap.clientWidth === 0) return;
    if (data.nodes.length === 0) {
      setView({ x: 20, y: 20, k: isMobile ? 0.85 : 1 });
      return;
    }
    const b = boundsOf(data, forType);
    const bw = Math.max(b.maxX - b.minX, 100), bh = Math.max(b.maxY - b.minY, 100);
    const visH = visibleCanvasH(wrap);
    const k = Math.min((wrap.clientWidth - 28) / bw, (visH - 28) / bh, 1.15);
    const kk = Math.max(0.1, k);
    setView({
      k: kk,
      x: (wrap.clientWidth - bw * kk) / 2 - b.minX * kk,
      y: (visH - bh * kk) / 2 - b.minY * kk,
    });
  }
  useEffect(() => {
    const t = setTimeout(() => fitTo(initial.data, "architecture"), 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function zoomBy(factor: number, cx?: number, cy?: number) {
    const wrap = wrapRef.current;
    const px = cx ?? (wrap ? wrap.clientWidth / 2 : 300);
    const py = cy ?? (wrap ? visibleCanvasH(wrap) / 2 : 300);
    setView((v) => {
      const k = Math.min(2.5, Math.max(0.12, v.k * factor));
      const wx = (px - v.x) / v.k, wy = (py - v.y) / v.k;
      return { k, x: px - wx * k, y: py - wy * k };
    });
  }

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const rect = svg.getBoundingClientRect();
      // Trackpad pinch arrives as ctrl+wheel: zoom proportionally, smoothly.
      const factor = ev.ctrlKey
        ? Math.exp(-ev.deltaY * 0.01)
        : ev.deltaY < 0 ? 1.12 : 0.89;
      zoomBy(factor, ev.clientX - rect.left, ev.clientY - rect.top);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  // ----- loading / templates -----
  function loadDiagram(nextType: DiagramType, nextName: string, data: DiagramData, id: number | null, status: string) {
    setType(nextType); setName(nextName);
    setNodes(clone(data.nodes)); setEdges(clone(data.edges));
    setDiagramFont(data.settings?.font ?? "sans");
    setIconStyle(data.settings?.iconStyle ?? (data.settings?.sketch ? "sketch" : "3d"));
    setCanvasBg(data.settings?.canvasBg ?? "");
    setEditingId(null);
    const vp = (data.settings as { viewport?: { x: number; y: number; k: number } } | undefined)?.viewport;
    if (vp && Number.isFinite(vp.x) && Number.isFinite(vp.y) && vp.k > 0) {
      requestAnimationFrame(() => setView({ x: vp.x, y: vp.y, k: Math.min(2.5, Math.max(0.1, vp.k)) }));
    }
    setSavedId(id); setSavedUpdatedAt(null); setSavedRevision(null); setConflict(false);
    setDirty(false); setSaveStatus(status);
    setSelection(null); setMulti([]); setConnectMode(false); setConnectSource(null);
    setPropsOpen(false); setShowMenu(false); setContextMenu(null); setSheetSnap("peek");
    setShowArrowChooser(false); setArrowChooserEdgeId(null);
    requestAnimationFrame(() => fitTo(data, nextType));
  }
  function loadTemplate(forType: DiagramType, variant: TemplateVariant) {
    pushHistory();
    const t = templateFor(forType, variant);
    if (variant === "uber") { setDark(true); setShowExplain(false); }
    loadDiagram(forType, t.name, t.data, null,
      variant === "blank" ? "Blank diagram — not saved yet" : "Template — not saved yet");
    setToast(variant === "blank" ? "Blank canvas ready. Tap a 3D icon to place it." : "Example loaded. Edit it, or start blank and build your own.");
  }

  // ----- node / edge editing -----
  const snapVal = (v: number) => (snap ? Math.round(v / 10) * 10 : Math.round(v));

  function addNode(item: PaletteItem, at?: { x: number; y: number }) {
    const wrap = wrapRef.current;
    const col = nodes.length % 3;
    const row = Math.floor(nodes.length / 3) % 3;
    const center = wrap
      ? { x: (wrap.clientWidth / 2 - view.x) / view.k, y: (visibleCanvasH(wrap) / 2 - view.y) / view.k }
      : { x: 400, y: 300 };
    // Phones: first icon dead-centre, next ones spiral around it so nothing
    // lands half off the narrow screen. Desktop keeps its 3-column spread.
    const mobileOffsets: [number, number][] = [
      [0, 0], [0, 205], [0, -205], [-185, 105], [185, 105], [-185, -105], [185, -105], [0, 410],
    ];
    const mo = mobileOffsets[nodes.length % mobileOffsets.length]!;
    const pos = at ?? (isMobile
      ? { x: center.x - item.w / 2 + mo[0], y: center.y - 70 + mo[1] }
      : {
          x: center.x - item.w / 2 + (col - 1) * (item.w + 40),
          y: center.y - 70 + (row - 1) * 170,
        });
    if (isMobile && !at && wrap) {
      // Keep the new icon fully inside the visible canvas (above the sheet
      // and selection/tool bars) instead of half-hidden under chrome.
      const maxScreenY = Math.max(8, visibleCanvasH(wrap) - 190);
      const screenY = pos.y * view.k + view.y;
      if (screenY > maxScreenY) pos.y = (maxScreenY - view.y) / view.k;
      if (screenY < 8) pos.y = (8 - view.y) / view.k;
      const screenX = pos.x * view.k + view.x;
      const maxScreenX = Math.max(8, wrap.clientWidth - item.w * view.k - 8);
      if (screenX > maxScreenX) pos.x = (maxScreenX - view.x) / view.k;
      if (screenX < 8) pos.x = (8 - view.x) / view.k;
    }
    const node: DNode = {
      id: uid("n"), kind: item.kind, title: item.title ?? item.label,
      subtitle: item.subtitle, x: snapVal(pos.x), y: snapVal(pos.y),
      w: item.w, h: item.h, fields: [...item.fields], tone: item.tone, icon: item.icon,
    };
    pushHistory();
    const key = `${item.label}|${item.icon}`;
    setRecentIcons((r) => {
      const next = [key, ...r.filter((k) => k !== key)].slice(0, 8);
      try { window.localStorage.setItem("archflow-recent-icons", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    setNodes((ns) => [...ns, node]);
    // Select it (selection bar on phones; Properties is its own sheet, opened
    // on demand, so it never pops up while dragging).
    setSelection({ kind: "node", id: node.id });
    setMulti([node.id]);
    setDirty(true);
    if (isMobile) setSheetSnap("peek");
  }

  function updateNode(id: string, patch: Partial<DNode>, coalesceKey?: string) {
    pushHistory(coalesceKey ?? `node-${id}`);
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    setDirty(true);
  }
  function updateEdge(id: string, patch: Partial<DEdge>, coalesceKey?: string) {
    pushHistory(coalesceKey ?? `edge-${id}`);
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    setDirty(true);
  }

  function deleteSelection() {
    if (selection?.kind === "node" && nodeById.get(selection.id)?.locked && multi.length <= 1) {
      setToast("Locked — unlock it first (Lock tool or Properties)."); return;
    }
    if (selection?.kind === "edge") {
      pushHistory();
      setEdges((es) => es.filter((e) => e.id !== selection.id));
      setSelection(null); setDirty(true);
      return;
    }
    const ids = multi.length > 0 ? multi : selection?.kind === "node" ? [selection.id] : [];
    if (ids.length === 0) return;
    pushHistory();
    const idSet = new Set(ids);
    setNodes((ns) => ns.filter((n) => !idSet.has(n.id)));
    setEdges((es) => es.filter((e) => !idSet.has(e.source) && !idSet.has(e.target)));
    setSelection(null); setMulti([]); setDirty(true);
    setToast(ids.length > 1 ? `${ids.length} components deleted.` : "Component deleted.");
  }

  function deleteNodeById(id: string) {
    if (nodeById.get(id)?.locked) { setToast("Locked — unlock it first."); return; }
    pushHistory();
    setNodes((ns) => ns.filter((n) => n.id !== id));
    setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
    setSelection(null); setMulti([]); setDirty(true);
    setToast("Component deleted.");
  }
  function reverseEdge(edge: DEdge) {
    updateEdge(edge.id, {
      source: edge.target, target: edge.source,
      marker: edge.startMarker ?? "none", startMarker: edge.marker,
      startLabel: edge.endLabel, endLabel: edge.startLabel,
    });
    setToast("Arrow direction reversed.");
  }

  // ----- arrow chooser actions -----
  function rememberArrowChoice(choice: ArrowChoice) {
    setNextArrowChoice(choice);
    persistArrowChoice(type, choice);
    if (choice.motion) setMotion(true);
  }

  function openArrowChooser(edge?: DEdge) {
    setChooserChoice(edge ? arrowChoiceFromEdge(edge, type) : nextArrowChoice);
    setArrowChooserEdgeId(edge?.id ?? null);
    if (edge) { setSelection({ kind: "edge", id: edge.id }); setMulti([]); }
    setShowShapes(false); setShowMenu(false); setShowDesktopMore(false);
    if (isMobile) setPropsOpen(false);
    setShowArrowChooser(true);
  }

  function closeArrowChooser() {
    setShowArrowChooser(false);
    setArrowChooserEdgeId(null);
  }

  /** Apply a chooser change: remembers it for the next connection and, when
   * the chooser was opened from a selected arrow, restyles that arrow. */
  function applyChooserChoice(choice: ArrowChoice) {
    setChooserChoice(choice);
    rememberArrowChoice(choice);
    const edge = arrowChooserEdgeId
      ? edges.find((e) => e.id === arrowChooserEdgeId) : undefined;
    if (!edge) return;
    const knownLabels = new Set([
      "", "calls", "message", "self message", "relates · 1 — 0..*", "Association",
      ...STYLE_ARROW_CARDS.map((c) => c.text ?? ""),
      ...Object.values(PRESETS).flatMap((list) => list.map((p) => p.text ?? "")),
    ]);
    const label = knownLabels.has(edge.label.trim()) && choice.text != null
      ? choice.text : edge.label;
    updateEdge(edge.id, { ...arrowPatch(choice), label }, `arrow-chooser-${edge.id}`);
  }

  function applyArrowToAll() {
    if (edges.length === 0) return;
    pushHistory();
    const patch = arrowPatch(chooserChoice);
    setEdges((es) => es.map((e) => ({ ...e, ...patch })));
    rememberArrowChoice(chooserChoice);
    setDirty(true);
    setToast(`${chooserChoice.label} applied to all ${edges.length} arrow${edges.length === 1 ? "" : "s"}. Labels kept.`);
  }

  function startConnectingWithChoice() {
    rememberArrowChoice(chooserChoice);
    closeArrowChooser();
    setTool("arrow");
    setConnectSource(null);
    setToast(`${chooserChoice.label} arrow${chooserChoice.motion ? " (motion on)" : " (no motion)"}: tap the source, then the target — or drag between them.`);
  }

  function deleteEdgeById(id: string) {
    pushHistory();
    setEdges((es) => es.filter((e) => e.id !== id));
    setSelection(null); setDirty(true);
    setToast("Connection deleted.");
  }

  function worldPoint(e: RPointerEvent) {
    const rect = svgRef.current?.getBoundingClientRect();
    return {
      x: (e.clientX - (rect?.left ?? 0) - view.x) / view.k,
      y: (e.clientY - (rect?.top ?? 0) - view.y) / view.k,
    };
  }

  function startInlineEdit(node: DNode) {
    setContextMenu(null);
    setPropsOpen(false);
    if (isMobile) setSheetSnap("peek");
    setSelection({ kind: "node", id: node.id });
    setMulti([node.id]);
    setEditDraft(node.title);
    setEditingId(node.id);
  }
  function commitInlineEdit() {
    if (!editingId) return;
    const node = nodeById.get(editingId);
    setEditingId(null);
    if (!node) return;
    const title = editDraft.trim() === "" && node.kind === "text" ? "Text" : editDraft;
    if (title === node.title) return;
    const patch: Partial<DNode> = { title };
    if (node.kind === "text") {
      const size = node.fontSize ?? 22;
      const longest = Math.max(...title.split("\n").map((l) => l.length), 4);
      patch.w = Math.ceil(longest * size * 0.52) + 16;
    }
    updateNode(node.id, patch, `inline-${node.id}`);
  }

  function addTextAt(x: number, y: number) {
    const node: DNode = {
      id: uid("n"), kind: "text", title: "Write here", subtitle: "",
      x: snapVal(x), y: snapVal(y), w: 150, fields: [], tone: "stone",
      font: diagramFont === "sans" ? "hand" : diagramFont, fontSize: 24,
    };
    pushHistory();
    setNodes((ns) => [...ns, node]);
    setDirty(true);
    setTool("select");
    startInlineEdit(node);
  }

  function addShapeAt(kind: "rect" | "ellipse" | "diamondShape" | "line", x: number, y: number) {
    const labels = { rect: "Rectangle", ellipse: "Ellipse", diamondShape: "Decision", line: "" };
    const node: DNode = {
      id: uid("n"), kind, title: labels[kind], subtitle: "",
      x: snapVal(x - 95), y: snapVal(y - 46), w: 190, h: 92, fields: [],
      tone: kind === "diamondShape" ? "amber" : kind === "ellipse" ? "emerald" : "sky",
      fontSize: 16,
    };
    pushHistory();
    setNodes((ns) => [...ns, node]);
    setSelection({ kind: "node", id: node.id });
    setMulti([node.id]);
    setDirty(true);
    setTool("select");
  }

  function addStickyAt(x: number, y: number) {
    const node: DNode = {
      id: uid("n"), kind: "sticky", title: "Write note", subtitle: "",
      x: snapVal(x - 95), y: snapVal(y - 60), w: 190, h: 120, fields: [], tone: "amber",
      fillColor: "#fef08a", fontSize: 15,
    };
    pushHistory();
    setNodes((ns) => [...ns, node]);
    setSelection({ kind: "node", id: node.id }); setMulti([node.id]);
    setDirty(true); setTool("select"); startInlineEdit(node);
  }

  const drawRef = useRef<{ id: string; pts: [number, number][] } | null>(null);
  function startDrawAt(p: { x: number; y: number }) {
    const node: DNode = {
      id: uid("n"), kind: "draw", title: "Drawing", subtitle: "",
      x: Math.round(p.x), y: Math.round(p.y), w: 10, h: 10, fields: [], tone: "stone",
      strokeColor: dark ? "#f5f5f4" : "#1c1917", strokeWidth: 3, points: "0,0",
    };
    pushHistory();
    drawRef.current = { id: node.id, pts: [[0, 0]] };
    setNodes((ns) => [...ns, node]);
    setSelection({ kind: "node", id: node.id }); setMulti([node.id]); setDirty(true);
  }
  function extendDraw(p: { x: number; y: number }) {
    const d = drawRef.current; if (!d) return;
    const node = nodeById.get(d.id); if (!node) return;
    const rel: [number, number] = [Math.round(p.x - node.x), Math.round(p.y - node.y)];
    const last = d.pts[d.pts.length - 1]!;
    if (Math.hypot(rel[0] - last[0], rel[1] - last[1]) < 3) return;
    d.pts.push(rel);
    const xs = d.pts.map((q) => q[0]), ys = d.pts.map((q) => q[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    setNodes((ns) => ns.map((n) => n.id === d.id ? {
      ...n, x: n.x + Math.min(0, minX), y: n.y + Math.min(0, minY),
      w: Math.max(10, Math.max(...xs) - Math.min(0, minX)),
      h: Math.max(10, Math.max(...ys) - Math.min(0, minY)),
      points: d.pts.map((q) => `${q[0] - Math.min(0, minX)},${q[1] - Math.min(0, minY)}`).join(" "),
    } : n));
    if (minX < 0 || minY < 0) {
      d.pts = d.pts.map((q) => [q[0] - Math.min(0, minX), q[1] - Math.min(0, minY)]);
    }
    setDirty(true);
  }

  function copySelection() {
    const ids = multi.length > 0 ? multi : selection?.kind === "node" ? [selection.id] : [];
    if (ids.length === 0) { setToast("Select a component first, then copy."); return; }
    const idSet = new Set(ids);
    clipboardRef.current = {
      nodes: clone(nodes.filter((n) => idSet.has(n.id))),
      edges: clone(edges.filter((e) => idSet.has(e.source) && idSet.has(e.target))),
    };
    setToast(ids.length > 1 ? `${ids.length} components copied.` : "Component copied.");
  }

  function pasteClipboard() {
    const clip = clipboardRef.current;
    if (!clip || clip.nodes.length === 0) { setToast("Nothing copied yet. Select a component and press Copy."); return; }
    pushHistory();
    const idMap = new Map<string, string>();
    const newNodes = clip.nodes.map((n) => {
      const id = uid("n");
      idMap.set(n.id, id);
      return { ...clone(n), id, x: n.x + 36, y: n.y + 36 };
    });
    const newEdges = clip.edges.map((e) => ({
      ...clone(e), id: uid("e"),
      source: idMap.get(e.source) ?? e.source, target: idMap.get(e.target) ?? e.target,
    }));
    setNodes((ns) => [...ns, ...newNodes]);
    setEdges((es) => [...es, ...newEdges]);
    setMulti(newNodes.map((n) => n.id));
    const first = newNodes[0];
    if (first) setSelection({ kind: "node", id: first.id });
    setDirty(true);
  }

  function duplicateSelection() {
    copySelection();
    // paste immediately after copying current selection
    const ids = multi.length > 0 ? multi : selection?.kind === "node" ? [selection.id] : [];
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    clipboardRef.current = {
      nodes: clone(nodes.filter((n) => idSet.has(n.id))),
      edges: clone(edges.filter((e) => idSet.has(e.source) && idSet.has(e.target))),
    };
    pasteClipboard();
  }

  function connectNodes(sourceId: string, targetId: string) {
    pushHistory();
    const choice = nextArrowChoice;
    const base: DEdge = {
      id: uid("e"), source: sourceId, target: targetId,
      label: choice.text ?? "", style: choice.style, marker: choice.marker,
      ...arrowPatch(choice),
    };
    if (type === "sequence") {
      const maxSeq = edges.reduce((m, e) => Math.max(m, e.seqY ?? 0), 72);
      base.seqY = maxSeq + 48;
      base.route = undefined;
      base.label = sourceId === targetId ? "self message" : "message";
    } else if (choice.group === "style") {
      // Generic style in a notation diagram: keep a sensible starter label.
      if (type === "er") base.label = "relates";
      else if (type === "class") base.label = "";
      else if (type === "flowchart" && (choice.id === "plain" || choice.id === "motion")) base.label = "";
    }
    if (choice.motion) setMotion(true);
    setEdges((es) => [...es, base]);
    setSelection({ kind: "edge", id: base.id });
    setMulti([]);
    setDirty(true);
    setTool("select"); setConnectSource(null); setPreview(null);
    setToast(`${choice.label} arrow created${choice.motion ? " — packets flowing" : " — plain, no motion"}. Double-tap it to write a label.`);
  }

  // ----- pointer handling on canvas -----
  // One unified gesture engine (Excalidraw-style): every pointer is tracked
  // from capture on the SVG, so pinch-zoom + two-finger pan work wherever
  // the fingers land — on a node, a line, or empty canvas.
  function onSvgPointerDownCapture(e: RPointerEvent) {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      const a = pts[0]!, b = pts[1]!;
      pinchRef.current = {
        dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
        view: { ...viewRef.current },
        cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
      };
      // Second finger cancels any one-finger gesture in flight.
      dragRef.current = null;
      resizeRef.current = null;
      drawRef.current = null;
      lassoRef.current = null;
      setLasso(null);
      cancelLongPress();
      if (connectDragRef.current) {
        connectDragRef.current = null;
        setPreview(null);
      }
    }
  }

  function startConnectDrag(e: RPointerEvent, node: DNode) {
    setTool("arrow");
    setConnectSource(node.id);
    setSelection({ kind: "node", id: node.id });
    setMulti([node.id]);
    connectDragRef.current = { sourceId: node.id, moved: false };
    const p = worldPoint(e);
    setPreview({ x: p.x, y: p.y, targetId: null });
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
  }

  function onPortPointerDown(e: RPointerEvent, node: DNode) {
    e.stopPropagation();
    if (pointersRef.current.size > 1) return;
    cancelLongPress();
    startConnectDrag(e, node);
    setToast(`Drag from ${node.title} to the target component.`);
  }

  function onResizePointerDown(e: RPointerEvent, node: DNode) {
    e.stopPropagation();
    if (pointersRef.current.size > 1) return;
    cancelLongPress();
    setSelection({ kind: "node", id: node.id });
    resizeRef.current = {
      nodeId: node.id, startX: e.clientX, startY: e.clientY,
      origW: node.w, origH: node.h ?? nodeHeight(node), moved: false,
    };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
  }

  function onNodePointerDown(e: RPointerEvent, node: DNode) {
    e.stopPropagation();
    if (pointersRef.current.size > 1) return; // pinch owns this gesture
    setContextMenu(null);
    if (spaceRef.current || tool === "hand") { onBackgroundPointerDown(e); return; }
    if (tool === "eraser") { deleteNodeById(node.id); return; }
    if (tool === "lock") {
      updateNode(node.id, { locked: !node.locked });
      setSelection({ kind: "node", id: node.id }); setMulti([node.id]);
      setToast(node.locked ? "Unlocked." : "Locked — it will not move or delete.");
      return;
    }
    if (tool === "text") { startInlineEdit(node); return; }
    if (connectMode) {
      if (!connectSource) {
        startConnectDrag(e, node);
        setToast(`Source: ${node.title}. Drag to the target, or tap it.`);
      } else if (connectSource !== node.id) {
        connectNodes(connectSource, node.id);
      } else {
        // Tapping the source again starts a self-connection drag / cancels.
        startConnectDrag(e, node);
      }
      return;
    }
    let dragIds: string[];
    if (!e.shiftKey && node.group) {
      dragIds = nodes.filter((n) => n.group === node.group).map((n) => n.id);
      setMulti(dragIds);
    } else if (e.shiftKey) {
      const next = multi.includes(node.id) ? multi.filter((id) => id !== node.id) : [...multi, node.id];
      setMulti(next);
      dragIds = next.length > 0 ? next : [node.id];
    } else if (multi.includes(node.id) && multi.length > 1) {
      dragIds = multi;
    } else {
      setMulti([node.id]);
      dragIds = [node.id];
    }
    setSelection({ kind: "node", id: node.id });
    if (node.locked && tool === "select") { setToast("Locked — unlock with the Lock tool."); return; }
    const orig = new Map<string, { x: number; y: number }>();
    for (const id of dragIds) {
      const nd = nodeById.get(id);
      if (nd) orig.set(id, { x: nd.x, y: nd.y });
    }
    dragRef.current = {
      mode: "node", startX: e.clientX, startY: e.clientY, moved: false,
      orig, origView: { x: view.x, y: view.y },
      pointerType: e.pointerType, nodeId: node.id,
    };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
    // Long-press (touch/pen) opens the context menu, Excalidraw-style.
    if (e.pointerType !== "mouse") {
      cancelLongPress();
      const cx = e.clientX, cy = e.clientY;
      const timer = setTimeout(() => {
        longPressRef.current = null;
        dragRef.current = null;
        try { navigator.vibrate?.(12); } catch { /* unsupported */ }
        setSelection({ kind: "node", id: node.id });
        setMulti([node.id]);
        setContextMenu({
          nodeId: node.id,
          x: Math.min(Math.max(8, cx - 104), window.innerWidth - 216),
          y: cy > window.innerHeight - 340 ? Math.max(64, cy - 316) : cy + 18,
        });
      }, 480);
      longPressRef.current = { timer, x: cx, y: cy, nodeId: node.id };
    }
  }

  function onBackgroundPointerDown(e: RPointerEvent) {
    if (pointersRef.current.size > 1) return; // pinch owns this gesture
    setContextMenu(null);
    if (tool === "lasso" && !spaceRef.current) {
      const p = worldPoint(e);
      lassoRef.current = { x1: p.x, y1: p.y };
      setLasso({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
      return;
    }
    if (tool === "draw" && !spaceRef.current) {
      startDrawAt(worldPoint(e));
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
      return;
    }
    if (tool === "text" || tool === "rect" || tool === "ellipse" || tool === "diamond" || tool === "line" || tool === "sticky") {
      const p = worldPoint(e);
      if (tool === "text") addTextAt(p.x, p.y);
      else if (tool === "sticky") addStickyAt(p.x, p.y);
      else addShapeAt(tool === "diamond" ? "diamondShape" : tool, p.x, p.y);
      return;
    }
    dragRef.current = {
      mode: "pan", startX: e.clientX, startY: e.clientY, moved: false,
      orig: new Map(), origView: { x: view.x, y: view.y },
      pointerType: e.pointerType,
    };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* already captured */ }
  }

  function onSvgPointerMove(e: RPointerEvent) {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    // Pinch zoom + two-finger pan: the world point under the fingers'
    // starting midpoint stays under their current midpoint.
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const pts = [...pointersRef.current.values()];
      const a = pts[0]!, b = pts[1]!;
      const dist = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const rect = svgRef.current?.getBoundingClientRect();
      const cx0 = pinchRef.current.cx - (rect?.left ?? 0);
      const cy0 = pinchRef.current.cy - (rect?.top ?? 0);
      const cx = (a.x + b.x) / 2 - (rect?.left ?? 0);
      const cy = (a.y + b.y) / 2 - (rect?.top ?? 0);
      const v0 = pinchRef.current.view;
      const k = Math.min(2.5, Math.max(0.1, v0.k * (dist / pinchRef.current.dist)));
      const wx = (cx0 - v0.x) / v0.k, wy = (cy0 - v0.y) / v0.k;
      setView({ k, x: cx - wx * k, y: cy - wy * k });
      return;
    }
    if (longPressRef.current &&
        Math.hypot(e.clientX - longPressRef.current.x, e.clientY - longPressRef.current.y) > 11) {
      cancelLongPress();
    }
    if (drawRef.current) { extendDraw(worldPoint(e)); return; }
    if (lassoRef.current) {
      const p = worldPoint(e);
      setLasso({ x1: lassoRef.current.x1, y1: lassoRef.current.y1, x2: p.x, y2: p.y });
      return;
    }
    if (resizeRef.current) {
      const r = resizeRef.current;
      const dx = (e.clientX - r.startX) / view.k;
      const dy = (e.clientY - r.startY) / view.k;
      if (!r.moved && Math.hypot(e.clientX - r.startX, e.clientY - r.startY) > 4) {
        r.moved = true;
        pushHistory();
      }
      if (r.moved) {
        const node = nodeById.get(r.nodeId);
        if (node) {
          const w = Math.min(1100, Math.max(90, snapVal(r.origW + dx)));
          const patch: Partial<DNode> = { w };
          if (isBoundaryKind(node.kind) || ["rect", "ellipse", "diamondShape", "line", "sticky"].includes(node.kind)) {
            patch.h = Math.min(900, Math.max(50, snapVal(r.origH + dy)));
          }
          setNodes((ns) => ns.map((n) => (n.id === r.nodeId ? { ...n, ...patch } : n)));
          setDirty(true);
        }
      }
      return;
    }
    if (connectDragRef.current) {
      const p = worldPoint(e);
      const source = nodeById.get(connectDragRef.current.sourceId);
      if (source) {
        const scx = source.x + source.w / 2, scy = source.y + nodeHeight(source) / 2;
        if (Math.hypot(p.x - scx, p.y - scy) > 14) connectDragRef.current.moved = true;
        // Generous target snap so a fingertip near a component still connects.
        const tol = Math.max(16, 26 / view.k);
        const target = [...nodes].reverse().find((nd) =>
          nd.id !== source.id && !isBoundaryKind(nd.kind) &&
          p.x >= nd.x - tol && p.x <= nd.x + nd.w + tol &&
          p.y >= nd.y - tol && p.y <= nd.y + nodeHeight(nd) + tol);
        setPreview({ x: p.x, y: p.y, targetId: target?.id ?? null });
      }
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
    const threshold = drag.pointerType === "mouse" ? 3 : 7;
    if (!drag.moved && Math.hypot(dx, dy) > threshold) {
      drag.moved = true;
      cancelLongPress();
      if (drag.mode === "node") pushHistory();
    }
    if (!drag.moved) return;
    if (drag.mode === "pan") {
      setView((v) => ({ ...v, x: drag.origView.x + dx, y: drag.origView.y + dy }));
    } else {
      let wx = dx / view.k, wy = dy / view.k;
      // Alignment guides: snap the first dragged node to other nodes' edges/centres.
      const firstId = [...drag.orig.keys()][0];
      const first = firstId ? nodeById.get(firstId) : undefined;
      const firstOrig = firstId ? drag.orig.get(firstId) : undefined;
      const nextGuides: { x?: number; y?: number } = {};
      if (first && firstOrig) {
        const fh = nodeHeight(first);
        const px = firstOrig.x + wx, py = firstOrig.y + wy;
        const xStops = [px, px + first.w / 2, px + first.w];
        const yStops = [py, py + fh / 2, py + fh];
        for (const other of nodes) {
          if (drag.orig.has(other.id) || isBoundaryKind(other.kind)) continue;
          const oh = nodeHeight(other);
          for (const stop of [other.x, other.x + other.w / 2, other.x + other.w]) {
            const hit = xStops.find((v) => Math.abs(v - stop) < 7);
            if (hit != null && nextGuides.x == null) { wx += stop - hit; nextGuides.x = stop; }
          }
          for (const stop of [other.y, other.y + oh / 2, other.y + oh]) {
            const hit = yStops.find((v) => Math.abs(v - stop) < 7);
            if (hit != null && nextGuides.y == null) { wy += stop - hit; nextGuides.y = stop; }
          }
        }
      }
      setGuides(nextGuides);
      setNodes((ns) => ns.map((n) => {
        const o = drag.orig.get(n.id);
        return o ? { ...n, x: snapVal(o.x + wx), y: snapVal(o.y + wy) } : n;
      }));
      setDirty(true);
    }
  }

  function onSvgPointerUp(e: RPointerEvent) {
    const wasPinching = pinchRef.current != null;
    pointersRef.current.delete(e.pointerId);
    cancelLongPress();
    setGuides({});
    if (wasPinching) {
      if (pointersRef.current.size < 2) pinchRef.current = null;
      dragRef.current = null;
      return; // never let a pinch end as a tap/drag
    }
    if (drawRef.current) { drawRef.current = null; return; }
    if (lassoRef.current) {
      const box = lasso;
      lassoRef.current = null;
      setLasso(null);
      if (box) {
        const minX = Math.min(box.x1, box.x2), maxX = Math.max(box.x1, box.x2);
        const minY = Math.min(box.y1, box.y2), maxY = Math.max(box.y1, box.y2);
        const hit = nodes.filter((nd) =>
          nd.x + nd.w >= minX && nd.x <= maxX &&
          nd.y + nodeHeight(nd) >= minY && nd.y <= maxY);
        if (hit.length > 0) {
          setMulti(hit.map((nd) => nd.id));
          setSelection({ kind: "node", id: hit[0]!.id });
          setToast(hit.length === 1 ? "1 component selected." : `${hit.length} components selected — drag to move them together.`);
        } else {
          setSelection(null); setMulti([]);
        }
      }
      setTool("select");
      return;
    }
    if (resizeRef.current) {
      resizeRef.current = null;
      return;
    }
    if (connectDragRef.current) {
      const drag = connectDragRef.current;
      connectDragRef.current = null;
      if (drag.moved) {
        if (preview?.targetId) connectNodes(drag.sourceId, preview.targetId);
        else {
          setConnectSource(null); setPreview(null);
          setToast("No target there — drag onto a component to connect.");
        }
      } else {
        setPreview(null); // tap-source-then-tap-target stays armed
      }
      return;
    }
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.mode === "pan" && !drag.moved && tool === "select") {
      setSelection(null); setMulti([]);
      if (connectMode) { setConnectSource(null); }
    }
    // Double-tap a component = rename it (touch has no reliable dblclick).
    if (drag.mode === "node" && !drag.moved && drag.nodeId && tool === "select") {
      const now = Date.now();
      const last = lastTapRef.current;
      if (last && last.nodeId === drag.nodeId && now - last.at < 380 &&
          Math.hypot(e.clientX - last.x, e.clientY - last.y) < 36) {
        lastTapRef.current = null;
        const node = nodeById.get(drag.nodeId);
        if (node) startInlineEdit(node);
      } else {
        lastTapRef.current = { nodeId: drag.nodeId, at: now, x: e.clientX, y: e.clientY };
      }
    }
  }

  // Stable callbacks so memoised NodeShape rows skip re-rendering.
  const nodeHandlersRef = useRef({ onNodePointerDown, startInlineEdit, onPortPointerDown, onResizePointerDown });
  nodeHandlersRef.current = { onNodePointerDown, startInlineEdit, onPortPointerDown, onResizePointerDown };
  const stableNodeDown = useCallback((e: RPointerEvent, n: DNode) => nodeHandlersRef.current.onNodePointerDown(e, n), []);
  const stableNodeEdit = useCallback((n: DNode) => nodeHandlersRef.current.startInlineEdit(n), []);
  const stablePortDown = useCallback((e: RPointerEvent, n: DNode) => nodeHandlersRef.current.onPortPointerDown(e, n), []);
  const stableResizeDown = useCallback((e: RPointerEvent, n: DNode) => nodeHandlersRef.current.onResizePointerDown(e, n), []);

  // ----- library sheet drag (peek / half / full snap points) -----
  function onSheetHandleDown(e: RPointerEvent) {
    sheetDragRef.current = {
      startY: e.clientY,
      startH: paletteRef.current?.offsetHeight ?? 92,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onSheetHandleMove(e: RPointerEvent) {
    const d = sheetDragRef.current;
    if (!d) return;
    const dy = d.startY - e.clientY;
    if (Math.abs(dy) > 6) d.moved = true;
    if (d.moved) {
      setSheetDragH(Math.min(window.innerHeight * 0.92, Math.max(64, d.startH + dy)));
    }
  }
  function onSheetHandleUp(e: RPointerEvent) {
    const d = sheetDragRef.current;
    sheetDragRef.current = null;
    if (!d) return;
    if (!d.moved) {
      setSheetSnap((cur) => (cur === "peek" ? "half" : "peek"));
      setSheetDragH(null);
      return;
    }
    const h = sheetDragH ?? d.startH + (d.startY - e.clientY);
    setSheetDragH(null);
    if (h < 150) setSheetSnap("peek");
    else if (h < window.innerHeight * 0.68) setSheetSnap("half");
    else setSheetSnap("full");
  }

  // Swipe-down-to-close for the other bottom sheets.
  function sheetSwipeProps(close: () => void) {
    return {
      onPointerDown: (e: RPointerEvent) => {
        sheetSwipeRef.current = { startY: e.clientY };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      },
      onPointerUp: (e: RPointerEvent) => {
        const start = sheetSwipeRef.current?.startY;
        sheetSwipeRef.current = null;
        if (start != null && e.clientY - start > 64) close();
      },
      style: { touchAction: "none" as const },
    };
  }

  // Long-press an icon tile, then drag it onto the canvas.
  function onTilePointerDown(e: RPointerEvent, item: PaletteItem) {
    if (e.pointerType === "mouse") return;
    const key = `${item.label}|${item.icon}`;
    const timer = setTimeout(() => {
      const press = libPressRef.current;
      if (!press) return;
      press.dragging = true;
      setLibLiftKey(key);
      setLibDrag({ item, x: press.startX, y: press.startY });
      setSheetSnap("peek");
      try { navigator.vibrate?.(12); } catch { /* unsupported */ }
    }, 380);
    libPressRef.current = { item, key, startX: e.clientX, startY: e.clientY, timer, dragging: false };
  }
  function onTilePointerMove(e: RPointerEvent) {
    const press = libPressRef.current;
    if (!press) return;
    if (!press.dragging) {
      if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > 12) {
        clearTimeout(press.timer);
        libPressRef.current = null;
      }
      return;
    }
    e.preventDefault();
    setLibDrag({ item: press.item, x: e.clientX, y: e.clientY });
  }
  function onTilePointerUp(e: RPointerEvent) {
    const press = libPressRef.current;
    if (!press) return;
    clearTimeout(press.timer);
    libPressRef.current = null;
    setLibLiftKey(null);
    if (!press.dragging) return;
    suppressTileClickRef.current = Date.now();
    setLibDrag(null);
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect && e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY < rect.bottom - 70) {
      addNode(press.item, {
        x: (e.clientX - rect.left - view.x) / view.k - press.item.w / 2,
        y: (e.clientY - rect.top - view.y) / view.k - 40,
      });
      setToast(`${press.item.label} placed. Drag it into position.`);
    }
  }

  // ----- keyboard -----
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key.toLowerCase() === "s") { ev.preventDefault(); void saveNow(false); return; }
      if (typing) return;
      if (mod && ev.key.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
      else if (mod && ev.key.toLowerCase() === "y") { ev.preventDefault(); redo(); }
      else if (mod && ev.key.toLowerCase() === "c") { copySelection(); }
      else if (mod && ev.key.toLowerCase() === "v") { pasteClipboard(); }
      else if (mod && ev.key.toLowerCase() === "d") { ev.preventDefault(); duplicateSelection(); }
      else if (mod && ev.key.toLowerCase() === "a") {
        ev.preventDefault();
        setMulti(nodes.map((n) => n.id));
        if (nodes[0]) setSelection({ kind: "node", id: nodes[0].id });
        setToast(nodes.length ? `${nodes.length} components selected.` : "Canvas is empty.");
      }
      else if (ev.key === "Delete" || ev.key === "Backspace") { deleteSelection(); }
      else if (ev.key === "Escape") {
        setTool("select"); setSelection(null); setMulti([]); setShowShortcuts(false);
        setShowMenu(false); setShowExport(false); setPropsOpen(false); setContextMenu(null);
        setShowShapes(false); setSheetSnap("peek"); closeArrowChooser();
      }
      else if (ev.key === " ") { ev.preventDefault(); spaceRef.current = true; }
      else if (ev.key === "?") { setShowShortcuts(true); }
      else if (!mod) {
        const k = ev.key.toLowerCase();
        if (k === "v") setTool("select");
        else if (k === "h") setTool("hand");
        else if (k === "r") setTool("rect");
        else if (k === "d") setTool("diamond");
        else if (k === "o") setTool("ellipse");
        else if (k === "a") {
          if (ev.shiftKey) openArrowChooser(selectedEdge);
          else {
            setTool("arrow");
            setToast(`${nextArrowChoice.label} arrow: tap the source, then the target. Shift+A changes the arrow type.`);
          }
        }
        else if (k === "l") setTool("line");
        else if (k === "t") setTool("text");
        else if (k === "e") setTool("eraser");
        else if (k === "m") setTool("lasso");
        else if (k === "p") setTool("draw");
        else if (k === "n") setTool("sticky");
        else if (k === "k") setTool("lock");
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === " ") spaceRef.current = false;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  // ----- save / open / delete -----
  const saveMutation = useMutation({
    mutationFn: (args: {
      id: number | null; name: string; type: DiagramType; data: string;
      expected_updated_at: string | null; expected_revision: number | null;
    }) => api.saveDiagram(args),
    onError: (err) => {
      const raw = err instanceof Error ? err.message : "try again";
      const clean = raw.replace(/^(VALIDATION_ERROR|NOT_FOUND|CONFLICT|PAYLOAD_TOO_LARGE):\s*/, "");
      if (!raw.startsWith("CONFLICT:")) setToast(`Save failed: ${clean}`);
    },
  });

  async function saveNow(silent: boolean, mode: "normal" | "force" | "copy" = "normal", attempt = 0): Promise<void> {
    if (savingRef.current && attempt === 0) return;
    const s = stateRef.current;
    const cleanName = (mode === "copy" ? `${s.name.trim() || "Untitled"} copy` : s.name.trim())
      || `Untitled ${TYPE_META[s.type].label}`;
    if (mode === "normal" && cleanName !== s.name) setName(cleanName);
    savingRef.current = true;
    try {
      const orderedEdges = s.type === "sequence"
        ? [...s.edges].sort((a, b) => (a.seqY ?? 0) - (b.seqY ?? 0)) : s.edges;
      const res = await saveMutation.mutateAsync({
        id: mode === "copy" ? null : s.savedId,
        name: cleanName.slice(0, 120), type: s.type,
        expected_updated_at: mode === "normal" && s.savedId != null ? s.savedUpdatedAt : null,
        expected_revision: mode === "normal" && s.savedId != null ? s.savedRevision : null,
        data: JSON.stringify({
          version: DIAGRAM_DATA_VERSION,
          schemaVersion: DIAGRAM_DATA_VERSION,
          nodes: s.nodes, edges: s.edges,
          settings: {
            font: s.diagramFont, sketch: s.iconStyle === "sketch", iconStyle: s.iconStyle, canvasBg: s.canvasBg || undefined,
            viewport: s.view,
          },
          playFlowSteps: orderedEdges.map((edge) => ({
            edgeId: edge.id,
            caption: edge.label || "connects",
          })),
        }),
      });
      setSavedId(res.id);
      setSavedUpdatedAt(res.updated_at);
      setSavedRevision(res.revision);
      setConflict(false);
      if (mode === "copy") setName(cleanName.slice(0, 120));
      const now = stateRef.current;
      if (JSON.stringify({ nodes: now.nodes, edges: now.edges, f: now.diagramFont, k: now.iconStyle }) ===
          JSON.stringify({ nodes: s.nodes, edges: s.edges, f: s.diagramFont, k: s.iconStyle })) {
        setDirty(false);
      }
      const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      setSaveStatus(silent ? `Autosaved ${time}` : `Saved ${time}`);
      if (!silent) setToast(`Saved “${cleanName.slice(0, 120)}”. Find it under My diagrams.`);
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.startsWith("CONFLICT:") || message.includes("changed elsewhere")) {
        // Never fight the newer saved version: pause autosave and let the
        // user choose keep-mine / load-server / save-a-copy.
        setAutosave(false);
        setSaveStatus("Conflict — choose how to continue");
        setConflict(true);
      } else if (
        silent && attempt < 3 &&
        !message.startsWith("VALIDATION_ERROR:") &&
        !message.startsWith("PAYLOAD_TOO_LARGE:") &&
        !message.startsWith("NOT_FOUND:")
      ) {
        // Transient failure: retry autosave with backoff (1s, 2s, 4s).
        savingRef.current = false;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        return saveNow(silent, mode, attempt + 1);
      }
    }
    savingRef.current = false;
  }

  // Local draft backup: unsaved work survives a reload/crash on this device.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem("archflow-draft", JSON.stringify({
          name, type, nodes, edges, savedId,
          settings: { font: diagramFont, iconStyle, canvasBg: canvasBg || undefined },
          at: Date.now(),
        }));
      } catch { /* storage full/blocked: draft is best-effort */ }
    }, 600);
    return () => clearTimeout(t);
  }, [name, type, nodes, edges, savedId, diagramFont, iconStyle, canvasBg]);

  useEffect(() => {
    // Restore a previous local draft once, if it has content.
    try {
      const raw = window.localStorage.getItem("archflow-draft");
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        name?: string; type?: DiagramType; nodes?: DNode[]; edges?: DEdge[];
        settings?: { font?: FontKind; iconStyle?: "3d" | "flat" | "sketch" };
      };
      if (draft.nodes && draft.nodes.length > 0 && draft.type && TYPE_ORDER.includes(draft.type)) {
        loadDiagram(draft.type, draft.name || "Restored draft",
          { nodes: draft.nodes, edges: draft.edges ?? [], settings: draft.settings },
          null, "Restored local draft — not saved yet");
        setDirty(true);
        setToast("Restored your local draft from this device. Press Save to keep it in My diagrams.");
      }
    } catch { /* corrupted draft: start blank */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (showMenu) {
      requestAnimationFrame(() => menuSheetRef.current?.scrollTo({ top: 0 }));
    }
  }, [showMenu]);

  useEffect(() => {
    if (showDashboard) {
      (document.activeElement as HTMLElement | null)?.blur?.();
      requestAnimationFrame(() => dashboardRef.current?.scrollTo({ top: 0 }));
      const t = setTimeout(() => dashboardRef.current?.scrollTo({ top: 0 }), 80);
      return () => clearTimeout(t);
    }
  }, [showDashboard]);

  useEffect(() => {
    if (!autosave || savedId == null || !dirty) return;
    const t = setTimeout(() => { void saveNow(true); }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave, savedId, dirty, nodes, edges, name, type, diagramFont, iconStyle]);

  async function openDiagram(id: number) {
    try {
      const res = await api.getDiagram({ id });
      const data = JSON.parse(res.diagram.data) as DiagramData;
      pushHistory();
      loadDiagram(res.diagram.type, res.diagram.name, data, res.diagram.id, "Opened from My diagrams");
      setSavedUpdatedAt(res.diagram.updated_at);
      setSavedRevision(res.diagram.revision);
      setShowDiagrams(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setToast(raw.replace(/^(NOT_FOUND|VALIDATION_ERROR):\s*/, "") || "Could not open that diagram.");
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
    }
  }

  async function duplicateSaved(id: number) {
    try {
      const res = await api.duplicateDiagram({ id });
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
      setToast(`Duplicated as “${res.name}”.`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setToast(raw.replace(/^(NOT_FOUND|VALIDATION_ERROR):\s*/, "") || "Duplicate failed. Try again.");
    }
  }

  async function renameSaved(id: number) {
    const clean = renameText.trim().slice(0, 120);
    if (!clean) { setToast("Name cannot be empty."); return; }
    try {
      await api.renameDiagram({ id, name: clean });
      setRenameId(null);
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
      if (savedId === id) setName(clean);
      setToast(`Renamed to “${clean}”.`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setToast(raw.replace(/^(NOT_FOUND|VALIDATION_ERROR):\s*/, "") || "Rename failed. Try again.");
    }
  }

  async function exportSavedJson(id: number, diagramName: string) {
    try {
      const res = await api.getDiagram({ id });
      const parsed = JSON.parse(res.diagram.data) as Record<string, unknown>;
      downloadBlob(new Blob([JSON.stringify({
        app: "ArchFlow", version: DIAGRAM_DATA_VERSION,
        name: res.diagram.name, type: res.diagram.type, data: parsed,
      }, null, 2)], { type: "application/json" }),
      `${diagramName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "archflow"}.json`);
      setToast(`Exported “${res.diagram.name}” as JSON.`);
    } catch {
      setToast("Export failed. Try again.");
    }
  }

  function createBlank(forType: DiagramType) {
    setShowDashboard(false);
    setShowChooser(false);
    loadTemplate(forType, "blank");
  }
  function openExample(forType: DiagramType, variant: TemplateVariant) {
    setShowDashboard(false);
    setShowChooser(false);
    loadTemplate(forType, variant);
  }

  async function deleteSaved(id: number) {
    try {
      await api.deleteDiagram({ id });
      if (savedId === id) {
        setSavedId(null); setSavedUpdatedAt(null); setSavedRevision(null);
        setSaveStatus("Not saved yet");
      }
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
      setToast("Saved diagram deleted.");
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setToast(raw.replace(/^(NOT_FOUND|VALIDATION_ERROR):\s*/, "") || "Delete failed. Try again.");
      void queryClient.invalidateQueries({ queryKey: ["diagrams"] });
    }
  }

  // ----- auto-layout -----
  function autoLayout() {
    if (nodes.length === 0) { setToast("Add some components first."); return; }
    pushHistory();
    let nextNodes = clone(nodes);
    let nextEdges = clone(edges);
    if (type === "sequence") {
      const parts = nextNodes.filter((n) => n.kind === "participant" || n.kind === "actor")
        .sort((a, b) => a.x - b.x);
      parts.forEach((p, i) => { p.x = 30 + i * 195; p.y = 30; });
      const msgs = nextEdges.filter((e) => e.seqY != null).sort((a, b) => (a.seqY ?? 0) - (b.seqY ?? 0));
      msgs.forEach((m, i) => { m.seqY = 120 + i * 48; });
    } else {
      const movable = nextNodes.filter((n) => !isBoundaryKind(n.kind));
      const ids = new Set(movable.map((n) => n.id));
      const level = new Map<string, number>(movable.map((n) => [n.id, 0]));
      for (let iter = 0; iter < movable.length + 2; iter++) {
        let changed = false;
        for (const e of nextEdges) {
          if (!ids.has(e.source) || !ids.has(e.target) || e.source === e.target) continue;
          const want = (level.get(e.source) ?? 0) + 1;
          if (want > (level.get(e.target) ?? 0) && want <= movable.length) {
            level.set(e.target, want); changed = true;
          }
        }
        if (!changed) break;
      }
      const byLevel = new Map<number, DNode[]>();
      for (const n of movable) {
        const l = level.get(n.id) ?? 0;
        byLevel.set(l, [...(byLevel.get(l) ?? []), n]);
      }
      const levels = [...byLevel.keys()].sort((a, b) => a - b);
      if (type === "flowchart") {
        let y = 40;
        for (const l of levels) {
          const group = byLevel.get(l) ?? [];
          const totalW = group.reduce((s, n) => s + n.w, 0) + (group.length - 1) * 70;
          let x = 560 - totalW / 2;
          let maxH = 0;
          for (const n of group) { n.x = Math.round(x); n.y = y; x += n.w + 70; maxH = Math.max(maxH, nodeHeight(n)); }
          y += maxH + 76;
        }
      } else {
        let x = 50;
        for (const l of levels) {
          const group = byLevel.get(l) ?? [];
          let y = 50;
          let maxW = 0;
          for (const n of group) { n.x = x; n.y = y; y += nodeHeight(n) + 44; maxW = Math.max(maxW, n.w); }
          x += maxW + 110;
        }
      }
      // Boundaries wrap the laid-out content (stacked with small offsets).
      const b = boundsOf({ nodes: movable, edges: [] }, type);
      nextNodes.filter((n) => isBoundaryKind(n.kind)).forEach((n, i) => {
        n.x = b.minX - 26 - i * 12; n.y = b.minY - 40 - i * 12;
        n.w = b.maxX - b.minX + 52 + i * 24; n.h = b.maxY - b.minY + 66 + i * 24;
      });
    }
    setNodes(nextNodes); setEdges(nextEdges); setDirty(true);
    requestAnimationFrame(() => fitTo({ nodes: nextNodes, edges: nextEdges }, type));
    setToast("Auto-layout applied. Undo brings the old layout back.");
  }

  // ----- arrange: align / distribute / group / z-order -----
  function alignSelection(mode: "left" | "center" | "right" | "top" | "middle" | "bottom") {
    const sel = nodes.filter((n) => multi.includes(n.id));
    if (sel.length < 2) return;
    pushHistory();
    const minX = Math.min(...sel.map((n) => n.x));
    const maxX = Math.max(...sel.map((n) => n.x + n.w));
    const minY = Math.min(...sel.map((n) => n.y));
    const maxY = Math.max(...sel.map((n) => n.y + nodeHeight(n)));
    setNodes((ns) => ns.map((n) => {
      if (!multi.includes(n.id)) return n;
      const h = nodeHeight(n);
      switch (mode) {
        case "left": return { ...n, x: minX };
        case "center": return { ...n, x: Math.round((minX + maxX) / 2 - n.w / 2) };
        case "right": return { ...n, x: maxX - n.w };
        case "top": return { ...n, y: minY };
        case "middle": return { ...n, y: Math.round((minY + maxY) / 2 - h / 2) };
        case "bottom": return { ...n, y: maxY - h };
      }
    }));
    setDirty(true);
  }
  function distributeSelection(axis: "h" | "v") {
    const sel = nodes.filter((n) => multi.includes(n.id));
    if (sel.length < 3) { setToast("Select 3 or more components to distribute."); return; }
    pushHistory();
    const sorted = [...sel].sort((a, b) => axis === "h" ? a.x - b.x : a.y - b.y);
    const first = sorted[0]!, last = sorted[sorted.length - 1]!;
    const start = axis === "h" ? first.x : first.y;
    const end = axis === "h" ? last.x + last.w : last.y + nodeHeight(last);
    const totalSize = sorted.reduce((sum, n) => sum + (axis === "h" ? n.w : nodeHeight(n)), 0);
    const gap = (end - start - totalSize) / (sorted.length - 1);
    const pos = new Map<string, number>();
    let cur = start;
    for (const n of sorted) { pos.set(n.id, Math.round(cur)); cur += (axis === "h" ? n.w : nodeHeight(n)) + gap; }
    setNodes((ns) => ns.map((n) => {
      const v = pos.get(n.id);
      return v == null ? n : axis === "h" ? { ...n, x: v } : { ...n, y: v };
    }));
    setDirty(true);
  }
  function groupSelection() {
    if (multi.length < 2) return;
    pushHistory();
    const gid = uid("g");
    setNodes((ns) => ns.map((n) => multi.includes(n.id) ? { ...n, group: gid } : n));
    setDirty(true);
    setToast(`${multi.length} components grouped — they now move together.`);
  }
  function ungroupSelection() {
    pushHistory();
    const groupIds = new Set<string>();
    for (const n of nodes) {
      if (n.group && (multi.includes(n.id) || (selection?.kind === "node" && selection.id === n.id))) {
        groupIds.add(n.group);
      }
    }
    setNodes((ns) => ns.map((n) =>
      multi.includes(n.id) || (n.group && groupIds.has(n.group)) ? { ...n, group: undefined } : n));
    setDirty(true);
    setToast("Ungrouped.");
  }
  function zOrder(dir: "front" | "back") {
    if (selection?.kind !== "node") return;
    pushHistory();
    setNodes((ns) => {
      const node = ns.find((n) => n.id === selection.id);
      if (!node) return ns;
      const rest = ns.filter((n) => n.id !== selection.id);
      return dir === "front" ? [...rest, node] : [node, ...rest];
    });
    setDirty(true);
  }
  function toggleFav(key: string) {
    setFavIcons((f) => {
      const next = f.includes(key) ? f.filter((k) => k !== key) : [...f, key];
      try { window.localStorage.setItem("archflow-fav-icons", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  // ----- export / import -----
  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const fileBase = () => (name.trim() || "archflow-diagram").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "archflow-diagram";

  const fontBase64Ref = useRef<string | null>(null);
  async function handFontCss(): Promise<string> {
    try {
      if (!fontBase64Ref.current) {
        const buf = await (await fetch(caveatUrl)).arrayBuffer();
        fontBase64Ref.current = bytesToBase64(new Uint8Array(buf));
      }
      return `@font-face { font-family: 'ArchFlow Hand'; src: url(data:font/woff2;base64,${fontBase64Ref.current}) format('woff2'); font-weight: 400 700; }`;
    } catch {
      return "";
    }
  }

  async function buildExportSvg(
    keepMotion = false,
    opts?: { explain?: boolean; transparent?: boolean; renderScale?: number },
  ): Promise<{ svg: string; width: number; height: number } | null> {
    const svgEl = svgRef.current;
    if (!svgEl) return null;
    const b = boundsOf({ nodes, edges }, type);
    const pad = 44;
    const legendLines = showLegend ? LEGENDS[type] : [];
    const legendH = legendLines.length ? legendLines.length * 20 + 44 : 0;
    const explainList = (opts?.explain ?? exportExplain) ? explainNodes(nodes, type) : [];
    const panelW = explainList.length ? 392 : 0;
    const titleH = explainList.length ? EXPORT_TITLE_H : 0;
    const wrapText = (text: string, per: number) => {
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > per && cur) { lines.push(cur); cur = w; }
        else cur = (cur + " " + w).trim();
      }
      if (cur) lines.push(cur);
      return lines;
    };
    const rowHeights = explainList.map((nd) =>
      Math.max(58, 30 + wrapText(explainOf(nd), 40).length * 17));
    const panelH = explainList.length
      ? 54 + rowHeights.reduce((s, h) => s + h, 0) + 18 : 0;
    const diagramW = Math.ceil(b.maxX - b.minX + pad * 2);
    const diagramH = Math.ceil(b.maxY - b.minY + pad * 2 + legendH);
    const width = diagramW + panelW;
    const height = Math.max(diagramH + titleH, panelH + titleH, 320);
    const cloneSvg = svgEl.cloneNode(true) as SVGSVGElement;
    cloneSvg.querySelectorAll(".export-remove").forEach((el) => el.remove());
    // Export hardening: labels are text nodes (escaped by the serializer);
    // strip anything executable that could ever ride along in the clone.
    cloneSvg.querySelectorAll("script, foreignObject, iframe, object, embed, a").forEach((el) => {
      if (el.tagName.toLowerCase() === "a") el.replaceWith(...Array.from(el.childNodes));
      else el.remove();
    });
    cloneSvg.querySelectorAll("*").forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || (name === "href" && /^(javascript|data:text\/html)/i.test(attr.value.trim()))) {
          el.removeAttribute(attr.name);
        }
      }
    });
    if (!keepMotion) cloneSvg.querySelectorAll(".af-motion").forEach((el) => el.remove());
    cloneSvg.removeAttribute("class"); cloneSvg.removeAttribute("style");
    cloneSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    // Rasterising at the target scale keeps text/icons crisp in HD video
    // and PNG exports instead of upscaling a small bitmap.
    const renderScale = Math.min(4, Math.max(1, opts?.renderScale ?? 1));
    cloneSvg.setAttribute("width", String(Math.round(width * renderScale)));
    cloneSvg.setAttribute("height", String(Math.round(height * renderScale)));
    cloneSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const world = cloneSvg.querySelector("#af-world");
    if (world) world.setAttribute("transform", `translate(${pad - b.minX}, ${pad + titleH - b.minY})`);
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag: string, attrs: Record<string, string>, text?: string) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text != null) el.textContent = text;
      return el;
    };
    if (!opts?.transparent) {
      const bg = mk("rect", { x: "0", y: "0", width: String(width), height: String(height), fill: C.canvas });
      cloneSvg.insertBefore(bg, cloneSvg.firstChild);
    }
    const styleEl = mk("style", {}, `${await handFontCss()}
      .af-flow { animation-name: af-dash; animation-timing-function: linear; animation-iteration-count: infinite; }
      @keyframes af-dash { to { stroke-dashoffset: -26; } }`);
    cloneSvg.insertBefore(styleEl, cloneSvg.firstChild);
    if (titleH) {
      // Branded title header: logo mark + diagram name + ArchFlow tagline.
      const logoG = mk("g", {});
      logoG.innerHTML = archFlowLogoSvgGroup(pad, 16, 44);
      cloneSvg.appendChild(logoG);
      cloneSvg.appendChild(mk("text", {
        x: String(pad + 58), y: "40", "font-size": "26", "font-weight": "800",
        fill: C.ink, "font-family": FONT_STACKS[diagramFont],
      }, name.trim() || "ArchFlow Diagram"));
      cloneSvg.appendChild(mk("text", {
        x: String(pad + 58), y: "63", "font-size": "14", "font-weight": "600",
        fill: C.dim, "font-family": FONT_STACKS.sans,
      }, `ArchFlow · ${ARCHFLOW_TAGLINE}`));
    }
    if (legendLines.length) {
      const g = mk("g", {});
      const ly = diagramH + titleH - legendH + 8;
      g.appendChild(mk("text", {
        x: String(pad), y: String(ly + 14), "font-size": "14", "font-weight": "700", fill: C.ink,
      }, "Legend"));
      legendLines.forEach((line, i) => {
        g.appendChild(mk("text", {
          x: String(pad), y: String(ly + 38 + i * 20), "font-size": "13", fill: C.dim,
        }, line));
      });
      cloneSvg.appendChild(g);
    }
    if (explainList.length) {
      const px = diagramW + 8, pw = panelW - 24;
      const g = mk("g", {});
      g.appendChild(mk("rect", {
        x: String(px), y: String(titleH + 8), width: String(pw), height: String(panelH - 8),
        rx: "12", fill: C.body, stroke: C.grid, "stroke-width": "1.6",
      }));
      g.appendChild(mk("path", {
        d: `M ${px} ${titleH + 20} a12 12 0 0 1 12 -12 h ${pw - 24} a12 12 0 0 1 12 12 v 34 h ${-pw} Z`,
        fill: "#1e3a5f",
      }));
      g.appendChild(mk("text", {
        x: String(px + pw / 2), y: String(titleH + 40), "font-size": "19", "font-weight": "800",
        fill: "#ffffff", "text-anchor": "middle",
      }, "Explanation"));
      let ry = titleH + 62;
      explainList.forEach((nd, i) => {
        const rh = rowHeights[i] ?? 58;
        const iconDef = document.getElementById(`af-icon-${nd.id}`);
        if (iconDef) {
          const iconClone = iconDef.cloneNode(true) as Element;
          iconClone.removeAttribute("id");
          iconClone.setAttribute("transform", `translate(${px + 14}, ${ry + 6}) scale(${40 / 48})`);
          g.appendChild(iconClone);
        }
        g.appendChild(mk("text", {
          x: String(px + 66), y: String(ry + 22), "font-size": "15.5", "font-weight": "800", fill: C.ink,
          "font-family": FONT_STACKS[diagramFont],
        }, nd.title));
        wrapText(explainOf(nd), 40).forEach((line, li) => {
          g.appendChild(mk("text", {
            x: String(px + 66), y: String(ry + 42 + li * 17), "font-size": "12.5", fill: C.dim,
          }, line));
        });
        ry += rh;
        if (i < explainList.length - 1) {
          g.appendChild(mk("line", {
            x1: String(px + 14), y1: String(ry - 4), x2: String(px + pw - 14), y2: String(ry - 4),
            stroke: C.grid, "stroke-width": "1",
          }));
        }
      });
      cloneSvg.appendChild(g);
    }
    return { svg: new XMLSerializer().serializeToString(cloneSvg), width, height };
  }

  async function renderRaster(mime: "image/png" | "image/jpeg", scale = 2): Promise<{ blob: Blob; width: number; height: number } | null> {
    const built = await buildExportSvg(false, {
      transparent: exportTransparent && mime === "image/png", renderScale: scale,
    });
    if (!built) return null;
    const url = URL.createObjectURL(new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("render failed"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = built.width * scale; canvas.height = built.height * scale;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) return null;
      if (!(exportTransparent && mime === "image/png")) {
        ctx2d.fillStyle = C.canvas;
        ctx2d.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx2d.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.92));
      return blob ? { blob, width: built.width, height: built.height } : null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function exportPng(scale = 2) {
    setShowExport(false);
    const r = await renderRaster("image/png", scale);
    if (r) { downloadBlob(r.blob, `${fileBase()}.png`); setToast(`PNG exported at ${scale}x (${r.width * scale}×${r.height * scale}).`); }
    else setToast("PNG export failed in this browser.");
  }
  async function copyPng() {
    setShowExport(false);
    const r = await renderRaster("image/png", 2);
    if (!r) { setToast("PNG render failed in this browser."); return; }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": r.blob })]);
      setToast("PNG copied — paste it into docs, chat, or slides.");
    } catch {
      downloadBlob(r.blob, `${fileBase()}.png`);
      setToast("Clipboard image copy is blocked here, so the PNG was downloaded instead.");
    }
  }
  async function exportSvg() {
    setShowExport(false);
    const built = await buildExportSvg(true);
    if (built) {
      downloadBlob(new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" }), `${fileBase()}.svg`);
      setToast("SVG exported.");
    }
  }
  async function exportPdf() {
    setShowExport(false);
    const r = await renderRaster("image/jpeg");
    if (!r) { setToast("PDF export failed in this browser."); return; }
    const jpeg = new Uint8Array(await r.blob.arrayBuffer());
    const pageW = Math.min(r.width, 1190), pageH = Math.round(pageW * (r.height / r.width));
    const enc = new TextEncoder();
    const parts: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;
    const push = (data: Uint8Array | string) => {
      const bytes = typeof data === "string" ? enc.encode(data) : data;
      parts.push(bytes); length += bytes.length;
    };
    const obj = (num: number, body: () => void) => {
      offsets[num] = length;
      push(`${num} 0 obj\n`); body(); push("\nendobj\n");
    };
    push("%PDF-1.4\n");
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
    obj(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${r.width * 2} /Height ${r.height * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
      push(jpeg);
      push("\nendstream");
    });
    const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im1 Do Q`;
    obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const xrefAt = length;
    push("xref\n0 6\n0000000000 65535 f \n");
    for (let i = 1; i <= 5; i++) push(`${String(offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`);
    push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`);
    const pdf = new Blob(parts as BlobPart[], { type: "application/pdf" });
    downloadBlob(pdf, `${fileBase()}.pdf`);
    setToast("PDF exported.");
  }

  // ----- save as video: real recording of the animated diagram -----
  function edgeEndpoints(edge: DEdge) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) return null;
    if (type === "sequence" && edge.seqY != null) {
      return {
        x1: source.x + source.w / 2, y1: source.y + edge.seqY,
        x2: target.x + target.w / 2, y2: target.y + edge.seqY,
        source, target,
      };
    }
    const sc = { x: source.x + source.w / 2, y: source.y + nodeHeight(source) / 2 };
    const tc = { x: target.x + target.w / 2, y: target.y + nodeHeight(target) / 2 };
    const p1 = borderPoint(source, tc.x, tc.y);
    const p2 = borderPoint(target, sc.x, sc.y);
    return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, source, target };
  }

  /** Polyline an arrow actually travels (route + sequence loop included),
   * so video packets follow Curved/Elbow arrows instead of cutting corners. */
  function edgeRoutePoints(edge: DEdge): { x: number; y: number }[] | null {
    const ep = edgeEndpoints(edge);
    if (!ep) return null;
    if (type === "sequence" && edge.seqY != null) {
      if (edge.source === edge.target) {
        return [
          { x: ep.x1, y: ep.y1 }, { x: ep.x1 + 76, y: ep.y1 },
          { x: ep.x1 + 76, y: ep.y1 + 38 }, { x: ep.x1 + 12, y: ep.y1 + 38 },
        ];
      }
      return [{ x: ep.x1, y: ep.y1 }, { x: ep.x2, y: ep.y2 }];
    }
    const p1 = { x: ep.x1, y: ep.y1 }, p2 = { x: ep.x2, y: ep.y2 };
    const route = edge.route ?? "straight";
    if (route === "elbow") {
      const midX = (p1.x + p2.x) / 2, midY = (p1.y + p2.y) / 2;
      return Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y)
        ? [p1, { x: midX, y: p1.y }, { x: midX, y: p2.y }, p2]
        : [p1, { x: p1.x, y: midY }, { x: p2.x, y: midY }, p2];
    }
    if (route === "curved") {
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const bend = Math.min(90, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.28);
      const ctrl = {
        x: (p1.x + p2.x) / 2 - Math.sin(angle) * bend,
        y: (p1.y + p2.y) / 2 + Math.cos(angle) * bend,
      };
      return Array.from({ length: 25 }, (_, i) => {
        const t = i / 24, u = 1 - t;
        return {
          x: u * u * p1.x + 2 * u * t * ctrl.x + t * t * p2.x,
          y: u * u * p1.y + 2 * u * t * ctrl.y + t * t * p2.y,
        };
      });
    }
    return [p1, p2];
  }

  function pointAlongRoute(points: { x: number; y: number }[], t: number) {
    const lengths = points.slice(1).map((p, i) =>
      Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
    const total = lengths.reduce((s, l) => s + l, 0) || 1;
    let want = Math.min(1, Math.max(0, t)) * total;
    for (let i = 0; i < lengths.length; i++) {
      const len = lengths[i]!;
      if (want <= len || i === lengths.length - 1) {
        const f = len === 0 ? 0 : want / len;
        const a = points[i]!, b = points[i + 1]!;
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      }
      want -= len;
    }
    return points[points.length - 1]!;
  }

  async function recordVideo() {
    if (nodes.length === 0) { setToast("Place some icons first, then save the video."); return; }
    const sizes = { "720p": [1280, 720], "1080p": [1920, 1080], vertical: [1080, 1920] } as const;
    const bitrates = { "720p": 8_000_000, "1080p": 12_000_000, vertical: 12_000_000 } as const;
    const [W, H] = sizes[videoSize];
    const bitrate = bitrates[videoSize];
    const ui = videoSize === "vertical" ? W / 720 : W / 1280;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      setToast("Video recording is not supported in this browser. PNG/SVG/PDF export still works.");
      return;
    }
    const mimeCandidates = [
      "video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4",
      "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm",
    ];
    const mime = mimeCandidates.find((m) => {
      try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
    });
    if (!mime) {
      setToast("Video recording is not supported in this browser. PNG/SVG/PDF export still works.");
      return;
    }
    setVideoPhase("recording");
    setVideoProgress(0);
    setVideoResult(null);
    videoCancelRef.current = false;

    const logical = await buildExportSvg(false, { explain: videoExplain });
    if (!logical) { setVideoPhase("options"); setToast("Could not render the diagram for video."); return; }
    // Render the SVG at (at least) the size it will occupy in the HD frame,
    // so text and icons are rasterised sharp instead of upscaled.
    const preMargin = (videoSize === "vertical" ? 28 : 36) * ui;
    const preFit = Math.min(
      (W - preMargin * 2) / logical.width,
      (H - preMargin * 2 - 64 * ui) / logical.height,
    );
    const built = preFit > 1
      ? await buildExportSvg(false, { explain: videoExplain, renderScale: Math.min(4, preFit) }) ?? logical
      : logical;
    const svgUrl = URL.createObjectURL(new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("render failed"));
        img.src = svgUrl;
      });
    } catch {
      URL.revokeObjectURL(svgUrl);
      setVideoPhase("options");
      setToast("Could not render the diagram for video.");
      return;
    }

    const b = boundsOf({ nodes, edges }, type);
    const pad = 44;
    const explainOn = videoExplain && explainNodes(nodes, type).length > 0;
    const titleH = explainOn ? EXPORT_TITLE_H : 0;
    const margin = (videoSize === "vertical" ? 28 : 36) * ui;
    const fit = Math.min((W - margin * 2) / built.width, (H - margin * 2 - 64 * ui) / built.height);
    const offX = (W - built.width * fit) / 2;
    const offY = Math.max(margin, (H - 64 * ui - built.height * fit) / 2);
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.imageSmoothingQuality = "high";
    const toX = (wx: number) => offX + (pad + (wx - b.minX)) * fit;
    const toY = (wy: number) => offY + (pad + titleH + (wy - b.minY)) * fit;

    const ordered = type === "sequence"
      ? [...edges].sort((a, c) => (a.seqY ?? 0) - (c.seqY ?? 0)) : [...edges];
    const stepMs = videoSpeed === "slow" ? 3000 : videoSpeed === "fast" ? 1300 : 2100;
    const titleMs = videoTitle ? 1500 : 0;
    const totalMs = titleMs + Math.max(ordered.length, 1) * stepMs + 900;
    const ink = dark ? "#f5f5f4" : "#1c1917";
    const dim = dark ? "#a8a29e" : "#57534e";

    let lastProgressAt = 0;

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx2d.beginPath();
      ctx2d.moveTo(x + r, y);
      ctx2d.arcTo(x + w, y, x + w, y + h, r);
      ctx2d.arcTo(x + w, y + h, x, y + h, r);
      ctx2d.arcTo(x, y + h, x, y, r);
      ctx2d.arcTo(x, y, x + w, y, r);
      ctx2d.closePath();
    };

    const drawFrame = (elapsed: number) => {
      ctx2d.fillStyle = C.canvas;
      ctx2d.fillRect(0, 0, W, H);
      ctx2d.drawImage(img, offX, offY, built.width * fit, built.height * fit);

      const flowElapsed = Math.max(0, elapsed - titleMs);
      const stepIdx = ordered.length
        ? Math.min(ordered.length - 1, Math.floor(flowElapsed / stepMs)) : -1;
      const current = stepIdx >= 0 ? ordered[stepIdx] : undefined;

      // Highlight current step nodes + line
      if (current && elapsed >= titleMs) {
        const ep = edgeEndpoints(current);
        if (ep) {
          ctx2d.strokeStyle = "#14b8a6";
          ctx2d.lineWidth = Math.max(3, 4 * fit);
          ctx2d.globalAlpha = 0.85;
          const routePoints = edgeRoutePoints(current) ?? [];
          ctx2d.beginPath();
          routePoints.forEach((p, i) => {
            if (i === 0) ctx2d.moveTo(toX(p.x), toY(p.y));
            else ctx2d.lineTo(toX(p.x), toY(p.y));
          });
          ctx2d.stroke();
          ctx2d.globalAlpha = 1;
          for (const nd of [ep.source, ep.target]) {
            ctx2d.strokeStyle = "#14b8a6";
            ctx2d.lineWidth = 3 * ui;
            roundRect(toX(nd.x) - 6 * ui, toY(nd.y) - 6 * ui, nd.w * fit + 12 * ui, nodeHeight(nd) * fit + 12 * ui, 14 * ui);
            ctx2d.stroke();
          }
        }
      }
      // Animated packets only on motion arrows (Plain arrows stay still),
      // travelling the arrow's real route.
      for (const edge of ordered) {
        if (edge.motion === false) continue;
        const routePoints = edgeRoutePoints(edge);
        if (!routePoints) continue;
        const baseDur = edge.speed === "slow" ? 3400 : edge.speed === "fast" ? 900 : 1900;
        const dur = edge.style === "dashed" ? baseDur * 0.65 : baseDur;
        const color = edge.packetColor ?? (edge.style === "dashed" ? "#f97316" : "#14b8a6");
        const phases = edge.marker === "arrow" && edge.startMarker === "arrow"
          ? [0, 0.5, -0.25] : [0, 0.5];
        for (const phase of phases) {
          const forward = ((elapsed / dur) + Math.abs(phase)) % 1;
          const t = phase < 0 ? 1 - forward : forward;
          const point = pointAlongRoute(routePoints, t);
          const px = toX(point.x);
          const py = toY(point.y);
          ctx2d.beginPath();
          ctx2d.arc(px, py, (phase === 0 ? 7 : 4.5) * ui, 0, Math.PI * 2);
          ctx2d.fillStyle = color;
          ctx2d.globalAlpha = phase === 0 ? 1 : 0.6;
          ctx2d.fill();
          ctx2d.globalAlpha = 1;
          ctx2d.lineWidth = 2.5 * ui;
          ctx2d.strokeStyle = "#ffffff";
          ctx2d.stroke();
        }
      }
      // Step banner
      if (current && elapsed >= titleMs) {
        const src = nodeById.get(current.source)?.title ?? "";
        const tgt = nodeById.get(current.target)?.title ?? "";
        const line1 = `Step ${stepIdx + 1} of ${ordered.length}:  ${src} → ${tgt}`;
        const line2 = current.label.trim();
        const bannerH = (line2 ? 84 : 56) * ui;
        const bannerY = H - bannerH - 18 * ui;
        ctx2d.fillStyle = dark ? "#1c1917" : "#ffffff";
        roundRect(24 * ui, bannerY, W - 48 * ui, bannerH, 16 * ui);
        ctx2d.fill();
        ctx2d.strokeStyle = dark ? "#44403c" : "#d6d3d1";
        ctx2d.lineWidth = 1.5 * ui;
        ctx2d.stroke();
        ctx2d.fillStyle = ink;
        ctx2d.textAlign = "center";
        ctx2d.font = `700 ${(videoSize === "vertical" ? 25 : 28) * ui}px ui-sans-serif, system-ui, sans-serif`;
        ctx2d.fillText(line1, W / 2, bannerY + 38 * ui, W - 90 * ui);
        if (line2) {
          ctx2d.fillStyle = dim;
          ctx2d.font = `500 ${23 * ui}px ui-sans-serif, system-ui, sans-serif`;
          ctx2d.fillText(line2, W / 2, bannerY + 68 * ui, W - 90 * ui);
        }
      }
      // Title card
      if (videoTitle && elapsed < titleMs) {
        const fade = elapsed > titleMs - 350 ? Math.max(0, (titleMs - elapsed) / 350) : 1;
        ctx2d.globalAlpha = 0.94 * fade;
        ctx2d.fillStyle = C.canvas;
        ctx2d.fillRect(0, 0, W, H);
        ctx2d.globalAlpha = fade;
        // Brand lockup: logo mark, diagram title, tagline, then details.
        const logoSize = 88 * ui;
        drawArchFlowLogo(ctx2d, W / 2 - logoSize / 2, H / 2 - 196 * ui, logoSize);
        ctx2d.fillStyle = ink;
        ctx2d.textAlign = "center";
        ctx2d.font = `800 ${(videoSize === "vertical" ? 44 : 56) * ui}px ui-sans-serif, system-ui, sans-serif`;
        ctx2d.fillText(name.trim() || "ArchFlow Diagram", W / 2, H / 2 - 52 * ui, W - 80 * ui);
        ctx2d.fillStyle = dark ? "#2dd4bf" : "#0f766e";
        ctx2d.font = `700 ${26 * ui}px ui-sans-serif, system-ui, sans-serif`;
        ctx2d.fillText(`ArchFlow · ${ARCHFLOW_TAGLINE}`, W / 2, H / 2 - 12 * ui, W - 80 * ui);
        ctx2d.fillStyle = dim;
        ctx2d.font = `600 ${28 * ui}px ui-sans-serif, system-ui, sans-serif`;
        ctx2d.fillText(TYPE_META[type].label, W / 2, H / 2 + 36 * ui);
        ctx2d.font = `500 ${22 * ui}px ui-sans-serif, system-ui, sans-serif`;
        ctx2d.fillText(`${nodes.length} components · ${edges.length} connections`, W / 2, H / 2 + 76 * ui);
        ctx2d.globalAlpha = 1;
      }
      // Progress bar (burned into video bottom edge)
      ctx2d.fillStyle = "#14b8a6";
      ctx2d.fillRect(0, H - 6 * ui, W * Math.min(1, elapsed / totalMs), 6 * ui);
    };

    drawFrame(0);
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
    const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
    recorder.start(200);
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const timer = setInterval(() => {
        const elapsed = performance.now() - start;
        drawFrame(Math.min(elapsed, totalMs));
        if (elapsed - lastProgressAt > 120) {
          lastProgressAt = elapsed;
          setVideoProgress(Math.min(1, elapsed / totalMs));
        }
        if (videoCancelRef.current || elapsed >= totalMs) {
          clearInterval(timer);
          resolve();
        }
      }, 33);
    });
    drawFrame(totalMs);
    await new Promise((r) => setTimeout(r, 250));

    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    URL.revokeObjectURL(svgUrl);
    if (videoCancelRef.current) {
      setVideoPhase("options");
      setToast("Video recording cancelled.");
      return;
    }
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    if (blob.size < 8192) {
      setVideoPhase("options");
      setToast("Recording produced an empty file in this browser. Try again, or use PNG/PDF export.");
      return;
    }
    const isMp4 = mime.includes("mp4");
    const resLabel = videoSize === "vertical" ? "1080x1920" : videoSize;
    const filename = `archflow-${fileBase()}-${resLabel}.${isMp4 ? "mp4" : "webm"}`;
    setVideoResult((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return {
        url: URL.createObjectURL(blob), blob, size: blob.size,
        duration: totalMs / 1000, format: isMp4 ? "MP4" : "WebM", filename,
        width: W, height: H, bitrate,
      };
    });
    setVideoPhase("done");
    setToast(`Video ready — ${W}×${H} ${isMp4 ? "MP4" : "WebM"}. Preview it, then download or share.`);
  }

  /** Phone-friendly save: Web Share (Save to Photos/Files) when the device
   * supports sharing files, otherwise a normal blob download. */
  async function shareVideo() {
    if (!videoResult) return;
    const file = new File([videoResult.blob], videoResult.filename, {
      type: videoResult.blob.type || "video/mp4",
    });
    try {
      if (typeof navigator.share === "function" &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: videoResult.filename,
          text: `${name.trim() || "ArchFlow diagram"} — ${videoResult.width}×${videoResult.height} video`,
        });
        setToast("Video shared. Choose Save to Photos/Files in the share sheet to keep it.");
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setToast("Share cancelled — the video is still here to download.");
        return;
      }
      // Fall through to download on any other share failure.
    }
    downloadBlob(videoResult.blob, videoResult.filename);
    setToast("Sharing files is not available here, so the video was downloaded instead.");
  }


  const jsonPayload = () => JSON.stringify(
    { app: "ArchFlow", version: DIAGRAM_DATA_VERSION, name, type, data: { version: DIAGRAM_DATA_VERSION, nodes, edges, settings: { font: diagramFont, sketch: iconStyle === "sketch", iconStyle, canvasBg: canvasBg || undefined } } }, null, 2);

  function exportJson() {
    setShowExport(false);
    downloadBlob(new Blob([jsonPayload()], { type: "application/json" }), `${fileBase()}.json`);
    setToast("JSON exported. Import it any time to reopen this diagram.");
  }
  async function copyJson() {
    setShowExport(false);
    try {
      await navigator.clipboard.writeText(jsonPayload());
      setToast("Diagram JSON copied to clipboard.");
    } catch {
      setToast("Clipboard is blocked here. Use Download JSON instead.");
    }
  }
  async function importJson(file: File) {
    setShowExport(false);
    if (file.size > 2_000_000) {
      setToast("That file is over the 2 MB import limit. Nothing was imported.");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as {
        name?: string; type?: DiagramType; data?: DiagramData;
      };
      const data = parsed.data;
      if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
        setToast("That file is not an ArchFlow JSON diagram.");
        return;
      }
      if (data.nodes.length > 500 || data.edges.length > 1000) {
        setToast("That diagram is too large (max 500 components, 1000 connections). Nothing was imported.");
        return;
      }
      // Prototype-pollution + depth guard on untrusted JSON.
      const stack: { value: unknown; depth: number }[] = [{ value: parsed, depth: 0 }];
      while (stack.length > 0) {
        const { value, depth } = stack.pop()!;
        if (depth > 12) {
          setToast("That file is nested too deeply to import safely.");
          return;
        }
        if (Array.isArray(value)) {
          for (const item of value) stack.push({ value: item, depth: depth + 1 });
        } else if (value && typeof value === "object") {
          for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
            if (key === "__proto__" || key === "constructor" || key === "prototype") {
              setToast("That file contains a forbidden key and was not imported.");
              return;
            }
            stack.push({ value: v, depth: depth + 1 });
          }
        }
      }
      const cleanNodes: DNode[] = data.nodes.map((n) => ({
        id: String(n.id ?? uid("n")), kind: String(n.kind ?? "service"),
        title: String(n.title ?? "Component"), subtitle: String(n.subtitle ?? ""),
        x: Number.isFinite(Number(n.x)) ? Number(n.x) : 0,
        y: Number.isFinite(Number(n.y)) ? Number(n.y) : 0,
        w: Number.isFinite(Number(n.w)) && Number(n.w) > 0 ? Math.min(Number(n.w), 5000) : 210,
        h: n.h != null ? Number(n.h) : undefined,
        fields: Array.isArray(n.fields) ? n.fields.map(String) : [],
        tone: String(n.tone ?? "stone"),
        icon: n.icon ? String(n.icon) : undefined,
        font: n.font === "hand" || n.font === "mono" || n.font === "sans" ? n.font : undefined,
        fontSize: n.fontSize != null ? Number(n.fontSize) : undefined,
        bold: n.bold === true ? true : undefined,
        color: n.color ? String(n.color) : undefined,
        explain: n.explain ? String(n.explain) : undefined,
        group: n.group ? String(n.group) : undefined,
        fillColor: typeof n.fillColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(n.fillColor) ? n.fillColor : undefined,
        strokeColor: typeof n.strokeColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(n.strokeColor) ? n.strokeColor : undefined,
        strokeWidth: n.strokeWidth != null && Number.isFinite(Number(n.strokeWidth)) ? Math.min(12, Math.max(0.5, Number(n.strokeWidth))) : undefined,
        strokeStyle: n.strokeStyle === "dashed" || n.strokeStyle === "dotted" ? n.strokeStyle : undefined,
        opacity: n.opacity != null && Number.isFinite(Number(n.opacity)) ? Math.min(1, Math.max(0.1, Number(n.opacity))) : undefined,
        textAlign: n.textAlign === "left" || n.textAlign === "right" || n.textAlign === "center" ? n.textAlign : undefined,
        edgeStyle: n.edgeStyle === "sharp" || n.edgeStyle === "round" ? n.edgeStyle : undefined,
        locked: n.locked === true ? true : undefined,
        points: typeof n.points === "string" ? n.points.slice(0, 20000) : undefined,
      }));
      const ids = new Set(cleanNodes.map((n) => n.id));
      const cleanEdges: DEdge[] = data.edges
        .filter((e) => ids.has(e.source) && ids.has(e.target))
        .map((e) => ({
          id: String(e.id ?? uid("e")), source: e.source, target: e.target,
          label: String(e.label ?? ""), style: e.style === "dashed" ? "dashed" : "solid",
          marker: (e.marker ?? "arrow") as EdgeMarker,
          startMarker: e.startMarker as EdgeMarker | undefined,
          arrowKind: e.arrowKind && ARROW_KINDS.has(e.arrowKind) ? e.arrowKind : undefined,
          seqY: e.seqY != null ? Number(e.seqY) : undefined,
          labelT: e.labelT != null ? Number(e.labelT) : undefined,
          motion: e.motion === true ? true : e.motion === false ? false : undefined,
          speed: e.speed === "slow" || e.speed === "fast" ? e.speed : undefined,
          packetColor: e.packetColor ? String(e.packetColor) : undefined,
          route: e.route === "elbow" || e.route === "curved" ? e.route : undefined,
          color: typeof e.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(e.color) ? e.color : undefined,
          width: e.width != null && Number.isFinite(Number(e.width))
            ? Math.min(12, Math.max(0.5, Number(e.width))) : undefined,
          startLabel: e.startLabel ? String(e.startLabel).slice(0, 60) : undefined,
          endLabel: e.endLabel ? String(e.endLabel).slice(0, 60) : undefined,
        }));
      const nextType = parsed.type && TYPE_ORDER.includes(parsed.type) ? parsed.type : type;
      pushHistory();
      loadDiagram(nextType, parsed.name || "Imported diagram",
        { nodes: cleanNodes, edges: cleanEdges, settings: data.settings }, null, "Imported — not saved yet");
      setToast("Diagram imported from JSON.");
    } catch {
      setToast("Could not read that JSON file.");
    }
  }

  // ----- edge geometry -----
  function borderPoint(node: DNode, towardX: number, towardY: number) {
    const h = nodeHeight(node);
    const cx = node.x + node.w / 2, cy = node.y + h / 2;
    const dx = towardX - cx, dy = towardY - cy;
    if (dx === 0 && dy === 0) return { x: cx, y: cy };
    const scale = Math.min(
      (node.w / 2) / Math.max(Math.abs(dx), 0.001),
      (h / 2) / Math.max(Math.abs(dy), 0.001),
    ) * (node.kind === "decision" ? 0.92 : 1);
    return { x: cx + dx * scale, y: cy + dy * scale };
  }

  function renderEdge(edge: DEdge, part: "line" | "label" = "line") {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) return null;
    const isSel = selection?.kind === "edge" && selection.id === edge.id;
    const color = isSel ? C.accent : (edge.color ?? C.edge);
    const lineWidth = isSel ? Math.max(2.6, edge.width ?? 1.9) : (edge.width ?? 1.9);
    const dash = edge.style === "dashed" ? "7 5" : undefined;
    const label = edge.label.trim();

    const labelEl = (lx: number, ly: number, anchor: "middle" | "start" = "middle") => {
      if (!label || part !== "label") return null;
      const w = label.length * 6.6 + 12;
      const rx = anchor === "middle" ? lx - w / 2 : lx - 4;
      return (
        <g pointerEvents="none">
          <rect x={rx} y={ly - 11} width={w} height={19} rx={9.5} fill={C.labelBg} fillOpacity={0.94}
            stroke={C.grid} strokeWidth={1} />
          <text x={lx} y={ly + 3} fontSize={11.5} fontWeight={600} fill={C.ink} textAnchor={anchor}
            fontFamily={FONT_STACKS[diagramFont]}>
            {label}
          </text>
        </g>
      );
    };

    const isPlayCurrent = playEdge?.id === edge.id;
    // Plain arrows (motion:false) never get packets — not even in Play Flow.
    // The global Motion toggle is the master pause for motion arrows.
    const motionOn = part === "line" && motion && edge.motion !== false;
    const packetColor = edge.packetColor ?? (edge.style === "dashed" ? "#f97316" : "#14b8a6");
    const baseDur = edge.speed === "slow" ? 3.4 : edge.speed === "fast" ? 0.9 : 1.9;
    const dur = edge.style === "dashed" ? baseDur * 0.65 : baseDur;
    const motionEl = (x1: number, y1: number, x2: number, y2: number, routePath?: string) => {
      if (!motionOn) return null;
      const path = routePath ?? `M ${x1} ${y1} L ${x2} ${y2}`;
      return (
        <g className="af-motion" pointerEvents="none">
          <path d={path} fill="none" stroke={packetColor} strokeWidth={2.6}
            strokeDasharray="2 11" strokeLinecap="round" className="af-flow"
            style={{ animationDuration: `${dur * 0.55}s` }} />
          <circle r={isPlayCurrent ? 7 : 5} fill={packetColor} stroke="#ffffff" strokeWidth={2}>
            <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={path} />
          </circle>
          <circle r={3.4} fill={packetColor} fillOpacity={0.65}>
            <animateMotion dur={`${dur}s`} begin={`${-dur / 2}s`} repeatCount="indefinite" path={path} />
          </circle>
          {edge.marker === "arrow" && edge.startMarker === "arrow" && (
            <circle r={4} fill={packetColor} fillOpacity={0.85} stroke="#ffffff" strokeWidth={1.6}>
              <animateMotion dur={`${dur}s`} begin={`${-dur / 4}s`} repeatCount="indefinite"
                path={path} keyPoints="1;0" keyTimes="0;1" calcMode="linear" />
            </circle>
          )}
        </g>
      );
    };
    const edgeAttrs = {
      "data-edge-id": edge.id,
      "data-arrow-kind": edge.arrowKind ?? "legacy",
      "data-motion": edge.motion === false ? "off" : "on",
      "data-route": edge.route ?? "straight",
    } as const;

    const hitProps = {
      className: "af-edge export-remove",
      role: "button",
      "aria-label": `Connection ${source.title} to ${target.title}${label ? `: ${label}` : ""}. Double-tap to edit label.`,
      tabIndex: 0,
      stroke: "transparent", strokeWidth: Math.max(20, 30 / view.k), fill: "none",
      onPointerDown: (e: RPointerEvent) => {
        e.stopPropagation();
        if (pointersRef.current.size > 1) return;
        if (tool === "eraser") { deleteEdgeById(edge.id); return; }
        setSelection({ kind: "edge", id: edge.id });
        setMulti([]);
        const now = Date.now();
        const last = lastEdgeTapRef.current;
        if (last && last.id === edge.id && now - last.at < 380) {
          lastEdgeTapRef.current = null;
          setEditingEdgeId(edge.id);
        } else {
          lastEdgeTapRef.current = { id: edge.id, at: now };
        }
      },
    } as const;

    // Sequence message (horizontal, ordered by seqY) or self-message loop.
    if (type === "sequence" && edge.seqY != null) {
      const y = source.y + edge.seqY;
      const sx = source.x + source.w / 2;
      const tx = target.x + target.w / 2;
      if (edge.source === edge.target) {
        const loopW = 76, loopH = 38;
        if (part === "label") return <g key={edge.id}>{labelEl(sx + loopW + 10, y + loopH / 2, "start")}</g>;
        return (
          <g key={edge.id} {...edgeAttrs}>
            <path {...hitProps} d={`M ${sx} ${y} H ${sx + loopW} V ${y + loopH} H ${sx + 12}`} />
            <path d={`M ${sx} ${y} H ${sx + loopW} V ${y + loopH} H ${sx + 12}`}
              fill="none" stroke={color} strokeWidth={lineWidth} strokeDasharray={dash} pointerEvents="none" />
            <MarkerShape kind={edge.marker} x={sx + 6} y={y + loopH} angle={Math.PI} color={color} bg={C.canvas} />
            {motionEl(sx, y, sx + 12, y + loopH,
              `M ${sx} ${y} H ${sx + loopW} V ${y + loopH} H ${sx + 12}`)}
            {labelEl(sx + loopW + 10, y + loopH / 2, "start")}
          </g>
        );
      }
      if (part === "label") return <g key={edge.id}>{labelEl((sx + tx) / 2, y - 9)}</g>;
      const dir = tx >= sx ? 1 : -1;
      const angle = dir > 0 ? 0 : Math.PI;
      const x2 = tx - dir * trimLen(edge.marker);
      const x1 = sx + dir * trimLen(edge.startMarker);
      return (
        <g key={edge.id} {...edgeAttrs}>
          <line {...hitProps} x1={sx} y1={y} x2={tx} y2={y} />
          <line x1={x1} y1={y} x2={x2} y2={y} stroke={color}
            strokeWidth={lineWidth} strokeDasharray={dash} pointerEvents="none" />
          <MarkerShape kind={edge.marker} x={tx} y={y} angle={angle} color={color} bg={C.canvas} />
          <MarkerShape kind={edge.startMarker} x={sx} y={y} angle={angle + Math.PI} color={color} bg={C.canvas} />
          {motionEl(sx, y, tx, y)}
          {labelEl((sx + tx) / 2, y - 9)}
        </g>
      );
    }

    const sc = { x: source.x + source.w / 2, y: source.y + nodeHeight(source) / 2 };
    const tc = { x: target.x + target.w / 2, y: target.y + nodeHeight(target) / 2 };
    const p1 = borderPoint(source, tc.x, tc.y);
    const p2 = borderPoint(target, sc.x, sc.y);
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const q1 = { x: p1.x + ux * trimLen(edge.startMarker), y: p1.y + uy * trimLen(edge.startMarker) };
    const q2 = { x: p2.x - ux * trimLen(edge.marker), y: p2.y - uy * trimLen(edge.marker) };
    const lt = edge.labelT ?? 0.5;
    const route = edge.route ?? "straight";
    const midX = (p1.x + p2.x) / 2, midY = (p1.y + p2.y) / 2;
    const horizontalFirst = Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
    const elbowPath = horizontalFirst
      ? `M ${p1.x} ${p1.y} H ${midX} V ${p2.y} H ${p2.x}`
      : `M ${p1.x} ${p1.y} V ${midY} H ${p2.x} V ${p2.y}`;
    const bend = Math.min(90, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.28);
    const ctrl = { x: midX - uy * bend, y: midY + ux * bend };
    const curvedPath = `M ${p1.x} ${p1.y} Q ${ctrl.x} ${ctrl.y} ${p2.x} ${p2.y}`;
    const routePath = route === "elbow" ? elbowPath : route === "curved" ? curvedPath : undefined;
    const endAngle = route === "elbow"
      ? (horizontalFirst ? (p2.x >= midX ? 0 : Math.PI) : (p2.y >= midY ? Math.PI / 2 : -Math.PI / 2))
      : route === "curved" ? Math.atan2(p2.y - ctrl.y, p2.x - ctrl.x) : angle;
    const startAngle = route === "elbow"
      ? (horizontalFirst ? (midX >= p1.x ? Math.PI : 0) : (midY >= p1.y ? -Math.PI / 2 : Math.PI / 2))
      : route === "curved" ? Math.atan2(p1.y - ctrl.y, p1.x - ctrl.x) : angle + Math.PI;
    const labelPoint = route === "elbow"
      ? (horizontalFirst ? { x: midX, y: midY } : { x: midX, y: midY })
      : route === "curved"
        ? { x: 0.25 * p1.x + 0.5 * ctrl.x + 0.25 * p2.x, y: 0.25 * p1.y + 0.5 * ctrl.y + 0.25 * p2.y }
        : { x: p1.x + (p2.x - p1.x) * lt - uy * 10, y: p1.y + (p2.y - p1.y) * lt + ux * 10 };
    const endLabelEl = (text: string | undefined, at: { x: number; y: number }, dx: number, dy: number) => {
      if (!text?.trim() || part !== "label") return null;
      return (
        <g pointerEvents="none">
          <rect x={at.x + dx - text.length * 3.4 - 5} y={at.y + dy - 10}
            width={text.length * 6.8 + 10} height={18} rx={9}
            fill={C.labelBg} fillOpacity={0.94} stroke={C.grid} strokeWidth={1} />
          <text x={at.x + dx} y={at.y + dy + 3.5} fontSize={11} fontWeight={700}
            fill={C.ink} textAnchor="middle" fontFamily={FONT_STACKS[diagramFont]}>{text}</text>
        </g>
      );
    };
    if (part === "label") {
      return (
        <g key={edge.id}>
          {labelEl(labelPoint.x, labelPoint.y)}
          {endLabelEl(edge.startLabel, p1, ux * 26 - uy * 14, uy * 26 + ux * 14)}
          {endLabelEl(edge.endLabel, p2, -ux * 26 - uy * 14, -uy * 26 + ux * 14)}
        </g>
      );
    }
    return (
      <g key={edge.id} {...edgeAttrs}>
        {routePath
          ? <path {...hitProps} d={routePath} />
          : <line {...hitProps} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} />}
        {routePath ? (
          <path d={routePath} fill="none" stroke={color}
            strokeWidth={lineWidth} strokeDasharray={dash} pointerEvents="none" />
        ) : (
          <line x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} stroke={color}
            strokeWidth={lineWidth} strokeDasharray={dash} pointerEvents="none" />
        )}
        <MarkerShape kind={edge.marker} x={p2.x} y={p2.y} angle={endAngle} color={color} bg={C.canvas} />
        <MarkerShape kind={edge.startMarker} x={p1.x} y={p1.y} angle={startAngle} color={color} bg={C.canvas} />
        {motionEl(p1.x, p1.y, p2.x, p2.y, routePath)}
        {labelEl(labelPoint.x, labelPoint.y)}
      </g>
    );
  }

  // Activation bars for sequence participants.
  const activationBars = useMemo(() => {
    if (type !== "sequence") return [];
    const bars: { id: string; x: number; y1: number; y2: number; color: string }[] = [];
    for (const nd of nodes) {
      if (nd.kind !== "participant" && nd.kind !== "actor") continue;
      const ys = edges
        .filter((e) => e.seqY != null && (e.source === nd.id || e.target === nd.id))
        .map((e) => nd.y + (e.seqY ?? 0));
      if (ys.length < 2) continue;
      const y1 = Math.min(...ys), y2 = Math.max(...ys);
      if (y2 - y1 < 20) continue;
      bars.push({ id: nd.id, x: nd.x + nd.w / 2 - 5, y1, y2, color: toneOf(nd).head });
    }
    return bars;
  }, [type, nodes, edges]);

  const paletteItems = PALETTES[type].filter((item) => {
    const q = paletteQuery.trim().toLowerCase();
    return item.label.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q)
      || item.category.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
      || item.icon.toLowerCase().includes(q);
  });
  const paletteCategories = [...new Set(PALETTES[type].map((i) => i.category))];
  const visiblePaletteItems = paletteQuery.trim() || activeCategory === "All"
    ? paletteItems
    : paletteItems.filter((i) => i.category === activeCategory);
  const orderedNodes = [...nodes].sort((a, b) =>
    Number(isBoundaryKind(b.kind)) - Number(isBoundaryKind(a.kind)));
  const playEdges = type === "sequence"
    ? [...edges].sort((a, b) => (a.seqY ?? 0) - (b.seqY ?? 0))
    : edges;
  const playEdge = playStep != null ? playEdges[Math.min(playStep, playEdges.length - 1)] : undefined;

  useEffect(() => {
    if (!playPlaying || playStep == null) return;
    const t = setInterval(() => {
      setPlayStep((s) => {
        if (s == null) return s;
        if (s >= playEdges.length - 1) { setPlayPlaying(false); return s; }
        return s + 1;
      });
    }, playSpeed === "slow" ? 3800 : playSpeed === "fast" ? 1400 : 2400);
    return () => clearInterval(t);
  }, [playPlaying, playStep, playEdges.length, playSpeed]);

  useEffect(() => {
    const onVis = () => {
      const svg = svgRef.current;
      if (!svg) return;
      if (document.hidden) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // ----- small UI pieces -----
  const inputCls =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-base lg:py-2 lg:text-sm text-[var(--text)] outline-none placeholder:text-[var(--dim)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:bg-[var(--surface)]";
  const labelCls = "block text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--dim)] mb-1.5";

  function ToolBtn({ icon, label, onClick, active, disabled, hideLabelOnMobile, ariaLabel, shortcut }: {
    icon: string; label: string; onClick: () => void; active?: boolean;
    disabled?: boolean; hideLabelOnMobile?: boolean; ariaLabel?: string; shortcut?: string;
  }) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel ?? label}
        aria-pressed={active}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-sm font-semibold shadow-[var(--shadow-sm)] hover:bg-[var(--surface-hover)] disabled:opacity-40 lg:min-h-0"
        style={active
          ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
          : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
        <Icon name={icon} size={16} />
        <span className={hideLabelOnMobile ? "hidden md:inline" : ""}>{label}</span>
        {shortcut && <kbd className="hidden rounded border border-current px-1 text-[10px] opacity-60 md:inline">{shortcut}</kbd>}
      </button>
    );
  }

  function moveMessage(dir: -1 | 1) {
    if (!selectedEdge || selectedEdge.seqY == null) return;
    const msgs = edges.filter((e) => e.seqY != null).sort((a, b) => (a.seqY ?? 0) - (b.seqY ?? 0));
    const idx = msgs.findIndex((e) => e.id === selectedEdge.id);
    const other = msgs[idx + dir];
    if (!other) return;
    pushHistory();
    setEdges((es) => es.map((e) => {
      if (e.id === selectedEdge.id) return { ...e, seqY: other.seqY };
      if (e.id === other.id) return { ...e, seqY: selectedEdge.seqY };
      return e;
    }));
    setDirty(true);
  }

  function renderArrowChooser() {
    if (!showArrowChooser) return null;
    const targetEdge = arrowChooserEdgeId
      ? edges.find((e) => e.id === arrowChooserEdgeId) : undefined;
    const notationTitle = type === "architecture" ? "HLD notation"
      : type === "er" ? "ER notation — Crow's Foot"
      : type === "class" ? "Class notation — UML"
      : type === "sequence" ? "Sequence notation"
      : "Flowchart notation";

    const arrowCard = (
      choice: ArrowChoice, active: boolean, onPick: () => void, disabled = false,
    ) => (
      <button key={`${choice.group}-${choice.id}`} type="button" disabled={disabled}
        data-arrow-choice={choice.id} data-arrow-group={choice.group}
        aria-label={`Choose arrow type: ${choice.label}. ${choice.blurb}`}
        aria-pressed={active}
        className="af-card-hover relative flex min-h-[132px] flex-col rounded-2xl border-2 p-2.5 text-left disabled:cursor-not-allowed disabled:opacity-45"
        style={active
          ? { borderColor: "var(--accent)", background: "var(--surface2)", boxShadow: "0 0 0 1px var(--accent)" }
          : { borderColor: "var(--border)", background: "var(--surface)" }}
        onClick={onPick}>
        {active && (
          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
            aria-hidden="true">
            <Icon name="check" size={14} />
          </span>
        )}
        <span className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5">
          <ArrowPreview choice={choice} dark={dark} />
        </span>
        <span className="mt-2 block pr-6 text-[15px] font-extrabold leading-tight">{choice.label}</span>
        <span className="mt-1 block text-xs leading-snug text-[var(--dim)]">{choice.blurb}</span>
        <span className="mt-auto pt-2 text-[11px] font-extrabold uppercase tracking-wide"
          style={{ color: choice.motion ? "var(--accent)" : "var(--dim)" }}>
          {choice.motion ? "● Motion" : "○ No motion"}
        </span>
      </button>
    );

    const sectionTitle = (title: string, hint: string) => (
      <div className="mb-2 mt-5 first:mt-0">
        <h3 className="text-sm font-extrabold tracking-tight">{title}</h3>
        <p className="text-xs leading-snug text-[var(--dim)]">{hint}</p>
      </div>
    );

    const swatch = (
      label: string, value: string | undefined, active: boolean,
      onPick: () => void, disabled = false,
    ) => (
      <button key={label} type="button" disabled={disabled}
        aria-label={label} aria-pressed={active} title={label}
        className="flex h-11 w-11 items-center justify-center rounded-full border-2 text-[11px] font-extrabold disabled:cursor-not-allowed disabled:opacity-40 lg:h-9 lg:w-9"
        style={{
          background: value ?? "var(--surface)",
          color: value ? "#ffffff" : "var(--text)",
          borderColor: active ? "var(--text)" : "var(--border)",
          boxShadow: active ? "0 0 0 2px var(--surface), 0 0 0 4px var(--text)" : undefined,
        }}
        onClick={onPick}>
        {!value && "Auto"}
      </button>
    );

    return (
      <>
        <button type="button" aria-label="Close arrow type chooser"
          className="fixed inset-0 z-[59] bg-black/45 lg:hidden"
          onClick={closeArrowChooser} />
        <section role="dialog" aria-modal={isMobile} aria-label="Choose arrow type"
          data-arrow-chooser="true"
          className="af-sheet-in fixed inset-x-0 bottom-0 z-[60] flex max-h-[90dvh] flex-col overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl lg:inset-x-auto lg:bottom-auto lg:right-4 lg:top-[116px] lg:max-h-[calc(100dvh-132px)] lg:w-[760px] lg:max-w-[calc(100vw-32px)] lg:rounded-3xl">
          <div className="flex justify-center pb-0.5 pt-2.5 lg:hidden" {...sheetSwipeProps(closeArrowChooser)}>
            <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
          </div>
          <header className="shrink-0 border-b border-[var(--border)] px-4 pb-3 pt-2 lg:pt-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold leading-tight tracking-tight">Choose arrow type</h2>
                <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">
                  {targetEdge
                    ? `${nodeById.get(targetEdge.source)?.title ?? "Source"} → ${nodeById.get(targetEdge.target)?.title ?? "Target"} · changes this arrow and becomes your next default.`
                    : "Pick before connecting. Your choice is remembered for the next arrows."}
                </p>
              </div>
              <button type="button" aria-label="Close arrow chooser"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface2)]"
                onClick={closeArrowChooser}>
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-2.5"
              role="status" aria-label={`Selected arrow type ${chooserChoice.label}`}>
              <div className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5">
                <ArrowPreview choice={chooserChoice} dark={dark} large />
              </div>
              <div className="w-[132px] shrink-0 sm:w-[180px]">
                <p className="truncate text-[15px] font-extrabold leading-tight">{chooserChoice.label}</p>
                <p className="mt-1 text-xs font-bold text-[var(--dim)]">
                  {chooserChoice.motion ? "Motion on" : "No motion"} · {chooserChoice.route}
                  {chooserChoice.motion ? ` · ${chooserChoice.speed}` : ""}
                </p>
              </div>
            </div>
          </header>

          <div className="af-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_196px]">
              <div className="min-w-0">
                {sectionTitle("Style", "Plain or motion first — this is the main choice.")}
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Arrow styles">
                  {STYLE_ARROW_CARDS.map((card) => {
                    const choice = styleChoice(card, chooserChoice, type);
                    return arrowCard(choice, chooserChoice.id === card.id,
                      () => applyChooserChoice(choice));
                  })}
                </div>

                {sectionTitle("Route", type === "sequence"
                  ? "Sequence messages stay horizontal on their lifelines."
                  : "Combine any style or notation with a straight, curved or elbow path.")}
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Arrow routes">
                  {ROUTE_CARDS.map(({ route, label, blurb }) => {
                    const choice = { ...chooserChoice, route };
                    const active = chooserChoice.route === route;
                    return (
                      <button key={route} type="button" disabled={type === "sequence"}
                        data-arrow-route={route}
                        aria-label={`Choose arrow route: ${label}. ${blurb}`}
                        aria-pressed={active}
                        className="af-card-hover relative flex min-h-[104px] flex-col rounded-2xl border-2 p-2 text-left disabled:cursor-not-allowed disabled:opacity-45"
                        style={active
                          ? { borderColor: "var(--accent)", background: "var(--surface2)", boxShadow: "0 0 0 1px var(--accent)" }
                          : { borderColor: "var(--border)", background: "var(--surface)" }}
                        onClick={() => applyChooserChoice(choice)}>
                        {active && (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full"
                            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                            aria-hidden="true">
                            <Icon name="check" size={14} />
                          </span>
                        )}
                        <span className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5">
                          <ArrowPreview choice={choice} dark={dark} />
                        </span>
                        <span className="mt-1.5 block text-sm font-extrabold leading-tight">{label}</span>
                        <span className="block text-[11px] leading-snug text-[var(--dim)]">{blurb}</span>
                      </button>
                    );
                  })}
                </div>

                {sectionTitle(notationTitle, "Correct symbols for this diagram. Motion and route stay as selected above.")}
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={`${notationTitle} arrow types`}>
                  {PRESETS[type].map((preset) => {
                    const choice = notationChoice(preset, {
                      ...chooserChoice,
                      route: type === "sequence" ? "straight" : chooserChoice.route,
                    });
                    const disabled = preset.id === "seq-self" && targetEdge != null &&
                      targetEdge.source !== targetEdge.target;
                    return arrowCard(choice, chooserChoice.id === preset.id,
                      () => applyChooserChoice(choice), disabled);
                  })}
                </div>
                {type === "sequence" && targetEdge && targetEdge.source !== targetEdge.target && (
                  <p className="mt-2 text-xs leading-snug text-[var(--dim)]">
                    Self message needs a participant connected to itself, so it is disabled for this arrow.
                  </p>
                )}
              </div>

              <aside aria-label="Arrow appearance controls"
                className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-3 lg:sticky lg:top-0">
                <h3 className="text-sm font-extrabold tracking-tight">Appearance</h3>
                <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
                  Colour, thickness and packet speed for the selected type.
                </p>

                <div className="mt-4">
                  <span className={labelCls}>Line colour</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Arrow line colour">
                    {swatch("Line colour Auto", undefined, !chooserChoice.color,
                      () => applyChooserChoice({ ...chooserChoice, color: undefined }))}
                    {["#0f766e", "#2563eb", "#dc2626", "#f97316", "#7c3aed", "#111827"].map((c) =>
                      swatch(`Line colour ${c}`, c, chooserChoice.color === c,
                        () => applyChooserChoice({ ...chooserChoice, color: c })))}
                  </div>
                </div>

                <div className="mt-4">
                  <span className={labelCls}>Thickness</span>
                  <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Arrow thickness">
                    {([["Thin", 1.2], ["Normal", 1.9], ["Thick", 3.2], ["Bold", 4.5]] as [string, number][]).map(([label, w]) => {
                      const active = (chooserChoice.width ?? 1.9) === w;
                      return (
                        <button key={label} type="button" aria-label={`Arrow thickness ${label}`}
                          aria-pressed={active}
                          className="min-h-11 rounded-xl border px-2 text-sm font-bold"
                          style={active
                            ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                            : { borderColor: "var(--border)", background: "var(--surface)" }}
                          onClick={() => applyChooserChoice({
                            ...chooserChoice, width: w === 1.9 ? undefined : w,
                          })}>
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4">
                  <span className={labelCls}>Packet colour</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Arrow packet colour">
                    {["#14b8a6", "#f97316", "#2563eb", "#dc2626", "#7c3aed", "#f59e0b"].map((c) =>
                      swatch(`Packet colour ${c}`, c, chooserChoice.packetColor === c,
                        () => applyChooserChoice({ ...chooserChoice, packetColor: c }),
                        !chooserChoice.motion))}
                  </div>
                  {!chooserChoice.motion && (
                    <p className="mt-1.5 text-xs leading-snug text-[var(--dim)]">
                      No packets on a plain arrow — choose Motion to use these.
                    </p>
                  )}
                </div>

                <div className="mt-4">
                  <span className={labelCls}>Packet speed</span>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Arrow packet speed">
                    {(["slow", "normal", "fast"] as ArrowSpeed[]).map((speed) => {
                      const active = chooserChoice.speed === speed;
                      return (
                        <button key={speed} type="button" disabled={!chooserChoice.motion}
                          aria-label={`Packet speed ${speed}`} aria-pressed={active}
                          className="min-h-11 rounded-xl border px-1 text-[13px] font-bold capitalize disabled:cursor-not-allowed disabled:opacity-40"
                          style={active
                            ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                            : { borderColor: "var(--border)", background: "var(--surface)" }}
                          onClick={() => applyChooserChoice({ ...chooserChoice, speed })}>
                          {speed}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>
          </div>

          <footer className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-safe lg:pb-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" aria-label="Apply arrow type to all arrows"
                disabled={edges.length === 0}
                className="min-h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-4 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
                onClick={applyArrowToAll}>
                Apply to all arrows{edges.length > 0 ? ` (${edges.length})` : ""}
              </button>
              {targetEdge ? (
                <>
                  <button type="button" aria-label="Connect another arrow with this type"
                    className="min-h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-extrabold"
                    onClick={startConnectingWithChoice}>
                    Connect another
                  </button>
                  <button type="button" aria-label="Done choosing arrow type"
                    className="min-h-12 flex-1 rounded-xl px-4 text-[15px] font-extrabold"
                    style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                    onClick={closeArrowChooser}>
                    Done
                  </button>
                </>
              ) : (
                <button type="button" aria-label={`Start connecting with ${chooserChoice.label} arrow`}
                  className="min-h-12 flex-[1.4] rounded-xl px-4 text-[15px] font-extrabold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                  onClick={startConnectingWithChoice}>
                  Start connecting · {chooserChoice.label}
                </button>
              )}
            </div>
          </footer>
        </section>
      </>
    );
  }

  function renderProps() {
    if (selectedEdge) {
      const choice = arrowChoiceFromEdge(selectedEdge, type);
      return (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold tracking-tight">Connection</h2>
            <button type="button" aria-label="Close properties" className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] lg:hidden"
              onClick={() => setPropsOpen(false)}><Icon name="x" size={18} /></button>
          </div>
          <p className="-mt-3 truncate text-sm font-medium text-[var(--dim)]">
            {nodeById.get(selectedEdge.source)?.title} → {nodeById.get(selectedEdge.target)?.title}
          </p>

          <section aria-label="Arrow type" className="rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Arrow type</h3>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold">
                {choice.motion ? "Motion on" : "No motion"} · {choice.route}
              </span>
            </div>
            <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1">
              <ArrowPreview choice={choice} dark={dark} large />
            </div>
            <p className="mt-2 text-[15px] font-extrabold leading-tight">{choice.label}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">{choice.blurb}</p>
            <button type="button" aria-label="Change arrow type"
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-extrabold"
              style={{ background: "var(--accent)", color: "var(--on-accent)" }}
              onClick={() => openArrowChooser(selectedEdge)}>
              <Icon name="arrow" size={18} /> Change arrow type
            </button>
            <p className="mt-2 text-center text-xs text-[var(--dim)]">
              Plain, Motion, Dashed, Data Flow, Curved, Elbow and {TYPE_META[type].short} notation.
            </p>
          </section>

          <section aria-label="Arrow labels" className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Labels</h3>
            <div>
              <label className={labelCls} htmlFor="edge-label">Label on the line</label>
              <input id="edge-label" aria-label="Connection label" className={inputCls} value={selectedEdge.label}
                placeholder="e.g. places · 1 — 0..*"
                onChange={(ev) => updateEdge(selectedEdge.id, { label: ev.target.value }, `edge-label-${selectedEdge.id}`)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls} htmlFor="edge-start-label">Start label</label>
                <input id="edge-start-label" aria-label="Arrow start label" className={inputCls}
                  value={selectedEdge.startLabel ?? ""} placeholder="e.g. 1"
                  onChange={(ev) => updateEdge(selectedEdge.id,
                    { startLabel: ev.target.value.slice(0, 60) || undefined }, `edge-sl-${selectedEdge.id}`)} />
              </div>
              <div>
                <label className={labelCls} htmlFor="edge-end-label">End label</label>
                <input id="edge-end-label" aria-label="Arrow end label" className={inputCls}
                  value={selectedEdge.endLabel ?? ""} placeholder="e.g. 0..*"
                  onChange={(ev) => updateEdge(selectedEdge.id,
                    { endLabel: ev.target.value.slice(0, 60) || undefined }, `edge-el-${selectedEdge.id}`)} />
              </div>
            </div>
          </section>

          <section aria-label="Arrow actions" className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Actions</h3>
            <button type="button" aria-label="Reverse arrow direction"
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-bold"
              onClick={() => reverseEdge(selectedEdge)}>
              <Icon name="connect" size={16} /> Reverse direction
            </button>
            {type === "sequence" && selectedEdge.seqY != null && (
              <div>
                <span className={labelCls}>Message order</span>
                <div className="flex gap-2">
                  <ToolBtn icon="chevUp" label="Earlier" onClick={() => moveMessage(-1)} />
                  <ToolBtn icon="chevDown" label="Later" onClick={() => moveMessage(1)} />
                </div>
              </div>
            )}
          </section>

          <details className="rounded-2xl border border-[var(--border)] p-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-extrabold">
              Fine-tune ends
            </summary>
            <div className="mt-2 space-y-3">
              <div>
                <label className={labelCls} htmlFor="edge-style">Line style</label>
                <select id="edge-style" className={inputCls} value={selectedEdge.style}
                  onChange={(ev) => updateEdge(selectedEdge.id, {
                    style: ev.target.value as "solid" | "dashed", arrowKind: undefined,
                  })}>
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="edge-start">Start end symbol</label>
                <select id="edge-start" className={inputCls} value={selectedEdge.startMarker ?? "none"}
                  onChange={(ev) => updateEdge(selectedEdge.id, {
                    startMarker: ev.target.value as EdgeMarker, arrowKind: undefined,
                  })}>
                  {MARKER_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="edge-end">End symbol</label>
                <select id="edge-end" className={inputCls} value={selectedEdge.marker}
                  onChange={(ev) => updateEdge(selectedEdge.id, {
                    marker: ev.target.value as EdgeMarker, arrowKind: undefined,
                  })}>
                  {MARKER_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                  aria-label="Motion on this line"
                  checked={selectedEdge.motion !== false}
                  onChange={(ev) => updateEdge(selectedEdge.id, { motion: ev.target.checked })} />
                Flow motion (packet travels this line)
              </label>
            </div>
          </details>

          <button type="button" onClick={deleteSelection}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold"
            style={{ color: "var(--danger)", borderColor: "var(--danger)" }}>
            <Icon name="trash" size={16} /> Delete connection
          </button>
        </div>
      );
    }

    if (selectedNode) {
      const showFields = isTableKind(selectedNode.kind) || selectedNode.kind === "note";
      const showSubtitle = !["terminator", "process", "decision", "io", "subprocess", "document", "connector", "note", "text", "rect", "ellipse", "diamondShape", "line"].includes(selectedNode.kind)
        && !isBoundaryKind(selectedNode.kind);
      return (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold tracking-tight">Properties</h2>
            <button type="button" aria-label="Close properties" className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] lg:hidden"
              onClick={() => setPropsOpen(false)}><Icon name="x" size={18} /></button>
          </div>
          {multi.length > 1 && (
            <p className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm">
              {multi.length} components selected — drag moves them together.
            </p>
          )}
          <h3 className="-mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Content</h3>
          <div>
            <label className={labelCls} htmlFor="node-title">
              {isBoundaryKind(selectedNode.kind) && selectedNode.kind !== "boundary" ? "Fragment + condition" : "Name / label"}
            </label>
            <input id="node-title" aria-label="Name / label" className={inputCls} value={selectedNode.title}
              onChange={(ev) => updateNode(selectedNode.id, { title: ev.target.value }, `node-title-${selectedNode.id}`)} />
          </div>
          {showSubtitle && (
            <div>
              <label className={labelCls} htmlFor="node-subtitle">Description / tag</label>
              <input id="node-subtitle" aria-label="Description / tag" className={inputCls} value={selectedNode.subtitle}
                placeholder="e.g. PostgreSQL, «interface»"
                onChange={(ev) => updateNode(selectedNode.id, { subtitle: ev.target.value }, `node-sub-${selectedNode.id}`)} />
            </div>
          )}
          {showFields && (
            <div>
              <label className={labelCls} htmlFor="node-fields">
                {type === "er" ? "Fields (one per line)" : type === "class" ? "Attributes & methods (one per line)" : "Lines"}
              </label>
              <textarea id="node-fields" aria-label="Fields, one per line" className={`${inputCls} font-mono`} rows={8}
                value={selectedNode.fields.join("\n")}
                onChange={(ev) => updateNode(selectedNode.id,
                  { fields: ev.target.value.split("\n") }, `node-fields-${selectedNode.id}`)} />
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                {type === "er" && "End a line with [PK], [FK], [UK] or [NULL] to show its key badge. Example: email VARCHAR [UK]"}
                {type === "class" && "Visibility: - private, + public, # protected, ~ package. Lines with ( ) are methods and get their own section."}
                {type !== "er" && type !== "class" && "One line per row."}
              </p>
            </div>
          )}
          <h3 className="-mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Appearance</h3>
          <div>
            <span className={labelCls}>Colour</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TONES).map(([toneName, tone]) => (
                <button key={toneName} type="button" aria-label={`Colour ${toneName}`}
                  aria-pressed={selectedNode.tone === toneName}
                  className="h-11 w-11 rounded-full border-2 lg:h-9 lg:w-9"
                  style={{
                    background: tone.head,
                    borderColor: selectedNode.tone === toneName ? "var(--text)" : "transparent",
                  }}
                  onClick={() => updateNode(selectedNode.id, { tone: toneName })} />
              ))}
            </div>
          </div>
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-3">
            <span className={labelCls}>Stroke &amp; fill (simple style)</span>
            {([["strokeColor", "Stroke colour"], ["fillColor", "Fill colour"]] as const).map(([field, label]) => (
              <div key={field}>
                <span className={labelCls}>{label}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {["#1c1917", "#0f766e", "#2563eb", "#dc2626", "#7c3aed", "#d97706", "#fef08a", "#ffffff"].map((c) => (
                    <button key={c} type="button" aria-label={`${label} ${c}`}
                      aria-pressed={selectedNode[field] === c}
                      className="h-11 w-11 rounded-full border-2 lg:h-8 lg:w-8"
                      style={{ background: c, borderColor: selectedNode[field] === c ? "var(--accent)" : "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { [field]: c })} />
                  ))}
                  <input type="color" aria-label={`${label} picker`}
                    className="h-11 w-12 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent lg:h-8"
                    value={/^#[0-9a-fA-F]{6}$/.test(selectedNode[field] ?? "") ? selectedNode[field] : "#0f766e"}
                    onChange={(ev) => updateNode(selectedNode.id, { [field]: ev.target.value }, `${field}-${selectedNode.id}`)} />
                  <input aria-label={`${label} hex`} placeholder="#rrggbb"
                    className="h-11 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm lg:h-8"
                    defaultValue={selectedNode[field] ?? ""} key={selectedNode[field] ?? "none"}
                    onBlur={(ev) => {
                      const v = ev.target.value.trim();
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) updateNode(selectedNode.id, { [field]: v });
                    }} />
                  {selectedNode[field] && (
                    <button type="button" className="text-xs font-bold underline"
                      onClick={() => updateNode(selectedNode.id, { [field]: undefined })}>Reset</button>
                  )}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-4">
              <div>
                <span className={labelCls}>Stroke width</span>
                <div className="flex gap-1.5">
                  {([["Thin", 1.2], ["Medium", 2.4], ["Bold", 4.5]] as [string, number][]).map(([label, w]) => (
                    <button key={label} type="button" aria-label={`Stroke width ${label}`}
                      aria-pressed={(selectedNode.strokeWidth ?? 1.8) === w}
                      className="min-h-11 rounded-lg border px-3 text-sm font-bold lg:min-h-0 lg:py-1.5"
                      style={(selectedNode.strokeWidth ?? 1.8) === w
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { strokeWidth: w })}>{label}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelCls}>Stroke style</span>
                <div className="flex gap-1.5">
                  {(["solid", "dashed", "dotted"] as const).map((st) => (
                    <button key={st} type="button" aria-label={`Stroke style ${st}`}
                      aria-pressed={(selectedNode.strokeStyle ?? "solid") === st}
                      className="min-h-11 rounded-lg border px-3 text-sm font-bold capitalize lg:min-h-0 lg:py-1.5"
                      style={(selectedNode.strokeStyle ?? "solid") === st
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { strokeStyle: st })}>{st}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelCls}>Edges</span>
                <div className="flex gap-1.5">
                  {(["round", "sharp"] as const).map((st) => (
                    <button key={st} type="button" aria-label={`Edges ${st}`}
                      aria-pressed={(selectedNode.edgeStyle ?? "round") === st}
                      className="min-h-11 rounded-lg border px-3 text-sm font-bold capitalize lg:min-h-0 lg:py-1.5"
                      style={(selectedNode.edgeStyle ?? "round") === st
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { edgeStyle: st })}>{st}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelCls}>Text align</span>
                <div className="flex gap-1.5">
                  {(["left", "center", "right"] as const).map((st) => (
                    <button key={st} type="button" aria-label={`Text align ${st}`}
                      aria-pressed={(selectedNode.textAlign ?? "center") === st}
                      className="min-h-11 rounded-lg border px-3 text-sm font-bold capitalize lg:min-h-0 lg:py-1.5"
                      style={(selectedNode.textAlign ?? "center") === st
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { textAlign: st })}>{st}</button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="node-opacity">
                Opacity · {Math.round((selectedNode.opacity ?? 1) * 100)}%
              </label>
              <input id="node-opacity" aria-label="Opacity" type="range" min={10} max={100} step={5}
                value={Math.round((selectedNode.opacity ?? 1) * 100)} className="w-full accent-[var(--accent)]"
                onChange={(ev) => updateNode(selectedNode.id,
                  { opacity: Number(ev.target.value) / 100 }, `node-opacity-${selectedNode.id}`)} />
            </div>
            <button type="button" aria-pressed={selectedNode.locked === true}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold"
              style={selectedNode.locked
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                : { borderColor: "var(--border)" }}
              onClick={() => updateNode(selectedNode.id, { locked: !selectedNode.locked })}>
              <Icon name="lock" size={16} /> {selectedNode.locked ? "Unlock" : "Lock"}
            </button>
          </div>
          <div>
            <label className={labelCls} htmlFor="node-explain">Explanation (shown in Explanation panel + export)</label>
            <textarea id="node-explain" aria-label="Explanation text" className={inputCls} rows={3}
              value={explainOf(selectedNode)}
              onChange={(ev) => updateNode(selectedNode.id, { explain: ev.target.value }, `node-explain-${selectedNode.id}`)} />
          </div>
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-3">
            <div>
              <label className={labelCls} htmlFor="node-font">Text font</label>
              <select id="node-font" className={inputCls} value={selectedNode.font ?? diagramFont}
                onChange={(ev) => updateNode(selectedNode.id, { font: ev.target.value as FontKind })}>
                <option value="hand">Handwritten</option>
                <option value="sans">Clean Sans</option>
                <option value="mono">Mono (code)</option>
              </select>
            </div>
            {(selectedNode.kind === "text" || selectedNode.kind === "sticky" || ["rect", "ellipse", "diamondShape"].includes(selectedNode.kind)) && (
              <>
                <div>
                  <span className={labelCls}>Text size</span>
                  <div className="flex gap-2">
                    {([["S", 16], ["M", 22], ["L", 30], ["XL", 40]] as [string, number][]).map(([label, size]) => (
                      <button key={label} type="button" aria-label={`Text size ${label}`}
                        aria-pressed={(selectedNode.fontSize ?? 22) === size}
                        className="rounded-lg border px-3 py-1.5 text-sm font-bold"
                        style={(selectedNode.fontSize ?? 22) === size
                          ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                          : { borderColor: "var(--border)" }}
                        onClick={() => updateNode(selectedNode.id, { fontSize: size })}>{label}</button>
                    ))}
                    <button type="button" aria-label="Bold text" aria-pressed={selectedNode.bold === true}
                      className="rounded-lg border px-3 py-1.5 text-sm font-extrabold"
                      style={selectedNode.bold
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, { bold: !selectedNode.bold })}>B</button>
                  </div>
                </div>
                <div>
                  <span className={labelCls}>Text colour</span>
                  <div className="flex flex-wrap gap-2">
                    {["#1c1917", "#0f766e", "#2563eb", "#dc2626", "#7c3aed", "#d97706", "#ffffff"].map((c) => (
                      <button key={c} type="button" aria-label={`Text colour ${c}`}
                        aria-pressed={selectedNode.color === c}
                        className="h-11 w-11 rounded-full border-2 lg:h-8 lg:w-8"
                        style={{ background: c, borderColor: selectedNode.color === c ? "var(--accent)" : "var(--border)" }}
                        onClick={() => updateNode(selectedNode.id, { color: c })} />
                    ))}
                    <input type="color" aria-label="Text colour picker"
                      className="h-11 w-12 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent lg:h-8"
                      value={/^#[0-9a-fA-F]{6}$/.test(selectedNode.color ?? "") ? selectedNode.color : "#1c1917"}
                      onChange={(ev) => updateNode(selectedNode.id, { color: ev.target.value }, `text-color-${selectedNode.id}`)} />
                  </div>
                </div>
              </>
            )}
            {(selectedNode.kind === "brand" || ["rect", "ellipse", "diamondShape", "line"].includes(selectedNode.kind)) && (
              <div>
                <span className={labelCls}>Icon size</span>
                <div className="flex gap-2">
                  {([["S", 120], ["M", 160], ["L", 220]] as [string, number][]).map(([label, w]) => (
                    <button key={label} type="button" aria-label={`Icon size ${label}`}
                      aria-pressed={selectedNode.w === w}
                      className="rounded-lg border px-3.5 py-1.5 text-sm font-bold"
                      style={selectedNode.w === w
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)" }}
                      onClick={() => updateNode(selectedNode.id, {
                        w, h: selectedNode.kind === "brand" ? undefined : Math.round(w * 0.55),
                      })}>{label}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <h3 className="-mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Size &amp; arrange</h3>
          <div>
            <label className={labelCls} htmlFor="node-width">Width · {selectedNode.w}px</label>
            <input id="node-width" aria-label="Component width" type="range" min={90} max={isBoundaryKind(selectedNode.kind) ? 1100 : 460}
              step={10} value={selectedNode.w} className="w-full accent-[var(--accent)]"
              onChange={(ev) => updateNode(selectedNode.id, { w: Number(ev.target.value) }, `node-w-${selectedNode.id}`)} />
          </div>
          {isBoundaryKind(selectedNode.kind) && (
            <div>
              <label className={labelCls} htmlFor="node-height">Height · {selectedNode.h ?? 300}px</label>
              <input id="node-height" aria-label="Boundary height" type="range" min={90} max={900} step={10}
                value={selectedNode.h ?? 300} className="w-full accent-[var(--accent)]"
                onChange={(ev) => updateNode(selectedNode.id, { h: Number(ev.target.value) }, `node-h-${selectedNode.id}`)} />
            </div>
          )}
          <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-3">
            <span className={labelCls}>Arrange</span>
            {multi.length > 1 ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {([["left", "Align left"], ["center", "Align centre"], ["right", "Align right"],
                     ["top", "Align top"], ["middle", "Align middle"], ["bottom", "Align bottom"]] as const).map(([mode, label]) => (
                    <button key={mode} type="button" aria-label={label}
                      className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                      onClick={() => alignSelection(mode)}>{label.replace("Align ", "")}</button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                    onClick={() => distributeSelection("h")}>Distribute ↔</button>
                  <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                    onClick={() => distributeSelection("v")}>Distribute ↕</button>
                  <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                    onClick={groupSelection}>Group</button>
                  <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                    onClick={ungroupSelection}>Ungroup</button>
                </div>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                Use the Lasso tool (or Shift + tap) to select more components, then align, distribute, or group them.
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                onClick={() => zOrder("front")}>Bring to front</button>
              <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                onClick={() => zOrder("back")}>Send to back</button>
              {selectedNode.group && (
                <button type="button" className="min-h-11 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold lg:min-h-0 lg:px-2.5"
                  onClick={ungroupSelection}>Ungroup</button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ToolBtn icon="connect" label="Connect" onClick={() => {
              setPropsOpen(false);
              setTool("arrow");
              setConnectSource(selectedNode.id);
              setToast(`From ${selectedNode.title} — tap the target component.`);
            }} />
            <ToolBtn icon="copy" label="Duplicate" onClick={duplicateSelection} />
            <ToolBtn icon="copy" label="Copy" onClick={copySelection} />
            <button type="button" onClick={deleteSelection}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold"
              style={{ color: "var(--danger)", borderColor: "var(--danger)" }}>
              <Icon name="trash" size={16} /> Delete
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-base font-bold">Properties</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Tap a component or connection to edit it here. Drag components to move them,
            drag empty canvas to pan, pinch or scroll to zoom.
          </p>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">Legend — {TYPE_META[type].label}</h3>
          <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--dim)]">
            {LEGENDS[type].map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">Quick tips</h3>
          <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--dim)]">
            <li>Arrow button: choose Plain, Motion, Dashed or notation first, then tap source and target.</li>
            <li>Shift + tap selects many components at once.</li>
            <li>Ctrl/⌘ + C / V copy-paste · Ctrl/⌘ + Z undo · Delete removes.</li>
            <li>Save once, then Autosave keeps every edit.</li>
          </ul>
        </div>
      </div>
    );
  }

  const exportMenuItem =
    "flex min-h-12 w-full items-center gap-2.5 px-4 py-2.5 text-left text-[15px] font-medium hover:bg-[var(--surface2)] cursor-pointer lg:min-h-0 lg:px-3 lg:text-sm";
  // Honest video format for this device/browser, shown before recording.
  const videoFormatLabel = (() => {
    try {
      if (typeof MediaRecorder === "undefined") return "not supported in this browser";
      if (MediaRecorder.isTypeSupported("video/mp4")) return "MP4 on this device";
      if (MediaRecorder.isTypeSupported("video/webm")) return "WebM on this device (MP4 not supported here)";
    } catch { /* fall through */ }
    return "MP4 or WebM, whichever this browser supports";
  })();

  function renderPaletteTile(item: PaletteItem, suffix?: string) {
    const key = `${item.label}|${item.icon}`;
    const isFav = favIcons.includes(key);
    return (
      <span key={`${suffix ?? ""}${item.kind}-${item.label}-${item.icon}`} className="relative block">
        <button type="button" draggable={!isMobile}
          aria-label={suffix ? `Add ${item.label} (${suffix})` : `Add ${item.label}`}
          title={`${item.label} — ${item.subtitle}`}
          className={`af-card-hover flex h-[104px] w-full flex-col items-center justify-start gap-1 rounded-2xl border bg-[var(--surface2)] px-1.5 py-2 text-center hover:border-[var(--border-strong)] hover:bg-[var(--surface)] active:border-[var(--accent)] lg:h-[98px] ${suffix ? "border-[var(--accent)]" : "border-[var(--border)]"} ${libLiftKey === key ? "af-tile-lift" : ""}`}
          style={{ touchAction: "pan-y", WebkitTouchCallout: "none" }}
          onClick={() => {
            if (Date.now() - suppressTileClickRef.current < 350) return;
            addNode(item);
          }}
          onPointerDown={(e) => onTilePointerDown(e, item)}
          onPointerMove={onTilePointerMove}
          onPointerUp={onTilePointerUp}
          onPointerCancel={onTilePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(ev) => ev.dataTransfer.setData("text/plain", key)}>
          <span style={iconStyle === "3d" ? { filter: "drop-shadow(0 4px 3px rgba(0,0,0,0.28))" } : undefined}>
            <RealIcon name={item.icon} size={50} />
          </span>
          <span className="line-clamp-2 w-full text-[11px] font-semibold leading-tight">{item.label}</span>
        </button>
        <button type="button"
          aria-label={isFav ? `Remove ${item.label} from favourites` : `Add ${item.label} to favourites`}
          aria-pressed={isFav}
          className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end border-0 bg-transparent p-1 shadow-none lg:h-9 lg:w-9"
          style={{ color: isFav ? "#d97706" : "var(--dim)", background: "transparent" }}
          onClick={() => toggleFav(key)}>
          <span aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[15px] leading-none"
            style={{
              color: isFav ? "#d97706" : "var(--dim)",
              background: "color-mix(in srgb, var(--surface) 82%, transparent)",
            }}>
            {isFav ? "★" : "☆"}
          </span>
        </button>
      </span>
    );
  }

  function menuRow(icon: string, label: string, fn: () => void, opts?: { active?: boolean; hint?: string }) {
    return (
      <button key={label} type="button" aria-label={label} aria-pressed={opts?.active}
        className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold active:bg-[var(--surface2)]"
        onClick={fn}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={opts?.active
            ? { background: "var(--accent)", color: "var(--on-accent)" }
            : { background: "var(--surface2)", color: "var(--accent)" }}>
          <Icon name={icon} size={19} />
        </span>
        <span className="min-w-0 flex-1">{label}
          {opts?.hint && <span className="block truncate text-xs font-medium text-[var(--dim)]">{opts.hint}</span>}
        </span>
        {opts?.active && <Icon name="check" size={17} />}
      </button>
    );
  }

  return (
    <div data-theme={dark ? "dark" : "light"}
      className="fixed inset-0 flex h-dvh flex-col overflow-hidden overscroll-none bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--surface)" />

      {/* Top bar */}
      <header className="z-30 flex items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 lg:gap-2 lg:px-3 lg:py-2" style={{ boxShadow: "var(--shadow-sm)" }}>
        {isMobile ? (
          <>
          <button type="button" aria-label="ArchFlow dashboard home"
            title={`ArchFlow — ${ARCHFLOW_TAGLINE}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            onClick={() => setShowDashboard(true)}>
            <ArchFlowLogo size={34} />
          </button>
          <button type="button" aria-label="Open menu — diagram types, examples and more" aria-expanded={showMenu}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-2.5 text-sm font-bold"
            onClick={() => setShowMenu(true)}>
            <Icon name="menu" size={20} /> More
          </button>
          </>
        ) : (
          <button type="button" aria-label="ArchFlow dashboard home"
            title={`ArchFlow — ${ARCHFLOW_TAGLINE}`}
            className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-0.5"
            onClick={() => setShowDashboard(true)}>
            <ArchFlowLogo size={36} />
            <span className="text-left">
              <span className="block text-lg font-extrabold leading-tight tracking-tight">ArchFlow</span>
              <span className="hidden text-[11px] font-medium leading-tight text-[var(--dim)] xl:block">
                {ARCHFLOW_TAGLINE}
              </span>
            </span>
          </button>
        )}
        <input aria-label="Diagram name" value={name}
          className="h-11 min-w-0 flex-1 truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-base font-semibold outline-none focus:border-[var(--border)] focus:bg-[var(--surface2)] lg:h-auto lg:text-sm"
          onChange={(ev) => { pushHistory("diagram-name"); setName(ev.target.value); setDirty(true); }} />
        <span className="hidden shrink-0 text-xs text-[var(--dim)] lg:block" role="status">
          {dirty && savedId != null ? "Unsaved changes" : saveStatus}
        </span>
        {!isMobile && (
          <>
            <ToolBtn icon="folder" label="My diagrams" onClick={() => setShowDiagrams(true)} />
            <ToolBtn icon={dark ? "sun" : "moon"} label={dark ? "Light" : "Dark"}
              ariaLabel={dark ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setDark(!dark)} />
          </>
        )}
        <div className="relative shrink-0">
          <ToolBtn icon="download" label="Export" hideLabelOnMobile
            onClick={() => setShowExport(!showExport)} />
          {showExport && isMobile && (
            <button type="button" aria-label="Close export sheet"
              className="fixed inset-0 z-40 bg-black/45"
              onClick={() => setShowExport(false)} />
          )}
          {showExport && (
            <div role="dialog" aria-label="Export options"
              className="af-sheet-in fixed inset-x-0 bottom-0 z-50 max-h-[86dvh] overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] pb-safe shadow-2xl lg:absolute lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-full lg:mt-1.5 lg:w-72 lg:overflow-hidden lg:rounded-xl lg:pb-0">
              <div className="flex justify-center pb-1 pt-2.5 lg:hidden" {...sheetSwipeProps(() => setShowExport(false))}>
                <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
              </div>
              <p className="px-4 pb-1 pt-1 text-base font-bold lg:hidden">Export</p>
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 border-b border-[var(--border)] px-4 py-2.5 text-[15px] font-semibold lg:min-h-0 lg:px-3 lg:text-sm">
                <input type="checkbox" checked={exportExplain} className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                  aria-label="Include explanation panel in export"
                  onChange={(ev) => setExportExplain(ev.target.checked)} />
                With Explanation panel
              </label>
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 border-b border-[var(--border)] px-4 py-2.5 text-[15px] font-semibold lg:min-h-0 lg:px-3 lg:text-sm">
                <input type="checkbox" checked={exportTransparent} className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                  aria-label="Transparent background for PNG export"
                  onChange={(ev) => setExportTransparent(ev.target.checked)} />
                Transparent background (PNG)
              </label>
              <button type="button" className={exportMenuItem}
                onClick={() => { setShowExport(false); setVideoPhase("options"); setShowVideo(true); }}>
                <Icon name="play" size={17} />
                <span className="flex-1">Save Video (animated flow)
                  <span className="block text-xs font-medium text-[var(--dim)]">{videoFormatLabel}</span>
                </span>
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void exportPng(1)}>
                <Icon name="download" size={16} /> Export PNG · 1x
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void exportPng(2)}>
                <Icon name="download" size={16} /> Export PNG · 2x
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void copyPng()}>
                <Icon name="copy" size={16} /> Copy PNG to clipboard
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void exportPng(3)}>
                <Icon name="download" size={16} /> Export PNG · 3x (print quality)
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void exportSvg()}>
                <Icon name="download" size={16} /> Export SVG
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void exportPdf()}>
                <Icon name="note" size={16} /> Export PDF
              </button>
              <button type="button" className={exportMenuItem} onClick={exportJson}>
                <Icon name="save" size={16} /> Download JSON
              </button>
              <button type="button" className={exportMenuItem} onClick={() => void copyJson()}>
                <Icon name="copy" size={16} /> Copy JSON
              </button>
              <label className={exportMenuItem}>
                <Icon name="filePlus" size={16} /> Import JSON
                <input type="file" accept=".json,application/json" className="hidden" aria-label="Import JSON file"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    if (f) void importJson(f);
                    ev.target.value = "";
                  }} />
              </label>
            </div>
          )}
        </div>
        <button type="button" onClick={() => void saveNow(false)} disabled={saveMutation.isPending}
          aria-label="Save diagram"
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold disabled:opacity-50 lg:h-auto lg:rounded-lg"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
          <Icon name="save" size={16} />
          {saveMutation.isPending ? "Saving…" : "Save"}
        </button>
      </header>

      {/* Diagram type cards (desktop; phones pick the type in the menu sheet) */}
      {!isMobile && (
      <nav aria-label="Diagram type"
        className="grid grid-cols-5 gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
        {TYPE_ORDER.map((t) => {
          const meta = TYPE_META[t];
          const tone = TONES[meta.tone]!;
          const active = t === type;
          return (
            <button key={t} type="button" aria-pressed={active}
              aria-label={`${meta.label} diagram`}
              onClick={() => { if (t !== type) loadTemplate(t, "blank"); }}
              className="af-card-hover flex min-w-0 items-center gap-2.5 rounded-2xl border-2 px-3 py-1.5 text-left"
              style={{
                borderColor: active ? tone.head : "var(--border)",
                background: active ? (dark ? tone.dark : tone.light) : "var(--surface)",
              }}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                style={{ background: dark ? tone.dark : tone.light }}>
                <RealIcon name={meta.icon} size={28} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap text-sm font-bold">{meta.label}</span>
                <span className="hidden text-xs leading-snug text-[var(--dim)] min-[1600px]:block">{meta.blurb}</span>
              </span>
              {active && <Icon name="check" size={16} />}
            </button>
          );
        })}
      </nav>
      )}

      {/* Desktop More panel: secondary actions (primary tools float on canvas) */}
      {!isMobile && showDesktopMore && (
      <div role="dialog" aria-label="More tools and settings"
        className="af-pop-in fixed right-3 top-[118px] z-40 max-h-[calc(100dvh-140px)] w-[340px] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Tools &amp; settings</h2>
          <button type="button" aria-label="Close more tools"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)]"
            onClick={() => setShowDesktopMore(false)}>
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
        <label className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
          <span className="hidden md:inline">Font</span>
          <select aria-label="Diagram font" value={diagramFont}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm font-medium"
            onChange={(ev) => { pushHistory("font"); setDiagramFont(ev.target.value as FontKind); setDirty(true); }}>
            <option value="hand">Handwritten</option>
            <option value="sans">Clean Sans</option>
            <option value="mono">Mono (code)</option>
          </select>
        </label>
        <div className="flex shrink-0 overflow-hidden rounded-lg border border-[var(--border)]" role="group" aria-label="Icon style">
          {(["3d", "flat", "sketch"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={iconStyle === s}
              aria-label={`Icon style ${s === "3d" ? "3D" : s}`}
              className="px-2.5 py-1.5 text-sm font-semibold capitalize"
              style={iconStyle === s
                ? { background: "var(--accent)", color: "var(--on-accent)" }
                : { background: "var(--surface)", color: "var(--text)" }}
              onClick={() => {
                pushHistory("icon-style");
                setIconStyle(s);
                if (s === "sketch") setDiagramFont("hand");
                setDirty(true);
              }}>
              {s === "3d" ? "3D" : s}
            </button>
          ))}
        </div>
        <ToolBtn icon={motion ? "check" : "connect"} label={motion ? "Motion on" : "Motion off"} active={motion}
          ariaLabel={motion ? "Pause flow motion" : "Play flow motion"}
          onClick={() => setMotion(!motion)} />
        <ToolBtn icon="arrow" label="Play Flow" active={playStep != null}
          ariaLabel="Play flow presentation"
          onClick={() => {
            if (edges.length === 0) { setToast("Connect some components first, then Play Flow walks the arrows."); return; }
            setPlayStep(0); setPlayPlaying(true); setMotion(true);
          }} />
        <ToolBtn icon="book" label="Explanation" active={showExplain}
          ariaLabel="Toggle explanation panel"
          onClick={() => setShowExplain(!showExplain)} />
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
        <ToolBtn icon="arrow" label={`Arrow: ${nextArrowChoice.label}`} active={connectMode || showArrowChooser}
          ariaLabel={`Choose arrow type, current ${nextArrowChoice.label}`}
          onClick={() => openArrowChooser(selectedEdge)} />
        <ToolBtn icon="undo" label="Undo" disabled={past.length === 0} onClick={undo} />
        <ToolBtn icon="redo" label="Redo" disabled={future.length === 0} onClick={redo} />
        <ToolBtn icon="copy" label="Copy" onClick={copySelection} />
        <ToolBtn icon="paste" label="Paste" onClick={pasteClipboard} />
        <ToolBtn icon="layout" label="Auto-layout" onClick={autoLayout} />
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
        <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">Examples</span>
        <ToolBtn icon="filePlus" label={EXAMPLE_LABEL[type]} onClick={() => loadTemplate(type, "ecommerce")} />
        {type === "architecture" && (
          <>
            <ToolBtn icon="book" label="HLD Example" hideLabelOnMobile
              onClick={() => { loadTemplate("architecture", "hldexample"); setShowExplain(true); }} />
            <ToolBtn icon="connect" label="Uber System Design" hideLabelOnMobile
              onClick={() => loadTemplate("architecture", "uber")} />
            <ToolBtn icon="folder" label="File-Sharing HLD" hideLabelOnMobile onClick={() => loadTemplate("architecture", "filesharing")} />
            <ToolBtn icon="link" label="Shortly HLD" hideLabelOnMobile onClick={() => loadTemplate("architecture", "urlshortener")} />
          </>
        )}
        <ToolBtn icon="plus" label="Blank" onClick={() => loadTemplate(type, "blank")} />
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
        <ToolBtn icon="magnet" label={snap ? "Snap on" : "Snap off"} active={snap} onClick={() => setSnap(!snap)} />
        <ToolBtn icon="clock" label={autosave ? "Autosave on" : "Autosave off"} active={autosave}
          onClick={() => setAutosave(!autosave)} />
        <ToolBtn icon="list" label="Legend" active={showLegend} onClick={() => setShowLegend(!showLegend)} />
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
        <ToolBtn icon="zoomOut" label="Zoom out" hideLabelOnMobile onClick={() => zoomBy(0.85)} />
        <span className="shrink-0 text-sm font-semibold tabular-nums">{Math.round(view.k * 100)}%</span>
        <ToolBtn icon="zoomIn" label="Zoom in" hideLabelOnMobile onClick={() => zoomBy(1.18)} />
        <ToolBtn icon="fit" label="Fit view" onClick={() => fitTo({ nodes, edges }, type)} />
        <label className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
          Canvas
          <input type="color" aria-label="Canvas background colour"
            className="h-9 w-11 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent"
            value={/^#[0-9a-fA-F]{6}$/.test(canvasBg) ? canvasBg : (dark ? "#1c1917" : "#ffffff")}
            onChange={(ev) => { setCanvasBg(ev.target.value); setDirty(true); }} />
          {canvasBg && (
            <button type="button" className="text-xs font-bold underline"
              onClick={() => { setCanvasBg(""); setDirty(true); }}>Reset</button>
          )}
        </label>
        <ToolBtn icon="list" label="Shortcuts (?)" ariaLabel="Keyboard shortcuts help"
          onClick={() => { setShowDesktopMore(false); setShowShortcuts(true); }} />
        </div>
      </div>
      )}

      {/* Main studio row */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Icon library: sidebar on desktop, bottom sheet (peek/half/full) on phones */}
        <aside ref={paletteRef} aria-label="Icon library"
          className={`af-sheet order-2 flex shrink-0 flex-col border-[var(--border)] bg-[var(--surface)] max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:rounded-t-3xl max-lg:border-t max-lg:shadow-2xl ${sheetDragH != null ? "af-sheet-dragging" : ""} ${sheetSnap === "peek" ? "af-sheet-peek max-lg:h-[104px]" : sheetSnap === "half" ? "max-lg:h-[56dvh] max-lg:pb-safe" : "max-lg:h-[88dvh] max-lg:pb-safe"} lg:order-1 lg:min-h-0 lg:w-72 lg:border-r`}
          style={isMobile && sheetDragH != null ? { height: sheetDragH } : undefined}>
          {/* Drag handle (phones) */}
          <div role="button" tabIndex={0}
            aria-label={sheetSnap === "peek" ? "Expand icon library" : "Collapse icon library"}
            aria-expanded={sheetSnap !== "peek"}
            className="flex shrink-0 cursor-grab flex-col items-center pb-1 pt-2 active:cursor-grabbing lg:hidden"
            style={{ touchAction: "none" }}
            onPointerDown={onSheetHandleDown}
            onPointerMove={onSheetHandleMove}
            onPointerUp={onSheetHandleUp}
            onPointerCancel={onSheetHandleUp}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSheetSnap((cur) => (cur === "peek" ? "half" : "peek"));
              }
            }}>
            <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
          </div>
          {/* Sticky header: title + search */}
          <div className="shrink-0 px-3 pb-2 lg:p-3 lg:pb-2">
            <div className="flex items-center gap-2">
              <h2 className="shrink-0 text-[15px] font-extrabold lg:text-sm">
                {isMobile && sheetSnap === "peek" ? "Icons" : "Icon Library"}
              </h2>
              <div className="relative min-w-0 flex-1">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]">
                  <Icon name="search" size={16} />
                </span>
                <input aria-label="Search icons" placeholder="Search icons…" value={paletteQuery}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] py-2 pl-9 pr-8 text-base outline-none focus:border-[var(--accent)] lg:h-auto lg:rounded-lg lg:py-2 lg:text-sm"
                  onFocus={() => { if (isMobile && sheetSnap === "peek") setSheetSnap("half"); }}
                  onChange={(ev) => {
                    setPaletteQuery(ev.target.value);
                    if (isMobile && ev.target.value && sheetSnap === "peek") setSheetSnap("half");
                  }} />
                {paletteQuery && (
                  <button type="button" aria-label="Clear icon search"
                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)]"
                    onClick={() => setPaletteQuery("")}>
                    <Icon name="x" size={16} />
                  </button>
                )}
              </div>
              {isMobile && sheetSnap !== "peek" && (
                <button type="button" aria-label="Collapse icon library"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)]"
                  onClick={() => setSheetSnap("peek")}>
                  <Icon name="chevDown" size={19} />
                </button>
              )}
            </div>
            <p className="mt-1.5 hidden text-xs leading-relaxed text-[var(--dim)] lg:block">
              Tap an icon to place it, or drag it onto the canvas. Double-tap a label to rename.
            </p>
            {/* Category chips (phones): swipe sideways, tap to filter */}
            {isMobile && sheetSnap !== "peek" && !paletteQuery && (
              <div className="af-no-scrollbar -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 pb-0.5"
                role="group" aria-label="Icon categories">
                {["All", ...paletteCategories].map((cat) => (
                  <button key={cat} type="button" aria-pressed={activeCategory === cat}
                    aria-label={`Show ${cat} icons`}
                    className="h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold"
                    style={activeCategory === cat
                      ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                      : { borderColor: "var(--border)", background: "var(--surface2)" }}
                    onClick={() => setActiveCategory(cat)}>
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Scrollable tiles */}
          <div className="af-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-safe lg:pb-3">
            {isMobile && sheetSnap === "peek" && !paletteQuery && (() => {
              const findItem = (key: string) => PALETTES[type].find((i) => `${i.label}|${i.icon}` === key);
              const quick = [...favIcons, ...recentIcons].map(findItem).filter(Boolean) as PaletteItem[];
              const seen = new Set(quick.map((i) => `${i.label}|${i.icon}`));
              const row = [...quick, ...PALETTES[type].filter((i) => !seen.has(`${i.label}|${i.icon}`))].slice(0, 4);
              return (
                <div className="af-peek-row">
                  <div className="grid grid-cols-4 gap-2">
                    {row.map((item) => renderPaletteTile(item, "Quick"))}
                  </div>
                  <p className="pb-1 pt-1.5 text-center text-[12px] text-[var(--dim)]">
                    Swipe up for all 3D icons · long-press an icon to drag it out
                  </p>
                </div>
              );
            })()}
            {!(isMobile && sheetSnap === "peek") && !paletteQuery && activeCategory === "All" && (recentIcons.length > 0 || favIcons.length > 0) && (() => {
              const findItem = (key: string) => PALETTES[type].find((i) => `${i.label}|${i.icon}` === key);
              const recent = recentIcons.map(findItem).filter(Boolean) as PaletteItem[];
              const favs = favIcons.map(findItem).filter(Boolean) as PaletteItem[];
              const strip = (title: string, items: PaletteItem[]) => items.length > 0 && (
                <div key={title} className="mb-3">
                  <h3 className="mb-2 mt-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.09em] text-[var(--dim)]">{title}</h3>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-3">
                    {items.map((item) => renderPaletteTile(item, title))}
                  </div>
                </div>
              );
              return <>{strip("Favourites", favs)}{strip("Recent", recent)}</>;
            })()}
            {!(isMobile && sheetSnap === "peek" && !paletteQuery) && [...new Set(visiblePaletteItems.map((i) => i.category))].map((category) => {
              const items = visiblePaletteItems.filter((i) => i.category === category);
              const grid = () => (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-3">
                  {items.map((item) => renderPaletteTile(item))}
                </div>
              );
              const unfiltered = !paletteQuery.trim() && activeCategory === "All";
              return unfiltered ? (
                <LazyCategory key={category} title={category} count={items.length}>
                  {grid}
                </LazyCategory>
              ) : (
                <div key={category} className="mb-3">
                  <h3 className="mb-2 mt-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.09em] text-[var(--dim)]">
                    {category}
                  </h3>
                  {grid()}
                </div>
              );
            })}
            {visiblePaletteItems.length === 0 && (
              <p className="py-4 text-center text-sm text-[var(--dim)]">
                No icon matches “{paletteQuery}”.
              </p>
            )}
          </div>
        </aside>

        {/* Canvas */}
        <section ref={wrapRef} aria-label="Diagram canvas"
          className="relative order-1 min-h-0 min-w-0 flex-1 lg:order-2"
          style={{ background: canvasBg || C.canvas }}>
          <svg ref={svgRef} className="block h-full w-full touch-none select-none"
            role="img" aria-label={`${TYPE_META[type].label} canvas with ${nodes.length} components`}
            onPointerDownCapture={onSvgPointerDownCapture}
            onContextMenu={(e) => e.preventDefault()}
            onPointerMove={onSvgPointerMove}
            onPointerUp={onSvgPointerUp}
            onPointerCancel={onSvgPointerUp}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={(ev) => {
              ev.preventDefault();
              const label = ev.dataTransfer.getData("text/plain");
              const item = PALETTES[type].find((i) => `${i.label}|${i.icon}` === label)
                ?? PALETTES[type].find((i) => i.label === label);
              const rect = svgRef.current?.getBoundingClientRect();
              if (!item || !rect) return;
              addNode(item, {
                x: (ev.clientX - rect.left - view.x) / view.k - item.w / 2,
                y: (ev.clientY - rect.top - view.y) / view.k - 30,
              });
            }}>
            <defs>
              <pattern id="af-grid" width={22} height={22} patternUnits="userSpaceOnUse"
                patternTransform={`translate(${view.x % (22 * view.k)}, ${view.y % (22 * view.k)}) scale(${view.k})`}>
                <circle cx={1.6} cy={1.6} r={1.6} fill={C.grid} />
              </pattern>
              <filter id="af-rough" x="-5%" y="-5%" width="110%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" />
              </filter>
            </defs>
            <rect className="export-remove" x={0} y={0} width="100%" height="100%"
              fill={canvasBg || C.canvas} onPointerDown={onBackgroundPointerDown} />
            <rect className="export-remove" x={0} y={0} width="100%" height="100%"
              fill="url(#af-grid)" onPointerDown={onBackgroundPointerDown}
              onDoubleClick={(e) => {
                const p = worldPoint(e as unknown as RPointerEvent);
                addTextAt(p.x, p.y);
              }} />
            <g id="af-world" transform={`translate(${view.x}, ${view.y}) scale(${view.k})`}
              filter={sketch ? "url(#af-rough)" : undefined}>
              {activationBars.map((bar) => (
                <rect key={bar.id} x={bar.x} y={bar.y1} width={10} height={bar.y2 - bar.y1}
                  fill={bar.color} fillOpacity={0.45} />
              ))}
              {edges.map((edge) => renderEdge(edge))}
              {orderedNodes.map((node) => (
                <NodeShape key={node.id} node={node} dark={dark}
                  selected={selection?.kind === "node" && selection.id === node.id}
                  inMulti={(multi.includes(node.id) && multi.length > 1)
                    || (playEdge != null && (playEdge.source === node.id || playEdge.target === node.id))}
                  connectSource={connectSource === node.id || preview?.targetId === node.id}
                  showLifeline={type === "sequence"}
                  diagramFont={diagramFont} iconStyle={iconStyle} viewK={view.k}
                  onPointerDown={stableNodeDown}
                  onDoubleClickNode={stableNodeEdit}
                  onPortPointerDown={stablePortDown}
                  onResizePointerDown={stableResizeDown} />
              ))}
              {edges.map((edge) => renderEdge(edge, "label"))}
              {guides.x != null && (
                <line className="export-remove" x1={guides.x} y1={-4000} x2={guides.x} y2={4000}
                  stroke="#f43f5e" strokeWidth={1.4 / view.k} strokeDasharray="6 4" pointerEvents="none" />
              )}
              {guides.y != null && (
                <line className="export-remove" x1={-4000} y1={guides.y} x2={4000} y2={guides.y}
                  stroke="#f43f5e" strokeWidth={1.4 / view.k} strokeDasharray="6 4" pointerEvents="none" />
              )}
              {preview && connectSource && nodeById.get(connectSource) && (() => {
                const s = nodeById.get(connectSource)!;
                const sx = s.x + s.w / 2, sy = s.y + nodeHeight(s) / 2;
                return (
                  <g className="export-remove" pointerEvents="none">
                    <line x1={sx} y1={sy} x2={preview.x} y2={preview.y} stroke="#14b8a6"
                      strokeWidth={2.8} strokeDasharray="2 10" strokeLinecap="round" className="af-flow"
                      style={{ animationDuration: "0.7s" }} />
                    <circle cx={preview.x} cy={preview.y} r={Math.max(6, 8 / view.k)} fill="#14b8a6" stroke="#ffffff" strokeWidth={2} />
                  </g>
                );
              })()}
              {lasso && (
                <rect className="export-remove"
                  x={Math.min(lasso.x1, lasso.x2)} y={Math.min(lasso.y1, lasso.y2)}
                  width={Math.abs(lasso.x2 - lasso.x1)} height={Math.abs(lasso.y2 - lasso.y1)}
                  fill="var(--accent)" fillOpacity={0.1}
                  stroke="var(--accent)" strokeWidth={1.6 / view.k} strokeDasharray={`${7 / view.k} ${5 / view.k}`}
                  pointerEvents="none" />
              )}
            </g>
          </svg>

          {!isMobile && (
            <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
              role="toolbar" aria-label="Drawing tools">
              {([
                ["select", "cursor", "Select", "V"], ["hand", "hand", "Hand / Pan", "H"],
                ["rect", "rect", "Rectangle", "R"], ["diamond", "diamond", "Diamond", "D"],
                ["ellipse", "ellipse", "Ellipse", "O"], ["arrow", "arrow", "Arrow / Connect", "A"],
                ["line", "line", "Line", "L"], ["text", "text", "Text", "T"],
                ["draw", "draw", "Freehand draw", "P"], ["sticky", "note", "Sticky note", "N"],
                ["eraser", "eraser", "Eraser", "E"], ["lasso", "lasso", "Lasso select", "M"],
                ["lock", "lock", "Lock / unlock", "K"],
              ] as [Tool, string, string, string][]).map(([t, icon, label, key]) => (
                <button key={t} type="button"
                  aria-label={t === "arrow"
                    ? `Arrow / Connect tool (${key}). Choose arrow type, current ${nextArrowChoice.label}`
                    : `${label} tool (${key})`}
                  aria-pressed={t === "arrow" ? tool === t || showArrowChooser : tool === t}
                  aria-expanded={t === "arrow" ? showArrowChooser : undefined}
                  title={t === "arrow"
                    ? `Arrow type: ${nextArrowChoice.label} — click to choose Plain, Motion, Dashed and more (Shift+A)`
                    : `${label} (${key})`}
                  className={t === "arrow"
                    ? "flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5"
                    : "flex h-10 w-10 items-center justify-center rounded-xl"}
                  style={tool === t || (t === "arrow" && showArrowChooser)
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { color: "var(--text)" }}
                  onClick={() => {
                    if (t === "arrow") { openArrowChooser(selectedEdge); return; }
                    setTool(t);
                    if (t === "text") setToast("Text tool: tap anywhere on the canvas and write.");
                    if (t === "eraser") setToast("Eraser: tap a component or line to delete it.");
                    if (t === "lasso") setToast("Lasso: drag a box around components to select them together.");
                    if (t === "draw") setToast("Draw: drag on the canvas to draw freehand.");
                    if (t === "sticky") setToast("Sticky note: tap the canvas to place it, then write.");
                    if (t === "lock") setToast("Lock: tap a component to lock or unlock it.");
                  }}>
                  <Icon name={icon} size={18} />
                  {t === "arrow" && (
                    <>
                      <span className="max-w-[104px] truncate text-xs font-extrabold">
                        {nextArrowChoice.label}
                      </span>
                      <Icon name="chevDown" size={14} />
                    </>
                  )}
                </button>
              ))}
              <span className="mx-1 h-6 w-px bg-[var(--border)]" aria-hidden="true" />
              <button type="button" aria-label="Undo" disabled={past.length === 0}
                className="flex h-10 w-10 items-center justify-center rounded-xl disabled:opacity-35" onClick={undo}>
                <Icon name="undo" size={18} />
              </button>
              <button type="button" aria-label="Redo" disabled={future.length === 0}
                className="flex h-10 w-10 items-center justify-center rounded-xl disabled:opacity-35" onClick={redo}>
                <Icon name="redo" size={18} />
              </button>
              <span className="mx-1 h-6 w-px bg-[var(--border)]" aria-hidden="true" />
              <button type="button" aria-label="More tools and settings" aria-expanded={showDesktopMore}
                className="flex h-10 items-center gap-1 rounded-xl px-2.5 text-sm font-bold"
                style={showDesktopMore
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { color: "var(--text)" }}
                onClick={() => setShowDesktopMore(!showDesktopMore)}>
                <Icon name="dots" size={18} /> More
              </button>
            </div>
          )}
          {isMobile && (
            <div className="absolute left-2.5 top-2.5 z-20 flex overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow">
              <button type="button" aria-label="Undo" disabled={past.length === 0}
                className="flex h-11 w-11 items-center justify-center disabled:opacity-35" onClick={undo}>
                <Icon name="undo" size={19} />
              </button>
              <button type="button" aria-label="Redo" disabled={future.length === 0}
                className="flex h-11 w-11 items-center justify-center border-l border-[var(--border)] disabled:opacity-35" onClick={redo}>
                <Icon name="redo" size={19} />
              </button>
            </div>
          )}
          <div className="absolute right-2.5 top-2.5 z-20 flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow lg:right-3 lg:top-3 lg:rounded-xl">
            <button type="button" aria-label="Zoom in" className="flex h-11 w-11 items-center justify-center lg:h-auto lg:w-auto lg:p-2.5" onClick={() => zoomBy(1.2)}><Icon name="zoomIn" size={19} /></button>
            <button type="button" aria-label="Reset zoom to fit"
              className="border-y border-[var(--border)] px-1 py-1 text-center text-[11px] font-bold tabular-nums"
              onClick={() => fitTo({ nodes, edges }, type)}>{Math.round(view.k * 100)}%</button>
            <button type="button" aria-label="Zoom out" className="flex h-11 w-11 items-center justify-center lg:h-auto lg:w-auto lg:p-2.5" onClick={() => zoomBy(0.84)}><Icon name="zoomOut" size={19} /></button>
            <button type="button" aria-label="Fit view" className="flex h-11 w-11 items-center justify-center border-t border-[var(--border)] lg:h-auto lg:w-auto lg:p-2.5"
              onClick={() => fitTo({ nodes, edges }, type)}><Icon name="fit" size={19} /></button>
          </div>
          {nodes.length > 0 && (() => {
            const b = boundsOf({ nodes, edges }, type);
            const mw = 148, mh = 96;
            const spanX = Math.max(b.maxX - b.minX, 200), spanY = Math.max(b.maxY - b.minY, 140);
            const ms = Math.min(mw / spanX, mh / spanY);
            const wrap = wrapRef.current;
            const vx = wrap ? -view.x / view.k : b.minX;
            const vy = wrap ? -view.y / view.k : b.minY;
            const vw = wrap ? wrap.clientWidth / view.k : spanX;
            const vh = wrap ? wrap.clientHeight / view.k : spanY;
            return (
              <>
              {isMobile && (
                <button type="button" aria-label={minimapOpen ? "Hide minimap" : "Show minimap"}
                  aria-expanded={minimapOpen}
                  className="absolute left-2.5 top-[124px] z-20 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow"
                  onClick={() => setMinimapOpen(!minimapOpen)}>
                  <Icon name="grid" size={19} />
                </button>
              )}
              <button type="button" aria-label="Minimap — tap to fit view"
                className={`absolute left-3 z-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow ${isMobile ? (minimapOpen ? "top-[176px] block" : "hidden") : "bottom-3 block"}`}
                onClick={() => fitTo({ nodes, edges }, type)}>
                <svg width={mw} height={mh} aria-hidden="true">
                  {nodes.map((nd) => (
                    <rect key={nd.id}
                      x={(nd.x - b.minX) * ms + (mw - spanX * ms) / 2}
                      y={(nd.y - b.minY) * ms + (mh - spanY * ms) / 2}
                      width={Math.max(3, nd.w * ms)} height={Math.max(3, nodeHeight(nd) * ms)}
                      rx={1.5} fill={toneOf(nd).head} fillOpacity={isBoundaryKind(nd.kind) ? 0.25 : 0.85} />
                  ))}
                  <rect
                    x={(vx - b.minX) * ms + (mw - spanX * ms) / 2}
                    y={(vy - b.minY) * ms + (mh - spanY * ms) / 2}
                    width={vw * ms} height={vh * ms}
                    fill="none" stroke="var(--accent)" strokeWidth={1.6} />
                </svg>
              </button>
              </>
            );
          })()}
          {connectMode && (
            <div className="absolute left-1/2 top-3 z-20 max-w-[calc(100vw-140px)] -translate-x-1/2 truncate rounded-full px-3.5 py-2 text-center text-[13px] font-semibold shadow lg:top-[68px] lg:max-w-none lg:whitespace-nowrap lg:text-sm"
              style={{ background: "var(--accent)", color: "var(--on-accent)" }} role="status">
              {connectSource
                ? `${nextArrowChoice.label}: from ${nodeById.get(connectSource)?.title ?? "source"} — tap the target`
                : `${nextArrowChoice.label} arrow: tap the source component`}
            </div>
          )}
          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-2 p-6 pb-16 text-center lg:inset-0 lg:pb-6" style={isMobile ? { height: "calc(100% - 212px - var(--af-safe-bottom, 0px))" } : undefined}>
              <span className="flex gap-3" style={{ filter: "drop-shadow(0 5px 4px rgba(0,0,0,0.25))" }}>
                <RealIcon name="database" size={52} />
                <RealIcon name="cloud" size={52} />
                <RealIcon name="cache" size={52} />
              </span>
              <p className="text-base font-bold">{isMobile ? "Swipe up the Icons sheet to start" : "Drag an icon to start — or tap one"}</p>
              <p className="max-w-sm text-sm text-[var(--dim)]">
                {isMobile
                  ? "Tap any 3D icon to place it here, drag it into position, then tap Arrow to choose Plain, Motion, Dashed or another type before connecting. Pinch to zoom, two fingers to pan."
                  : "Tap any 3D icon in the library to place it here, drag icons into position, then click Arrow to choose Plain, Motion, Dashed or another type before connecting. Press T and tap to write anywhere."}
              </p>
            </div>
          )}
          {showLegend && (
            <div className="af-above-sheet absolute inset-x-3 bottom-[118px] z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-lg lg:inset-x-auto lg:bottom-3 lg:left-3 lg:max-w-[330px] lg:rounded-xl">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold">Legend</h3>
                <button type="button" aria-label="Hide legend" className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] lg:h-auto lg:w-auto lg:p-1"
                  onClick={() => setShowLegend(false)}><Icon name="x" size={16} /></button>
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-[var(--dim)]">
                {LEGENDS[type].map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
          )}
          <div className="absolute bottom-3 right-3 z-10 hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--dim)] lg:block">
            {nodes.length} components · {edges.length} connections
          </div>
          {editingId && nodeById.get(editingId) && (() => {
            const nd = nodeById.get(editingId)!;
            const isText = nd.kind === "text";
            if (isMobile) {
              return (
                <div className="af-pop-in fixed inset-x-2.5 z-[60] rounded-2xl border-2 bg-[var(--surface)] p-2 shadow-2xl"
                  style={{ bottom: kbInset + 10, borderColor: "var(--accent)" }}
                  role="dialog" aria-label={`Rename ${nd.title}`}>
                  <label className="block px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]"
                    htmlFor="af-inline-edit">
                    {isText ? "Edit text" : "Rename component"}
                  </label>
                  <div className="flex items-end gap-2">
                    <textarea id="af-inline-edit" autoFocus aria-label="Edit text inline" value={editDraft}
                      rows={isText ? 2 : 1}
                      className="min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-base font-semibold text-[var(--text)] outline-none"
                      style={{ fontFamily: FONT_STACKS[nd.font ?? diagramFont] }}
                      onChange={(ev) => setEditDraft(ev.target.value)}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); commitInlineEdit(); }
                        if (ev.key === "Escape") setEditingId(null);
                        ev.stopPropagation();
                      }} />
                    <button type="button" aria-label="Cancel rename"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)]"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setEditingId(null)}>
                      <Icon name="x" size={18} />
                    </button>
                    <button type="button" aria-label="Done renaming"
                      className="h-11 shrink-0 rounded-xl px-4 text-sm font-bold"
                      style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitInlineEdit}>
                      Done
                    </button>
                  </div>
                </div>
              );
            }
            return (
              <textarea autoFocus aria-label="Edit text inline" value={editDraft}
                className="absolute z-30 resize-none rounded-lg border-2 bg-[var(--surface)] px-2 py-1 font-semibold text-[var(--text)] shadow-xl outline-none"
                style={{
                  left: Math.max(6, view.x + nd.x * view.k),
                  top: Math.max(6, view.y + nd.y * view.k),
                  width: Math.max(170, nd.w * view.k),
                  minHeight: isText ? 64 : 44,
                  borderColor: "var(--accent)",
                  fontFamily: FONT_STACKS[nd.font ?? diagramFont],
                  fontSize: isText ? Math.max(17, (nd.fontSize ?? 22) * view.k) : 17,
                }}
                onChange={(ev) => setEditDraft(ev.target.value)}
                onBlur={commitInlineEdit}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); commitInlineEdit(); }
                  if (ev.key === "Escape") setEditingId(null);
                  ev.stopPropagation();
                }} />
            );
          })()}
          {playStep != null && playEdge && (
            <div className="af-above-sheet-3 absolute inset-x-2 bottom-[196px] z-30 mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-2xl lg:bottom-3"
              role="status" aria-label="Play flow controls">
              <p className="text-center text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
                Step {Math.min(playStep + 1, playEdges.length)} of {playEdges.length}
              </p>
              <p className="mt-0.5 text-center text-base font-bold leading-snug">
                {nodeById.get(playEdge.source)?.title} → {nodeById.get(playEdge.target)?.title}
              </p>
              <p className="mx-auto mt-1 max-w-md text-center text-[13px] leading-snug text-[var(--dim)]">
                {playEdge.label
                  ? `${nodeById.get(playEdge.source)?.title ?? ""} — ${playEdge.label} → ${nodeById.get(playEdge.target)?.title ?? ""}. `
                  : ""}
                {nodeById.get(playEdge.target) ? explainOf(nodeById.get(playEdge.target)!) : ""}
              </p>
              <div className="mt-2 flex items-center justify-center gap-1 overflow-x-auto py-0.5"
                role="group" aria-label="Play flow progress">
                {playEdges.map((edge, i) => (
                  <button key={edge.id} type="button"
                    aria-label={`Go to step ${i + 1} of ${playEdges.length}`}
                    aria-current={i === playStep}
                    className="flex h-8 w-6 shrink-0 items-center justify-center"
                    onClick={() => { setPlayPlaying(false); setPlayStep(i); }}>
                    <span className="rounded-full transition-all"
                      style={{
                        width: i === playStep ? 20 : 8, height: 8,
                        background: i === playStep ? "var(--accent)" : "var(--border)",
                      }} />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <ToolBtn icon="chevUp" label="Prev" ariaLabel="Previous flow step"
                  disabled={playStep <= 0}
                  onClick={() => { setPlayPlaying(false); setPlayStep(Math.max(0, playStep - 1)); }} />
                <ToolBtn icon={playPlaying ? "check" : "arrow"} label={playPlaying ? "Pause" : "Play"}
                  ariaLabel={playPlaying ? "Pause flow" : "Resume flow"}
                  onClick={() => setPlayPlaying(!playPlaying)} />
                <ToolBtn icon="chevDown" label="Next" ariaLabel="Next flow step"
                  disabled={playStep >= playEdges.length - 1}
                  onClick={() => { setPlayPlaying(false); setPlayStep(Math.min(playEdges.length - 1, playStep + 1)); }} />
                <ToolBtn icon="x" label="Close" ariaLabel="Close play flow"
                  onClick={() => { setPlayStep(null); setPlayPlaying(false); }} />
              </div>
              <div className="mt-1.5 flex items-center justify-center gap-1" role="group" aria-label="Play flow speed">
                {(["slow", "normal", "fast"] as const).map((sp) => (
                  <button key={sp} type="button" aria-pressed={playSpeed === sp}
                    aria-label={`Play speed ${sp}`}
                    className="min-h-10 rounded-lg border px-3 text-xs font-bold capitalize lg:min-h-0 lg:py-1"
                    style={playSpeed === sp
                      ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                      : { borderColor: "var(--border)" }}
                    onClick={() => setPlaySpeed(sp)}>{sp}</button>
                ))}
              </div>
            </div>
          )}
          {/* Floating tool pill (phones): thumb-reach, 48px targets */}
          {isMobile && !editingId && (
            <div className="af-toolpill af-above-sheet absolute bottom-[116px] left-1/2 z-30 flex max-w-[calc(100vw-12px)] -translate-x-1/2 items-center gap-0.5 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
              role="toolbar" aria-label="Drawing tools">
              {([
                ["select", "cursor", "Select tool"],
                ["hand", "hand", "Hand / Pan tool"],
                ["arrow", "arrow", "Arrow / Connect tool"],
                ["text", "text", "Text tool"],
              ] as [Tool, string, string][]).map(([t, icon, label]) => (
                <button key={t} type="button"
                  aria-label={t === "arrow"
                    ? `Arrow / Connect tool. Choose arrow type, current ${nextArrowChoice.label}`
                    : label}
                  aria-pressed={t === "arrow" ? tool === t || showArrowChooser : tool === t}
                  aria-expanded={t === "arrow" ? showArrowChooser : undefined}
                  className={t === "arrow"
                    ? "flex h-12 w-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1"
                    : "flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl"}
                  style={tool === t || (t === "arrow" && showArrowChooser)
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { color: "var(--text)" }}
                  onClick={() => {
                    setShowShapes(false);
                    if (t === "arrow") { openArrowChooser(selectedEdge); return; }
                    setTool(t);
                    if (t === "text") setToast("Text tool: tap anywhere on the canvas and write.");
                  }}>
                  <Icon name={icon} size={21} />
                  <span className="max-w-full text-center text-[9px] font-bold leading-[1.05]">
                    {t === "select" ? "Select" : t === "hand" ? "Pan"
                      : t === "arrow"
                        ? ({ "Dashed Motion": "Dash Motion", "Request / Response": "Req/Resp", "Bidirectional": "Both ways", "Data Flow": "Data" } as Record<string, string>)[nextArrowChoice.label] ?? nextArrowChoice.label
                        : "Text"}
                  </span>
                </button>
              ))}
              <button type="button" aria-label="Shapes tool" aria-pressed={["rect", "diamond", "ellipse", "line", "draw", "sticky", "lock"].includes(tool)}
                aria-expanded={showShapes}
                className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl"
                style={["rect", "diamond", "ellipse", "line", "draw", "sticky", "lock"].includes(tool)
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { color: "var(--text)" }}
                onClick={() => setShowShapes(!showShapes)}>
                <Icon name="shapes" size={21} />
                <span className="text-[9px] font-bold leading-none">Shapes</span>
              </button>
              <button type="button" aria-label="Lasso select tool" aria-pressed={tool === "lasso"}
                className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl"
                style={tool === "lasso"
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { color: "var(--text)" }}
                onClick={() => {
                  setTool("lasso"); setShowShapes(false);
                  setToast("Lasso: drag a box around components to select them together.");
                }}>
                <Icon name="lasso" size={21} />
                <span className="text-[9px] font-bold leading-none">Lasso</span>
              </button>
              <button type="button" aria-label="Eraser tool" aria-pressed={tool === "eraser"}
                className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl"
                style={tool === "eraser"
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { color: "var(--text)" }}
                onClick={() => {
                  setTool("eraser"); setShowShapes(false);
                  setToast("Eraser: tap a component or line to delete it.");
                }}>
                <Icon name="eraser" size={21} />
                <span className="text-[9px] font-bold leading-none">Erase</span>
              </button>
            </div>
          )}

          {/* Shapes popover (phones) */}
          {isMobile && showShapes && (
            <div className="af-pop-in af-above-sheet-2 absolute bottom-[182px] left-1/2 z-30 flex max-w-[calc(100vw-12px)] -translate-x-1/2 items-center gap-1 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
              role="toolbar" aria-label="Shape tools">
              {([
                ["rect", "rect", "Rectangle"], ["diamond", "diamond", "Diamond"],
                ["ellipse", "ellipse", "Ellipse"], ["line", "line", "Line"],
                ["draw", "draw", "Draw"], ["sticky", "note", "Sticky"], ["lock", "lock", "Lock"],
              ] as [Tool, string, string][]).map(([t, icon, label]) => (
                <button key={t} type="button" aria-label={`${label} tool`} aria-pressed={tool === t}
                  className="flex h-12 w-[62px] flex-col items-center justify-center gap-0.5 rounded-2xl"
                  style={tool === t
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { color: "var(--text)" }}
                  onClick={() => {
                    setTool(t); setShowShapes(false);
                    setToast(`${label} tool: tap the canvas to place it.`);
                  }}>
                  <Icon name={icon} size={21} />
                  <span className="text-[9px] font-bold leading-none">{label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Selection action bar (phones): edit/connect/duplicate/properties/delete */}
          {isMobile && selection && !propsOpen && !editingId && !contextMenu && playStep == null && (
            <div className="af-selectionbar af-pop-in af-above-sheet-2 absolute bottom-[182px] left-1/2 z-30 flex max-w-[calc(100vw-12px)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
              role="toolbar" aria-label="Selection actions">
              {selection.kind === "node" && selectedNode && (
                <>
                  <button type="button" aria-label={`Rename ${selectedNode.title}`}
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    onClick={() => startInlineEdit(selectedNode)}>
                    <Icon name="pen" size={20} />
                    <span className="text-[9px] font-bold leading-none">Rename</span>
                  </button>
                  <button type="button" aria-label={`Connect from ${selectedNode.title}`}
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    onClick={() => {
                      setTool("arrow");
                      setConnectSource(selectedNode.id);
                      setToast(`From ${selectedNode.title} — tap the target component.`);
                    }}>
                    <Icon name="connect" size={20} />
                    <span className="text-[9px] font-bold leading-none">Connect</span>
                  </button>
                  <button type="button" aria-label="Duplicate selection"
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    onClick={duplicateSelection}>
                    <Icon name="copy" size={20} />
                    <span className="text-[9px] font-bold leading-none">Duplicate</span>
                  </button>
                </>
              )}
              {selection.kind === "edge" && selectedEdge && (
                <>
                  <button type="button" aria-label="Change arrow type"
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                    onClick={() => openArrowChooser(selectedEdge)}>
                    <Icon name="arrow" size={20} />
                    <span className="text-[9px] font-bold leading-none">Arrow type</span>
                  </button>
                  <button type="button" aria-label="Edit arrow label"
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    onClick={() => setEditingEdgeId(selectedEdge.id)}>
                    <Icon name="pen" size={20} />
                    <span className="text-[9px] font-bold leading-none">Label</span>
                  </button>
                  <button type="button" aria-label="Reverse arrow direction"
                    className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                    onClick={() => reverseEdge(selectedEdge)}>
                    <Icon name="connect" size={20} />
                    <span className="text-[9px] font-bold leading-none">Reverse</span>
                  </button>
                </>
              )}
              <button type="button" aria-label="Open properties"
                className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                onClick={() => setPropsOpen(true)}>
                <Icon name="sliders" size={20} />
                <span className="text-[9px] font-bold leading-none">Properties</span>
              </button>
              <button type="button" aria-label="Delete selection"
                className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3"
                style={{ color: "var(--danger)" }}
                onClick={deleteSelection}>
                <Icon name="trash" size={20} />
                <span className="text-[9px] font-bold leading-none">Delete</span>
              </button>
            </div>
          )}

          {/* Long-press context menu (phones) */}
          {contextMenu && nodeById.get(contextMenu.nodeId) && (() => {
            const nd = nodeById.get(contextMenu.nodeId)!;
            const item = (icon: string, label: string, fn: () => void, danger = false) => (
              <button key={label} type="button" aria-label={`${label} ${nd.title}`}
                className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] font-semibold"
                style={danger ? { color: "var(--danger)" } : undefined}
                onClick={() => { setContextMenu(null); fn(); }}>
                <Icon name={icon} size={19} /> {label}
              </button>
            );
            return (
              <>
                <button type="button" aria-label="Close context menu"
                  className="fixed inset-0 z-40 bg-black/25"
                  onClick={() => setContextMenu(null)} />
                <div role="menu" aria-label={`Actions for ${nd.title}`}
                  className="af-pop-in fixed z-50 w-[208px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-2xl"
                  style={{ left: contextMenu.x, top: contextMenu.y }}>
                  <p className="truncate px-4 pb-1 pt-1.5 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
                    {nd.title}
                  </p>
                  {item("pen", "Rename", () => startInlineEdit(nd))}
                  {item("connect", "Connect from here", () => {
                    setTool("arrow");
                    setConnectSource(nd.id);
                    setSelection({ kind: "node", id: nd.id });
                    setToast(`From ${nd.title} — tap the target component.`);
                  })}
                  {item("copy", "Duplicate", () => {
                    setSelection({ kind: "node", id: nd.id });
                    setMulti([nd.id]);
                    duplicateSelection();
                  })}
                  {item("book", "Explanation", () => {
                    setSelection({ kind: "node", id: nd.id });
                    setMulti([nd.id]);
                    setShowExplain(true);
                  })}
                  {item("sliders", "Properties", () => {
                    setSelection({ kind: "node", id: nd.id });
                    setMulti([nd.id]);
                    setPropsOpen(true);
                  })}
                  {item("trash", "Delete", () => deleteNodeById(nd.id), true)}
                </div>
              </>
            );
          })()}
        </section>

        {/* Explanation: bottom sheet on phones, side panel on desktop */}
        {showExplain && isMobile && (
          <button type="button" aria-label="Close explanation sheet"
            className="fixed inset-0 z-40 bg-black/45"
            onClick={() => setShowExplain(false)} />
        )}
        {showExplain && (
          <aside aria-label="Explanation panel"
            className="af-scroll af-sheet-in order-3 shrink-0 overflow-y-auto bg-[var(--surface)] max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:max-h-[74dvh] max-lg:rounded-t-3xl max-lg:pb-safe max-lg:shadow-2xl lg:order-3 lg:w-80 lg:border-l lg:border-[var(--border)]">
            <div className="flex justify-center pb-0.5 pt-2.5 lg:hidden" {...sheetSwipeProps(() => setShowExplain(false))}>
              <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
            </div>
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-2.5 text-white lg:py-3"
              style={{ background: "#1e3a5f" }}>
              <h2 className="text-base font-extrabold">Explanation</h2>
              <button type="button" aria-label="Hide explanation panel"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-white lg:h-auto lg:w-auto lg:p-1"
                onClick={() => setShowExplain(false)}>
                <Icon name="x" size={18} />
              </button>
            </div>
            {explainNodes(nodes, type).length === 0 && (
              <p className="p-4 text-sm leading-relaxed text-[var(--dim)]">
                Place some icons on the canvas — each one gets an explanation row here,
                and you can edit its text in Properties.
              </p>
            )}
            <ul className="divide-y divide-[var(--border)]">
              {explainNodes(nodes, type).map((nd) => {
                const active = selection?.kind === "node" && selection.id === nd.id;
                return (
                  <li key={nd.id}>
                    <button type="button" aria-label={`Explain ${nd.title}`}
                      aria-pressed={active}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left"
                      style={active ? { background: dark ? "#134e4a" : "#ccfbf1" } : undefined}
                      onClick={() => { setSelection({ kind: "node", id: nd.id }); setMulti([nd.id]); }}>
                      <span className="shrink-0" style={iconStyle === "3d" ? { filter: "drop-shadow(0 3px 2px rgba(0,0,0,0.25))" } : undefined}>
                        <RealIcon name={nd.icon ?? KIND_ICON[nd.kind] ?? "service"} size={40} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold"
                          style={{ fontFamily: FONT_STACKS[diagramFont], fontSize: diagramFont === "hand" ? 19 : 14 }}>
                          {nd.title}
                        </span>
                        <span className="block text-[13px] leading-snug text-[var(--dim)]">{explainOf(nd)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        {/* Properties: sidebar on desktop, on-demand bottom sheet on phones */}
        {propsOpen && isMobile && (
          <button type="button" aria-label="Close properties sheet"
            className="fixed inset-0 z-40 bg-black/45"
            onClick={() => setPropsOpen(false)} />
        )}
        <aside aria-label="Properties panel"
          className={`${propsOpen ? "" : "max-lg:hidden"} ${selection ? "" : "lg:hidden"} af-scroll af-sheet-in order-3 shrink-0 overflow-y-auto border-[var(--border)] bg-[var(--surface)] p-3.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:max-h-[84dvh] max-lg:rounded-t-3xl max-lg:border-t max-lg:pb-safe max-lg:shadow-2xl lg:order-4 lg:w-72 lg:border-l`}>
          <div className="flex justify-center pb-2 pt-0.5 lg:hidden" {...sheetSwipeProps(() => setPropsOpen(false))}>
            <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
          </div>
          {renderProps()}
        </aside>
      </div>

      {/* Menu sheet (phones): type, examples, actions, settings */}
      {isMobile && showMenu && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          role="dialog" aria-modal="true" aria-label="ArchFlow menu"
          onClick={(e) => { if (e.target === e.currentTarget) setShowMenu(false); }}>
          <div ref={menuSheetRef}
            className="af-sheet-in af-scroll max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-[var(--surface)] px-3 pb-safe pt-1 shadow-2xl">
            <div className="flex justify-center pb-1 pt-2" {...sheetSwipeProps(() => setShowMenu(false))}>
              <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2.5 px-1 pb-2">
              <ArchFlowLogo size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-base font-extrabold leading-tight">ArchFlow</p>
                <p className="truncate text-xs font-medium text-[var(--dim)]">{ARCHFLOW_TAGLINE}</p>
                <p className="truncate text-xs text-[var(--dim)]" role="status">
                  {dirty && savedId != null ? "Unsaved changes" : saveStatus}
                  {" · "}{nodes.length} components · {edges.length} connections
                </p>
              </div>
              <button type="button" aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)]"
                onClick={() => setShowMenu(false)}>
                <Icon name="x" size={18} />
              </button>
            </div>

            <h3 className="px-1 pb-1.5 pt-2 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
              Diagram type
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {TYPE_ORDER.map((t) => {
                const meta = TYPE_META[t];
                const tone = TONES[meta.tone]!;
                const active = t === type;
                return (
                  <button key={t} type="button" aria-pressed={active}
                    aria-label={`${meta.label} diagram`}
                    className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border-2 px-3 text-left"
                    style={{
                      borderColor: active ? tone.head : "var(--border)",
                      background: active ? (dark ? tone.dark : tone.light) : "var(--surface)",
                    }}
                    onClick={() => { if (t !== type) loadTemplate(t, "blank"); setShowMenu(false); }}>
                    <RealIcon name={meta.icon} size={30} />
                    <span className="min-w-0 flex-1 text-sm font-bold leading-tight">{t === "architecture" ? "HLD Architecture" : meta.label}</span>
                    {active && <Icon name="check" size={16} />}
                  </button>
                );
              })}
              <button type="button" aria-label="Blank diagram"
                className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border-2 border-dashed border-[var(--border)] px-3 text-left"
                onClick={() => { loadTemplate(type, "blank"); setShowMenu(false); }}>
                <Icon name="plus" size={22} />
                <span className="text-sm font-bold">Blank canvas</span>
              </button>
            </div>

            <h3 className="px-1 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
              Examples
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-label={`${EXAMPLE_LABEL[type]} example`}
                className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-left text-sm font-bold"
                onClick={() => { loadTemplate(type, "ecommerce"); setShowMenu(false); }}>
                {EXAMPLE_LABEL[type]}
              </button>
              {type === "architecture" && (
                <>
                  <button type="button" aria-label="HLD Example"
                    className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-left text-sm font-bold"
                    onClick={() => { loadTemplate("architecture", "hldexample"); setShowExplain(true); setShowMenu(false); }}>
                    HLD Example
                  </button>
                  <button type="button" aria-label="Uber System Design example"
                    className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-left text-sm font-bold"
                    onClick={() => { loadTemplate("architecture", "uber"); setShowMenu(false); }}>
                    Uber System Design
                  </button>
                  <button type="button" aria-label="File-Sharing HLD example"
                    className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-left text-sm font-bold"
                    onClick={() => { loadTemplate("architecture", "filesharing"); setShowMenu(false); }}>
                    File-Sharing HLD
                  </button>
                  <button type="button" aria-label="Shortly HLD sample"
                    className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-left text-sm font-bold"
                    onClick={() => { loadTemplate("architecture", "urlshortener"); setShowMenu(false); }}>
                    Shortly HLD
                  </button>
                </>
              )}
            </div>

            <h3 className="px-1 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
              Diagram
            </h3>
            {menuRow("grid", "Dashboard", () => { setShowMenu(false); setShowDashboard(true); })}
            {menuRow("folder", "My diagrams", () => { setShowMenu(false); setShowDiagrams(true); })}
            {menuRow("play", "Save Video", () => {
              setShowMenu(false); setVideoPhase("options"); setShowVideo(true);
            }, { hint: videoFormatLabel })}
            {menuRow("download", "Export PNG / SVG / PDF", () => {
              setShowMenu(false); setShowExport(true);
            })}
            {menuRow("play", "Play Flow", () => {
              setShowMenu(false);
              if (edges.length === 0) { setToast("Connect some components first, then Play Flow walks the arrows."); return; }
              setPlayStep(0); setPlayPlaying(true); setMotion(true);
            }, { active: playStep != null, hint: "Walk every connection step by step" })}
            {menuRow("book", "Explanation panel", () => { setShowMenu(false); setShowExplain(true); },
              { active: showExplain })}
            {menuRow("layout", "Auto-layout", () => { setShowMenu(false); autoLayout(); })}
            {menuRow("copy", "Copy selection", () => { setShowMenu(false); copySelection(); })}
            {menuRow("paste", "Paste", () => { setShowMenu(false); pasteClipboard(); })}
            {menuRow("list", "Legend", () => { setShowMenu(false); setShowLegend(!showLegend); },
              { active: showLegend })}

            <h3 className="px-1 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
              Style
            </h3>
            <div className="flex items-center gap-2 px-1 py-1.5">
              <span className="flex-1 text-[15px] font-semibold">Icon style</span>
              <div className="flex overflow-hidden rounded-xl border border-[var(--border)]" role="group" aria-label="Icon style">
                {(["3d", "flat", "sketch"] as const).map((st) => (
                  <button key={st} type="button" aria-pressed={iconStyle === st}
                    aria-label={`Icon style ${st === "3d" ? "3D" : st}`}
                    className="h-11 px-3.5 text-sm font-bold capitalize"
                    style={iconStyle === st
                      ? { background: "var(--accent)", color: "var(--on-accent)" }
                      : { background: "var(--surface)", color: "var(--text)" }}
                    onClick={() => {
                      pushHistory("icon-style");
                      setIconStyle(st);
                      if (st === "sketch") setDiagramFont("hand");
                      setDirty(true);
                    }}>
                    {st === "3d" ? "3D" : st}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 px-1 py-1.5">
              <label htmlFor="af-menu-font" className="flex-1 text-[15px] font-semibold">Diagram font</label>
              <select id="af-menu-font" aria-label="Diagram font" value={diagramFont}
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-2.5 text-base font-medium"
                onChange={(ev) => { pushHistory("font"); setDiagramFont(ev.target.value as FontKind); setDirty(true); }}>
                <option value="hand">Handwritten</option>
                <option value="sans">Clean Sans</option>
                <option value="mono">Mono (code)</option>
              </select>
            </div>
            {menuRow(dark ? "sun" : "moon", dark ? "Light theme" : "Dark theme",
              () => setDark(!dark))}
            <div className="flex items-center gap-2 px-1 py-1.5">
              <span className="flex-1 text-[15px] font-semibold">Canvas background</span>
              <input type="color" aria-label="Canvas background colour"
                className="h-11 w-14 cursor-pointer rounded-xl border border-[var(--border)] bg-transparent"
                value={/^#[0-9a-fA-F]{6}$/.test(canvasBg) ? canvasBg : (dark ? "#1c1917" : "#ffffff")}
                onChange={(ev) => { setCanvasBg(ev.target.value); setDirty(true); }} />
              {canvasBg && (
                <button type="button" className="min-h-11 text-sm font-bold underline"
                  onClick={() => { setCanvasBg(""); setDirty(true); }}>Reset</button>
              )}
            </div>
            {menuRow("arrow", `Arrow type: ${nextArrowChoice.label}`,
              () => openArrowChooser(selectedEdge),
              { active: showArrowChooser, hint: "Plain, Motion, Dashed, Data Flow, Curved, Elbow + notation" })}
            {menuRow("connect", motion ? "Flow motion on" : "Flow motion off",
              () => setMotion(!motion), { active: motion, hint: "Master pause for motion arrows" })}
            {menuRow("magnet", snap ? "Snap to grid on" : "Snap to grid off",
              () => setSnap(!snap), { active: snap })}
            {menuRow("clock", autosave ? "Autosave on" : "Autosave off",
              () => setAutosave(!autosave), { active: autosave, hint: "After the first Save" })}
            {menuRow("grid", minimapOpen ? "Minimap shown" : "Minimap hidden",
              () => setMinimapOpen(!minimapOpen), { active: minimapOpen })}

            <div className="mx-1 mb-2 mt-4 rounded-2xl bg-[var(--surface2)] p-3 text-[13px] leading-relaxed text-[var(--dim)]">
              <p className="font-bold text-[var(--text)]">Touch tips</p>
              <p>Pinch to zoom · two fingers to pan · double-tap a label to rename ·
                long-press a component for actions · drag from its round port to connect ·
                Lasso selects many at once.</p>
            </div>
          </div>
        </div>
      )}

      {/* Dashboard home: choose a diagram type, then My Diagrams (real data).
          Editor stays mounted underneath, so autosave/draft are preserved. */}
      {showDashboard && (() => {
        const all = savedList.data?.diagrams ?? [];
        const counts = Object.fromEntries(
          TYPE_ORDER.map((t) => [t, all.filter((d) => d.type === t).length]),
        ) as Record<DiagramType, number>;
        const lastEdited = all[0]?.updated_at;
        const filtered = all
          .filter((d) =>
            (diagramTypeFilter === "all" || d.type === diagramTypeFilter) &&
            d.name.toLowerCase().includes(diagramSearch.trim().toLowerCase()))
          .sort((a, b) =>
            dashSort === "name" ? a.name.localeCompare(b.name)
            : dashSort === "type" ? a.type.localeCompare(b.type) || b.updated_at.localeCompare(a.updated_at)
            : b.updated_at.localeCompare(a.updated_at));
        const recent = [...all].slice(0, 4);
        const relTime = (iso: string) => {
          const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
          if (mins < 1) return "just now";
          if (mins < 60) return `${mins}m ago`;
          if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
          return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
        };
        const chooserCards = (compact: boolean) => (
          <div className={compact
            ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
            : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"}>
            {TYPE_ORDER.map((t) => {
              const meta = TYPE_META[t];
              const tone = TONES[meta.tone]!;
              return (
                <div key={t} className="af-card-hover relative overflow-hidden rounded-2xl border-2 bg-[var(--surface)]"
                  style={{
                    borderColor: t === type ? tone.head : "var(--border)",
                    boxShadow: "var(--shadow-sm)",
                  }}>
                  {t === type && (
                    <span className="absolute right-2.5 top-2.5 z-10 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{ background: tone.head, color: "#ffffff" }}>
                      Current
                    </span>
                  )}
                  <button type="button"
                    aria-label={`Create new ${meta.label} diagram`}
                    className="flex w-full items-start gap-3 p-4 pb-3 text-left hover:bg-[var(--surface2)] active:bg-[var(--surface2)] lg:flex-col lg:items-center lg:text-center"
                    onClick={() => createBlank(t)}>
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
                      style={{ background: dark ? tone.dark : tone.light }}>
                      <RealIcon name={meta.icon} size={46} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-extrabold leading-tight">
                        {t === "architecture" ? "HLD / Architecture" : meta.label}
                      </span>
                      <span className="mt-1 block text-[13px] leading-snug text-[var(--dim)]">
                        {CHOOSER_BLURB[t]}
                      </span>
                      <span className="mt-1.5 block text-xs font-semibold text-[var(--dim)]">
                        Example: {EXAMPLE_LABEL[t]} · {counts[t]} saved
                      </span>
                    </span>
                  </button>
                  <button type="button"
                    aria-label={`Start from ${EXAMPLE_LABEL[t]} example`}
                    className="mx-4 mb-3 min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-sm font-bold lg:mx-3 lg:w-[calc(100%-24px)]"
                    onClick={() => openExample(t, "ecommerce")}>
                    Start from example
                  </button>
                </div>
              );
            })}
          </div>
        );
        const diagramThumbnail = (d: (typeof all)[number]) => {
          const meta = TYPE_META[d.type];
          const tone = TONES[meta.tone]!;
          const nodes = d.thumbnail.nodes;
          if (nodes.length === 0) {
            return (
              <span className="flex h-24 w-full items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--canvas)]"
                aria-hidden="true">
                <RealIcon name={meta.icon} size={42} />
              </span>
            );
          }
          const minX = Math.min(...nodes.map((n) => n.x));
          const minY = Math.min(...nodes.map((n) => n.y));
          const maxX = Math.max(...nodes.map((n) => n.x + n.w));
          const maxY = Math.max(...nodes.map((n) => n.y + n.h));
          const pad = Math.max(24, (maxX - minX) * 0.06);
          const byId = new Map(nodes.map((n) => [n.id, n]));
          return (
            <svg viewBox={`${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`}
              className="h-24 w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)]"
              role="img" aria-label={`Preview of ${d.name}: ${d.node_count} components, ${d.edge_count} connections`}
              preserveAspectRatio="xMidYMid meet">
              {d.thumbnail.edges.map((e, i) => {
                const a = byId.get(e.source); const b = byId.get(e.target);
                if (!a || !b) return null;
                return (
                  <line key={i} x1={a.x + a.w / 2} y1={a.y + a.h / 2}
                    x2={b.x + b.w / 2} y2={b.y + b.h / 2}
                    stroke={dark ? "#94a3b8" : "#64748b"} strokeWidth={Math.max(2, (maxX - minX) / 160)} />
                );
              })}
              {nodes.map((n) => {
                const nt = TONES[n.tone] ?? tone;
                const boundary = ["boundary", "alt", "opt", "loop", "par"].includes(n.kind);
                return (
                  <rect key={n.id} x={n.x} y={n.y} width={n.w} height={n.h}
                    rx={Math.min(14, n.h / 4)}
                    fill={dark ? nt.dark : nt.light}
                    fillOpacity={boundary ? 0.45 : 1}
                    stroke={nt.head} strokeWidth={Math.max(2, (maxX - minX) / 180)}
                    strokeDasharray={boundary ? "8 5" : undefined} />
                );
              })}
            </svg>
          );
        };
        const diagramCard = (d: (typeof all)[number], section = "") => {
          const meta = TYPE_META[d.type];
          const tone = TONES[meta.tone]!;
          return (
            <article key={d.id}
              className="af-card-hover flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
              style={{ boxShadow: "var(--shadow-sm)" }}>
              <button type="button" aria-label={`${section}Open ${d.name}`}
                className="block w-full text-left"
                onClick={() => { setShowDashboard(false); void openDiagram(d.id); }}>
                {diagramThumbnail(d)}
                <span className="mt-3 flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: dark ? tone.dark : tone.light }}>
                  <RealIcon name={meta.icon} size={28} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-extrabold leading-tight">{d.name}</span>
                  <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{ background: dark ? tone.dark : tone.light, color: dark ? "#f5f5f4" : tone.head }}>
                    {meta.short}
                  </span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-[var(--dim)]">
                    {d.node_count} components · {d.edge_count} connections · rev {d.revision}
                    <br />Edited {relTime(d.updated_at)}
                  </span>
                </span>
                </span>
              </button>
              {renameId === d.id ? (
                <div className="mt-3 flex gap-2">
                  <input aria-label={`New name for ${d.name}`} value={renameText} autoFocus
                    maxLength={120}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-base outline-none focus:border-[var(--accent)] lg:h-10 lg:text-sm"
                    onChange={(ev) => setRenameText(ev.target.value)}
                    onKeyDown={(ev) => { if (ev.key === "Enter") void renameSaved(d.id); }} />
                  <button type="button" aria-label="Save new name"
                    className="min-h-11 shrink-0 rounded-xl px-3.5 text-sm font-bold"
                    style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                    onClick={() => void renameSaved(d.id)}>Save</button>
                  <button type="button" aria-label="Cancel rename"
                    className="min-h-11 shrink-0 rounded-xl border border-[var(--border)] px-3 text-sm font-bold"
                    onClick={() => setRenameId(null)}>Cancel</button>
                </div>
              ) : confirmDeleteId === d.id ? (
                <div className="mt-3 flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm font-semibold">Delete this diagram?</span>
                  <button type="button" aria-label={`${section}Confirm delete ${d.name}`}
                    className="min-h-11 shrink-0 rounded-xl bg-[var(--danger)] px-3.5 text-sm font-bold text-white"
                    onClick={() => { setConfirmDeleteId(null); void deleteSaved(d.id); }}>Delete</button>
                  <button type="button" aria-label="Cancel delete"
                    className="min-h-11 shrink-0 rounded-xl border border-[var(--border)] px-3 text-sm font-bold"
                    onClick={() => setConfirmDeleteId(null)}>Keep</button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {([
                    ["Open", () => { setShowDashboard(false); void openDiagram(d.id); }],
                    ["Rename", () => { setRenameId(d.id); setRenameText(d.name); }],
                    ["Duplicate", () => void duplicateSaved(d.id)],
                    ["Export", () => void exportSavedJson(d.id, d.name)],
                    ["Delete", () => setConfirmDeleteId(d.id)],
                  ] as [string, () => void][]).map(([label, fn]) => (
                    <button key={label} type="button" aria-label={`${section}${label} ${d.name}`}
                      className="min-h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-2 text-[13px] font-bold lg:min-h-10"
                      style={label === "Delete" ? { color: "var(--danger)" } : undefined}
                      onClick={fn}>{label}</button>
                  ))}
                </div>
              )}
            </article>
          );
        };
        return (
          <div ref={dashboardRef}
            className="fixed inset-0 z-[60] overflow-y-auto bg-[var(--bg)] pb-safe"
            role="dialog" aria-modal="true" aria-label="ArchFlow dashboard">
            <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)] pt-safe"
              style={{ boxShadow: "var(--shadow-sm)" }}>
              <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 lg:px-6">
                <ArchFlowLogo size={44} title="ArchFlow logo" />
                <div className="min-w-0 flex-1">
                  <h1 className="truncate text-xl font-extrabold leading-tight tracking-tight">ArchFlow</h1>
                  <p className="text-[13px] font-semibold leading-snug text-[var(--accent)]">
                    {ARCHFLOW_TAGLINE}
                  </p>
                  <p className="hidden truncate text-[11px] leading-snug text-[var(--dim)] min-[560px]:block">
                    {all.length} saved diagram{all.length === 1 ? "" : "s"}
                    {lastEdited ? ` · last edited ${relTime(lastEdited)}` : ""}
                  </p>
                </div>
                <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-sm font-bold"
                  aria-label="Import JSON">
                  <Icon name="filePlus" size={16} />
                  <span className="hidden sm:inline">Import</span>
                  <input type="file" accept=".json,application/json" className="hidden"
                    aria-label="Import JSON diagram from dashboard"
                    onChange={(ev) => {
                      const f = ev.target.files?.[0];
                      if (f) { setShowDashboard(false); void importJson(f); }
                      ev.target.value = "";
                    }} />
                </label>
                <button type="button" aria-label="New diagram — choose type"
                  className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                  onClick={() => setShowChooser(true)}>
                  <Icon name="plus" size={17} />
                  <span className="hidden min-[420px]:inline">New Diagram</span>
                  <span className="min-[420px]:hidden">New</span>
                </button>
                <button type="button" aria-label="Back to editor"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface2)]"
                  onClick={() => setShowDashboard(false)}>
                  <Icon name="x" size={18} />
                </button>
              </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 lg:px-6 lg:pb-12">
              <section aria-label="Create new diagram">
                <h2 className="text-2xl font-extrabold leading-tight tracking-tight">Create new diagram — choose type</h2>
                <p className="mb-4 mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--dim)]">
                  Tap a type to start a blank canvas. Icons and canvas come first; examples are one tap away if you want a head start.
                </p>
                {chooserCards(false)}
              </section>

              <section aria-label="Your diagrams summary" className="mt-7">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3" style={{ boxShadow: "var(--shadow-sm)" }}>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Total</p>
                    <p className="mt-0.5 text-2xl font-extrabold leading-none">{all.length}</p>
                  </div>
                  {TYPE_ORDER.map((t) => {
                    const tone = TONES[TYPE_META[t].tone]!;
                    return (
                      <div key={t} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3" style={{ boxShadow: "var(--shadow-sm)" }}>
                        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">
                          <span className="h-2 w-2 rounded-full" style={{ background: tone.head }} aria-hidden="true" />
                          {TYPE_META[t].short}
                        </p>
                        <p className="mt-0.5 text-2xl font-extrabold leading-none">{counts[t]}</p>
                      </div>
                    );
                  })}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3" style={{ boxShadow: "var(--shadow-sm)" }}>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--dim)]">Last edited</p>
                    <p className="mt-1 truncate text-base font-extrabold leading-tight">{lastEdited ? relTime(lastEdited) : "Never"}</p>
                  </div>
                </div>
              </section>

              {recent.length > 0 && (
                <section aria-label="Recent diagrams" className="mt-7">
                  <h2 className="mb-2.5 text-lg font-extrabold">Recent</h2>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {recent.map((d) => diagramCard(d, "Recent: "))}
                  </div>
                </section>
              )}

              <section aria-label="My diagrams" className="mt-7">
                <h2 className="text-lg font-extrabold">My Diagrams</h2>
                <div className="mb-3 mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input aria-label="Search my diagrams" placeholder="Search by name…"
                    value={diagramSearch}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-base outline-none focus:border-[var(--accent)] lg:h-10 lg:text-sm"
                    onChange={(ev) => setDiagramSearch(ev.target.value)} />
                  <select aria-label="Sort diagrams" value={dashSort}
                    className="h-11 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-base font-medium lg:h-10 lg:text-sm"
                    onChange={(ev) => setDashSort(ev.target.value as "recent" | "name" | "type")}>
                    <option value="recent">Sort: Recent</option>
                    <option value="name">Sort: Name</option>
                    <option value="type">Sort: Type</option>
                  </select>
                </div>
                <div className="mb-3 flex flex-wrap gap-1.5 pb-1"
                  role="group" aria-label="Filter diagrams by type">
                  {(["all", ...TYPE_ORDER] as const).map((t) => (
                    <button key={t} type="button" aria-pressed={diagramTypeFilter === t}
                      aria-label={t === "all" ? "Show all diagram types" : `Show only ${TYPE_META[t].label}`}
                      className="min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-bold"
                      style={diagramTypeFilter === t
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                        : { borderColor: "var(--border)", background: "var(--surface)" }}
                      onClick={() => setDiagramTypeFilter(t)}>
                      {t === "all" ? `All · ${all.length}` : `${TYPE_META[t].short} · ${counts[t]}`}
                    </button>
                  ))}
                </div>

                {savedList.isPending && (
                  <div role="status" aria-label="Loading your diagrams" aria-busy="true">
                    <div className="flex flex-col items-center gap-2 py-6" aria-hidden="true">
                      <ArchFlowLogo size={52} />
                      <p className="text-base font-extrabold leading-tight">ArchFlow</p>
                      <p className="text-[13px] font-medium text-[var(--dim)]">{ARCHFLOW_TAGLINE}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3" aria-hidden="true">
                          <div className="af-skeleton h-24 rounded-xl" />
                          <div className="af-skeleton mt-3 h-4 w-2/3 rounded-full" />
                          <div className="af-skeleton mt-2 h-3 w-1/2 rounded-full" />
                          <div className="af-skeleton mt-4 h-11 rounded-xl" />
                        </div>
                      ))}
                    </div>
                    <span className="sr-only">Loading your diagrams…</span>
                  </div>
                )}
                {savedList.isError && (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <p className="text-sm font-semibold">Could not load your diagrams.</p>
                    <button type="button" aria-label="Retry loading diagrams"
                      className="mt-3 min-h-11 rounded-xl px-4 text-sm font-bold"
                      style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                      onClick={() => void savedList.refetch()}>Retry</button>
                  </div>
                )}
                {savedList.data && all.length === 0 && (
                  <div className="rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center">
                    <div className="mb-3 flex justify-center">
                      <ArchFlowLogo size={56} title="ArchFlow logo" />
                    </div>
                    <p className="text-base font-extrabold">No diagrams yet</p>
                    <p className="mt-1 text-sm font-bold text-[var(--accent)]">{ARCHFLOW_TAGLINE}</p>
                    <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                      Choose a type above to create your first blank diagram, or start from an example below and make it yours.
                    </p>
                    <button type="button" aria-label="Create your first diagram"
                      className="mt-4 min-h-12 rounded-xl px-5 text-[15px] font-bold"
                      style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                      onClick={() => setShowChooser(true)}>
                      New Diagram
                    </button>
                  </div>
                )}
                {savedList.data && all.length > 0 && filtered.length === 0 && (
                  <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--dim)]">
                    No diagram matches that search/filter.
                  </p>
                )}
                {filtered.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((d) => diagramCard(d))}
                  </div>
                )}
              </section>

              <section aria-label="Example diagrams" className="mt-8">
                <h2 className="text-lg font-extrabold">Examples</h2>
                <p className="mb-2.5 mt-1 text-sm text-[var(--dim)]">
                  Open as an editable copy — your saved diagrams are never touched.
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {([
                    ["architecture", "hldexample", "HLD Example"],
                    ["architecture", "uber", "Uber System Design"],
                    ["architecture", "urlshortener", "Shortly — HLD Sample"],
                    ["er", "ecommerce", "E-commerce Orders"],
                    ["class", "ecommerce", "Library System"],
                    ["sequence", "ecommerce", "Login Flow"],
                    ["flowchart", "ecommerce", "Password Reset"],
                  ] as [DiagramType, TemplateVariant, string][]).map(([t, variant, label]) => (
                    <button key={label} type="button"
                      aria-label={`Open ${label} example as a copy`}
                      className="af-card-hover flex min-h-[76px] items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left hover:bg-[var(--surface2)] active:bg-[var(--surface2)]"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                      onClick={() => openExample(t, variant)}>
                      <RealIcon name={TYPE_META[t].icon} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-extrabold">{label}</span>
                        <span className="text-xs font-semibold text-[var(--dim)]">
                          Example · {TYPE_META[t].short} · open as copy
                        </span>
                      </span>
                      <Icon name="arrow" size={17} />
                    </button>
                  ))}
                </div>
              </section>

              <footer aria-label="About ArchFlow"
                className="mt-10 flex flex-col items-center gap-2 border-t border-[var(--border)] pb-2 pt-7 text-center">
                <ArchFlowLockup size={44} dark={dark} tagline />
                <p className="text-xs font-medium text-[var(--dim)]">
                  ArchFlow v{ARCHFLOW_VERSION} · HLD / Architecture · ER · Class · Sequence · Flowchart
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                  <a href={dark ? brandAssets.logoDarkSvg : brandAssets.logoSvg}
                    download="archflow-logo.svg" aria-label="Download ArchFlow logo SVG"
                    className="flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-bold">
                    <Icon name="download" size={15} /> Logo SVG
                  </a>
                  <a href={brandAssets.faviconSvg}
                    download="archflow-favicon.svg" aria-label="Download ArchFlow favicon SVG"
                    className="flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-bold">
                    <Icon name="download" size={15} /> Favicon SVG
                  </a>
                  <a href={brandAssets.logoMark512}
                    download="archflow-logo-512.png" aria-label="Download ArchFlow logo PNG 512 pixels"
                    className="flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-bold">
                    <Icon name="download" size={15} /> Logo PNG
                  </a>
                </div>
              </footer>
            </main>

            {/* Chooser sheet (New Diagram button) */}
            {showChooser && (
              <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/55 sm:items-center sm:p-4">
                <button type="button" aria-label="Close new diagram chooser"
                  className="absolute inset-0 h-full w-full cursor-default"
                  onClick={() => setShowChooser(false)} />
                <div role="dialog" aria-modal="true" aria-label="Choose diagram type"
                  className="af-sheet-in relative max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-[var(--bg)] p-4 pb-safe shadow-2xl sm:rounded-3xl">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold leading-tight">New diagram — choose type</h2>
                      <p className="text-[13px] text-[var(--dim)]">Blank canvas, or start from the example.</p>
                    </div>
                    <button type="button" aria-label="Close chooser"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                      onClick={() => setShowChooser(false)}>
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  {chooserCards(true)}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {editingEdgeId && (() => {
        const edge = edges.find((e) => e.id === editingEdgeId);
        if (!edge) return null;
        return (
          <div className="fixed inset-x-0 z-[66] px-3 pb-safe"
            style={{ bottom: kbInset + 10 }}
            role="dialog" aria-label="Edit arrow label">
            <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-2xl">
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]"
                htmlFor="edge-label-edit">
                Arrow label — write on the line
              </label>
              <div className="flex gap-2">
                <input id="edge-label-edit" aria-label="Arrow label text" autoFocus
                  value={edge.label} placeholder="e.g. calls API · Yes · 1 — N"
                  className="h-12 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-base outline-none focus:border-[var(--accent)]"
                  onChange={(ev) => updateEdge(edge.id, { label: ev.target.value }, `edge-label-${edge.id}`)}
                  onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === "Escape") setEditingEdgeId(null); }} />
                <button type="button" aria-label="Done editing arrow label"
                  className="min-h-12 shrink-0 rounded-xl px-4 text-[15px] font-bold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                  onClick={() => setEditingEdgeId(null)}>Done</button>
              </div>
              {type === "flowchart" && (
                <div className="mt-2 flex gap-2">
                  {["Yes", "No"].map((word) => (
                    <button key={word} type="button" aria-label={`Set label ${word}`}
                      className="min-h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] text-sm font-bold"
                      onClick={() => updateEdge(edge.id, { label: word })}>
                      {word}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Save conflict: another edit won the revision race */}
      {conflict && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
          role="alertdialog" aria-modal="true" aria-label="Save conflict">
          <div className="af-sheet-in w-full max-w-md rounded-t-3xl bg-[var(--surface)] p-5 pb-safe shadow-2xl sm:rounded-2xl">
            <h2 className="text-lg font-extrabold">This diagram changed elsewhere</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              A newer saved version exists (another tab or device saved first).
              Your edits here were <strong>not</strong> overwritten. Choose how to continue:
            </p>
            <div className="mt-4 space-y-2">
              <button type="button" aria-label="Keep my version and overwrite"
                className="min-h-12 w-full rounded-xl px-4 text-left text-[15px] font-bold"
                style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                onClick={() => { setConflict(false); void saveNow(false, "force"); }}>
                Keep mine — overwrite the saved version
              </button>
              <button type="button" aria-label="Load the saved version"
                className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-left text-[15px] font-bold"
                onClick={() => {
                  setConflict(false);
                  if (savedId != null) void openDiagram(savedId);
                }}>
                Load saved version — discard my edits here
              </button>
              <button type="button" aria-label="Save my version as a copy"
                className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-left text-[15px] font-bold"
                onClick={() => { setConflict(false); void saveNow(false, "copy"); }}>
                Save mine as a copy — keep both
              </button>
              <button type="button" aria-label="Decide later"
                className="min-h-12 w-full rounded-xl px-4 text-left text-[15px] font-semibold text-[var(--dim)]"
                onClick={() => setConflict(false)}>
                Decide later (autosave stays off)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Video dialog */}
      {showVideo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label="Save diagram as video"
          onClick={(e) => {
            if (e.target === e.currentTarget && videoPhase !== "recording") {
              videoCancelRef.current = true; setShowVideo(false);
            }
          }}>
          <div className="af-sheet-in max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-4 pb-safe sm:rounded-2xl">
            <div className="flex justify-center pb-2 sm:hidden" {...sheetSwipeProps(() => {
              if (videoPhase !== "recording") { videoCancelRef.current = true; setShowVideo(false); }
            })}>
              <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
            </div>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-lg font-bold">Save Video</h2>
              <button type="button" aria-label="Close video export"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] lg:h-auto lg:w-auto lg:p-1.5"
                onClick={() => { videoCancelRef.current = true; setShowVideo(false); }}>
                <Icon name="x" size={17} />
              </button>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-[var(--dim)]">
              Records your diagram stepping through every connection like Play Flow.
              Packets flow only on Motion arrows — Plain arrows stay still.
              Format here: {videoFormatLabel}.
            </p>
            {videoPhase === "options" && (
              <div className="space-y-4">
                <div>
                  <span className={labelCls}>Quality</span>
                  <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3" role="group" aria-label="Video quality">
                    {([
                      ["720p", "HD 720p", "1280×720 · 8 Mbps"],
                      ["1080p", "Full HD 1080p", "1920×1080 · 12 Mbps"],
                      ["vertical", "Vertical Full HD", "1080×1920 · Reels · 12 Mbps"],
                    ] as const).map(([v, label, hint]) => (
                      <button key={v} type="button" aria-pressed={videoSize === v}
                        aria-label={`Video quality ${label}, ${hint}`}
                        className="relative min-h-[64px] rounded-2xl border-2 px-3 py-2 text-left"
                        style={videoSize === v
                          ? { borderColor: "var(--accent)", background: "var(--surface2)", boxShadow: "0 0 0 1px var(--accent)" }
                          : { borderColor: "var(--border)", background: "var(--surface)" }}
                        onClick={() => setVideoSize(v)}>
                        {v === "1080p" && (
                          <span className="absolute right-2 top-2 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold"
                            style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
                            Default
                          </span>
                        )}
                        <span className="block pr-12 text-sm font-extrabold leading-tight">{label}</span>
                        <span className="mt-1 block text-xs font-semibold text-[var(--dim)]">{hint} · 30 fps</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className={labelCls}>Speed (time per connection)</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Video speed">
                    {([["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]] as const).map(([v, label]) => (
                      <button key={v} type="button" aria-pressed={videoSpeed === v}
                        className="min-h-12 flex-1 rounded-xl border px-3 py-2 text-sm font-semibold sm:flex-none lg:min-h-0 lg:rounded-lg"
                        style={videoSpeed === v
                          ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "transparent" }
                          : { borderColor: "var(--border)" }}
                        onClick={() => setVideoSpeed(v)}>{label}</button>
                    ))}
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                  <input type="checkbox" checked={videoExplain} className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                    aria-label="Include explanation panel in video"
                    onChange={(ev) => setVideoExplain(ev.target.checked)} />
                  Include Explanation panel
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                  <input type="checkbox" checked={videoTitle} className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                    aria-label="Include title card in video"
                    onChange={(ev) => setVideoTitle(ev.target.checked)} />
                  Title card at the start
                </label>
                {(() => {
                  const seconds = (videoTitle ? 1.5 : 0) +
                    Math.max(edges.length, 1) * (videoSpeed === "slow" ? 3 : videoSpeed === "fast" ? 1.3 : 2.1) + 0.9;
                  const mbps = videoSize === "720p" ? 8 : 12;
                  const estMb = (seconds * mbps) / 8;
                  const dims = videoSize === "720p" ? "1280×720"
                    : videoSize === "1080p" ? "1920×1080" : "1080×1920";
                  return (
                    <p className="rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--dim)]" role="status">
                      <strong className="text-[var(--text)]">{dims} · 30 fps · {mbps} Mbps</strong>
                      {" "}· about {seconds.toFixed(0)} seconds for {edges.length} connection{edges.length === 1 ? "" : "s"}
                      {" "}· size up to about {estMb < 1 ? `${Math.round(estMb * 1024)} KB` : `${estMb.toFixed(1)} MB`} (simple diagrams come out much smaller).
                      Recording happens in real time — keep this tab open.
                    </p>
                  );
                })()}
                <button type="button" onClick={() => void recordVideo()}
                  className="w-full rounded-xl px-4 py-3 text-base font-bold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
                  ● Start recording
                </button>
              </div>
            )}
            {videoPhase === "recording" && (
              <div className="space-y-4 py-2">
                <p className="text-center text-base font-bold" role="status">
                  Recording… {Math.round(videoProgress * 100)}%
                </p>
                <div className="h-3 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
                  aria-valuenow={Math.round(videoProgress * 100)} aria-valuemin={0} aria-valuemax={100}
                  aria-label="Recording progress">
                  <div className="h-full rounded-full" style={{ width: `${videoProgress * 100}%`, background: "var(--accent)" }} />
                </div>
                <button type="button" className="w-full rounded-xl border px-4 py-2.5 text-sm font-bold"
                  style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                  onClick={() => { videoCancelRef.current = true; }}>
                  Cancel recording
                </button>
              </div>
            )}
            {videoPhase === "done" && videoResult && (() => {
              const shareFile = new File([videoResult.blob], videoResult.filename, {
                type: videoResult.blob.type || "video/mp4",
              });
              const canShareFile = typeof navigator.share === "function" &&
                typeof navigator.canShare === "function" &&
                navigator.canShare({ files: [shareFile] });
              return (
              <div className="space-y-3">
                <video controls playsInline src={videoResult.url}
                  aria-label="Recorded diagram video preview"
                  data-video-width={videoResult.width} data-video-height={videoResult.height}
                  className="w-full rounded-2xl border border-[var(--border)] bg-black"
                  style={{ maxHeight: "46dvh" }} />
                <p className="text-center text-sm leading-relaxed text-[var(--dim)]" role="status">
                  <strong className="text-[var(--text)]">
                    {videoResult.width}×{videoResult.height} · {videoResult.format}
                  </strong>
                  {" "}· {videoResult.duration.toFixed(1)}s
                  {" "}· {videoResult.size < 1024 * 1024 ? `${Math.round(videoResult.size / 1024)} KB` : `${(videoResult.size / 1024 / 1024).toFixed(2)} MB`}
                  {" "}· {(videoResult.bitrate / 1_000_000).toFixed(0)} Mbps · 30 fps
                  <span className="block truncate text-xs">{videoResult.filename}</span>
                </p>
                <div className="sticky bottom-0 -mx-4 border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-1 pt-3">
                  <a href={videoResult.url} download={videoResult.filename}
                    aria-label={`Download video ${videoResult.filename}`}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
                    style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
                    <Icon name="download" size={19} /> Download video
                  </a>
                  {canShareFile ? (
                    <button type="button" aria-label="Share video or save to Photos or Files"
                      className="mt-2 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface2)] px-4 text-[15px] font-extrabold"
                      onClick={() => void shareVideo()}>
                      <Icon name="share" size={18} /> Share / Save to Photos
                    </button>
                  ) : (
                    <p className="mt-2 text-center text-xs leading-snug text-[var(--dim)]">
                      On this device the video saves with Download above
                      {videoResult.format === "WebM" ? " (WebM — MP4 recording is not supported in this browser)" : ""}.
                    </p>
                  )}
                </div>
                <button type="button" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-sm font-bold"
                  onClick={() => setVideoPhase("options")}>
                  Record again with different options
                </button>
              </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Keyboard shortcuts help */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label="Keyboard shortcuts"
          onClick={(e) => { if (e.target === e.currentTarget) setShowShortcuts(false); }}>
          <div className="af-sheet-in max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-4 pb-safe sm:rounded-2xl">
            <div className="flex justify-center pb-2 sm:hidden" {...sheetSwipeProps(() => setShowShortcuts(false))}>
              <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Keyboard shortcuts</h2>
              <button type="button" aria-label="Close shortcuts help"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] lg:h-auto lg:w-auto lg:p-1.5"
                onClick={() => setShowShortcuts(false)}><Icon name="x" size={17} /></button>
            </div>
            <ul className="space-y-2 text-sm">
              {[
                ["V / H", "Select / Hand (pan)"], ["R / D / O", "Rectangle / Diamond / Ellipse"],
                ["A", "Arrow — connect with chosen type"],
                ["Shift + A", "Choose arrow type (Plain / Motion / …)"],
                ["L / T / E", "Line / Text / Eraser"], ["P / N / K", "Draw / Sticky note / Lock"],
                ["Ctrl/⌘ + S", "Save"], ["Ctrl/⌘ + Z / Shift+Z", "Undo / Redo"],
                ["Ctrl/⌘ + C / V / D", "Copy / Paste / Duplicate"], ["Ctrl/⌘ + A", "Select all"],
                ["Delete", "Delete selection"], ["Shift + tap / M", "Multi-select / Lasso"],
                ["Space + drag", "Pan canvas"],
                ["Double-tap label", "Rename inline"], ["?", "This help"],
                ["Esc", "Back to Select tool"],
              ].map(([keys, what]) => (
                <li key={keys} className="flex items-center justify-between gap-4">
                  <kbd className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-2 py-0.5 font-mono text-xs font-bold">{keys}</kbd>
                  <span className="text-right text-[var(--dim)]">{what}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* My diagrams modal */}
      {showDiagrams && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label="My diagrams"
          onClick={(e) => { if (e.target === e.currentTarget) setShowDiagrams(false); }}>
          <div className="af-sheet-in max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-4 pb-safe sm:rounded-2xl">
            <div className="flex justify-center pb-2 sm:hidden" {...sheetSwipeProps(() => setShowDiagrams(false))}>
              <span className="h-1.5 w-11 rounded-full bg-[var(--border)]" aria-hidden="true" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">My diagrams</h2>
              <button type="button" aria-label="Close my diagrams"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] lg:h-auto lg:w-auto lg:p-1.5"
                onClick={() => setShowDiagrams(false)}><Icon name="x" size={17} /></button>
            </div>
            <div className="mb-3 flex gap-2">
              <input aria-label="Search saved diagrams" placeholder="Search diagrams…"
                value={diagramSearch}
                className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 text-base outline-none focus:border-[var(--accent)] lg:h-10 lg:text-sm"
                onChange={(ev) => setDiagramSearch(ev.target.value)} />
              <select aria-label="Filter diagrams by type" value={diagramTypeFilter}
                className="h-11 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-2 text-base font-medium lg:h-10 lg:text-sm"
                onChange={(ev) => setDiagramTypeFilter(ev.target.value as "all" | DiagramType)}>
                <option value="all">All types</option>
                {TYPE_ORDER.map((t) => (
                  <option key={t} value={t}>{TYPE_META[t].short}</option>
                ))}
              </select>
            </div>
            {savedList.isPending && <p className="text-sm text-[var(--dim)]">Loading saved diagrams…</p>}
            {savedList.error && (
              <p className="text-sm" style={{ color: "var(--danger)" }}>
                Could not load saved diagrams. Close and try again.
              </p>
            )}
            {savedList.data && savedList.data.diagrams.length > 0 &&
              savedList.data.diagrams.filter((d) =>
                (diagramTypeFilter === "all" || d.type === diagramTypeFilter) &&
                d.name.toLowerCase().includes(diagramSearch.trim().toLowerCase())).length === 0 && (
              <p className="text-sm leading-relaxed text-[var(--dim)]">
                No saved diagram matches that search/filter.
              </p>
            )}
            {savedList.data && savedList.data.diagrams.length === 0 && (
              <p className="text-sm leading-relaxed text-[var(--dim)]">
                No saved diagrams yet. Build one on the canvas and press Save —
                it will appear here so you can reopen it any time.
              </p>
            )}
            <ul className="divide-y divide-[var(--border)]">
              {(savedList.data?.diagrams ?? [])
                .filter((d) =>
                  (diagramTypeFilter === "all" || d.type === diagramTypeFilter) &&
                  d.name.toLowerCase().includes(diagramSearch.trim().toLowerCase()))
                .map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface2)]">
                    <RealIcon name={TYPE_META[d.type].icon} size={28} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{d.name}</span>
                    <span className="block text-xs text-[var(--dim)]">
                      {TYPE_META[d.type].label} · rev {d.revision} · {new Date(d.updated_at).toLocaleString()}
                      {d.id === savedId ? " · open now" : ""}
                    </span>
                  </span>
                  {confirmDeleteId === d.id ? (
                    <>
                      <button type="button" className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white"
                        style={{ background: "var(--danger)" }}
                        aria-label={`Confirm delete ${d.name}`}
                        onClick={() => void deleteSaved(d.id)}>Delete?</button>
                      <button type="button" className="shrink-0 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-sm font-medium"
                        onClick={() => setConfirmDeleteId(null)}>Keep</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="min-h-11 shrink-0 rounded-xl px-4 py-1.5 text-sm font-bold lg:min-h-0 lg:rounded-lg lg:px-3"
                        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                        aria-label={`Open ${d.name}`}
                        onClick={() => void openDiagram(d.id)}>Open</button>
                      <button type="button" aria-label={`Duplicate ${d.name}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] lg:h-auto lg:w-auto lg:p-2"
                        onClick={() => void duplicateSaved(d.id)}>
                        <Icon name="copy" size={16} />
                      </button>
                      <button type="button" aria-label={`Delete ${d.name}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border lg:h-auto lg:w-auto lg:p-2"
                        style={{ color: "var(--danger)", borderColor: "var(--border)" }}
                        onClick={() => setConfirmDeleteId(d.id)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          {explainNodes(nodes, type).map((nd) => (
            <g key={nd.id} id={`af-icon-${nd.id}`}>
              <RealIconGlyph name={nd.icon ?? KIND_ICON[nd.kind] ?? "service"} />
            </g>
          ))}
        </defs>
      </svg>
      {libDrag && (
        <div aria-hidden="true"
          className="pointer-events-none fixed z-[70] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          style={{ left: libDrag.x, top: libDrag.y, filter: "drop-shadow(0 10px 14px rgba(0,0,0,0.35))" }}>
          <RealIcon name={libDrag.item.icon} size={64} />
          <span className="mt-0.5 rounded-full bg-[#1c1917] px-2.5 py-0.5 text-[11px] font-bold text-white">
            {libDrag.item.label}
          </span>
        </div>
      )}
      {renderArrowChooser()}
      {toast && (
        <div role="status"
          className="af-above-sheet-3 af-pop-in fixed bottom-[196px] left-1/2 z-[58] flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center text-sm font-semibold text-[var(--text)] lg:bottom-6"
          style={{ boxShadow: "var(--shadow-lg)" }}>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }} aria-hidden="true">
            <Icon name="check" size={14} />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
