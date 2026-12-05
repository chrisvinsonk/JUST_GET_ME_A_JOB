async (page) => {
  try {
    const fs = require('fs');
    const txt = fs.readFileSync('.career-ops.env', 'utf8');
    const line = txt.split('\n').find(l => l.startsWith('CAREER_OPS_ACCOUNT_PASSWORD='));
    return { require: true, hasPassword: !!line, length: line ? line.split('=').slice(1).join('=').length : 0 };
  } catch (e) {
    return { require: false, error: String(e && e.message || e) };
  }
}
