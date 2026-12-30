const KEY = 'ninety-nine';
let shadow = null; // when storage is blocked it remembers for as long as the page lives
export function recall() { try { return JSON.parse(localStorage.getItem(KEY)) ?? shadow ?? {}; } catch { return shadow ?? {}; } }
export function keep(m) { shadow = m; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} }
export function forget() { shadow = null; try { localStorage.removeItem(KEY); } catch {} }
