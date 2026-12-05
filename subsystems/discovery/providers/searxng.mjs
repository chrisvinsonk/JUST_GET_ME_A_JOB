// @ts-check
/** @typedef {import('./_types.js').Provider} Provider */

// Local SearXNG discovery provider (explicit-only, no detect()).
//
// This is NOT a new job board: it is a self-hosted public web index used only
// to widen discovery beyond the employers already scanned in portals.yml. Every
// query is synthesized from the user's current career-ops search parameters;
// results are filtered to employer URLs, deduplicated, and stripped of known
// tracking parameters before scan.mjs applies its normal gates.
//
// Config (job_boards entry in portals.yml):
//   provider: searxng
//   searxng:
//     base_url: http://127.0.0.1:8888   # optional; SEARXNG_URL wins
//     time_range: week                   # day|week|month|year|all
//     site_filters: ["site:jobs.ashbyhq.com"]
//     searxng_query: '("Forward Deployed Engineer")'
//     role_groups: 1
//     roles_per_query: 1
//     role_offset: 5              # optional; otherwise stable hash of name
//   max_pages: 3                          # pageno 1..3
//
// The endpoint is read from process.env.SEARXNG_URL first, then the entry's
// base_url, then http://127.0.0.1:8888. Only the configured origin is fetched,
// and redirects are rejected.

import { fetchJsonWithRetry, fetchTextWithRetry, sleep } from './_http.mjs';
import { markTruncated } from '../lib/board-truncation.mjs';
import {
  BLOCKED_AGGREGATORS,
  buildQueries,
  cleanTitle,
  companyFromResult,
  destinationFromBraveCloak,
  isAggregateSnippet,
  isBlockedHost,
  isKnownEmployer,
  jobDetailsFromHtml,
  jobLinksFromListing,
  locationFromResult,
  looksLikeAggregate,
  normalizeJobUrl,
  postedAtFromResult,
  readSearchProfile,
  siteFilterHosts,
} from './_searxng-params.mjs';
import { decodeEntities } from './_html-entities.mjs';

const DEFAULT_URL = 'http://127.0.0.1:8888';
const HARD_MAX_PAGES = 3;
const HARD_MAX_QUERIES = 6;
const RETRY_POLICY = { retries: 1, baseDelayMs: 300, maxDelayMs: 1_500 };
const BRAVE_CLOAK_HOST = 'search.brave.com';
const MAX_CLOAK_RESOLUTIONS_PER_QUERY = 3;
// Listing-page expansion is bounded: one HTML read for the index, a capped
// number of posting-link reads, and a hard total so a bad page cannot turn one
// discovery stream into a crawl.
const MAX_EXPANDED_JOBS_PER_STREAM = 40;
const MAX_DETAIL_FETCHES_PER_STREAM = 20;
const MAX_LINKS_PER_LISTING = 12;

/**
 * Public web engines suspend this host quickly when a scan fans out 15 streams
 * in parallel. All SearXNG traffic — JSON queries and cloak-link resolution —
 * goes through one process-wide queue with a configurable gap. Default is
 * deliberately conservative; `SEARXNG_REQUEST_DELAY_MS=0` restores the old
 * behaviour for a trusted, unthrottled instance.
 */
const REQUEST_DELAY_MS = Math.max(0, Number(process.env.SEARXNG_REQUEST_DELAY_MS ?? 5_000) || 0);
let requestQueue = Promise.resolve();
const cloakCache = new Map();

/** @template T @param {import('./_types.js').Context} ctx @param {() => Promise<T>} work @returns {Promise<T>} */
function serialized(ctx, work) {
  const run = requestQueue.then(async () => {
    await sleep(REQUEST_DELAY_MS, ctx);
    return work();
  });
  requestQueue = run.then(() => undefined, () => undefined);
  return run;
}

/** @param {import('./_types.js').Context} ctx @param {string} url */
function pacedFetchJson(ctx, url) {
  return serialized(ctx, () => fetchJsonWithRetry(ctx, url, {
    redirect: 'error',
    timeoutMs: 20_000,
    headers: { Accept: 'application/json' },
    // The endpoint is validated to loopback or an explicit allowlist by
    // configuredOrigin(); this narrow opt-in exempts ONLY that exact host from
    // the shared private-address guard. Redirects stay 'error', so the
    // exemption cannot travel to a second host.
    allowPrivateHost: true,
  }, RETRY_POLICY));
}

/** @param {import('./_types.js').Context} ctx @param {string} url */
function pacedFetchText(ctx, url) {
  return serialized(ctx, () => fetchTextWithRetry(ctx, url, {
    redirect: 'error',
    timeoutMs: 20_000,
    headers: { Accept: 'text/html' },
  }, RETRY_POLICY));
}

/**
 * Turn a Brave cloak URL into the employer URL named on its interstitial page.
 * @param {string} rawUrl
 * @param {string[]} allowedHosts
 * @param {import('./_types.js').Context} ctx
 */
async function resolveResultUrl(rawUrl, allowedHosts, ctx) {
  // A host-less `http:///go/v1/...` is parsed by WHATWG URL as host "go", so
  // this check must come BEFORE normalizeJobUrl().
  const isCloak = /^https?:\/\/\/(?:go\/v1\/)/i.test(rawUrl);
  if (!isCloak) {
    const normalized = normalizeJobUrl(rawUrl);
    return normalized;
  }
  if (cloakCache.has(rawUrl)) {
    const cached = cloakCache.get(rawUrl);
    return cached ? normalizeJobUrl(cached) : null;
  }
  const cloakUrl = `https://${BRAVE_CLOAK_HOST}${rawUrl.replace(/^https?:\/\//, '')}`;
  let html;
  try {
    html = await pacedFetchText(ctx, cloakUrl);
  } catch {
    cloakCache.set(rawUrl, null);
    return null;
  }
  const destination = destinationFromBraveCloak(html, allowedHosts);
  cloakCache.set(rawUrl, destination);
  return destination ? normalizeJobUrl(destination) : null;
}

/** @param {unknown} v @returns {string[]} */
function stringList(v) {
  if (typeof v === 'string') return [v];
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string' && x.trim()).map((x) => String(x).trim());
}

/** @param {string} host */
function isLocalHost(host) {
  const h = bare(host);
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

/**
 * Validate the endpoint without printing it. Loopback is the default; a
 * non-loopback self-hosted instance must be explicitly allowlisted in
 * `searxng.allowed_hosts` or `SEARXNG_ALLOWED_HOSTS` so a typo cannot turn this
 * into an arbitrary outbound HTTP client.
 * @param {unknown} value
 * @param {string[]} allowedHosts
 */
function configuredOrigin(value, allowedHosts = []) {
  if (typeof value !== 'string' || !value.trim()) return DEFAULT_URL;
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new Error('searxng: invalid SEARXNG_URL/base_url');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('searxng: endpoint must use http or https');
  }
  if (parsed.username || parsed.password) throw new Error('searxng: endpoint must not carry credentials');
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowed = new Set(allowedHosts.map(bare));
  if (!isLocalHost(host) && !allowed.has(bare(host))) {
    throw new Error('searxng: SEARXNG_URL host is not loopback and not in the allowlist');
  }
  return parsed.origin;
}

/** @param {Record<string, any>} entry @param {ReturnType<typeof readSearchProfile>} profile */
function resolveBaseUrl(entry, profile) {
  const cfg = entry?.searxng && typeof entry.searxng === 'object' && !Array.isArray(entry.searxng)
    ? entry.searxng
    : {};
  const globalCfg = profile?.searxngConfig || {};
  const allowed = [
    ...stringList(process.env.SEARXNG_ALLOWED_HOSTS?.split(',')),
    ...stringList(globalCfg.allowed_hosts),
    ...stringList(cfg.allowed_hosts),
  ];
  const chosen = process.env.SEARXNG_URL?.trim() || cfg.base_url || globalCfg.base_url || DEFAULT_URL;
  return configuredOrigin(chosen, allowed);
}

/** @param {unknown} value */
function timeRange(value) {
  const v = String(value || 'week').trim().toLowerCase();
  return ['day', 'week', 'month', 'year', 'all'].includes(v) ? v : 'week';
}

/** @param {string} host */
function companyFromHost(host) {
  const parts = bare(host).split('.');
  if (parts.length < 2) return '';
  const candidate = parts[parts.length - 2];
  if (/^(co|com|org|net|jobs|careers|hire|work)$/i.test(candidate)) return '';
  return candidate.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** @param {string} host */
function bare(host) {
  return String(host || '').toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '');
}

/**
 * Testable core of fetch(): the default provider export calls this with the
 * current user profile so callers can pass a synthetic profile in tests.
 * @param {Record<string, any>} entry
 * @param {import('./_types.js').Context} ctx
 * @param {ReturnType<typeof readSearchProfile>} profile
 */
export async function fetchWithProfile(entry, ctx, profile) {
  const cfg = entry?.searxng && typeof entry.searxng === 'object' && !Array.isArray(entry.searxng)
    ? entry.searxng
    : {};
  const queries = buildQueries(entry, profile).slice(0, HARD_MAX_QUERIES);
  const range = timeRange(cfg.time_range ?? entry?.time_range ?? profile?.searxngConfig?.time_range);
  const pageCap = Math.max(1, Math.min(HARD_MAX_PAGES, Number(entry?.max_pages ?? cfg.max_pages ?? 3) || 3));
  const blocked = [...BLOCKED_AGGREGATORS, ...stringList(cfg.blocked_aggregators)];
  const allowedHosts = siteFilterHosts(entry);
  const base = resolveBaseUrl(entry, profile);

  const stats = {
    queries: queries.length,
    pages: 0,
    raw: 0,
    cloak_resolved: 0,
    cloak_failed: 0,
    expanded_pages: 0,
    expanded_jobs: 0,
    detail_fetches: 0,
    detail_errors: 0,
    dropped: {
      invalid_url: 0,
      blocked_aggregator: 0,
      tracked_company: 0,
      seen_url: 0,
      duplicate_url: 0,
      location_mismatch: 0,
      fetch_error: 0,
      aggregate_fetch_error: 0,
      aggregate_no_jobs: 0,
    },
  };

  const byUrl = new Map();
  const expandedPages = new Set();
  if (!queries.length) stats.dropped.no_query = 1;

  /** Apply the normal provider guards to either a direct hit or an expanded link. */
  const admit = ({ url, title, company, location, description, postedAt, note }) => {
    const jobUrl = normalizeJobUrl(url);
    if (!jobUrl) { stats.dropped.invalid_url += 1; return false; }
    if (isBlockedHost(jobUrl.host, blocked)) { stats.dropped.blocked_aggregator += 1; return false; }
    if (isKnownEmployer(jobUrl, company, profile)) { stats.dropped.tracked_company += 1; return false; }
    if (profile.seenUrls.has(jobUrl.url)) { stats.dropped.seen_url += 1; return false; }
    if (byUrl.has(jobUrl.url)) { stats.dropped.duplicate_url += 1; return false; }
    byUrl.set(jobUrl.url, {
      title,
      url: jobUrl.url,
      company,
      location,
      description,
      ...(postedAt === undefined || !Number.isFinite(postedAt) ? {} : { postedAt }),
      note,
    });
    return true;
  };

  /** Read an index page once and turn its public job anchors into real leads. */
  async function expandAggregate(indexUrl, rawSnippet) {
    if (expandedPages.has(indexUrl.url) || stats.expanded_pages >= MAX_EXPANDED_JOBS_PER_STREAM) return;
    expandedPages.add(indexUrl.url);
    stats.expanded_pages += 1;
    let html;
    try {
      html = await pacedFetchText(ctx, indexUrl.url);
    } catch {
      stats.dropped.aggregate_fetch_error += 1;
      return;
    }
    const links = jobLinksFromListing(html, indexUrl.url, {
      profile,
      allowedHosts,
      blockedHosts: blocked,
      max: MAX_LINKS_PER_LISTING,
    });
    if (links.length === 0) {
      stats.dropped.aggregate_no_jobs += 1;
      return;
    }
    for (const link of links) {
      if (stats.expanded_jobs >= MAX_EXPANDED_JOBS_PER_STREAM) break;
      stats.expanded_jobs += 1;
      let details = {};
      if (stats.detail_fetches < MAX_DETAIL_FETCHES_PER_STREAM) {
        try {
          details = jobDetailsFromHtml(await pacedFetchText(ctx, link.url));
          stats.detail_fetches += 1;
        } catch {
          stats.detail_errors += 1;
        }
      }
      const description = details.description || link.snippet
        || (isAggregateSnippet(rawSnippet) ? '' : rawSnippet.slice(0, 400));
      admit({
        url: link.url,
        title: link.title,
        company: companyFromResult({ title: link.title }, normalizeJobUrl(link.url)),
        location: link.location,
        description,
        postedAt: details.postedAt,
        note: `source: searxng | expanded from ${indexUrl.host} | via ${link.host} | confirm at employer`
          + (description ? '' : ' | description unavailable — open the posting'),
      });
    }
  }

  for (const query of queries) {
    for (let pageno = 1; pageno <= pageCap; pageno += 1) {
      const url = new URL('/search', base);
      url.searchParams.set('q', query);
      url.searchParams.set('format', 'json');
      url.searchParams.set('time_range', range);
      url.searchParams.set('pageno', String(pageno));
      url.searchParams.set('language', 'all');
      stats.pages += 1;

      let data;
      try {
        data = await pacedFetchJson(ctx, url.toString());
      } catch {
        stats.dropped.fetch_error += 1;
        break; // a failed page means later pages for this query are not useful
      }
      const results = Array.isArray(data?.results) ? data.results : [];
      stats.raw += results.length;
      if (!results.length) break;

      let cloakResolutions = 0;
      for (const result of results) {
        if (!result || typeof result !== 'object') continue;
        let jobUrl = null;
        if (!/^https?:\/\/\/(?:go\/v1\/)/i.test(String(result.url || ''))) {
          jobUrl = normalizeJobUrl(result.url);
        }
        if (!jobUrl && cloakResolutions < MAX_CLOAK_RESOLUTIONS_PER_QUERY) {
          cloakResolutions += 1;
          jobUrl = await resolveResultUrl(String(result.url || ''), allowedHosts, ctx);
          if (jobUrl) stats.cloak_resolved += 1;
          else stats.cloak_failed += 1;
        }
        if (!jobUrl) { stats.dropped.invalid_url += 1; continue; }
        if (isBlockedHost(jobUrl.host, blocked)) { stats.dropped.blocked_aggregator += 1; continue; }

        const rawTitle = decodeEntities(String(result.title || ''));
        const rawSnippet = decodeEntities(String(result.content || ''));
        const title = cleanTitle(rawTitle);
        if (!title) continue;

        // A count-bearing title or a search/index URL is not a requisition.
        // Expand it to the individual postings it links to and never stage the
        // landing page itself.
        if (looksLikeAggregate(jobUrl.url, rawTitle, rawSnippet)) {
          await expandAggregate(jobUrl, rawSnippet);
          continue;
        }

        const company = companyFromResult(result, jobUrl) || companyFromHost(jobUrl.host) || entry?.name || '';
        const location = locationFromResult(`${title} ${rawSnippet.slice(0, 400)}`, profile);
        const aggregator = isBlockedHost(jobUrl.host, ['wellfound.com', 'ycombinator.com', 'cutshort.io', 'instahyre.com', 'hasjob.co']);
        const note = aggregator
          ? `source: searxng | via ${jobUrl.host} | aggregator: confirm at employer`
          : `source: searxng | via ${jobUrl.host}`;
        admit({
          url: jobUrl.url,
          title,
          company,
          location,
          description: rawSnippet,
          postedAt: postedAtFromResult(result),
          note,
        });
      }
      if (results.length < 10) break;
      if (pageno < pageCap) await sleep(250, ctx);
    }
  }

  const jobs = [...byUrl.values()];
  Object.defineProperty(jobs, 'providerStats', { value: stats, enumerable: false });
  Object.defineProperty(jobs, 'queryScope', {
    value: { config: entry?.name || 'searxng', queries },
    enumerable: false,
  });
  if (stats.dropped.fetch_error && jobs.length) markTruncated(jobs, 'fetch-error', { fetched: jobs.length });
  return jobs;
}

/** @type {Provider} */
const provider = {
  id: 'searxng',
  // No detect(): a SearXNG stream is always an explicit `provider: searxng` entry.
  async fetch(entry, ctx) {
    return fetchWithProfile(entry, ctx, readSearchProfile());
  },
};

export default provider;
