import http from 'node:http';
import fs from 'node:fs';

const sitesPath = '/private/var/folders/ck/hm2pxzt50ps5bpz6_4zxxp0m0000gn/T/opencode/newjds/workday-credentials.txt';
const envPath = '.career-ops.env';

function clean(s) {
  let v = s.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  return v;
}
const sitePw = {};
try {
  for (const line of fs.readFileSync(sitesPath, 'utf8').split('\n')) {
    const i = line.indexOf(':');
    if (i > -1 && line.trim() && !line.trim().startsWith('Workday')) {
      sitePw[line.slice(0, i).trim().toLowerCase()] = clean(line.slice(i + 1));
    }
  }
} catch {}
let generic = '';
try {
  const line = fs.readFileSync(envPath, 'utf8').split('\n').find(l => l.startsWith('CAREER_OPS_ACCOUNT_PASSWORD='));
  generic = line ? clean(line.slice('CAREER_OPS_ACCOUNT_PASSWORD='.length)) : '';
} catch {}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const site = (u.searchParams.get('site') || '').toLowerCase();
  const pw = sitePw[site] || generic;
  if (u.pathname === '/meta') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ site, found: !!sitePw[site], length: pw.length }));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(pw);
  }
}).listen(47392, '127.0.0.1', () => console.log('site credential bridge ready'));
