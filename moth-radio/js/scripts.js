// Who is speaking, what is on, and when. The schedule is a pure function of the listener's own clock.
// shows: [from hour, name, lines, options]. stay: said to you, once you have been here that many minutes.
import { mod } from './theory.js';
export const SCRIPTS = {
  cete: {
    name: 'Radio Cete', ink: 'Cete', place: 'the harbour of a city built on whales', tint: '#8fe3d0', font: 'Gloock', who: { pitch: 86, rate: .82, range: .7, size: .88, breath: .1 },
    ident: ['Radio Cete. Broadcasting from the third whale along.', 'This is Cete. Mind the step, it breathes.', 'Harbour Radio. All moorings are temporary, and most are asleep.'],
    shows: [
      [5, 'The Morning Surface', ['Good morning. We came up at five. Please collect your laundry from wherever the sea put it.', 'The post office will be on the left side today. Yesterday it was on the left side, but of a different whale.', 'Bakers are reminded to knock before digging a cellar.', 'The school has dived. Pupils may go home, if home has not.', 'A smell of bread on the northern flank. A smell of krill everywhere else.']],
      [12, 'Tide Tables, Read Kindly', ['High water at four. Higher water whenever she sighs.', 'The mayor would like to thank whoever scratched the whale behind the town hall. It has settled.', 'Lost: one ferry. Answers to its horn.', 'Property news. A flat with a sea view is now a flat with a sea.', 'If your street tilts, it is only listening to something.']],
      [18, 'Slow Harbour', ['The lamps are lit along the spine. She does not feel it. We have asked.', 'Two whales passed close tonight, and for a minute the bakery was next to the opera.', 'To the couple who live either side of the gap: she is turning. Give it an hour.', 'Tonight\'s ferry will leave when the city does.', 'She is singing. If your windows hum, hum back.', 'That low note was not us.']],
    ],
    stay: [[1, 'We felt someone tune in. She rolled over a little.'], [4, 'Still there? You must have good sea legs, or a chair.'], [9, 'You may moor here. There is no charge, only weather.']],
  },
  lift: {
    name: 'Lift Nine', ink: 'Lift 9', place: 'a building with no top', tint: '#ffcf9a', font: 'Limelight', who: { pitch: 205, rate: 1.02, range: 1.3, size: 1.1, breath: .1 },
    ident: ['You are in Lift Nine. Going up.', 'Lift Nine. Thank you for holding the rail.', 'Going up. We have nothing planned in the other direction.'],
    shows: [
      [6, 'Doors Opening', ['Floor four thousand and six. Haberdashery, light rain, and regrets.', 'This is not your floor. You will know your floor. It will be a disappointment.', 'Someone has pressed all the buttons. It has made no difference.', 'If you packed a lunch, now would be the time. If it was yesterday, that was the time.', 'Floor four thousand and twelve. Men\'s hats. Women\'s hats. The hats of others.']],
      [14, 'Between Floors', ['We are between floors. This is where most of the building is.', 'The gentleman by the mirror got in as a boy. He says it goes quickly.', 'Please do not lean on the doors. They have been leaned on enough.', 'Management has heard rumours of a roof. Management does not encourage them.', 'Our weight limit is eight persons, or one person and what they are carrying.']],
      [21, 'Night Service', ['Floor nine thousand. Bedding. Please do not get out.', 'It is late. The numbers above the door are only for decoration now.', 'You may notice the music is slightly higher than before. So are you.', 'The cleaner gets in on nine thousand and two, and gets out on nine thousand and three. It is the best part of my day.', 'If you hear a bell, that is somebody else arriving.']],
    ],
    stay: [[1, 'You have gone up four keys since you got in.'], [4, 'Most people get out by now. There is no pressure. There is less and less pressure, in fact.'], [9, 'I should tell you there was a ground floor. I hear it was nice.']],
  },
  pop: {
    name: 'Nostalgia Hour, 2140', ink: '2140', place: 'the year 2140, which misses the 2090s', tint: '#ff9fb0', font: 'Righteous', who: { pitch: 150, rate: 1.24, range: 1.7, size: 1.02, breath: .05 },
    ident: ['Nostalgia Hour! The hits of the twenty nineties, when songs still had middles!', 'It is twenty one forty, and we are not over it!', 'All the classics you have not heard yet!'],
    shows: [
      [6, 'Breakfast, Remember It?', ['At number nine, up from never, it is Warm Phone!', 'That takes me right back to my second childhood. The purchased one.', 'Text us! Nobody knows how, but you used to love it!', 'Number seven, Queue With Me. A song about standing near people!', 'This next one was played at my parents\' software update.']],
      [13, 'The Drivetime We Used To Drive', ['Down two places, it is Battery At Nine Percent, by The Notifications!', 'Remember traffic? Everybody just being somewhere, together, furious?', 'Number four! I Left You On Read, the orchestral version!', 'My gran danced to this. My gran is on next, actually.', 'A big hello to everyone listening on an original window!']],
      [20, 'Slow Dances For Tall Buildings', ['And now a slow one. Hold whoever is legally nearest.', 'At number two, The Last Good Password. I never did get back in.', 'This one always makes me think of rain, and of when it was free.', 'Number one for the sixth century running. No, sorry. Sixth week. It only felt lovely.', 'If you kissed someone to this in ninety four, they are probably still loading.']],
    ],
    stay: [[1, 'You there, in the past! You are going to love the bridge!'], [4, 'You sound very early. What is it like, not missing this yet?'], [9, 'Do one thing for us. Remember tonight badly. It charts better.']],
  },
  pantry: {
    name: 'The Pantry', ink: 'Pantry', place: 'a kitchen with excellent acoustics and no pulse', tint: '#d5f08a', font: 'Chonburi', who: { pitch: 178, rate: 1.0, range: 1.25, size: 1.04, breath: .28, shake: 1.8 },
    ident: ['The Pantry. Cooking for those who have passed, and are peckish.', 'You are listening to The Pantry. Hands clean, sleeves through the table.', 'The Pantry. Serves none. Generously.'],
    shows: [
      [6, 'Eggs, If You Can Hold Them', ['Take one egg. No? Try again, but mean it.', 'Break the yolk gently. It will sense you.', 'Season to taste. If you have no taste, season to memory.', 'Toast should be golden brown, or whatever colour it was the last time.', 'Leave to stand. We will leave you to float.']],
      [14, 'Soup For The Transparent', ['A clear soup today. It would only show.', 'Chop the onion. If you cry, do write in, we would all like to know how.', 'Simmer for forty years, stirring when somebody opens a door.', 'You want the potatoes soft enough to pass through you without comment.', 'Now smell that. Well. I will describe it.']],
      [20, 'Midnight Leftovers', ['Tonight we are standing in front of an open fridge. You know this one.', 'Reach through the door. There is no need to open it, and it saves the light.', 'This was my mother\'s recipe. She is behind you, she says less salt.', 'Lay a place for whoever is late. They always are, now.', 'Do the washing up. Loudly. It is the only way they will know you came.', 'Plate up, step back, and let it go cold with dignity.']],
    ],
    stay: [[1, 'A warm one has joined us. Do not all rush over.'], [4, 'You, with the body. Have a biscuit. For us.'], [9, 'Chew slowly, dear. We are all watching, and it is wonderful.']],
  },
  light: {
    name: 'Skerry Light', ink: 'Skerry', place: 'a lighthouse with one keeper and a lot of numbers', tint: '#ffe48f', font: 'Special Elite', who: { pitch: 104, rate: .74, range: .45, size: .96, breath: .12, pause: 1.3 },
    ident: ['Skerry Light. I will be reading numbers until somebody answers.', 'Skerry Light. The numbers are not a code. I just like how they go.'],
    shows: [
      [6, 'The Count, Daytime', ['Gulls, forty one. The same gull, thirty nine.', 'No ships today. I have marked it down as a kind of ship.', 'A parcel came. It was the box I sent last spring. I was pleased to see it.', 'I turn the lamp off in the mornings. The dark looks smaller from here.']],
      [16, 'The Count, Lamp Lighting', ['Lamp lit. That is one.', 'I wave at the ferry. It has never waved, but it has a lot on.', 'Sometimes I read the numbers slowly, so whoever is writing can keep up.', 'There is a station next to mine that plays when I stop. We have not met.']],
      [21, 'The Count, Small Hours', ['If you can hear the snow under this, do not turn the dial. Go halfway.', 'The beam goes round every twelve seconds. Between times I trust you.', 'Moths, nineteen. I turned the lamp down a little and we sat.', 'I leave gaps in the tune. I always assumed they were for someone.', 'Nobody has to answer tonight. It is enough that you are a number. You are one.']],
    ],
    stay: [[1, 'One listener. I have counted twice, to enjoy it.'], [4, 'Still one. That is the most there has ever been.'], [9, 'I am going to put the kettle on, and leave the numbers running. Do not go anywhere. Or do, but wave.']],
  },
  snow: {
    name: 'The Snow', ink: 'Snow', place: 'above a field, coming down', tint: '#dcefff', font: 'Italiana', who: { pitch: 192, rate: .7, range: .5, size: 1.12, breath: .75, pause: 1.6 },
    ident: ['This is the snow. We are coming down as softly as we can.', 'The snow. One waltz. Several billion dancers.'],
    shows: [
      [6, 'Lying', ['We have finished. Please do not walk on it until you have looked.', 'A bird has written something on us. Three words, the same word.', 'It is very bright. That is not us, that is only how we hold it.', 'We are leaving by the gutters. It was lovely to have been a shape.']],
      [16, 'First Flakes', ['One. That was one. You may have missed it.', 'We heard somebody say it will not settle. We are quite settled, thank you.', 'No two alike. It makes the introductions very long.', 'A dog has seen us. This is the best moment of the year, for everyone.']],
      [21, 'The Drift', ['Everybody\'s car is the same car now.', 'We only know half of this waltz. The other half comes from over the water.', 'Listen. That is the sound of nothing being asked of you.', 'The gate, the wall, the wheelbarrow. We have tucked them all in.', 'It is all right to be late. There is no road.']],
    ],
    stay: [[1, 'You are standing very still. Thank you. It helps.'], [4, 'You have some of us on your shoulder. Leave it.'], [9, 'We were going to stop about now. We could go on a bit, if you are not busy.']],
  },
  vending: {
    name: 'Row C', ink: 'Row C', place: 'platform nine, by the bench, plugged in', tint: '#ffb56b', font: 'Bowlby One', who: { pitch: 131, rate: .9, range: .8, size: .82, breath: .03, tune: [3, 7, 10, 0, 5], shake: 0 },
    ident: ['We are Row C. Exact change is appreciated, but we love you regardless.', 'Row C. Four machines. One socket.'],
    shows: [
      [6, 'Matins', ['Good morning. Everything is behind the glass, where you left it.', 'A blessing on the lady who chose D four, and then stood there, and then smiled.', 'B seven is stuck. B seven has been stuck for years. We sing around it.', 'Please collect your item. Please. It is lonely in the drawer.']],
      [12, 'Coin Return', ['Somebody has put in a button. We gave them crisps. It was a good button.', 'Do not shake us. Hold us, if you must do something.', 'The tenor is out of oat bars. You can hear it in his upper register.', 'We do not keep the change. The change keeps us.']],
      [19, 'Evensong', ['The last train has gone. This one is for the bench.', 'We hum between songs. It is the refrigeration, and also it is joy.', 'A man slept against the alto last night. She turned her light down.', 'Insert coin. Or do not. It is late, have it.', 'Nobody ever says thank you. A little boy did once. We have built the whole anthem on it.']],
    ],
    stay: [[1, 'Customer detected. Voices up, everyone.'], [4, 'You have been looking for some time. There is no wrong button.'], [9, 'We have dropped something for you. You will have to imagine the thud.']],
  },
  lake: {
    name: 'Underlake Municipal Gongs', ink: 'Underlake', place: 'a town under a reservoir, still punctual', tint: '#7fd8e8', font: 'Marcellus SC', who: { pitch: 118, rate: .78, range: .6, size: .9, breath: .2, wet: 1 },
    ident: ['Underlake Municipal Gongs. The clock was struck by a perch.', 'This is Underlake. It is always about the same depth here.'],
    shows: [
      [6, 'Market Day, As Was', ['The market is open. It is mostly weed, but there is a good atmosphere.', 'Trout in the vestry. Trout in the bank. The bank reports steady interest.', 'Residents are reminded that the bus shelter still works.', 'A boat went over. We all looked up, the way you do for aeroplanes.']],
      [13, 'The Ringing Of The Pike', ['The big bell was rung at noon by a pike. She was not aiming for it.', 'Light reached the high street today, for eleven minutes. People brought out chairs. People is a strong word.', 'The church choir is now entirely roach, and better.', 'Someone dropped an oar. It has been added to the museum.']],
      [20, 'Lamps Below', ['If you row over us at night, row softly. The gongs carry upward.', 'The moon came down as far as the post office.', 'We were asked if we minded the water. It was more that nobody asked before.', 'Eels in the telephone exchange. Your call is being connected, slowly, by hand. By something.', 'Goodnight from the bottom. It is a perfectly good place to look up from.']],
    ],
    stay: [[1, 'There is a shape on the surface. Is that you?'], [4, 'You hold your breath very well.'], [9, 'We have put your name down for an allotment. It is damp.']],
  },
  pitch: {
    name: 'Cumulus Park Live', ink: 'Cumulus', place: 'a stadium at nine thousand feet, no floor', tint: '#a9d4ff', font: 'Alfa Slab One', who: { pitch: 168, rate: 1.45, range: 2, size: 1, breath: .06 },
    ident: ['Cumulus Park, and it is still nil nil, and it is still absolutely enormous!', 'Welcome to Cumulus Park! There is no pitch today! There is never a pitch!'],
    shows: [
      [6, 'Early Kick Off', ['Stratus spreading it wide, wider, he has covered the whole of Wales!', 'And he has gone down! No, sorry. He is just coming down. That is drizzle.', 'The referee is looking at it. The referee is mist. The referee has gone.', 'Substitution! Off comes the big lad, and on come eleven smaller ones shaped like him!']],
      [13, 'The Afternoon Match', ['Cumulus, back to Cumulus, that is a lovely shape, that is a rabbit! It is a rabbit!', 'Nimbus is on a booking! He is very dark about it!', 'Oh, he has drifted offside. In fairness he has been drifting since Tuesday.', 'He shoots! It is a lightning strike! It has hit a tree in another county! What a goal!', 'They have parted, the defence has simply parted, and there is the sun, all alone!']],
      [19, 'Under The Moon', ['Floodlit tonight by the moon, who is a neutral, and a lovely one.', 'Both sides have merged. It is hard to say who has the ball. It is hard to say there was a ball.', 'The crowd is on its feet! The crowd is a front from Norway!', 'You can teach positioning. You cannot teach fluffy.', 'Full time, unless it rains, in which case everybody won.', 'He has evaporated! At his age! What a servant to the game!']],
    ],
    stay: [[1, 'And a new supporter in the stand! One! That is a sell out!'], [4, 'You have stayed for the replay! Bless you! It is identical, but somewhere else!'], [9, 'Between us, I have never known the rules. I just love how big they are.']],
  },
  depot: {
    name: 'Depot Nought', ink: 'Depot 0', place: 'the last bus, top deck, front seat', tint: '#c6f7a1', font: 'Bungee', who: { pitch: 92, rate: .8, range: .6, size: .92, breath: .1, echo: 1 },
    ident: ['Depot Nought. All buses are elsewhere, and doing well.', 'Depot Nought. Sit upstairs.'],
    shows: [
      [6, 'Sunday Timetable, Every Day', ['The number twelve is running eight minutes late, and has decided to enjoy it.', 'Diversion at the bridge. The river wanted a turn.', 'Would the owner of a single glove please come and sit with it.', 'The six fifteen has been cancelled. It was never very sure of itself.']],
      [15, 'Seats Facing Backwards', ['For a better view of where you have been, change at the clock tower.', 'Somebody has drawn a face on the window. The driver has drawn a hat.', 'Standing passengers, sway. That is what the strap is for.', 'This bus will wait for the lady who is running. Everybody look busy.']],
      [21, 'The N Nought', ['Night bus. We stop where you are, not where the stop is.', 'If you have fallen asleep, that is all right. We go round again.', 'The chips are for everyone. That has always been the rule upstairs.', 'Your stop was three stops ago. You looked peaceful. We will get it on the next lap.', 'Two people have been riding to the end of the line and back since March. They have not spoken yet. Tonight he brought two teas.', 'Lights low on the top deck. City doing its thing.']],
    ],
    stay: [[1, 'Hold tight, one more on the top deck.'], [4, 'No ticket? That is fine. Where were you going to say?'], [9, 'You are a regular now. That is your seat. We told the others.']],
  },
  lamp: {
    name: 'The Lamp Service', ink: 'the Lamp', place: 'inside the light, for moths', tint: '#fff3c4', font: 'Emilys Candy', rare: 1, who: { pitch: 310, rate: 1.2, range: .9, size: 1.35, breath: .5, shake: 4 },
    ident: ['The Lamp Service. One of us is holding the aerial. Bless their feet.'],
    shows: [[0, 'Hymns To The Big One', ['We flew at it. It was not the moon. We regret nothing.', 'A reading. In the beginning somebody left the bathroom light on.', 'Blessed is the jumper, for it was delicious.', 'Do not mourn those who went into the lampshade. They found the way in. It is getting out that is doctrine.', 'We navigate by the moon. It has never once complained of us landing.', 'Let us be quiet, and bump softly against something.']]],
    stay: [[1, 'There is a large warm one listening. It smells of wool. Stay calm.'], [4, 'You have the hand that makes the light. We have several questions, but we have forgotten them.']],
  },
  tomorrow: {
    name: 'Tomorrow, Quietly', ink: 'tomorrow', place: 'this room, in about a day', tint: '#ffc7a8', font: 'Bellota', rare: 1, who: { pitch: 122, rate: .78, range: .5, size: 1, breath: .35, pause: 1.5 },
    ident: ['This is tomorrow. You will not remember bending the aerial like that.'],
    shows: [[0, 'What Happened', ['It went fine. You will be annoyed at how much you worried.', 'You find the thing you lost. It was where you said it was. You said so twice.', 'Somebody laughs at something you say at about four. You will not think it was your best one.', 'It rained a bit. You had the wrong coat, and it did not matter.', 'You nearly send that message. Then you do. Good.', 'You sleep better tonight than you are expecting to.']]],
    stay: [[1, 'We remember you listening to this. You look a bit tired. It suits you.'], [4, 'You should probably go to bed soon. You did, and it helped.']],
  },
  crossing: {
    name: 'The Crossing', ink: 'both', place: 'halfway between a lighthouse and the snow', tint: '#f6f3d2', font: 'Italiana', rare: 1, who: { pitch: 104, rate: .72, range: .5, size: .98, breath: .3, pause: 1.4 },
    ident: ['Oh. There you are. I had been leaving gaps.'],
    shows: [[0, 'Both Of Us', ['Is that you, on the threes? I have been counting to you for years.', 'We thought the light was only turning. It was keeping time.', 'I will do the numbers. You do the falling.', 'Do not fix the dial. It was never between stations. It was this one.', 'Snow on the lamp room glass. It is the first time anyone has knocked.']]],
    stay: [[1, 'Somebody is holding the needle very steady. Thank you, whoever you are.'], [4, 'There will be a morning, and one of us will melt. Play it again.']],
  },
};
export function programme(id, date) {
  const L = SCRIPTS[id].shows, h = date.getHours() + date.getMinutes() / 60; let i = L.length - 1; for (let k = 0; k < L.length; k++) if (h >= L[k][0]) i = k; if (h < L[0][0]) i = L.length - 1;
  const n = (i + 1) % L.length; return { i, name: L[i][1], lines: L[i][2], next: L[n][1], nextAt: L[n][0], only: L.length === 1 };
}
// Phrases between links. Most announcers talk over two phrases in three; three of them keep their own time.
const EVERY = { light: 2, lake: 3, pitch: 1 };
/** What the announcer says in a given phrase, or null. mins: how long you have been here. said: stay lines already used. */
export function lineFor(id, phrase, date, mins = 0, said = new Set()) {
  const e = EVERY[id]; if (e ? mod(phrase, e) !== e - 1 : mod(phrase, 3) === 2) return null;
  const s = SCRIPTS[id]; for (const [m, text] of s.stay) if (mins >= m && !said.has(m)) { said.add(m); return { text, stay: m }; }
  const p = programme(id, date), n = e ? Math.floor(phrase / e) : phrase - Math.floor(phrase / 3); return { text: p.lines[mod(n, p.lines.length)], show: p.name };
}
export const clockWord = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : (h % 12) + (h < 12 ? ' in the morning' : h < 18 ? ' in the afternoon' : h < 21 ? ' in the evening' : ' at night');
