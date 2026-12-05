import http from 'node:http';
import fs from 'node:fs';

const txt = fs.readFileSync('.career-ops.env', 'utf8');
const line = txt.split('\n').find(l => l.startsWith('CAREER_OPS_ACCOUNT_PASSWORD='));
let pw = line ? line.slice('CAREER_OPS_ACCOUNT_PASSWORD='.length).trim() : '';
if ((pw.startsWith('"') && pw.endsWith('"')) || (pw.startsWith("'") && pw.endsWith("'"))) pw = pw.slice(1, -1);

http.createServer((req, res) => {
  if (req.url === '/pw') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(pw);
  } else if (req.url === '/meta') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      length: pw.length,
      lower: /[a-z]/.test(pw),
      upper: /[A-Z]/.test(pw),
      digit: /\d/.test(pw),
      special: /[^A-Za-z0-9]/.test(pw),
    }));
  } else {
    res.writeHead(404); res.end();
  }
}).listen(47391, '127.0.0.1', () => console.log('credential bridge ready'));
