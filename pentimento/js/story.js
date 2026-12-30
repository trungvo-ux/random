// Words. The log is written by what came off; the label by what you left on. Pure.
export const CANVASES = {
  goose: {
    peek: [770, 215, 82, 58],
    was: 'A goose, probably', lot: 'Lot 212. Brown landscape with bird.',
    regions: { moon: [715, 215, 70, 70], head: [560, 330, 60, 55], sky: [330, 150, 170, 90], arc: [440, 250, 60, 80], bush: [125, 880, 60, 120], barge: [190, 440, 110, 100], ribbon: [592, 590, 92, 66], grass: [775, 1125, 180, 58],
      face: [560, 400, 85, 100], baby: [374, 686, 58, 56], arms: [520, 800, 110, 70], watch: [128, 780, 60, 150], sock: [745, 1140, 90, 44], page: [915, 770, 70, 34], note: [180, 1150, 130, 34], lamp: [715, 218, 60, 54], window: [180, 380, 100, 160] },
    pigments: ['#1b6675', '#f7f2e2', '#2b7a50', '#ffe08a', '#d95a3c', '#1c4577'], pigmentNames: ['evening', 'goose', 'meadow', 'moon', 'kitchen', 'coat'],
    log: [
      ['start', () => 1, 'Received: one brown picture. Frame says GOOSE. Taking its word for it.'],
      ['dust', s => s.t.dusted > .02 || s.dusting > 40, 'Dust. Then the thing the dust was stuck to.'],
      ['v1', s => s.t.cleaned > .015, 'Varnish coming away the colour of strong tea. Somebody smoked in front of this for eighty years.'],
      ['moon', s => s.r.moon.clean > .6, 'That is not a stain. That is the moon.'],
      ['sky', s => s.r.sky.clean > .6, 'The sky is green. It was always green. Apologies to the sky.'],
      ['head', s => s.r.head.clean > .6 && s.r.head.upper > .4, 'It is a goose. It is looking at me as though I am late.'],
      ['arc', s => s.r.arc.clean > .6 && s.r.arc.upper > .3, 'An arc in the cloud behind the head. Clouds do not have upholstery.'],
      ['bush', s => s.r.bush.clean > .6 && s.r.bush.upper > .3, 'Bush, lower left. Has a neck.'],
      ['uv', s => s.uv, 'Ultraviolet. Three patches light up that have no business being younger than the rest.'],
      ['uvlow', s => s.uv && s.t.cleaned > .25, 'Something under the goose. It is sitting down.'],
      ['barge', s => s.r.barge.over < .35 && s.r.barge.upper > .35, 'The barge is a later invention. Behind it, a house with one window lit, and somebody in it, up late, holding a brush.'],
      ['ribbon', s => s.r.ribbon.over < .35 && s.r.ribbon.upper > .35, 'Ribbon removed. The goose is wearing a watchman\u2019s whistle. Regulation issue.'],
      ['grass', s => s.r.grass.over < .35 && s.r.grass.upper > .35, 'Under the grass, in yellow: \u201cNobody slept. M. Voss, 1871.\u201d Nobody had asked.'],
      ['inter', s => s.t.lower > .0004 || s.interlayer, 'There is a clean varnish between the goose and whatever is below. You only do that if you mean to come back.'],
      ['lamp', s => s.r.lamp.lower > .5, 'The moon has a lamp under it. Same place, same yellow. She used what she had.'],
      ['face', s => s.r.face.lower > .5, 'A man, where the neck was. Night watchman\u2019s cap. Very asleep.'],
      ['watch', s => s.r.watch.lower > .5, 'The bush was the goose. The real one. Awake, at the window, wearing his whistle.'],
      ['page', s => s.r.page.lower > .6, 'His duty log, open on the table: \u201c3 am. All well.\u201d In very round handwriting. Not his, I think.'],
      ['sock', s => s.r.sock.lower > .6, 'One boot. One sock. One toe. She painted the toe with real affection.'],
      ['baby', s => s.r.baby.lower > .45, 'The white of the goose is the white of a blanket. There is a baby in it.'],
      ['note', s => s.r.note.lower > .6, '\u201cMy Watchman. Night 41.\u201d Forty-one nights. So that is why he was asleep.'],
      ['why', s => s.log.includes('face') && s.log.includes('baby') && s.log.includes('grass'), 'A sleeping watchman loses his post. So before the inspector came she painted over the evidence, and gave the goose the credit.'],
    ],
    endings: {
      brown: ['Brown Picture', 'Artist unknown, date unknown, subject unlikely', 'Acquired as a goose. The Museum has elected not to find out. Visitors report a sense of being watched.'],
      dealer: ['Goose with Ribbon', 'Attributed to a dealer\u2019s idea of what sells, 1893', 'A cheerful seasonal piece. The ribbon, the barge and some of the grass are younger than the goose, who appears to know.'],
      upper: ['The Night Watch(man\u2019s Goose)', 'Marit Voss, 1871. Oil on canvas, one night', 'Painted in haste for the visit of a town inspector, who was told that somebody here had been awake all along, and was shown a portrait of them. There is an older picture beneath. We know. We have left them sleeping.'],
      both: ['Nobody Slept', 'Marit Voss, 1871, twice', 'Through an opening in the goose you can see what it was guarding. She put a clean varnish between the two so that one day someone could. The inspector never looked closely. You did.'],
      lower: ['My Watchman, Night 41', 'Marit Voss, 1871. Oil on canvas', 'Her husband, his post, their daughter, and the goose who did his rounds. Marit hid this to save his job. The picture that hid it was a very good goose. It survives in photographs and on this label.'],
      ruin: ['Study in Linen', 'Marit Voss, and later hands. Mostly later hands', 'Traces remain of a goose, a man, and a great deal of enthusiasm. The canvas is original. The Museum thanks the conservator, who has moved on.'],
    },
  },
  lemons: {
    peek: [300, 950, 82, 58],
    was: 'Still life, council property', lot: 'From the Council Chamber. Fruit, brown.',
    regions: { jug: [175, 230, 70, 130], cloth: [450, 330, 200, 50], first: [250, 960, 60, 50], some: [470, 860, 230, 130], dish: [146, 712, 110, 40], hem: [400, 1150, 330, 40], pear: [872, 262, 80, 76], napkin: [832, 645, 90, 74], plaque: [459, 1046, 208, 38],
      swim: [250, 950, 74, 62], crowd: [470, 820, 250, 190], boat: [146, 700, 120, 54], vicar: [860, 880, 42, 80], light: [178, 200, 50, 130], far: [872, 262, 60, 50], huts: [400, 1140, 330, 54], shore: [900, 215, 90, 26] },
    pigments: ['#3fa3a6', '#fff8e4', '#c2473f', '#ffd838', '#17496f', '#f7ab84'], pigmentNames: ['cloth', 'jug', 'wall', 'lemon', 'deep', 'shoulder'],
    log: [
      ['start', () => 1, 'Received from the town council: fruit. It hung behind the Alderman\u2019s chair for sixty-one years. So did his pipe smoke.'],
      ['dust', s => s.t.dusted > .02 || s.dusting > 40, 'Dust, chalk, and what I believe is a biscuit.'],
      ['v1', s => s.t.cleaned > .015, 'Sixty-one years of council meetings, dissolving nicely.'],
      ['first', s => s.r.first.clean > .6, 'A lemon.'],
      ['some', s => s.r.some.clean > .6, 'More lemons. Nobody arranges lemons like this. They look as if they are going somewhere.'],
      ['jug', s => s.r.jug.clean > .6 && s.r.jug.upper > .4, 'A jug. Very upright, for a jug. It should be keeping ships off something.'],
      ['cloth', s => s.r.cloth.clean > .6 && s.r.cloth.upper > .4, 'The tablecloth has a tide.'],
      ['hem', s => s.r.hem.clean > .6 && s.r.hem.upper > .4, 'Striped hem. Red, red, orange. I have seen those stripes on something with a door.'],
      ['uv', s => s.uv, 'Ultraviolet. A pear, a napkin and a brass plaque, all glowing with guilt.'],
      ['uvlow', s => s.uv && s.t.cleaned > .25, 'There is a face under every lemon.'],
      ['plaque', s => s.r.plaque.over < .35 && s.r.plaque.upper > .35, 'The Alderman\u2019s plaque was hiding a sentence: \u201cCount them. W. Tarn 1908.\u201d'],
      ['napkin', s => s.r.napkin.over < .35 && s.r.napkin.upper > .35, 'Under the napkin, a rubber bathing cap, still wet. Somebody on the committee knew what that was.'],
      ['pear', s => s.r.pear.over < .35 && s.r.pear.upper > .35, 'The pear was a twelfth lemon. Smallest of all, nearly off the table.'],
      ['inter', s => s.t.lower > .0004 || s.interlayer, 'Clean varnish between the layers. She did not destroy it. She filed it.'],
      ['swim', s => s.r.swim.lower > .4, 'Under the first lemon: a yellow bathing cap, and a woman in it, having a lovely time.'],
      ['crowd', s => s.r.crowd.lower > .4, 'They are all in there. The Tuesday Club. The council banned them from the bay in June 1908.'],
      ['boat', s => s.r.boat.lower > .5, 'Rescue boat, one man, asleep. They were not relying on him.'],
      ['vicar', s => s.r.vicar.lower > .5, 'The vicar, on the jetty, looking away as hard as he can.'],
      ['light', s => s.r.light.lower > .5, 'The jug is a lighthouse. I would like it noted that I said so.'],
      ['huts', s => s.r.huts.lower > .5, 'The hem is bathing huts. Seven, all locked. The council had the keys.'],
      ['far', s => s.r.far.lower > .45, 'The twelfth. No face, she is looking the other way. She never turned round.'],
      ['shore', s => s.r.shore.lower > .5, 'Three small houses on the far side. One has a light on.'],
      ['why', s => s.log.includes('plaque') && s.log.includes('crowd') && s.log.includes('far'), 'So she turned twelve swimmers into fruit, gave them to the council, and the council hung them where it could not help but look. Every Tuesday.'],
    ],
    endings: {
      brown: ['Fruit (Brown)', 'Anonymous gift, reluctantly accepted', 'A still life from the Council Chamber. It has been suggested that there are lemons.'],
      dealer: ['Lemons with Pear', 'Gift of Alderman Crumb, who did not paint it', 'A pleasing arrangement, improved by committee in 1909. The committee\u2019s report on the pear runs to nine pages and does not say why.'],
      upper: ['Count Them', 'Winifred Tarn, 1908. Oil on canvas', 'Twelve lemons and one damp cap. Something is swimming about beneath, and the Museum would rather you wondered. For sixty-one years nobody on the council counted.'],
      both: ['The Tuesday Club, with Lemons', 'Winifred Tarn, 1908, and 1908 again', 'Half fruit, half swimmers. One woman painted both, and hung them in the room where she had been told no. The twelfth reached the far side. She wrote in March. She had opened a tea shop.'],
      lower: ['The Tuesday Club, Crossing', 'Winifred Tarn, 1908. Oil on canvas', 'Banned from the bay, twelve women swam it anyway. The one in front did not come back, on purpose. This picture spent sixty-one years disguised as lemons. The lemons, which were excellent, are gone.'],
      ruin: ['Tablecloth', 'After Winifred Tarn. Some distance after', 'Very clean. The Museum regrets that there is no longer anything on it.'],
    },
  },
};
// Said about the conservator rather than the picture.
export const COMMON = [
  ['under', s => !s.uv && s.t.cleaned > .3, 'Ridges in the paint that belong to no goose, lemon or cloud. Something is under this. The UV torch would know.'],
  ['next', s => s.uv && s.t.cleaned > .8 && s.t.lower < .0004, 'Clean. Hang it as it is, or go down a floor: gel on, wait for it to cloud, lift with a swab. The top picture does not come back.'],
  ['warn', s => s.flags?.warn, 'There is colour on the swab, and it is not dirt. Moving on before I regret it.'],
  ['hurt', s => s.flags?.hurt, 'Kept rubbing. The colour on the swab used to be on the painting.'],
  ['cut', s => s.flags?.cut, 'Scalpel slipped. The painting did not deserve that.'],
  ['blunt', s => s.flags?.blunt, 'Blade skates on varnish. Clean first, then cut. I teach this course.'],
  ['gelup', s => s.flags?.gelup, 'That was not varnish. That was the picture. It came away whole, and it does not go back.'],
  ['fill', s => s.flags?.fill, 'Filled a loss in thin upright lines. From here, invisible. From there, honest.'],
  ['wrong', s => s.flags?.wrong, 'Inpainted in a colour the artist did not own.'],
];
export const ENDINGS = ['brown', 'dealer', 'upper', 'both', 'lower', 'ruin'];
// Order matters: ruin outranks everything, then what is showing, then what was left alone.
export function ending(t) {
  if (t.bare + t.worn * .5 > .13) return 'ruin';
  if (t.lower > .5) return 'lower';
  if (t.lower > .006) return 'both';
  if (t.cleaned < .3) return 'brown';
  if (t.overLeft > .4) return 'dealer';
  return 'upper';
}
export function advance(id, s) { const out = []; for (const [k, test, line] of [...CANVASES[id].log, ...COMMON]) if (!s.log.includes(k) && test({ ...s, log: [...s.log, ...out.map(o => o.k)] })) out.push({ k, line }); return out; }
const pc = x => `${Math.max(1, Math.round(x * 100))}%`;
export function label(id, t, extra = {}) {
  const e = ending(t), [title, by, text] = CANVASES[id].endings[e], notes = [];
  if (e !== 'ruin' && (t.bare > .003 || t.worn > .02)) notes.push(t.filled > .6 ? (extra.wrong > .35 ? 'Losses filled by a conservator with a personal sense of colour.' : 'Small losses filled, in fine upright lines, so you can tell.') : 'Some wear is recent. We have spoken to the person.');
  if (t.cleaned > .3 && t.cleaned < .9 && e !== 'ruin') notes.push(`${pc(1 - t.cleaned)} still under the old varnish, for comparison.`);
  if (e === 'both' && t.overLeft > .4) notes.push('Later additions retained out of fairness.');
  return { ending: e, title, by, text, notes };
}
