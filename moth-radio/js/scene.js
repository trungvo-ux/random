// The camera that took the plates, and the shader that develops them. bake/bake.c has the same numbers.
const Cc = [0, 1050, 2600], Tt = [0, 430, 0], D = Math.hypot(0, 620, 2600), F = [0, -620 / D, -2600 / D], Y = [0, -F[2], F[1]];
/** World point to plate units: u right, v up, plus the local scale. */
export function project(x, y, z) { const dy = y - Cc[1], dz = z - Cc[2], f = dy * F[1] + dz * F[2]; return { u: x * D / f, v: (dy * Y[1] + dz * Y[2]) * D / f, k: D / f }; }
const VS = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec3 view; uniform float H, light, moon, lobe; uniform vec3 tint; uniform float key[5]; uniform vec4 cone;
uniform sampler2D Rm, Rg, Ra, Om, Og, Oa, Km, Kg, Ym, Yg;
vec2 rect(vec2 p, vec4 r) { return vec2((p.x - r.x) / (r.z - r.x), (r.w - p.y) / (r.w - r.y)); }
void main() {
  vec2 p = vec2((gl_FragCoord.x - view.x) / view.z, (view.y - (H - gl_FragCoord.y)) / view.z);
  vec2 q = rect(p, vec4(-1500., -900., 1100., 760.)); vec3 m = texture(Rm, q).rgb, g = texture(Rg, q).rgb; float a = texture(Ra, q).r;
  vec2 pc = p; vec2 dc = (p - cone.xy) / cone.z; float rc = dot(dc, dc); if (rc < 1.) pc = cone.xy + (p - cone.xy) * (1. - cone.w * (1. - rc) * (1. - rc)); // the cloth moves with the measured level
  vec2 r = rect(pc, vec4(-400., -470., 400., 460.)); vec2 e = smoothstep(vec2(0.), vec2(.012), r) * smoothstep(vec2(0.), vec2(.012), 1. - r); float w = e.x * e.y;
  if (w > 0.) { m = mix(m, texture(Om, r).rgb, w); g = mix(g, texture(Og, r).rgb, w); a = mix(a, texture(Oa, r).r, w); }
  vec2 k = rect(p, vec4(72., -346., 316., -102.)); vec2 kc = p - vec2(193.5, -223.4);
  if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) { float f = lobe * 8., i0 = floor(f), i1 = mod(i0 + 1., 8.), t = f - i0, y = clamp(k.y, .003, .997), b = 1. - smoothstep(112., 121., max(abs(kc.x), abs(kc.y)));
    m = mix(m, mix(texture(Km, vec2(k.x, (i0 + y) / 8.)).rgb, texture(Km, vec2(k.x, (i1 + y) / 8.)).rgb, t), b); g = mix(g, mix(texture(Kg, vec2(k.x, (i0 + y) / 8.)).rgb, texture(Kg, vec2(k.x, (i1 + y) / 8.)).rgb, t), b); }
  vec2 y = rect(p, vec4(-216., -412., 216., -322.)); if (y.x > 0. && y.x < 1. && y.y > 0. && y.y < 1.) { int n = int(clamp(floor((p.x + 194.) / 77.6), 0., 4.)); float d = clamp(key[n], 0., 1.) * 3., i0 = min(floor(d), 2.), t = d - i0, yy = clamp(y.y, .005, .995); vec2 A = vec2(y.x, (i0 + yy) / 4.), B = vec2(y.x, (i0 + 1. + yy) / 4.);
    m = mix(texture(Ym, A).rgb, texture(Ym, B).rgb, t); g = mix(texture(Yg, A).rgb, texture(Yg, B).rgb, t); }
  vec3 c = m * m * 3. * moon + g * g * 4. * tint * light; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  o = vec4(c * step(.004, a), a);
}`;
const NAMES = ['room-m.jpg', 'room-g.jpg', 'room-a.png', 'radio-m.jpg', 'radio-g.jpg', 'radio-a.png', 'knob-m.jpg', 'knob-g.jpg', 'keys-m.jpg', 'keys-g.jpg'], UN = ['Rm', 'Rg', 'Ra', 'Om', 'Og', 'Oa', 'Km', 'Kg', 'Ym', 'Yg'];
export async function plates(canvas) {
  const img = await Promise.all(NAMES.map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing plate ' + n)); i.src = new URL('../img/' + n, import.meta.url).href; })));
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true }); if (!gl) return flat(canvas, img);
  const build = () => {
    const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); } gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    img.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); const mip = i < 6; if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i < 3 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, i < 3 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.uniform1i(gl.getUniformLocation(P, UN[i]), i); });
    return Object.fromEntries(['view', 'H', 'light', 'moon', 'lobe', 'tint', 'key', 'cone'].map(n => [n, gl.getUniformLocation(P, n)]));
  };
  let U = build(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; }); canvas.addEventListener('webglcontextrestored', () => { U = build(); });
  const sp = project(-186, 245, 125);
  return s => { if (!U) return; gl.viewport(0, 0, canvas.width, canvas.height); const d = s.dpr; gl.uniform3f(U.view, s.ox * d, s.oy * d, s.s * d); gl.uniform1f(U.H, canvas.height); gl.uniform1f(U.light, s.light); gl.uniform1f(U.moon, s.moon); gl.uniform1f(U.lobe, ((s.lobe % 1) + 1) % 1 * .99999); gl.uniform3fv(U.tint, s.tint); gl.uniform1fv(U.key, s.keys); gl.uniform4f(U.cone, sp.u, sp.v, 90 * sp.k, s.cone); gl.drawArrays(gl.TRIANGLES, 0, 3); };
}
/** No WebGL: develop the plates once on the processor and accept a radio that cannot be dimmed. */
function flat(canvas, img) {
  const read = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); }, t = [1, .9, .66], tone = c => { c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return Math.min(1, c) ** (1 / 2.2) * 255; };
  const dev = (a, b, al) => { const m = read(a), g = read(b), k = al && read(al); for (let i = 0; i < m.data.length; i += 4) { for (let j = 0; j < 3; j++) m.data[i + j] = tone((m.data[i + j] / 255) ** 2 * 3 * .8 + (g.data[i + j] / 255) ** 2 * 4 * t[j]); if (k) m.data[i + 3] = k.data[i]; } const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d').putImageData(m, 0, 0); return c; };
  const room = dev(img[0], img[1], img[2]), rad = dev(img[3], img[4], img[5]), x = canvas.getContext('2d'); return s => { const d = s.dpr, k = s.s * d; x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(room, s.ox * d - 1500 * k, s.oy * d - 760 * k, 2600 * k, 1660 * k); x.drawImage(rad, s.ox * d - 400 * k, s.oy * d - 460 * k, 800 * k, 930 * k); };
}
