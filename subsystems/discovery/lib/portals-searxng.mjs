import { isDeepStrictEqual } from "node:util";
import * as yaml from "js-yaml";

export { PortalsConfigError } from "./portals-config.mjs";

/**
 * Read/edit the local SearXNG discovery settings in portals.yml.
 *
 * The scanner already owns query execution; this module only exposes the
 * user-layer knobs the web settings page can safely change: the instance URL,
 * time range, and each explicit `provider: searxng` stream's enabled flag,
 * query and site filters. Text edits preserve the surrounding comments; a
 * parsed-document fallback keeps a future shape from silently losing a save.
 */

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/**
 * @typedef {{ name: string, enabled: boolean, query: string, siteFilters: string[], maxPages: number, notes: string }} SearxngStream
 * @typedef {{ baseUrl: string, timeRange: string, allowedHosts: string[], streams: SearxngStream[] }} SearxngConfig
 */

const isTopLevelKey = (line) => /^[^\s#-]/.test(line);
const indentOf = (line) => line.length - line.trimStart().length;
const scalar = (v) => JSON.stringify(String(v));

/** @param {unknown} value @returns {string[]} */
function stringList(value) {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (!Array.isArray(value)) return [];
  return value.filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim());
}

/** @param {Record<string, unknown>} doc */
export function searxngConfig(doc) {
  const global = isObject(doc?.searxng) ? doc.searxng : {};
  const boards = Array.isArray(doc?.job_boards) ? doc.job_boards : [];
  const streams = [];
  for (const entry of boards) {
    if (!isObject(entry) || entry.provider !== "searxng") continue;
    if (typeof entry.name !== "string" || !entry.name.trim()) continue;
    const cfg = isObject(entry.searxng) ? entry.searxng : {};
    streams.push({
      name: entry.name.trim(),
      enabled: entry.enabled !== false,
      query: typeof cfg.searxng_query === "string" ? cfg.searxng_query : "",
      siteFilters: stringList(cfg.site_filters),
      maxPages: Number(entry.max_pages) || 3,
      notes: typeof entry.notes === "string" ? entry.notes : "",
    });
  }
  return {
    baseUrl: typeof global.base_url === "string" ? global.base_url : "http://127.0.0.1:8888",
    timeRange: typeof global.time_range === "string" ? global.time_range : "week",
    allowedHosts: stringList(global.allowed_hosts),
    streams,
  };
}

/**
 * Validate and clamp a UI save. Only loopback endpoints are accepted unless
 * the existing portals.yml already allowlists a private host.
 * @param {unknown} body
 * @param {ReturnType<typeof searxngConfig>} current
 */
export function parseSearxngUpdate(body, current) {
  if (!isObject(body)) throw new Error("bad json");
  if (body.confirm !== true) throw new Error("confirm required");

  const allowed = new Set(
    stringList(Array.isArray(body.allowedHosts) ? body.allowedHosts : current.allowedHosts)
      .map((h) => h.toLowerCase()),
  );
  let baseUrl = current.baseUrl;
  if (body.baseUrl !== undefined) {
    if (typeof body.baseUrl !== "string") throw new Error("baseUrl must be a string");
    let url;
    try {
      url = new URL(body.baseUrl.trim());
    } catch {
      throw new Error("baseUrl must be an absolute URL");
    }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      throw new Error("baseUrl must be a plain http(s) URL without credentials");
    }
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!["localhost", "127.0.0.1", "::1"].includes(host) && !allowed.has(host)) {
      throw new Error("baseUrl host must be loopback or in the existing allowlist");
    }
    baseUrl = url.origin;
  }

  const byName = new Map(current.streams.map((s) => [s.name, s]));
  const streams = [];
  if (body.streams !== undefined) {
    if (!Array.isArray(body.streams)) throw new Error("streams must be an array");
    for (const raw of body.streams) {
      if (!isObject(raw) || typeof raw.name !== "string") throw new Error("bad stream");
      const name = raw.name.trim();
      const existing = byName.get(name);
      if (!existing) throw new Error(`unknown stream: ${name}`);
      if (raw.enabled !== undefined && typeof raw.enabled !== "boolean") {
        throw new Error(`enabled must be a boolean for ${name}`);
      }
      let query = existing.query;
      if (raw.query !== undefined) {
        if (typeof raw.query !== "string") throw new Error(`query must be a string for ${name}`);
        query = raw.query.replace(/[\r\n\u0000-\u001f]/g, " ").trim().slice(0, 300);
      }
      let siteFilters = existing.siteFilters;
      if (raw.siteFilters !== undefined) {
        if (!Array.isArray(raw.siteFilters)) throw new Error(`siteFilters must be an array for ${name}`);
        siteFilters = raw.siteFilters
          .filter((v) => typeof v === "string")
          .map((v) => v.replace(/[\r\n\u0000-\u001f]/g, " ").trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 12);
      }
      const next = { name, enabled: raw.enabled ?? existing.enabled, query, siteFilters };
      // The UI posts every visible stream; write only the ones that actually
      // changed so untouched streams keep their original YAML shape.
      const queryChanged = next.query !== existing.query;
      const filtersChanged = !isDeepStrictEqual(next.siteFilters, existing.siteFilters);
      if (next.enabled !== existing.enabled || queryChanged || filtersChanged) {
        streams.push({ ...next, queryChanged, filtersChanged });
      }
    }
  }
  return { baseUrl, streams };
}

/** @param {Record<string, unknown>} doc @param {ReturnType<typeof parseSearxngUpdate>} patch */
export function mergeSearxngConfig(doc, patch) {
  const merged = JSON.parse(JSON.stringify(doc));
  if (!isObject(merged.searxng)) merged.searxng = {};
  merged.searxng.base_url = patch.baseUrl;
  for (const change of patch.streams) {
    const entry = (Array.isArray(merged.job_boards) ? merged.job_boards : [])
      .find((e) => isObject(e) && e.name === change.name && e.provider === "searxng");
    if (!entry) continue;
    entry.enabled = change.enabled;
    if (change.queryChanged || change.filtersChanged) {
      if (!isObject(entry.searxng)) entry.searxng = {};
      if (change.queryChanged) entry.searxng.searxng_query = change.query;
      if (change.filtersChanged) entry.searxng.site_filters = change.siteFilters;
    }
  }
  return merged;
}

/** @param {string[]} lines @param {number} from @param {number} to */
function blockEnd(lines, from, to) {
  let end = from + 1;
  while (end < to) {
    const line = lines[end];
    if (isTopLevelKey(line)) break;
    // A sibling list item closes this entry even though it is indented.
    if (indentOf(line) === 2 && line.trimStart().startsWith("- ")) break;
    end += 1;
  }
  return end;
}

/** @param {string[]} lines @param {number} from @param {number} to @param {string} key */
function findKey(lines, from, to, key) {
  return lines.findIndex((line, i) => i >= from && i < to && new RegExp(`^\\s{2,6}${key}:(?:\\s|$)`).test(line));
}

/** @param {string[]} lines @param {number} at @param {number} indent @param {string} key @param {string} value */
function replaceScalar(lines, at, indent, key, value) {
  lines[at] = `${" ".repeat(indent)}${key}: ${scalar(value)}`;
}

/**
 * portals.yml text with only the SearXNG knobs replaced. Returns null when the
 * line edit cannot be applied or would change anything outside those knobs.
 * @param {string} source
 * @param {ReturnType<typeof parseSearxngUpdate>} patch
 */
export function patchSearxngConfigText(source, patch) {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  const globalAt = lines.findIndex((l) => /^searxng:\s*(#.*)?$/.test(l));
  if (globalAt < 0) return null;
  const globalEnd = blockEnd(lines, globalAt, lines.length);
  const baseAt = findKey(lines, globalAt + 1, globalEnd, "base_url");
  if (baseAt < 0) return null;
  replaceScalar(lines, baseAt, indentOf(lines[baseAt]), "base_url", patch.baseUrl);

  for (const change of patch.streams) {
    const start = lines.findIndex((line, i) => {
      const m = line.match(/^  - name:\s*(.*)$/);
      if (!m) return false;
      const raw = m[1].trim();
      let name = raw;
      try { name = JSON.parse(raw); } catch { /* unquoted YAML scalar */ }
      return name === change.name;
    });
    if (start < 0) return null;
    const end = blockEnd(lines, start + 1, lines.length);
    const enabledAt = findKey(lines, start + 1, end, "enabled");
    if (enabledAt < 0) return null;
    lines[enabledAt] = `${" ".repeat(indentOf(lines[enabledAt]))}enabled: ${change.enabled}`;

    const cfgAt = findKey(lines, start + 1, end, "searxng");
    if (cfgAt < 0) return null;
    const childIndent = indentOf(lines[cfgAt]) + 2;

    // Re-find the block after each insertion so a stream that did not previously
    // carry `searxng_query` or `site_filters` still gets a comment-preserving edit.
    const setQuery = () => {
      const cfgEnd = blockEnd(lines, cfgAt + 1, lines.length);
      const at = findKey(lines, cfgAt + 1, cfgEnd, "searxng_query");
      if (at >= 0) replaceScalar(lines, at, indentOf(lines[at]), "searxng_query", change.query);
      else lines.splice(cfgAt + 1, 0, `${" ".repeat(childIndent)}searxng_query: ${scalar(change.query)}`);
    };
    const setFilters = () => {
      const cfgEnd = blockEnd(lines, cfgAt + 1, lines.length);
      const at = findKey(lines, cfgAt + 1, cfgEnd, "site_filters");
      const replacement = change.siteFilters.length
        ? [`${" ".repeat(childIndent)}site_filters:`, ...change.siteFilters.map((v) => `${" ".repeat(childIndent + 2)}- ${scalar(v)}`)]
        : [`${" ".repeat(childIndent)}site_filters: []`];
      if (at < 0) {
        lines.splice(cfgAt + 1, 0, ...replacement);
        return;
      }
      let last = at;
      for (let i = at + 1; i < cfgEnd; i += 1) {
        if (lines[i].trim() === "" || lines[i].trimStart().startsWith("#")) continue;
        if (indentOf(lines[i]) <= indentOf(lines[at])) break;
        last = i;
      }
      lines.splice(at, last - at + 1, ...replacement);
    };
    if (change.queryChanged) setQuery();
    if (change.filtersChanged) setFilters();
  }

  const text = lines.join(eol);
  const parsed = yaml.load(text);
  const expected = mergeSearxngConfig(/** @type {Record<string, unknown>} */ (yaml.load(source)), patch);
  return isDeepStrictEqual(parsed, expected) ? text : null;
}
