#!/usr/bin/env node
/**
 * autopilot.mjs — one command from "what's new" to a staged review packet.
 *
 * WHAT THIS DOES
 *   1. Runs the core's own zero-token scan (all enabled portals + explicit
 *      SearXNG discovery streams) with a freshness window.
 *   2. Diffs the pipeline inbox before/after to find net-new discovery rows.
 *   3. Writes a run record + bounded ledger so the web app and CLI can show
 *      status, and prints one JSON receipt on stdout.
 *   4. Streams the scanner's own progress lines to data/autopilot/live.json so
 *      the web view can show what is happening while the run is still in flight.
 *   5. With --fresh, narrows to public ATS/feed/sitemap providers (minutes) and
 *      day-scoped SearXNG discovery (hours), deduped by a first-seen ledger.
 *
 * WHAT THIS DOES NOT DO (never, no flag)
 *   - No liveness or employer confirmation is claimed. A discovery row is a
 *     candidate; those gates belong to the pipeline/autopilot mode.
 *   - No score, cover letter, tailored CV or form answer is invented here.
 *   - No application is submitted. There is no submit path in this script.
 *
 * Run: node autopilot.mjs [--days 7] [--location Mumbai] [--fresh] [--dry-run] [--json]
 * Exit: 0 completed, 1 scan failed, 2 bad flags, 3 another run holds the lock.
 */

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { load } from "js-yaml";
import { acquireDirLock, releaseOrWarn } from "./lib/dir-lock.mjs";
import { flagValue, hasFlag, validateFlags } from "./lib/cli-flags.mjs";
import {
  applyScanLine, buildRunRecord, finalLiveState, initialLiveState,
  newPendingRows, appendRunRecord,
} from "./lib/autopilot-run.mjs";
import {
  buildFreshSummary, filterFreshStaged, freshLanePlan, freshPortalsDocument,
  initialFreshLedger, markFreshLanes, notesByUrl, readFreshLedger, selectFreshEntries,
  serializeFreshLedger, updateFreshLedger,
} from "./lib/autopilot-fresh.mjs";
import { getCareerOpsRoot } from "./path-resolver.mjs";
import { formatLocationOverride, parseLocationOverride } from "./lib/location-filter-override.mjs";
import { loadProviders, resolveProvider } from "./providers/_registry.mjs";

const CHECKOUT_ROOT = dirname(fileURLToPath(import.meta.url));
const USAGE = 'Usage: node autopilot.mjs [--days 7] [--location Mumbai] [--fresh] [--dry-run] [--json]';
const SCAN_TIMEOUT_MS = 10 * 60 * 1_000;
const LIVE_WRITE_THROTTLE_MS = 400;

/** A missing user file is not a malformed one; any other read error surfaces. */
function readOrNull(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    throw err;
  }
}

/** scan.mjs prints its JSON receipt as the last JSON line on stdout. */
function receiptFromStdout(stdout) {
  if (typeof stdout !== "string") return null;
  const lines = stdout.split(/\r?\n/).reverse();
  for (const line of lines) {
    const text = line.trim();
    if (!text.startsWith("{")) continue;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && parsed.version === "careerops.scan.receipt@1") return parsed;
    } catch { /* progress chatter, not the receipt */ }
  }
  return null;
}

function parseArgs(args) {
  // validateFlags owns --help (prints usage, exits 0) and unknown/missing flags
  // (exits usageExitCode); our own check below adds the range validation it
  // cannot express. --days is listed in valueFlags AND requireOperand handles a
  // bare trailing `--days`, so a missing window can never fall back to 7.
  validateFlags(args, ["--days", "--location", "--fresh", "--dry-run", "--json", "--help", "-h"], USAGE, {
    valueFlags: ["--days", "--location"],
    requireOperand: true,
    usageExitCode: 2,
  });
  const rawDays = flagValue(args, "--days");
  const fresh = hasFlag(args, "--fresh");
  const days = rawDays === undefined ? (fresh ? 1 : 7) : Number(rawDays);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw Object.assign(new Error("--days must be an integer from 1 to 90"), { exitCode: 2 });
  }
  if (fresh && days !== 1) {
    throw Object.assign(new Error("--fresh is day-scoped: use --days 1 or omit --days"), { exitCode: 2 });
  }
  let locations;
  try {
    locations = parseLocationOverride(flagValue(args, "--location"));
  } catch (err) {
    throw Object.assign(err, { exitCode: 2 });
  }
  return {
    days,
    locations,
    fresh,
    dryRun: hasFlag(args, "--dry-run"),
    json: hasFlag(args, "--json"),
  };
}

/**
 * A reader polling live.json must never see half a document: write a temp file
 * and rename it into place. The file is derived telemetry, not a user content
 * file, so a `--dry-run` still stages no leads and touches no pipeline/tracker
 * data. A telemetry failure is logged but never turns a good scan into an error.
 */
function liveWriter(file, id) {
  const tmp = `${file}.${id}.tmp`;
  return (state) => {
    writeFileSync(tmp, `${JSON.stringify(state)}\n`, "utf8");
    renameSync(tmp, file);
  };
}

function livePersister(file, id, initial) {
  const write = liveWriter(file, id);
  let state = initial;
  let last = 0;
  let warned = false;
  const flush = (force) => {
    const now = Date.now();
    if (!force && now - last < LIVE_WRITE_THROTTLE_MS) return;
    last = now;
    try {
      write(state);
    } catch (err) {
      if (!warned) {
        console.error(`autopilot: live progress unavailable: ${err instanceof Error ? err.message : String(err)}`);
        warned = true;
      }
    }
  };
  return {
    get state() { return state; },
    fold(line, force = false) {
      state = applyScanLine(state, line);
      flush(force);
    },
    update(patch) {
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
      flush();
    },
    flush() { flush(true); },
    finish(input) {
      state = finalLiveState(state, input);
      flush(true);
      return state;
    },
  };
}

/**
 * scan.mjs prints its receipt on stdout and its progress ticker on stderr.
 * execFile hides both until the child exits, so spawn and consume each stream
 * line by line, folding every line into live state as it actually arrives.
 * StringDecoder keeps a multi-byte warning glyph intact across chunk boundaries.
 */
function runScan({ days, locations, dryRun }, onLine, env = process.env) {
  return new Promise((resolve) => {
    const args = [
      join(CHECKOUT_ROOT, "scan.mjs"), "--json", "--since", String(days),
      ...(locations?.length ? ["--location", formatLocationOverride(locations)] : []),
      ...(dryRun ? ["--dry-run"] : []),
    ];
    const child = spawn(process.execPath, args, {
      cwd: CHECKOUT_ROOT,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    const stdout = [];
    const buffers = { stdout: "", stderr: "" };
    const decoders = { stdout: new StringDecoder("utf8"), stderr: new StringDecoder("utf8") };
    let settled = false;
    let timedOut = false;

    const consume = (source, chunk) => {
      buffers[source] += decoders[source].write(chunk);
      let idx;
      while ((idx = buffers[source].indexOf("\n")) >= 0) {
        const line = buffers[source].slice(0, idx);
        buffers[source] = buffers[source].slice(idx + 1);
        if (source === "stdout") stdout.push(line);
        onLine(line, source);
      }
    };
    child.stdout.on("data", (chunk) => consume("stdout", chunk));
    child.stderr.on("data", (chunk) => consume("stderr", chunk));

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, SCAN_TIMEOUT_MS);

    const finish = (extra) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // A final line without a trailing newline is still a real scanner line.
      for (const source of ["stdout", "stderr"]) {
        buffers[source] += decoders[source].end();
        const tail = buffers[source];
        buffers[source] = "";
        if (!tail.trim()) continue;
        if (source === "stdout") stdout.push(tail);
        onLine(tail, source);
      }
      resolve({ stdout: stdout.join("\n"), ...extra });
    };

    child.once("error", (err) => finish({ error: err }));
    child.once("close", (code, signal) => finish({
      code,
      signal,
      error: timedOut ? new Error(`scan timed out after ${SCAN_TIMEOUT_MS / 1_000}s`) : null,
    }));
  });
}

/** Prepare the fast/search lanes without touching any user file. */
async function prepareFresh({ dataRoot, runsDir, id, startedAt, errors }) {
  const portalsFile = process.env.CAREER_OPS_PORTALS?.trim()
    ? resolve(process.env.CAREER_OPS_PORTALS)
    : join(dataRoot, "portals.yml");
  const text = readOrNull(portalsFile);
  if (text === null) throw new Error(`portals file not found: ${portalsFile}`);
  const doc = load(text) ?? {};
  const providers = await loadProviders(join(CHECKOUT_ROOT, "providers"));
  const resolveId = (entry) => {
    const result = resolveProvider(entry, providers, { skipIds: ["local-parser"] });
    if (!result || result.error) return null;
    return result.provider?.id ?? null;
  };
  const selection = selectFreshEntries(doc, resolveId);
  const ledger = readFreshLedger(readOrNull(join(runsDir, "fresh-ledger.json")));
  const plans = freshLanePlan(ledger, startedAt);
  const lanes = Object.keys(plans).filter((lane) => plans[lane].due);
  let tempPortalsDir = null;
  let childEnv = { ...process.env };

  if (lanes.length) {
    tempPortalsDir = mkdtempSync(join(tmpdir(), "career-ops-fresh-"));
    const tempPortalsFile = join(tempPortalsDir, "portals.yml");
    writeFileSync(tempPortalsFile, freshPortalsDocument(doc, selection, lanes), "utf8");
    // One child scan sees a narrowed portals file and a day-only search window.
    // Concurrency and cache TTL are bounded for this run only; an explicit user
    // setting still wins so a slow endpoint can be throttled further.
    childEnv = {
      ...childEnv,
      CAREER_OPS_PORTALS: tempPortalsFile,
      CAREER_OPS_SEARXNG_TIME_RANGE: "day",
      CAREER_OPS_HTTP_CACHE_TTL_MS: "0",
      CAREER_OPS_AUTOPILOT_FRESH: "1",
      CAREER_OPS_AUTOPILOT_LANES: lanes.join(","),
      CAREER_OPS_SCAN_CONCURRENCY: process.env.CAREER_OPS_SCAN_CONCURRENCY || "4",
      CAREER_OPS_SCAN_HOST_CONCURRENCY: process.env.CAREER_OPS_SCAN_HOST_CONCURRENCY || "1",
    };
  }

  if (errors.length) {
    // A partial setup (e.g. a malformed portals file) is not a clean run.
    return { ledger, plans, lanes: [], tempPortalsDir, childEnv, selection, skipped: false };
  }
  return { ledger, plans, lanes, tempPortalsDir, childEnv, selection, skipped: lanes.length === 0 };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const dataRoot = getCareerOpsRoot();
  const pipelineFile = join(dataRoot, "data", "pipeline.md");
  const runsDir = join(dataRoot, "data", "autopilot");
  const ledgerFile = join(runsDir, "runs.json");
  const liveFile = join(runsDir, "live.json");
  const lockDir = join(runsDir, "run.lock");
  const id = process.env.CAREER_OPS_AUTOPILOT_ID || `ap-${Date.now()}-${randomUUID().slice(0, 6)}`;
  const startedAt = new Date().toISOString();

  mkdirSync(runsDir, { recursive: true });

  let lock;
  if (!opts.dryRun) {
    try {
      lock = await acquireDirLock(lockDir, {
        timeoutMs: 1_000,
        retryMs: 200,
        staleMs: 30 * 60 * 1_000,
        createParent: true,
        owner: { script: "autopilot.mjs", pid: process.pid, id, startedAt },
        timeoutError: ({ diagnosis }) =>
          Object.assign(new Error(`autopilot: another run holds the lock${diagnosis}`), { code: "LOCK_TIMEOUT" }),
      });
    } catch (err) {
      console.error(err instanceof Error ? err.message : String(err));
      return 3;
    }
  }

  const errors = [];
  let status = "completed";
  let scan = null;
  let before = null;
  let staged = [];
  let repeats = [];
  let freshInfo = null;
  let plans = {};
  let lanes = [];
  let freshLedger = initialFreshLedger();
  let skipScan = false;
  let childEnv = process.env;
  let tempPortalsDir = null;

  if (opts.fresh) {
    try {
      const prepared = await prepareFresh({ dataRoot, runsDir, id, startedAt, errors });
      freshLedger = prepared.ledger;
      plans = prepared.plans;
      lanes = prepared.lanes;
      skipScan = prepared.skipped;
      childEnv = prepared.childEnv;
      tempPortalsDir = prepared.tempPortalsDir;
      freshInfo = buildFreshSummary({ lanes, plans, skipped: skipScan });
    } catch (err) {
      errors.push(`fresh lane setup failed: ${err instanceof Error ? err.message : String(err)}`);
      status = "error";
      skipScan = true;
      freshInfo = buildFreshSummary({ lanes: [], plans: {}, skipped: false });
    }
  }

  const live = livePersister(
    liveFile, id,
    initialLiveState({ id, startedAt, days: opts.days, locations: opts.locations, dryRun: opts.dryRun, fresh: freshInfo }),
  );
  // Publish "running" before the first scanner line so an early poll sees it.
  live.flush();

  try {
    try {
      before = readOrNull(pipelineFile);
      const result = skipScan
        ? { stdout: "", code: 0, signal: null, error: null }
        : await runScan(opts, (line) => live.fold(line), childEnv);
      const stdout = result.stdout;
      if (result.error) {
        errors.push(`scan failed: ${String(result.error.message ?? result.error).slice(0, 300)}`);
        status = "error";
      } else if (typeof result.code === "number" && result.code !== 0) {
        errors.push(`scan exited ${result.code}${result.signal ? ` (${result.signal})` : ""}`);
        status = "error";
      }
      scan = receiptFromStdout(stdout);
      if (!scan && status === "completed" && !skipScan) {
        errors.push("scan produced no JSON receipt; nothing was staged");
        status = "error";
      }
      const after = readOrNull(pipelineFile);
      const pending = newPendingRows(before, after);
      if (opts.fresh && status === "completed") {
        const filtered = filterFreshStaged(pending, freshLedger, notesByUrl(after), new Date().toISOString());
        staged = filtered.fresh;
        repeats = filtered.repeats;
      } else {
        staged = pending;
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
      status = "error";
    }

    const endedAt = new Date().toISOString();
    if (opts.fresh) {
      // The receipt should show when a lane is next due AFTER this run, not the
      // pre-run plan (which is null on a first-ever poll).
      if (lanes.length) {
        const projected = markFreshLanes(freshLedger, lanes, { errors, now: endedAt });
        plans = freshLanePlan(projected, endedAt);
      }
      freshInfo = buildFreshSummary({
        lanes, plans, firstSeen: staged.length, repeats: repeats.length,
        skipped: skipScan && status === "completed",
      });
      live.update((state) => ({ fresh: { ...(state.fresh ?? {}), ...freshInfo } }));
    }

    const record = buildRunRecord({
      id, startedAt, endedAt, status, days: opts.days,
      locations: opts.locations ?? (Array.isArray(scan?.location_filter) ? scan.location_filter : null),
      dryRun: opts.dryRun, scan, staged, errors, fresh: freshInfo,
    });

    if (!opts.dryRun) {
      try {
        writeFileSync(join(runsDir, `${id}.json`), `${JSON.stringify(record, null, 2)}\n`, "utf8");
        writeFileSync(ledgerFile, appendRunRecord(readOrNull(ledgerFile), record), "utf8");
        if (opts.fresh) {
          const nextLedger = updateFreshLedger(freshLedger, { fresh: staged, lanes, errors, now: endedAt });
          writeFileSync(join(runsDir, "fresh-ledger.json"), serializeFreshLedger(nextLedger), "utf8");
        }
      } catch (err) {
        errors.push(`could not persist run record: ${err instanceof Error ? err.message : String(err)}`);
        status = "error";
        record.status = "error";
        record.errors = errors;
      }
    }

    // Terminal live state lands BEFORE the lock is released: a polling view can
    // trust live.status as the single "is it still running" signal.
    const liveState = live.finish({ status: record.status, endedAt, errors });
    const output = {
      version: "careerops.autopilot.receipt@1",
      ...record,
      staged_urls: record.staged.map((s) => s.url),
    };
    console.log(JSON.stringify(output));
    return liveState.status === "error" ? 1 : 0;
  } finally {
    // The temp portals document is derived and contains no secrets; remove it
    // even when a scan or ledger write fails.
    if (tempPortalsDir) rmSync(tempPortalsDir, { recursive: true, force: true });
    if (lock) releaseOrWarn(lock);
  }
}

main()
  .then((code) => { process.exitCode = code; })
  .catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = err && typeof err.exitCode === "number" ? err.exitCode : 1;
  });
