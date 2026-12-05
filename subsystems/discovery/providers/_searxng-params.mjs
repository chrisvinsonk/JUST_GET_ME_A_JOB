// @ts-check
/**
 * Shared helpers for the local SearXNG discovery provider.
 *
 * This file is underscore-prefixed so providers/_registry.mjs never loads it as
 * a provider. It reads only the user's in-scope career-ops files (portals.yml,
 * config/profile.yml, cv.md, data/pipeline.md) and never writes anything.
 */

import fs from 'node:fs';
import path from 'node:path';
import { load } from 'js-yaml';
import { getCareerOpsRoot, getProfilePath } from '../path-resolver.mjs';
import { decodeEntities } from './_html-entities.mjs';
import { parseLocationOverride } from '../lib/location-filter-override.mjs';

const SEARXNG_TIME_RANGES = Object.freeze(['day', 'week', 'month', 'year', 'all']);

/**
 * A short-lived fast lane narrows the saved `time_range` for one run only.
 * Invalid values are refused rather than silently widening the search back to
 * the saved weekly window.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function parseSearxngTimeRange(raw) {
  if (raw === undefined || raw === null) return null;
  const value = String(raw).trim().toLowerCase();
  if (!value) return null;
  if (!SEARXNG_TIME_RANGES.includes(value)) {
    throw new Error(`SearXNG time range must be one of ${SEARXNG_TIME_RANGES.join(', ')}`);
  }
  return value;
}

/** Aggregators that are login-walled, blocked to scrapers, or already covered directly. */
export const BLOCKED_AGGREGATORS = Object.freeze([
  'linkedin.com',
  'naukri.com',
  'indeed.com',
  'glassdoor.com',
  'ambitionbox.com',
  'foundit.in',
  'shine.com',
]);

/** Hosts that are ATS platforms, not employers — never host-match these to tracked companies. */
const ATS_HOST_SUFFIXES = Object.freeze([
  'ashbyhq.com',
  'greenhouse.io',
  'lever.co',
  'workable.com',
  'myworkdayjobs.com',
  'smartrecruiters.com',
  'breezy.hr',
  'recruitee.com',
  'icims.com',
  'wellfound.com',
  'ycombinator.com',
  'cutshort.io',
  'instahyre.com',
  'hasjob.co',
]);

const TRACKING_PARAMS = Object.freeze([
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'twclid', 'igshid', 'mc_cid', 'mc_eid',
  'mkt_tok', 'ref', 'refid', 'referrer', 'source', 'src', 'cmp', 'campaign', 'campaignid',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'utm_name',
  'utm_reader', 'utm_social', 'utm_social-type', '_ga', '_gid', 'yclid', 's_kwcid',
]);

const SKILL_CATEGORY_LIMIT = Object.freeze({
  Languages: 2,
  'Backend and APIs': 3,
  'Frontend': 1,
  'AI and Data': 3,
  'Cloud and DevOps': 2,
  Enterprise: 2,
});

const DEFAULT_LOCATIONS = Object.freeze(['Remote', 'India', 'Mumbai', 'Work from home', 'Anywhere', 'Distributed']);

let cache = null;

/** @param {unknown} v */
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** @param {unknown} v @returns {string[]} */
function stringList(v) {
  if (typeof v === 'string') return [v];
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string' && x.trim()).map((x) => String(x).trim());
}

/** @param {string} host */
function bareHost(host) {
  return String(host || '').toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '');
}

/** @param {string} host @param {string[]} suffixes */
function hostIsOneOf(host, suffixes) {
  const h = bareHost(host);
  return suffixes.some((s) => h === s || h.endsWith(`.${s}`));
}

/**
 * Public web indexes (notably Yandex and Yahoo) return far more usable job
 * URLs for plain multi-word terms than for quoted boolean groups. The terms
 * still come only from the user's in-scope files; this only changes their
 * presentation in the query string.
 * @param {string} value
 */
function plainTerm(value) {
  return String(value).trim().replace(/^word:/i, '').replace(/^["']|["']$/g, '').replace(/^-/, '').trim();
}

/** @param {string[]} values @param {number} size */
function chunk(values, size) {
  const out = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
}

/** @param {string} file @returns {{mtime: number, text: string}} */
function readText(file) {
  try {
    return { mtime: fs.statSync(file).mtimeMs, text: fs.readFileSync(file, 'utf8') };
  } catch {
    return { mtime: 0, text: '' };
  }
}

/** @param {string} file @returns {any} */
function readYaml(file) {
  const { text } = readText(file);
  if (!text.trim()) return null;
  try {
    return load(text);
  } catch {
    return null;
  }
}

/**
 * Skills come only from cv.md's Skills section. No stack term is invented.
 * @param {string} cvText
 */
export function skillsFromCv(cvText) {
  const section = cvText.split(/^##\s+/m).find((block) => block.startsWith('Skills')) || '';
  const out = [];
  for (const line of section.split('\n').slice(1)) {
    const match = line.match(/^\s*-\s+\*\*([^*]+):\*\*\s*(.+)$/);
    if (!match) continue;
    const category = match[1].trim();
    const limit = SKILL_CATEGORY_LIMIT[category] ?? 1;
    let taken = 0;
    for (const item of match[2].split(',')) {
      if (taken >= limit) break;
      const skill = item.trim().replace(/\*+/g, '');
      if (!skill || skill.length > 40) continue;
      if (!out.includes(skill)) out.push(skill);
      taken += 1;
    }
  }
  return out.slice(0, 14);
}

/** @param {Set<string>} set @param {string} value */
function addUrl(set, value) {
  const normalized = normalizeJobUrl(value);
  if (normalized) set.add(normalized.url);
}

/**
 * Companies already processed in pipeline.md. Only checklist rows carry a
 * dependable company field; prose lines such as "#-- | 146 Accenture duplicate…"
 * are deliberately ignored rather than guessed at.
 * @param {string} text
 * @returns {string[]}
 */
export function companiesFromPipeline(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const rest = line.replace(/^\s*-\s*\[[^\]]*\]\s*/, '');
    if (rest === line || !rest.trim()) continue;
    const parts = rest.split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
    let index = -1;
    if (/^https?:\/\//i.test(parts[0] ?? '')) index = 1;
    else if (/^#\d+$/.test(parts[0] ?? '') || parts[0] === '#--') index = 2;
    const name = parts[index] || '';
    if (!name || /^note:/i.test(name) || /^\[/.test(name) || name.length > 80) continue;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/**
 * Read the current search profile from the user's in-scope files. A process-local
 * cache keyed on file mtimes keeps a 13-stream scan from re-reading YAML 13 times.
 * @param {{fresh?: boolean}} [opts]
 */
export function readSearchProfile(opts = {}) {
  let root;
  try {
    root = getCareerOpsRoot();
  } catch {
    root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
  }
  const portalsFile = process.env.CAREER_OPS_PORTALS?.trim()
    ? path.resolve(process.env.CAREER_OPS_PORTALS)
    : path.join(root, 'portals.yml');
  const profileFile = getProfilePath(root);
  const cvFile = path.join(root, 'cv.md');
  const pipelineFile = process.env.CAREER_OPS_PIPELINE?.trim()
    ? path.resolve(process.env.CAREER_OPS_PIPELINE)
    : path.join(root, 'data', 'pipeline.md');

  const files = [portalsFile, profileFile, cvFile, pipelineFile];
  // The override is process state, not a file. Include it in the cache key so a
  // second read in the same process (a long-lived web/server run) cannot reuse
  // the broad profile built before --location was set.
  const timeRangeOverride = parseSearxngTimeRange(process.env.CAREER_OPS_SEARXNG_TIME_RANGE);
  const stamp = [
    ...files.map((f) => `${f}:${readText(f).mtime}`),
    `location:${process.env.CAREER_OPS_LOCATION_FILTER ?? ''}`,
    `time_range:${timeRangeOverride ?? ''}`,
  ].join('|');
  if (!opts.fresh && cache && cache.stamp === stamp) return cache.profile;

  const portals = readYaml(portalsFile) || {};
  const profile = readYaml(profileFile) || {};
  const cvText = readText(cvFile).text;
  const pipelineText = readText(pipelineFile).text;

  const roles = [];
  for (const title of stringList(profile?.target_roles?.primary)) if (!roles.includes(title)) roles.push(title);
  for (const title of stringList(portals?.title_filter?.positive)) if (!roles.includes(title)) roles.push(title);

  const skills = skillsFromCv(cvText);

  // A per-run override replaces the standing list here as well as in scan.mjs's
  // gate. Without this, an Autopilot run scoped to Mumbai would still query for
  // `India Remote Anywhere` and stage leads the gate later throws away.
  const locationOverride = parseLocationOverride(process.env.CAREER_OPS_LOCATION_FILTER);
  const locations = locationOverride ? [...locationOverride] : [];
  if (!locationOverride) {
    for (const loc of stringList(portals?.location_filter?.allow)) if (!locations.includes(loc)) locations.push(loc);
    for (const loc of [profile?.location?.city, profile?.location?.country]) {
      if (typeof loc === 'string' && loc.trim() && !locations.includes(loc.trim())) locations.push(loc.trim());
    }
    if (!locations.length) locations.push(...DEFAULT_LOCATIONS);
  }

  const titleNegatives = stringList(portals?.title_filter?.negative).slice(0, 12);
  const countryNegatives = stringList(portals?.country_eligibility_filter?.exclusionary).slice(0, 6);
  const exclusions = [...titleNegatives, ...countryNegatives];

  const trackedCompanies = [];
  for (const entry of [...(Array.isArray(portals?.tracked_companies) ? portals.tracked_companies : [])]) {
    if (!isObject(entry)) continue;
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (!name) continue;
    let host = '';
    for (const candidate of [entry.careers_url, entry.api]) {
      try {
        host = new URL(String(candidate)).hostname.toLowerCase();
        if (host) break;
      } catch { /* non-URL careers values are ignored */ }
    }
    trackedCompanies.push({ name, host: bareHost(host) });
  }
  // A company already evaluated in pipeline.md is not a net-new discovery lead,
  // even when the new result points at a different ATS URL. Keep the URL-level
  // dedup below as well: a repeat posting of the SAME role must be dropped.
  for (const name of companiesFromPipeline(pipelineText)) {
    const known = normalizeCompany(name);
    if (known && !trackedCompanies.some((entry) => normalizeCompany(entry.name) === known)) {
      trackedCompanies.push({ name, host: '' });
    }
  }

  const seenUrls = new Set();
  for (const line of pipelineText.split('\n')) {
    const match = line.match(/https?:\/\/[^\s|]+/);
    if (match) addUrl(seenUrls, match[0]);
  }

  const searxngConfig = isObject(portals?.searxng) ? portals.searxng : {};
  const result = {
    roles: roles.slice(0, 16),
    skills,
    locations: locations.slice(0, 6),
    exclusions,
    trackedCompanies,
    seenUrls,
    country: typeof profile?.location?.country === 'string' ? profile.location.country : 'India',
    city: typeof profile?.location?.city === 'string' ? profile.location.city : 'Mumbai',
    searxngConfig: {
      base_url: typeof searxngConfig.base_url === 'string' ? searxngConfig.base_url : '',
      time_range: timeRangeOverride ?? (typeof searxngConfig.time_range === 'string' ? searxngConfig.time_range : 'week'),
      allowed_hosts: stringList(searxngConfig.allowed_hosts),
    },
    sources: { portalsFile, profileFile, cvFile, pipelineFile },
  };
  cache = { stamp, profile: result };
  return result;
}

/**
 * Normalize a search result URL: strip tracking params, drop fragments, sort the
 * remaining query so the same posting from two engines dedups to one key.
 * @param {unknown} raw
 * @returns {{url: string, host: string, parsed: URL} | null}
 */
export function normalizeJobUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;
  for (const key of [...parsed.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_') || TRACKING_PARAMS.includes(lower)) parsed.searchParams.delete(key);
  }
  parsed.searchParams.sort();
  parsed.hash = '';
  return { url: parsed.toString(), host: bareHost(parsed.hostname), parsed };
}

/** @param {unknown} raw */
function filterList(raw) {
  const values = stringList(raw);
  const out = [];
  for (const value of values) {
    if (/^(site|inurl|-site|allinurl):/i.test(value)) {
      if (!out.includes(value)) out.push(value);
      continue;
    }
    if (value.includes('.') && !/\s/.test(value)) {
      const site = `site:${value}`;
      if (!out.includes(site)) out.push(site);
    }
  }
  return out;
}

/** Hosts named in `site:` filters — also the allowlist for Brave cloak-link resolution. */
export function siteFilterHosts(entry) {
  const cfg = isObject(entry?.searxng) ? entry.searxng : {};
  const values = [...filterList(cfg.site_filters ?? entry?.site_filters ?? []), ...filterList(cfg.searxng_query ?? entry?.searxng_query ?? [])];
  const out = [];
  for (const value of values) {
    const match = String(value).match(/^(?:-\s*)?site:([^\s)]+)/i);
    const host = bareHost(match?.[1] || '');
    if (host && host.includes('.') && !out.includes(host)) out.push(host);
  }
  return out;
}

/**
 * A stable starting position in the profile's role list, so separate streams
 * cover different roles without issuing more requests. An explicit
 * `role_offset` wins; otherwise the entry name decides it.
 * @param {Record<string, any>} entry @param {number} length
 */
function roleOffset(entry, length) {
  const configured = Number(entry?.searxng?.role_offset ?? entry?.role_offset);
  if (Number.isFinite(configured) && configured >= 0) return Math.floor(configured) % length;
  const name = String(entry?.name || 'searxng');
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % length;
}

/**
 * Build SearXNG queries from the user's current search parameters plus the
 * entry's own `searxng_query` / `site_filters`. No role or skill is hardcoded.
 *
 * Public web engines degrade badly on quoted boolean groups, so each query
 * stays compact: plain role, skill, location and exclusion terms. Blocked
 * aggregators are still filtered from every result below; they do not need to
 * bloat the query string as well.
 * @param {Record<string, any>} entry
 * @param {ReturnType<typeof readSearchProfile>} profile
 */
export function buildQueries(entry, profile) {
  const cfg = isObject(entry?.searxng) ? entry.searxng : {};
  const siteFilters = filterList(cfg.site_filters ?? entry?.site_filters ?? []);
  const entryQuery = String(cfg.searxng_query ?? entry?.searxng_query ?? '').trim();

  const roles = profile.roles.length ? profile.roles : ['Software Engineer'];
  const groupSize = Math.max(1, Math.min(4, Number(cfg.roles_per_query) || 2));
  const groupCount = Math.max(1, Math.min(4, Number(cfg.role_groups) || 1));
  const skillCount = Math.max(1, Math.min(4, Number(cfg.skills_per_query) || 2));
  const locationCount = Math.max(1, Math.min(3, Number(cfg.locations_per_query) || 2));
  const exclusionCount = Math.max(0, Math.min(4, Number(cfg.exclusions_per_query) || 2));
  const skills = profile.skills.slice(0, skillCount).map(plainTerm).filter(Boolean);
  // readSearchProfile() already applies a per-run override to profile.locations.
  // Apply it here too so a caller passing a synthetic profile (tests, workers)
  // cannot accidentally query the standing broad list for a Mumbai-only run.
  const locationOverride = parseLocationOverride(process.env.CAREER_OPS_LOCATION_FILTER);
  const locations = (locationOverride ?? profile.locations).slice(0, locationCount).map(plainTerm).filter(Boolean);
  const excludes = [
    ...stringList(cfg.exclude_terms ?? entry?.exclude_terms ?? []),
    ...profile.exclusions,
  ].filter((s) => !s.startsWith('site:')).slice(0, exclusionCount).map((s) => `-${plainTerm(s)}`).filter((s) => s !== '-');

  const prefix = [entryQuery, ...siteFilters].filter(Boolean);
  const offset = roleOffset(entry, roles.length);
  const ordered = [...roles.slice(offset), ...roles.slice(0, offset)];
  const queries = [];
  for (const group of chunk(ordered, groupSize).slice(0, groupCount)) {
    const parts = [...prefix, ...group.map(plainTerm)];
    if (skills.length) parts.push(...skills);
    if (locations.length) parts.push(...locations);
    parts.push(...excludes);
    const query = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (query && !queries.includes(query)) queries.push(query);
  }
  return queries;
}

/**
 * Brave's web SERP currently returns host-less `/go/v1/...` cloaking links.
 * The interstitial page names the real destination in an anchor with class
 * `destination`. Read that anchor only; never follow the cloak redirect or
 * accept an unrelated URL from the page.
 * @param {string} html
 * @param {string[]} allowedHosts
 */
export function destinationFromBraveCloak(html, allowedHosts = []) {
  const text = String(html || '');
  const match = text.match(/<a[^>]+class=["'][^"']*destination[^"']*["'][^>]+href=["']([^"']+)["']/i)
    || text.match(/<a[^>]+href=["']([^"']+)["'][^>]+class=["'][^"']*destination[^"']*["']/i);
  if (!match?.[1]) return null;
  const normalized = normalizeJobUrl(decodeEntities(match[1]));
  if (!normalized || isBlockedHost(normalized.host)) return null;
  const allowed = stringList(allowedHosts).map(bareHost);
  // With an explicit site filter the destination must match it. The ATS
  // fallback exists only for the broad "direct career pages" stream, which
  // carries no site filter.
  if (allowed.length && !hostIsOneOf(normalized.host, allowed)) return null;
  return normalized.url;
}

/** @param {string} host */
export function isBlockedHost(host, extra = []) {
  return hostIsOneOf(host, [...BLOCKED_AGGREGATORS, ...stringList(extra).map((h) => bareHost(h))]);
}

/**
 * Skip employers already tracked directly in portals.yml or already recorded in
 * data/pipeline.md. ATS hosts are never host-matched, because one ATS hosts
 * hundreds of distinct employers.
 * @param {{url: string, host: string}} jobUrl
 * @param {string} company
 * @param {ReturnType<typeof readSearchProfile>} profile
 */
export function isKnownEmployer(jobUrl, company, profile) {
  if (profile.seenUrls.has(jobUrl.url)) return true;
  if (!hostIsOneOf(jobUrl.host, ATS_HOST_SUFFIXES)) {
    for (const tracked of profile.trackedCompanies) {
      if (tracked.host && hostIsOneOf(jobUrl.host, [tracked.host])) return true;
    }
  }
  const normalizedCompany = normalizeCompany(company);
  if (!normalizedCompany) return false;
  return profile.trackedCompanies.some((tracked) => {
    const trackedName = normalizeCompany(tracked.name);
    return trackedName.length >= 4 && (trackedName === normalizedCompany || trackedName.includes(normalizedCompany));
  });
}

/** @param {string} value */
export function normalizeCompany(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(inc|ltd|limited|gmbh|corp|corporation|technologies|technology|tech|labs|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @param {string} slug */
function humanize(slug) {
  let value = slug;
  try { value = decodeURIComponent(value); } catch { /* keep raw */ }
  value = value.replace(/[-_]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  if (!value || /^(jobs?|careers?|external|all|global|job posting)$/i.test(value)) return '';
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Derive an employer from the search result before falling back to an ATS slug.
 * @param {Record<string, any>} result
 * @param {{host: string, parsed: URL} | null} jobUrl
 */
export function companyFromResult(result, jobUrl) {
  const title = decodeEntities(String(result?.title || ''));
  const at = title.match(/\s+(?:@|at)\s+([^|–—]+?)(?:\s+[-–—|]\s+|\s*$)/i);
  if (at?.[1]) return at[1].trim();
  const suffix = title.match(/\s+[-–—|]\s+([^|–—]+?)(?:\s+[-–—|]\s+(?:Jobs?|Careers?|Hiring|Ashby|Lever|Greenhouse|Workable)|$)/);
  if (suffix?.[1] && !/^(jobs?|careers?|hiring)$/i.test(suffix[1].trim())) return suffix[1].trim();

  if (jobUrl) {
    const parts = jobUrl.parsed.pathname.split('/').filter(Boolean);
    if (hostIsOneOf(jobUrl.host, ['ashbyhq.com', 'lever.co', 'greenhouse.io', 'workable.com']) && parts[0]) {
      return humanize(parts[0]);
    }
    if (hostIsOneOf(jobUrl.host, ['smartrecruiters.com']) && parts[0] === 'job' && parts[2]) {
      return humanize(parts[2].replace(/-[0-9a-f]{6,}$/i, ''));
    }
  }
  return '';
}

/** @param {string} title */
export function cleanTitle(title) {
  let value = decodeEntities(String(title || ''));
  value = value.replace(/\s+(?:@|at)\s+[^|–—]+?(?=\s+[-–—|]\s+|$)/i, '');
  value = value.replace(/\s+[-–—|]\s+(?:Jobs?|Careers?|Hiring|Ashby|Lever|Greenhouse|Workable|Workday)$/i, '');
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Pick the first configured location named in a search result. An absent
 * location stays empty: scan.mjs's own location and country-eligibility gates
 * decide that case from the job text rather than a provider-side guess.
 * @param {string} text
 * @param {ReturnType<typeof readSearchProfile>} profile
 */
export function locationFromResult(text, profile) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (!value) return '';
  const candidates = [
    ...profile.locations,
    'Bengaluru', 'Bangalore', 'Hyderabad', 'Pune', 'Delhi', 'Noida', 'Chennai', 'Kolkata',
  ];
  for (const candidate of candidates) {
    const re = new RegExp(`\\b${candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(value)) return candidate;
  }
  return '';
}

/** @param {Record<string, any>} result @returns {number | undefined} */
export function postedAtFromResult(result) {
  const raw = result?.publishedDate || result?.pubdate;
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : undefined;
}

// ── Listing-page expansion ──────────────────────────────────────────
// A web index often points at "2,500 Full Stack Developer Jobs in India"
// rather than at a requisition. That is a search result, not a job lead.
// These helpers split the two: an index page is fetched once, its public HTML
// anchors are read for individual posting URLs, and the index URL itself is
// never staged. Nothing here follows a login, solves a CAPTCHA or guesses an
// employer: a link with no attributable title is dropped.

const LISTING_LAST_SEGMENTS = Object.freeze([
  'jobs', 'job', 'careers', 'career', 'openings', 'positions', 'search', 'results',
  'browse', 'find', 'find-jobs', 'job-search', 'all', 'index', 'list', 'listing',
]);
const DETAIL_JOB_SEGMENTS = Object.freeze([
  'job', 'jobs', 'career', 'careers', 'opening', 'openings', 'position', 'positions',
  'job-posting', 'jobposting', 'requisition', 'req', 'vacancy', 'vacancies',
]);
// `/jobs/role/python-developer/1-3-years` is a filtered index, not a posting.
const INDEX_SUBSEGMENTS = new Set([
  'role', 'roles', 'company', 'companies', 'category', 'categories', 'location',
  'locations', 'tag', 'tags', 'search', 'results', 'browse', 'list', 'listing',
  'salary', 'experience', 'fresher', 'jobs', 'job', 'all',
]);
const AGGREGATE_INDEX_SEGMENT_RE = /(?:jobs?-in|jobs?-at|jobs?-near|all-jobs?|job-list|jobs-list|job-search|search-results)/i;
// A number followed by `years` is seniority, not a job count. Reject that
// reading before the proximity match, or a real requisition titled "5+ years"
// would be mistaken for an index and dropped.
const COUNT_AGGREGATE_RE = /(?:\b\d[\d,]*k?\+?(?!\s*(?:years?|yrs?|months?|mos?|days?|hours?|%|k\b))[^|•\n]{0,60}\b(?:jobs?|openings?|vacancies|roles|positions|developers?|engineers?)\b|\b(?:jobs?|openings?|vacancies|roles|positions)\b[^|•\n]{0,60}\b\d[\d,]*k?\+?(?!\s*(?:years?|yrs?|months?|mos?|days?|hours?|%|k\b))|\bhiring\s+\d+|\b(?:top|latest|new)\s+\d*\s*(?:jobs?|openings?)\b)/i;
const NON_JOB_ANCHOR_RE = /^(?:home|about(?:\s+us)?|contact(?:\s+us)?|login|log\s+in|sign\s*in|register|careers?|jobs?|all\s+jobs?|browse\s+jobs?|view\s+all|apply|search|filter|subscribe|newsletter|privacy|terms|faq|help|blog|more|next|previous|back)\b/i;
// An index page can sit under a job-ish path and still be an index: the anchor
// reads "Python Developer jobs in India", not a requisition title. Reject that
// shape on expansion even though isJobDetailUrl() accepted the URL.
const AGGREGATE_TITLE_RE = /\b(?:jobs|openings|vacancies)\b|\b(?:top|latest|new)\s+(?:\d+\s+)?jobs?\b/i;
const GEOGRAPHY_TAIL_RE = /^(?:india|mumbai|bangalore|bengaluru|hyderabad|delhi|pune|chennai|kolkata|remote|worldwide|usa|uk|europe)$/i;
// Some public pages publish a meta description that is really a CSS/HTML
// fragment. Never pass that off as a source-backed job description.
const MARKUP_ARTIFACT_RE = /\b(?:class|style|src|href|aria-[\w-]+|data-[\w-]+)\s*=|\bopacity-\d+\b|\b(?:flex|grid|absolute|relative|inset)-(?:\d+|\[)/i;

/** @param {unknown} text */
export function isAggregateSnippet(text) {
  return COUNT_AGGREGATE_RE.test(String(text || '').replace(/\s+/g, ' '));
}

/** @param {string} html */
export function stripHtml(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      // A context window can end inside a tag; drop that fragment so an
      // attribute like `href=` is never mistaken for job prose.
      .replace(/<[^>]*$/, ' '),
    { text: true },
  ).replace(/\s+/g, ' ').trim();
}

/**
 * Whether a URL points at one requisition rather than a list of them. ATS
 * hosts get a stricter shape check; direct employer URLs need a job-ish path
 * segment followed by a specific slug or id.
 * @param {unknown} raw
 */
export function isJobDetailUrl(raw) {
  const n = normalizeJobUrl(raw);
  if (!n) return false;
  const parts = n.parsed.pathname.split('/').filter(Boolean);
  if (parts.length === 0) return false;
  const last = decodeURIComponent(parts.at(-1) || '').toLowerCase();
  if (LISTING_LAST_SEGMENTS.includes(last) || AGGREGATE_INDEX_SEGMENT_RE.test(last)) return false;

  const jobish = parts.findIndex((part) => DETAIL_JOB_SEGMENTS.includes(part.toLowerCase()));
  if (jobish >= 0 && parts.length > jobish + 1) {
    if (parts.slice(jobish + 1).some((part) => INDEX_SUBSEGMENTS.has(part.toLowerCase()))) return false;
    const tailLast = decodeURIComponent(parts.at(-1) || '').toLowerCase();
    return /\d+|[a-z0-9]{4,}/i.test(tailLast) && !LISTING_LAST_SEGMENTS.includes(tailLast);
  }
  if (hostIsOneOf(n.host, ATS_HOST_SUFFIXES)) {
    return /\/[^/]+\/\d+$/.test(n.parsed.pathname) || /\/jobs?\/[^/]+\/\d+$/.test(n.parsed.pathname);
  }
  return false;
}

/**
 * Whether a search-hit URL is a listing/search page that must be expanded
 * before it can count as a lead. A count in the title is decisive even when
 * the path happens to look like a detail URL.
 * @param {unknown} raw
 * @param {string} [title]
 * @param {string} [content]
 */
export function looksLikeAggregate(raw, title = '', content = '') {
  const n = normalizeJobUrl(raw);
  if (!n) return false;
  const text = `${title} ${content}`.replace(/\s+/g, ' ').slice(0, 500);
  if (COUNT_AGGREGATE_RE.test(text)) return true;
  if (isJobDetailUrl(n.url)) return false;
  const path = n.parsed.pathname.toLowerCase();
  if (/(?:^|\/)(?:jobs?|careers?|openings?|positions|search|results|browse)(?:\/|$)/.test(path)) return true;
  if (/(?:^|[?&])(?:q|query|keywords|search|l|location)=/i.test(n.parsed.search)) return true;
  return /\b(?:jobs?|openings?|careers?|hiring|vacancies)\b/i.test(title);
}

/**
 * Read individual posting links out of a public listing page. Only anchors that
 * look like a job URL and read like a job title survive; the surrounding text
 * supplies the location and a source-backed description snippet.
 * @param {string} html
 * @param {string} baseUrl
 * @param {{profile: ReturnType<typeof readSearchProfile>, allowedHosts?: string[],
 *   blockedHosts?: string[], max?: number}} opts
 */
export function jobLinksFromListing(html, baseUrl, opts) {
  const base = normalizeJobUrl(baseUrl);
  if (!base) return [];
  const profile = opts?.profile;
  const allowedHosts = stringList(opts?.allowedHosts).map(bareHost);
  const blockedHosts = stringList(opts?.blockedHosts).map(bareHost);
  const max = Math.max(1, Math.min(40, Number(opts?.max) || 12));
  const out = [];
  const seen = new Set();
  const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRe.exec(String(html || ''))) !== null && out.length < max) {
    const hrefMatch = match[1].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!hrefMatch) continue;
    const href = decodeEntities(hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '', { bareNumeric: true });
    if (!href || /^(?:javascript|mailto|tel|data):/i.test(href.trim())) continue;
    let absolute;
    try { absolute = new URL(href, base.url); } catch { continue; }
    const jobUrl = normalizeJobUrl(absolute.toString());
    if (!jobUrl || !isJobDetailUrl(jobUrl.url)) continue;
    if (isBlockedHost(jobUrl.host, blockedHosts)) continue;
    const sameHost = jobUrl.host === base.host;
    const siteAllowed = allowedHosts.length > 0 && hostIsOneOf(jobUrl.host, allowedHosts);
    const atsHost = hostIsOneOf(jobUrl.host, ATS_HOST_SUFFIXES);
    if (!sameHost && !siteAllowed && !atsHost) continue;
    if (seen.has(jobUrl.url)) continue;

    const anchorText = stripHtml(match[2]);
    if (!anchorText || NON_JOB_ANCHOR_RE.test(anchorText)) continue;
    // A plural "jobs" title or a geography tail is a count/index page, even
    // when the path shape passed isJobDetailUrl(). Keep it out of staging.
    if (AGGREGATE_TITLE_RE.test(anchorText)) continue;
    const tail = jobUrl.parsed.pathname.split('/').filter(Boolean).at(-1) || '';
    if (GEOGRAPHY_TAIL_RE.test(tail)) continue;
    const title = cleanTitle(anchorText) || humanize(tail);
    if (!title || title.length > 180) continue;
    const context = stripHtml(String(html).slice(
      Math.max(0, match.index - 250),
      Math.min(String(html).length, match.index + match[0].length + 400),
    )).slice(0, 600);
    seen.add(jobUrl.url);
    out.push({
      url: jobUrl.url,
      host: jobUrl.host,
      title,
      snippet: cleanDescription(context),
      location: locationFromResult(`${anchorText} ${context}`, profile),
    });
  }
  return out;
}

/** @param {unknown} value */
function attr(value, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = String(value || '').match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '', { bareNumeric: true }).trim() : '';
}

/** @param {unknown} node @param {any[]} out */
function jsonLdNodes(node, out = []) {
  if (Array.isArray(node)) {
    for (const item of node) jsonLdNodes(item, out);
  } else if (node && typeof node === 'object') {
    out.push(node);
    if (node['@graph']) jsonLdNodes(node['@graph'], out);
  }
  return out;
}

/** @param {unknown} value @param {number} [minLength] */
function cleanDescription(value, minLength = 20) {
  const text = stripHtml(String(value || ''));
  if (text.length < minLength || MARKUP_ARTIFACT_RE.test(text)) return '';
  return text.slice(0, 2_000);
}

/**
 * Best-effort, source-backed text for one individual posting. JSON-LD is the
 * first choice; meta description and main/article text are fallbacks. When a
 * page publishes none of them, the caller keeps the listing-card snippet
 * instead of inventing prose.
 * @param {string} html
 */
export function jobDetailsFromHtml(html) {
  const text = String(html || '');
  const details = {};
  for (const script of text.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(script[1].trim()); } catch { continue; }
    for (const node of jsonLdNodes(data)) {
      const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      if (!types.some((type) => String(type).toLowerCase() === 'jobposting')) continue;
      if (typeof node.description === 'string') details.description = cleanDescription(node.description);
      if (typeof node.datePosted === 'string') details.postedAt = Date.parse(node.datePosted) || undefined;
      break;
    }
    if (details.description) break;
  }
  if (!details.description) {
    for (const meta of text.matchAll(/<meta\b([^>]+)>/gi)) {
      const key = attr(meta[1], 'name').toLowerCase() || attr(meta[1], 'property').toLowerCase();
      if (key !== 'description' && key !== 'og:description' && key !== 'twitter:description') continue;
      const content = cleanDescription(attr(meta[1], 'content'));
      if (content) { details.description = content; break; }
    }
  }
  if (!details.description) {
    const main = text.match(/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i);
    const content = cleanDescription(main?.[1] || '', 60);
    if (content) details.description = content;
  }
  if (!details.postedAt) {
    const time = text.match(/<time\b([^>]*)\bdatetime\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const raw = time?.[2] || time?.[3];
    const ms = raw ? Date.parse(decodeEntities(raw)) : Number.NaN;
    if (Number.isFinite(ms)) details.postedAt = ms;
  }
  return details;
}
