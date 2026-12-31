// Numbers that turn over like a counter. Each digit is a strip of ten; only the ones that changed move, and the last lands first.
import { el } from './spring.js';
export function roll(host, { places = 0, cls = '' } = {}) {
  host.classList.add('roll'); if (cls) host.classList.add(cls); let was = null; const box = el('span', 'roll-in'); box.setAttribute('aria-hidden', 'true'); host.append(box);
  return { get value() { return was; }, set(text, plain = false) { text = String(text); if (text === was) return; const old = was; was = text; host.setAttribute('aria-label', text); while (box.children.length < text.length) box.prepend(cell()); while (box.children.length > text.length) box.firstChild.remove();
    const up = (parseInt(text.replace(/\D/g, '')) || 0) >= (parseInt((old || '0').replace(/\D/g, '')) || 0); host.dataset.dir = old == null ? '' : up ? 'up' : 'down';
    [...text].forEach((ch, i) => { const c = box.children[i], n = '0123456789'.indexOf(ch); c.classList.toggle('sym', n < 0); if (n < 0) { c.dataset.ch = ch; c.firstChild.style.transform = ''; return; } delete c.dataset.ch; const s = c.firstChild; s.style.transitionDuration = plain || old == null ? '0s' : ''; s.style.transitionDelay = plain || old == null ? '0s' : `${(text.length - 1 - i) * 34}ms`; s.style.transform = `translateY(${-n * 10}%)`; }); } };
  function cell() { return el('span', 'cell', '<span class="strip"><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i></span>'); }
}
