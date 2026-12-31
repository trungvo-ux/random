// Four tiers. The page picks one, then nudges resolution at run time to hold the frame rate.
export const TIERS = {
  low:    { name: 'low',    dpr: 1.35,   msaa: 0, shadow: 1024, view: 46, plants: .38, fur: 6,  post: 'lite', anisotropy: 2 },
  medium: { name: 'medium', dpr: 1.5, msaa: 2, shadow: 1536, view: 62, plants: .62, fur: 12, post: 'lite', anisotropy: 4 },
  high:   { name: 'high',   dpr: 1.5,  msaa: 4, shadow: 2048, view: 85, plants: 1,   fur: 20, post: 'full', anisotropy: 8 },
  ultra:  { name: 'ultra',  dpr: 2,    msaa: 4, shadow: 4096, view: 110, plants: 1.4, fur: 28, post: 'full', anisotropy: 16 }
};
// A phone, by thumb and by size. Memory is what ends the game there, not triangles: half-size pictures, each dropped from the page once the GPU has it,
// and room for the resolution to climb if the phone turns out to be quick. ?phone=1 pretends.
export const isPhone = () => new URLSearchParams(location.search).get('phone') === '1' || matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 500;
export const forPhone = q => isPhone() && q.post === 'lite' ? { ...q, phone: true, most: 2 } : { ...q, most: q.dpr };
export function pickTier(gl) {
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4; let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch {}
  if (/swiftshader|llvmpipe|software/i.test(name)) return 'low'; if (isPhone()) return 'low'; if (touch) return cores >= 6 ? 'medium' : 'low'; if (/Intel|UHD|Iris/i.test(name)) return 'medium'; return 'high';
}
