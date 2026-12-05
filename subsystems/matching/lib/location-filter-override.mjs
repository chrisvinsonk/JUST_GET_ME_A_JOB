/**
 * location-filter-override.mjs — one scope for one run, shared by the CLI and
 * the search provider.
 *
 * portals.yml holds the standing location policy. Autopilot needs something
 * narrower: when Chris asks for Mumbai, a run must not quietly keep the saved
 * `India` / `Remote` / `Anywhere` entries and stage those too. A per-run override
 * replaces the allow-list in the scan gate AND the location terms SearXNG builds
 * its queries from. Both halves read this module so they cannot disagree.
 *
 * This is a pure helper: it reads no files and writes nothing.
 */

const MAX_LOCATIONS = 12;
const MAX_LOCATION_LENGTH = 80;

/**
 * Parse a comma/semicolon/newline-separated location list. Returns null when
 * nothing usable was supplied, so callers can distinguish "no override" from
 * an empty list. Throws on unusable input instead of silently widening.
 * @param {unknown} raw
 * @returns {string[] | null}
 */
export function parseLocationOverride(raw) {
  if (raw === undefined || raw === null) return null;
  if (Array.isArray(raw)) {
    return normalize(raw.filter((v) => typeof v === 'string'));
  }
  if (typeof raw !== 'string') {
    throw new Error('location filter must be a comma-separated list of places');
  }
  if (!raw.trim()) return null;
  return normalize(raw.split(/[,\n;]+/));
}

/** @param {string[]} values */
function normalize(values) {
  const out = [];
  for (const value of values) {
    const place = String(value ?? '').trim().replace(/\s+/g, ' ');
    if (!place) continue;
    if (place.length > MAX_LOCATION_LENGTH) {
      throw new Error(`location filter entry is too long (${MAX_LOCATION_LENGTH} characters max)`);
    }
    // A location is a place, not a search operator. Rejecting these here keeps
    // a typo from turning the query into `site:…` or `-Mumbai`.
    if (/^(?:-|site:|inurl:|allinurl:)/i.test(place)) {
      throw new Error(`location filter entry is not a place: ${place}`);
    }
    if (!out.some((existing) => existing.toLowerCase() === place.toLowerCase())) out.push(place);
  }
  if (out.length === 0) return null;
  if (out.length > MAX_LOCATIONS) {
    throw new Error(`location filter accepts at most ${MAX_LOCATIONS} places`);
  }
  return out;
}

/**
 * Apply an override to the parsed portals.yml filter. The override is strict:
 * Mumbai means Mumbai. Saved broad entries, `always_allow` and the remote-title
 * fallback are removed for this run; explicit blocks stay (they can only make
 * the scope narrower).
 * @param {object | null | undefined} config
 * @param {string[] | null} locations
 * @returns {object}
 */
export function applyLocationOverride(config, locations) {
  const base = config && typeof config === 'object' && !Array.isArray(config) ? config : {};
  if (!locations || locations.length === 0) return base;
  return {
    ...base,
    location_filter: {
      ...(base.location_filter && typeof base.location_filter === 'object' && !Array.isArray(base.location_filter)
        ? base.location_filter
        : {}),
      allow: [...locations],
      always_allow: [],
      strict: true,
      remote_title_fallback: false,
    },
  };
}

/** Serialize for an argv value or an env override; never logged with secrets. */
export function formatLocationOverride(locations) {
  return Array.isArray(locations) && locations.length ? locations.join(', ') : '';
}
