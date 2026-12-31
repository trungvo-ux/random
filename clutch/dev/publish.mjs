// Gathers the page for publishing: one script instead of 68, everything else as it is.   node dev/publish.mjs <out folder> <path to esbuild package>
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2]), esbuild = createRequire(import.meta.url)(path.resolve(process.argv[3]));
fs.mkdirSync(out, { recursive: true });
const r = await esbuild.build({ entryPoints: [root + '/js/main.js'], bundle: true, format: 'esm', minify: true, target: 'es2022', write: false, legalComments: 'none', alias: { three: root + '/vendor/three.module.min.js' }, plugins: [{ name: 'addons', setup(b) { b.onResolve({ filter: /^three\/addons\// }, a => ({ path: root + '/vendor/jsm/' + a.path.slice(13) })); } }] });
let js = r.outputFiles[0].text; js = js.replaceAll('"../../assets/', '"../assets/'); fs.mkdirSync(out + '/js', { recursive: true }); fs.writeFileSync(out + '/js/main.js', '// Clutch. three.js r184 is MIT licensed, see vendor/LICENSE.\n' + js);
fs.writeFileSync(out + '/index.html', fs.readFileSync(root + '/index.html', 'utf8').replace(/<script type="importmap">.*?<\/script>\n?/s, '')); for (const d of ['css', 'assets']) fs.cpSync(`${root}/${d}`, `${out}/${d}`, { recursive: true }); fs.mkdirSync(out + '/vendor', { recursive: true }); fs.copyFileSync(root + '/vendor/LICENSE', out + '/vendor/LICENSE');
console.log((js.length / 1024 | 0) + ' KB of script');
