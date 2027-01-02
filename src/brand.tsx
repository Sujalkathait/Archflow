// ArchFlow brand identity — one source of truth for the logo mark,
// wordmark tagline and version, used by the dashboard, editor, loading
// state, exports and the video title card.
//
// The mark: a bold "A" (architecture) on a flat teal tile, crossed by an
// orange motion arrow (the flow) with node ports where the arrow meets
// the legs and a packet dot travelling through the middle. Flat colours
// only — no gradients, no glow — and it stays readable at 16px.
// Source asset files live in ./assets (logo.svg, logo-dark.svg,
// favicon.svg, favicon-16/32-png.ts, apple-touch-icon-png.ts,
// logo-mark-512-png.ts — PNG/font binaries stored as base64 data-URI
// text modules so the repo stays UTF-8) so the standalone zip ships them too.

import faviconSvgUrl from "./assets/favicon.svg";
import favicon16Url from "./assets/favicon-16-png";
import favicon32Url from "./assets/favicon-32-png";
import appleTouchIconUrl from "./assets/apple-touch-icon-png";
import logoSvgUrl from "./assets/logo.svg";
import logoDarkSvgUrl from "./assets/logo-dark.svg";
import logoMark512Url from "./assets/logo-mark-512-png";

export const ARCHFLOW_NAME = "ArchFlow";
export const ARCHFLOW_TAGLINE = "Design systems. Draw the flow.";
export const ARCHFLOW_VERSION = "1.5.0";

export const brandAssets = {
  faviconSvg: faviconSvgUrl,
  favicon16: favicon16Url,
  favicon32: favicon32Url,
  appleTouchIcon: appleTouchIconUrl,
  logoSvg: logoSvgUrl,
  logoDarkSvg: logoDarkSvgUrl,
  logoMark512: logoMark512Url,
};

export const BRAND = {
  teal: "#0f766e",
  tealBright: "#2dd4bf",
  flow: "#f97316",
  ink: "#171b21",
  paper: "#ffffff",
} as const;

/** Inner geometry of the mark in a 64×64 design space (tile optional). */
function markShapes(tile: boolean, aColor: string, portFill: string) {
  return (
    <>
      {tile && <rect width="64" height="64" rx="14" fill={BRAND.teal} />}
      <path d="M20 50 L32 15 L44 50" fill="none" stroke={aColor}
        strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 39 H46" fill="none" stroke={BRAND.flow}
        strokeWidth="5" strokeLinecap="round" />
      <path d="M40.5 33 L48.5 39 L40.5 45" fill="none" stroke={BRAND.flow}
        strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.8" cy="39" r="2.7" fill={portFill} stroke={aColor} strokeWidth="1.7" />
      <circle cx="40.2" cy="39" r="2.7" fill={portFill} stroke={aColor} strokeWidth="1.7" />
      <circle cx="32" cy="39" r="3" fill={tile ? BRAND.paper : aColor} />
    </>
  );
}

/**
 * The ArchFlow logo mark. `tile` (default) is the teal app-icon tile that
 * works on light and dark; `plain` drops the tile for headers/exports,
 * with the "A" in teal on light surfaces and bright teal on dark ones.
 */
export function ArchFlowLogo({
  size = 40,
  variant = "tile",
  dark = false,
  className,
  title,
}: {
  size?: number;
  variant?: "tile" | "plain";
  dark?: boolean;
  className?: string;
  /** Accessible name; omit for decorative use next to the wordmark. */
  title?: string;
}) {
  const tile = variant === "tile";
  const aColor = tile ? BRAND.paper : dark ? BRAND.tealBright : BRAND.teal;
  const portFill = tile ? BRAND.teal : dark ? "#11161d" : BRAND.paper;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className}
      role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      style={{ flexShrink: 0, display: "block" }}>
      {title && <title>{title}</title>}
      {markShapes(tile, aColor, portFill)}
    </svg>
  );
}

/** Logo mark + "ArchFlow" wordmark, optionally with the tagline under it. */
export function ArchFlowLockup({
  size = 40,
  dark = false,
  tagline = false,
  variant = "tile",
}: {
  size?: number;
  dark?: boolean;
  tagline?: boolean;
  variant?: "tile" | "plain";
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <ArchFlowLogo size={size} variant={variant} dark={dark} />
      <span className="min-w-0">
        <span className="block truncate font-extrabold leading-tight tracking-tight"
          style={{ fontSize: Math.max(15, size * 0.46) }}>
          {ARCHFLOW_NAME}
        </span>
        {tagline && (
          <span className="block truncate text-xs font-medium text-[var(--dim)]">
            {ARCHFLOW_TAGLINE}
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * The mark as a standalone SVG group string, for embedding in exported
 * diagram SVGs (which then rasterise into PNG/PDF/video frames).
 */
export function archFlowLogoSvgGroup(x: number, y: number, size: number): string {
  const s = size / 64;
  return `<g transform="translate(${x},${y}) scale(${s})">`
    + `<rect width="64" height="64" rx="14" fill="${BRAND.teal}"/>`
    + `<path d="M20 50 L32 15 L44 50" fill="none" stroke="#ffffff" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M14 39 H46" fill="none" stroke="${BRAND.flow}" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M40.5 33 L48.5 39 L40.5 45" fill="none" stroke="${BRAND.flow}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<circle cx="23.8" cy="39" r="2.7" fill="${BRAND.teal}" stroke="#ffffff" stroke-width="1.7"/>`
    + `<circle cx="40.2" cy="39" r="2.7" fill="${BRAND.teal}" stroke="#ffffff" stroke-width="1.7"/>`
    + `<circle cx="32" cy="39" r="3" fill="#ffffff"/></g>`;
}

/** Draw the mark on a 2D canvas (Save Video title card). */
export function drawArchFlowLogo(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
) {
  const s = size / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Tile
  ctx.beginPath();
  ctx.roundRect(0, 0, 64, 64, 14);
  ctx.fillStyle = BRAND.teal;
  ctx.fill();
  // "A"
  ctx.beginPath();
  ctx.moveTo(20, 50); ctx.lineTo(32, 15); ctx.lineTo(44, 50);
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = 7.5;
  ctx.stroke();
  // Flow arrow (crossbar)
  ctx.beginPath();
  ctx.moveTo(14, 39); ctx.lineTo(46, 39);
  ctx.moveTo(40.5, 33); ctx.lineTo(48.5, 39); ctx.lineTo(40.5, 45);
  ctx.strokeStyle = BRAND.flow;
  ctx.lineWidth = 5;
  ctx.stroke();
  // Node ports + packet
  for (const cx of [23.8, 40.2]) {
    ctx.beginPath();
    ctx.arc(cx, 39, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = BRAND.teal;
    ctx.fill();
    ctx.strokeStyle = BRAND.paper;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(32, 39, 3, 0, Math.PI * 2);
  ctx.fillStyle = BRAND.paper;
  ctx.fill();
  ctx.restore();
}

/**
 * Point the document favicon links at the bundled brand assets. The
 * static links in index.html cover first paint / the standalone zip;
 * this guarantees the served Space resolves them under its asset route.
 */
export function installBrandIcons() {
  const set = (rel: string, href: string, attrs: Record<string, string>) => {
    let link = document.head.querySelector<HTMLLinkElement>(
      `link[rel="${rel}"][data-archflow-brand="${attrs["data-archflow-brand"]}"]`,
    );
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
    for (const [k, v] of Object.entries(attrs)) link.setAttribute(k, v);
  };
  set("icon", brandAssets.faviconSvg, {
    type: "image/svg+xml", "data-archflow-brand": "svg",
  });
  set("icon", brandAssets.favicon32, {
    type: "image/png", sizes: "32x32", "data-archflow-brand": "png32",
  });
  set("icon", brandAssets.favicon16, {
    type: "image/png", sizes: "16x16", "data-archflow-brand": "png16",
  });
  set("apple-touch-icon", brandAssets.appleTouchIcon, {
    sizes: "180x180", "data-archflow-brand": "apple",
  });
  document.title = `${ARCHFLOW_NAME} — ${ARCHFLOW_TAGLINE}`;
  // Social-preview image: point at the bundled apple-touch icon (the
  // static meta in index.html names the source asset for the zip).
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    document.head.querySelector(selector)?.setAttribute("content", brandAssets.appleTouchIcon);
  }
}
