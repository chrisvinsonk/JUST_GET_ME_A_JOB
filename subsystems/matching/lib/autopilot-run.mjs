/**
 * Pure helpers for the Autopilot discovery→staging run.
 *
 * Autopilot never submits and never guesses: these helpers only (a) read the
 * pipeline rows scan.mjs wrote, (b) diff them across a run, (c) summarise the
 * scan receipt the core already emitted, and (d) maintain a bounded run ledger.
 * Keeping this logic here means `node --test` can assert it without spawning a
 * scan or touching a user's files.
 */

const CHECKED = /^-\s+\[[ xX]\]\s+/;
const UNCHECKED = /^-\s+\[\s\]\s+/;

// scan.mjs emits two honest progress streams on stderr:
//   `[HH:MM:SS] scan: N/M sources done`  (progressTicker, every 25 sources)
//   `[HH:MM:SS] scan: N/M JDs read`      (JD verification pass)
// Plus its summary block on stdout. The web view must not invent a percentage:
// every number it shows is parsed from one of these lines.
const PROGRESS_LINE = /^\[\d{2}:\d{2}:\d{2}\]\s+scan:\s+(\d+)\/(\d+)\s+(.+)$/;
const SUMMARY_LINES = [
  ["companies", /^Companies scanned:\s+(\d+)/],
  ["jobsFound", /^Total jobs found:\s+(\d+)/],
  ["duplicates", /^Duplicates:\s+(\d+)\s+skipped/],
  ["added", /^New offers added:\s+(\d+)/],
];
const FILTER_LINE = /^Filtered by (.+?):\s+(\d+)\s+removed/;
const SECRET_ASSIGNMENT = /\b(token|api[_-]?key|secret|password|key)=([^\s&,;]+)/gi;
const MAX_LOG_LINES = 200;
const FRESH_NOTE = 'Fresh discovery only. Liveness and employer confirmation are still required before evaluation; no application was submitted.';

/** Normalise the CLI's fresh-lane summary for both live state and the ledger. */
function freshSummary(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const f = /** @type {Record<string, any>} */ (value);
  const n = (v) => (Number.isFinite(v) ? v : 0);
  const sources = {};
  if (f.sources && typeof f.sources === 'object' && !Array.isArray(f.sources)) {
    for (const [lane, p] of Object.entries(f.sources).slice(0, 2)) {
      if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
      sources[lane.slice(0, 20)] = {
        intervalMs: n(p.intervalMs),
        nextDueAt: typeof p.nextDueAt === 'string' ? p.nextDueAt.slice(0, 40) : null,
        failures: Math.max(0, Math.floor(n(p.failures))),
      };
    }
  }
  return {
    enabled: f.enabled === true,
    days: n(f.days) || 1,
    lanes: Array.isArray(f.lanes) ? f.lanes.filter((v) => typeof v === 'string').slice(0, 2) : [],
    skipped: f.skipped === true,
    firstSeen: Math.max(0, Math.floor(n(f.firstSeen))),
    repeats: Math.max(0, Math.floor(n(f.repeats))),
    sources,
    note: typeof f.note === 'string' && f.note ? f.note.slice(0, 500) : (f.enabled === true ? FRESH_NOTE : ''),
  };
}

/** Never echo a credential that happens to appear in scanner chatter. */
function redact(text) {
  return String(text).replace(SECRET_ASSIGNMENT, "$1=[redacted]");
}

function appendLog(log, text, at, max = MAX_LOG_LINES) {
  const line = { at, text: redact(text).slice(0, 1_000) };
  return [...log, line].slice(-max);
}

/**
 * Live state written beside the run ledger while scan.mjs is still running.
 * Every field starts at zero/unknown: a progress bar must not claim motion
 * before the scanner has reported any.
 * @param {{ id: string, startedAt: string, days: number, locations?: string[] | null, dryRun: boolean, fresh?: unknown }} input
 */
export function initialLiveState(input) {
  return {
    version: "careerops.autopilot.live@1",
    id: input.id,
    startedAt: input.startedAt,
    updatedAt: input.startedAt,
    endedAt: null,
    status: "running",
    phase: "starting",
    days: input.days,
    locations: Array.isArray(input.locations) ? input.locations.slice(0, 12).map(String) : [],
    dryRun: Boolean(input.dryRun),
    fresh: freshSummary(input.fresh),
    current: "Starting Autopilot…",
    progress: { done: 0, total: 0, percent: 0, label: "sources" },
    counts: { companies: 0, jobsFound: 0, filtered: 0, duplicates: 0, added: 0, warnings: 0, errors: 0 },
    filters: {},
    log: [],
    errors: [],
  };
}

/**
 * Fold one scanner output line into the live state. Pure so the parsing rules
 * can be tested without spawning a scan or writing a user's files.
 * @param {ReturnType<typeof initialLiveState>} state
 * @param {string} raw
 * @param {string} [at] ISO timestamp supplied by the caller for deterministic tests
 */
export function applyScanLine(state, raw, at = new Date().toISOString()) {
  const text = String(raw ?? "").replace(/\r$/, "");
  if (!text.trim()) return state;
  let next = { ...state, updatedAt: at, log: appendLog(state.log, text, at) };

  // The JSON receipt belongs to the CLI, not to the live log. Recognising it
  // here keeps a 15k-job receipt out of the browser while still showing the
  // user that the scan has handed back its result.
  if (text.trimStart().startsWith("{") && text.includes("careerops.scan.receipt@1")) {
    return { ...next, phase: "finishing", current: "Scan receipt received — staging leads…", log: state.log };
  }
  if (text.includes("::career-ops:scan-summary::")) {
    return { ...next, phase: "summarizing", current: "Scanner summary" };
  }

  const progress = text.match(PROGRESS_LINE);
  if (progress) {
    const done = Number(progress[1]);
    const total = Number(progress[2]);
    const label = progress[3].trim().replace(/\s+/g, " ");
    return {
      ...next,
      phase: /JDs read/i.test(label) ? "reading-jds" : "scanning-sources",
      current: `${label} — ${done}/${total}`,
      progress: {
        done,
        total,
        percent: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
        label,
      },
    };
  }

  for (const [key, re] of SUMMARY_LINES) {
    const m = text.match(re);
    if (m) {
      return {
        ...next,
        current: text.trim(),
        counts: { ...state.counts, [key]: Number(m[1]) },
      };
    }
  }

  const filter = text.match(FILTER_LINE);
  if (filter) {
    const filters = { ...state.filters, [filter[1].trim().toLowerCase()]: Number(filter[2]) };
    const filtered = Object.values(filters).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return { ...next, current: text.trim(), filters, counts: { ...state.counts, filtered } };
  }

  if (/^Error:/.test(text)) {
    const errors = [...state.errors, redact(text).slice(0, 1_000)].slice(-50);
    return { ...next, current: text.trim(), errors, counts: { ...state.counts, errors: state.counts.errors + 1 } };
  }
  if (/⚠️|⚠|✗/.test(text)) {
    return { ...next, current: text.trim(), counts: { ...state.counts, warnings: state.counts.warnings + 1 } };
  }
  if (/^Scanning \d+ compan/.test(text)) {
    return { ...next, phase: "scanning", current: text.trim() };
  }
  return next;
}

/**
 * Close a live state with the run's own verdict. Never turns an unfinished
 * scan into a completed one, and never claims a submission happened.
 */
export function finalLiveState(state, input) {
  const at = input.at ?? new Date().toISOString();
  const extraErrors = (input.errors ?? []).map(String).slice(0, 50);
  const status = input.status === "completed" ? "completed" : "error";
  const message = status === "completed"
    ? "Autopilot finished — discovery candidates staged, no application was submitted."
    : "Autopilot ended with errors — nothing was submitted.";
  return {
    ...state,
    status,
    endedAt: input.endedAt ?? at,
    updatedAt: at,
    phase: status,
    current: message,
    errors: [...state.errors, ...extraErrors].slice(-50),
    counts: { ...state.counts, errors: state.counts.errors + extraErrors.length },
    log: appendLog(state.log, message, at),
  };
}

/** Normalise a live-state file for the web mirror. @param {string | null} text */
export function readLiveState(text) {
  let parsed;
  try { parsed = text ? JSON.parse(text) : null; } catch { return null; }
  if (!parsed || typeof parsed !== "object") return null;
  const n = (v) => (Number.isFinite(v) ? v : 0);
  const progress = parsed.progress && typeof parsed.progress === "object" ? parsed.progress : {};
  const counts = parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {};
  return {
    version: "careerops.autopilot.live@1",
    id: typeof parsed.id === "string" ? parsed.id : "",
    startedAt: typeof parsed.startedAt === "string" ? parsed.startedAt : null,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    endedAt: typeof parsed.endedAt === "string" ? parsed.endedAt : null,
    status: parsed.status === "completed" || parsed.status === "error" ? parsed.status : "running",
    phase: typeof parsed.phase === "string" ? parsed.phase : "running",
    days: n(parsed.days) || 7,
    locations: Array.isArray(parsed.locations) ? parsed.locations.slice(0, 12).map(String) : [],
    dryRun: parsed.dryRun === true,
    fresh: freshSummary(parsed.fresh),
    current: typeof parsed.current === "string" ? parsed.current : "",
    progress: {
      done: n(progress.done), total: n(progress.total), percent: n(progress.percent),
      label: typeof progress.label === "string" ? progress.label.slice(0, 80) : "sources",
    },
    counts: {
      companies: n(counts.companies), jobsFound: n(counts.jobsFound), filtered: n(counts.filtered),
      duplicates: n(counts.duplicates), added: n(counts.added), warnings: n(counts.warnings), errors: n(counts.errors),
    },
    filters: parsed.filters && typeof parsed.filters === "object" && !Array.isArray(parsed.filters)
      ? Object.fromEntries(Object.entries(parsed.filters).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k.slice(0, 80), Number(v)]))
      : {},
    log: Array.isArray(parsed.log)
      ? parsed.log.filter((l) => l && typeof l.text === "string").slice(-MAX_LOG_LINES)
        .map((l) => ({ at: typeof l.at === "string" ? l.at : null, text: l.text }))
      : [],
    errors: Array.isArray(parsed.errors) ? parsed.errors.map(String).slice(-50) : [],
  };
}

/**
 * Parse unchecked pipeline rows into the fields scan.mjs actually writes.
 * A row whose first cell is not a safe http(s) URL is skipped, not repaired.
 * @param {string | null} text
 * @returns {{ url: string, company: string, title: string, location: string, posted: string | null }[]}
 */
export function parsePendingRows(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!UNCHECKED.test(line)) continue;
    const cells = line.replace(CHECKED, "").split(/\s\|\s/).map((c) => c.trim()).filter(Boolean);
    const url = cells[0] ?? "";
    if (!/^https?:\/\/\S+$/i.test(url)) continue;
    let posted = null;
    for (const cell of cells.slice(3)) {
      const m = cell.match(/^posted:\s*(.+)$/i);
      if (m) { posted = m[1].trim(); break; }
    }
    // scan.mjs omits the optional location cell, so a metadata cell such as
    // `posted: …` can land where a location would be. Never present it as one.
    const location = cells.slice(3).find((c) => !/^(posted|note|yrs|trust):/i.test(c)) ?? "";
    rows.push({ url, company: cells[1] ?? "", title: cells[2] ?? "", location, posted });
  }
  return rows;
}

/**
 * Net-new unchecked rows after a scan: URLs that were not pending before.
 * @param {string | null} before
 * @param {string | null} after
 */
export function newPendingRows(before, after) {
  const seen = new Set(parsePendingRows(before).map((r) => r.url));
  const out = [];
  const added = new Set();
  for (const row of parsePendingRows(after)) {
    if (seen.has(row.url) || added.has(row.url)) continue;
    added.add(row.url);
    out.push(row);
  }
  return out;
}

/**
 * The scan receipt is emitted by scan.mjs itself; never recompute these counts.
 * @param {unknown} receipt
 */
export function summarizeScanReceipt(receipt) {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) return null;
  const r = /** @type {Record<string, unknown>} */ (receipt);
  const num = (v) => (Number.isFinite(v) ? v : 0);
  return {
    scanned: num(r.scanned),
    found: num(r.found),
    filtered: num(r.filtered),
    duplicates: num(r.duplicates),
    added: num(r.added),
    errors: Array.isArray(r.errors) ? r.errors.length : 0,
    unverifiedZero: num(r.unverified_zero),
    dryRun: r.dry_run === true,
  };
}

/**
 * Build a run record. `staged` are discovery candidates, NOT verified openings:
 * liveness and employer confirmation remain explicit gates for the next step.
 * @param {{ id: string, startedAt: string, endedAt: string, status: string,
 *   days: number, locations?: string[] | null, dryRun: boolean, scan: unknown,
 *   staged: unknown[], errors: string[], note?: string, fresh?: unknown }} input
 */
export function buildRunRecord(input) {
  return {
    id: input.id,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    status: input.status === "completed" || input.status === "error" ? input.status : "error",
    days: Math.max(1, Number(input.days) || 7),
    locations: Array.isArray(input.locations) ? input.locations.slice(0, 12).map(String) : [],
    dryRun: Boolean(input.dryRun),
    fresh: freshSummary(input.fresh),
    scan: summarizeScanReceipt(input.scan),
    staged: Array.isArray(input.staged) ? input.staged.slice(0, 200) : [],
    errors: (Array.isArray(input.errors) ? input.errors : []).map(String).slice(0, 50),
    // Explicit, so no reader can mistake staging for an application or a submit.
    note: input.note ?? "Discovery candidates only. Confirm liveness and the employer before evaluating; no application was submitted.",
  };
}

/**
 * Append a run record to a bounded ledger, newest first.
 * A missing or malformed ledger starts fresh — it is a derived index, and the
 * authoritative detail lives in the per-run JSON beside it.
 * @param {string | null} text
 * @param {ReturnType<typeof buildRunRecord>} record
 * @param {number} limit
 * @returns {string} JSON text with a trailing newline
 */
export function appendRunRecord(text, record, limit = 20) {
  let list = [];
  try {
    const parsed = text ? JSON.parse(text) : [];
    if (Array.isArray(parsed)) list = parsed.filter((r) => r && typeof r === "object" && typeof r.id === "string");
  } catch {
    list = [];
  }
  const kept = [record, ...list.filter((r) => r.id !== record.id)].slice(0, Math.max(1, limit));
  return `${JSON.stringify(kept, null, 2)}\n`;
}

/**
 * Normalise a ledger for display. Never returns a fabricated timestamp or URL.
 * @param {string | null} text
 */
export function readRunLedger(text) {
  let parsed;
  try { parsed = text ? JSON.parse(text) : []; } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((r) => r && typeof r === "object" && typeof r.id === "string")
    .map((r) => ({
      id: r.id,
      startedAt: typeof r.startedAt === "string" ? r.startedAt : null,
      endedAt: typeof r.endedAt === "string" ? r.endedAt : null,
      status: r.status === "completed" ? "completed" : "error",
      days: Number(r.days) || 7,
      locations: Array.isArray(r.locations) ? r.locations.slice(0, 12).map(String) : [],
      dryRun: r.dryRun === true,
      fresh: freshSummary(r.fresh),
      scan: summarizeScanReceipt(r.scan),
      stagedCount: Array.isArray(r.staged) ? r.staged.length : 0,
      errors: Array.isArray(r.errors) ? r.errors.length : 0,
    }));
}
