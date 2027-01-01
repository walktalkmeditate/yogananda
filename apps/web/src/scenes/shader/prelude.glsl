precision highp float;

uniform vec2 uSize;
uniform float uTime;
uniform float uUnit;
uniform float uHorizon;
uniform float uLedge;
uniform vec4 uPicture;
uniform vec2 uFlame;
uniform float uFlameSize;

/* The air in the window, as a small picture of which way it blows, and how this canvas's pixels lie on it. */
uniform sampler2D uAir;
uniform vec4 uAirAt;

/* Where a hand has touched the water: its place in the scene, how long ago in seconds, and how hard. */
uniform vec4 uTouches[TOUCHES];

/* Where the lamp meets the ledge, and how far it swings if it hangs over it. */
uniform vec2 uStand;
uniform float uSwing;

/* How still the air has become around someone who sits still, 0 to 1. */
uniform float uCalm;

/* The lamp's own flame: how far it leans, and how tall it stands. */
uniform vec2 uBody;
uniform vec2 uCarriedBody;
uniform float uBeat;
/* How much light it gives, about 1, and a wisp on its way up from its tip, 0 to 1. */
uniform vec2 uLife;

/* How far this altar's own lamp has been lit, and the flame on its way to the next one. */
uniform float uLit;
uniform vec4 uCarried;
uniform float uAway;

uniform float uSun;
uniform float uDay;
uniform float uStars;
uniform float uMist;
uniform float uLamps;
/* The moon: how far through its month, and where it is and how large. */
uniform float uMoon;
uniform vec4 uMoonAt;
uniform float uFeast;

/* 0 behind a picture. On the last altar, how far the light has formed in its dark glass. */
uniform float uGlass;

uniform float uWidth;

/* The lamps this visitor has set: where, how large, and how far each has come to rest, 0 where there is none. */
uniform vec4 uOffered[OFFERED];
/* How many seconds ago each was let go, in x. */
uniform vec4 uOfferedAge[OFFERED];
/* The flame in the visitor's hand: where in the scene, how large, and whether there is one. */
uniform vec4 uHand;

const vec3 SILVER = vec3(1.0, 0.985, 0.955);
const vec3 FLAME = vec3(1.0, 0.56, 0.17);
const vec3 EMBER = vec3(0.95, 0.30, 0.05);
const vec3 CORE = vec3(1.0, 0.90, 0.62);

/* pow() is undefined for a negative base, so squares go through here. */
float sq(float x) {
  return x * x;
}

/* Which way the air blows at a pixel, in window heights a second. */
vec2 airAt(vec2 px) {
  vec2 e = (texture2D(uAir, px * uAirAt.xy + uAirAt.zw).rg - 0.50196) * 1.9922;
  return sign(e) * e * e * 3.0;
}

vec2 pixelOf(vec2 q) {
  return vec2(uSize.x - (uWidth - q.x) * uUnit, q.y * uUnit + uHorizon);
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y);
}

float cloud(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.0, 9.2);
    a *= 0.5;
  }
  return v;
}

/* 1 while the sun is near the horizon, 0 by day and by night. */
float lowSun() {
  return 1.0 - smoothstep(0.0, 0.55, abs(uSun));
}

float moonlight() {
  return uStars * sin(3.14159 * uMoon);
}

vec3 warm(float amount) {
  return mix(EMBER, FLAME, clamp(amount * 1.4, 0.0, 1.0)) * amount;
}

/*
 * Scene space: x runs 0 to uWidth, ending at the right edge. y runs down from the horizon.
 * The sky brightens around sunX when the sun is low.
 */
float clearSky(vec2 q, float sunX) {
  float up = clamp(-q.y / 0.95, 0.0, 1.0);
  float low = mix(0.075, 0.95, pow(uDay, 0.8));
  float high = mix(0.012, 0.5, uDay);
  float v = mix(low, high, pow(up, 0.7));
  return v + lowSun() * 0.46 * exp(-up * 3.4) * exp(-sq((q.x - sunX) * 0.72));
}

float cloudySky(vec2 q, float sunX, float cover) {
  float up = clamp(-q.y / 0.95, 0.0, 1.0);
  float drift = cloud(vec2(q.x * 1.3 - uTime * 0.006, q.y * 4.2 + 3.0));
  float bank = smoothstep(0.4, 0.8, drift + cover) * smoothstep(0.0, 0.4, up + 0.1);
  return clearSky(q, sunX) + bank * mix(0.018, 0.26, uDay) - (1.0 - bank) * 0.05 * uDay * up;
}

/* The sky turns around its pole, a good deal faster than the real one, and still too slowly to catch at it. */
float stars(vec2 q) {
  vec2 pole = vec2(1.1, -1.5);
  float turned = uTime * 0.0011;
  vec2 r = q - pole;
  float level = q.y;
  q = pole + vec2(cos(turned) * r.x - sin(turned) * r.y, sin(turned) * r.x + cos(turned) * r.y);
  vec2 cell = floor(q * 95.0);
  float seed = hash(cell + 3.0);
  if (seed < 0.965) return 0.0;
  vec2 at = (cell + 0.5 + 0.6 * (vec2(hash(cell + 7.0), hash(cell + 13.0)) - 0.5)) / 95.0;
  float d = length(q - at) * 95.0;
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.7 + seed * 2.0) + seed * 300.0);
  return smoothstep(0.2, 0.0, d) * twinkle * smoothstep(-0.03, -0.4, level) * (0.35 + 9.0 * (seed - 0.965));
}

/* The dark seas of the near side, as they lie seen from the northern half of the earth. */
float seas(vec2 p) {
  vec2 a = p + 0.05 * (vec2(noise(p * 5.0), noise(p * 5.0 + 7.0)) - 0.5);
  float dark = 0.95 * exp(-dot(a - vec2(-0.3, 0.48), a - vec2(-0.3, 0.48)) * 13.0);
  dark += 0.9 * exp(-dot(a - vec2(0.24, 0.43), a - vec2(0.24, 0.43)) * 26.0);
  dark += 0.95 * exp(-dot(a - vec2(0.42, 0.12), a - vec2(0.42, 0.12)) * 20.0);
  dark += 0.8 * exp(-dot(a - vec2(0.73, 0.28), a - vec2(0.73, 0.28)) * 80.0);
  dark += 0.75 * exp(-dot((a - vec2(0.66, -0.08)) * vec2(1.4, 1.0), a - vec2(0.66, -0.08)) * 32.0);
  dark += 0.7 * exp(-dot((a - vec2(-0.62, 0.12)) * vec2(1.2, 0.5), a - vec2(-0.62, 0.12)) * 10.0);
  dark += 0.7 * exp(-dot(a - vec2(-0.22, -0.3), a - vec2(-0.22, -0.3)) * 15.0);
  dark += 0.7 * exp(-dot(a - vec2(-0.56, -0.4), a - vec2(-0.56, -0.4)) * 60.0);
  return min(1.0, dark);
}

/*
 * A round body lit from one side, so its edge of night is soft. The sun is below the horizon, so the lit side
 * leans down toward it. The rest is faintly there by the earth's own light.
 */
float moon(vec2 q) {
  vec2 p = vec2(q.x - uMoonAt.x, uMoonAt.y - q.y) / uMoonAt.z;
  float d = length(p);
  float full = 0.5 - 0.5 * cos(6.28318 * uMoon);
  float halo = 0.085 * exp(-d * 0.42) * (0.25 + 0.75 * full);
  if (d > 1.05) return halo;
  float lean = uMoon < 0.5 ? -0.38 : 0.38;
  vec2 r = vec2(cos(lean) * p.x + sin(lean) * p.y, cos(lean) * p.y - sin(lean) * p.x);
  vec3 out_ = vec3(r, sqrt(max(0.0, 1.0 - dot(r, r))));
  float sun = dot(out_, vec3(sin(6.28318 * uMoon), 0.0, -cos(6.28318 * uMoon)));
  float lit = smoothstep(-0.03, 0.42, sun);
  float face = 0.93 - 0.36 * seas(p) + 0.1 * (noise(p * 13.0) - 0.5) + 0.06 * exp(-dot(p - vec2(-0.1, -0.7), p - vec2(-0.1, -0.7)) * 30.0);
  return halo * (1.0 - 0.6 * lit) + smoothstep(1.03, 0.95, d) * (face * lit * 0.96 + 0.045 * face * (1.0 - lit));
}

float heavens(vec2 q, float sunX, float cover) {
  float night = 1.0 - smoothstep(0.1, 0.4, uDay);
  return cloudySky(q, sunX, cover) + stars(q) * uStars + moon(q) * night;
}

/* A bird's two wings, drawn into a unit box. `lift` raises and lowers them. */
float bird(vec2 d, float lift) {
  if (abs(d.x) > 1.2 || abs(d.y) > 1.2) return 0.0;
  float out_ = abs(d.x);
  float arm = d.y + lift * 1.9 * out_ * (1.15 - out_) - 0.12 * out_ * out_;
  float broad = 0.15 * pow(max(0.0, 1.0 - out_), 0.55) + 0.01;
  float wings = smoothstep(broad + 0.05, broad - 0.05, abs(arm)) * smoothstep(1.0, 0.93, out_);
  float body = smoothstep(1.15, 0.85, length(vec2(d.x / 0.1, (d.y - 0.03) / 0.2)));
  return max(wings, body);
}

/*
 * A flame at the origin, one unit tall, pointing up, as a lamp of ghee burns: clear at its foot, a dim hollow around the
 * wick where nothing burns yet, then the bright body, and an edge of deeper orange that ends in nothing.
 * Waves climb it, and pinch it as they go. In still air it hardly moves, and stands taller.
 */
vec4 flame(vec2 p, float seed, float lean) {
  float restless = 1.0 - 0.93 * uCalm;
  float rise = clamp(p.y, 0.0, 1.5);
  float sway = (noise(vec2(uTime * 1.1 + seed, rise * 1.2 - uTime * 1.2)) - 0.5) * 0.44 * restless;
  float lick = (noise(vec2(seed * 5.0 + 3.0, rise * 3.4 - uTime * 3.6)) - 0.5) * 0.11 * restless;
  p.x -= (sway + lean) * rise * rise + lick * rise;
  float tip = 1.0 + 0.2 * (noise(vec2(uTime * 2.3 + seed * 3.0, 5.0)) - 0.5) * restless + uCalm * (0.1 + 0.012 * sin(uTime * 0.5712));
  float y = p.y / tip;
  if (y < 0.0 || y > 1.02) return vec4(0.0);
  float up = clamp(y, 0.0, 1.0);
  float pinch = 1.0 + 0.3 * (noise(vec2(seed * 2.0, up * 3.2 - uTime * 3.4)) - 0.5) * restless * up;
  float width = 0.37 * pow(up, 0.46) * pow(1.0 - up, 0.92) * (1.0 + 0.16 * up) * pinch;
  float deep = width - abs(p.x);
  float inside = clamp(deep / max(width, 0.02), 0.0, 1.0);

  float bright = smoothstep(0.0, 0.62, inside) * smoothstep(0.06, 0.36, up) * smoothstep(1.04, 0.62, up);
  vec3 color = mix(mix(EMBER, FLAME, smoothstep(0.0, 0.3, inside)), CORE * 1.1, bright);
  color += vec3(0.16, 0.2, 0.24) * exp(-sq((up - 0.44) / 0.2)) * sq(inside);
  float hollow = exp(-sq((up - 0.12) / 0.11) - sq(p.x / 0.055));
  color = mix(color, EMBER * 0.5, 0.72 * hollow);
  float body = smoothstep(-0.014, 0.05, deep);
  float solid = mix(0.3, 1.0, smoothstep(0.0, 0.3, up)) * mix(0.55, 1.0, smoothstep(1.0, 0.72, up)) * (1.0 - 0.3 * hollow);
  return vec4(color, body * solid);
}

/* A wisp that has come loose from the tip of such a flame, and is `gone` so far up, 0 to 1. */
vec4 wisp(vec2 p, float seed, float lean, float gone) {
  if (gone <= 0.0) return vec4(0.0);
  float rise = clamp(p.y, 0.0, 1.9);
  p.x -= lean * rise * rise + (noise(vec2(seed * 3.0, uTime * 2.6)) - 0.5) * 0.3 * gone;
  float left = 1.0 - gone;
  vec2 d = (p - vec2(0.0, 1.0 + 0.62 * gone)) / vec2(0.085 * (0.45 + 0.55 * left), 0.2 * (0.35 + 0.65 * left));
  float body = smoothstep(1.0, 0.1, length(vec2(d.x * (1.0 + 0.6 * max(0.0, d.y)), d.y)));
  return vec4(mix(EMBER * 1.3, FLAME, body), body * left * left * 0.85);
}

/* The wick a lamp's flame stands on, bent by its own weight, with an ember at its end. The same place as its flame. */
vec4 wick(vec2 p) {
  float bent = 0.035 * max(0.0, p.y + 0.02);
  float here = smoothstep(0.02, 0.008, abs(p.x - bent)) * smoothstep(-0.12, -0.1, p.y) * smoothstep(0.125, 0.1, p.y);
  return vec4(mix(vec3(0.012), EMBER * 1.25, smoothstep(0.045, 0.11, p.y)), here * 0.85);
}

/* The moving surface of water seen low across it: two crossing ripples, each 0 to 1. */
vec2 ripples(vec2 q, float speed) {
  float away = 1.0 / (max(q.y, 0.002) + 0.02);
  vec2 water = vec2(q.x * away, away);
  float rings = 0.0;
  for (int i = 0; i < TOUCHES; i++) {
    vec4 touch = uTouches[i];
    if (touch.w <= 0.0) continue;
    float there = 1.0 / (max(touch.y, 0.002) + 0.02);
    float r = length(vec2((q.x - touch.x) * there, away - there));
    float out_ = r - touch.z * 1.15;
    rings += touch.w * sin(out_ * 15.0) * exp(-sq(out_ / 0.34)) * exp(-touch.z * 0.95) / (1.0 + r * 0.7);
  }
  return clamp(vec2(
    noise(vec2(water.x * 0.9 + uTime * 0.16 * speed, water.y * 2.3 - uTime * 0.5 * speed)),
    noise(vec2(water.x * 2.6 - uTime * 0.22 * speed, water.y * 5.2 + uTime * 0.62 * speed))) + rings * vec2(1.3, 1.6), 0.0, 1.0);
}

/* One lamp on the ground or the water at `lamp.xy`, `lamp.z` large, `lamp.w` bright. */
void drawLamp(vec2 q, vec4 lamp, inout float tone, inout vec3 fire) {
  vec2 d = q - lamp.xy;
  float r = length(d) / lamp.z;
  if (r > 9.0 || lamp.w <= 0.0) return;
  float power = lamp.w * uLamps;
  fire += mix(EMBER, FLAME, 0.45) * exp(-r * 0.62) * 0.3 * power;
  vec2 p = vec2(d.x, -d.y) / (lamp.z * 1.15);
  float cup = smoothstep(0.03, -0.03, length(vec2(p.x * 0.72, (p.y + 0.02) * 2.4)) - 0.3) * step(p.y, 0.03);
  tone = mix(tone, 0.03, cup * min(1.0, lamp.w * 3.0));
  vec2 blown = airAt(pixelOf(lamp.xy));
  p.y *= 1.0 + 0.8 * min(1.0, dot(blown, blown));
  vec4 f = flame(p, lamp.x * 40.0, clamp(blown.x * 2.6, -1.4, 1.4));
  float strength = f.a * lamp.w * mix(0.75, 1.0, uLamps);
  fire = mix(fire, f.rgb * 1.15, strength);
  tone = mix(tone, 0.0, strength);
}

/* Its light running down the water toward the viewer. */
vec3 lampStreak(vec2 q, vec4 lamp, float wave) {
  vec2 d = q - lamp.xy;
  if (d.y <= 0.0 || abs(d.x) > lamp.z * 9.0 || d.y > lamp.z * 22.0) return vec3(0.0);
  float broken = 0.35 + 1.3 * smoothstep(-0.2, 0.3, wave);
  float streak = exp(-sq(d.x / (lamp.z * (0.36 + d.y * 3.0) + wave * lamp.z * 0.4))) * exp(-d.y / (lamp.z * 5.2));
  return mix(EMBER, FLAME, 0.62) * streak * broken * lamp.w * uLamps * 0.62;
}

/*
 * On a feast night, lamps past counting: one in most cells of a grid laid over the water.
 * `apart` is how many cells away the lamp is.
 */
vec4 feastLamp(vec2 q, vec2 shift, out vec2 apart) {
  float away = 1.0 / (max(q.y, 0.004) + 0.02);
  vec2 grid = vec2(q.x * away * 1.15 + uTime * 0.012, log(away) * 5.2);
  vec2 cell = floor(grid) + shift;
  float seed = hash(cell + 41.0);
  vec2 at = cell + 0.5 + 0.7 * (vec2(hash(cell + 5.0), hash(cell + 19.0)) - 0.5);
  apart = at - grid;
  float back = exp(at.y / 5.2);
  float y = 1.0 / back - 0.02;
  float x = (at.x - uTime * 0.012) / (back * 1.15);
  return vec4(x, y, 0.0035 + 0.055 * y, step(0.34, seed) * uFeast * step(0.006, y));
}

void feast(vec2 q, float wave, inout float tone, inout vec3 fire) {
  if (uFeast <= 0.0) return;
  for (int i = 0; i < 9; i++) {
    vec2 apart;
    vec4 lamp = feastLamp(q, vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0), apart);
    if (lamp.w <= 0.0) continue;
    float near = smoothstep(1.12, 0.5, abs(apart.x)) * smoothstep(1.12, 0.5, abs(apart.y));
    float litTone = tone;
    vec3 litFire = fire + lampStreak(q, lamp, wave);
    drawLamp(q, lamp, litTone, litFire);
    tone = mix(tone, litTone, near);
    fire = mix(fire, litFire, near);
  }
}

/* Open water under the sky, with the sun's or the moon's path on it. */
float openWater(vec2 q, vec2 ab, float sunX) {
  float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
  float reach = max(q.y, 0.002);
  float v = clearSky(vec2(q.x, -reach * 1.5 - wave * reach * 0.9), sunX);
  v *= mix(0.86, 0.4, smoothstep(0.0, 0.42, reach)) * (1.0 + wave * 0.5);
  float glint = smoothstep(0.5, 0.82, ab.y) * (0.25 + 0.75 * ab.x);
  float sunPath = exp(-sq((q.x - sunX) / (0.035 + reach * 0.42)));
  v += sunPath * glint * (0.75 * lowSun() + 0.32 * uDay);
  float moonPath = exp(-sq((q.x - uMoonAt.x) / (0.03 + reach * 0.3)));
  v += moonPath * glint * 0.55 * moonlight();
  v += smoothstep(0.66, 0.9, ab.y) * smoothstep(0.45, 0.8, ab.x) * mix(0.012, 0.16, uDay);
  return v;
}
