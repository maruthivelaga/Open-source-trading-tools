/* The living monster: a real-time 3D creature with fur, drawn with WebGL2. No libraries, no pictures.
 * The body is built from a smooth shape (surface nets), and the fur is many thin layers over it. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

  /* ---------- what makes each monster different ---------- */
  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const COATS = [ // main fur, belly and face, tips
    ['Gold', [.80, .42, .06], [1, .78, .38], [1, .80, .32]], ['Obsidian', [.05, .055, .075], [.62, .36, .09], [.85, .52, .12]], ['Copper', [.55, .17, .05], [.95, .62, .36], [1, .55, .22]],
    ['Ivory', [.80, .70, .54], [1, .93, .80], [1, .86, .55]], ['Storm', [.13, .20, .30], [.66, .74, .80], [.80, .68, .38]], ['Jade', [.04, .27, .20], [.70, .82, .50], [.75, .80, .30]], ['Plum', [.24, .07, .26], [.88, .58, .52], [.95, .62, .30]], ['Smoke', [.24, .22, .21], [.82, .74, .64], [1, .70, .26]]
  ];
  const EYES = [['amber', [1, .55, .05]], ['green', [.25, .75, .25]], ['ice blue', [.25, .65, .95]], ['violet', [.62, .38, .95]], ['copper', [.85, .32, .10]]];
  const MARKS = ['plain', 'striped', 'spotted', 'dark-backed'], HORNS = ['curved', 'ram', 'straight'];
  function dna(seed) {
    const r = random(seed), coat = Math.floor(r() * COATS.length), eye = Math.floor(r() * EYES.length), mark = Math.floor(r() * MARKS.length), horn = Math.floor(r() * HORNS.length), shift = () => (r() - .5) * .16;
    const s = [shift(), shift(), shift()], tint = (c) => c.map((v, i) => clamp(v * (1 + s[i]), 0, 1));
    return { coat, eye, mark, horn, main: tint(COATS[coat][1]), belly: tint(COATS[coat][2]), tip: tint(COATS[coat][3]), iris: EYES[eye][1], freq: 5 + r() * 4, phase: r() * 50, wide: .94 + r() * .12, ear: .8 + r() * .5, eyes: .92 + r() * .16, curl: .85 + r() * .3,
      words: COATS[coat][0] + ', ' + MARKS[mark] + ', ' + EYES[eye][0] + ' eyes, ' + HORNS[horn] + ' horns' };
  }

  /* ---------- body shape by age ---------- */
  const AGES = [null, // 0 is the egg
    { head: .60, headY: .22, belly: .47, bellyY: -.42, arm: .30, armR: .115, foot: .8, eye: .235, eyeX: .235, eyeY: .27, horn: .16, fur: .115, tail: 0, scale: .84 },
    { head: .60, headY: .30, belly: .54, bellyY: -.38, arm: .42, armR: .13, foot: .9, eye: .215, eyeX: .23, eyeY: .37, horn: .30, fur: .13, tail: 0, scale: .92 },
    { head: .59, headY: .38, belly: .58, bellyY: -.34, arm: .55, armR: .145, foot: 1, eye: .195, eyeX: .222, eyeY: .46, horn: .46, fur: .145, tail: .5, scale: .95 },
    { head: .60, headY: .43, belly: .65, bellyY: -.30, arm: .66, armR: .17, foot: 1.12, eye: .182, eyeX: .218, eyeY: .52, horn: .64, fur: .165, tail: .8, scale: .94 },
    { head: .62, headY: .47, belly: .69, bellyY: -.28, arm: .74, armR: .19, foot: 1.2, eye: .178, eyeX: .218, eyeY: .56, horn: .88, fur: .20, tail: 1, scale: .90 }];

  const len = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const cap = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(px - bx * t, py - by * t, pz - bz * t) - mix(r0, r1, t); };
  const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = len(a, b, d); return (k - 1) * Math.min(r[0], r[1], r[2]); };
  function shape(A, d, fat) {
    const bw = A.belly * d.wide * (1 + fat * .24), sh = [A.belly * .92, mix(A.bellyY, A.headY, .42), .10], hand = [sh[0] + A.arm * .40, sh[1] - A.arm * .92, .30], floor = -1.02, foot = [.30 * (.85 + A.belly * .3), floor + .13, .16];
    const ear0 = [A.head * .62, A.headY + A.head * .62, -.04], ear1 = [A.head * .62 + .20 * d.ear, A.headY + A.head * .62 + .30 * d.ear, -.10];
    const f = (x0, y, z) => {
      const x = Math.abs(x0);
      let v = smin(ell(x, y, z, [0, A.headY, 0], [A.head * 1.06, A.head * .95, A.head * .92]), ell(x, y, z, [0, A.bellyY, .02 + fat * .07], [bw, A.belly * 1.02, A.belly * .92 * (1 + fat * .30)]), .42);
      v = smin(v, cap(x, y, z, sh, hand, A.armR * 1.05, A.armR), .13);
      v = smin(v, ell(x, y, z, foot, [.21 * A.foot, .13 * A.foot, .30 * A.foot]), .12);
      v = smin(v, cap(x, y, z, ear0, ear1, .13, .055), .12);
      v = smin(v, len(x - A.head * .52, y - (A.headY - A.head * .30), z - A.head * .52) - A.head * .34, .22); // cheeks
      if (A.tail) v = smin(v, cap(x0, y, z, [.1, -.72, -.5], [.55 + A.tail * .35, -.62 + A.tail * .25, -.75], .15, .10), .14);
      return v;
    };
    return { f, sh, hand, foot, floor };
  }

  /* Smooth surface around the shape (naive surface nets). */
  function mesh(f, h) {
    const lo = [-1.5, -1.25, -1.15], n = [Math.ceil(3 / h), Math.ceil(2.95 / h), Math.ceil(2.3 / h)], [X, Y, Z] = n.map((v) => v + 1), g = new Float32Array(X * Y * Z), at = (i, j, k) => i + X * (j + Y * k);
    for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) g[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    const id = new Int32Array(X * Y * Z).fill(-1), P = [], T = [];
    for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
      let sx = 0, sy = 0, sz = 0, c = 0; const v = [];
      for (let q = 0; q < 8; q++) v[q] = g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
      for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) { if (a & b) continue; const u = v[a], w = v[a | b]; if ((u < 0) === (w < 0)) continue; const t = u / (u - w); sx += (a & 1) + (b === 1 ? t : 0); sy += ((a >> 1) & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); c++; }
      if (c) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h); }
    }
    for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
      const s = g[at(i, j, k)] < 0;
      const quad = (a, b, c, d, flip) => (flip ? T.push(a, c, b, a, d, c) : T.push(a, b, c, a, c, d));
      if (s !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
      if (s !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
      if (s !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
    }
    return { P, T };
  }

  /* ---------- shaders ---------- */
  const POSE = `
uniform mat4 VP; uniform vec2 look; uniform float time, breath, armUp, squash, neck, lean, scale; uniform vec3 sh;
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 pose(vec3 p, float arm) {
  float w = abs(arm), s = sign(arm); vec3 c = vec3(s * sh.x, sh.yz);
  if (w > 0.) { vec3 q = p - c; q.xy = rot(q.xy, s * armUp * w); q.yz = rot(q.yz, -armUp * .35 * w); p = c + q; }
  float h = smoothstep(neck - .45, neck + .30, p.y) * (1. - w); vec3 q = p - vec3(0., neck, 0.);
  q.xz = rot(q.xz, -look.x * h); q.yz = rot(q.yz, -look.y * h); q.xy = rot(q.xy, lean * h); p = q + vec3(0., neck, 0.);
  p.xz *= 1. + breath * .045 * exp(-pow((p.y + .30) / .5, 2.)); p.y += breath * .018 * smoothstep(-.9, .3, p.y);
  p.y = (p.y + 1.02) * squash - 1.02; p.xz /= sqrt(squash); p.x += sin(time * .8) * .012 * (p.y + 1.02);
  return vec3(p.x * scale, (p.y + 1.02) * scale - 1.02, p.z * scale);
}`;
  const LIGHT = `
const vec3 KEY = normalize(vec3(-.55, .75, .65)), RIM = normalize(vec3(.75, .45, -.75)), RIM2 = normalize(vec3(-.8, .3, -.7));
vec3 tone(vec3 c) { c *= 1.12; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
  const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
  const FUR_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX; // length, arm, shade, face
uniform float shells, fur, messy; uniform vec4 touch; uniform vec2 brush;
out vec3 vB, vN, vW, vH; out float vL, vA, vF, vK;` + POSE + `
float wob(vec3 p) { return sin(p.x * 7. + time * 1.3) * sin(p.y * 5. - time * .9) + sin(p.z * 9. + time * 1.7) * .5; }
void main() {
  float l = float(gl_InstanceID) / max(1., shells - 1.); vec3 p = pose(aP, aX.y), n = normalize(pose(aP + aN * .02, aX.y) - p);
  float len = fur * aX.x; vec3 comb = vec3(aP.x * .25, -.95, .10) + vec3(wob(aP) * .09, 0., wob(aP.zxy) * .06);
  comb += (vec3(sin(aP.y * 31. + aP.x * 17.), sin(aP.z * 23. + aP.y * 13.), sin(aP.x * 29.)) * .8) * messy;
  float t = exp(-dot(aP.xy - touch.xy, aP.xy - touch.xy) * 14.) * step(0., aP.z) * touch.z; comb += vec3(brush, -.2) * t * 2.4;
  vec3 tang = comb - n * dot(comb, n); vec3 q = p + (n * l * (1. - .22 * l) + tang * l * l * .62) * len * scale * (1. - t * .35);
  vH = normalize(n * (1. - .44 * l) + tang * 1.24 * l); vB = aP; vN = n; vW = q; vL = l; vA = aX.z; vF = aX.w; vK = aX.x; gl_Position = VP * vec4(q, 1.);
}`;
  const FUR_F = HEAD + `in vec3 vB, vN, vW, vH; in float vL, vA, vF, vK; out vec4 o;
uniform vec3 cMain, cBelly, cTip, cam; uniform float cut, gloss, messy, powder, mark, freq, phase, density, sick, fur, neck, headY; uniform vec4 mouth; uniform vec2 mouth2; uniform vec3 eyeP;` + LIGHT + `
void main() {
  vec3 q = vB; float front = smoothstep(-.05, .25, vB.z);
  // mouth: drawn on the skin, with the fur cut away around it
  vec2 m = (vB.xy - mouth.xy) / mouth.zw; float open = mouth2.x, curve = mouth2.y, edge = sqrt(max(0., 1. - m.x * m.x)), mid = curve * (m.x * m.x - .45), hh = (.09 + open) * edge, dm = abs(m.y - mid) - hh; bool face = vB.z > .15 && abs(m.x) < 1.;
  if (face && dm < 0.) {
    if (vL > .001) discard;
    float up = mid + hh - m.y, dn = m.y - (mid - hh); vec3 c = mix(vec3(.16, .015, .02), vec3(.03, .004, .006), clamp(up * 1.2, 0., 1.));
    float tongue = smoothstep(.02, .10, .55 * open + .02 - dn - m.x * m.x * .5) * step(.12, open); c = mix(c, vec3(.75, .20, .20) * (.6 + .4 * noise(vB * 60.)), tongue);
    float tooth = abs(fract(m.x * 3.5 + .5) - .5) * 2., big = smoothstep(.62, .5, abs(abs(m.x) - .57)); float tl = mix(.15, .30, big) * smoothstep(1., .75, abs(m.x)) * (.35 + min(open, .5) * 1.5);
    if (up < tl * (1. - pow(tooth, 2.2)) && open > .03) c = vec3(.95, .88, .72) * (.62 + .38 * (1. - up / max(tl, .01)) ) * (1. - .35 * tooth);
    o = vec4(tone(c), 1.); return;
  }
  float clump = noise(q * 13. + phase), cell = density; vec3 g = mat3(.36, .48, -.80, -.80, .60, 0., .48, .64, .60) * q * cell + (vec3(noise(q * 21.), noise(q * 21. + 9.), noise(q * 21. + 17.)) - .5) * 2.2, id = floor(g), f = fract(g) - .5; float h1 = hash(id + 7.), h2 = hash(id + 31.);
  f += (vec3(h1, h2, fract(h1 * 7.3)) - .5) * .62; float L = mix(.45, 1., h2) * mix(1., .45 + .75 * clump, .35 + messy * .6), taper = 1. - vL / L;
  if (vL > .001 && (taper <= 0. || dot(f, f) > .34 * taper)) discard;
  // colours
  float back = smoothstep(.15, -.45, vB.z), belly = front * smoothstep(1., .55, length(vec2(vB.x / .50, (vB.y + .36) / .56))), muzzle = front * smoothstep(1., .5, length(vec2(vB.x / .44, (vB.y - mouth.y - .02) / .26)));
  float around = front * smoothstep(1.6, 1.15, length(vec2(abs(vB.x) - eyeP.x, vB.y - eyeP.y) / vec2(eyeP.z)));
  float n = noise(q * 3.2 + phase), pat = 0.;
  if (mark > .5 && mark < 1.5) pat = smoothstep(.15, .45, sin(vB.y * freq * 1.9 + abs(vB.x) * 3.5 + n * 3.5 + phase)) * (1. - front * .55);
  else if (mark > 1.5 && mark < 2.5) pat = smoothstep(.60, .68, noise(q * freq * .95 + phase));
  else if (mark > 2.5) pat = max(back, smoothstep(.45, 1.1, vB.y - headY + .1));
  vec3 c = mix(cMain, cMain * .22 + cTip * .03, pat * .85); c = mix(c, cBelly, max(belly * .9, max(muzzle, around * .75))); c *= .80 + .40 * h1; c = mix(c, c * vec3(.86, .92, .85), n * .5);
  c = mix(c, cTip, smoothstep(.55, 1., vL) * .55 * (1. - pat * .6) * gloss); float grey = dot(c, vec3(.3, .59, .11)); c = mix(c, vec3(grey) * vec3(.82, .92, .74) * .8, sick * .62);
  if (powder > 0.) { float a = noise(q * 2.6 + 3.), b = noise(q * 2.9 + 21.), d = noise(q * 2.7 + 40.); vec3 w = a > b && a > d ? vec3(.95, .10, .42) : b > d ? vec3(.10, .62, .85) : vec3(1., .72, .05); c = mix(c, w * (.7 + .5 * h1), smoothstep(.50, .66, max(a, max(b, d))) * (.35 + .65 * vL) * powder); }
  // light on hair
  vec3 V = normalize(cam - vW), T = normalize(vH), H = normalize(KEY + V); float wrap = clamp(dot(vN, KEY) * .62 + .38, 0., 1.), root_ = mix(.20, 1., pow(vL, .75)) * mix(1., .75, clump * messy), th = dot(T, H), spec = pow(max(0., 1. - th * th), 55.) * wrap, spec2 = pow(max(0., 1. - th * th), 12.) * wrap;
  float fres = pow(1. - max(0., dot(vN, V)), 2.6), rim = (max(0., dot(vN, RIM) * .7 + .3) * 1.3 + max(0., dot(vN, RIM2) * .7 + .3) * .8) * fres;
  vec3 col = c * (vec3(.10, .115, .15) * (.6 + .4 * vN.y) + vec3(1.55, 1.38, 1.15) * wrap * wrap) * root_ * vA + (spec * .30 + spec2 * .10) * gloss * mix(vec3(1., .85, .6), c * 2., .5) * root_ * vA + rim * vec3(1., .62, .22) * (.25 + c) * root_ * .95;
  float al = vL < .001 ? 1. : clamp(taper * 1.6, .35, 1.); if (cut > .5) { if (al < fract(h1 * 13.7 + h2 * 3.1)) discard; al = 1.; } // see-through page: whole hairs only
  o = vec4(tone(col), al);
}`;
  const EYE_V = HEAD + `layout(location=0) in vec3 aP; uniform vec3 pos; uniform float rad, side; out vec3 vD, vW, vN;` + POSE + `
void main() { vec3 b = pos + aP * rad; vD = aP; vW = pose(b, 0.); vN = normalize(pose(b + aP * .02, 0.) - vW); gl_Position = VP * vec4(vW, 1.); }`;
  const EYE_F = HEAD + `in vec3 vD, vW, vN; out vec4 o; uniform vec3 iris, skin, cam; uniform vec2 gaze; uniform float lid, low, red, lidPass, side, brow, pupil, glow;` + LIGHT + `
void main() {
  vec3 d = normalize(vD), N = normalize(vN), V = normalize(cam - vW); float up = mix(1.02, -.52, lid) + d.x * side * brow, dn = mix(-1.05, -.42, low) - lid * .0;
  float dif = clamp(dot(N, KEY) * .6 + .45, 0., 1.);
  if (lidPass > .5) { float e = min(abs(d.y - up), abs(d.y - dn)); if (d.y < up && d.y > dn) discard; vec3 c = skin * (.62 + .75 * noise(vec3(d.x * 34., d.y * 7., d.z * 34.))) * (.25 + dif * 1.05); c *= mix(.12, 1., smoothstep(.015, .11, e)); c *= .75 + .25 * smoothstep(.12, .16, abs(d.y - up - .34)); o = vec4(tone(c), 1.); return; }
  vec3 g = normalize(vec3(gaze, 1.)), t = normalize(cross(vec3(0, 1, 0), g)), b = cross(g, t); vec2 p = vec2(dot(d, t), dot(d, b)); float r = length(p) / .60, a = atan(p.y, p.x), k = dot(d, g);
  vec3 c = vec3(.93, .90, .84); float vein = smoothstep(.60, .74, noise(vec3(d.xy * 9., 1.) + noise(d * 22.) * 1.2)) * smoothstep(.9, 1.5, r); c = mix(c, vec3(.80, .10, .06), clamp(vein * red * 1.1 + red * .16, 0., 1.)); c *= mix(.55, 1., smoothstep(1.75, 1., r));
  if (k > 0. && r < 1.) {
    float fib = noise(vec3(cos(a) * 9., sin(a) * 9., r * 2.2)) * .6 + noise(vec3(cos(a) * 26., sin(a) * 26., r * 3.)) * .5; vec3 ic = iris * (.35 + .95 * fib) * (.65 + .7 * smoothstep(.95, .35, r)); ic += iris * vec3(1., .8, .4) * smoothstep(.2, 0., abs(r - pupil - .13)) * .55; ic *= 1. + .9 * max(0., -p.y * 1.5) ;
    ic *= smoothstep(1., .82, r); c = mix(ic, c, smoothstep(.95, 1., r)); c = mix(c, vec3(.004), smoothstep(pupil + .035, pupil, r)); c += iris * glow * .35 * smoothstep(1., .3, r);
  }
  float shade = smoothstep(up + .02, up - .42, d.y); c *= mix(.28, 1., shade); vec3 col = c * (vec3(.20, .21, .25) + dif * vec3(1.05, 1., .93));
  vec3 R = reflect(-V, N); float s1 = smoothstep(.955, .975, dot(R, normalize(vec3(-.45, .62, .75)))), s2 = smoothstep(.985, .993, dot(R, normalize(vec3(.42, -.25, .9)))); col += (s1 * 2.4 + s2 * .55) * mix(.4, 1., shade) + pow(1. - max(0., dot(N, V)), 4.) * vec3(.35, .28, .18);
  o = vec4(tone(col), 1.);
}`;
  const HARD_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aM; uniform float posed; uniform mat4 M; out vec3 vN, vW, vB; out vec4 vC; out float vM;` + POSE + `
void main() { if (posed > .5) { vW = pose(aP, aM.x); vN = normalize(pose(aP + aN * .01, aM.x) - vW); } else { vW = (M * vec4(aP, 1.)).xyz; vN = normalize(mat3(M) * aN); } vB = aP; vC = aC; vM = aM.y; gl_Position = VP * vec4(vW, 1.); }`;
  const HARD_F = HEAD + `in vec3 vN, vW, vB; in vec4 vC; in float vM; out vec4 o; uniform vec3 cam, cMain, cTip; uniform float time, crack, gem, dull, fade;` + LIGHT + `
void main() {
  vec3 N = normalize(vN), V = normalize(cam - vW), c = vC.rgb; float s = 60., k = .5, em = 0.;
  if (vM < .5) { float r = sin(vC.a * 70. + noise(vB * 14.) * 2.5); c *= .62 + .55 * vC.a + .10 * r; c = mix(c, vec3(1., .72, .28), smoothstep(.55, 1., vC.a) * .45); c *= .8 + .35 * noise(vB * 40.); c = mix(c, vec3(dot(c, vec3(.33))) * .55, dull); N = normalize(N + vec3(0., r * .16, 0.)); s = mix(40., 8., dull); k = mix(.7, .1, dull); }
  else if (vM < 1.5) { s = 90.; k = 1.; } // nose, candle
  else if (vM < 2.5) { em = gem * (.75 + .25 * sin(time * 2.2)); c = mix(vec3(.10, .09, .08), vec3(1., .62, .12), gem); s = 140.; k = 1.6; }
  else if (vM > 4.5) { c = mix(c, vec3(1., .58, .08), step(.5, fract(vC.a * 4. + atan(vB.z, vB.x) * .32))); s = 50.; }
  else if (vM > 3.5) { em = 0.; o = vec4(tone(c * c * (1.5 + .25 * sin(time * 9. + vB.x * 40.) * sin(time * 5.3 + vB.x * 9.)) + pow(1. - max(0., dot(N, V)), 2.) * c * .5), fade); return; }
  else { // egg
    float n = noise(vB * 5. + 3.) * .6 + noise(vB * 17.) * .3 + noise(vB * 60.) * .12; c = mix(vec3(.05, .05, .062), cMain * .30 + .02, smoothstep(.35, .8, n) * .7); float sp = smoothstep(.66, .72, noise(vB * 8. + 9.)); c = mix(c, cTip * .55, sp * .75);
    vec3 q = vB * 3.1 + noise(vB * 7.) * .9, i = floor(q); float a = 9., b = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 w = i + vec3(x, y, z); w += vec3(hash(w), hash(w + 19.), hash(w + 47.)); float d = distance(q, w); if (d < a) { b = a; a = d; } else b = min(b, d); }
    float line = smoothstep(.07, .0, b - a), on = smoothstep(1.02 - crack * 1.05, 1.0 - crack * 1.05 + .06, .5 + vB.y * .5 + noise(vB * 3.) * .35); em = line * on * crack * 2.6 + line * .05; k = .55; s = 70.; c = mix(c, vec3(1., .55, .12), line * on * step(.01, crack));
  }
  vec3 H = normalize(KEY + V); float d = clamp(dot(N, KEY) * .7 + .3, 0., 1.), sp = pow(max(0., dot(N, H)), s) * k, f = pow(1. - max(0., dot(N, V)), 3.);
  vec3 col = c * (vec3(.12, .13, .16) + d * d * vec3(1.6, 1.42, 1.2)) + sp * vec3(1., .9, .7) + f * (max(0., dot(N, RIM)) + max(0., dot(N, RIM2)) + .15) * vec3(1., .62, .24) * .8 + em * vec3(1., .58, .14) * 1.5;
  o = vec4(tone(col), fade);
}`;
  const BACK_V = HEAD + `out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .9999, 1.); }`;
  const BACK_F = HEAD + `in vec2 v; out vec4 o; uniform float aspect, flash, calm; uniform vec3 glowC;` + LIGHT + `
void main() { vec2 p = vec2(v.x * aspect, v.y); vec3 c = vec3(.0045, .0055, .0075); c += glowC * exp(-dot(p - vec2(0., .10), p - vec2(0., .10)) * 1.5) * .085; float f = smoothstep(-.60, -1.02, p.y); c += vec3(.030, .023, .014) * f * exp(-p.x * p.x * .9); c += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) * .0016; c += vec3(1., .75, .35) * flash; o = vec4(tone(max(c, 0.)), 1.); }`;
  const SHADOW_V = HEAD + `layout(location=0) in vec3 aP; uniform mat4 VP; uniform vec2 size; out vec2 v; void main() { v = aP.xy; gl_Position = VP * vec4(aP.x * size.x, -1.045, aP.y * size.y + .05, 1.); }`;
  const SHADOW_F = HEAD + `in vec2 v; out vec4 o; void main() { float d = 1. - length(v); if (d < 0.) discard; o = vec4(0., 0., 0., smoothstep(0., .8, d) * .88); }`;
  const DUST_V = HEAD + `layout(location=0) in vec4 aP; uniform mat4 VP; uniform float time, dpr, burst; out float a; void main() { vec3 p = vec3(aP.x, mod(aP.y + time * (.03 + aP.w * .05) + 1.2, 3.2) - 1.2, aP.z); p.x += sin(time * .3 + aP.w * 40.) * .12; float b = clamp(burst, 0., 1.); if (burst > 0. && burst < 1.) { vec3 d = normalize(aP.xyz + vec3(0., .5, .6)); p = d * (sqrt(b) * 2.3 * (.4 + aP.w)) + vec3(0., -.1 - b * b * 1.1, 0.); } a = burst > 0. && burst < 1. ? (1. - b) : .30 * (.4 + .6 * sin(time * (.6 + aP.w) + aP.w * 60.)); gl_Position = VP * vec4(p, 1.); gl_PointSize = (burst > 0. && burst < 1. ? 6. : 3.) * dpr * (.5 + aP.w); }`;
  const DUST_F = HEAD + `in float a; out vec4 o; void main() { float d = 1. - length(gl_PointCoord * 2. - 1.); if (d < 0. || a <= 0.) discard; o = vec4(vec3(1., .72, .28) * d * a, 0.); }`;

  /* ---------- small geometry helpers ---------- */
  function sphere(n) { const P = [], T = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n * 2; i++) { const a = j / n * Math.PI, b = i / (n * 2) * TAU; P.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); } for (let j = 0; j < n; j++) for (let i = 0; i < n * 2; i++) { const a = j * (n * 2 + 1) + i, b = a + n * 2 + 1; T.push(a, a + 1, b, a + 1, b + 1, b); } return { P, T }; }
  /* Everything that is not fur goes in one list: position 3, normal 3, colour 3, along 1, arm 1, material 1. */
  function solid() {
    const V = [], T = [];
    return { V, T, count: () => V.length / 12,
      tube(path, radius, color, arm, mat, sides = 10) {
        const base = V.length / 12, N = path.length; let u = [1, 0, 0];
        for (let i = 0; i < N; i++) {
          const a = path[Math.max(0, i - 1)], b = path[Math.min(N - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = unit([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], r = radius(i / (N - 1));
          for (let s = 0; s <= sides; s++) { const q = s / sides * TAU, c = Math.cos(q), k = Math.sin(q), n = [u[0] * c + w[0] * k, u[1] * c + w[1] * k, u[2] * c + w[2] * k]; V.push(path[i][0] + n[0] * r, path[i][1] + n[1] * r, path[i][2] + n[2] * r, ...n, ...color, i / (N - 1), arm, mat); }
        }
        for (let i = 0; i < N - 1; i++) for (let s = 0; s < sides; s++) { const a = base + i * (sides + 1) + s, b = a + sides + 1; T.push(a, a + 1, b, a + 1, b + 1, b); }
      },
      ball(c, r, color, mat, n = 12, along = 0) { const s = sphere(n), base = V.length / 12; for (let i = 0; i < s.P.length; i += 3) { const p = [s.P[i], s.P[i + 1], s.P[i + 2]], m = unit([p[0] / r[0], p[1] / r[1], p[2] / r[2]]); V.push(c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2], ...m, ...color, along, 0, mat); } for (const t of s.T) T.push(base + t); },
      box(c, r, color, mat) { for (const [a, b, d] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [1, -1]) { const base = V.length / 12; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = u * r[a]; p[b] = v * r[b]; p[d] = s * r[d]; n[d] = s; V.push(c[0] + p[0], c[1] + p[1], c[2] + p[2], ...n, ...color, 0, 0, mat); } T.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => k + base)); } },
      gem(c, r) { const P = [[0, 1.25, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1.25, 0]]; for (const [i, j, k] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) { const base = V.length / 12, n = unit([0, 1, 2].map((q) => P[i][q] + P[j][q] + P[k][q])); for (const q of [i, j, k]) V.push(c[0] + P[q][0] * r, c[1] + P[q][1] * r, c[2] + P[q][2] * r * .7, ...n, 1, .6, .1, 0, 0, 2); T.push(base, base + 1, base + 2); } } };
  }
  function unit(v) { const l = len(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function camera(aspect, dist, y) { const f = 1 / Math.tan(.21), n = 1, F = 20, fx = aspect < 1.0 ? f : f / aspect, fy = aspect < 1.0 ? f * aspect : f, P = [fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, (2 * F * n) / (n - F), 0]; const m = P.slice(); for (let i = 0; i < 4; i++) m[12 + i] = P[4 + i] * -y + P[8 + i] * -dist + P[12 + i]; return m; }

  /* Faces for each mood: eyelids, lower lids, smile, mouth opening, brows, arms, head, sickness, breathing speed */
  const MOODS = {
    radiant: { lid: .20, low: .52, smile: .95, open: .42, brow: .05, arm: .30, nod: .05, sick: 0, speed: 1.25, pupil: .54, glow: .5 },
    happy: { lid: .30, low: .34, smile: .75, open: .05, brow: .03, arm: .08, nod: 0, sick: 0, speed: 1, pupil: .50, glow: .2 },
    uneasy: { lid: .40, low: 0, smile: -.30, open: 0, brow: .26, arm: 0, nod: -.05, sick: .22, speed: 1.1, pupil: .33, glow: 0 },
    sick: { lid: .50, low: .10, smile: -.75, open: .04, brow: .34, arm: -.06, nod: -.16, sick: .85, speed: .7, pupil: .30, glow: 0 },
    hungry: { lid: .22, low: 0, smile: -.45, open: .13, brow: .32, arm: .05, nod: .04, sick: .12, speed: 1, pupil: .50, glow: 0 },
    sleep: { lid: .985, low: 0, smile: .35, open: 0, brow: 0, arm: -.05, nod: -.22, sick: 0, speed: .42, pupil: .4, glow: 0 },
    calm: { lid: .62, low: .05, smile: .35, open: 0, brow: 0, arm: .02, nod: -.04, sick: 0, speed: 0, pupil: .36, glow: .3 },
    eat: { lid: .15, low: .40, smile: .5, open: .9, brow: 0, arm: .22, nod: .08, sick: 0, speed: 1.4, pupil: .48, glow: .2 },
    yuck: { lid: .55, low: .45, smile: -.9, open: .10, brow: -.35, arm: .12, nod: -.10, sick: .5, speed: 1.6, pupil: .24, glow: 0 },
    held: { lid: 0, low: 0, smile: .15, open: .55, brow: .10, arm: .95, nod: .10, sick: 0, speed: 1.6, pupil: .34, glow: 0 },
    love: { lid: .60, low: .55, smile: 1, open: .16, brow: 0, arm: .24, nod: .06, sick: 0, speed: 1.3, pupil: .5, glow: .5 }
  };

  const LIFT = -.06, FAR = 7.7, HALF = Math.tan(.21) * FAR; // camera
  function create(canvas, opts = {}) {
    /* On a web page without a graphics chip the monster rests, and only moves for a moment when something happens. */
    const want = { antialias: true, alpha: !!opts.clear, powerPreference: 'low-power' }; let lazy = false, gl = canvas.getContext('webgl2', opts.clear ? { ...want, failIfMajorPerformanceCaveat: true } : want); if (!gl && opts.clear) { gl = canvas.getContext('webgl2', want); lazy = !!gl; }
    if (gl && opts.clear) { let who = String(gl.getParameter(gl.RENDERER)); const i = /^WebKit/.test(who) && gl.getExtension('WEBGL_debug_renderer_info'); if (i) who = String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)); if (/swiftshader|llvmpipe|softpipe|basic render/i.test(who)) lazy = true; }
    if (!gl) return null;
    let lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (opts.onLost) opts.onLost(true); }); canvas.addEventListener('webglcontextrestored', () => { lost = false; setup(); if (state) { build(true); play(); } if (opts.onLost) opts.onLost(false); });
    let prog, buf, body = null, hard = null, state = null, geo = null, D = null, t0 = performance.now(), last = 0, raf = 0, rest = 0, held = false, minGap = opts.fps ? 1 / opts.fps - .006 : .024, paused = false, shells = lazy ? 12 : opts.shells || 34, until = 0, slow = 0, dprCap = 2;
    const one = new Uint8Array(4), cur = { ...MOODS.happy }, look = [0, 0, 0, 0], point = { x: 0, y: 0, seen: -9e9, vx: 0, vy: 0, on: 0 }, act = { mood: null, until: 0 }, fx = { bounce: 0, bv: 0, flash: 0, burst: -1, chew: 0, food: [], crack: 0, wob: 0 }; let blinkAt = 2, blink = 0, breath = null, idle = [0, 0], idleAt = 0;

    function compile(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; }
    function use(P, vals) { gl.useProgram(P.p); for (const k in vals) { const u = P.u[k]; if (!u) continue; const v = vals[k]; if (u[1] === gl.FLOAT) gl.uniform1f(u[0], v); else if (u[1] === gl.FLOAT_VEC2) gl.uniform2fv(u[0], v); else if (u[1] === gl.FLOAT_VEC3) gl.uniform3fv(u[0], v); else if (u[1] === gl.FLOAT_VEC4) gl.uniform4fv(u[0], v); else gl.uniformMatrix4fv(u[0], false, v); } }
    function upload(data, idx, layout, old) { const m = old || { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((a, b) => a + b, 0) * 4; let o = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); m.n = idx.length; } gl.bindVertexArray(null); return m; }
    function setup() {
      prog = { fur: compile(FUR_V, FUR_F), eye: compile(EYE_V, EYE_F), hard: compile(HARD_V, HARD_F), back: compile(BACK_V, BACK_F), shadow: compile(SHADOW_V, SHADOW_F), dust: compile(DUST_V, DUST_F) }; body = hard = null; const r = random(5), d = []; for (let i = 0; i < 70; i++) d.push((r() - .5) * 4, r() * 3.2, (r() - .5) * 2.5, r()); const s = sphere(28);
      const egg = solid(); egg.ball([0, 0, 0], [1, 1, 1], [1, 1, 1], 3, 36); for (let i = 0; i < egg.V.length; i += 12) { const y = egg.V[i + 1], k = .72 * (1 - .20 * y); egg.V[i] *= k; egg.V[i + 2] *= k; const n = unit([egg.V[i + 3], egg.V[i + 4] * .72 + .12, egg.V[i + 5]]); egg.V[i + 3] = n[0]; egg.V[i + 4] = n[1]; egg.V[i + 5] = n[2]; }
      const food = (c) => { const f = solid(); f.box([0, 0, 0], [.07, .13, .07], c, 1); f.box([0, 0, 0], [.013, .24, .013], c.map((v) => v * .6 + .1), 1); return upload(f.V, f.T, [3, 3, 4, 2]); };
      buf = { eye: upload(s.P, s.T, [3]), dust: upload(d, null, [4]), quad: upload([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], [0, 1, 2, 2, 1, 3], [3]), egg: upload(egg.V, egg.T, [3, 3, 4, 2]), good: food([.03, .55, .30]), bad: food([.70, .05, .05]) };
    }
    /* Build the body for this age, weight and DNA. */
    function build(all) {
      const A = AGES[Math.max(1, state.stage)]; D = dna(state.seed); const g = shape(A, D, state.belly);
      const frontZ = (x, y) => { let z = 1.3; for (let i = 0; i < 60; i++) { const d = g.f(x, y, z); if (d < .002) break; z -= d * .8; if (z < -1) break; } return z; };
      const er = A.eye * D.eyes, ez = frontZ(A.eyeX, A.eyeY) - er * .30, my = A.eyeY - er - .15 - A.head * .06; geo = { A, g, eye: [A.eyeX, A.eyeY, ez, er], mouth: [0, my, .155 + A.head * .12, .155] };
      if (all) {
        const m = mesh(g.f, opts.fine || .052), V = [], e = .004;
        for (let i = 0; i < m.P.length; i += 3) {
          const x = m.P[i], y = m.P[i + 1], z = m.P[i + 2], n = unit([g.f(x + e, y, z) - g.f(x - e, y, z), g.f(x, y + e, z) - g.f(x, y - e, z), g.f(x, y, z + e) - g.f(x, y, z - e)]); let ao = 0; for (let k = 1; k <= 4; k++) { const d = k * .075; ao += clamp((d - g.f(x + n[0] * d, y + n[1] * d, z + n[2] * d)) / d, 0, 1) / k; }
          const ax = Math.abs(x), armD = cap(ax, y, z, g.sh, g.hand, 0, 0), along = clamp(((ax - g.sh[0]) * (g.hand[0] - g.sh[0]) + (y - g.sh[1]) * (g.hand[1] - g.sh[1]) + (z - g.sh[2]) * (g.hand[2] - g.sh[2])) / (len(g.hand[0] - g.sh[0], g.hand[1] - g.sh[1], g.hand[2] - g.sh[2]) ** 2), 0, 1), arm = clamp((A.armR * 1.75 - armD) / (A.armR * .5), 0, 1) * clamp(along * 3, 0, 1);
          const eyeD = len(ax - A.eyeX, y - A.eyeY, z - ez) / er, face = z > 0 ? clamp(1.5 - len(x / .52, (y - (A.eyeY + my) / 2) / .50), 0, 1) : 0, foot = clamp((g.floor + .30 - y) / .16, 0, 1), handN = clamp(1 - len(ax - g.hand[0], y - g.hand[1], z - g.hand[2]) / (A.armR * 1.9), 0, 1), top = clamp((y - A.headY - A.head * .35) / .35, 0, 1), cheek = clamp(1 - len(ax - A.head * .80, y - (A.headY - A.head * .3), z - .2) / .34, 0, 1);
          let L = .95 + top * .55 + cheek * .55; L *= mix(1, .34, face) * mix(1, .42, foot) * mix(1, .50, handN); L *= clamp((eyeD - .98) / .45, .06, 1);
          V.push(x, y, z, ...n, L, arm * Math.sign(x || 1), clamp(1 - ao * .62, .22, 1), face);
        }
        body = upload(V, m.T, [3, 3, 4], body);
      }
      /* horns, claws, nose, gem */
      const s = solid(), H = A.horn * (.30 + .85 * state.horns), ivory = [.42, .33, .22];
      for (const side of [1, -1]) {
        const x0 = A.head * .36, y0 = A.headY + A.head * .72, path = [], N = 18; let p = [x0, y0, .10], a = D.horn === 1 ? .55 : .35, sweep = 0; const step = H / N * 1.15;
        for (let i = 0; i <= N; i++) { path.push([p[0] * side, p[1], p[2]]); const t = i / N; if (D.horn === 0) a = .85 - t * 1.25 * D.curl; else if (D.horn === 1) { a = 1.15 + t * 4.6 * D.curl; sweep = .10 + t * .35; } else a = .28 + t * .12; p = [p[0] + Math.sin(a) * step, p[1] + Math.cos(a) * step, p[2] + sweep * step]; }
        if (D.horn === 1) { path.length = 0; const r0 = .10 + H * .22, cx = x0 + r0 * .95, cy = y0 + .02; for (let i = 0; i <= 26; i++) { const t = i / 26, th = 2.5 - t * (3.2 + 2.6 * D.curl * Math.min(1, H / .5)), r = r0 * (1 - .62 * t); path.push([(cx + Math.cos(th) * r + t * .05) * side, cy + Math.sin(th) * r, .16 + t * .16]); } }
        const w = (.052 + A.horn * .07) * (.75 + .35 * state.horns); s.tube(path, (t) => w * Math.pow(1 - t, .75) + .002, ivory, 0, 0, 12);
        const cl = (.05 + .11 * state.claws) * (.55 + A.horn * .75), hand = g.hand; for (const k of [-1, 0, 1]) { const o = [side * (hand[0] + k * A.armR * .52), hand[1] - A.armR * .62, hand[2] + A.armR * .62 - Math.abs(k) * .02]; s.tube([0, .33, .66, 1].map((t) => [o[0] + side * k * t * cl * .25, o[1] - t * cl * .75, o[2] + t * cl * (.75 - t * .35)]), (t) => A.armR * .19 * (1 - t) + .001, ivory, side, 0, 8); const f = g.foot, q = [side * (f[0] + k * .105 * A.foot), g.floor + .075, f[2] + .27 * A.foot - Math.abs(k) * .035]; s.tube([0, .33, .66, 1].map((t) => [q[0] + side * k * t * cl * .2, q[1] - t * t * cl * .30, q[2] + t * cl]), (t) => .040 * A.foot * (1 - t) + .001, ivory, 0, 0, 8); }
      }
      const ny = mix(A.eyeY - er * .75, my + .1, .5); s.ball([0, ny, frontZ(0, ny) + .035], [.062, .042, .045], [.045, .028, .026], 1);
      if (state.gem > 0) { const gy = A.eyeY + er + .10; s.gem([0, gy, frontZ(0, gy) + .055 + A.fur * .15], .045 + state.gem * .035); }
      dress(s, A, g, frontZ);
      hard = upload(s.V, s.T, [3, 3, 4, 2], hard);
    }

    /* Festival clothes and things around the monster. */
    function dress(s, A, g, frontZ) {
      const top = A.headY + A.head * .93, k = A.head / .6, ring = (y, r, n = 28) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r]), floor = -1.02, red = [.62, .03, .03], white = [.92, .90, .86];
      const make = {
        party() { s.tube([0, .25, .5, .75, 1].map((t) => [t * .05, top - .05 + t * .52 * k, -t * .03]), (t) => .20 * k * (1 - t) + .004, [.05, .05, .07], 0, 5, 24); s.ball([.05, top + .49 * k, -.03], [.055, .055, .055], [1, .62, .10], 4, 10); },
        santa() { s.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [t * t * .42 * k, top - .08 + Math.sin(t * 2.5) * .40 * k, .02]; }), (t) => .34 * k * Math.pow(1 - t, .7) + .03, red, 0, 1, 24); s.tube(ring(top - .06, .335 * k), () => .070 * k, white, 0, 1, 10); s.ball([.43 * k, top - .08 + Math.sin(2.5) * .40 * k, .02], [.085, .085, .085], white, 1, 12); },
        witch() { s.ball([0, top - .03, 0], [.52 * k, .025, .46 * k], [.045, .03, .07], 1, 20); s.tube([0, .2, .4, .6, .8, 1].map((t) => [t * t * .16, top - .03 + t * .62 * k, -t * .05]), (t) => .27 * k * (1 - t) + .004, [.045, .03, .07], 0, 1, 24); s.tube(ring(top + .03, .262 * k), () => .026, [1, .45, .04], 0, 1, 8); },
        lamps() { for (const [x, z] of [[-1.05, .35], [-.72, .80], [.72, .80], [1.05, .35], [-.30, 1.0], [.30, 1.0]]) { s.ball([x, floor + .05, z], [.105, .055, .105], [.42, .13, .04], 1, 12); s.ball([x, floor + .10, z], [.075, .012, .075], [.9, .45, .08], 4, 8); s.ball([x, floor + .17, z], [.022, .062, .022], [1, .62, .16], 4, 10); } },
        lanterns() { for (const [x, y] of [[-1.14, .72], [1.14, .92]]) { s.tube([[x, 2.4, -.3], [x, y + .2, -.3]], () => .006, [.4, .28, .1], 0, 1, 5); for (const t of [.17, -.17]) s.ball([x, y + t, -.3], [.085, .025, .085], [.75, .45, .10], 1, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.tube([[x + Math.cos(a) * .10, y + .16, -.3 + Math.sin(a) * .10], [x + Math.cos(a) * .125, y, -.3 + Math.sin(a) * .125], [x + Math.cos(a) * .10, y - .16, -.3 + Math.sin(a) * .10]], () => .011, [.75, .45, .10], 0, 1, 6); } s.ball([x, y, -.3], [.095, .15, .095], [1, .66, .25], 4, 12); } },
        redlanterns() { for (const [x, y] of [[-1.14, .72], [1.14, .92]]) { s.tube([[x, 2.4, -.3], [x, y + .2, -.3]], () => .006, [.4, .28, .1], 0, 1, 5); s.ball([x, y, -.3], [.19, .15, .19], [.85, .06, .03], 4, 18); for (const t of [.15, -.15]) s.ball([x, y + t, -.3], [.075, .022, .075], [.9, .55, .10], 1, 12); s.tube([[x, y - .16, -.3], [x, y - .38, -.3]], (t) => .012 + t * .016, [.9, .5, .08], 0, 1, 8); } },
        moon() { s.ball([-1.05, 1.12, -1.6], [.34, .34, .34], [.95, .82, .52], 4, 28); },
        candles() { for (let i = -4; i <= 4; i++) { const x = i * .17, h = i ? .17 : .25; s.tube([[x, floor, 1.02], [x, floor + h, 1.02]], () => .023, [.80, .78, .72], 0, 1, 10); s.ball([x, floor + h + .055, 1.02], [.017, .045, .017], [1, .66, .22], 4, 8); } s.box([0, floor + .012, 1.02], [.80, .018, .05], [.55, .33, .08], 1); },
        eggs() { [[-.80, .55, [.75, .20, .28]], [-1.0, .30, [.95, .62, .10]], [.80, .55, [.12, .45, .62]], [1.02, .32, [.42, .62, .18]], [.62, .85, [.62, .32, .68]]].forEach(([x, z, c]) => s.ball([x, floor + .10, z], [.085, .115, .085], c, 1, 16)); },
        garland() { const y0 = A.headY - A.head * .78; for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, dx = Math.sin(a), dz = Math.cos(a), y = y0 - .20 * Math.max(0, dz); let r = 1.4; for (let q = 0; q < 50; q++) { const d = g.f(dx * r, y, dz * r); if (d < .002) break; r -= d * .8; } r += A.fur * .55; s.ball([dx * r, y, dz * r], [.062, .062, .062], i % 3 ? [1, .42, .02] : [1, .72, .05], 1, 8); } }
      };
      for (const p of state.wear) if (make[p]) make[p]();
    }

    /* ---------- one frame ---------- */
    function draw(w, h, time, close) {
      const asp = w / h, egg = state.stage === 0, cy = close ? geo.A.eyeY * geo.A.scale - .06 : (egg ? -.16 : LIFT), dist = close ? 3.7 : FAR, VP = camera(asp, dist, cy), cam = [0, cy, dist];
      gl.clearColor(0, 0, 0, opts.clear ? 0 : 1); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.CULL_FACE);
      gl.depthMask(false); gl.disable(gl.DEPTH_TEST); if (!opts.clear) { use(prog.back, { aspect: asp, flash: fx.flash, glowC: D.tip.map((v, i) => mix(v, [.9, .5, .12][i], .6) * (1 - cur.sick * .6)) }); gl.bindVertexArray(buf.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const sz = egg ? .62 : (geo.A.belly + .36) * geo.A.scale; if (!held) use(prog.shadow, { VP, size: [sz * 1.25, sz * .8] }); gl.bindVertexArray(buf.quad.vao); if (!held) gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      const br = breath === null ? Math.sin(time * 1.9 * 1) * .5 : breath * 1.9 - .5, pose = { VP, look: [look[0], look[1] + cur.nod], time: opts.still ? 0 : time, breath: br, armUp: cur.arm + (cur.arm > .2 ? Math.sin(time * 7) * .07 : 0), squash: 1 + fx.bounce, neck: geo.A.headY - .22, lean: Math.sin(time * .6) * .03 + (held ? Math.sin(time * 9) * .05 : 0) + (act.mood === 'love' ? Math.sin(time * 5) * .06 : 0), scale: geo.A.scale, sh: geo.g.sh, cam };
      if (egg) { const a = fx.wob * Math.sin(time * 30) * .10, s = Math.sin(a), c = Math.cos(a), k = .80 * (1 + fx.bounce), kx = .80 / Math.sqrt(1 + fx.bounce); use(prog.hard, { ...pose, posed: 0, M: [kx * c, kx * s, 0, 0, -k * s, k * c, 0, 0, 0, 0, kx, 0, s * .8, -1.045 + k * c, 0, 1], cMain: D.main, cTip: D.tip, crack: fx.crack, fade: 1, gem: 0, dull: 0 }); gl.bindVertexArray(buf.egg.vao); gl.drawElements(gl.TRIANGLES, buf.egg.n, gl.UNSIGNED_INT, 0); }
      else {
        const e = geo.eye, lid = clamp(Math.max(cur.lid, blink), 0, 1), red = clamp((1 - state.eyes) * 1.15, 0, 1), gaze = [clamp(look[2] - look[0] * .4, -.42, .42), clamp(look[3] - look[1] * .4, -.34, .34)];
        gl.bindVertexArray(buf.eye.vao); for (const side of [1, -1]) for (const pass of [0, 1]) { use(prog.eye, { ...pose, pos: [e[0] * side, e[1], e[2]], rad: e[3] * (pass ? 1.10 : 1), side, iris: D.iris, skin: D.belly.map((v, i) => mix(v * .5, D.main[i] * .9, .6)), gaze, lid, low: cur.low, red, lidPass: pass, brow: cur.brow, pupil: cur.pupil, glow: cur.glow }); gl.drawElements(gl.TRIANGLES, buf.eye.n, gl.UNSIGNED_INT, 0); }
        use(prog.hard, { ...pose, posed: 1, M: VP, gem: state.gem, dull: 1 - Math.min(1, .35 + state.horns), fade: 1, cMain: D.main, cTip: D.tip, crack: 0 }); gl.bindVertexArray(hard.vao); gl.drawElements(gl.TRIANGLES, hard.n, gl.UNSIGNED_INT, 0);
        if (!opts.clear) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); const chew = fx.chew > 0 ? Math.abs(Math.sin(time * 11)) * .35 : 0;
        use(prog.fur, { ...pose, shells, cut: opts.clear ? 1 : 0, fur: geo.A.fur * mix(.80, 1.08, state.coat), messy: clamp((1 - state.coat) * 1.1, 0, 1), gloss: mix(.15, 1, state.coat), touch: [point.tx || 0, point.ty || 0, point.on, 0], brush: [point.vx, point.vy], cMain: D.main, cBelly: D.belly, cTip: D.tip, mark: D.mark, freq: D.freq, phase: D.phase, density: 46, powder: state.wear.includes('powder') ? .9 : 0, sick: cur.sick, headY: geo.A.headY, mouth: geo.mouth, mouth2: [fx.chew > 0 ? .08 + chew : cur.open, cur.smile * .85], eyeP: [e[0], e[1], e[3]] });
        gl.bindVertexArray(body.vao); gl.drawElementsInstanced(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0, shells); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        for (const f of fx.food) { const t = f.t, u = 1 - t, m = geo.mouth, end = [0, (m[1] + 1.02) * geo.A.scale - 1.02, .75 * geo.A.scale], a = [f.x, -.9, 1.5], b = [f.x * .8, 1.15, 1.7], p = [0, 1, 2].map((i) => u * u * a[i] + 2 * u * t * b[i] + t * t * end[i]), k = mix(1.15, .55, t), r = t * 7 * Math.sign(f.x || 1), c = Math.cos(r) * k, s = Math.sin(r) * k; use(prog.hard, { ...pose, posed: 0, M: [c, s, 0, 0, -s, c, 0, 0, 0, 0, k, 0, ...p, 1], fade: 1, gem: 0, dull: 0, crack: 0 }); gl.bindVertexArray(buf[f.good ? 'good' : 'bad'].vao); if (t > 0) gl.drawElements(gl.TRIANGLES, buf.good.n, gl.UNSIGNED_INT, 0); }
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); if (!opts.clear || fx.burst >= 0) use(prog.dust, { VP, time, dpr: h / 300, burst: fx.burst }); gl.bindVertexArray(buf.dust.vao); if (!opts.clear || fx.burst >= 0) gl.drawArrays(gl.POINTS, 0, 70); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    }
    function step(dt, time) {
      const target = MOODS[held ? 'held' : act.mood && time < act.until ? act.mood : state.mood] || MOODS.happy, k = 1 - Math.exp(-dt * 7); if (act.mood && time >= act.until) act.mood = null; for (const n in cur) cur[n] += (target[n] - cur[n]) * k;
      if (time > blinkAt) { blink = 1 - Math.abs((time - blinkAt) / .085 - 1); if (blink < 0) { blink = 0; blinkAt = time + 1.6 + Math.random() * 4; } }
      const asleep = state.mood === 'sleep' || state.mood === 'calm'; if (time > idleAt) { idle = Math.random() < .45 ? [0, 0] : [(Math.random() - .5) * .9, (Math.random() - .5) * .4]; idleAt = time + 1.2 + Math.random() * 3; }
      const f = fx.food[0], seen = time - point.seen < 2.5, gx = asleep ? 0 : f ? f.x * (1 - f.t) : seen ? point.x : idle[0], gy = asleep ? 0 : f ? mix(-.6, .5, Math.sin(Math.min(1, f.t) * Math.PI)) * .6 : seen ? point.y : idle[1];
      look[0] += (clamp(gx, -1, 1) * .42 - look[0]) * (1 - Math.exp(-dt * 4)); look[1] += (clamp(gy, -1, 1) * .22 - look[1]) * (1 - Math.exp(-dt * 4)); look[2] += (clamp(gx, -1, 1) * .5 - look[2]) * (1 - Math.exp(-dt * 14)); look[3] += (clamp(gy, -1, 1) * .4 - look[3]) * (1 - Math.exp(-dt * 14));
      fx.bv += (-fx.bounce * 190 - fx.bv * 9) * dt; fx.bounce = clamp(fx.bounce + fx.bv * dt, -.28, .28); fx.flash *= Math.exp(-dt * 3.2); fx.wob *= Math.exp(-dt * 2.6); if (fx.burst >= 0) { fx.burst += dt / 1.5; if (fx.burst >= 1) fx.burst = -1; } fx.chew = Math.max(0, fx.chew - dt);
      point.vx *= Math.exp(-dt * 5); point.vy *= Math.exp(-dt * 5); point.on *= Math.exp(-dt * (time - point.seen < .3 ? .2 : 3));
      for (const q of fx.food) { q.t += dt / .75; if (q.t > .45 && q.t < 1) { cur.open += (.95 - cur.open) * Math.min(1, dt * 16); cur.smile += (.3 - cur.smile) * Math.min(1, dt * 16); } if (q.t >= 1 && !q.done) { q.done = true; fx.chew = q.good ? .7 : .35; act.mood = q.good ? 'love' : 'yuck'; act.until = time + (q.good ? 1.1 : 1.6); fx.bv += q.good ? 1.6 : -1.1; q.end && q.end(); } } fx.food = fx.food.filter((q) => !q.done);
    }
    function frame(now) {
      raf = 0; if (paused || lost || !state || (lazy && now > until && !fx.food.length)) return; raf = requestAnimationFrame(frame); const dt = (now - last) / 1000; if (dt < minGap || now < rest) return; last = now; const time = (now - t0) / 1000; step(Math.min(dt, .06), time);
      /* A slow computer gets fewer fur layers and pixels instead of a slow page. */
      slow = slow * .95 + (dt > .3 ? .5 : dt > .12 ? .2 : dt > .05 ? .05 : 0); if (slow > .6 && (shells > 9 || dprCap > .5)) { if (dprCap > 1) dprCap = 1; else if (shells > 12) shells = Math.max(12, Math.round(shells * .6)); else if (dprCap > .5) dprCap -= .25; else shells = 9; slow = 0; }
      const w0 = performance.now(); size(); draw(canvas.width, canvas.height, time); if (dt > .1) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const cost = performance.now() - w0; if (cost > 110 && dprCap > .5) { dprCap = .5; shells = 10; slow = 0; } rest = performance.now() + Math.min(600, cost * 1.5); last = performance.now() - 20; } // waits, so clicks and typing always come first
    }
    function size() { const r = Math.min(dprCap, root.devicePixelRatio || 1) * (opts.clear && dprCap >= 1 ? (root.devicePixelRatio > 1.4 ? 1.3 : 1.9) : 1), w = Math.max(1, Math.round(canvas.clientWidth * r)), h = Math.max(1, Math.round(canvas.clientHeight * r)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
    const play = (sec) => { until = Math.max(until, performance.now() + (sec > 0 ? sec : 1.2) * 1000); if (!raf && !paused && !lost && state) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    /* From the canvas (-1 to 1) to the body. */
    const place = (x, y, a) => { const k = a < 1 ? HALF / a : HALF, s = geo.A.scale; return [x * a * k / s, (y * k + LIFT + 1.02) / s - 1.02]; };
    const clock = () => (performance.now() - t0) / 1000;
    setup();
    return {
      dna: () => D, busy: () => fx.food.length > 0,
      set(s) { const o = state; state = { stage: 1, seed: 1, horns: .6, claws: .6, eyes: 1, belly: 0, coat: 1, gem: 0, mood: 'happy', wear: [], ...s }; const same = (k) => o && o[k] === state[k]; if (!body || !same('stage') || !same('seed') || !same('belly')) build(true); else if (!same('horns') || !same('claws') || !same('gem') || String(o.wear) !== String(state.wear)) build(false); play(); },
      /* x and y from -1 to 1 across the canvas */
      point(x, y, dx, dy) { point.x = x; point.y = y; point.seen = clock(); const h = canvas.clientHeight || 1, a = canvas.clientWidth / h; [point.tx, point.ty] = place(x, y, a); point.vx = clamp(point.vx + dx * 9, -1.3, 1.3); point.vy = clamp(point.vy + dy * 9, -1.3, 1.3); point.on = Math.min(1, point.on + .25); },
      /* Look towards something outside the canvas. */
      watch(x, y) { point.x = x; point.y = y; point.seen = clock(); },
      spot(x, y) { const [px, py] = place(x, y, canvas.clientWidth / (canvas.clientHeight || 1)), e = geo.eye, m = geo.mouth[1]; return Math.abs(px) < .13 && py < e[1] - e[3] * .4 && py > m + .03 ? 'nose' : Math.abs(px) < .5 && py < m - .12 && py > -.85 ? 'belly' : 'pet'; },
      act(mood, sec) { act.mood = mood; act.until = clock() + (sec || 1.4); if (mood === 'love') fx.bv += 1.2; play(); },
      feed(good, x, end) { fx.food.push({ good, x, t: 0, end }); play(); },
      crack(v) { fx.crack = v; fx.wob = 1; fx.bv += .8; play(); }, hatch() { fx.flash = .75; fx.burst = 0.001; fx.crack = 0; fx.bounce = -.25; fx.bv = 4; act.mood = 'radiant'; act.until = clock() + 2.6; play(3); }, grow() { fx.flash = .28; fx.burst = .001; fx.bv = 4; act.mood = 'radiant'; act.until = clock() + 2.6; play(3); },
      hold(v) { held = v; fx.bv += v ? 2.2 : -3.2; if (!v) fx.bounce = -.12; play(); }, rate(f) { minGap = Math.max(1 / f - .006, lazy ? .12 : 0); },
      gone() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; const x = gl.getExtension('WEBGL_lose_context'); lost = true; if (x) x.loseContext(); },
      breathe(v) { breath = v; play(); }, resting: () => lazy, pause(v) { paused = v; if (!v) play(); }, still(v) { opts.still = v; },
      /* A picture of the monster now, as a 2D canvas. */
      picture(w, h, extra) {
        const keep = { ...cur }, kb = blink, kl = [...look], ks = shells, st = state, kf = { ...fx, food: fx.food }, ka = act.mood; if (extra && extra.mood) { Object.assign(cur, MOODS[extra.mood]); state = { ...state, mood: extra.mood }; } act.mood = null; blink = 0; look.fill(0); const lite = dprCap <= .5; shells = lite ? 14 : 34; Object.assign(fx, { bounce: 0, flash: 0, burst: -1, chew: 0, food: [] });
        const cw = canvas.width, ch = canvas.height, big = Math.max(1, Math.ceil((lite ? 96 : 256) / Math.min(w, h))); canvas.width = w * big; canvas.height = h * big; draw(canvas.width, canvas.height, 1.2, extra && extra.close); const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, 0, 0, w, h);
        canvas.width = cw; canvas.height = ch; Object.assign(cur, keep); blink = kb; look.splice(0, 4, ...kl); shells = ks; state = st; Object.assign(fx, kf); act.mood = ka; draw(cw, ch, clock()); return out;
      }
    };
  }
  root.Monster = { create, dna, MOODS: Object.keys(MOODS) };
  if (typeof module === 'object' && module.exports) module.exports = root.Monster;
})(typeof self !== 'undefined' ? self : this);
