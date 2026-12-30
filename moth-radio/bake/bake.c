// Moth Radio's photographer. A small signed-distance-field path tracer, written for this one object.
// It exposes two plates of the same scene in a single pass: M (moon and room) and G (only the dial lit),
// both in linear light, so the page can mix them live, tint the dial, and dim it.
//   gcc -O3 -ffast-math -march=native -fopenmp bake.c -lm -o /tmp/bake
//   /tmp/bake out.raw u0 v0 u1 v1 pxPerUnit spp [lobeAngle keyDepth]
// Output: w,h (int32) then per pixel 7 floats: M rgb, G rgb, coverage. See bake.sh.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v3(float x, float y, float z) { V r = { x, y, z }; return r; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline V had(V a, V b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return mul(a, 1.f / (len(a) + 1e-12f)); }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float cl(float a, float l, float h) { return a < l ? l : a > h ? h : a; }
static inline float hyp(float a, float b) { return sqrtf(a * a + b * b); }

enum { BODY, BERRY, METAL, CLOTH, KEY, LAMP, DESK, FRAME, WALL, CURTAIN, DARK, INNER, GLASSY };
static float LOBE = 0, KEYD = 0;

static inline float sbox(V p, V b, float r) {
  float x = fabsf(p.x) - b.x + r, y = fabsf(p.y) - b.y + r, z = fabsf(p.z) - b.z + r;
  float ox = mx(x, 0), oy = mx(y, 0), oz = mx(z, 0);
  return sqrtf(ox * ox + oy * oy + oz * oz) + mn(mx(x, mx(y, z)), 0) - r;
}
static inline float scyl(float rad, float z, float R, float h, float r) { // cylinder along z, rounded
  float a = rad - R + r, b = fabsf(z) - h + r;
  return hyp(mx(a, 0), mx(b, 0)) + mn(mx(a, b), 0) - r;
}
static inline float tor(float rad, float z, float R, float r) { return hyp(rad - R, z) - r; }
static inline float smin(float a, float b, float k) { float h = mx(k - fabsf(a - b), 0) / k; return mn(a, b) - h * h * h * k / 6.f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
#define U(dist, id) do { float _d = (dist); if (_d < d) { d = _d; m = id; } } while (0)

static float radio(V p, int *mat) {
  float d = 1e9; int m = BODY;
  float bx = sbox(sub(p, v3(0, 450, 40)), v3(370, 450, 190), 0);
  if (bx > 60) { *mat = BODY; return bx + 5; }
  float rd = hyp(p.x, p.y - 618), rs = hyp(p.x + 186, p.y - 245), rt = hyp(p.x - 186, p.y - 245);
  float tp = 1 + .00022f * (p.y - 180); float base = sbox(v3(p.x * tp, p.y - 207, p.z - 10), v3(338, 193, 120), 74) * .97f;
  float disc = scyl(rd, p.z + 10, 246, 76, 46);
  float b = smin(base, disc, 120);
  if (b < 40) {
    b = smax(b, -scyl(rd, p.z - 90, 201, 42, 3), 5);          // dial well, floor at z=48
    b = smax(b, -scyl(rs, p.z - 140, 97, 24, 3), 4);          // speaker well, floor at 116
    b = smax(b, -scyl(rt, p.z - 140, 102, 18, 4), 4);         // tuning well
    b = smax(b, -sbox(sub(p, v3(0, 93, 142)), v3(191, 29, 30), 12), 4); // key slot
  }
  U(b, BODY);
  U(scyl(rd, p.z - 44, 199.5f, 7, 1), LAMP);
  U(tor(rd, p.z - 64, 205, 7.5f), METAL);
  if (p.z > 80) {
    float dome = 116 + 9 * (1 - (rs * rs) / (97.f * 97.f));
    U(mx((p.z - dome) * .96f, rs - 96), CLOTH);
    U(tor(rs, p.z - 130, 101, 7), METAL);
    // tuning: scalloped ring, groove, inner fine knob with a dished face
    if (rt < 140) {
      float th = atan2f(p.y - 245, p.x - 186) - LOBE;
      float lob = 94.5f + 2.6f * cosf(20 * th);
      float ring = scyl(rt, p.z - 146, lob, 27, 11) * .9f;
      ring = smax(ring, -scyl(rt, p.z - 176, 55, 16, 4), 3);
      U(ring, BERRY);
      float in = scyl(rt, p.z - 170, 50, 34, 10);
      in = smax(in, -(hyp(rt, p.z - 360) - 162), 8);
      U(in, BERRY);
    }
    static const float kx[3] = { 0, -39, 39 }, ky[3] = { 292, 222, 222 };
    for (int i = 0; i < 3; i++) {
      float r = hyp(p.x - kx[i], p.y - ky[i]);
      if (r < 80) { U(scyl(r, p.z - 130, 34.5f, 5, 2), METAL); float k = scyl(r, p.z - 146, 31, 24, 9); k = smax(k, -(hyp(r, p.z - 232) - 66), 5); U(k, BERRY); }
    }
    if (fabsf(p.y - 93) < 80) {
      U(sbox(sub(p, v3(0, 93, 108)), v3(190, 29, 5), 2), DARK);
      float q = cl(roundf(p.x / 74.f), -2, 2) * 74;
      U(sbox(sub(p, v3(q, 93, 134 - KEYD * 17)), v3(33.5f, 23.5f, 22), 10), KEY);
    }
  }
  { V q = v3(fabsf(p.x) - 230, p.y - 8, fabsf(p.z - 10) - 60); float r = hyp(q.x, q.z); float a = r - 26, c = fabsf(q.y) - 9; U(hyp(mx(a, 0), mx(c, 0)) + mn(mx(a, c), 0) - 2, DARK); }
  { V q = sub(p, v3(286, 398, -20)); U(len(q) - 17, METAL); float r = hyp(q.x, q.z), a = r - 22, c = fabsf(q.y + 2) - 6; U(hyp(mx(a, 0), mx(c, 0)) + mn(mx(a, c), 0) - 3, METAL); }
  *mat = m; return d;
}
static float map(V p, int *mat) {
  int m = DESK, r; float d = p.y;                                              // desk top
  if (p.z < -250) d = mx(d, -(p.z + 330));                                     // desk ends at the wall
  U(radio(p, &r), r);
  if (p.z < -120) {
    // the wall, with the window opening from x -1000 to 470
    float hole = mx(fabsf(p.x + 265) - 735, 62 - p.y);
    U(mx(fabsf(p.z + 360) - 30, -hole), WALL);
    U(sbox(sub(p, v3(-265, 50, -350)), v3(790, 16, 78), 8), FRAME);            // sill
    U(sbox(sub(p, v3(-1000, 900, -330)), v3(34, 900, 42), 6), FRAME);
    U(sbox(sub(p, v3(470, 900, -330)), v3(34, 900, 42), 6), FRAME);
    // open casement on the left, hinged at -966, swung in toward us
    float ca = .52f, sa = .854f; V q = sub(p, v3(-960, 0, -290)); float hx = q.x * ca + q.z * sa, hz = -q.x * sa + q.z * ca;
    {
      U(sbox(v3(hx - 20, p.y - 900, hz), v3(26, 810, 16), 5), FRAME); U(sbox(v3(hx - 470, p.y - 900, hz), v3(26, 810, 16), 5), FRAME);
      U(sbox(v3(hx - 245, p.y - 116, hz), v3(230, 30, 16), 5), FRAME); U(sbox(v3(hx - 245, p.y - 640, hz), v3(230, 14, 12), 4), FRAME);
    }
    if (p.x < 440) U(480 - p.x, CURTAIN); else { // curtain, right of the opening
      float w = 26 * sinf(p.x * .047f + .5f * sinf(p.y * .0021f)) + 9 * sinf(p.x * .121f + 1.3f);
      U(mx(mx((fabsf(p.z + 232 - w) - 3) * .5f, 520 + 14 * sinf(p.y * .004f) - p.x), 14 - p.y), CURTAIN);
    }
  }
  else U(p.z + 124, WALL);
  *mat = m; return d;
}
static int march(V o, V d, float tmax, float *tout) {
  float t = .5f; int m;
  for (int i = 0; i < 220; i++) {
    float h = map(add(o, mul(d, t)), &m);
    if (h < .04f + t * .00012f) { *tout = t; return m; }
    t += h * .93f; if (t > tmax) return -1;
  }
  *tout = t; return t < tmax ? m : -1;
}
static V normal(V p) {
  float e = .25f; int m; V k1 = v3(1, -1, -1), k2 = v3(-1, -1, 1), k3 = v3(-1, 1, -1), k4 = v3(1, 1, 1);
  V n = add(add(mul(k1, map(add(p, mul(k1, e)), &m)), mul(k2, map(add(p, mul(k2, e)), &m))), add(mul(k3, map(add(p, mul(k3, e)), &m)), mul(k4, map(add(p, mul(k4, e)), &m))));
  return norm(n);
}
typedef struct { unsigned long long s; } R;
static inline float rnd(R *r) { r->s ^= r->s << 13; r->s ^= r->s >> 7; r->s ^= r->s << 17; return (float)((r->s >> 11) * (1.0 / 9007199254740992.0)); }
static float hash3(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffffff) / 16777216.f; }
static float speck(V p, float cell, float r0) { // little lenticels, like the skin of a pear
  int X = floorf(p.x / cell), Y = floorf(p.y / cell), Z = floorf(p.z / cell); float s = 0;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) {
    float a = hash3(X + i, Y + j, Z + k), b = hash3(Y + j, Z + k + 7, X + i), c = hash3(Z + k + 3, X + i, Y + j);
    V q = v3((X + i + .2f + .6f * a) * cell, (Y + j + .2f + .6f * b) * cell, (Z + k + .2f + .6f * c) * cell);
    float r = r0 * (.35f + 1.0f * a * b); s = mx(s, cl((r - len(sub(p, q))) / .9f, 0, 1));
  }
  return s;
}
// lights
static const V SB = { -1250, 1650, 1250 }; static V SBu, SBv, SBn; static const float SBw = 330, SBh = 620;
static const V SBc = { 7.2f, 8.4f, 9.2f };
static V envM(V o, V d, int spec) {
  V c = v3(0, 0, 0);
  if (spec) {
    float dn = dot(d, SBn); if (dn < 0) { float t = dot(sub(SB, o), SBn) / dn; if (t > 0) { V q = sub(add(o, mul(d, t)), SB); float a = fabsf(dot(q, SBu)), b = fabsf(dot(q, SBv));
      if (a < SBw && b < SBh && a > 9 && fabsf(b - 60) > 9) return SBc; } }   // it has glazing bars, because windows do
  }
  float up = d.y * .5f + .5f;
  if (d.z < 0) c = mul(v3(.12f, .40f, .46f), .55f + 1.1f * up); else c = mul(v3(.10f, .21f, .235f), .35f + .9f * up);
  if (spec && d.x > .82f && d.z > -.2f && d.z < .33f) c = add(c, v3(.55f, 1.0f, 1.05f));
  return c;
}
typedef struct { V alb; float f0, rough, metal; } Mat;
static Mat material(int m, V p, V *n) {
  Mat r = { { .5f, .5f, .5f }, .04f, .25f, 0 };
  switch (m) {
    case BODY: { float s = speck(p, 23, 2.6f); V a = v3(.66f, .62f, .175f), b = v3(.36f, .36f, .09f); float g = .5f + .5f * sinf(p.y * .006f + p.x * .003f + 1);
      a = add(mul(a, 1 - .16f * g), mul(v3(.60f, .40f, .14f), .16f * g)); r.alb = add(mul(a, 1 - .6f * s), mul(b, .6f * s)); r.f0 = .045f; r.rough = .11f; break; }
    case INNER: r.alb = v3(.3f, .3f, .1f); break;
    case BERRY: r.alb = v3(.62f, .035f, .115f); r.f0 = .05f; r.rough = .14f; break;
    case METAL: r.alb = v3(.80f, .86f, .84f); r.metal = 1; r.rough = .22f; break;
    case CLOTH: { // a 2/2 twill: threads 3 units wide, a pale pick every eighth, a berry slub now and then
      float u = p.x / 3.f, v = p.y / 3.f; int iu = floorf(u), iv = floorf(v); float fu = u - iu - .5f, fv = v - iv - .5f; int turn = ((iu + 400) / 11) & 1; int over = (((turn ? iu - iv : iu + iv) + 800) & 3) < 2;
      float f = over ? fu : fv, h = hash3(over ? iu + 90 : iv + 300, 7, 1), h2 = hash3(iu + 50, iv + 50, 3);
      V c = over ? v3(.42f, .70f, .74f) : v3(.13f, .36f, .43f); if (over && (iu + 400) % 11 == 5) c = v3(.88f, .86f, .66f); if (!over && (iv + 400) % 16 == 3) c = v3(.72f, .11f, .2f);
      r.alb = mul(c, (1 - 1.5f * f * f) * (.82f + .2f * h + .1f * h2)); r.f0 = .02f; r.rough = .8f; *n = norm(add(*n, over ? v3(fu * .8f, 0, 0) : v3(0, fv * .8f, 0))); break; }
    case KEY: r.alb = v3(.80f, .84f, .70f); r.f0 = .045f; r.rough = .12f; break;
    case LAMP: r.alb = v3(.05f, .06f, .06f); r.f0 = .04f; r.rough = .05f; break;
    case DESK: { float w = sinf(p.x * .011f + 2 * sinf(p.z * .003f)) * .5f + .5f; r.alb = mul(v3(.060f, .235f, .245f), .95f + .08f * w); r.f0 = .04f; r.rough = .27f; break; }
    case FRAME: r.alb = v3(.30f, .56f, .55f); r.rough = .3f; break;
    case WALL: r.alb = v3(.055f, .20f, .215f); r.f0 = .02f; r.rough = .8f; break;
    case CURTAIN: r.alb = v3(.60f, .30f, .27f); r.f0 = .01f; r.rough = .9f; if (dot(*n, v3(0, 0, 1)) < 0) {} break;
    case DARK: r.alb = v3(.035f, .06f, .06f); r.rough = .5f; break;
  }
  return r;
}
static V hemi(V n, R *r) { float a = 6.2831853f * rnd(r), z = 1 - 2 * rnd(r), s = sqrtf(mx(0, 1 - z * z)); return norm(add(n, mul(v3(s * cosf(a), s * sinf(a), z), .999f))); }
static V lobe(V d, float rough, R *r) { float a = rough * rough, u = rnd(r), ph = 6.2831853f * rnd(r); float ct = sqrtf((1 - u) / (1 + (a * a - 1) * u)), st = sqrtf(mx(0, 1 - ct * ct)); V t = norm(cross(fabsf(d.y) < .9f ? v3(0, 1, 0) : v3(1, 0, 0), d)), b = cross(d, t); // around the mirror direction; doubled tangent
  float k = 1.6f; return norm(add(mul(d, ct), add(mul(t, st * cosf(ph) * k), mul(b, st * sinf(ph) * k)))); }

static void trace(V o, V d, R *r, V *M, V *G, float *cov, V *a0, V *n0, float *t0) {
  V thr = v3(1, 1, 1); *M = *G = v3(0, 0, 0); int spec = 1; *cov = 1; *a0 = v3(1, 1, 1); *n0 = v3(0, 0, 0); *t0 = 1e5;
  for (int b = 0; b < 5; b++) {
    float t; int m = march(o, d, 9000, &t);
    if (m < 0) { if (b == 0) { *cov = 0; return; } V e = had(thr, envM(o, d, spec)); if (b > 1) { float k = mx(e.x, mx(e.y, e.z)); if (k > 3) e = mul(e, 3 / k); } *M = add(*M, e); return; }
    V p = add(o, mul(d, t)), n = normal(p); if (dot(n, d) > 0) n = mul(n, -1);
    if (m == LAMP && p.z > 50.4f) { if (spec) { V e = mul(thr, b ? 2.2f : 1.f); *G = add(*G, e); } }
    V sn = n; Mat k = material(m, p, &sn);
    if (b == 0) { *a0 = k.metal ? v3(1, 1, 1) : k.alb; *n0 = n; *t0 = t; }
    V po = add(p, mul(n, .35f));
    float c = mx(0, -dot(sn, d)), f = k.f0 + (1 - k.f0) * powf(1 - c, 5) * (1 - k.rough * .8f);
    if (k.metal || rnd(r) < f) {
      V q = norm(sub(d, mul(sn, 2 * dot(sn, d)))); q = lobe(q, k.rough, r); if (dot(q, n) <= 0.01f) return;
      if (k.metal) thr = had(thr, k.alb); o = po; d = q; spec = 1; continue;
    }
    if (!(k.alb.x < 1e-3f)) thr = had(thr, k.alb);
    { // softbox, sampled directly
      V q = add(SB, add(mul(SBu, SBw * (2 * rnd(r) - 1)), mul(SBv, SBh * (2 * rnd(r) - 1)))); V l = sub(q, po); float dd = dot(l, l), L = sqrtf(dd); l = mul(l, 1 / L); float cs = dot(sn, l), ce = -dot(SBn, l), tt;
      if (cs > 0 && ce > 0 && march(po, l, L - 5, &tt) < 0) *M = add(*M, mul(had(thr, SBc), cs * ce * 4 * SBw * SBh / (dd * 3.14159f))); }
    { // the dial, sampled directly
      float R0 = 196 * sqrtf(rnd(r)), a = 6.2831853f * rnd(r); V q = v3(R0 * cosf(a), 618 + R0 * sinf(a), 52.f), l = sub(q, po); float dd = dot(l, l), L = sqrtf(dd); l = mul(l, 1 / L); float cs = dot(sn, l), ce = -l.z, tt;
      if (cs > 0 && ce > 0 && march(po, l, L - 2.5f, &tt) < 0) { float w = cs * ce * 3.14159f * 196 * 196 / (dd * 3.14159f); *G = add(*G, mul(thr, 2.2f * mn(w, 4))); } }
    if (m == CURTAIN && rnd(r) < .3f) { n = mul(n, -1); po = add(p, mul(n, 8.f)); }
    if (b > 1) { float q = mx(thr.x, mx(thr.y, thr.z)); if (rnd(r) > q) return; thr = mul(thr, 1 / q); }
    o = po; d = hemi(n, r); spec = 0;
  }
}
int main(int c, char **a) {
  float u0 = atof(a[2]), v0 = atof(a[3]), u1 = atof(a[4]), v1 = atof(a[5]), s = atof(a[6]); int spp = atoi(a[7]);
  if (c > 8) LOBE = atof(a[8]); if (c > 9) KEYD = atof(a[9]);
  SBn = norm(sub(v3(0, 350, 0), SB)); SBu = norm(cross(v3(0, 1, 0), SBn)); SBv = cross(SBn, SBu);
  int W = lroundf((u1 - u0) * s), H = lroundf((v1 - v0) * s);
  V C = v3(0, 1050, 2600), T = v3(0, 430, 0), F = norm(sub(T, C)), X = norm(cross(F, v3(0, 1, 0))), Y = cross(X, F); float D = len(sub(T, C));
  int N = W * H; float *im = calloc(N * 7, 4), *g = calloc(N * 7, 4);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    R r = { 0x9E3779B97F4A7C15ull * (unsigned long long)(y * W + x + 1) + 12345 }; for (int i = 0; i < 8; i++) rnd(&r);
    float *o = im + (y * W + x) * 7, *q = g + (y * W + x) * 7;
    for (int i = 0; i < spp; i++) {
      float u = u0 + (x + rnd(&r)) / s, v = v1 - (y + rnd(&r)) / s; V d = norm(add(mul(F, D), add(mul(X, u), mul(Y, v)))); V M, G, al, n; float cv, t; trace(C, d, &r, &M, &G, &cv, &al, &n, &t);
      float k = mx(M.x, mx(M.y, M.z)); if (k > 9) M = mul(M, 9 / k); k = mx(G.x, mx(G.y, G.z)); if (k > 6) G = mul(G, 6 / k);
      o[0] += M.x; o[1] += M.y; o[2] += M.z; o[3] += G.x; o[4] += G.y; o[5] += G.z; o[6] += cv; q[0] += al.x; q[1] += al.y; q[2] += al.z; q[3] += n.x; q[4] += n.y; q[5] += n.z; q[6] += mn(t, 1e4);
    }
    for (int i = 0; i < 7; i++) { o[i] /= spp; q[i] /= spp; }
  }
  // edge-aware a-trous filter on light divided by paint, guided by normal, depth and paint
  float *A = malloc(N * 6 * 4), *B = malloc(N * 6 * 4);
  for (int i = 0; i < N; i++) for (int k = 0; k < 6; k++) A[i * 6 + k] = im[i * 7 + k] / (g[i * 7 + k % 3] + .02f);
  static const float K[3] = { .375f, .25f, .0625f };
  for (int it = 0; it < 4; it++) { int st = 1 << it; float sl = 1.1f / (1 << it) * sqrtf(64.f / spp);
    #pragma omp parallel for
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { int i = y * W + x; float sum[6] = { 0 }, w = 0; float *gi = g + i * 7, *ai = A + i * 6; float la = (ai[0] + ai[1] + ai[2]) / 3, lg = (ai[3] + ai[4] + ai[5]) / 3;
      float w2 = 0, sg[3] = { 0 };
      for (int j = -2; j <= 2; j++) for (int k = -2; k <= 2; k++) { int X2 = x + k * st, Y2 = y + j * st; if (X2 < 0 || Y2 < 0 || X2 >= W || Y2 >= H) continue; int q = Y2 * W + X2; float *gq = g + q * 7, *aq = A + q * 6;
        float dn = (gi[3] - gq[3]) * (gi[3] - gq[3]) + (gi[4] - gq[4]) * (gi[4] - gq[4]) + (gi[5] - gq[5]) * (gi[5] - gq[5]);
        float dz = fabsf(gi[6] - gq[6]) / (4.f * st + 2), dc = fabsf(im[i * 7 + 6] - im[q * 7 + 6]);
        float base = K[abs(j)] * K[abs(k)] * expf(-dn * 260 - dz - dc * 20);
        float l2 = (aq[0] + aq[1] + aq[2]) / 3, l3 = (aq[3] + aq[4] + aq[5]) / 3;
        float wa = base * expf(-fabsf(la - l2) / (sl * (.12f + .5f * la))), wb = base * expf(-fabsf(lg - l3) / (sl * (.12f + .5f * lg)));
        w += wa; w2 += wb; for (int e = 0; e < 3; e++) { sum[e] += wa * aq[e]; sg[e] += wb * aq[e + 3]; } }
      for (int e = 0; e < 3; e++) { B[i * 6 + e] = sum[e] / w; B[i * 6 + 3 + e] = sg[e] / w2; } }
    float *t = A; A = B; B = t; }
  for (int i = 0; i < N; i++) for (int k = 0; k < 6; k++) im[i * 7 + k] = A[i * 6 + k] * (g[i * 7 + k % 3] + .02f);
  FILE *f = fopen(a[1], "wb"); fwrite(&W, 4, 1, f); fwrite(&H, 4, 1, f); fwrite(im, 4, N * 7, f); fclose(f); return 0;
}
