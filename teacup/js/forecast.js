// The shipping forecast. Takes what was measured, returns one line for the wireless.
import { beaufort } from './weather.js';

const POINTS = ['northerly', 'northeasterly', 'easterly', 'southeasterly', 'southerly', 'southwesterly', 'westerly', 'northwesterly'];
// Wind is named for where it comes from. +x is the handle (east), +y is towards the drinker (south).
export const windName = (vx, vy) => POINTS[Math.round((Math.atan2(-vx, vy) / (Math.PI * 2) + 1) * 8) % 8];

export const seaState = h => h < 0.008 ? 'smooth' : h < 0.025 ? 'slight' : h < 0.06 ? 'moderate' : h < 0.11 ? 'rough' : h < 0.17 ? 'very rough' : 'over the rim';

export function visibility({ milk = 0, deep = 0, steam = 0, level = 1 }) {
  if (level < 0.03) return 'total, and rather personal';
  if (milk > 0.5) return 'milky';
  if (steam > 0.75 && milk + deep > 0.35) return 'poor, steaming';
  if (milk > 0.2) return 'milk in patches';
  if (deep > 0.4) return 'builder\u2019s';
  if (deep > 0.12) return 'cloudy later';
  return steam > 0.6 ? 'good, some steam' : 'good, to the bottom';
}

// One clause about what is in the water. The most alarming true thing wins.
export function hazard(s) {
  if (s.overboard > 0) return s.overboard === 1 ? 'one hand overboard' : `${['', '', 'two', 'three'][s.overboard] || s.overboard} hands overboard`;
  if (s.biscuit?.fallen) return 'biscuit, no longer';
  if (s.lightning) return 'thundery';
  if (s.biscuit?.soft > 0.7) return 'biscuit losing its nerve';
  if (s.monster) return 'something on a string';
  if (s.biscuit) return 'occasionally biscuit';
  if (s.ice > 1) return `icebergs, ${s.ice}, sweet`;
  if (s.ice === 1) return 'sugar, melting';
  if (s.rain > 0.3) return 'squally showers';
  if (s.skin > 0.35) return 'skin, thickening';
  return '';
}

// The middle of the cup always turns over a little, so it has to earn its mention.
const weight = (a, s) => a.wind * (a.name === s.lastArea ? 1.2 : 1) * (a.name === 'Dregs' ? 0.6 : 1);
const worst = s => s.areas.reduce((a, b) => weight(b, s) > weight(a, s) ? b : a);

export function forecast(s) {
  if (s.level < 0.03) return `Dregs: leaves, settled. Visibility: ${visibility(s)}.`;
  // report the windiest area, sticking with the last one unless another is clearly worse
  const best = worst(s);
  const f = beaufort(best.wind), mean = Math.hypot(best.vx, best.vy);
  const cyclonic = s.power > 0.6 && Math.abs(s.swirl) > 0.55;
  const gusts = beaufort(s.peak ?? best.wind);
  const force = gusts > f + 2 && f >= 4 ? `${f} to ${Math.min(12, f + 1)}` : `${f}`;
  const wind = f === 0 ? 'calm' : `${cyclonic ? 'cyclonic' : mean < best.wind * 0.35 ? 'variable' : windName(best.vx, best.vy)} ${force}`;
  const h = hazard(s), sea = seaState(s.wave);
  const mid = h || (f >= 3 || sea !== 'smooth' ? sea : 'nothing to report');
  const line = `${best.name}: ${wind}, ${mid}. Visibility: ${visibility(s)}.`;
  const aboard = s.boat === 'sailing' ? s.aboard || 0 : 0; // water in the boat, 0 to 1. The craft reports on the craft, the wind on the wind.
  const tail = s.overboard > 0 ? ' Rescue: any finger will do.' : s.boat === 'foundering' || s.boat === 'capsized' ? ' Small craft: goodbye.' : aboard > 0.55 ? ' Small craft: pick them up.' : aboard > 0.18 ? ' Small craft: bailing.' : f >= 8 && s.boat === 'sailing' ? ' Small craft: reconsider.' : f >= 10 && s.boat !== 'moored' ? ' Small craft: goodbye.' : s.boat === 'moored' ? ' Small craft: ashore, on biscuit.'
    : s.temp < 0.2 ? ' Temperature: a disappointment.' : s.temp < 0.4 ? ' Temperature: drink up.' : s.trend > 0.05 && f >= 4 ? ' Rising.' : '';
  return line + tail;
}
export const area = s => worst(s).name;
