#!/usr/bin/env node
// Draft-only application mail helper.
//
// SAFETY CONTRACT: this file contains NO send path. It can build RFC2822
// messages, write them as local .eml files, and create Gmail *drafts* through
// users.drafts.create. It never calls users.messages.send and never clicks a
// Send button. The candidate reviews and sends each draft personally.
//
// Commands:
//   prepare --report N --to EMAIL --subject TEXT [--body FILE] [--attach PDF]...
//   render [N]                       write .eml files to output/mail-drafts/
//   auth                             one-time OAuth consent -> refresh token
//   upload [--yes] [N]               create Gmail drafts (NOT send)
//   status                           list draft sources and upload state
//
// Secrets live in .career-ops.env (gitignored). Env names:
//   GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.CAREER_OPS_DATA_DIR || process.env.CAREER_OPS_ROOT || ROOT;
const DRAFT_DIR = path.join(DATA, 'data', 'mail-drafts');
// Rendered draft files are deliverables, so they sit directly in output/.
// check-output-names.mjs only audits PDF/HTML/TEX/MD names, so .eml is ignored.
const EML_DIR = path.join(ROOT, 'output');
const ENV_PATH = path.join(DATA, '.career-ops.env');
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.compose';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_ROOT = 'https://gmail.googleapis.com/gmail/v1/users/me';

const argv = process.argv.slice(2);
const cmd = argv[0] || 'status';
const get = (name, fallback = undefined) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? (argv[i + 1] || '') : fallback;
};
const has = (name) => argv.includes(`--${name}`);

function loadEnvFile() {
  const out = {};
  for (const p of [ENV_PATH, path.join(ROOT, '.env')]) {
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return out;
}
const env = { ...loadEnvFile(), ...process.env };

function profile() {
  const p = path.join(DATA, 'config', 'profile.yml');
  if (!fs.existsSync(p)) throw new Error(`Missing ${p}`);
  return yaml.load(fs.readFileSync(p, 'utf8')) || {};
}

function draftFiles() {
  fs.mkdirSync(DRAFT_DIR, { recursive: true });
  return fs.readdirSync(DRAFT_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(DRAFT_DIR, f));
}

function b64url(s) {
  return Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function mimeMessage({ from, to, subject, body, attachments }) {
  const boundary = `careerops_${crypto.randomBytes(12).toString('hex')}`;
  const lines = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(body, 'utf8').toString('base64').replace(/(.{76})/g, '$1\n'),
  ];
  for (const file of attachments || []) {
    if (!fs.existsSync(file)) throw new Error(`Attachment not found: ${file}`);
    const data = fs.readFileSync(file).toString('base64').replace(/(.{76})/g, '$1\n');
    lines.push(
      `--${boundary}`,
      `Content-Type: application/pdf; name="${path.basename(file)}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${path.basename(file)}"`,
      '',
      data,
    );
  }
  lines.push(`--${boundary}--`, '');
  return lines.join('\r\n');
}

function resolveBody(draft) {
  if (draft.bodyFile && fs.existsSync(draft.bodyFile)) return fs.readFileSync(draft.bodyFile, 'utf8');
  return draft.body || '';
}

function sender() {
  const c = profile().candidate || {};
  if (!c.email || !c.full_name) throw new Error('candidate.email / full_name missing from config/profile.yml');
  return `${c.full_name} <${c.email}>`;
}

async function exchange(code, extra = {}) {
  const body = new URLSearchParams({
    client_id: env.GMAIL_CLIENT_ID || '',
    client_secret: env.GMAIL_CLIENT_SECRET || '',
    redirect_uri: extra.redirect_uri || env.GMAIL_REDIRECT_URI || 'http://localhost:39741/callback',
    ...(extra.refresh_token
      ? { grant_type: 'refresh_token', refresh_token: extra.refresh_token }
      : { grant_type: 'authorization_code', code }),
    ...(extra.code_verifier ? { code_verifier: extra.code_verifier } : {}),
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Token exchange failed: ${JSON.stringify(json)}`);
  return json;
}

function appendRefreshToken(token) {
  let text = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  if (!text.endsWith('\n') && text) text += '\n';
  text += `# Gmail draft-only OAuth (created ${new Date().toISOString()}); scope ${GMAIL_SCOPE}\n`;
  text += `GMAIL_REFRESH_TOKEN=${token}\n`;
  fs.writeFileSync(ENV_PATH, text, { mode: 0o600 });
  fs.chmodSync(ENV_PATH, 0o600);
}

async function cmdAuth() {
  if (!env.GMAIL_CLIENT_ID || !env.GMAIL_CLIENT_SECRET) {
    throw new Error('Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .career-ops.env first (OAuth Desktop client).');
  }
  const redirectUri = env.GMAIL_REDIRECT_URI || 'http://localhost:39741/callback';
  const state = crypto.randomBytes(16).toString('hex');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', env.GMAIL_CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', GMAIL_SCOPE);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', state);
  console.log('Open this URL, consent, then the browser will return to localhost:\n' + url.toString());

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://localhost');
      if (u.searchParams.get('state') !== state) {
        res.writeHead(400).end('state mismatch');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Consent received. You can close this tab; no email was sent.');
      server.close();
      resolve(u.searchParams.get('code'));
    });
    server.on('error', reject);
    server.listen(39741, '127.0.0.1');
  });
  if (!code) throw new Error('No authorization code returned.');
  const tokens = await exchange(code, { redirect_uri: redirectUri });
  if (!tokens.refresh_token) throw new Error('No refresh token returned; revoke prior grants and retry with prompt=consent.');
  appendRefreshToken(tokens.refresh_token);
  console.log(`Saved refresh token to ${ENV_PATH}. Scope: ${GMAIL_SCOPE} (drafts only).`);
}

async function accessToken() {
  if (!env.GMAIL_CLIENT_ID || !env.GMAIL_CLIENT_SECRET || !env.GMAIL_REFRESH_TOKEN) {
    throw new Error('Gmail OAuth not configured. Run: node career-ops-mail-drafts.mjs auth');
  }
  const tokens = await exchange('', { refresh_token: env.GMAIL_REFRESH_TOKEN });
  return tokens.access_token;
}

function cmdPrepare() {
  const report = get('report');
  const to = get('to');
  const subject = get('subject');
  if (!report || !to || !subject) throw new Error('prepare needs --report N --to EMAIL --subject TEXT');
  let attach = argv.filter((x, i) => argv[i - 1] === '--attach');
  if (!attach.length && has('attach')) attach = [];
  const bodyFile = get('body');
  const draft = {
    report: String(report).padStart(3, '0'),
    to,
    subject,
    bodyFile: bodyFile ? path.resolve(bodyFile) : null,
    body: bodyFile ? null : get('body-text', `Application for ${subject}`),
    attachments: attach.map((a) => path.resolve(a)),
    createdAt: new Date().toISOString(),
    state: 'local',
  };
  fs.mkdirSync(DRAFT_DIR, { recursive: true });
  const file = path.join(DRAFT_DIR, `${draft.report}-draft.json`);
  fs.writeFileSync(file, JSON.stringify(draft, null, 2) + '\n');
  console.log(`Draft source: ${file}`);
}

function cmdRender() {
  const only = argv[1] && !argv[1].startsWith('--') ? String(argv[1]).padStart(3, '0') : null;
  fs.mkdirSync(EML_DIR, { recursive: true });
  let n = 0;
  for (const file of draftFiles()) {
    const draft = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (only && draft.report !== only) continue;
    const eml = mimeMessage({ from: sender(), to: draft.to, subject: draft.subject, body: resolveBody(draft), attachments: draft.attachments });
    const out = path.join(EML_DIR, `${draft.report}-${draft.to.replace(/[^a-z0-9]/gi, '-')}.eml`);
    fs.writeFileSync(out, eml);
    console.log(`${draft.report} -> ${out}`);
    n++;
  }
  console.log(`Rendered ${n} local draft(s). Nothing was sent.`);
}

async function cmdUpload() {
  if (!has('yes')) throw new Error('Refusing to upload without explicit --yes. Upload creates drafts only; it never sends.');
  const only = argv[1] && !argv[1].startsWith('--') ? String(argv[1]).padStart(3, '0') : null;
  const token = await accessToken();
  let n = 0;
  for (const file of draftFiles()) {
    const draft = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (only && draft.report !== only) continue;
    if (draft.state === 'uploaded') {
      console.log(`${draft.report}: already uploaded (${draft.gmailDraftId})`);
      continue;
    }
    const eml = mimeMessage({ from: sender(), to: draft.to, subject: draft.subject, body: resolveBody(draft), attachments: draft.attachments });
    const res = await fetch(`${API_ROOT}/drafts`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: b64url(eml) } }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Draft ${draft.report} failed: ${JSON.stringify(json)}`);
    draft.state = 'uploaded';
    draft.gmailDraftId = json.id;
    draft.uploadedAt = new Date().toISOString();
    fs.writeFileSync(file, JSON.stringify(draft, null, 2) + '\n');
    console.log(`${draft.report}: Gmail draft ${json.id} created (NOT sent)`);
    n++;
  }
  console.log(`Created ${n} Gmail draft(s). No message was sent.`);
}

function cmdStatus() {
  const files = draftFiles();
  if (!files.length) console.log('No draft sources. Use: prepare --report N --to EMAIL --subject TEXT');
  for (const file of files) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    console.log(`${d.report} | ${d.state} | ${d.to} | ${d.subject} | attach=${d.attachments.length}`);
  }
}

try {
  if (cmd === 'prepare') cmdPrepare();
  else if (cmd === 'render') cmdRender();
  else if (cmd === 'auth') await cmdAuth();
  else if (cmd === 'upload') await cmdUpload();
  else if (cmd === 'status') cmdStatus();
  else throw new Error(`Unknown command: ${cmd}`);
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
