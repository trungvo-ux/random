// The narrator. Dry, a little too invested. {name} is the animal's common name.
export const FIRST = {
  toggle: 'The toggle holds two opinions about the sun. It has never entertained a third.',
  slider: 'The slider does not cause the wind. It simply insists on a number for it.',
  checkbox: 'When the checkbox agrees, everything opens. Its approval is rare, and binding.',
  button: 'Pressed, the button gives seed. Nobody has asked what it gets out of this.',
  radio: 'Three eyes, one open. To look at the rain, the radio must stop looking at the sun.',
  spinner: 'It has been loading since the last ice age. Time itself hurries to be polite.',
  stepper: 'The stepper adds a butterfly. It cannot add half of one. It has tried.',
  input: 'The text field is patient. Give it a word and the meadow will spell it back.',
};
export const LATER = {
  toggle: ['Day again. The toggle takes full credit.', 'On. Off. For the toggle, this is a complete philosophy.'],
  slider: ['Somewhere between none and all, the slider is at peace.'],
  checkbox: ['Consent, once given, can be withdrawn. The flowers understand.'],
  button: ['Again. It is always again, with the button.'],
  radio: ['Choosing is easy. It is the not choosing the other two that hurts.'],
  spinner: ['Nearly there, it says. It has always said this.'],
  stepper: ['Nine is the most butterflies a stepper can imagine.'],
  input: ['A new word. The bees will have to relearn the entire field.'],
};
export const IDLE = [
  'The {name} has not been clicked today. It is telling the others it prefers this.',
  'Observe the {name}. No one designed this moment. It is simply standing there.',
  'In captivity, a {name} is used forty times a day. Here, it is only looked at.',
  'The {name} rests. Its hover state is entirely private.',
  'A gust. The {name} pretends it was going that way.',
];
export const NIGHT = 'Night. The interface sleeps, though it will tell you it was only idle.';
export const CARRY = ['Lifted by the scruff. The {name} considers this a drag event.', 'The {name} has left the ground. It was not consulted.'];
export const DROP_HINT = 'Set it down gently. Or set it down on somebody.';
export const COURT = 'Two components, one container. The meadow looks away.';
export const EGG = ['An egg. Whatever is inside is already late. Tap, to help.', 'An egg, tapping back. Tap, to help.'];
export const HATCH = 'A {name}. Science had no plans for this.';
export const HATCH_KNOWN = 'Another {name}. The family resemblance is mostly in the easing.';
export const MUTANT = 'A {name}. Its {gene} comes from neither parent, and nobody is discussing it.';
export const FULL = 'The reserve is full. Release somebody before the next romance.';
export const RELEASE = 'The {name} returns to production. It does not look back.';
export const BANNER = 'Something is coming over the hill. It would like a moment of your time.';
export const BANNER_REJECT = ['The reject button moves. This is an adaptation.', 'Again it moves. Millions of years, for this.', 'Refused three times, a cookie banner dies of natural causes. Lunch is served.'];
export const BANNER_ACCEPT = 'Accepted. This is how they spread.';
export const BANNER_ACCEPT_FULL = 'Accepted again. There is no room for more of them, which is the only good news.';
export const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
