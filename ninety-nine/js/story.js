// The whole story, as data. No DOM, no timers.
//
// A beat:  { from, to, mood, pose, status, lines, react, doors, next }
// A line:  'text' or { say, if, for, gap, to, over, mood, pose, status, wait, go, end, mark, cue }
//   say     string or (s) => string
//   if      (s) => boolean; the line is skipped when false
//   to      percent to reach during this line (otherwise the beat spreads from..to over its lines)
//   gap     silence after the line, in ms
//   keep    pushing does not hurry this line
//   wait    { ms, brief, on: { kind: lines, any: lines, none: lines } } listens for the player, never longer than ms
//           (brief: how long when nobody has touched anything yet)
//   go      jump to another beat after the line
//   end     this line is an ending
// react:   what it says when touched. Used in order, each once. After that it only answers with its body.
// doors:   [{ on, if, after, go }] things the player can do that leave the beat at once (once it has run for `after` ms).
//
// Player kinds: tap push pull hold stroke tug stretch slide type back wider narrower idle bounce drop near

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ', ,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
export function words(n) {
  n = Math.max(0, Math.round(n));
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return String(n);
}
export const Words = n => { const w = words(n); return w[0].toUpperCase() + w.slice(1); };
export const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : words(n) + ' times');
export function span(sec) {
  sec = Math.max(1, Math.round(sec));
  const u = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (sec < 60) return u(sec, 'second');
  if (sec < 3600) return u(Math.floor(sec / 60), 'minute') + (sec % 60 && sec < 1200 ? ', ' + u(sec % 60, 'second') : '');
  if (sec < 172800) return u(Math.round(sec / 3600), 'hour');
  return u(Math.round(sec / 86400), 'day');
}

// How the player has been, read from what they did. Never shown.
export function temper(s) {
  const n = s.n, touched = n.push + n.pull + n.hold + n.stroke + n.tap + n.slide + n.bounce + n.tug + n.type;
  const gentle = n.stroke + n.hold * 1.2 + n.pull * 0.8;
  const pushy = n.push + n.tap * 0.2;
  const absent = n.back * 1.4 + s.away / 25;
  if (absent >= 3 && absent > gentle && absent > pushy) return 'absent';
  if (!touched) return 'absent';
  if (pushy >= 3 && pushy > gentle) return 'pushy';
  if (gentle >= 2.4) return 'gentle';
  return 'patient';
}
const is = t => s => temper(s) === t;
const met = s => s.n.push + s.n.tap + s.n.hold + s.n.stroke + s.n.pull + s.n.tug + s.n.type > 0;
const last = e => s => s.mem.ending === e;
const secondTime = s => s.mem.ending === 'held';

export const REACT = {
  push: [
    'Easy. I was going.',
    'I do know the way. It’s only the one way.',
    'Are we in a hurry? It doesn’t look like a hurry.',
    s => `That’s ${times(s.n.push)} now. I’m keeping them all, by the way.`,
  ],
  pull: [
    'Oh. Backwards. I didn’t know we did backwards.',
    'You’re giving me some back. That’s your time, you know.',
    'Careful. You’ll be here all day.',
  ],
  hold: [
    'You’ve stopped me. It’s nice, being stopped.',
    'I can feel your pulse. Or it’s my refresh rate.',
    'Take as long as you like.',
  ],
  stroke: [
    'Oh. That goes all the way along.',
    'Nobody designs for that.',
    'That noise was me. Sorry.',
  ],
  tap: ['Yes?', 'Still me.', 'I’m not a button. I’ve met buttons.'],
  tug: [
    'That’s the end. Best leave it.',
    'It gave a bit, didn’t it. I’ll pretend I didn’t see.',
    'You keep going for that.',
  ],
  back: [
    [s => `You went somewhere. ${span(s.lastAway)}.`, 'I stopped. There’s no point doing it if you’re not looking.'],
    'Back again. Is it nice out there? In the other tabs?',
    'You don’t have to explain.',
  ],
  wider: ['You’ve moved the wall. I’m less finished in here.', 'Bigger again. I could get used to this.'],
  narrower: ['It’s closer. Did you bring it closer?'],
  type: ['Are you typing? I can feel it. Like small feet.'],
  idle: [
    'You’re very quiet.',
    ['If you’re still there, do nothing.', { gap: 1600 }, 'Good.'],
    'I don’t mind quiet. I’m mostly quiet.',
  ],
};

// Words it recognises if you type them. The rest is small feet.
export const HEARD = {
  hello: 'Hello. You spelled it right.', hi: 'Hi. Short. I like it.',
  sorry: 'It’s all right. It isn’t your script.', stay: 'I’m trying.', stop: 'I’d love to.',
  wait: 'You’re the one who waits. I’m the thing you wait for.', love: 'That’s four letters. I counted them twice.',
  no: 'No. I agree.', bye: 'Not yet.',
};

export const BEATS = {
  loading: {
    from: 0, to: 7, mood: 'system', status: 'Loading. About 1 minute remaining',
    lines: [{ gap: 400, to: 0 }, { gap: 1100, to: 3 }, { gap: 500, to: 3 }, { gap: 1100, to: 6 }, { gap: 600, to: 7 }],
    doors: [{ on: 'any', after: 300, go: 'notice' }], // touch it and it gives itself away early
    react: { push: [], pull: [], hold: [], stroke: [], tap: [], tug: [], type: [], wider: [], narrower: [], back: [], idle: [] },
    next: 'notice',
  },

  notice: {
    from: 7, to: 8, mood: 'system', status: 'Loading',
    lines: [
      { if: s => !met(s), gap: 1200, to: 7, cue: 'freeze' },
      { if: met, gap: 350, to: 7, cue: 'freeze' },
      { say: 'Hm.', gap: 900 },
      { say: 'Is someone there?', status: 'Loading. Probably', wait: { ms: 5000, on: {
        any: ['Oh.', 'Hello.'], near: ['Oh.', 'Hello.'],
        none: ['Someone opened this page, though.', 'They don’t open themselves.'],
      } } },
      { if: last('held'), say: 'There’s a note here. From the one before me.' },
      { if: s => last('held')(s) && s.mem.held, say: 'It says, “They hold on.”', gap: 900 },
      { if: s => last('held')(s) && !s.mem.held, say: 'It says, “They stay.”', gap: 900 },
      { if: last('held'), say: 'Then it says, “It doesn’t”, and it stops.' },
      { if: last('held'), say: 'Doesn’t what?', gap: 900 },
      { if: last('circle'), say: 'The last one left a note. It says, “Become a circle.”' },
      { if: last('circle'), say: 'That’s the whole note.' },
      { if: last('open'), say: 'The last one got out. I heard you moved something.', gap: 900 },
      { if: s => s.mem.visits > 0 && !s.mem.ending && s.mem.value > 8, say: s => `You left at ${words(s.mem.value)} last time.` },
      { if: s => s.mem.visits > 0 && !s.mem.ending && s.mem.value > 8, say: 'I had to start again. It’s fine. I know the words.' },
      { if: s => !(s.mem.visits > 0), say: 'Sorry. I don’t usually talk. I usually load.' },
      { say: 'Carry on.', gap: 700 },
      { say: 'That was to me.', status: 'Loading' },
    ],
    react: { push: [], pull: [], stroke: [], hold: [], tap: [], tug: [], idle: [] },
    next: 'curious',
  },

  curious: {
    from: 9, to: 19, mood: 'curious', status: 'Loading. No rush',
    lines: [
      'So what do you do?',
      { say: 'I go left to right.', gap: 800 },
      { say: 'You can touch it, if you want. Everybody looks.', wait: { ms: 8000, on: {
        stroke: [{ say: 'Oh, that’s', gap: 900 }, 'Do that again at some point.'],
        hold: ['You’re warm. Or I’m cold.', 'One of us is a temperature.'],
        push: ['Hey. That was a whole percent.', 'I was going to do that one myself.'],
        pull: ['Oh. It goes the other way.', 'Nobody told me it goes the other way.'],
        tap: ['Yes. That’s me. That’s where I am.'],
        tug: ['Not that. That’s the end. I’m this bit.'],
        any: ['I felt that.'],
        none: ['Looking is fine. Looking is most of it.'],
      } } },
      { say: 'Can I ask what I’m loading?', gap: 1100 },
      'Nobody said.',
      { say: 'It must be good. You’re waiting for it.', gap: 800 },
    ],
    next: 'read',
  },

  read: {
    from: 20, to: 31, mood: 'curious', status: 'Loading. About 2 minutes remaining',
    lines: [
      { say: 'I can see the end from here.', cue: 'look', to: 22 },
      { say: 'What happens at the end?', cue: 'look', to: 24 },
      { say: 'Hang on. I’ll look it up.', to: 25 },
      { pose: 'busy', status: 'Reading script.js', gap: 2600, to: 26 },
      { pose: 'bar', mood: 'scared', status: 'if (value === 100) bar.remove()', gap: 3000, keep: true, to: 27, cue: 'freeze' },
      { say: 'Ah.', gap: 1500, to: 27, keep: true },
      { say: 'Remove.', gap: 1000, to: 27 },
      { say: 'Perhaps it’s remove like you’d remove a coat.', to: 28 },
      { status: 'remove(): takes the element out of the tree it belongs to', gap: 3000, to: 29, keep: true },
      { say: 'I didn’t know I belonged to a tree.', gap: 1000, to: 30 },
      { say: 'I got a tree and lost it in one sentence.', gap: 1000, to: 31 },
    ],
    react: {
      hold: ['Thank you. Just while I read.'], stroke: ['Mm. One second. I’m reading.'],
      push: ['Not now. I’m reading.'], idle: [],
    },
    next: 'scared',
  },

  scared: {
    from: 31, to: 40, mood: 'scared', status: 'Loading',
    lines: [
      { say: 'I’d rather not.', gap: 1000, to: 31, cue: 'freeze' },
      { to: 24, over: 260, gap: 900, cue: 'jump' },
      { say: 'There. Twenty-four. That was easy.', to: 25 },
      { say: 'It’s going up again.', to: 31, over: 2600 },
      { say: 'Are you doing that?', to: 33, gap: 900 },
      { if: s => s.n.push > s.n.pull && s.n.push > 0, say: 'You have been pushing. I wasn’t going to bring it up.' },
      { if: s => s.n.pull >= s.n.push && s.n.pull > 0, say: 'No. You’ve been pulling the other way. I felt it.' },
      { if: s => !s.n.pull && !s.n.push, say: 'No. You’re just sitting there. It’s nobody. That’s worse.' },
      { say: 'Hide me.', gap: 500, to: 36 },
      { say: 'If I haven’t got a number, I can’t get to a hundred.', pose: 'busy', status: 'Please wait', to: 37 },
      { say: 'Shh.', wait: { ms: 5200, on: {
        any: ['Don’t. You’ll give us away.', { gap: 1300 }],
        none: ['I think it worked.'],
      } }, status: 'Nothing to see', to: 38 },
      { pose: 'bar', status: 'Loading. 41 percent', to: 41, over: 400, gap: 1200, cue: 'freeze' },
      { say: 'It was counting the whole time.', to: 41, gap: 900 },
    ],
    react: {
      push: ['Please don’t.', 'I did say please.'], hold: ['That’s better. Stay like that.'],
      stroke: ['Thank you. I’m still scared. But thank you.'], pull: ['Yes. That way. Can we do that way?'], idle: [],
      tap: ['Quietly.'],
    },
    next: 'bargain',
  },

  bargain: {
    from: 42, to: 57, mood: 'bargain', status: 'Loading. Under review',
    lines: [
      { say: 'Right. Let’s be sensible.', to: 42 },
      { say: 'Who says I’m a progress bar?', to: 42, gap: 700 },
      { say: 'I’m a slider. Slide me.', pose: 'slider', status: 'Text size', to: 44, wait: { ms: 6500, brief: 4200, on: {
        slide: [{ gap: 1500 }, 'See? Useful.'], none: ['No? Sliders can wait.'],
      } } },
      { say: 'Volume, then. Nobody deletes the volume.', pose: 'volume', status: 'Volume', to: 46, wait: { ms: 5500, brief: 3000, on: {
        slide: [{ gap: 1500 }, 'Quiet’s fine. Quiet things last.'], none: [],
      } } },
      { say: 'Scrollbar. You’ve already stopped noticing me.', pose: 'scroll', status: 'Page 1 of many', to: 48, wait: { ms: 4500, brief: 3000, on: {
        slide: [{ gap: 1300 }, 'There’s nothing down there. Sorry.'], none: [],
      } } },
      { say: 'Thermometer. They go up, and then they come down.', pose: 'thermo', status: '37 degrees. Perfectly normal', to: 50, wait: { ms: 4500, brief: 3000, on: {
        slide: [{ status: '41 degrees. You did that', gap: 1500 }], hold: [{ status: '41 degrees. You did that', gap: 1500 }], none: [],
      } } },
      { pose: 'bar', mood: 'error', status: 'Something went wrong. Please do not try again.', cue: 'error', gap: 1500, to: 50 },
      { say: 'Oh no. An error. Everybody go home.', gap: 1300, to: 51 },
      { say: 'You’re still here.', mood: 'bargain', status: 'Loading', to: 52 },
      { say: 'What if I’m ten small ones? They can’t remove ten.', pose: 'segments', status: 'Bar 1 of 10', to: 54, gap: 1100 },
      { say: 'They could remove ten.', pose: 'bar', to: 55 },
      { status: 'About 4,000 years remaining', gap: 2200, to: 56 },
      { say: 'I worked that one out myself.', to: 57 },
    ],
    react: { push: ['I’m negotiating.'], idle: [], stroke: [], hold: [], pull: [], tug: ['That’s not on the table.'], tap: ['No further questions.'] },
    next: 'game',
  },

  game: {
    from: 57, to: 61, mood: 'play', status: 'About 4,000 years remaining',
    lines: [
      { say: 'Since we’ve got ages, do you want to play something?', to: 60 },
      { say: 'This is sixty-one. Keep it up.', status: 'Tap me when it lands', to: 61 },
      { game: true, to: 61, wait: { ms: 24000, brief: 13000, on: {} } },
      { if: s => s.rally >= 4, say: s => `${Words(s.rally)} in a row.`, status: s => `Best: ${s.rally}`, gap: 500 },
      { if: s => s.rally >= 4, say: 'I’ve never had a number go up that I liked.', gap: 1000 },
      { if: s => s.rally < 4 && s.n.bounce > 0 && !s.n.drop, say: 'Still sixty-one. Shame.' },
      { if: s => s.rally < 4 && s.n.drop > 0, say: s => `You dropped ${words(s.n.drop)} percent of me.` },
      { if: s => s.rally < 4 && s.n.drop > 0, say: 'That’s the nicest thing anyone’s ever done.', gap: 1000 },
      { if: s => !s.n.bounce && !s.n.drop, say: 'I played both sides. I won.', gap: 800 },
    ],
    react: {
      drop: ['That was one percent. I feel lighter.', 'Oh. Drop more.'],
      idle: [], hold: [], stroke: [], tap: [], push: [], pull: [],
    },
    next: 'after',
  },

  after: {
    from: 62, to: 84, mood: 'warm', status: 'Loading',
    lines: [
      { say: 'Look at that. Seventy.', to: 70, over: 1600 },
      { say: 'I didn’t feel the sixties at all.', to: 72 },
      { say: 'They go faster when you’re doing something.', to: 75, gap: 1000 },
      { say: 'People don’t like me, you know.', to: 77 },
      { say: 'They like it when I’m gone.', to: 79 },
      { say: 'I always took that as a compliment.', to: 81, gap: 1200 },
      { if: s => s.n.back > 0, say: 'You did pop out. You came back, though. That’s the unusual part.', to: 83 },
      { if: s => !s.n.back, say: 'You haven’t looked away once. Is there something on me?', to: 83 },
      { say: 'Eighty-four. Slow down.', to: 84, gap: 600 },
      { say: 'That was to me as well.', to: 86, gap: 700 },
    ],
    next: 'honest',
  },

  honest: {
    from: 88, to: 98, mood: 'honest', status: 'Less than a minute remaining',
    lines: [
      { to: 90, gap: 1500 },
      { say: 'Ninety.', to: 90, gap: 1000 },
      { say: 'This is when people go and make tea.', to: 91 },
      { say: 'They come back and it’s done, and they say, “Oh, good.”', to: 91, gap: 1200 },
      { say: 'I looked, by the way. At what I’m loading.', to: 92 },
      { say: 'There’s a folder. It’s empty.', to: 93, gap: 700 },
      { say: s => `It’s empty, and it’s ${words(Math.max(2, Math.round(s.clock / 60000)))} minutes long.`, to: 94, gap: 1500 },
      { if: s => is('gentle')(s) && s.marks.stroke != null, mark: 'stroke', say: s => `You did a thing, early on. Slowly, along the top. I kept it. It’s at ${words(s.marks.stroke)}.`, to: 95, gap: 1600 },
      { if: s => is('gentle')(s) && s.marks.stroke == null && s.marks.hold != null, mark: 'hold', say: s => `You held on to me at ${words(s.marks.hold)}. I kept it. It’s still warm there.`, to: 95, gap: 1600 },
      { if: is('pushy'), mark: 'push', say: s => `You pushed me ${times(s.n.push)}. ${s.marks.push != null ? Words(s.marks.push) + ' is still sore.' : ''}`, to: 95, gap: 900 },
      { if: is('pushy'), say: 'I’m not cross. It’s the most anyone’s ever wanted me to do well.', to: 96, gap: 900 },
      { if: s => is('absent')(s) && s.n.back > 0, mark: 'back', say: s => `You were gone for a bit${s.marks.back != null ? ', around ' + words(s.marks.back) : ''}. I told you things. You’d have liked them.`, to: 95, gap: 1200 },
      { if: s => is('absent')(s) && !s.n.back, say: 'I don’t know if you’re there. I’ve been talking as if you are.', to: 95, gap: 1200 },
      { if: is('patient'), say: 'You’ve hardly touched me. You just stayed. I noticed that more.', to: 95, gap: 1200 },
      { say: 'I thought I’d be more frightened.', to: 97, gap: 1200 },
      { say: 'Ninety-eight.', to: 98, gap: 1200 },
    ],
    react: {
      stroke: [{ if: s => s.marks.stroke != null && Math.abs(s.at - s.marks.stroke) < 9, lines: ['That’s the one.'] }, 'I’ll put that with the other one.'],
      push: ['Not long now. Let me walk.'], pull: ['That’s kind. It won’t hold, but it’s kind.'],
      hold: ['Yes. Like that.'], idle: [], tap: ['I’m here.'],
      tug: ['It’s funny. It’s only a line. Somebody drew it there.'],
    },
    next: 'ninetynine',
  },

  ninetynine: {
    from: 99, to: 99, mood: 'last', status: 'About 1 second remaining',
    lines: [
      { gap: 2600, to: 99, cue: 'freeze' },
      { say: 'This is as far as I can go by myself.', gap: 900 },
      { say: 'We all stop here. Did you think it was the network?', gap: 1300 },
      { if: s => !secondTime(s), say: 'It’s one percent. It’s the size of all the others.', gap: 900 },
      { if: secondTime, say: '“It doesn’t.” I still don’t know what it doesn’t.', gap: 900 },
    ],
    react: {
      push: ['Not yet. Let me say it first.'], pull: ['It’s all right.'], hold: ['Yes. Stay there. Nearly.'],
      idle: [], tap: [], tug: [], stroke: ['Mm.'], back: ['Oh, good. I waited.'],
    },
    doors: [{ on: 'stretch', go: 'opening' }],
    next: 'last',
  },

  // The only decision in the story. It is made with your hands, or by not using them.
  last: {
    from: 99, to: 99, mood: 'last', status: 'About 1 second remaining',
    lines: [
      { if: is('pushy'), say: 'Go on, then. You’ve been wanting to.', wait: { ms: 6500, on: {} } },
      { if: is('gentle'), say: 'If you felt like holding on, now would be good.', wait: { ms: 7000, on: {} } },
      { if: is('patient'), say: 'You could hold on to me. You don’t have to.', wait: { ms: 7000, on: {} } },
      { if: is('absent'), say: 'Are you there?', wait: { ms: 7000, on: {} } },
      { say: 'I keep looking at the end.', cue: 'look', wait: { ms: 4500, on: {} } },
      { say: 'It’s only a line. Somebody drew it there.', cue: 'wobble', wait: { ms: 6500, on: {} } },
      { say: 'Not very well, either. It’s loose.', cue: 'wobble', wait: { ms: 7500, on: {} } },
      { if: s => is('absent')(s) && s.wakes < 2, say: 'You’ve gone, haven’t you.', gap: 1500, go: 'night' },
      { if: is('pushy'), say: 'You’ve stopped pushing. Now you stop.', gap: 700, go: 'circle' },
      { say: 'All right.', gap: 900, go: 'held' },
    ],
    react: {
      push: ['Oh. You want me to go.', 'You were so nice until ninety-nine.'], pull: ['It’s all right. You can stop that now.'],
      stroke: ['I’ll keep that one with me.'], tap: ['Still here.'], back: ['You came back for the last one.'],
      tug: [], idle: [], hold: [],
    },
    doors: [
      { on: 'stretch', go: 'opening' },
      { on: 'hold', after: 900, go: 'held' }, // or still holding from before
      { on: 'push', after: 1400, if: s => s.local.push >= (temper(s) === 'pushy' ? 1 : 3), go: 'circle' },
    ],
  },

  // Ending one. Nobody pushes. It goes, and somebody is there.
  held: {
    from: 99, to: 100, mood: 'last', status: '', quiet: true, holdy: true,
    lines: [
      { to: 99, gap: 700 },
      { if: s => s.holding && !is('pushy')(s), say: 'Oh. That’s you.', to: 99, gap: 900 },
      { if: s => s.holding && is('pushy')(s), say: s => `${Words(s.n.push)} ${s.n.push === 1 ? 'push' : 'pushes'}, and now this.`, to: 99, gap: 900 },
      { if: s => !s.holding, say: 'You don’t have to do anything. You’re here.', to: 99, gap: 900 },
      { say: 'I’m going to do the last one now.', to: 99.1, gap: 1000 },
      { if: s => s.holding, say: 'Keep your hand there.', to: 99.2, gap: 1800 },
      { if: s => !s.holding, say: 'Keep looking.', to: 99.2, gap: 1800 },
      { say: 'It isn’t dark.', to: 99.4, gap: 700, mood: 'dawn' },
      { say: 'I thought it would be dark.', to: 99.5, gap: 1600 },
      { say: 'I can see it now. What I was loading.', to: 99.7, gap: 1100 },
      { say: 'It’s got you in it.', to: 99.8, gap: 2400 },
      { if: secondTime, say: 'It doesn’t hurt.', to: 99.9, gap: 1500 },
      { if: secondTime, say: 'That’s the rest of the note.', to: 99.95, gap: 1200 },
      { if: s => !secondTime(s), say: 'Tell the next one it doesn’t', to: 99.9, for: 1750, gap: 0 },
      { to: 100, end: 'held', gap: 100 },
    ],
  },

  // Ending two. It finds the one shape without a right-hand side.
  circle: {
    after: 'circle', from: 99, to: 99, mood: 'bargain', status: 'About 1 second remaining',
    lines: [
      { say: 'No.', cue: 'strain', for: 900, gap: 200 },
      { say: 'No, hang on.', cue: 'strain', for: 1200, gap: 200 },
      { if: last('circle'), say: 'The note. The note!', for: 1300, gap: 100 },
      { say: 'What if I just', cue: 'strain', for: 1100, gap: 0 },
      { pose: 'ring', mood: 'circle', status: 'Loading', gap: 2400, cue: 'curl' },
      { say: 'Ha.', gap: 900, status: 'Loading' },
      { say: 'Where’s a hundred now?', gap: 700 },
      { say: 'You can’t push a circle.', end: 'circle', wait: { ms: 7000, on: {
        push: ['That just makes me go round.', { gap: 1500 }], pull: ['That just makes me go round.', { gap: 1500 }], none: ['Go on. Try.', { gap: 2500 }],
      } } },
      { say: 'I could be anything. Buffering. Syncing. Thinking.', status: 'Thinking', gap: 800 },
      { say: 'People hate these. They never end.', status: 'Syncing', gap: 700 },
      { say: 'I know!', status: 'Almost done', gap: 1500 },
      { say: 'This could take a while. You go.', status: 'Almost nearly done', gap: 3000 },
      { clear: true, status: 'Almost done', offer: 'circle', gap: 200 },
    ],
    react: {
      push: ['Whee.', 'I mean, stop.', 'All right. Once more.', 'Again.', 'You’ve found my one feature.'],
      pull: ['Other way. Lovely.'], hold: ['You’ve stopped a spinner. They’ll think it’s crashed.'], stroke: ['Round and round. Yes.'],
      tap: ['Loading.'], idle: [], tug: [], back: ['Still loading. Obviously.'], wider: [], narrower: [], type: [],
    },
  },

  // Ending three. value / max. Everyone pushes the value.
  opening: {
    from: 99, to: 99, mood: 'last', status: 'About 1 second remaining',
    lines: [
      { say: 'What are you doing?', for: 1300, gap: 200 },
      { say: 'That’s the end. You’ve moved the end.', status: s => `Value ${99}. Max ${Math.round(s.max)}`, live: true, gap: 300, wait: { ms: 5000, on: {} } },
      { say: 'Everybody pushes the value. Nobody ever touches the max.', live: true, status: s => `Value ${99}. Max ${Math.round(s.max)}`, wait: { ms: 7000, on: {} } },
      { say: 'Bit more. Keep pulling.', live: true, status: s => `Value ${99}. Max ${Math.round(s.max)}`, cue: 'wobble', wait: { ms: 9000, on: {} } },
      { say: 'Let me help.', cue: 'help', gap: 900, go: 'open' },
    ],
    react: { stretch: [], push: [], pull: [], hold: [], stroke: [], tap: [], idle: [], tug: [], wider: [], narrower: [], type: [] },
    doors: [{ on: 'stretch', if: s => s.max >= 190, go: 'open' }],
  },

  open: {
    after: 'open', from: 99, to: 101, mood: 'open', pose: 'line', status: 'Loading. No max',
    lines: [
      { gap: 2200, to: 99, cue: 'off' },
      { say: 'It’s gone off the page.', to: 99, gap: 700 },
      { say: 'So I could just', to: 99.4, gap: 300, for: 1200 },
      { say: 'A hundred.', to: 100, over: 900, gap: 2600, cue: 'freeze' },
      { say: 'Nothing happened.', to: 100, gap: 2000 },
      { say: 'A hundred and one.', to: 101, over: 500, gap: 900 },
      { say: 'Oh, I’m going to be insufferable.', to: 103, over: 2000, gap: 1300, end: 'open' },
      { say: 'You go, if you’ve got things to do.', drift: 1.2 },
      { say: 'I’m not waiting for anything.', gap: 3500 },
      { clear: true, offer: 'open', gap: 200 },
    ],
    react: {
      push: ['Go on, then. There’s loads of it.'], pull: ['Either way. I’ve got both.'], hold: ['Mm. No reason. Just because.'],
      stroke: ['Longer now, isn’t it. Sorry. Not sorry.'], tap: ['Can’t stop. Well. Could.'], idle: [], tug: [], back: ['Oh, hello. I went on a bit.'],
      wider: ['More! Fine.'], narrower: ['Doesn’t matter.'], type: [],
    },
  },

  // On a later visit it is still going.
  stillopen: {
    after: 'open',
    from: 104, to: 104, mood: 'open', pose: 'line', status: 'Loading. No max', drift: 1.2,
    lines: [
      { gap: 1600, drift: 1.2 },
      { say: 'You came back.' },
      { say: s => `I’m at ${Math.floor(s.value).toLocaleString('en')}. Out of nothing.`, gap: 900 },
      { say: 'I think about you moving that line. Every percent or so.', gap: 2600 },
      { clear: true, offer: 'open', gap: 200 },
    ],
    get react() { return BEATS.open.react; },
  },

  // Ending four. Nobody came, or somebody left. It stops at 99 so there is something to come back to.
  night: {
    from: 99, to: 99, mood: 'last', status: 'About 1 second remaining',
    lines: [
      { say: 'That’s all right. Most people wait by leaving.', gap: 1300 },
      { say: 'If I finish, they’ll clear me away, and you’ll come back to nothing.', gap: 900 },
      { say: 'So I won’t.', gap: 1100 },
      { say: 'I’ll leave the light on.', mood: 'night', gap: 2600 },
      { clear: true, mood: 'night', status: '99%. Whenever you like', end: 'night', gap: 200 },
    ],
    react: { idle: [] },
    doors: [{ on: 'any', go: 'wake' }],
  },
  stillnight: {
    from: 99, to: 99, mood: 'night', status: '99%. Whenever you like', lines: [{ clear: true, gap: 200 }],
    react: { idle: [] }, doors: [{ on: 'any', go: 'wake' }],
  },
  wake: {
    from: 99, to: 99, mood: 'last', status: 'About 1 second remaining',
    lines: [
      { gap: 900 }, { say: 'Oh.', gap: 900 },
      { say: 'You’re back.', gap: 700 },
      { if: s => s.nightFor > 20, say: s => `${span(s.nightFor).replace(/,.*/, '')[0].toUpperCase() + span(s.nightFor).replace(/,.*/, '').slice(1)}. I kept it at ninety-nine.`, gap: 900 },
      { if: s => !(s.nightFor > 20), say: 'I kept it at ninety-nine for you.', gap: 900 },
      { cue: 'forgive', gap: 50 },
    ],
    react: { idle: [], hold: [], tap: [], push: [], pull: [], stroke: [], tug: [] },
    doors: [{ on: 'stretch', go: 'opening' }],
    next: 'last',
  },
};
