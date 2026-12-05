// just get me a job — pure validation for appearance settings (config/ui-appearance.json).
// Mirrors Career-Ops appearance-schema.mjs: the browser and the API route share it.
// Untrusted JSON in, safe values out. Never throws.

export const ROLE_IDS = ["ui", "heading", "preview", "previewHeading", "code"];
export const WIDTHS = ["small", "medium", "full"];
export const DEFAULT_APPEARANCE = { fonts: {}, uiSize: 100, previewSize: 100, width: "small" };

// System font names go into a quoted CSS string, so only plain name chars allowed.
const FAMILY_RE = /^[\w .,&'()+_-]{1,80}$/;
const DATA_URL_RE = /^data:[\w/.+-]{0,60};base64,[A-Za-z0-9+/=]+$/;

// One uploaded font as a data URL (about 3 MB of font file), and the whole saved file.
export const MAX_FONT_DATA = 4 * 1024 * 1024;
export const MAX_APPEARANCE_BYTES = 24 * 1024 * 1024;

const num = (v: unknown, min: number, max: number, dflt: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : dflt;

/** Coerce untrusted JSON into a safe Appearance. Never throws. */
export function normalizeAppearance(raw: unknown) {
  const out = { fonts: {}, uiSize: 100, previewSize: 100, width: "small" };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  out.uiSize = num(r.uiSize, 80, 140, 100);
  out.previewSize = num(r.previewSize, 80, 160, 100);
  out.width = WIDTHS.includes(r.width as string) ? (r.width as string) : "small";
  const fonts = r.fonts && typeof r.fonts === "object" ? (r.fonts as Record<string, unknown>) : {};
  for (const id of ROLE_IDS) {
    const f = fonts[id];
    if (!f || typeof f !== "object") continue;
    const fc = f as Record<string, unknown>;
    if (
      fc.kind === "system" &&
      typeof fc.family === "string" &&
      FAMILY_RE.test(fc.family)
    ) {
      out.fonts[id] = { kind: "system", family: fc.family };
    } else if (
      fc.kind === "upload" &&
      typeof fc.data === "string" &&
      fc.data.length <= MAX_FONT_DATA &&
      DATA_URL_RE.test(fc.data)
    ) {
      out.fonts[id] = { kind: "upload", family: `UserFont-${id}`, data: fc.data as string };
    }
  }
  return out;
}
