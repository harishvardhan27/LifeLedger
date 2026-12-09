// Verifies every `import { x } from './y.js'` points at a real file that exports x.
// Usage: node scripts/check-imports.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})(path.join(root, 'js'));

const exportsOf = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) m[1].split(',').forEach((n) => names.add(n.trim().split(/\s+as\s+/).pop()));
  exportsOf.set(path.resolve(f), names);
}

let problems = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const rel = path.relative(root, f);
  for (const m of src.matchAll(/import\s+\{([^}]+)\}\s+from\s+'([^']+)'/g)) {
    const ex = exportsOf.get(path.resolve(path.dirname(f), m[2]));
    if (!ex) { console.error(`${rel}: missing file ${m[2]}`); problems++; continue; }
    for (let n of m[1].split(',')) {
      n = n.trim().split(/\s+as\s+/)[0];
      if (n && !ex.has(n)) { console.error(`${rel}: '${n}' is not exported by ${m[2]}`); problems++; }
    }
  }
  for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s+'([^']+)'/g)) {
    const ex = exportsOf.get(path.resolve(path.dirname(f), m[2]));
    if (!ex) { console.error(`${rel}: missing file ${m[2]}`); problems++; continue; }
    const body = src.replace(/^import .*$/gm, '');
    for (const u of body.matchAll(new RegExp(`(?<![\\w$./'"-])${m[1]}\\.([A-Za-z_$][\\w$]*)`, 'g'))) {
      if (!ex.has(u[1])) { console.error(`${rel}: '${m[1]}.${u[1]}' is not exported by ${m[2]}`); problems++; }
    }
  }
}

// Every module must also be precached by the service worker, or the app breaks offline.
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
for (const f of files) {
  const rel = './' + path.relative(root, f).split(path.sep).join('/');
  if (!sw.includes(`'${rel}'`)) { console.error(`sw.js: ${rel} is not in the offline SHELL list`); problems++; }
}

// App version and service worker cache version must match.
const ver = fs.readFileSync(path.join(root, 'js', 'version.js'), 'utf8').match(/'([\d.]+)'/)?.[1];
if (!sw.includes(`ll-v${ver}'`)) { console.error(`Version mismatch: js/version.js is ${ver} but sw.js VERSION differs`); problems++; }

console.log(problems ? `${problems} problem(s) found` : `OK — ${files.length} modules checked`);
process.exit(problems ? 1 : 0);
