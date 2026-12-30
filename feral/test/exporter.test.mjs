// node --test feral/test/
// The last test runs the exported HTML, CSS and JS as a plain page in Chromium. It is skipped where Playwright is not installed.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { exportComponent, inksOf, luminance } from '../js/exporter.js';
import { CONTROLS, GENES, pureBred, breed, nameOf } from '../js/genome.js';
const req = createRequire(import.meta.url), maybe = name => { try { return req(name); } catch { return null; } };

const crowd = [];
for (const c of CONTROLS) for (let s = 1; s <= 6; s++) crowd.push(pureBred(c, s));
for (let i = 0; i < 80; i++) crowd.push(breed(crowd[i % crowd.length], crowd[(i * 7 + 3) % crowd.length], i + 1));
for (const c of CONTROLS) for (const v of [0, 1]) crowd.push({ ...pureBred(c), ...Object.fromEntries(GENES.map(k => [k, v])) });

const SEMANTICS = {
  toggle: [/type="checkbox" role="switch"/], slider: [/type="range"/], checkbox: [/type="checkbox"/], button: [/<button type="button"/], radio: [/<fieldset/, /<legend>/, /type="radio"/],
  spinner: [/role="status"/, /<button[^>]*aria-label=/], stepper: [/role="group" aria-label=/, /type="number"/, /aria-label="More/], input: [/<label/, /type="text"/],
};

test('every export is parseable, semantic, small and free of holes', () => {
  for (const g of crowd) {
    const { name, html, css, js, react } = exportComponent(g);
    new Function(js);
    assert.match(name, /^[a-z]+(-[a-z]+)*$/);
    for (const text of [html, css, js, react]) assert.doesNotMatch(text, /undefined|NaN|\[object/, `${name} has a hole in it`);
    for (const role of SEMANTICS[g.control]) assert.match(html, role);
    assert.ok(html.includes(name) && css.includes(`.${name} {`) && js.includes(`.${name}`), 'one class name everywhere');
    assert.equal(css.split('{').length, css.split('}').length);
    assert.match(css, /:focus-visible/);
    assert.match(css + js, /prefers-reduced-motion/);
    assert.match(css, /--squash: [\d.]+;/);
    assert.match(css, /--spring: linear\(0, .*, 1\);|--stiffness: \d+;\n {2}--damping: [\d.]+;/);
    assert.ok(js.length < 4500 && css.length < 3600, `${name}: ${js.length} js, ${css.length} css`);
    assert.doesNotMatch(js, /\bimport\b|eval\(/);
  }
});

test('the exported spring is the creature’s spring', () => {
  const limp = exportComponent({ ...pureBred('toggle'), damping: 0 }).css, dead = exportComponent({ ...pureBred('toggle'), damping: 1 }).css;
  const peak = css => Math.max(...css.match(/linear\((.*)\)/)[1].split(', ').map(parseFloat));
  assert.ok(peak(limp) > 1.6); assert.ok(peak(dead) <= 1.001);
});

test('text on the creature’s colours clears 4.5:1 for every hue', () => {
  const lum = hsl => { const [h, s, l] = hsl.match(/[\d.]+/g).map(Number); return luminance(h, s / 100, l / 100); };
  for (let h = 0; h < 360; h += 5) {
    const k = inksOf({ ...pureBred('toggle'), hue: h, hue2: (h + 130) % 360 }), ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
    for (const field of ['body', 'accent', 'plate', 'ground']) assert.ok(ratio(k[field], k.ink) >= 4.5, `${field} at hue ${h}: ${ratio(k[field], k.ink).toFixed(2)}`);
  }
});

test('React exports are valid JSX', { skip: !maybe('typescript') && 'typescript is not installed' }, () => {
  const ts = maybe('typescript');
  for (const g of crowd) {
    const { react } = exportComponent(g), out = ts.transpileModule(react, { reportDiagnostics: true, fileName: 'x.jsx', compilerOptions: { jsx: ts.JsxEmit.React, target: 99, module: 99, allowJs: true } });
    assert.deepEqual(out.diagnostics.map(d => d.messageText), []);
    assert.doesNotMatch(react, / class=| maxlength=| checked | value="/);
  }
});

test('all eight controls work as exported', { skip: !maybe('playwright') && 'playwright is not installed', timeout: 120000 }, async () => {
  const browser = await maybe('playwright').chromium.launch(); const page = await browser.newPage({ viewport: { width: 500, height: 400 } }); const errors = []; page.on('pageerror', e => errors.push(e.message));
  const last = () => page.evaluate(() => window.out.at(-1)), wait = ms => page.waitForTimeout(ms);
  const drive = {
    async toggle() { await page.getByRole('switch', { name: 'Night' }).click(); assert.equal(await last(), true); await page.keyboard.press('Space'); assert.equal(await last(), false); },
    async checkbox() { await page.getByRole('checkbox', { name: 'Flowers open' }).click(); assert.equal(await last(), true); },
    async slider() {
      const s = page.getByRole('slider', { name: 'Wind' }); await s.focus(); await page.keyboard.press('End'); assert.equal(await last(), 1); await page.keyboard.press('ArrowLeft'); assert.equal(await last(), .99);
      await wait(1500); assert.ok(Math.abs(await page.evaluate(() => +getComputedStyle(document.body.firstElementChild).getPropertyValue('--at')) - .99) < .01, 'the bead arrives');
    },
    async button() { const b = page.getByRole('button', { name: 'Throw seed' }); await b.click(); assert.equal(await last(), 1); await b.press('Enter'); assert.equal(await last(), 2); assert.ok(await b.evaluate(e => 'pressed' in e.dataset), 'Enter squashes too'); },
    async radio() { await page.getByRole('radio', { name: 'Rain' }).click(); assert.equal(await last(), 1); await page.keyboard.press('ArrowRight'); assert.equal(await last(), 2); },
    async spinner() { await page.getByRole('button').click(); assert.ok(await last() > .3); assert.equal(await page.getByRole('status').textContent(), 'Still loading'); },
    async stepper() {
      await page.getByRole('button', { name: 'More' }).click(); assert.equal(await last(), 4); await page.getByRole('spinbutton').press('ArrowDown'); assert.equal(await last(), 3);
      for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Fewer' }).click({ force: true }); assert.equal(await last(), 0); assert.equal(await page.getByRole('button', { name: 'Fewer' }).getAttribute('aria-disabled'), 'true');
    },
    async input() { await page.getByRole('textbox', { name: 'Word for the grass' }).fill('MOSS'); assert.equal(await last(), 'MOSS'); },
  };
  try {
    for (const c of CONTROLS) {
      const { html, css, js } = exportComponent(pureBred(c, 3));
      await page.setContent(`<!DOCTYPE html><title>x</title><style>${css}</style><body>${html}<script>window.out = []; console.log = v => out.push(v);${js}</script>`);
      await drive[c](); assert.deepEqual(errors, [], c);
    }
  } finally { await browser.close(); }
});
