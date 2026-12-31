// Ten people, small enough for a scoreboard: a head, and what each of them wears on it. Drawn in one colour plus ink so a dead one can simply fade.
const J = [ // Jackals: cloth and sun
  'M3 13c0-6 4-9 9-9s9 3 9 9l-2 1H5z M4 14h16v6c-3 4-13 4-16 0z|M7 15h10v2H7z',                     // wrapped scarf, eyes only
  'M2 11h20v2H2z M5 11c0-5 3-7 7-7s7 2 7 7z M6 13h12v5c-2 4-10 4-12 0z|M8 14.500h3v1.500H8zM13 14.500h3v1.500h-3z',  // flat cap
  'M6 6c4-3 9-3 12 0v11c-2 5-10 5-12 0z|M5 9h6v4H6zM13 9h6l-1 4h-5zM11 10h2v1h-2z',              // sunglasses
  'M4 9c1-5 15-5 16 0v3H4z M20 9l3 6-3-2z M6 12h12v5c-2 5-10 5-12 0z|M8 14h3v1.500H8zM13 14h3v1.500h-3zM9 18h6v2H9z', // bandana and beard
  'M3 20C2 8 6 3 12 3s10 5 9 17l-4-2H7z|M7 10h10v7c-2 3-8 3-10 0z' ];                               // hood
const W = [ // Wardens: helmets and kit
  'M4 12c0-6 3-9 8-9s8 3 8 9zM6 13h12v5c-2 4-10 4-12 0z|M8 14.500h3v1.500H8zM13 14.500h3v1.500h-3z',  // helmet
  'M4 12c0-6 3-9 8-9s8 3 8 9zM6 12h12v6c-2 4-10 4-12 0z|M6 9h12v4H6z',                              // helmet, goggles
  'M3 8c3-5 15-6 17-1l1 4H4zM6 11h12v7c-2 4-10 4-12 0z|M8 13.500h3V15H8zM13 13.500h3V15h-3z',        // beret
  'M5 11c0-5 3-8 7-8s7 3 7 8v1h3v2H5zM6 14h12v4c-2 4-10 4-12 0z|M8 15h3v1.500H8zM13 15h3v1.500h-3z', // field cap
  'M4 12c0-6 3-9 8-9s8 3 8 9v5c-1 5-15 5-16 0z|M6 10h12v3H6zM9 16h6v3H9z' ];                         // helmet, mask
export const face = (side, look = 0, cls = '') => { const [a, b] = (side === 'def' ? W : J)[look % 5].split('|'); return `<svg class="face ${side} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${a}"/><path class="cut" fill-rule="evenodd" d="${b}"/></svg>`; };
