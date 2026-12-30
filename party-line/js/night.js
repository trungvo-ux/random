// The night: twelve calls, second and third visits, and the dawns. Pure text and small choosers.
import { PEOPLE, IDS } from './people.js';
import { PAIRS, pairKey } from './pairs.js';
const L = (who, text) => ({ who, text }), N = id => PEOPLE[id].name;
const pick = (a, n) => a[((n % a.length) + a.length) % a.length];

export const CALLS = [
  { who: 'ham', want: 'goose', ask: ['Operator! At last, a face. A voice. Whichever you are.', 'Get me an audience that cannot leave. Hung there, if need be. Nailed.'] },
  { who: 'bar', want: 'knit', ask: ['Hello. Sorry. I am nearly finished.', 'Is there somebody up who is also being careful not to come to an end?'] },
  { who: 'tea', want: 'vend', ask: ['Teacup here. Mainly fair. Biscuits, nil.', 'Seeking a supplier. Glass front. Reported leaning.'] },
  { who: 'div', want: 'ski', ask: ['Hello, is this up?', 'I would like someone who falls down hills on purpose. I want to ask about the on purpose.'] },
  { who: 'click', want: 'cat', ask: ['Something has gone off my bench. Did not fall. Was pushed.', 'Get me whoever is looking innocent.'] },
  { who: 'knit', want: 'bar', ask: ['I am fine. I am only ringing to say that.', 'You would not have anybody who is nearly there, and stuck on the nearly?'] },
  { who: 'feral', want: 'moth', ask: ['We would like to speak to someone. If you agree. Do you agree?', 'Someone nobody has seen. We feel we would have a lot not to look at.'] },
  { who: 'bar', want: 'knit', again: true, ask: ['It is me. I have gone up a bit.', 'Could I have the one from before? If they are still in one piece.'] },
  { who: 'goose', want: 'click', ask: ['Honk. There is a knocking under my paint.', 'I need someone who can tell what a thing is by hitting it. Gently.'] },
  { who: 'cat', want: 'tea', ask: ['Cat.', 'Get me something full. Near an edge.'] },
  { who: 'moth', want: 'feral', ask: ['Good evening to our listener. We believe there is one.', 'It lives in long grass, and it keeps asking if that is all right.'] },
  { who: 'knit', want: 'bar', again: true, ask: ['This is the last row. It is fine. It is quite a good row.', 'The one who was nearly there. Are they still nearly there? I should like to not be on my own for this.'] },
];
export const EXTRA = [
  ['feral', 'Someone with a lid. We are looking for a small, closed place.'], ['feral', 'Is there anyone who has never been asked for anything?'],
  ['bar', 'Anybody. As long as they are not in a hurry.'], ['bar', 'Someone who has been over an edge and rung back.'],
  ['knit', 'Someone warm. I have run out of my own.'], ['knit', 'Nobody special. Somebody who will not pull.'],
  ['vend', 'Somebody pressed me and walked off. Find them. I owe them a biscuit.'], ['vend', 'Someone who will lean on me. Not hard.'],
  ['moth', 'We need a guest. The last one was a lamp.'], ['moth', 'Someone who can describe a colour quietly.'],
  ['tea', 'Low pressure. I should like some high.'], ['tea', 'A steady hand. Any steady hand. Soon.'],
  ['ski', 'Give me someone who stops too suddenly. I can help. Eeease.'], ['ski', 'I want to talk to somebody with no curve at all. For the holiday.'],
  ['click', 'Somebody solid. I have had soft all day.'], ['click', 'Whoever made that noise. It was a good noise.'],
  ['div', 'Whoever has the middle. I only want to see it.'], ['div', 'Something flat, please.'],
  ['ham', 'A critic! No. A friend. No. A critic.'], ['ham', 'Someone who can hold a pause so I may fill it.'],
  ['goose', 'Someone not yet dry.'], ['goose', 'Honk. The management.'],
  ['cat', 'Whoever is asleep. I have something to tell them about breakfast.'], ['cat', 'A bird. No reason.'],
];

const BK2 = [L('bar', 'I went up a tenth after we spoke. Ninety-nine point one.'), L('knit', 'I went down a sleeve. We could be passing each other.'), L('bar', 'Does it hurt?'), L('knit', 'It tickles, and then there is a draught. I keep the wool. That is the thing nobody says. You keep all the wool.')];
const BK3 = [L('knit', 'Are you still there?'), L('bar', 'Ninety-nine point eight. I was saving the rest until you rang.'), L('knit', 'I have about forty stitches. I could go slowly.'), L('bar', 'I could too. I am extremely good at slowly.')];

// n: how many times this pair has already met tonight
export function pairLines(a, b, n = 0, salt = 0) {
  const k = pairKey(a, b); if (a === b) return selfLines(a);
  if (!n) return PAIRS[k];
  if (k === 'bar knit' && n < 3) return n === 1 ? BK2 : BK3;
  const [x, y] = (n + salt) % 2 ? [a, b] : [b, a], X = PEOPLE[x], Y = PEOPLE[y], m = n - 1 + salt;
  const out = [L(x, pick(X.again, m)), L(y, pick(Y.q, m)), L(x, pick(X.r, m + 1))];
  if (n % 2) out.push(L(y, pick(Y.bye, m))); else out.push(L(x, pick(X.q, m + 1)), L(y, pick(Y.r, m + 2)));
  if (x === 'bar' || y === 'bar') out.push(L('bar', pick(['I went up a little, while you were talking. Did you see?', 'I think I moved. Do not look.'], m)));
  return out;
}
export const selfLines = id => PEOPLE[id].self.map(t => L(id, t));
export function partyLines(ids, salt = 0) { // last in the list is the newest
  const g = [...ids].slice(-4), last = g[g.length - 1], rest = g.slice(0, -1);
  const out = [L(last, pick(PEOPLE[last].idle, salt)), L(rest[0], PEOPLE[rest[0]].party), L(rest[1 % rest.length], pick(PEOPLE[rest[1 % rest.length]].q, salt)), L(last, pick(PEOPLE[last].r, salt + 1))];
  if (rest[2]) out.push(L(rest[2], PEOPLE[rest[2]].party));
  out.push(L(rest[0], pick(PEOPLE[rest[0]].bye, salt))); return out;
}

const STAY = { // what each of them does when asked to hold on, and what they say just after
  feral: ['We will stay. You did not have to ask. Nobody has ever not had to ask.', 'We looked. We came right out of the grass and looked.'],
  bar: ['I will stay on. Waiting is the thing I am best at.', 'That sounded all right. From here it sounded all right.'],
  knit: ['I will hold the end. That is what an end is for.', 'There. Now you are fine as well.'],
  vend: ['Lean on the glass. I do not mind it.', 'Clunk. That is the good noise. Something arrived.'],
  moth: ['We cancel the next programme. We will just leave the microphone open.', 'And that was the sound of somebody being all right. No further news.'],
  tea: ['Holding steady. All vessels are holding steady.', 'Calm. Calm. Calm. Visibility: you.'],
  ski: ['I count you down. No hurry. Ease out. The longest tail I have.', 'Perfect landing. I say this to nobody. Perfect landing.'],
  click: ['Go on. I have put felt down.', 'Hear that? No crack in it anywhere.'],
  div: ['I will stop rolling. For this I can stop.', 'Oh. You are in the middle. That is what it looks like.'],
  ham: ['For once I shall say nothing at all.', 'I have no notes.'],
  goose: ['I am not going anywhere. It is my whole gift.', 'Honk. The man underneath me has woken up. He says good morning.'],
  cat: ['I am sitting on the edge. There is room.', 'See. Floor.'],
};
export const GIFT = { feral: 'a list of partners, all crossed out', bar: 'one percent, wrapped', knit: 'most of a sleeve', vend: 'whatever was stuck on B2', moth: 'a frequency', tea: 'a small craft warning', ski: 'a longer ending', click: 'a brass button', div: 'its spare pixel', ham: 'two tickets, front row, no date', goose: 'the egg', cat: 'a glass, in pieces' };

export const DAWNS = ['row', 'hold', 'mirror', 'round', 'party', 'talking', 'quiet'];
// log: { pairs: {key: n}, selfs, parties, total, heard, unheard, last: [a,b] }
export const freshLog = () => ({ pairs: {}, selfs: 0, parties: 0, total: 0, heard: 0, unheard: 0, last: null });
const best = (log, id) => Object.entries(log.pairs).filter(([k, n]) => n > 1 && (!id || k.split(' ').includes(id))).sort((a, b) => b[1] - a[1])[0];
export function chooseDawn(log) {
  if (log.total < 3) return 'quiet';
  if ((log.pairs['bar knit'] || 0) >= 2) return 'row';
  if (log.selfs >= 3) return 'mirror';
  if (log.parties >= 3) return 'party';
  if (best(log, 'bar') || best(log, 'knit')) return 'hold';
  if (best(log)) return 'round';
  return 'talking';
}
export function dawnScene(log, forced) {
  const id = forced || chooseDawn(log); let lines, title, after, pair = ['bar', 'knit'];
  if (id === 'row') {
    lines = [L('knit', 'That was the last row. I am mostly a ball now.'), L('bar', 'Are you still fine?'), L('knit', 'Yes. That is the odd part. Is it time?'), L('bar', 'Nearly. Would you stay on the line?'), L('knit', 'I have tied my end to your end. Go on.'), L('bar', 'One hundred.'), L('bar', 'Oh. It is only morning.')];
    title = 'The last row'; after = 'The bar finished at six. The jumper was already casting on again, ninety-nine stitches wide, and then one more.';
  } else if (id === 'hold') {
    const k = (best(log, 'bar') || best(log, 'knit') || ['bar cat'])[0].split(' '), me = k.includes('bar') ? 'bar' : 'knit', o = k.find(x => x !== me); pair = [me, o];
    lines = me === 'bar' ? [L('bar', 'It is me again. I would like to try it now, if somebody would hold on.'), L(o, STAY[o][0]), L('bar', 'Ninety-nine point nine.'), L('bar', 'One hundred.'), L(o, STAY[o][1])]
      : [L('knit', 'It is me. There is one stitch left. Would somebody hold the end?'), L(o, STAY[o][0]), L('knit', 'There. All of it.'), L('knit', 'I feel lighter. I actually am fine. How strange.'), L(o, STAY[o][1])];
    title = `${N(o)} stayed on`; after = me === 'bar' ? `The bar finished at six, with ${N(o)} on the line. It was over in a sixtieth of a second and then they talked for an hour.` : `The jumper came apart at six, with ${N(o)} holding the end. By seven it was a scarf, and looked relieved.`;
  } else if (id === 'mirror') {
    lines = [L('bar', 'I asked myself what happens at a hundred.'), L('knit', 'And I asked myself if I was fine.'), L('bar', 'I said, you could just look.'), L('knit', 'I said no. It was very good to hear me say it.'), L('bar', 'One hundred.')];
    title = 'A word with yourself'; after = 'You put them through to themselves, one after another. It turned out to be who most of them were trying to reach.';
  } else if (id === 'round') {
    pair = (best(log) || ['tea cat'])[0].split(' '); const [a, b] = pair;
    lines = [L(a, 'Hello. It is me.'), L(b, 'I know. Who put you through?'), L(a, 'Nobody. I went round the back.'), L(b, pick(PEOPLE[b].again, 1)), L(a, 'Operator, you can leave this one in.')];
    title = 'Left plugged in'; after = `${N(pair[0])} and ${N(pair[1])} do not need the exchange any more. That is the best thing that can happen to an exchange.`;
  } else if (id === 'party') {
    lines = [L('ham', 'Is EVERYONE on this line?'), L('tea', 'All areas.'), L('bar', 'Good. Then would you mind counting with me? I am at ninety-nine.'), L('click', 'Go on.'), L('ski', 'And ease.'), L('goose', 'Honk.'), L('bar', 'One hundred.'), L('cat', 'Again.')];
    title = 'Party line'; after = 'Twelve people counted to one and then nobody wanted to be the first to hang up.';
  } else if (id === 'talking') {
    const o = log.last?.find(x => x !== 'bar' && x !== 'knit') || 'moth'; pair = ['bar', o];
    lines = [L('bar', 'Operator? I have spoken to people all night, and I kept meaning to be afraid.'), L(o, pick(PEOPLE[o].again, 0)), L('bar', 'Then it got light. I looked, and I was at a hundred. I had missed it.'), L('bar', 'I was talking.')];
    title = 'Missed it, talking'; after = `Nobody knows exactly when the bar finished. ${N(o)} thinks it was during a story.`;
  } else {
    lines = [L('bar', 'Hello? No. That is all right.'), L('knit', 'I can hear yours ringing through the wall.'), L('bar', 'I can hear yours. It is nearly company.'), L('knit', 'It is company. I counted it.'), L('bar', 'One hundred. Did you hear?'), L('knit', 'Yes.')];
    title = 'Through the wall'; after = 'You hardly touched the board all night. They rang anyway, and listened to each other ringing.';
  }
  lines = [...lines];
  const tot = log.heard + log.unheard;
  if (tot >= 3 && log.heard === tot) lines.push(L('goose', 'And you, with the breathing. Go home. Honk. Thank you.'));
  else if (tot >= 3 && log.unheard > log.heard) lines.push(L('knit', 'Operator? You hardly listened. We would not have minded.'));
  const notes = Object.entries(log.pairs).filter(([k]) => k !== pairKey(...pair) && k !== 'bar knit').sort((a, b) => b[1] - a[1]).slice(-2).map(([k]) => { const [a, b] = k.split(' '); return `${N(a)} sent ${N(b)} ${GIFT[a]}. ${N(b)} sent back ${GIFT[b]}.`; });
  return { id, title, after, lines, pair, notes };
}
