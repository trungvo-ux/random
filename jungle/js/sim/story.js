// What to say about how it went. Pure functions of the finished state, so they can be tested.
const A = { jaguar: 'a jaguar', panther: 'a panther', caiman: 'a caiman', anaconda: 'an anaconda' };
const ON = { litter: 'on dry leaves', dirt: 'on bare dirt', moss: 'on moss', mud: 'in the mud', water: 'through water', wood: 'over a log', rock: 'on stone' };
export const article = s => A[s] || `a ${s}`;
export function tellDeath(d) {
  if (!d) return { line: 'Something ate you.', tip: '' }; const c = d.cause || {}, who = article(d.species), at = `${Math.max(1, c.dist | 0)} m from ${who}`;
  if (c.kind === 'step') { if (c.gait === 'run') return { line: `You ran ${ON[c.surface] || ''} ${at}.`, tip: c.surface === 'litter' ? 'Moss swallows a third of that.' : 'Running is for when they already know.' };
    if (c.gait === 'crouch') return { line: `You crept ${ON[c.surface] || ''} ${at}. Too close to creep.`, tip: 'Give them room, or give them a stone to think about.' }; return { line: `You walked ${ON[c.surface] || ''} ${at}.`, tip: 'Crouch, and that step is a third as loud.' }; }
  if (c.kind === 'rustle') return { line: `You pushed through leaves ${at}.`, tip: 'Leaves are loud at speed and kind to the patient.' };
  if (c.kind === 'twig') return { line: `You stepped on a twig ${at}.`, tip: 'They lie on the trails. You can see them, if you look down.' };
  if (c.kind === 'splash') return { line: `You splashed ${at}.`, tip: 'Wade slowly. Water carries.' };
  if (c.kind === 'engine') return { line: `The engine woke everything. ${cap(who)} got there first.`, tip: 'You need not stand beside it while it warms up.' };
  if (c.kind === 'stoneLand') return { line: `Your stone landed ${at}. So, more or less, did you.`, tip: 'Throw it where you are not.' };
  if (c.kind === 'take' || c.kind === 'fit') return { line: `You rummaged ${at}.`, tip: 'Look around before you put both hands in.' };
  if (c.kind === 'sight') { if (d.species === 'anaconda') return { line: `You walked up to an anaconda.`, tip: 'It barely sees or hears. Three metres is all it asks.' }; const how = { run: 'You ran', walk: 'You walked', crouch: 'You crept', still: 'You stood still' }[c.gait] || 'You stood', where = c.open ? 'in the open' : 'in plain view';
    return { line: `${how} ${where}, ${at}.`, tip: d.species === 'panther' ? 'A panther you are looking at keeps its distance.' : 'Crouch inside a thicket and you are a thicket.' }; }
  return { line: `You came too close to ${who}.`, tip: '' };
}
const cap = s => s[0].toUpperCase() + s.slice(1);
export function rank(stats, difficulty) {
  const min = stats.time / 60, score = Math.max(0, Math.round(100 - stats.heard * 4 - stats.seen * 9 - stats.deaths * 14 - Math.max(0, min - 11) * 3));
  const r = stats.deaths === 0 && stats.seen === 0 && stats.heard === 0 ? ['Never here', 'No animal in this jungle can confirm you exist.'] : score >= 84 ? ['Breeze', 'A few ears turned. None of them could swear to it.'] : score >= 62 ? ['Rumour', 'They are still talking about you, in growls.'] : score >= 36 ? ['Commotion', 'You left the way a dropped tray leaves a kitchen.'] : ['Dinner bell', 'Everything within a mile knows your name and roughly how you taste.'];
  return { title: r[0], line: r[1], score, difficulty };
}
