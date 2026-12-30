// The stage manager. One line, based on what was measured. Pure.
const s2 = v => v.toFixed(2) + ' s', pc = v => Math.round(v * 100) + '%';
const RULES = [
  ['nothing', f => f.extent < 12, ['That was a tap. The company is waiting for a motion.', 'You stood there. Brave, but I cannot light it.']],
  ['wave', f => f.reversals >= 3, [f => `${f.reversals} changes of direction. Decide who you are waving at.`, f => `You turned back ${f.reversals} times. The third is always the honest one.`]],
  ['shaky', f => f.jitter > 0.011, ['Your hand shakes. On a toast, that is a bug. On the shy one, it is casting.', f => `${pc(Math.max(f.jitter, 0.01))} tremor throughout. Turn the steady hand up, or own it.`]],
  ['slam', f => f.impact > 0.5, ['You never slowed down. The floor did it for you.', 'No landing at all. The timpanist sends their thanks.']],
  ['pauseLate', f => f.hesitation && f.hesitation.progress > 0.55 && f.hesitation.progress < 1.05, ['You paused before the end. Keep that. It is the whole performance.', f => `${s2(f.hesitation.dur)} of doubt, just short of the mark. Do not let anyone smooth it out.`]],
  ['pauseEarly', f => f.hesitation && f.hesitation.progress <= 0.3, [f => `You started, thought better of it for ${s2(f.hesitation.dur)}, then went. That is a character.`, 'False start. The audience now likes you more.']],
  ['pause', f => f.hesitation, [f => `You stopped halfway for ${s2(f.hesitation.dur)}. Know why, and nobody will ask.`, 'A pause in the middle is a question. Make sure the second half answers.']],
  ['there', f => f.reversals >= 1 && f.straightness < 0.45, ['Out and back. You left the stage as you found it.', 'You came home. Export the two axes, not the straight line.']],
  ['windup', f => f.anticipation > 0.035, [f => `You leaned back ${pc(f.anticipation)} before you went. Nobody taught you that. Good.`, 'A wind-up. Now they will all look where you are going.']],
  ['over', f => f.overshoot > 0.04, [f => `${pc(f.overshoot)} past the mark and back. Say you meant it.`, f => `You missed by ${pc(f.overshoot)} and recovered. Most careers are that.`]],
  ['curve', f => f.straightness < 0.8, ['That was an arc. Living things move in arcs. So do good menus.', 'You took the long way round. It was the right way.']],
  ['lateRush', f => f.peakAt > 0.66, [f => `Fastest at ${pc(f.peakAt)}. You saved it all for the exit. Use it for leaving, never for arriving.`, 'All your speed is at the end. That is how things leave a room.']],
  ['flick', f => f.duration < 0.3, [f => `${s2(f.duration)}. Blink and it is over. Interfaces are grateful.`, 'Quick, and out of the way. Hire this one for toasts.']],
  ['earlyRush', f => f.peakAt < 0.34, [f => `Peak speed at ${pc(f.peakAt)}, then a long settle. That is how to enter a room.`, 'Fast off the mark, slow into the light. Do not touch it.']],
  ['slow', f => f.duration > 2.2, [f => `${s2(f.duration)}. Beautiful. The bar has closed.`, 'Take your time. You have. Pull the knot left and see if it survives.']],
  ['even', f => f.symmetry > 0.8, ['Perfectly symmetrical. Nobody has ever done that by accident twice. Lean one way.', 'It eases in, it eases out, it goes home. Give me one fault.']],
  ['fine', () => true, [f => `Peak at ${pc(f.peakAt)}, no regrets. We can open with this.`, 'Clean. I have nothing to add, and I have tried.']],
];
export function classify(f) { return RULES.find(r => r[1](f))[0]; }
export function direct(f, pick = 0) { const r = RULES.find(q => q[1](f)), l = r[2][Math.abs(pick | 0) % r[2].length]; return typeof l === 'string' ? l : l(f); }
const TITLES = {
  nothing: ['A Tap'], wave: ['Goodbye, Probably', 'The Long Wave', 'Taxi'], pauseLate: ['Almost', 'The Last Inch', 'One Thing First'], pauseEarly: ['Second Thoughts', 'After You'],
  pause: ['Halfway There', 'What Was I Saying'], shaky: ['Too Much Coffee', 'Nerves'], slam: ['The Door', 'And Another Thing', 'Full Stop'], there: ['There and Back', 'Forgot My Keys'],
  windup: ['The Run-Up', 'Leaning Back'], over: ['Slightly Too Far', 'Oversold'], curve: ['The Scenic Route', 'Around the Lamp'], lateRush: ['Exit, Pursued', 'Last Train'], flick: ['Crumbs', 'Off You Go'],
  earlyRush: ['The Entrance', 'Here I Am'], slow: ['Sunday', 'An Unhurried Thing'], even: ['The Metronome', 'Nothing Wrong'], fine: ['A Good Tuesday', 'As Rehearsed'],
};
export const title = (f, pick = 0) => { const t = TITLES[classify(f)]; return t[Math.abs(pick | 0) % t.length]; };
