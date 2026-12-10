const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const scanRoots = ['backend', 'frontend'];
const patterns = [
  [/\.\.\.req\.body/g, 'mass-assignment via req.body spread'],
  [/Math\.random\(\)/g, 'non-cryptographic randomness in backend'],
  [/origin\s*:\s*['"]\*['"]/g, 'wildcard CORS'],
  [/password\s*:\s*['"][^'"\n]+['"]/g, 'hardcoded password literal'],
  [/deleteMany\(\{\}\)/g, 'destructive deleteMany({})'],
  [/\/uploads\//g, 'direct upload URL/reference'],
  [/innerHTML\s*=\s*[^;]*\$\{/g, 'dynamic innerHTML template'],
];
const findings = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|html|json)$/.test(entry.name)) {
      const text = fs.readFileSync(full, 'utf8');
      for (const [re, label] of patterns) {
        if (re.test(text)) findings.push({ file: path.relative(root, full), label });
        re.lastIndex = 0;
      }
    }
  }
}
for (const r of scanRoots) walk(path.join(root, r));
if (findings.length) {
  console.log(JSON.stringify({ success: false, findings }, null, 2));
  process.exitCode = 2;
} else {
  console.log(JSON.stringify({ success: true, findings: [] }, null, 2));
}
