// Builds dist/index.html: one self-contained file (CSS + JS inlined). Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const qr = readFileSync(require.resolve('qrcode-generator/qrcode.js'), 'utf8');
const parts = {
  '/*CSS*/': read('./src/styles.css'), '/*LCSS*/': read('./src/landing.css'), '/*QRLIB*/': qr,
  '/*SOLVER*/': read('./src/solver.js'), '/*DATA*/': read('./src/data.js'), '/*ICONS*/': read('./src/icons.js'),
  '/*VIEW3D*/': read('./src/view3d.js'), '/*LANDING*/': read('./src/landing.js'), '/*APP*/': read('./src/app.js')
};
let html = read('./src/index.template.html');
for (const [k, v] of Object.entries(parts)) html = html.split(k).join(v.replace(/<\/script>/g, '<\\/script>'));
mkdirSync(new URL('./dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('./dist/index.html', import.meta.url), html);
console.log(`dist/index.html ${Math.round(html.length / 1024)} KB`);
