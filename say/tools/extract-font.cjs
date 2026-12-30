// Build-time only. Pulls the outlines we use out of Gasoek One (SIL OFL 1.1) into js/glyphs.js.
//   npm i opentype.js wawoff2 @fontsource/gasoek-one   then   node extract-font.cjs <node_modules>
const fs = require('fs'), path = require('path');
const nm = path.resolve(process.argv[2]);
const ot = require(path.join(nm, 'opentype.js'));
const dir = path.join(nm, '@fontsource/gasoek-one/files');
const wawoff = require(path.join(nm, 'wawoff2'));
const load = async f => { const b = Buffer.from(await wawoff.decompress(fs.readFileSync(path.join(dir, f)))); return ot.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
(async () => {
const font = await load('gasoek-one-latin-400-normal.woff2');
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?.,\'-&*:+%$#@/()"ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜßŒ';
const k = 1000 / font.unitsPerEm, r = n => Math.round(n * k), out = {};
for (const c of chars) {
  const g = font.charToGlyph(c); if (!g || g.index === 0) { console.warn('missing', c); continue; }
  let d = ''; for (const s of g.path.commands) d += s.type + (s.type === 'Z' ? '' : (s.x1 != null ? r(s.x1) + ' ' + r(s.y1) + ' ' : '') + (s.x2 != null ? r(s.x2) + ' ' + r(s.y2) + ' ' : '') + r(s.x) + ' ' + r(s.y));
  out[c] = [r(g.advanceWidth), d];
}
fs.writeFileSync(path.join(__dirname, '../js/glyphs.js'),
`// Outlines from Gasoek One (Copyright 2022 The Gasoek Project Authors, github.com/JAMO-TYPEFACE/Gasoek), SIL Open Font License 1.1 (see ../font/OFL.txt).
// Each entry: [advance, path], 1000 units to the em, y up. Made by tools/extract-font.cjs.
export const GLYPHS = {\n${Object.entries(out).map(([c, v]) => JSON.stringify(c) + ':' + JSON.stringify(v)).join(',\n')}\n};\n`);
const H = font.charToGlyph('H').getBoundingBox(); console.log('cap', H.y2 * k, Object.keys(out).length, "glyphs");
})();
