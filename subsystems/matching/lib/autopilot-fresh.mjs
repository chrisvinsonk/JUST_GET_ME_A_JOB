/**
 * autopilot-fresh.mjs — the bounded "fresh watch" lane for Autopilot.
 *
 * This is a thin policy layer over the core scanner, not a second scanner:
 *  - selects only public, no-auth ATS/feed/sitemap providers for the fast lane;
 *  - keeps SearXNG discovery in a slower, day-scoped lane;
 *  - remembers the first URL we saw a lead at, so a later poll cannot stage it
 *    again as "new";
 *  - applies a per-lane interval and exponential backoff so repeated polling
 *    stays gentle on public endpoints.
 *
 * Every URL this helper emits is still a DISCOVERY LEAD. Liveness and employer
 * confirmation happen later, in the autopilot mode, before any evaluation.
 */

import { dump } from 'js-yaml';
import { normalizeJobUrl } from '../providers/_searxng-params.mjs';

export const FRESH_LEDGER_VERSION = 'careerops.autopilot.fresh@1';

/** Provider ids with public, unauthenticated board/feed reads. */
export const FAST_FRESH_PROVIDERS = Object.freeze([
  'ashby', 'dassault', 'germantechjobs', 'greenhouse', 'higheredjobs', 'homerun',
  'itjobs', 'jobbankca', 'jobindex', 'jobspresso', 'jobvite', 'kula', 'larajobs',
  'lever', 'nodesk', 'personio', 'pythonorg', 'rexx', 'sitemap', 'startup-jobs',
  'teamtailor', 'weworkremotely', 'workable', 'workday', 'wp-job-manager',
]);

/**
 * Known feeds are polled in minutes; a search index is a discovery fallback
 * and is polled in hours. Backoff only grows after a run with errors.
 */
export const FRESH_LANES = Object.freeze({
  ats: Object.freeze({ intervalMs: 15 * 60_000, backoffMs: 30 * 60_000, maxBackoffMs: 60 * 60_000 }),
  search: Object.freeze({ intervalMs: 4 * 60 * 60_000, backoffMs: 8 * 60 * 60_000, maxBackoffMs: 24 * 60 * 60_000 }),
});

const MAX_URLS = 2_000;
const MAX_LANES = Object.keys(FRESH_LANES).length;

/** @param {unknown} raw */
export function normalizeFreshUrl(raw) {
  return normalizeJobUrl(raw)?.url ?? null;
}

/** @returns {{ version: string, urls: Record<string, any>, sources: Record<string, any> }} */
export function initialFreshLedger() {
  return { version: FRESH_LEDGER_VERSION, urls: {}, sources: {} };
}

function boundedString(value, max = 300) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function finiteNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * A missing ledger is a fresh start; a malformed or foreign-version one is
 * never trusted with "already seen" decisions (that would silently drop new
 * leads). It starts fresh instead.
 * @param {string | null} text
 */
export function readFreshLedger(text) {
  const blank = initialFreshLedger();
  let parsed;
  try { parsed = text ? JSON.parse(text) : null; } catch { return blank; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return blank;
  if (parsed.version !== FRESH_LEDGER_VERSION) return blank;

  const urls = {};
  if (parsed.urls && typeof parsed.urls === 'object' && !Array.isArray(parsed.urls)) {
    const entries = Object.entries(parsed.urls)
      .filter(([key, value]) => Boolean(normalizeFreshUrl(key)) && value && typeof value === 'object' && !Array.isArray(value))
      .sort((a, b) => String(b[1].lastSeen ?? '').localeCompare(String(a[1].lastSeen ?? '')))
      .slice(0, MAX_URLS);
    for (const [rawKey, value] of entries) {
      const key = normalizeFreshUrl(rawKey);
      if (!key || urls[key]) continue;
      urls[key] = {
        url: key,
        firstSeen: boundedString(value.firstSeen, 40),
        lastSeen: boundedString(value.lastSeen, 40),
        source: boundedString(value.source, 60) || 'ats',
        confidence: boundedString(value.confidence, 30) || 'direct',
        lane: value.lane === 'search' ? 'search' : 'ats',
      };
    }
  }

  const sources = {};
  if (parsed.sources && typeof parsed.sources === 'object' && !Array.isArray(parsed.sources)) {
    for (const [lane, value] of Object.entries(parsed.sources)) {
      if (!(lane in FRESH_LANES) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      sources[lane] = {
        lastRunAt: boundedString(value.lastRunAt, 40),
        nextDueAt: boundedString(value.nextDueAt, 40),
        failures: Math.max(0, Math.floor(finiteNumber(value.failures))),
        intervalMs: Math.max(0, Math.floor(finiteNumber(value.intervalMs))),
      };
    }
  }
  return { version: FRESH_LEDGER_VERSION, urls, sources };
}

/** @param {ReturnType<typeof initialFreshLedger>} ledger */
export function serializeFreshLedger(ledger) {
  return `${JSON.stringify(ledger, null, 2)}\n`;
}

/**
 * Read the scanner's own `note:` cell by normalized URL. Used only to label a
 * lead's provenance; it never becomes a factual claim about the candidate.
 * @param {string | null} text
 */
export function notesByUrl(text) {
  const notes = new Map();
  if (typeof text !== 'string' || !text.trim()) return notes;
  for (const line of text.split(/\r?\n/)) {
    if (!/^-\s+\[\s\]\s+/.test(line)) continue;
    const cells = line.replace(/^-\s+\[\s\]\s+/, '').split(/\s\|\s/).map((cell) => cell.trim());
    const key = normalizeFreshUrl(cells[0]);
    if (!key || notes.has(key)) continue;
    const note = cells.find((cell) => /^note:/i.test(cell))?.replace(/^note:\s*/i, '').trim() ?? '';
    notes.set(key, note);
  }
  return notes;
}

/**
 * Source is discovery provenance, not a score. SearXNG remains a lead; a
 * direct ATS board is only "direct" for discovery and still needs liveness and
 * employer confirmation before evaluation.
 */
export function freshRowMeta(row, notes) {
  const key = normalizeFreshUrl(row?.url);
  const note = key && notes instanceof Map ? (notes.get(key) ?? '') : '';
  if (/source:\s*searxng/i.test(note)) {
    return { source: 'searxng', confidence: 'lead', lane: 'search' };
  }
  const named = note.match(/source:\s*([a-z0-9._-]+)/i);
  if (named) {
    return { source: named[1].toLowerCase(), confidence: 'feed', lane: 'ats' };
  }
  if (/aggregator:/i.test(note)) {
    return { source: 'aggregator', confidence: 'lead', lane: 'ats' };
  }
  return { source: 'ats', confidence: 'direct', lane: 'ats' };
}

/**
 * @param {ReturnType<typeof readFreshLedger>} ledger
 * @param {'ats' | 'search'} lane
 * @param {string} now ISO timestamp
 */
export function freshLaneState(ledger, lane, now) {
  const config = FRESH_LANES[lane];
  if (!config) throw new Error(`unknown fresh lane: ${lane}`);
  const state = ledger.sources?.[lane] ?? {};
  const failures = Math.max(0, Math.floor(finiteNumber(state.failures)));
  const intervalMs = failures > 0
    ? Math.min(config.maxBackoffMs, config.backoffMs * (2 ** Math.min(failures - 1, 16)))
    : config.intervalMs;
  const nextDueAt = typeof state.nextDueAt === 'string' && !Number.isNaN(Date.parse(state.nextDueAt))
    ? state.nextDueAt
    : null;
  const due = !nextDueAt || Date.parse(nextDueAt) <= Date.parse(now);
  return {
    lane,
    due,
    failures,
    intervalMs,
    nextDueAt,
    lastRunAt: typeof state.lastRunAt === 'string' ? state.lastRunAt : null,
  };
}

/** @param {ReturnType<typeof readFreshLedger>} ledger @param {string} now */
export function freshLanePlan(ledger, now) {
  const plan = {};
  for (const lane of Object.keys(FRESH_LANES)) plan[lane] = freshLaneState(ledger, lane, now);
  return plan;
}

/**
 * Bump the lanes that actually ran. An errored run waits longer; a clean run
 * returns to its normal interval. Never shortens a wait because of an error.
 */
export function markFreshLanes(ledger, lanes, { errors = [], now }) {
  const next = {
    ...ledger,
    sources: { ...(ledger.sources ?? {}) },
  };
  const ran = Array.isArray(lanes) ? lanes.filter((lane) => lane in FRESH_LANES).slice(0, MAX_LANES) : [];
  const failed = (Array.isArray(errors) ? errors : []).length > 0;
  for (const lane of ran) {
    const before = next.sources[lane] ?? {};
    const failures = failed ? Math.max(1, Math.floor(finiteNumber(before.failures)) + 1) : 0;
    const config = FRESH_LANES[lane];
    const intervalMs = failures > 0
      ? Math.min(config.maxBackoffMs, config.backoffMs * (2 ** Math.min(failures - 1, 16)))
      : config.intervalMs;
    next.sources[lane] = {
      lastRunAt: now,
      nextDueAt: new Date(Date.parse(now) + intervalMs).toISOString(),
      failures,
      intervalMs,
    };
  }
  return next;
}

/**
 * First-seen dedupe. A URL already in the ledger is a repeat, even if the
 * scanner wrote it again with a different title or a second source.
 */
export function filterFreshStaged(staged, ledger, notes, now) {
  const seen = ledger?.urls ?? {};
  const fresh = [];
  const repeats = [];
  for (const row of Array.isArray(staged) ? staged : []) {
    const key = normalizeFreshUrl(row?.url);
    if (!key) continue;
    const prior = seen[key];
    if (prior) {
      repeats.push({ ...row, source: prior.source, confidence: prior.confidence, lane: prior.lane, firstSeen: prior.firstSeen });
      continue;
    }
    const meta = freshRowMeta(row, notes);
    fresh.push({ ...row, ...meta, firstSeen: now });
  }
  return { fresh, repeats };
}

/** Persist first-seen facts and the next due time for the lanes that ran. */
export function updateFreshLedger(ledger, { fresh = [], lanes = [], errors = [], now }) {
  let next = {
    ...ledger,
    urls: { ...(ledger.urls ?? {}) },
  };
  for (const row of Array.isArray(fresh) ? fresh : []) {
    const key = normalizeFreshUrl(row?.url);
    if (!key || next.urls[key]) continue;
    next.urls[key] = {
      url: key,
      firstSeen: boundedString(row.firstSeen, 40) || now,
      lastSeen: now,
      source: boundedString(row.source, 60) || 'ats',
      confidence: boundedString(row.confidence, 30) || 'direct',
      lane: row.lane === 'search' ? 'search' : 'ats',
    };
  }
  const entries = Object.entries(next.urls)
    .sort((a, b) => String(b[1].lastSeen ?? '').localeCompare(String(a[1].lastSeen ?? '')))
    .slice(0, MAX_URLS);
  next.urls = Object.fromEntries(entries);
  next = markFreshLanes(next, lanes, { errors, now });
  return next;
}

/**
 * Pick only public, no-auth providers. `resolveId` is supplied by the CLI from
 * the core provider registry; this helper never guesses a provider from a URL.
 */
export function selectFreshEntries(doc, resolveId) {
  const tracked = Array.isArray(doc?.tracked_companies) ? doc.tracked_companies : [];
  const boards = Array.isArray(doc?.job_boards) ? doc.job_boards : [];
  const ats = new Set();
  const search = new Set();

  const classify = (entry) => {
    if (!entry || typeof entry !== 'object' || entry.enabled === false) return null;
    try { return resolveId(entry); } catch { return null; }
  };
  for (const entry of [...tracked, ...boards]) {
    const id = classify(entry);
    if (FAST_FRESH_PROVIDERS.includes(id)) ats.add(entry);
    else if (id === 'searxng') search.add(entry);
  }
  return {
    ats,
    search,
    counts: { ats: ats.size, search: search.size },
  };
}

/**
 * Build a temporary portals document containing only the lanes that are due.
 * Writes no user file: the CLI passes this path through CAREER_OPS_PORTALS for
 * one child scan and then removes the temp directory.
 */
export function freshPortalsDocument(doc, selection, lanes) {
  const keep = new Set();
  if (lanes.includes('ats')) for (const entry of selection.ats) keep.add(entry);
  if (lanes.includes('search')) for (const entry of selection.search) keep.add(entry);
  const out = { ...(doc && typeof doc === 'object' && !Array.isArray(doc) ? doc : {}) };
  out.tracked_companies = (Array.isArray(doc?.tracked_companies) ? doc.tracked_companies : []).filter((e) => keep.has(e));
  out.job_boards = (Array.isArray(doc?.job_boards) ? doc.job_boards : []).filter((e) => keep.has(e));
  return dump(out, { noRefs: true, lineWidth: -1 });
}

/** A receipt-level summary the web can show without recomputing any count. */
export function buildFreshSummary({ lanes, plans = {}, firstSeen = 0, repeats = 0, skipped = false }) {
  const sources = {};
  for (const lane of Array.isArray(lanes) ? lanes : []) {
    const p = plans[lane] ?? freshLaneState(initialFreshLedger(), lane, new Date().toISOString());
    sources[lane] = {
      intervalMs: p.intervalMs,
      nextDueAt: p.nextDueAt,
      failures: p.failures,
    };
  }
  return {
    enabled: true,
    days: 1,
    lanes: Array.isArray(lanes) ? lanes.slice(0, MAX_LANES) : [],
    skipped: Boolean(skipped),
    firstSeen: Math.max(0, Math.floor(finiteNumber(firstSeen))),
    repeats: Math.max(0, Math.floor(finiteNumber(repeats))),
    sources,
    note: 'Fresh discovery only. Liveness and employer confirmation are still required before evaluation; no application was submitted.',
  };
}
