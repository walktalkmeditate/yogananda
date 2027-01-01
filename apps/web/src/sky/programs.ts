import { type Card, type Program, programOf } from "./gl.ts";
import { REACH } from "./person.ts";
import { HEART_TO_STAR, LENS } from "./worlds.ts";

/* What all of them know: how the sky is turned, how far the eye is from its middle, and the window in halves of its narrower side. */
const HEAD = `#version 300 es
precision highp float;
uniform mat3 uTurn;
uniform float uFar, uTime, uPx, uShown;
uniform vec2 uView, uHalf;
const float LENS = ${LENS.toFixed(2)};
float sq(float x) { return x * x; }
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + vec2(17, 9.2);
    a *= .5;
  }
  return v;
}
`;
const PLACED = `
vec4 placed(vec3 p, out float deep) {
  vec3 q = uTurn * p;
  deep = uFar - q.z;
  return vec4(LENS * q.xy / uView, 0., deep);
}
`;
/** Something laid over the whole window. \`uUnit\` is how much of the world one of its points is. */
const EVERYWHERE = `
layout(location = 0) in vec2 aAt;
void main() { gl_Position = vec4(aAt, 0, 1); }`;

const OUTLINE = `
uniform sampler2D uOutline;
float outline(vec2 p) {
  /* The chest widens with the breath. */
  p.x /= 1. + .012 * sin(uTime * .5712) * smoothstep(.5, 0., abs(p.y - .1));
  vec2 uv = p / ${(2 * REACH).toFixed(1)} + .5;
  return texture(uOutline, clamp(uv, .002, .998)).r + length(max(abs(p) - ${(REACH * 0.99).toFixed(2)}, 0.));
}
`;

const SOURCES = {
  /* Each galaxy is a small smudge of light that lies some way. \`uHalo\` draws only the glow around the largest, and \`uClip\` keeps them within whoever sits. */
  galaxies: [
    `
layout(location = 0) in vec3 aAt;
layout(location = 1) in float aBright;
uniform float uSize, uHalo, uMost;
out float vBright;
out vec3 vTint;
out vec2 vLies;
void main() {
  float deep;
  gl_Position = placed(aAt, deep);
  float own = fract(sin(dot(aAt, vec3(91.7, 37.3, 53.1))) * 4375.5);
  float wide = aBright * uSize * LENS * uPx / max(deep, .0005);
  float least = uHalo > 0. ? 6. : 1.5;
  float fine = min(1., sq(wide / least));
  wide = clamp(wide, least, uHalo > 0. ? 120. : uMost);
  gl_PointSize = wide * (uHalo > 0. ? 1. : 2.2);
  float twinkles = .86 + .14 * sin(uTime * (.5 + own) + own * 60.);
  vBright = fine * twinkles * smoothstep(0., .012, deep);
  vTint = mix(vec3(1., .66, .33), vec3(1., .93, .82), own * own);
  vLies = vec2(own * 6.28, wide > 5. ? mix(.28, 1., fract(own * 17.)) : 1.);
}`,
    `
in float vBright;
in vec3 vTint;
in vec2 vLies;
uniform float uHalo, uClip, uUnit;
${OUTLINE}
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  p = mat2(cos(vLies.x), -sin(vLies.x), sin(vLies.x), cos(vLies.x)) * p;
  p.y /= vLies.y;
  float r = dot(p, p);
  if (r > 1.) discard;
  float light = uHalo > 0. ? exp(-r * 4.5) * uHalo : 1.5 * exp(-r * 26.) + .34 * exp(-r * 5.) * (1. - r);
  if (uClip > 0.) light *= mix(1., smoothstep(.012, -.03, outline((gl_FragCoord.xy - uHalf) * uUnit)), uClip);
  o = vec4(vTint * light * vBright * uShown, 0.);
}`,
  ],

  /* A ribbon of light that goes round the middle. \`aAt\` has how far out it is, how far round, its side and how far along it this is; \`aHow\` has its width, which sitting it is, what kind, and how high it lies. */
  arcs: [
    `
layout(location = 0) in vec4 aAt;
layout(location = 1) in vec4 aInk;
layout(location = 2) in vec4 aHow;
uniform float uChosen, uNow, uSings, uTurned, uWhole, uFresh, uScale;
uniform vec3 uPlace;
out vec3 vInk;
out float vSide, vLong;
void main() {
  float turn = aAt.y + uTurned;
  vec2 way = vec2(sin(turn), cos(turn));
  float lifted = aHow.w + .035 * sin(aAt.y * 2. + aAt.x * 3.) * aAt.x;
  float deep;
  placed(vec3(way * aAt.x, lifted) * uScale + uPlace, deep);
  /* The stars that turned while somebody sat shine with that sitting, though less. */
  float isOwn = step(abs(aHow.y - uChosen), .25), isSat = step(.5, aHow.z);
  float isOne = isOwn * mix(.3, 1., isSat);
  /* Never thinner than a point of the screen. What is, is fainter instead. */
  float size = aHow.x * (1. + 1.1 * isOwn * isSat);
  float point = max(deep, .0001) / (LENS * uPx) * (1.15 + .9 * isOwn * isSat) / uScale;
  float wide = max(size * .5, point);
  gl_Position = placed(vec3(way * (aAt.x + aAt.z * wide), lifted) * uScale + uPlace, deep);
  float strong = aInk.a * min(1., (size * .5 + point * .55) / wide);
  float isSung = uSings * exp(-max(0., uNow - aHow.y) * .75) * step(aHow.y, uNow + .01) * isSat;
  float gold = max(min(1., isSung), uFresh * step(1.5, aHow.z));
  vec3 ink = mix(aInk.rgb, vec3(1., .74, .32), max(gold, isOne));
  strong += gold * 1.5;
  /* While one is chosen the others step back, and while a year is sung, what is still to come waits in the dark. */
  strong = mix(strong * mix(1., .42, step(0., uChosen)), 1.5, isOne);
  strong *= mix(1., mix(.34, 1., smoothstep(uNow + .5, uNow - .5, aHow.y)), uSings);
  strong *= smoothstep(uWhole, uWhole - .03, aAt.x);
  vInk = ink * strong;
  vSide = aAt.z;
  vLong = aAt.w;
}`,
    `
in vec3 vInk;
in float vSide, vLong;
void main() {
  float ends = smoothstep(0., .1, vLong) * smoothstep(1., .985, vLong);
  o = vec4(vInk * (1. - vSide * vSide) * (.55 + .45 * vLong) * ends * uShown, 0.);
}`,
  ],

  /* Single lights, some with rays. Those that belong to a year go round with it. */
  lights: [
    `
layout(location = 0) in vec4 aAt;
layout(location = 1) in vec4 aInk;
layout(location = 2) in vec2 aHow;
uniform float uTurned, uScale;
uniform vec3 uPlace;
out vec4 vInk;
out float vRays;
void main() {
  float c = cos(uTurned), s = sin(uTurned), deep;
  vec3 p = aHow.y > 0. ? vec3(aAt.x * c + aAt.y * s, aAt.y * c - aAt.x * s, aAt.z) : aAt.xyz;
  gl_Position = placed(p * uScale + uPlace, deep);
  gl_PointSize = clamp(aAt.w * uScale * LENS * uPx / max(deep, .0005), aHow.x > 0. ? 14. : 3., 260.);
  vInk = aInk;
  vRays = aHow.x;
}`,
    `
in vec4 vInk;
in float vRays;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float r = length(p);
  float light = 1.1 * exp(-r * r * 46.) + .3 * exp(-r * 6.);
  light += vRays * (exp(-abs(p.x) * 42.) * exp(-abs(p.y) * 4.) + exp(-abs(p.y) * 42.) * exp(-abs(p.x) * 4.));
  o = vec4(vInk.rgb * light * smoothstep(1., .55, r) * vInk.a * uShown, 0.);
}`,
  ],

  /* The light that has gathered where somebody sat often. */
  mist: [
    `
layout(location = 0) in vec2 aAt;
uniform float uHigh, uTurned, uScale;
uniform vec3 uPlace;
out vec2 vAt;
void main() {
  vAt = aAt * 1.3;
  float c = cos(uTurned), s = sin(uTurned), deep;
  gl_Position = placed(vec3(vAt.x * c + vAt.y * s, vAt.y * c - vAt.x * s, uHigh) * uScale + uPlace, deep);
}`,
    `
in vec2 vAt;
uniform sampler2D uMist;
uniform float uHigh, uWhole;
void main() {
  vec3 light = texture(uMist, vec2(vAt.x, -vAt.y) / 2.6 + .5).rgb;
  float r = length(vAt);
  vec2 q = vAt * 2.6 + uHigh * 30.;
  q += 1.5 * vec2(cloud(q + uTime * .008), cloud(q + 7.3 - uTime * .006));
  float body = smoothstep(.24, .82, cloud(q * 1.5)), dark = smoothstep(.55, .3, cloud(q * 2.3 + 11.));
  o = vec4(light * (.2 + 1.35 * body) * (1. - .55 * dark) * uShown * smoothstep(1.28, 1., r) * smoothstep(uWhole + .05, uWhole - .15, r), 0.);
}`,
  ],

  /* Whoever holds the galaxies, and the star that they are from farther away. */
  person: [
    EVERYWHERE,
    `
uniform float uUnit, uSeen, uHeart, uWhite, uStar;
uniform sampler2D uFolds;
${OUTLINE}
float starAt(vec2 p, float size) {
  const vec2 a = vec2(.809016994, -.587785252), b = vec2(-.809016994, -.587785252);
  p.x = abs(p.x);
  p -= 2. * max(dot(a, p), 0.) * a;
  p -= 2. * max(dot(b, p), 0.) * b;
  p.x = abs(p.x);
  p.y -= size;
  vec2 e = .46 * vec2(.587785252, .809016994) - vec2(0, 1);
  float along = clamp(dot(p, e) / dot(e, e), 0., size);
  return length(p - e * along) * sign(p.y * e.x - p.x * e.y);
}
/* The places along the spine where light gathers, but for the heart. */
const float CENTERS[5] = float[5](-.72, -.52, -.27, .55, .9);
void main() {
  vec2 p = (gl_FragCoord.xy - uHalf) * uUnit;
  float s = outline(p), t = starAt(p, ${HEART_TO_STAR.toFixed(2)}), soft = max(uUnit * 1.4, .002);
  float inside = smoothstep(soft, -soft, s), inStar = smoothstep(soft, -soft, t);
  float dark = 1. - max(uWhite, uStar), breath = .85 + .15 * sin(uTime * .5712);
  float away = max(s, 0.), r = length(p);
  vec3 c = vec3(0.);

  /* "There I could see a mellow radiance, ever-undiminished." The light lies around them in sheets, like a flame that is seen through. */
  float veil = smoothstep(.38, .85, cloud(vec2(atan(p.x, p.y + .1) * 2.6 + .5 * sin(r * 2. - uTime * .05), r * 1.3 - uTime * .045)));
  float around = (.62 * exp(-away * 15.) + .24 * exp(-away * 4.2) + .3 * veil * exp(-away * 2.4)) * (1. - inside);
  float rim = exp(-abs(s) / (soft * 1.3 + .0045)), edge = exp(s * 9.) * inside;
  c += mix(vec3(1., .5, .16), vec3(1., .82, .5), exp(-away * 9.)) * around * breath * dark;
  c += vec3(1., .86, .6) * (rim * .85 * (1. - uStar) + edge * .16 * dark);

  float fold = texture(uFolds, clamp(vec2(p.x, -p.y) / ${(2 * REACH).toFixed(1)} + .5, .002, .998)).r;
  float fog = cloud(p * 2.4 + vec2(uTime * .01, 4.)) * cloud(p * 5. - 3.);
  c += (vec3(1., .74, .42) * fold * .34 + vec3(.42, .22, .1) * fog * .55) * inside * dark;
  c += vec3(1., .75, .42) * exp(-sq(p.x / .007)) * smoothstep(-.8, -.66, p.y) * smoothstep(.98, .8, p.y) * .09 * dark;
  for (int i = 0; i < 5; i++) {
    float off = length(p - vec2(0., CENTERS[i]));
    c += vec3(1., .78, .45) * (.34 * exp(-sq(off / .013)) + .07 * exp(-off * 26.)) * dark;
  }
  c *= uSeen;

  /* The light in the heart is as large as it looks from anywhere. */
  vec2 w = p / (uUnit * uPx);
  float h = length(w);
  float heart = exp(-sq(h / .011)) * 1.5 + .36 * exp(-h * 24.) + .5 * (exp(-abs(w.x) * 340.) * exp(-abs(w.y) * 17.) + exp(-abs(w.y) * 340.) * exp(-abs(w.x) * 17.));
  c += vec3(1., .9, .72) * heart * uHeart * (.88 + .12 * sin(uTime * 1.15));

  /* From farther away they are all white light, and from farther still a star. */
  float white = mix(inside * uWhite, inStar, uStar) * uSeen, turns = 4. * uStar * (1. - uStar);
  c = mix(c, vec3(1., .995, .98), white);
  float glow = exp(-mix(away, max(t, 0.), uStar) * 3.4) * .55 + .9 * turns * exp(-r * 1.6);
  c += vec3(.7, .82, 1.) * glow * uWhite * (1. + .8 * turns) * (1. - white) * uSeen;
  o = vec4(max(c, 0.) * uShown, white * uShown);
}`,
  ],

  /* "The opal-blue spiritual eye, ringed in gold and centered with a white pentagonal star." Chapter 31. The one blue thing here. */
  eye: [
    EVERYWHERE,
    `
uniform float uUnit, uBlue;
void main() {
  vec2 p = (gl_FragCoord.xy - uHalf) * uUnit;
  float r = length(p);
  if (r > 5.) discard;
  float ring = exp(-sq((r - 1.) / (.05 + uUnit * 1.2)));
  vec3 c = mix(vec3(1., .5, .15), vec3(1., .84, .5), ring) * (ring * 1.1 + .3 * exp(-abs(r - 1.) * 6.5));
  c += vec3(.5, .13, .02) * .3 * exp(-max(0., r - 1.) * 1.9) * step(1., r) * smoothstep(5., 3., r);
  float turn = 1.6 / (r + .45) + uTime * .04;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
  float opal = smoothstep(.42, .78, cloud(q * 2.4 + vec2(uTime * .02, 5.)));
  vec3 blue = mix(vec3(.12, .25, .74), vec3(.012, .035, .2), smoothstep(.05, 1., r));
  blue += vec3(.15, .32, .5) * opal * (1. - .55 * r) * (.7 + .5 * cloud(q * 7. + 3.));
  c += blue * smoothstep(1., .93, r) * uBlue;
  o = vec4(max(c, 0.) * uShown, smoothstep(1.08, .98, r) * uShown);
}`,
  ],

  /* Brings light that was added up beyond white back to what a screen can show, with a glow around what is brightest. */
  whole: [
    EVERYWHERE,
    `
uniform sampler2D uLight;
uniform vec2 uSheet;
vec3 around(vec2 uv, float lod) {
  vec2 d = exp2(lod) * .5 / uSheet;
  return .25 * (textureLod(uLight, uv + d, lod).rgb + textureLod(uLight, uv - d, lod).rgb + textureLod(uLight, uv + vec2(d.x, -d.y), lod).rgb + textureLod(uLight, uv + vec2(-d.x, d.y), lod).rgb);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSheet;
  vec3 c = texture(uLight, uv).rgb;
  c += .05 * around(uv, 2.) + .045 * around(uv, 3.) + .04 * around(uv, 4.) + .035 * around(uv, 5.) + .025 * around(uv, 6.);
  c *= 1.28;
  float top = max(c.r, max(c.g, c.b));
  float shown = top < .78 ? top : .78 + .22 * (1. - exp(-(top - .78) / .22));
  c = mix(c * shown / max(top, 1e-4), vec3(shown), .7 * smoothstep(1.15, 3.6, top));
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255.;
  o = vec4(c, 1.);
}`,
  ],
} as const;

export type Programs = Record<keyof typeof SOURCES, Program>;
export const programsOn = (gl: Card): Programs =>
  Object.fromEntries(Object.entries(SOURCES).map(([name, [vertex, fragment]]) => [name, programOf(gl, HEAD + PLACED + vertex, `${HEAD}out vec4 o;\n${fragment}`)])) as Programs;
