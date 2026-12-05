/**
 * Status helpers for the local SearXNG indicator.
 *
 * The scanner owns query execution; this module only decides (a) whether the
 * configured endpoint is safe to probe and (b) how to describe a probe result.
 * Kept as a plain .mjs so the rules are unit-testable without Next.js.
 *
 * No secret is read or printed here: SearXNG's API key is never needed for the
 * health endpoint, and the loopback/allowlist guard prevents this from turning
 * into an arbitrary outbound HTTP client.
 */

export const DEFAULT_SEARXNG_URL = "http://127.0.0.1:8888";
export const HEALTH_TIMEOUT_MS = 2_500;

/**
 * Last completed scan timestamp from a scan-runs.tsv body. Pure so it can be
 * tested without the filesystem; the caller owns ENOENT-vs-malformed handling.
 * @param {string | null} text
 * @returns {string | null}
 */
export function lastScanRunAt(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return null;
  const cols = lines[lines.length - 1].split("\t");
  const ts = cols[0]?.trim();
  return ts && !Number.isNaN(Date.parse(ts)) ? ts : null;
}

/**
 * Mirror the endpoint rules in providers/searxng.mjs: http(s), no credentials,
 * loopback unless the host is explicitly allowlisted.
 * @param {unknown} value
 * @param {string[]} allowedHosts
 * @returns {{ ok: true, origin: string, host: string } | { ok: false, error: string }}
 */
export function searxngEndpoint(value, allowedHosts = []) {
  const raw = typeof value === "string" && value.trim() ? value.trim() : DEFAULT_SEARXNG_URL;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: "SearXNG URL is not a valid absolute URL" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "SearXNG URL must use http or https" };
  }
  if (url.username || url.password) {
    return { ok: false, error: "SearXNG URL must not carry credentials" };
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const allowed = new Set(
    (Array.isArray(allowedHosts) ? allowedHosts : [])
      .filter((h) => typeof h === "string")
      .map((h) => h.trim().toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "")),
  );
  const loopback = ["localhost", "127.0.0.1", "::1"].includes(host) || host.startsWith("127.");
  if (!loopback && !allowed.has(host)) {
    return { ok: false, error: "SearXNG host is not loopback or allowlisted" };
  }
  return { ok: true, origin: url.origin, host };
}

/**
 * Turn a probe plus config into the payload the UI renders.
 * "running" is deliberately distinct from "connected": a reachable instance
 * with no active autopilot run is connected/active, not running.
 * @param {{ reachable: boolean, status?: number, latencyMs?: number, checkedAt: string,
 *          url: string, enabledStreams: number, totalStreams: number,
 *          timeRange?: string, lastScanAt?: string | null, running?: boolean,
 *          error?: string | null }} input
 */
export function searxngStatusPayload(input) {
  const enabledStreams = Math.max(0, Number(input.enabledStreams) || 0);
  const totalStreams = Math.max(0, Number(input.totalStreams) || 0);
  const reachable = Boolean(input.reachable);
  const running = Boolean(input.running);
  return {
    reachable,
    running,
    state: !reachable ? "offline" : running ? "running" : enabledStreams > 0 ? "active" : "connected",
    url: input.url,
    latencyMs: Number.isFinite(input.latencyMs) ? input.latencyMs : null,
    streams: { enabled: enabledStreams, total: totalStreams },
    timeRange: input.timeRange ?? "week",
    // Timestamp of the last completed scan run (data/scan-runs.tsv). This is a
    // proxy for discovery activity, not proof that a SearXNG stream ran — the UI
    // labels it "last scan" so it cannot be mistaken for a SearXNG-only event.
    lastScanAt: input.lastScanAt ?? null,
    checkedAt: input.checkedAt,
    error: reachable ? null : input.error ?? "SearXNG did not answer the health check",
  };
}
