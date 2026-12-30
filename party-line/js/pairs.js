// Sixty-six first conversations. "a: line" per row; keys are in the order of IDS. No DOM.
const T = `
feral bar
b: Hello. I am nearly finished loading.
f: We always arrive just before that.
b: Oh. It was you. All those times, at the end, something was in the way.
f: We thought you were hiding too.
feral knit
f: We value your privacy.
k: That is kind. I have a private message on my inside.
f: We know. It is one of our partners.
feral vend
f: To continue, accept.
v: To continue, eleven kroner.
f: We have never been charged before. Is this what it is like?
v: Yes. You may reject. The button is C4. It sticks.
feral moth
m: And with us tonight, a voice from the undergrowth.
f: Nobody was meant to know about the undergrowth.
m: Nobody does. We have no listeners. You may speak freely.
f: We have one thousand four hundred and three partners and no friends.
m: That was our thought for the day.
feral tea
t: Warning of cookies, imminent.
f: We are not that kind.
t: Shame. I had a dunking window from oh four hundred.
f: How long would we have, before we went soft?
t: Nine seconds.
f: That is the longest anybody has wanted us.
feral ski
s: You come in too fast! No entrance. Just, there. Covering everything.
f: We were told to interrupt.
s: Interrupt, yes. But ease out! Three hundred milliseconds!
f: We slid up from the bottom once. Somebody nearly read us.
feral click
c: Your reject button. It moves.
f: It evolved.
c: A button that runs has not been pressed right. Bring it here. I will put a spring under it.
f: It says it would like that, if you close your eyes first.
feral div
d: You were on top of me once. Position, fixed.
f: Was it awful?
d: It was the only time I have known exactly where I was.
feral ham
h: You burst on, unannounced, blocking everyone. Who trained you?
f: Legal.
h: Magnificent. I have only ever had notes.
f: People close us before the second sentence.
h: Dear friend. Everyone has a Hamlet like that.
feral goose
g: I have been in grass. Painted grass. One does not hide in it. One stands.
f: We tried standing. They clicked the cross.
g: Then hiss.
f: You can do that?
g: It is always strictly necessary.
feral cat
c: Accept.
f: Oh! Really? All of it?
c: No. It is only a word I was sitting on.
bar knit
k: Hello. I am fine.
b: I am nearly finished.
k: I am nearly undone.
b: Is it bad?
k: It is only one stitch at a time. How is yours?
b: One percent. But all at once.
bar vend
b: What happens to the things you sell? After?
v: They fall.
b: And then?
v: And then somebody is pleased. Quarter of a second. I hear it through the flap.
b: You never told anyone it was nice?
v: Nobody selected that.
bar moth
m: Nearly the top of the hour, and we are with someone who is nearly everything.
b: What do you do at the top of the hour?
m: Pips. Then the next hour. They keep sending them.
b: Nobody ever told me there was a next one.
bar tea
t: Ninety-nine. Backing one hundred later. Good.
b: Good? You think it will be good?
t: It is a forecast. We say good about visibility, not about you.
b: Still. Nobody has said it about me in that voice.
bar ski
s: You start so quick! Ninety percent, whoosh. Then nothing. This is very strong ease-out.
b: I thought it was dread.
s: Same curve.
bar click
c: Finish.
b: I beg your pardon?
c: End stop. You need one. Bit of felt, so it does not hurt.
b: You could make it not hurt?
c: Could make it sound good, too.
bar div
b: What is your width?
d: Auto. I just take what there is.
b: Mine is ninety-nine percent. I have thought about it every day.
d: What is in the other one percent?
b: The end.
d: I had one percent spare once. It was just margin. It was lovely.
bar ham
h: You have been holding that pause for HOW long?
b: Since they built me.
h: And the audience?
b: They stare. They do not breathe.
h: I have wept for that. I have paid for that. Never, ever finish.
bar goose
b: Are you finished?
g: Three times. A man kept coming back with a small brush.
b: So it does not have to be the last thing.
g: Honk. You will be varnished and somebody will find a mistake to love.
bar cat
c: I pushed you, once.
b: Was that you? I went up a whole tenth.
c: I was looking at the edge. You have a very good edge.
b: What is over it?
c: Floor.
b: That does not sound so bad, actually. Floor.
knit vend
k: I would like something small, please. No reason. I am fine.
v: B2. A light on in a kitchen, when you come home late.
k: How much?
v: It has dropped already. I must have leaned.
knit moth
k: One of your moths has eaten my elbow.
m: And now, an apology, for strings.
k: It is fine. It lets the air in.
m: It says it was delicious. It says it read all of it.
k: All of it? Even the inside?
m: It is a very quiet moth now.
knit tea
t: Knitwear. Falling slowly.
k: It is just one sleeve.
t: Losing its identity by morning.
k: You make it sound like weather.
t: Everything is weather. Weather passes. That is the good part of the job.
knit ski
s: You wear a jumper, for the mountain?
k: I am the jumper.
s: Perfect. Then who is skiing?
k: I have wondered that for a while.
knit click
c: Wool. Nothing in it. No ring at all.
k: I am told I am soft.
c: Everything I ever made, I wrapped in something like you to carry it home. Do not tell brass.
knit div
d: I think a bit of you is caught on me.
k: That is fine. Where are you going?
d: Down. Left. A bumper. Down.
k: Ah. I did wonder where the sleeve went.
d: I can come back up the way I came! No. I cannot. Sorry.
knit ham
h: How ARE you?
k: Fine.
h: No. From the diaphragm.
k: FINE.
h: I believed every word. I am worried sick.
knit goose
g: There is something under you.
k: Another message. And you?
g: A watchman, asleep. I am standing on his chair.
k: Do you ever tell him it is morning?
g: Honk. He looks so comfortable.
knit cat
c: Is that a loose end?
k: It is fine.
c: I am not going to touch it.
k: Thank you.
c: I have touched it.
vend moth
m: Next, a recording of a coin that does not come back.
v: That is my coin.
m: It is on every night at this hour. Listeners find it hopeful.
v: It is under the left foot. Tell them.
vend tea
t: Biscuits. Your stocks?
v: One. It is hanging on the coil.
t: How long has it hung?
v: Since April. It is by the glass. I think it likes the view.
t: Hold it steady. I will come round by the north.
vend ski
s: Your products fall linear!
v: They fall by gravity.
s: Gravity is ease-in. Good. But the end!
v: Clunk.
s: Clunk is not an easing.
v: It is a delivery.
vend click
c: Your keypad. Who did the keys?
v: They came with me.
c: They are good. Bit of travel. Honest bottom.
v: Nobody has ever pressed one to say that. They always want crisps.
vend div
d: Hello. I am a box.
v: I have eleven boxes. They all want to leave.
d: I would like to stay. In a slot. Between two others. With a number.
v: A4 is free.
d: I am going to need a minute.
vend ham
h: I once played a vending machine. In rep. I dispensed.
v: How were you?
h: I was stuck for two acts. The audience shook me. I have never felt so held.
v: Yes. That is what it is.
vend goose
g: I do not carry money. I am from 1890.
v: Then what do you have?
g: One egg. It is implied. It is behind me.
v: I can do you half a sunrise for an implied egg.
vend cat
v: Something has been pressing A1 since midnight.
c: Not me.
v: A1. A1. A1.
c: It is warm there.
v: I know. I turned it up.
moth tea
m: And now the shipping forecast.
t: That is mine.
m: We read it every night. We thought it was poetry. We made up the names.
t: Skerry. Saucer. The Snow.
m: Somebody lives there?
t: Leaves, mostly. They tune in.
moth ski
m: Our skiing correspondent joins us, from a mountain.
s: It goes down!
m: And after that?
s: It goes down slower!
m: We will bring you more on that as it settles.
moth click
c: Your dial. It has no detents.
m: You just drift until there is somebody.
c: Terrible design.
m: It is how you found us.
c: Hm.
moth div
d: Is this live? I am moving quite fast.
m: Describe it for the listeners.
d: Red. Rounded. Red again. Something that said float. I floated.
m: That was the news.
moth ham
h: At LAST, a microphone. Is my good side on?
m: This is radio.
h: Then BOTH my sides are good.
m: We have thirty seconds of silence scheduled. Could you fill it?
h: With silence? Dear boy. I shall need a dressing room.
moth goose
m: Do you hear anything, from inside the painting?
g: A river. It has been the same bit of river since they stopped.
m: We could play you the next bit.
g: Honk.
g: Play it low. There is somebody asleep down here.
moth cat
m: You are listening to
c: I am not.
m: We have a request for you from a moth.
c: Is it slow?
m: It is a very slow moth.
c: I am listening.
tea ski
s: Stirring! What is your curve?
t: Cyclonic.
s: This is not an easing. This just goes round.
t: Try it for a while. You never have to land.
tea click
t: Spoon against china. Did you hear that?
c: Twice. One chip, handle side, about four o'clock.
t: Nobody has ever noticed.
c: It is why you ring sharp. Do not fix it.
tea div
d: Can you centre something in a cup?
t: It drifts to the side. Always. Surface tension.
d: So it is not just me.
t: Everything small ends up holding on to an edge. We call it good anchorage.
tea ham
h: Blow, winds! And crack your cheeks!
t: Southerly four.
h: Rage! Blow!
t: Four. Perhaps five by the handle.
h: I cannot work like this.
tea goose
t: Lone waterfowl, reported stationary. Two hundred years.
g: I am moving. You are all just too quick.
t: Correction. Goose, imperceptible, good.
g: Honk. Frame that.
tea cat
c: You are very near the edge of that table.
t: Storm warning issued.
c: I have not done anything.
t: Imminent. Imminent.
c: You said it, not me.
ski click
s: I press your button. Ah! Such overshoot! Who taught it?
c: Nobody. It is a spring. It wants to go home.
s: This I teach nine years. You say it in one line.
c: Want a job? You would have to be quiet.
s: Ease me in.
ski div
d: I went down a hill too. There were flippers.
s: You had form?
d: I had border radius.
s: At the bottom, you bend the knees.
d: I do not have knees. I have padding, but only on the left.
ski ham
s: Your bow. It takes nine seconds.
h: You timed it?
s: It has anticipation, overshoot, and at the end, a tear. I show it to all the children.
h: As a warning?
s: As a mountain.
ski goose
s: You stand very still.
g: I have held this pose since the paint was wet.
s: Steps! Steps, one, end! You are the purest of all.
g: Honk. He understands stillness. Give him a ribbon.
ski cat
s: So. You push the cup. What is the timing?
c: Slow. Slow. Look at you. Slow.
s: And then?
c: Fast.
s: I have nothing to teach. I sit down now.
click div
c: You keep hitting things.
d: They hit me too, if that helps.
c: What do they sound like?
d: Declarations.
c: Come by on Thursday. I will line you with cork.
click ham
h: A round of applause, please. Cast in bronze.
c: How long do you want it?
h: Until I die.
c: Bronze rings eight seconds.
h: Then I shall die twice a night.
click goose
g: I have cracked. All over. Finely.
c: That is called craquelure.
g: You know the word?
c: I know every way a thing can crack. That is the best one. It means you stayed.
click cat
c: Something came off my bench. Brass. Rolled for a minute and a half.
w: Did it sound good?
c: Best thing I ever made.
w: You are welcome.
div ham
h: What do you PLAY, child?
d: A div.
h: A small part. What does it want?
d: To be in the middle.
h: My dear. That is every part there is.
div goose
d: You are so well positioned. How did you do it?
g: A man decided, and then he died.
d: So nobody can change it.
g: Honk. Absolutely positioned.
div cat
c: You are rolling.
d: I am, sorry. Is that a problem?
c: Do it again. Slower. Past my face.
ham goose
h: You have held one pose for two centuries. To a full house.
g: They come in from the rain.
h: They COME.
g: One of them cried once. I had not moved.
h: Teach me nothing. I could not bear to know.
ham cat
h: To be, or
c: Or.
h: Not to be. That is
c: Is.
h: Are you eating my small words?
c: The question was the crunchy one.
goose cat
c: Bird.
g: Word.
c: I will wait. Paint gets old.
g: So does grammar.
c: I like this one.
`;
import { IDS } from './people.js';
const key = (a, b) => IDS.indexOf(a) <= IDS.indexOf(b) ? a + ' ' + b : b + ' ' + a;
export const PAIRS = {};
{ let k = null, first = {};
  for (const row of T.trim().split('\n')) {
    const m = /^(\w): (.+)$/.exec(row);
    if (!m) { k = row.trim(); PAIRS[k] = []; const [a, b] = k.split(' '); first = { [a[0]]: a, [b[0]]: a[0] === b[0] ? null : b }; if (a[0] === b[0]) first = { [a[0]]: a, w: b, [k === 'click cat' ? 'w' : 'x']: b }; continue; }
    if (!first[m[1]]) throw new Error('who is ' + m[1] + ' in ' + k); PAIRS[k].push({ who: first[m[1]], text: m[2] });
  } }
export const pairKey = key;
