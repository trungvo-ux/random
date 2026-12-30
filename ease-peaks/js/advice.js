// What a curve is good for, and what each skier says about it. No DOM.

/** Measures a curve: starting and finishing pace (1 = average speed), how far it strays past each end, how straight it is. */
export function measure(f) {
  let max = 0, min = 1, bend = 0;
  for (let i = 0; i <= 200; i++) { const t = i / 200, y = f(t); max = Math.max(max, y); min = Math.min(min, y); bend = Math.max(bend, Math.abs(y - t)); }
  return { start: f(.08) / .08, end: (1 - f(.92)) / .08, over: Math.max(0, max - 1), dip: Math.max(0, -min), bend, half: f(.5) };
}

export function kindOf(m, spring = false) {
  if (spring) return 'spring';
  if (m.dip > .015 && m.over > .015) return 'both';
  if (m.over > .015) return 'over';
  if (m.dip > .015) return 'dip';
  if (m.bend < .04) return 'linear';
  if (m.end > 1.25) return m.start > 1.25 ? 'stall' : 'in';
  if (m.start < .72) return 'inout';
  if (m.start > 2.6) return 'snap';
  return 'out';
}

export const GUIDE = {
  linear: ['Spinners, marquees, progress bars, plain fades.', 'Anything that travels. Nothing real moves like this.'],
  out: ['Things that enter: menus, toasts, sheets.', 'Loops. The brake shows on every lap.'],
  snap: ['Entrances that must feel instant: menus, drawers.', 'Long distances. The eye misses the whole trip.'],
  inout: ['Things already on screen going from A to B.', 'Replies to a tap. The slow start reads as lag.'],
  in: ['Things leaving the screen for good. Keep it short.', 'Anything that arrives. It stops like a door.'],
  stall: ['Rare. A pause for effect halfway through.', 'Nearly all UI. It looks like a dropped frame.'],
  over: ['Small, cheerful things: toggles, badges, likes.', 'Big panels, colour and opacity. They cannot overshoot.'],
  dip: ['A one-off exit that wants a wind-up.', 'Anything daily. It starts by going the wrong way.'],
  both: ['Mascots, stickers, one big moment.', 'Work tools. Nobody asked the menu to dance.'],
  spring: ['Things you drag, flick or toggle.', 'Fades, and big panels that hold text.'],
};

export function paceNote(ms) {
  if (ms < 100) return 'Reads as instant. You could skip the animation.';
  if (ms <= 200) return 'Right for toggles, hovers and small menus.';
  if (ms <= 320) return 'The safe middle for most interface motion.';
  if (ms <= 500) return 'For big surfaces: sheets, modals, pages.';
  if (ms <= 900) return 'Slow if people see it every day.';
  return 'Scenery only. Never put this in front of a task.';
}

const SAY = {
  kick: { any: ['It goes back before it goes. Bold.', 'A wind-up. Lovely once, tiring by lunch.'], beginner: ['Why are we going UP?'], showoff: ['Kicker! Use it once per product.'], elder: ['In my day we just left.'] },
  steep: { any: ['Fast off the top. Feels like it heard me.'], showoff: ['Zero lag. This is how a menu opens.'], phone: ['Oh. It already started.'], elder: ['Prompt. I like prompt.'] },
  slow: { any: ['Slow start. Did my tap register?'], showoff: ['Any minute now.'], elder: ['Gentle away. Good for a thing already on screen.'] },
  runout: { any: ['Lovely run-out. Use it for things that enter.', 'It knows where it is going to stop.'], beginner: ['I stopped! On purpose!'], elder: ['That is how you arrive somewhere.'], dog: ['Good stop. Good stop.'] },
  wall: { any: ['Wall. Ow. Never end on ease-in.', 'Full speed into a full stop. Fine for exits only.'], beginner: ['Nobody mentioned a wall.'], phone: ['Who put a wall here.'], elder: ['It must leave the screen, or it hits it.'] },
  valley: { any: ['Went past it, came back. Cheerful. Keep it small.', 'Overshoot! Great on a toggle, silly on a page.'], showoff: ['Free air. Never on opacity.'], dog: ['Again! Again!'], elder: ['We passed the lodge, dear.'] },
  bored: { any: ['Same speed the whole way. Am I a spinner?', 'Linear. Fine for a progress bar.'], phone: ['Is it over? I was reading.'], showoff: ['I have seen escalators with more edge.'], dog: ['Sniffed everything. Twice.'] },
  bounce: { any: ['Settles by itself. Good for things you drag.'], dog: ['Boing. Boing. Boing.'], elder: ['My knees can count the oscillations.'] },
  long: { any: ['Sun is going down and we are still animating.'], phone: ['Finished my emails on this one.'], elder: ['I have knitted during shorter transitions.'] },
  short: { any: ['That was so quick it may not have happened.'], beginner: ['Did we go?'] },
};
/** Picks a line. `n` is any counter: same n, same line. */
export function say(event, who, n = 0) {
  const e = SAY[event]; if (!e) return '';
  const own = e[who] || [], pool = [...own, ...own, ...e.any];
  return pool[n % pool.length];
}
