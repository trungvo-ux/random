// Watches the match and remembers what was worth telling somebody about. No DOM.
import { TEAM } from './logic.js';
export function createRecap() {
  let r; const reset = () => { r = { best: null, round: {}, dmg: {}, long: 0, clutch: 0, clutchOf: 0, alone: 0, wall: 0, smoke: 0, knife: 0, blind: 0, most: 0, last: null, life: 0 }; }; reset();
  const enemiesUp = (S, team) => S.players.filter(p => p.alive && p.team !== team).length, matesUp = (S, team) => S.players.filter(p => p.alive && p.team === team).length;
  return { get data() { return r; }, reset,
    event(e, S) { const me = S.human ?? S.me, P = S.players[me]; if (!P) return;
      if (e.type === 'roundStart') { r.round = {}; r.alone = 0; }
      if (e.type === 'hurt') { r.last = { ...(e.id === me || e.id === S.me ? e : r.last) }; }
      if (e.type === 'kill') { const v = S.players[e.id], k = S.players[e.by];
        if (e.by != null && (e.by === me || e.by === S.me) && v && k && v.team !== k.team) { const d = Math.hypot(v.x - k.x, v.z - k.z); r.round.k = (r.round.k || 0) + 1; r.most = Math.max(r.most, r.round.k); if (d > r.long && e.item !== 'he' && e.item !== 'fire') r.long = d; if (e.wall) r.wall++; if (e.smoke) r.smoke++; if (e.item === 'knife') r.knife++; if (e.blind) r.blind++; }
        const mine = S.players[S.me]; if (mine?.alive && matesUp(S, mine.team) === 1 && !r.alone) r.alone = enemiesUp(S, mine.team); }
      if (e.type === 'roundEnd') { if (r.alone > 0 && e.winner === P.team) { r.clutch++; r.clutchOf = Math.max(r.clutchOf, r.alone); } } },
    /** One number and one line, the best thing that happened. */
    boast(S) { const P = S.players[S.human ?? S.me], s = P.stats, hs = s.k ? Math.round(s.hs / s.k * 100) : 0;
      if (r.clutchOf >= 2) return { n: `1 v ${r.clutchOf}`, line: 'Last one up, and you took the round anyway.' };
      if (r.most >= 5) return { n: '5', line: 'All five of them, in one round.' };
      if (r.clutchOf === 1) return { n: '1 v 1', line: 'Last two in Saltgate. You left on foot.' };
      if (r.most >= 3) return { n: String(r.most), line: `kills in a single round. ${['', '', '', 'They have asked for a word.', 'Someone had better have been watching.'][r.most]}` };
      if (r.knife) return { n: r.knife === 1 ? 'Once' : `${r.knife} times`, line: 'you walked up and used the knife.' };
      if (r.long > 26) return { n: `${Math.round(r.long)} m`, line: 'your longest kill. They never saw a face.' };
      if (r.wall) return { n: r.wall === 1 ? 'One' : String(r.wall), line: 'shot through a wall. Saltgate has thin walls.' };
      if (hs >= 50 && s.k >= 4) return { n: `${hs}%`, line: 'of your kills were headshots.' };
      if (s.k > 0) return { n: String(s.k), line: s.k === 1 ? 'kill. It counts.' : `kills against ${s.d} ${s.d === 1 ? 'death' : 'deaths'} for the ${TEAM[P.side]}.` };
      return { n: String(Math.round(s.dmg)), line: s.dmg > 0 ? 'damage and not one kill. Somebody owes you.' : 'damage. You were there, though.' }; } };
}
