// Drawn once, used in the HUD, on the buttons and on the map. 24 x 24, currentColor.
const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`, svg = s => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
export const icon = {
  fuel: svg('<path fill="currentColor" fill-rule="evenodd" d="M7 3.4h6.2v2.2l2-.2 1.6 1.3 2.6 3.1V20.4q0 1.2-1.2 1.2H5.6q-1.2 0-1.2-1.2V8.2L7 6zM8.6 5.3v1.3h3V5.3zM7.9 11l3.6 4-3.6 4h2.6l2.3-2.6 2.3 2.6h2.6l-3.6-4 3.6-4h-2.6l-2.3 2.6L10.5 11z"/>'),
  battery: svg('<path fill="currentColor" fill-rule="evenodd" d="M4.5 4.800h4.600v2.600h5.800V4.800h4.600v2.600h1.700V20q0 1-1 1H3.800q-1 0-1-1V7.400h1.700zM12.8 9.6 8.4 15h3l-.8 3.900L15.6 13h-3.100z"/>'),
  prop: svg('<g fill="currentColor"><path id="b" d="M12 12C8.4 9.4 8.3 4.6 10.4 1.600q1.8-1 3 .5C14.7 5 14.2 9 12 12z"/><path d="M12 12C8.4 9.4 8.3 4.6 10.4 1.600q1.8-1 3 .5C14.7 5 14.2 9 12 12z" transform="rotate(120 12 12)"/><path d="M12 12C8.4 9.4 8.3 4.6 10.4 1.600q1.8-1 3 .5C14.7 5 14.2 9 12 12z" transform="rotate(240 12 12)"/><circle cx="12" cy="12" r="2.5"/></g>'),
  boat: svg('<path fill="currentColor" d="M1.5 12.500h15l1-4h2l-.6 4h3.600c-.8 4-3 6.5-6 6.500H6.500c-3 0-4.7-3-5-6.500zM6 7.500h6.500l1 3.500H5.400z"/>'),
  crouch: svg('<circle cx="15.6" cy="6.6" r="2.5" fill="currentColor"/>' + line('M13.2 9.8 8 12.400l4.6 3.2-1.8 4.800M8 12.4 4.8 17l-2 3.400M13 10.200l2.2 3.6 3.8.4')),
  stand: svg('<circle cx="12" cy="4" r="2.5" fill="currentColor"/>' + line('M12 8v6.200l-2.8 6.800M12 14.200l3 6.800M7.8 13l1.4-3.600L12 8l3 1.6 1.4 3.4')),
  pack: svg('<path fill="currentColor" fill-rule="evenodd" d="M8.300 5.500V4.600q0-2.400 2.400-2.400h2.600q2.400 0 2.400 2.400v.9c2.700.8 4 3 4 6v7.800q0 2.200-2.200 2.200h-11q-2.200 0-2.200-2.200v-7.800c0-3 1.300-5.200 4-6zM10.200 5.100h3.600v-.4q0-.7-.7-.7h-2.200q-.7 0-.7.7zM7 13.200v1.900h7.400v1.800h1.900v-1.800H17v-1.900z"/>'),
  stone: svg('<path fill="currentColor" fill-rule="evenodd" d="M3 15.200C3 9.6 8 5.6 13.3 6c4.9.4 8.2 4.2 7.7 8.6-.5 3.9-4.4 5.2-9.6 5S3 18.6 3 15.200zM8 11.400c1.2-1.7 3-2.6 5-2.700l.2 1.300c-1.7.1-3.1.8-4.2 2.200z"/>'),
  ear: svg(line('M6.5 9.200a5.7 5.7 0 0 1 11.4.2c0 4.2-3.7 4.6-3.9 8.200a3.4 3.4 0 0 1-6.2 1.700M9.8 9.600a2.5 2.5 0 0 1 5 0c0 2-2.3 2.2-2.5 4.3')),
  first: svg('<path fill="currentColor" fill-rule="evenodd" d="M1.5 12C6 4.6 18 4.6 22.5 12 18 19.4 6 19.4 1.5 12zM12 7.900a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 0 0 0-8.200z"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
  third: svg('<circle cx="9.2" cy="6.2" r="3.2" fill="currentColor"/><path fill="currentColor" d="M2.8 20.500c0-6 2.8-9.2 6.4-9.200s6.4 3.2 6.4 9.200z"/>' + line('M17.5 8.5 21 12l-3.5 3.5')),
  sound: svg('<path fill="currentColor" d="M3 9.300h3.800L12 4.600v14.800l-5.2-4.700H3z"/>' + line('M15.3 9.200a4 4 0 0 1 0 5.600M18.1 6.600a7.7 7.7 0 0 1 0 10.8')),
  mute: svg('<path fill="currentColor" d="M3 9.300h3.800L12 4.600v14.800l-5.2-4.700H3z"/>' + line('m16 9.7 4.6 4.600M20.6 9.7 16 14.3')),
  pause: svg('<path fill="currentColor" d="M6.5 4.500h3.800v15H6.500zM13.7 4.500h3.800v15h-3.800z"/>'),
  back: svg(line('M5.5 5.500l13 13M18.5 5.500l-13 13')),
  tick: svg(line('m5 12.5 4.6 4.700L19.5 7')),
  arrow: svg('<path fill="currentColor" d="M12 2.5 18.8 20 12 16.4 5.2 20z"/>')
};
// Marks for the map: a pug mark, a snout, a coil.
export const mark = { jaguar: 'M0 5C-4 5-5 2-3 .4-1.6-.8-1.5-2 0-2S1.6-.8 3 .4C5 2 4 5 0 5zM-5.2-2.200a1.5 2 -20 1 0 .1 0zM-1.9-4.800a1.5 2.1 0 1 0 .1 0zM2-4.800a1.5 2.1 0 1 0 .1 0zM5.2-2.200a1.5 2 20 1 0 .1 0z', caiman: 'M0-7.500C1.6-7 1.7-4 2-2.200L4 1c.7 2.6-1 5.5-4 5.500S-4.7 3.6-4 1l2-3.200C-1.7-4-1.6-7 0-7.500z', anaconda: 'M-6 4.500C-6-1 0 7 0 1.500S6 1 6-4.500L3.6-4.700C3.5-.6-2.5-3.6-2.5 1.3-2.5 4.6-3.6 1.4-3.7 4.500z' }; mark.panther = mark.jaguar;
export const parts = { fuel: 'fuel can', battery: 'battery', prop: 'propeller' };
