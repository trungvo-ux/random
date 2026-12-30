// Turns what was typed into things to put on the page. Pure.
import { DEFS, MANNERS, CONTRARY, COLOURS } from './words.js';
import { SYN, OPPOSITE, NAMES } from './lexicon.js';
import { PROPS } from './world.js';

const MORE = { very: 1.6, really: 1.6, super: 1.8, extremely: 2, so: 1.4, too: 1.5, quite: 1.2, incredibly: 2, ridiculously: 2.2, most: 1.7, more: 1.3, slightly: .5, somewhat: .6, barely: .4, kinda: .6, fairly: .8, rather: .9, almost: .5, less: .6, bit: .6 };
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2, pair: 2, few: 3, several: 4, some: 3, many: 5, dozen: 10, both: 2 };
const NOTS = new Set(['not', 'non', 'isnt', 'arent', 'never']);
const QUIET = new Set(['a', 'an', 'the', 'my', 'your', 'his', 'her', 'our', 'their', 'this', 'that', 'is', 'are', 'was', 'of', 'to', 'tied']);
const LINK = { and: 'tie', with: 'tie', plus: 'tie', '&': 'tie', '+': 'tie', on: 'on', over: 'on', onto: 'on', atop: 'on', under: 'under', in: 'under', behind: 'under' };
const NOT_PLURAL = /(ss|us|is|ous|as|os)$/;
const key = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&+]/g, '');

export function lookup(t) { return Object.hasOwn(DEFS, t) && t !== 'name' ? t : Object.hasOwn(SYN, t) ? SYN[t] : null; }
const tries = (stem) => [stem, stem + 'e', stem + 'y', stem.replace(/i$/, 'y'), stem.replace(/(.)\1$/, '$1')];
const find = stem => { if (stem.length < 2) return null; for (const s of tries(stem)) { const k = lookup(s); if (k) return { key: k, stem: s }; } return null; };

// One word -> { key, k (how much), inv (turned round), plural }
export function understand(raw) {
  const t = key(raw), out = { t, key: null, k: 1, inv: false, plural: false, shown: raw };
  if (!t) return out;
  if ((out.key = lookup(t))) { if (/s$/.test(t) && !Object.hasOwn(DEFS, t) && t.length > 3 && !NOT_PLURAL.test(t) && lookup(t.slice(0, -1))) { out.plural = true; out.shown = raw.replace(/s$/i, ''); } return out; }
  if (NAMES.has(t)) { out.key = 'name'; return out; }
  const pre = t.match(/^(un|non|dis|anti|in|im)(.{3,})$/); if (pre) { const f = understand(pre[2]); if (f.key && f.key !== 'name') return { ...f, t, shown: raw, inv: !f.inv }; }
  const suf = [[/less$/, { inv: true }], [/ish$/, { k: .5 }], [/iest$/, { k: 1.8 }, 'y'], [/est$/, { k: 1.8 }], [/ier$/, { k: 1.35 }, 'y'], [/er$/, { k: 1.35 }], [/iness$/, {}, 'y'], [/ness$/, {}], [/ful$/, { k: 1.3 }], [/ily$/, {}, 'y'], [/ly$/, {}], [/ing$/, {}], [/ed$/, {}], [/y$/, { k: .8 }], [/ish$/, { k: .5 }], [/proof$/, { inv: true }], [/like$/, { k: .6 }]];
  for (const [re, o, add] of suf) if (re.test(t)) { const stem = t.replace(re, '') + (add || ''), f = find(stem); if (f) return { ...out, ...o, key: f.key }; }
  if (/s$/.test(t) && t.length > 3 && (!NOT_PLURAL.test(t) || lookup(t.slice(0, -1)))) { const s = /ies$/.test(t) ? [t.replace(/ies$/, 'y'), raw.replace(/ies$/i, 'y')] : /(ch|sh|x|z|o)es$/.test(t) ? [t.replace(/es$/, ''), raw.replace(/es$/i, '')] : [t.slice(0, -1), raw.replace(/s$/i, '')]; const f = understand(s[0]); if (f.key !== 'name') return { ...f, t, plural: true, shown: s[1] }; }
  if (/^[A-Z][a-zà-ÿ]+$/.test(raw)) out.key = 'name';
  return out;
}

/* ---------- any other word: guess at character from sound and shape ---------- */
export function infer(t) {
  const n = Math.max(1, t.length), c = re => (t.match(re) || []).length / n; let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const round = c(/[oecabdgpq0689]/g), sharp = c(/[kxztvwyi147]/g), hiss = c(/[sfhzcx]/g), stops = c(/[ptkbdg]/g), hum = c(/[mnlrw]/g), vowels = c(/[aeiouy]/g), dbl = /(.)\1/.test(t);
  const s = { hop: stops * 1.3 + (dbl ? .5 : 0), sway: hum * 1.4 + vowels * .3, rattle: sharp * 1.5, glide: hiss * 1.6 + (/ly$/.test(t) ? .7 : 0), roll: round * .8 + (/^.?o|o.?$/.test(t) ? .3 : 0), mexican: n > 7 ? .8 : n * .04, puff: vowels * 1.1 + (/ful$|ous$/.test(t) ? .7 : 0), creep: (/ing$/.test(t) ? .6 : 0) + hiss * .5 + (n < 4 ? .3 : 0) };
  Object.keys(s).forEach((k, i) => { s[k] += ((h >>> (i * 4)) & 15) / 15 * .34; });
  const manner = Object.keys(s).sort((a, b) => s[b] - s[a])[0];
  const texture = [[round, 'round'], [sharp * 1.3, 'sharp'], [hiss * 1.4, 'breathy'], [stops * 1.2, 'percussive'], [hum * 1.2, 'mumbly']].sort((a, b) => b[0] - a[0])[0][1];
  const light = /less$/.test(t), grand = /ous$|ness$|tion$|ment$/.test(t), dens = Math.min(4, Math.max(.3, (.55 + n * .09 + stops * .7 - vowels * .4) * (light ? .3 : 1) * (grand ? 1.8 : 1)));
  return { manner, texture, pep: .3 + ((h >>> 9) & 255) / 255 * .8, pace: 1.1 + ((h >>> 17) & 255) / 255 * 1.6, pitch: Math.min(1.9, Math.max(.6, 1.7 - n * .08 + sharp * .4 - round * .2)), props: { dens, bounce: Math.min(.7, round * .7 + (dbl ? .2 : 0)), fric: Math.max(.08, .75 - hiss * 1.3), soft: Math.min(1, .15 + round * .9 + hum * .4) }, pal: ['day', 'green', 'hot', 'cold', 'love', 'wet'][h % 6], vowels: t.replace(/[^aeiouy]/g, '') || 'e' };
}

/* ---------- adding adjectives up ---------- */
export function combine(base, adds) { // each add: [props, amount]
  const p = { ...PROPS, ...base };
  for (const [q, k] of adds) for (const [n, v] of Object.entries(q)) {
    if (n === 'dens' || n === 'energy' || n === 'grav' || n === 'air' || n === 'grip') p[n] *= v === 0 ? 0 : v ** k;
    else if (n === 'fric') p[n] = Math.min(3, p[n] * (v / PROPS.fric) ** k);
    else if (n === 'bounce') p[n] = v < PROPS.bounce ? p[n] * v / PROPS.bounce : Math.min(.96, Math.max(p[n], v * Math.min(1.1, k)));
    else if (n === 'soft') p[n] = v < PROPS.soft ? Math.min(p[n], v) : Math.max(p[n], v);
    else if (n === 'ghost') p[n] = Math.max(p[n], v); else p[n] = Math.max(p[n], v * Math.min(1.3, k));
  }
  p.dens = Math.min(40, Math.max(.05, p.dens)); if (p.hot && p.cold) p.cold = 0; return p;
}

function make(item) {
  const { word: u, adjs, mods, src } = item; let name = u.key, inv = u.inv, defs = [], props, say, pal, col, fall = null;
  if (inv && OPPOSITE[name]) { name = OPPOSITE[name]; inv = false; }
  const d = name ? DEFS[name] : null, T = u.shown.toUpperCase().replace(/ß/gi, 'SS');
  if (d) { defs.push(d); props = d.props; say = name === 'name' ? `${T} ${d.say}` : `${[...mods, u.shown].join(' ').toUpperCase()}. ${d.say}`; pal = d.pal; col = d.col; }
  else { fall = infer(u.t || '?'); defs.push(MANNERS[fall.manner]); props = fall.props; pal = fall.pal; say = `${[...mods, u.shown].join(' ').toUpperCase()}. Sounds ${fall.texture} to me, ${MANNERS[fall.manner].say}.`; }
  if (inv) { defs.push(CONTRARY); say = `${[...mods, u.shown].join(' ').toUpperCase()}. The opposite, so the other way up.`; }
  const adds = []; for (const a of adjs) { let k = a.key, turned = a.inv; if (turned && OPPOSITE[k]) { k = OPPOSITE[k]; turned = false; } const q = DEFS[k]; if (!q) continue; if (turned) { if (!defs.includes(CONTRARY)) defs.push(CONTRARY); continue; } if (q.hex) col = 'hex'; if (!defs.includes(q)) defs.unshift(q); adds.push([q.props, a.k]); if (name !== 'name') say += ' ' + (q.colour ? '' : q.say); if (!d) pal = q.pal || pal; }
  if (inv && !OPPOSITE[u.key]) adds.push([{ dens: 1.6, bounce: .2 }, 1]);
  const k = Math.max(.3, Math.min(2.4, u.k * (adjs.reduce((a, q) => a * q.k, 1))));
  if (u.k !== 1 && d) adds.push([{ dens: (d.props.dens || 1) >= 1 ? 1.4 ** Math.log2(u.k * 1.4 || 1) || 1 : 1 }, 1]);
  const P = combine(props, adds); if (d && d.props.lift && P.lift / P.dens < 2300) say = `${[...mods, u.shown].join(' ').toUpperCase()}. Supposed to go up. Too heavy.`;
  return { text: T, key: name || 'other', defs, mods, adj: adjs.map(a => a.shown), props: P, k, say: say.trim(), pal: pal ?? null, col: d?.hex || col === 'hex' ? 'ink' : col || null, caseLow: !!(d?.low || adjs.some(a => a.key === 'whisper')), fall, src, link: item.link || null, voice: d ? d.voice : 'voice', count: item.count };
}

// "very heavy balloon, two shy eggs" -> list of specs, left to right
let lines = 0;
export function parse(text, cap = 12) {
  const out = [];
  for (const phrase of String(text).split(/[,;\n]+/)) { const id = ++lines;
    const toks = phrase.trim().split(/\s+/).filter(t => /[\p{L}\p{N}&+?!]/u.test(t)).map(t => t.replace(/^[^\p{L}\p{N}&+?!]+|[^\p{L}\p{N}&+?!']+$/gu, '')).filter(Boolean);
    let said = '', st = { mods: [], adjs: [], k: 1, inv: false, count: 1, src: [] }, link = null, i = 0; const fresh = () => { st = { mods: [], adjs: [], k: 1, inv: false, count: 1, src: [] }; };
    const put = (u, count) => { const item = { word: u, adjs: st.adjs, mods: st.mods, src: [...st.src, u.raw].join(' '), link, count }; for (let c = 0; c < count && out.length < cap; c++) out.push({ ...make(item), copy: c, link: c ? null : link, joiner: link && !c ? said : '', line: id, after: id }); link = null; fresh(); };
    for (; i < toks.length; i++) {
      const raw = toks[i], t = key(raw), left = toks.length - 1 - i;
      if (left && LINK[t] && out.length && !st.src.length) { link = LINK[t]; said = t; continue; }
      if (left) {
        if (MORE[t]) { st.k *= MORE[t]; st.mods.push(raw); st.src.push(raw); continue; }
        if (NOTS.has(t) || (t === 'no' && left === 1 && toks.length === 2)) { st.inv = !st.inv; st.mods.push(raw); st.src.push(raw); continue; }
        if (NUM[t] || /^([2-9]|1[0-2])$/.test(t)) { st.count = NUM[t] || +t; st.src.push(raw); continue; }
        if (QUIET.has(t)) { if (t !== 'tied' && t !== 'to' && t !== 'of') st.mods.push(raw); st.src.push(raw); continue; }
      }
      const u = understand(raw); u.raw = raw; u.k *= st.k; if (st.inv) u.inv = !u.inv;
      const adjish = u.key && u.key !== 'name' ? DEFS[u.key].adj && !(Object.hasOwn(SYN, u.t) && NOUNISH.has(u.t)) : false, next = left ? key(toks[i + 1]) : '';
      if (left && adjish && !LINK[next] && !u.plural) { st.adjs.push(u); st.mods.push(raw); st.src.push(raw); st.k = 1; st.inv = false; continue; }
      put(u, u.plural && st.count === 1 ? 3 : st.count);
    }
  }
  return out;
}
// Synonyms of adjectives that are really things: "ball cat" is a ball and a cat.
const NOUNISH = new Set('elephant whale hippo rhino mortgage dumbbell weight ton tonne tank fluff dandelion lint nail nails screw bolt wrench spanner hammer key keys fork knife spoon needle pin paperclip paperclips can car bicycle bike train sword knight tractor fridge crowbar axe treasure trophy crown jewel ring medal king queen diamond log plank stick table chair door tree forest branch twig pencil bench violin guitar boat ship raft canoe match matchstick vase window bottle lightbulb bulb plate cup mug teacup page letter newspaper leaf leaves receipt envelope map book poem homework card napkin tissue ticket document contract kite list oil eel banana honey tape gum syrup jam toffee custard pudding blob slime taffy bungee noodle spaghetti pasta gymnast ball trampoline basketball ant flea crumb atom speck baby dinosaur monster planet astronaut cave canyon bed pillow sloth koala monday coffee espresso beer wine whisky gin pub onion bull muscle font plane airplane aeroplane superman jet pilot racecar chocolate cheese icecream wax bread library trumpet opera clown friday weekend disco dancer ballet marathon postman lungs yoga air music interview exam responsibility party'.split(' '));

export const sceneText = words => { const seen = new Set(), o = []; let prev = null; for (const w of words) { const s = w.spec; if (w.leaving || s.key === 'broom' || s.born) continue; if (s.group && seen.has(s.group)) continue; if (s.group) seen.add(s.group); const t = s.key === 'name' ? s.src : s.src.toLowerCase(); if (s.joiner && prev && o.length && s.after === prev.line) o[o.length - 1] += ` ${s.joiner} ${t}`; else o.push(t); prev = s; } return o.join(', '); };
export const VOCAB = { bespoke: Object.keys(DEFS).filter(k => !COLOURS[k]), synonyms: Object.keys(SYN).length };
