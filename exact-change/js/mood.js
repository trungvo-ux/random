// The machine's feelings. love runs from -5 to 8. Everything it says fits in 16 characters, because that is the display.
export const WIDTH = 16;
export const newMood = () => ({ love: 0, grudge: 0, sulk: 0, pats: 0, sales: 0, tilts: 0, gift: false, visits: 0 });
export const FOND = 3;               // at this point it will let you touch its name
const L = {
  hello: ['STILL LIGHT OUT', 'OPEN. OBVIOUSLY.', '3 AM. HELLO.'], back: ['YOU AGAIN. GOOD.', 'KEPT YOUR PLACE'], wary: ['OH. IT IS YOU.', 'I HAVE A DENT'],
  idle: ['HMMMMMMMMMMMMMMM', 'SUN IS STILL UP', 'NO CHANGE GIVEN', 'GULLS OWE ME 5', 'TAP THE GLASS', 'COINS GO IN HERE', 'I LIKE THE HUM', 'BOAT WENT AT 9'],
  idleFond: ['STAY A BIT', 'NICE COAT', 'MY NAME IS LOOSE', 'YOU MAY TOUCH IT', 'THE Å I MEAN'], idleSour: ['SHOP ELSEWHERE', 'DENT STILL HERE', 'I KEEP A LIST'],
  coin: ['LOVELY', 'THANK YOU', 'CLUNK', 'WARM FROM A HAND', 'GOOD WEIGHT'], spat: ['PTUI', 'WIPE IT FIRST', 'RUB IT ON ME'], clean: ['THERE. SHINY.'],
  poor: ['NOT ENOUGH', 'A BIT MORE'], vend: ['GOOD CHOICE', 'COMING DOWN', 'MIND YOUR HEAD', 'ONE MOMENT'], hang: ['IT IS STUCK. OH.', 'WELL. ROCK ME.', 'NOT MY FAULT'],
  freed: ['TA-DA', 'MEANT TO DO THAT'], two: ['TWO. SHHH.'], gift: ['ON THE HOUSE'], shove: ['OI', 'EASY', 'GENTLY', 'I AM BOLTED DOWN'], warn: ['I MEAN IT', 'LAST WARNING'],
  tilt: ['* * * TILT * * *'], sulk: ['...', 'NO.', 'NOT TALKING', 'HMPH'], sorry: ['FINE. FORGIVEN.'], pat: ['OH', 'HM. NICE.', 'COLD HANDS', 'AGAIN'], tap: ['TOK', 'THAT IS MY FACE', 'YES?'],
  soldout: ['ALL GONE'], letter: ['LETTER FIRST'], 'noÅ': ['THERE IS NO C4', 'Å IS NOT C4', 'I HAVE NO Å KEY'], refused: ['NOT FOR YOU', 'SAY SORRY'], pant: ['5 KR FOR RUBBISH', 'YUM. PAPER.'], restock: ['MADE ANOTHER ONE'],
  under: ['DUSTY DOWN THERE', 'THAT TICKLES'], moth: ['SHE BORROWED IT'], notmoney: ['NOT MONEY', 'A STONE. REALLY.'],
  ring0: ['NOT FOR SALE', 'ASK NICELY', 'I HAVE NO Å KEY', 'ONLY A PLAIN A', 'MISSING ITS RING', 'WHO HAS A RING', 'LOOK UP'],
  ringNo: ['THAT IS MY NAME', 'NOT YOU. NOT YET', 'BE NICE FIRST'], ringYes: ['OH. GO ON THEN', 'MIND MY NAME'], ringOff: ['I AM SMATT NOW'],
  vowel: ['THAT IS A VOWEL'], wrongKey: ['THAT IS NO WORD'], ringOn: ['OH. Å.', 'NOBODY EVER DID'], ringHome: ['WHOLE AGAIN'], secret: ['ÅÅÅÅÅÅÅÅÅÅÅÅÅÅÅÅ'], after: ['SO YOU SAW.'],
};
export const LINES = L;
export function say(event, roll = Math.random(), n) { const a = L[event] || ['?']; return a[n === undefined ? Math.floor(roll * a.length) % a.length : Math.min(n, a.length - 1)]; }
const DELTA = { coin: 0.05, moment: 1, pant: 0.4, shove: -0.08, tilt: -2, freed: 0.1, sorry: 0.6, secret: 3 };
export function feel(m, event) {
  if (event === 'pat') { if (m.pats < 6) { m.pats++; m.love += 0.25; } if (m.sulk > 0) m.sulk -= 3; }
  else m.love += DELTA[event] || 0;
  if (event === 'tilt') { m.tilts++; m.grudge = Math.min(3, m.grudge + 1); m.sulk = 16; }
  if (event === 'pant' || event === 'moment') m.grudge = Math.max(0, m.grudge - 1);
  m.love = Math.max(-5, Math.min(8, m.love)); return m;
}
// Sulking wears off by itself. Patting shortens it. Returns true on the tick it ends.
export function calm(m, dt) { if (m.sulk <= 0) return false; m.sulk = Math.max(0, m.sulk - dt); return m.sulk === 0; }
// One sale in a while it settles a score, either way.
export function whim(m, roll) {
  if (m.grudge > 0 && roll < 0.3) return 'refuse';
  if (m.love >= 2 && m.sales > 3 && roll > 0.86) return 'free';
  return 'fair';
}
export const greeting = m => m.visits < 2 ? 'hello' : m.grudge > 0 || m.love < -1 ? 'wary' : 'back';
export const idleSet = m => m.love < -1 ? 'idleSour' : m.love >= FOND ? 'idleFond' : 'idle';
