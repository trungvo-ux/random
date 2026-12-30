// Dev helper: serves the repo, opens a page in headless Chromium, runs steps, takes screenshots.
//   node tools/shot.mjs <path> [--size 1280x800] [--dpr 1] [--touch] [--steps file.mjs] [--wait ms] [--out name]
// A steps file: export default async ({ page, shot, sleep }) => { await page.mouse.move(..); await shot('after') }
// Shots land in .shots/. Console errors, page errors and failed requests are printed; exit code 1 if there were any.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const a = process.argv.slice(2); const opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root)) { r.writeHead(403).end(); return; } if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }); });
await new Promise(r => srv.listen(0, r));
const [w, h] = opt('size', '1280x800').split('x').map(Number);
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +opt('dpr', 1), hasTouch: a.includes('--touch'), isMobile: a.includes('--touch'), reducedMotion: a.includes('--reduced') ? 'reduce' : 'no-preference' });
const page = await ctx.newPage(); let bad = 0;
page.on('console', m => { if (m.type() === 'error') { bad++; console.log('[console.error]', m.text()); } else if (a.includes('--verbose')) console.log('[' + m.type() + ']', m.text()); });
page.on('pageerror', e => { bad++; console.log('[pageerror]', e.stack || e.message); });
page.on('requestfailed', r => console.log('[requestfailed]', r.url(), r.failure()?.errorText));
const out = path.join(root, '.shots'); fs.mkdirSync(out, { recursive: true }); const base = opt('out', 'shot');
const shot = async (n = '') => { const f = path.join(out, base + (n ? '-' + n : '') + '.png'); await page.screenshot({ path: f, timeout: 120000 }); console.log(f); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
try { await page.goto(`http://localhost:${srv.address().port}/${a[0].replace(/^\//, '')}`, { waitUntil: 'load' }); await sleep(+opt('wait', 1500));
  const s = opt('steps'); if (s) await (await import(pathToFileURL(path.resolve(s)))).default({ page, shot, sleep, ctx }); else await shot();
} finally { await b.close(); srv.close(); }
process.exit(bad ? 1 : 0);
