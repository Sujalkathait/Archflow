import type { ReactNode } from "react";

// One consistent Lucide-style stroke icon set (24x24, stroke = currentColor).
const PATHS: Record<string, ReactNode> = {
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
    </>
  ),
  server: (
    <>
      <rect x="3" y="4" width="18" height="7" rx="2" />
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <circle cx="7" cy="7.5" r="0.5" fill="currentColor" />
      <circle cx="7" cy="16.5" r="0.5" fill="currentColor" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />,
  messages: (
    <>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M8 10h8M8 13.5h5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v5c0 5-3.1 8.4-7 10-3.9-1.6-7-5-7-10V6l7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
    </>
  ),
  box: (
    <>
      <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  table: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 15h18M9.5 9.5V20" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9" />
      <path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  note: (
    <>
      <path d="M6 2h9l5 5v15H6Z" />
      <path d="M14 2v6h6M9 13h6M9 17h6" />
    </>
  ),
  network: (
    <>
      <rect x="9" y="2.5" width="6" height="6" rx="1.5" />
      <rect x="2.5" y="15.5" width="6" height="6" rx="1.5" />
      <rect x="15.5" y="15.5" width="6" height="6" rx="1.5" />
      <path d="M12 8.5v4M5.5 15.5v-3h13v3" />
    </>
  ),
  flow: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <path d="m17.5 13 3.5 4-3.5 4-3.5-4 3.5-4Z" />
      <path d="M6.5 10v4.5a2 2 0 0 0 2 2H14" />
    </>
  ),
  rounded: <rect x="2.5" y="7" width="19" height="10" rx="5" />,
  rect: <rect x="3" y="6" width="18" height="12" rx="1.5" />,
  diamond: <path d="M12 3 21 12 12 21 3 12Z" />,
  parallelogram: <path d="M7 5h14l-4 14H3Z" />,
  subprocess: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="1.5" />
      <path d="M7 6v12M17 6v12" />
    </>
  ),
  circle: <circle cx="12" cy="12" r="8.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </>
  ),
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3M11 8v6M8 11h6" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3M8 11h6" />
    </>
  ),
  fit: <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />,
  save: (
    <>
      <path d="M5 3h11l5 5v13H5Z" />
      <path d="M8 3v5h8V3M8 21v-7h8v7" />
    </>
  ),
  download: <path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16" />,
  share: (
    <>
      <path d="M12 15V4m0 0L8 8m4-4 4 4" />
      <path d="M5 12H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  connect: (
    <>
      <circle cx="5" cy="19" r="2.5" />
      <circle cx="19" cy="5" r="2.5" />
      <path d="M7 17.5C12 15 12 9 16.8 6.4" />
    </>
  ),
  hand: (
    <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5v-1a1.5 1.5 0 0 1 3 0V11m0-6a1.5 1.5 0 0 1 3 0v7m0-4a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-2.8 0-4.5-1.2-6-3.5L4 13.5c-.6-1 .8-2.2 1.8-1.5L8 13.5" />
  ),
  chevUp: <path d="m6 15 6-6 6 6" />,
  chevDown: <path d="m6 9 6 6 6-6" />,
  filePlus: (
    <>
      <path d="M6 2h8l5 5v15H6Z" />
      <path d="M14 2v6h5M12 12v6M9 15h6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  shuffle: (
    <>
      <path d="M3 6h4l10 12h4m0 0-3-3m3 3-3 3M3 18h4l2.5-3M13.5 9 17 6h4m0 0-3-3m3 3-3 3" />
    </>
  ),
  cloud: <path d="M17.5 19a4.5 4.5 0 0 0 .4-9A7 7 0 0 0 4.3 12 4 4 0 0 0 6 19Z" />,
  redo: (
    <>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </>
  ),
  paste: (
    <>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4a3 3 0 0 1 6 0M9 12h6M9 16h4" />
    </>
  ),
  magnet: (
    <>
      <path d="M6 3v8a6 6 0 0 0 12 0V3" />
      <path d="M6 3h4v5H6zM14 3h4v5h-4z" />
    </>
  ),
  layout: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  cursor: <path d="M6 3l14 8-6.5 1.8L10 20z" />,
  ellipse: <ellipse cx="12" cy="12" rx="9" ry="6.5" />,
  arrow: <path d="M4 20 19 5M11 5h8v8" />,
  line: <path d="M5 19 19 5" />,
  text: <path d="M5 6V4h14v2M12 4v16M9 20h6" />,
  eraser: (
    <>
      <path d="m7 20-3.5-3.5a2 2 0 0 1 0-2.8L13 4.2a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L13 20" />
      <path d="M7 20h14M10 13l5 5" />
    </>
  ),
  pen: (
    <>
      <path d="M4 20c3-1 4-2 5-5L19.5 4.5a2.1 2.1 0 0 1 3 3L12 18c-3 1-5 2-8 2Z" />
      <path d="m15 7 3 3" />
    </>
  ),
  book: (
    <>
      <path d="M5 3h13a3 3 0 0 1 3 3v15H8a3 3 0 0 0-3 3Z" />
      <path d="M5 18a3 3 0 0 1 3-3h13" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  lasso: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="4 3" />
      <path d="m9 15 6-6M9 9h.01M15 15h.01" />
    </>
  ),
  shapes: (
    <>
      <rect x="3" y="3" width="10" height="10" rx="1.5" />
      <circle cx="16.5" cy="16.5" r="4.5" />
      <path d="M17 3l4 7h-8Z" />
    </>
  ),
  dots: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3.4} />,
  play: <path d="M7 4.5v15l13-7.5Z" />,
  pause: <path d="M7 4v16M17 4v16" />,
  grid: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </>
  ),
  sliders: <path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1M16 4.5v5M10 9.5v5M18 14.5v5" />,
  draw: (
    <>
      <path d="M4 20c4-1 7-4 9-8l6-7a2.1 2.1 0 0 1 3 3l-7 6c-4 2-7 5-8 9" />
      <path d="M3 21c3 0 5-1 7-3" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  creditCard: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 10h19" />
    </>
  ),
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {PATHS[name] ?? PATHS.box}
    </svg>
  );
}

/** Raw path group for drawing an icon inside the diagram SVG. */
export function IconGlyph({ name }: { name: string }) {
  return (
    <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name] ?? PATHS.box}
    </g>
  );
}

// ---------- real full-colour service icons (48x48, flat solid fills) ----------
// Drawn as recognisable architecture-tool symbols (database cylinder, cloud,
// cache layers, container stack, ship wheel...). Inline SVG only, so the
// palette, canvas and PNG/SVG/PDF export all render them identically.

const cyl = (body: string, top: string, extra?: ReactNode) => (
  <>
    <path d="M10 12v24c0 4.4 6.3 7 14 7s14-2.6 14-7V12Z" fill={body} />
    <ellipse cx="24" cy="12" rx="14" ry="5.5" fill={top} />
    <path d="M10 20.5c0 4.4 6.3 7 14 7s14-2.6 14-7" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.4" />
    <path d="M10 29c0 4.4 6.3 7 14 7s14-2.6 14-7" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2.4" />
    {extra}
  </>
);

const cloudShape = (fill: string, extra?: ReactNode) => (
  <>
    <path
      d="M13.5 39.5h21a8.5 8.5 0 0 0 1.6-16.8A12.5 12.5 0 0 0 12.6 20 9.5 9.5 0 0 0 13.5 39.5Z"
      fill={fill}
    />
    <ellipse cx="20" cy="24" rx="6" ry="3.4" fill="#ffffff" fillOpacity="0.35" />
    {extra}
  </>
);

const gearTeeth = (color: string) =>
  [0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
    <rect key={a} x="21.6" y="11" width="4.8" height="7" rx="1.6" fill={color}
      transform={`rotate(${a} 24 24)`} />
  ));

const REAL: Record<string, ReactNode> = {
  // Client
  client: (
    <>
      <circle cx="24" cy="15" r="8.5" fill="#14b8a6" />
      <path d="M7 43c0-9.4 7.6-15 17-15s17 5.6 17 15Z" fill="#0f766e" />
      <path d="M17 31.5 24 38l7-6.5-3.4-2.2a10 10 0 0 1-7.2 0Z" fill="#ffffff" fillOpacity="0.85" />
    </>
  ),
  mobile: (
    <>
      <rect x="14" y="3" width="20" height="42" rx="4.5" fill="#1f2937" />
      <rect x="17" y="8" width="14" height="29" rx="1.5" fill="#38bdf8" />
      <rect x="17" y="8" width="14" height="7" fill="#0284c7" />
      <circle cx="24" cy="41" r="2.2" fill="#e5e7eb" />
    </>
  ),
  browser: (
    <>
      <rect x="4" y="7" width="40" height="34" rx="4" fill="#ffffff" stroke="#0369a1" strokeWidth="3" />
      <path d="M4 11a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v6H4Z" fill="#0369a1" />
      <circle cx="10" cy="12" r="2" fill="#f87171" />
      <circle cx="16.5" cy="12" r="2" fill="#fbbf24" />
      <circle cx="23" cy="12" r="2" fill="#34d399" />
      <rect x="10" y="23" width="28" height="5" rx="2.5" fill="#bae6fd" />
      <rect x="10" y="32" width="18" height="5" rx="2.5" fill="#e0f2fe" />
    </>
  ),
  // Network
  gateway: (
    <>
      <path d="M11 43V23a13 13 0 0 1 26 0v20h-8.5V23a4.5 4.5 0 0 0-9 0v20Z" fill="#0f766e" />
      <path d="M2 29h9M7.5 24.5 11 29l-3.5 4.5" fill="none" stroke="#f97316" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M37 18h9M42.5 13.5 46 18l-3.5 4.5" fill="none" stroke="#f97316" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  loadbalancer: (
    <>
      <path d="M4 24h10M20 19 34 10M20 24h14M20 29l14 9" stroke="#0f766e" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <circle cx="17" cy="24" r="6.5" fill="#0f766e" />
      <circle cx="17" cy="24" r="2.6" fill="#ffffff" />
      <circle cx="39" cy="9" r="5.5" fill="#f97316" />
      <circle cx="39" cy="24" r="5.5" fill="#f97316" />
      <circle cx="39" cy="39" r="5.5" fill="#f97316" />
    </>
  ),
  cdn: (
    <>
      <circle cx="22" cy="22" r="17" fill="#0284c7" />
      <path d="M5 22h34M22 5c5 4.6 7.4 10.3 7.4 17S27 34.4 22 39c-5-4.6-7.4-10.3-7.4-17S17 9.6 22 5Z" fill="none" stroke="#e0f2fe" strokeWidth="2.6" />
      <path d="M33 27 25 41h6l-3 6 11-15h-6.5Z" fill="#facc15" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
    </>
  ),
  dns: (
    <>
      <circle cx="20" cy="20" r="15" fill="#0d9488" />
      <path d="M5 20h30M20 5c4.4 4 6.5 9 6.5 15S24.4 31 20 35c-4.4-4-6.5-9-6.5-15S15.6 9 20 5Z" fill="none" stroke="#ccfbf1" strokeWidth="2.4" />
      <path d="M36 26c5.5 0 9 3.8 9 8.4 0 6.2-9 11.6-9 11.6S27 40.6 27 34.4C27 29.8 30.5 26 36 26Z" fill="#f97316" />
      <circle cx="36" cy="34.5" r="3.4" fill="#ffffff" />
    </>
  ),
  firewall: (
    <>
      <path d="M24 3l16 6v12c0 11-6.8 19.4-16 24C14.8 40.4 8 32 8 21V9Z" fill="#dc2626" />
      <path d="M8 17h32M8 27h32M17 9v8M31 9v8M24 17v10M15 27v7M33 27v7" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2.4" fill="none" />
    </>
  ),
  // Compute
  service: (
    <>
      <polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" fill="#7c3aed" />
      {gearTeeth("#ffffff")}
      <circle cx="24" cy="24" r="8.6" fill="#ffffff" />
      <circle cx="24" cy="24" r="4" fill="#7c3aed" />
    </>
  ),
  webserver: (
    <>
      <rect x="7" y="6" width="34" height="16" rx="3.5" fill="#334155" />
      <rect x="7" y="26" width="34" height="16" rx="3.5" fill="#475569" />
      <circle cx="14" cy="14" r="2.6" fill="#34d399" />
      <circle cx="14" cy="34" r="2.6" fill="#34d399" />
      <path d="M22 11h13M22 17h13M22 31h13M22 37h13" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  container: (
    <>
      <g fill="#2496ed" stroke="#ffffff" strokeWidth="2">
        <rect x="8" y="24" width="13" height="10" rx="1.5" />
        <rect x="22.5" y="24" width="13" height="10" rx="1.5" />
        <rect x="15" y="12.5" width="13" height="10" rx="1.5" />
        <rect x="29.5" y="12.5" width="13" height="10" rx="1.5" />
      </g>
      <path d="M4 36.5c6 5.4 13 8 20.5 8 8.4 0 15.4-3.4 19.5-9.5-4.6 1.2-8.4.6-11-1.6-1.4 2-4 3-7.4 3H9.4c-2 0-3.8.2-5.4.1Z" fill="#1d63a8" />
    </>
  ),
  kubernetes: (
    <>
      <polygon points="24,2 40,10.5 44,27 34,42 14,42 4,27 8,10.5" fill="#326ce5" />
      <circle cx="24" cy="24" r="9" fill="none" stroke="#ffffff" strokeWidth="3" />
      {[0, 51, 103, 154, 206, 257, 309].map((a) => (
        <line key={a} x1="24" y1="24" x2="24" y2="9.5" stroke="#ffffff" strokeWidth="3"
          strokeLinecap="round" transform={`rotate(${a} 24 24)`} />
      ))}
      <circle cx="24" cy="24" r="3.4" fill="#ffffff" />
    </>
  ),
  cloud: cloudShape("#38bdf8"),
  aws: cloudShape("#ff9900",
    <path d="M13 42.5c7 4.4 15 4.4 22 0M31.5 38.5 35.5 42l-5 .8" fill="none" stroke="#232f3e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />),
  azure: cloudShape("#0078d4",
    <polygon points="24,15 33,35 27.8,35 24,26.5 20.2,35 15,35" fill="#ffffff" />),
  gcp: (
    <>
      <circle cx="16" cy="31" r="9.5" fill="#4285f4" />
      <circle cx="25" cy="21" r="11" fill="#ea4335" />
      <circle cx="35" cy="31" r="8.5" fill="#34a853" />
      <rect x="8" y="31" width="33" height="9.5" rx="4.75" fill="#fbbc04" />
    </>
  ),
  // Data
  database: cyl("#2563eb", "#93c5fd"),
  postgres: cyl("#336791", "#7aa7c7",
    <path d="M17.5 34v-5.5a6.5 6.5 0 0 1 13 0v1.6c3 .8 4.2 2.6 3.4 4.9-.7 2-3 2.4-4.4 1l-.9-2.4h-3.4V37h-3v-3.4h-1.7V37h-3Z" fill="#ffffff" fillOpacity="0.92" />),
  mysql: cyl("#00758f", "#5fb3c4",
    <path d="M13 30c6-7 14-8.5 22-3.5-4.5.4-7 2-8.6 5C22.6 29.4 17.6 29.6 13 30Z" fill="#f29111" />),
  mongo: (
    <>
      <path d="M24 3c10.5 8.5 14.5 19 12.6 29.6C35 41.8 29.4 45.4 24 44.4c-5.4 1-11-2.6-12.6-11.8C9.5 22 13.5 11.5 24 3Z" fill="#47a248" />
      <path d="M24 3c10.5 8.5 14.5 19 12.6 29.6C35 41.8 29.4 45.4 24 44.4Z" fill="#3f9142" />
      <path d="M24 11v31" stroke="#e8f5e9" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  nosql: cyl("#7c3aed", "#c4b5fd",
    <>
      <rect x="17" y="22" width="9" height="12" rx="1.6" fill="#ffffff" fillOpacity="0.92" />
      <rect x="24" y="19" width="9" height="12" rx="1.6" fill="#ede9fe" />
    </>),
  cache: (
    <>
      <polygon points="24,4 43,14 24,24 5,14" fill="#e0311d" />
      <polygon points="5,21 24,31 43,21 43,27.5 24,37.5 5,27.5" fill="#b91c1c" />
      <polygon points="5,33 24,43 43,33 43,39.5 24,49.5 5,39.5" fill="#7f1d1d" transform="translate(0,-5)" />
    </>
  ),
  bucket: (
    <>
      <path d="M9 15h30l-3.2 26.4A4 4 0 0 1 31.8 45H16.2a4 4 0 0 1-4-3.6Z" fill="#f97316" />
      <ellipse cx="24" cy="15" rx="15" ry="4.6" fill="#fdba74" />
      <path d="M13 27c3.6-2.6 7.4-2.6 11 0s7.4 2.6 11 0" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 35c3.2-2.3 6.6-2.3 10 0s6.8 2.3 10 0" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  folder: (
    <>
      <path d="M4 12a3 3 0 0 1 3-3h11l4 5h19a3 3 0 0 1 3 3v3H4Z" fill="#d97706" />
      <path d="M4 19h40l-3.4 19.5A3 3 0 0 1 37.6 41H9.4a3 3 0 0 1-3-2.5Z" fill="#fbbf24" />
    </>
  ),
  search: (
    <>
      <circle cx="21" cy="21" r="14" fill="#ccfbf1" stroke="#0f766e" strokeWidth="5" />
      <path d="M31.5 31.5 43 43" stroke="#0f766e" strokeWidth="6" strokeLinecap="round" />
      <path d="M15 17a7 7 0 0 1 5-4.4" fill="none" stroke="#14b8a6" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  analytics: (
    <>
      <path d="M7 4v37h37" fill="none" stroke="#57534e" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="13" y="27" width="7" height="14" rx="1.5" fill="#14b8a6" />
      <rect x="24" y="19" width="7" height="22" rx="1.5" fill="#f97316" />
      <rect x="35" y="11" width="7" height="30" rx="1.5" fill="#7c3aed" />
    </>
  ),
  // Messaging
  kafka: (
    <>
      <g stroke="#1c1917" strokeWidth="3">
        <path d="M24 24 24 9M24 24 37 16M24 24l13 8M24 24v15M24 24 11 32M24 24 11 16" />
      </g>
      <circle cx="24" cy="24" r="6" fill="#1c1917" />
      <circle cx="24" cy="8" r="5" fill="#1c1917" />
      <circle cx="38.5" cy="15" r="5" fill="#1c1917" />
      <circle cx="38.5" cy="33" r="5" fill="#1c1917" />
      <circle cx="24" cy="40" r="5" fill="#1c1917" />
      <circle cx="9.5" cy="33" r="5" fill="#1c1917" />
      <circle cx="9.5" cy="15" r="5" fill="#1c1917" />
      <circle cx="24" cy="24" r="2.4" fill="#ffffff" />
    </>
  ),
  queue: (
    <>
      <rect x="5" y="7" width="32" height="9" rx="4.5" fill="#f59e0b" />
      <rect x="5" y="19.5" width="32" height="9" rx="4.5" fill="#d97706" />
      <rect x="5" y="32" width="32" height="9" rx="4.5" fill="#b45309" />
      <circle cx="13" cy="11.5" r="2.4" fill="#ffffff" />
      <circle cx="13" cy="24" r="2.4" fill="#ffffff" />
      <circle cx="13" cy="36.5" r="2.4" fill="#ffffff" />
      <path d="M40 24h5M42.5 19.5 47 24l-4.5 4.5" fill="none" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  eventbus: (
    <>
      <rect x="3" y="20.5" width="42" height="7" rx="3.5" fill="#0f766e" />
      <path d="M13 20.5V12M24 27.5V36M35 20.5V12" stroke="#14b8a6" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="13" cy="9" r="5" fill="#f97316" />
      <circle cx="24" cy="39" r="5" fill="#7c3aed" />
      <circle cx="35" cy="9" r="5" fill="#0284c7" />
      <circle cx="9" cy="24" r="2.2" fill="#ffffff" />
      <circle cx="24" cy="24" r="2.2" fill="#ffffff" />
      <circle cx="39" cy="24" r="2.2" fill="#ffffff" />
    </>
  ),
  email: (
    <>
      <rect x="4" y="10" width="40" height="28" rx="4" fill="#ffffff" stroke="#2563eb" strokeWidth="3" />
      <path d="M5 13l19 14L43 13" fill="none" stroke="#2563eb" strokeWidth="3.4" strokeLinejoin="round" />
      <circle cx="39" cy="11" r="6.5" fill="#dc2626" />
      <text x="39" y="15" fontSize="10" fontWeight="800" fill="#ffffff" textAnchor="middle">3</text>
    </>
  ),
  notify: (
    <>
      <path d="M24 5a14 14 0 0 1 14 14c0 9 3 12.5 5 14.5H5c2-2 5-5.5 5-14.5A14 14 0 0 1 24 5Z" fill="#f59e0b" />
      <circle cx="24" cy="40" r="4.6" fill="#d97706" />
      <circle cx="37" cy="11" r="6" fill="#dc2626" stroke="#ffffff" strokeWidth="2" />
    </>
  ),
  // Security / external
  auth: (
    <>
      <circle cx="16" cy="16" r="10" fill="none" stroke="#f59e0b" strokeWidth="6.5" />
      <path d="M23.5 23.5 42 42M34 34l6.5-6.5M27.5 27.5 33 22" stroke="#d97706" strokeWidth="6.5" strokeLinecap="round" fill="none" />
    </>
  ),
  oauth: (
    <>
      <path d="M24 3l16 6v12c0 11-6.8 19.4-16 24C14.8 40.4 8 32 8 21V9Z" fill="#7c3aed" />
      <circle cx="24" cy="19" r="6" fill="#ffffff" />
      <path d="M14.5 36c2.4-5 5.8-7.5 9.5-7.5s7.1 2.5 9.5 7.5" fill="#ffffff" />
    </>
  ),
  secrets: (
    <>
      <rect x="6" y="9" width="36" height="32" rx="5" fill="#be123c" />
      <circle cx="24" cy="25" r="9.5" fill="none" stroke="#ffffff" strokeWidth="4" />
      <path d="M24 15.5v4M24 30.5v4M14.5 25h4M29.5 25h4" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="25" r="2.8" fill="#ffffff" />
    </>
  ),
  vpn: (
    <>
      <circle cx="24" cy="24" r="19" fill="#0f766e" />
      <path d="M5 24h38M24 5c5.5 5.2 8.2 11.6 8.2 19S29.5 37.8 24 43c-5.5-5.2-8.2-11.6-8.2-19S18.5 10.2 24 5Z" fill="none" stroke="#99f6e4" strokeWidth="2.8" />
      <rect x="18" y="25" width="12" height="10" rx="2.5" fill="#f59e0b" />
      <path d="M20.5 25v-3a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="#f59e0b" strokeWidth="3" />
      <circle cx="24" cy="30" r="1.9" fill="#ffffff" />
    </>
  ),
  ratelimit: (
    <>
      <path d="M7 38a19 19 0 0 1 34 0" fill="none" stroke="#ea580c" strokeWidth="6" strokeLinecap="round" />
      <path d="M13 38a13 13 0 0 1 22 0" fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 38 34 22" stroke="#1c1917" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="38" r="4.4" fill="#1c1917" />
      <path d="M8 43h32" stroke="#57534e" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  external: (
    <>
      <path d="M17 4v11M31 4v11" stroke="#57534e" strokeWidth="5" strokeLinecap="round" />
      <path d="M11 15h26v6a13 13 0 0 1-26 0Z" fill="#f97316" />
      <path d="M24 34v4c0 5-6 4.4-6 8" fill="none" stroke="#57534e" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  payment: (
    <>
      <rect x="3" y="10" width="42" height="28" rx="4.5" fill="#1e40af" />
      <rect x="3" y="16" width="42" height="6" fill="#172554" />
      <rect x="8" y="27" width="10" height="7" rx="1.6" fill="#facc15" />
      <circle cx="35" cy="30.5" r="4.4" fill="#f87171" fillOpacity="0.9" />
      <circle cx="40" cy="30.5" r="4.4" fill="#fbbf24" fillOpacity="0.85" />
    </>
  ),
  // ER / Class / Sequence / Flowchart symbols
  table: (
    <>
      <rect x="5" y="6" width="38" height="36" rx="3.5" fill="#ffffff" stroke="#b45309" strokeWidth="3" />
      <path d="M5 9.5A3.5 3.5 0 0 1 8.5 6h31A3.5 3.5 0 0 1 43 9.5V17H5Z" fill="#b45309" />
      <path d="M5 27h38M19 17v25" stroke="#f59e0b" strokeWidth="2.6" />
      <circle cx="12" cy="11.5" r="2.2" fill="#ffffff" />
    </>
  ),
  class: (
    <>
      <rect x="6" y="5" width="36" height="38" rx="3.5" fill="#ffffff" stroke="#6d28d9" strokeWidth="3" />
      <path d="M6 8.5A3.5 3.5 0 0 1 9.5 5h29A3.5 3.5 0 0 1 42 8.5V17H6Z" fill="#6d28d9" />
      <path d="M6 29h36M13 23h16M13 36h22" stroke="#a78bfa" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  interface: (
    <>
      <rect x="6" y="5" width="36" height="38" rx="3.5" fill="#ffffff" stroke="#0369a1" strokeWidth="3" />
      <path d="M6 8.5A3.5 3.5 0 0 1 9.5 5h29A3.5 3.5 0 0 1 42 8.5V17H6Z" fill="#0369a1" />
      <path d="M17 24l-6 4 6 4M31 24l6 4-6 4" fill="none" stroke="#0284c7" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  abstract: (
    <>
      <rect x="6" y="5" width="36" height="38" rx="3.5" fill="#ffffff" stroke="#be123c" strokeWidth="3" />
      <path d="M6 8.5A3.5 3.5 0 0 1 9.5 5h29A3.5 3.5 0 0 1 42 8.5V17H6Z" fill="#be123c" />
      <path d="M16 38 24 21l8 17M19.2 31.5h9.6" fill="none" stroke="#e11d48" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  enum: (
    <>
      <rect x="6" y="5" width="36" height="38" rx="3.5" fill="#ffffff" stroke="#047857" strokeWidth="3" />
      <path d="M6 8.5A3.5 3.5 0 0 1 9.5 5h29A3.5 3.5 0 0 1 42 8.5V17H6Z" fill="#047857" />
      <circle cx="14" cy="24" r="2.6" fill="#10b981" />
      <circle cx="14" cy="34" r="2.6" fill="#10b981" />
      <path d="M21 24h13M21 34h10" stroke="#6ee7b7" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  actor: (
    <>
      <circle cx="24" cy="9" r="6" fill="#0369a1" />
      <path d="M24 16v13M10 22h28M24 29 14 43M24 29l10 14" fill="none" stroke="#0369a1" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  participant: (
    <>
      <rect x="7" y="5" width="34" height="20" rx="4" fill="#0f766e" />
      <circle cx="15" cy="15" r="3" fill="#5eead4" />
      <path d="M22 12h13M22 18h9" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M24 25v18" stroke="#0f766e" strokeWidth="3.2" strokeDasharray="5 4" strokeLinecap="round" />
    </>
  ),
  note: (
    <>
      <path d="M11 4h20l8 8v32H11Z" fill="#fef3c7" stroke="#d97706" strokeWidth="3" strokeLinejoin="round" />
      <path d="M31 4v8h8" fill="#f59e0b" />
      <path d="M17 22h16M17 30h16M17 38h10" stroke="#d97706" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  terminator: <rect x="4" y="13" width="40" height="22" rx="11" fill="#059669" />,
  process: <rect x="5" y="11" width="38" height="26" rx="3" fill="#0284c7" />,
  decision: <polygon points="24,4 44,24 24,44 4,24" fill="#f59e0b" />,
  io: <polygon points="14,11 44,11 34,37 4,37" fill="#7c3aed" />,
  subprocess: (
    <>
      <rect x="5" y="11" width="38" height="26" rx="3" fill="#0d9488" />
      <path d="M14 11v26M34 11v26" stroke="#ffffff" strokeWidth="3" />
    </>
  ),
  document: (
    <path d="M7 8h34v26c-5.7 4.6-11.3 4.6-17 0-5.7-4.6-11.3-4.6-17 0Z" fill="#e11d48" />
  ),
  connector: (
    <>
      <circle cx="24" cy="24" r="17" fill="#57534e" />
      <circle cx="24" cy="24" r="6" fill="#ffffff" />
    </>
  ),
  boundary: (
    <rect x="5" y="8" width="38" height="32" rx="4" fill="#e7e5e4" stroke="#57534e"
      strokeWidth="3" strokeDasharray="7 5" />
  ),
  fragment: (
    <>
      <rect x="5" y="8" width="38" height="32" rx="4" fill="#fef3c7" stroke="#b45309"
        strokeWidth="3" strokeDasharray="7 5" />
      <path d="M5 12a4 4 0 0 1 4-4h14l-5 9H5Z" fill="#b45309" />
    </>
  ),

  // --- brand marks (simplified, brand colours) ---
  mariadb: (
    <>
      <circle cx="24" cy="24" r="19" fill="#c0765a" />
      <circle cx="24" cy="26" r="11" fill="#e8c39e" />
      <circle cx="20" cy="23" r="1.8" fill="#3b2314" />
      <circle cx="28" cy="23" r="1.8" fill="#3b2314" />
      <ellipse cx="24" cy="29" rx="3.4" ry="2.4" fill="#8a4b2a" />
      <path d="M13 27l-6-1.5M13.5 31l-6 1M35 27l6-1.5M34.5 31l6 1" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  sqlite: (
    <>
      <path d="M36 5c3 12-2 25-13 33l-9 5 4-10C16 22 24 10 36 5Z" fill="#0f80cc" />
      <path d="M34 9C27 18 20 28 15 38" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  sqlserver: cyl("#a91e22", "#e57373"),
  oracle: (
    <>
      <ellipse cx="24" cy="24" rx="19" ry="13" fill="none" stroke="#c74634" strokeWidth="6" />
      <rect x="14" y="21" width="20" height="6" fill="#c74634" />
    </>
  ),
  couchdb: (
    <>
      <path d="M10 22V15a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v7" fill="#e42528" />
      <rect x="5" y="21" width="38" height="12" rx="5" fill="#c81e1e" />
      <path d="M11 38v4M37 38v4" stroke="#7f1d1d" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  firebase: (
    <>
      <path d="M24 3c2 8 12 12.5 12 24a12 12 0 0 1-24 0c0-6 3-9.5 5.5-13C19 17 20 12 24 3Z" fill="#ff9100" />
      <path d="M24 20c1.2 4.6 6 6.8 6 12a6 6 0 0 1-12 0c0-4 2.4-6 6-12Z" fill="#ffca28" />
    </>
  ),
  dynamodb: cyl("#2e5aa8", "#7aa7e0",
    <path d="M26 20 19 31h5l-2.5 7L30 26.5h-5.5Z" fill="#ffffff" />),
  memcached: (
    <>
      <polygon points="24,5 42,15 42,33 24,43 6,33 6,15" fill="#2b7bbb" />
      <polygon points="24,5 42,15 24,25 6,15" fill="#5aa9dd" />
      <path d="M24 25v18" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="2.6" />
    </>
  ),
  cassandra: (
    <>
      <path d="M4 24c6-9 12.5-13 20-13s14 4 20 13c-6 9-12.5 13-20 13S10 33 4 24Z" fill="#1287b1" />
      <circle cx="24" cy="24" r="8" fill="#ffffff" />
      <circle cx="24" cy="24" r="4" fill="#0b3b4d" />
    </>
  ),
  hbase: (
    <>
      <rect x="7" y="7" width="34" height="34" rx="7" fill="#a4262c" />
      <path d="M17 15v18M31 15v18M17 24h14" stroke="#ffffff" strokeWidth="4.6" strokeLinecap="round" />
    </>
  ),
  clickhouse: (
    <>
      <rect x="5" y="5" width="38" height="38" rx="7" fill="#1c1917" />
      <rect x="12" y="12" width="5.5" height="24" fill="#faff69" />
      <rect x="21" y="12" width="5.5" height="24" fill="#faff69" />
      <rect x="30" y="12" width="5.5" height="24" fill="#faff69" />
      <rect x="30" y="12" width="5.5" height="7" fill="#f97316" />
    </>
  ),
  redshift: cyl("#b91c1c", "#fca5a5",
    <path d="M17 24h14M24 17v14" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />),
  bigtable: (
    <>
      <rect x="6" y="8" width="36" height="32" rx="4" fill="#4285f4" />
      <path d="M6 19h36M6 30h36M18 8v32M30 8v32" stroke="#ffffff" strokeWidth="2.8" />
    </>
  ),
  scylladb: (
    <>
      <circle cx="24" cy="22" r="14" fill="#6d28d9" />
      <path d="M13 32c-3 4-3 8 0 11M24 36v8M35 32c3 4 3 8 0 11" fill="none" stroke="#6d28d9" strokeWidth="4" strokeLinecap="round" />
      <circle cx="19" cy="20" r="2.6" fill="#ffffff" />
      <circle cx="29" cy="20" r="2.6" fill="#ffffff" />
      <path d="M19 28c3 2.4 7 2.4 10 0" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  neo4j: (
    <>
      <path d="M15 15 33 13M15 15l8 18M33 13l-10 20M15 15h18" stroke="#018bff" strokeWidth="3" />
      <circle cx="14" cy="14" r="7" fill="#018bff" />
      <circle cx="35" cy="13" r="6" fill="#00b5ad" />
      <circle cx="24" cy="36" r="7.5" fill="#014063" />
    </>
  ),
  janusgraph: (
    <>
      <path d="M30 6v24a11 11 0 0 1-22 0" fill="none" stroke="#0d9488" strokeWidth="7" strokeLinecap="round" />
      <circle cx="38" cy="10" r="5" fill="#f97316" />
      <circle cx="38" cy="30" r="4" fill="#0284c7" />
    </>
  ),
  neptune: (
    <>
      <path d="M24 8v30M12 8v10a12 12 0 0 0 24 0V8" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
      <path d="M7 13l5-7 5 7M19 13l5-7 5 7M31 13l5-7 5 7" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinejoin="round" />
      <path d="M17 42h14" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  pinecone: (
    <>
      <path d="M24 4l7 10H17Z" fill="#0e7a5f" />
      <path d="M24 12l10 12H14Z" fill="#12916f" />
      <path d="M24 21l12 14H12Z" fill="#0e7a5f" />
      <rect x="21.5" y="36" width="5" height="8" fill="#8a4b2a" />
    </>
  ),
  milvus: (
    <>
      <path d="M8 38V14l10 12 6-8 6 8 10-12v24" fill="none" stroke="#00a1ea" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  weaviate: (
    <>
      <path d="M6 12l8 24 6-16 4 10 4-10 6 16 8-24" fill="none" stroke="#16a34a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  qdrant: (
    <>
      <circle cx="22" cy="22" r="15" fill="none" stroke="#dc244c" strokeWidth="6.5" />
      <path d="M31 31l11 11" stroke="#dc244c" strokeWidth="6.5" strokeLinecap="round" />
      <circle cx="22" cy="22" r="4.5" fill="#dc244c" />
    </>
  ),
  influxdb: (
    <>
      <path d="M6 16c8-7 14 3 22-2 5-3.4 10-2.6 14 1" fill="none" stroke="#22adf6" strokeWidth="5" strokeLinecap="round" />
      <path d="M6 27c8-7 14 3 22-2 5-3.4 10-2.6 14 1" fill="none" stroke="#9394ff" strokeWidth="5" strokeLinecap="round" />
      <path d="M6 38c8-7 14 3 22-2 5-3.4 10-2.6 14 1" fill="none" stroke="#a55eea" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  timescaledb: (
    <>
      <circle cx="24" cy="24" r="18" fill="#fdb515" />
      <path d="M24 13v11l8 5" fill="none" stroke="#1c1917" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 12l5 4M38 12l-5 4" stroke="#1c1917" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  pinot: (
    <>
      <circle cx="18" cy="20" r="7" fill="#7c3aed" />
      <circle cx="30" cy="20" r="7" fill="#8b5cf6" />
      <circle cx="24" cy="30" r="7" fill="#6d28d9" />
      <circle cx="24" cy="39" r="5" fill="#5b21b6" />
      <path d="M24 13c1-4 4-6 8-7-1 4-4 6.4-8 7Z" fill="#16a34a" />
    </>
  ),
  arangodb: (
    <>
      <path d="M24 4c9 8 13 16 13 25a13 13 0 0 1-26 0c0-9 4-17 13-25Z" fill="#5a9e3d" />
      <path d="M24 12c6 6 8.6 11.6 8.6 17.4A8.6 8.6 0 0 1 15.4 29.4C15.4 23.6 18 18 24 12Z" fill="#cdeac0" />
      <circle cx="24" cy="31" r="5" fill="#7a4a21" />
    </>
  ),
  orientdb: (
    <>
      <circle cx="24" cy="24" r="17" fill="none" stroke="#f97316" strokeWidth="8" />
      <circle cx="24" cy="24" r="4.5" fill="#f97316" />
    </>
  ),
  couchbase: (
    <>
      <path d="M9 16h30l-3 25a4 4 0 0 1-4 3.6H16A4 4 0 0 1 12 41Z" fill="#ea2328" />
      <ellipse cx="24" cy="16" rx="15" ry="4.6" fill="#f87171" />
      <path d="M16 28h16M17.5 35h13" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
    </>
  ),
  rabbitmq: (
    <>
      <ellipse cx="17" cy="13" rx="5" ry="10" fill="#ff6600" transform="rotate(-12 17 13)" />
      <ellipse cx="31" cy="13" rx="5" ry="10" fill="#ff6600" transform="rotate(12 31 13)" />
      <circle cx="24" cy="32" r="12.5" fill="#ff6600" />
      <circle cx="19.5" cy="30" r="2" fill="#ffffff" />
      <circle cx="28.5" cy="30" r="2" fill="#ffffff" />
      <path d="M21 37c2 1.6 4 1.6 6 0" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  nginx: (
    <>
      <rect x="6" y="6" width="36" height="36" rx="6" fill="#009639" />
      <path d="M15 34V14l18 20V14" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  nodejs: (
    <>
      <polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" fill="#339933" />
      <path d="M17 33V16l14 17V16" fill="none" stroke="#ffffff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  react: (
    <>
      <circle cx="24" cy="24" r="4" fill="#61dafb" />
      {[0, 60, 120].map((a) => (
        <ellipse key={a} cx="24" cy="24" rx="20" ry="8" fill="none" stroke="#61dafb"
          strokeWidth="2.8" transform={`rotate(${a} 24 24)`} />
      ))}
    </>
  ),
  nextjs: (
    <>
      <circle cx="24" cy="24" r="20" fill="#000000" />
      <path d="M16 34V14l17 20V14" fill="none" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  python: (
    <>
      <path d="M24 4c-7 0-10 3-10 9v7h11v3H11c-3.4 0-6 3.6-6 9s2.6 9 6 9h3V31c0-5 3-8 9-8h8c4.4 0 7-2.6 7-7V13c0-6-3-9-10-9Z" fill="#3776ab" />
      <path d="M24 44c7 0 10-3 10-9v-7H23v-3h14c3.4 0 6-3.6 6-9" fill="none" stroke="#ffd343" strokeWidth="0" />
      <path d="M14 41h10c7 0 10-3 10-9v-4H23v-5h11" fill="#ffd343" opacity="0.95" />
      <circle cx="19" cy="11" r="2.2" fill="#ffffff" />
      <circle cx="29" cy="37" r="2.2" fill="#1c1917" />
    </>
  ),
  java: (
    <>
      <path d="M13 20h20l-2.4 18a4 4 0 0 1-4 3.4h-7.2a4 4 0 0 1-4-3.4Z" fill="#007396" />
      <path d="M33 24h3a6 6 0 0 1 0 12h-4.4" fill="none" stroke="#007396" strokeWidth="3.6" />
      <path d="M19 14c-2.4-3 2.4-4.4 0-8M27 14c-2.4-3 2.4-4.4 0-8" fill="none" stroke="#ed8b00" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  golang: (
    <>
      <circle cx="24" cy="24" r="20" fill="#00add8" />
      <text x="24" y="31" fontSize="17" fontWeight="800" fill="#ffffff" textAnchor="middle">Go</text>
    </>
  ),
  github: (
    <>
      <circle cx="24" cy="24" r="20" fill="#181717" />
      <path d="M15 15l4 3.4A14 14 0 0 1 24 17c1.8 0 3.4.5 5 1.4L33 15l.8 7A11 11 0 0 1 36 29c0 5.4-4.4 8.6-9 9.4V34c0-1.8-1-2.8-3-2.8s-3 1-3 2.8v4.4c-4.6-.8-9-4-9-9.4a11 11 0 0 1 2.2-7Z" fill="#ffffff" />
    </>
  ),
  gitlab: (
    <>
      <polygon points="24,42 10,20 17,8 24,20" fill="#e24329" />
      <polygon points="24,42 38,20 31,8 24,20" fill="#fc6d26" />
      <polygon points="10,20 38,20 24,42" fill="#fca326" />
    </>
  ),
  jenkins: (
    <>
      <circle cx="24" cy="25" r="14" fill="#f0d5b5" />
      <path d="M11 17a14 14 0 0 1 26 0Z" fill="#1c1917" />
      <rect x="8" y="16" width="32" height="4" rx="2" fill="#1c1917" />
      <circle cx="19" cy="25" r="1.9" fill="#1c1917" />
      <circle cx="29" cy="25" r="1.9" fill="#1c1917" />
      <path d="M19 32c3 2.4 7 2.4 10 0" fill="none" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
      <polygon points="24,39 15,34 15,44" fill="#d33833" />
      <polygon points="24,39 33,34 33,44" fill="#d33833" />
    </>
  ),
  terraform: (
    <>
      <polygon points="18,8 30,15 30,29 18,22" fill="#844fba" />
      <polygon points="32,16 44,23 44,37 32,30" fill="#5c4ee5" />
      <polygon points="4,16 16,23 16,37 4,30" fill="#7b42bc" />
      <polygon points="18,24 30,31 30,45 18,38" fill="#4040b2" />
    </>
  ),
  cloudflare: cloudShape("#f6821f",
    <path d="M8 40.5h32" stroke="#f6821f" strokeWidth="4" strokeLinecap="round" />),
  vercel: <polygon points="24,8 44,40 4,40" fill="#000000" />,
  supabase: (
    <path d="M27 3 10 28h11l-3 17L36 19H24Z" fill="#3ecf8e" stroke="#249361" strokeWidth="2" strokeLinejoin="round" />
  ),
  render: (
    <>
      <rect x="5" y="5" width="38" height="38" rx="9" fill="#000000" />
      <text x="24" y="34" fontSize="25" fontWeight="800" fill="#ffffff" textAnchor="middle">R</text>
    </>
  ),
  upstash: (
    <>
      <rect x="5" y="5" width="38" height="38" rx="9" fill="#00e9a3" />
      <polygon points="24,11 36,17.5 24,24 12,17.5" fill="#ffffff" />
      <polygon points="12,23 24,29.5 36,23 36,28 24,34.5 12,28" fill="#ffffff" fillOpacity="0.82" />
      <polygon points="12,31 24,37.5 36,31 36,36 24,42.5 12,36" fill="#ffffff" fillOpacity="0.6" transform="translate(0,-4)" />
    </>
  ),
  neon: (
    <>
      <rect x="6" y="6" width="36" height="36" rx="8" fill="#00e599" />
      <path d="M15 34V14l18 20V14" fill="none" stroke="#0a2e22" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  linux: (
    <>
      <ellipse cx="24" cy="25" rx="13" ry="17" fill="#1c1917" />
      <ellipse cx="24" cy="30" rx="8" ry="11" fill="#ffffff" />
      <circle cx="19.5" cy="15" r="2.4" fill="#ffffff" />
      <circle cx="28.5" cy="15" r="2.4" fill="#ffffff" />
      <polygon points="24,19 20,22.5 28,22.5" fill="#f5a623" />
      <ellipse cx="16" cy="43" rx="6" ry="2.8" fill="#f5a623" />
      <ellipse cx="32" cy="43" rx="6" ry="2.8" fill="#f5a623" />
    </>
  ),
  android: (
    <>
      <path d="M13 20a11 11 0 0 1 22 0Z" fill="#3ddc84" />
      <path d="M16 11l-4-6M32 11l4-6" stroke="#3ddc84" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="19" cy="15" r="1.9" fill="#ffffff" />
      <circle cx="29" cy="15" r="1.9" fill="#ffffff" />
      <rect x="13" y="22" width="22" height="16" rx="3" fill="#3ddc84" />
      <rect x="6" y="23" width="5" height="13" rx="2.5" fill="#3ddc84" />
      <rect x="37" y="23" width="5" height="13" rx="2.5" fill="#3ddc84" />
      <rect x="17" y="39" width="5" height="7" rx="2.5" fill="#3ddc84" />
      <rect x="26" y="39" width="5" height="7" rx="2.5" fill="#3ddc84" />
    </>
  ),
  apple: (
    <>
      <path d="M24 14c1-5 5-8 10-8.4.4 5-3 9-8 9.4-1 0-1.6-.4-2-1Z" fill="#1c1917" />
      <path d="M24 17c2-2.4 5-3.6 8-3.6 5 0 9 3.6 9 9.4 0 8.4-6.4 19.2-11 19.2-2.2 0-3.4-1.2-6-1.2s-3.8 1.2-6 1.2C13.4 42 7 31.2 7 22.8c0-5.8 4-9.4 9-9.4 3 0 6 1.2 8 3.6Z" fill="#1c1917" />
      <circle cx="39" cy="24" r="4.6" fill="#ffffff" />
    </>
  ),
  cacheBolt: cyl("#0d9488", "#5eead4",
    <path d="M26 19 18.5 31h5L21 39l8.5-12h-5.5Z" fill="#facc15" />),
  databaseRed: cyl("#dc2626", "#fca5a5"),
  appserver: (
    <>
      <rect x="8" y="5" width="32" height="17" rx="3.5" fill="#6d28d9" />
      <rect x="8" y="26" width="32" height="17" rx="3.5" fill="#7c3aed" />
      <circle cx="15" cy="13.5" r="2.6" fill="#c4b5fd" />
      <circle cx="15" cy="34.5" r="2.6" fill="#c4b5fd" />
      <path d="M22 10.5h12M22 16.5h12M22 31.5h12M22 37.5h12" stroke="#ede9fe" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),

  driver: (
    <>
      <rect x="13" y="3" width="22" height="42" rx="4.5" fill="#1f2937" />
      <rect x="16" y="8" width="16" height="29" rx="1.5" fill="#0ea5e9" />
      <circle cx="24" cy="24" r="7" fill="none" stroke="#ffffff" strokeWidth="3" />
      <path d="M17 24h14M24 24v7" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="41" r="2.2" fill="#e5e7eb" />
    </>
  ),
  userPhone: (
    <>
      <rect x="13" y="3" width="22" height="42" rx="4.5" fill="#1f2937" />
      <rect x="16" y="8" width="16" height="29" rx="1.5" fill="#38bdf8" />
      <circle cx="24" cy="17" r="4" fill="#ffffff" />
      <path d="M17.5 31c0-4.4 2.9-7 6.5-7s6.5 2.6 6.5 7Z" fill="#ffffff" />
      <circle cx="24" cy="41" r="2.2" fill="#e5e7eb" />
    </>
  ),
  websocket: (
    <>
      <circle cx="24" cy="24" r="7" fill="#0f766e" />
      <path d="M14 14a14 14 0 0 0 0 20M34 14a14 14 0 0 1 0 20" fill="none" stroke="#14b8a6" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 8a22.6 22.6 0 0 0 0 32M40 8a22.6 22.6 0 0 1 0 32" fill="none" stroke="#5eead4" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="24" r="2.8" fill="#ffffff" />
    </>
  ),
  scheduler: (
    <>
      <circle cx="24" cy="24" r="18" fill="#ffffff" stroke="#d97706" strokeWidth="4.5" />
      <path d="M24 13v11l8 5" fill="none" stroke="#92400e" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 6a20 20 0 0 1 6 8" fill="none" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
      <polygon points="45,17 38,15 42,9" fill="#f59e0b" />
    </>
  ),
  location: (
    <>
      <polygon points="24,26 43,35 24,44 5,35" fill="#f9a8d4" />
      <polygon points="24,19 43,28 24,37 5,28" fill="#f472b6" />
      <path d="M24 3c6 0 10 4.2 10 9.4C34 19.4 24 27 24 27S14 19.4 14 12.4C14 7.2 18 3 24 3Z" fill="#db2777" />
      <circle cx="24" cy="12.5" r="4" fill="#ffffff" />
    </>
  ),
  fare: (
    <>
      <rect x="11" y="4" width="26" height="40" rx="4" fill="#065f46" />
      <rect x="16" y="9" width="16" height="8" rx="2" fill="#a7f3d0" />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <circle key={`${r}-${c}`} cx={18.5 + c * 5.5} cy={24 + r * 6.5} r="2.1" fill="#ffffff" />
      )))}
    </>
  ),
  config: (
    <>
      {gearTeeth("#7c3aed")}
      <circle cx="24" cy="24" r="10" fill="#7c3aed" />
      <circle cx="24" cy="24" r="4.6" fill="#ffffff" />
    </>
  ),
  trip: (
    <>
      <path d="M8 30l4.5-11A5 5 0 0 1 17 15.8h14A5 5 0 0 1 35.5 19L40 30" fill="#f59e0b" />
      <rect x="5" y="29" width="38" height="9" rx="3.5" fill="#d97706" />
      <path d="M15 29l3.4-8.6h11.2L33 29Z" fill="#bae6fd" />
      <circle cx="14" cy="39" r="4.6" fill="#1c1917" />
      <circle cx="34" cy="39" r="4.6" fill="#1c1917" />
      <circle cx="14" cy="39" r="1.9" fill="#e5e7eb" />
      <circle cx="34" cy="39" r="1.9" fill="#e5e7eb" />
    </>
  ),
  matching: (
    <>
      <circle cx="12" cy="12" r="6.5" fill="#0284c7" />
      <circle cx="36" cy="12" r="6.5" fill="#f59e0b" />
      <circle cx="24" cy="36" r="7.5" fill="#0f766e" />
      <path d="M17 16l4 13M31 16l-4 13M18.5 12h11" stroke="#57534e" strokeWidth="3.2" />
    </>
  ),
  tripdb: cyl("#db2777", "#f9a8d4"),

  rethinkdb: (
    <>
      <circle cx="24" cy="24" r="18" fill="#2e3a45" />
      <path d="M24 12a12 12 0 1 1-8.5 20.5" fill="none" stroke="#5eead4" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="24" cy="24" r="4" fill="#ffffff" />
    </>
  ),
  pouchdb: (
    <>
      <path d="M14 12h20l3 26a4 4 0 0 1-4 4.4H15A4 4 0 0 1 11 38Z" fill="#5a9e3d" />
      <path d="M14 12c3-5 17-5 20 0" fill="none" stroke="#3f7a2a" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="27" r="6" fill="#ffffff" fillOpacity="0.9" />
    </>
  ),
  firebird: (
    <>
      <path d="M24 4c3 9 13 13 13 25a13 13 0 0 1-26 0c0-7 4-11 7-16 1.6 3 3.4 4.6 6 5.4C22.6 13.6 23 8.6 24 4Z" fill="#e8590c" />
      <path d="M24 24c1.4 4.6 6 6.6 6 11.4a6 6 0 0 1-12 0c0-4.4 3-6.4 6-11.4Z" fill="#facc15" />
    </>
  ),
  infinispan: (
    <>
      <path d="M15 8a13 13 0 1 1-6 21" fill="none" stroke="#e11d48" strokeWidth="6" strokeLinecap="round" />
      <path d="M33 40a13 13 0 1 1 6-21" fill="none" stroke="#7c3aed" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  monetdb: cyl("#1d4ed8", "#93c5fd",
    <text x="24" y="34" fontSize="15" fontWeight="800" fill="#ffffff" textAnchor="middle">M</text>),
  druid: (
    <>
      <circle cx="24" cy="24" r="18" fill="#1c1917" />
      <path d="M24 10l4.4 9.6L39 21l-7.8 7 2 10.4L24 33.4l-9.2 5 2-10.4L9 21l10.6-1.4Z" fill="#f97316" />
    </>
  ),
  kudu: (
    <>
      <path d="M10 6c2 10 7 15 14 17C17 25 12 30 10 42" fill="none" stroke="#8a4b2a" strokeWidth="5" strokeLinecap="round" />
      <path d="M38 6c-2 10-7 15-14 17 7 2 12 7 14 19" fill="none" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  accumulo: (
    <>
      <rect x="7" y="7" width="34" height="34" rx="6" fill="#0e7490" />
      <path d="M15 34 24 14l9 20M18.6 27h10.8" fill="none" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  memgraph: (
    <>
      <path d="M13 35 24 13l11 22M18 24h12" fill="none" stroke="#7c3aed" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="13" cy="37" r="4.6" fill="#db2777" />
      <circle cx="35" cy="37" r="4.6" fill="#0284c7" />
      <circle cx="24" cy="11" r="4.6" fill="#f59e0b" />
    </>
  ),
  dgraph: (
    <>
      <circle cx="24" cy="24" r="17" fill="none" stroke="#e8590c" strokeWidth="6" />
      <path d="M24 7v34" stroke="#e8590c" strokeWidth="6" />
      <circle cx="24" cy="24" r="4" fill="#1c1917" />
    </>
  ),
  foundationdb: (
    <>
      <polygon points="24,5 42,16 24,27 6,16" fill="#2563eb" />
      <polygon points="6,25 24,36 42,25 42,33 24,44 6,33" fill="#1e40af" />
    </>
  ),
  ignite: (
    <>
      <path d="M24 4c2.4 8.4 12 12.6 12 24a12 12 0 0 1-24 0c0-6.4 3.4-10 6-14 1.8 3.4 3.8 5 6 5.6C22.8 14.6 23.4 9.4 24 4Z" fill="#dc2626" />
      <circle cx="24" cy="31" r="5" fill="#facc15" />
    </>
  ),
  perst: cyl("#7c2d12", "#fdba74",
    <text x="24" y="34" fontSize="15" fontWeight="800" fill="#ffffff" textAnchor="middle">P</text>),
  cosmosdb: (
    <>
      <circle cx="24" cy="24" r="9" fill="#0078d4" />
      <ellipse cx="24" cy="24" rx="20" ry="8" fill="none" stroke="#50e6ff" strokeWidth="3.4" transform="rotate(-24 24 24)" />
      <circle cx="40" cy="14" r="3.6" fill="#50e6ff" />
    </>
  ),
};

export const hasRealIcon = (name: string) => name in REAL;

/** Full-colour service icon for HTML (palette tiles, type tabs). */
export function RealIcon({ name, size = 30 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      {REAL[name] ?? REAL.service}
    </svg>
  );
}

/** Full-colour icon group in 48x48 space for the diagram canvas / export. */
export function RealIconGlyph({ name }: { name: string }) {
  return <g>{REAL[name] ?? REAL.service}</g>;
}

export const KIND_ICON: Record<string, string> = {
  client: "client",
  mobile: "mobile",
  browser: "browser",
  gateway: "gateway",
  loadbalancer: "loadbalancer",
  cdn: "cdn",
  dns: "dns",
  firewall: "firewall",
  service: "service",
  webserver: "webserver",
  container: "container",
  kubernetes: "kubernetes",
  cloud: "cloud",
  aws: "aws",
  azure: "azure",
  gcp: "gcp",
  database: "database",
  postgres: "postgres",
  mysql: "mysql",
  mongo: "mongo",
  nosql: "nosql",
  cache: "cache",
  bucket: "bucket",
  folder: "folder",
  search: "search",
  analytics: "analytics",
  kafka: "kafka",
  queue: "queue",
  eventbus: "eventbus",
  email: "email",
  notify: "notify",
  auth: "auth",
  oauth: "oauth",
  secrets: "secrets",
  vpn: "vpn",
  ratelimit: "ratelimit",
  external: "external",
  payment: "payment",
  entity: "table",
  class: "class",
  interface: "interface",
  abstract: "abstract",
  enum: "enum",
  actor: "actor",
  participant: "participant",
  note: "note",
  terminator: "terminator",
  process: "process",
  decision: "decision",
  io: "io",
  subprocess: "subprocess",
  document: "document",
  connector: "connector",
  boundary: "boundary",
  alt: "fragment",
  opt: "fragment",
  loop: "fragment",
  par: "fragment",
};
