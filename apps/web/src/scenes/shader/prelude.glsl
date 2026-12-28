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

/* The lamp's own flame: how far it leans, and how tall it stands. */
uniform vec2 uBody;
uniform vec2 uCarriedBody;
uniform float uBeat;

/* How far this altar's own lamp has been lit, and the flame on its way to the next one. */
uniform float uLit;
uniform vec4 uCarried;
uniform float uAway;

uniform float uSun;
uniform float uDay;
uniform float uStars;
uniform float uMist;
uniform float uLamps;
uniform float uMoon;
uniform float uFeast;

/* 0 behind a picture. On the last altar, how far the light has formed in its dark glass. */
uniform float uGlass;

uniform float uWidth;
uniform vec4 uOffered[OFFERED];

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

float stars(vec2 q) {
  vec2 cell = floor(q * 95.0);
  float seed = hash(cell + 3.0);
  if (seed < 0.965) return 0.0;
  vec2 at = (cell + 0.5 + 0.6 * (vec2(hash(cell + 7.0), hash(cell + 13.0)) - 0.5)) / 95.0;
  float d = length(q - at) * 95.0;
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.7 + seed * 2.0) + seed * 300.0);
  return smoothstep(0.2, 0.0, d) * twinkle * smoothstep(-0.03, -0.4, q.y) * (0.35 + 9.0 * (seed - 0.965));
}

float moon(vec2 q, vec2 at) {
  vec2 p = (q - at) / 0.03;
  float d = length(p);
  float halo = 0.085 * exp(-d * 0.42) * (0.3 + 0.7 * sin(3.14159 * uMoon));
  if (d > 1.05) return halo;
  float edge = sqrt(max(0.0, 1.0 - p.y * p.y));
  float side = cos(6.28318 * uMoon) * edge;
  float lit = uMoon < 0.5 ? smoothstep(side - 0.05, side + 0.05, p.x) : smoothstep(-side + 0.05, -side - 0.05, p.x);
  float seas = 0.84 + 0.16 * noise(p * 2.6 + 4.0);
  return halo + smoothstep(1.04, 0.96, d) * mix(0.03, 0.92 * seas, lit);
}

float heavens(vec2 q, float sunX, vec2 moonAt, float cover) {
  float night = 1.0 - smoothstep(0.1, 0.4, uDay);
  return cloudySky(q, sunX, cover) + stars(q) * uStars + moon(q, moonAt) * night;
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

/* A flame at the origin, one unit tall, pointing up. */
vec4 flame(vec2 p, float seed, float lean) {
  float rise = clamp(p.y, 0.0, 1.4);
  float sway = (noise(vec2(uTime * 1.7 + seed, rise * 1.6 - uTime * 1.1)) - 0.5) * 0.42;
  p.x -= (sway + lean) * rise * rise;
  float tip = 1.0 + 0.16 * (noise(vec2(uTime * 2.6 + seed * 3.0, 5.0)) - 0.5);
  float y = p.y / tip;
  float width = 0.21 * pow(max(0.0, y), 0.42) * pow(max(0.0, 1.0 - y), 0.78) * 1.75;
  float d = abs(p.x) - width;
  float body = smoothstep(0.035, -0.05, d) * step(0.0, y) * step(y, 1.0);
  float inner = smoothstep(0.02, -0.12, abs(p.x) - width * 0.62) * smoothstep(0.95, 0.35, y) * smoothstep(-0.02, 0.2, y);
  vec3 color = mix(FLAME * vec3(1.0, 0.92, 0.8), CORE * 1.12, inner);
  color = mix(color, FLAME * 0.55, smoothstep(0.16, 0.0, y));
  return vec4(color, body * mix(0.5, 1.0, smoothstep(0.0, 0.22, y)));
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

/* The lamps this visitor has set out on dry ground. */
void offeringsOnGround(vec2 q, inout float tone, inout vec3 fire) {
  for (int i = 0; i < OFFERED; i++) drawLamp(q, uOffered[i], tone, fire);
}

/* The lamps this visitor has set out on the water. */
void offerings(vec2 q, float wave, inout float tone, inout vec3 fire) {
  for (int i = 0; i < OFFERED; i++) {
    if (uOffered[i].w <= 0.0) continue;
    fire += lampStreak(q, uOffered[i], wave);
    drawLamp(q, uOffered[i], tone, fire);
  }
}

/* Open water under the sky, with the sun's or the moon's path on it. */
float openWater(vec2 q, vec2 ab, float sunX, vec2 moonAt) {
  float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
  float reach = max(q.y, 0.002);
  float v = clearSky(vec2(q.x, -reach * 1.5 - wave * reach * 0.9), sunX);
  v *= mix(0.86, 0.4, smoothstep(0.0, 0.42, reach)) * (1.0 + wave * 0.5);
  float glint = smoothstep(0.5, 0.82, ab.y) * (0.25 + 0.75 * ab.x);
  float sunPath = exp(-sq((q.x - sunX) / (0.035 + reach * 0.42)));
  v += sunPath * glint * (0.75 * lowSun() + 0.32 * uDay);
  float moonPath = exp(-sq((q.x - moonAt.x) / (0.03 + reach * 0.3)));
  v += moonPath * glint * 0.55 * moonlight();
  v += smoothstep(0.66, 0.9, ab.y) * smoothstep(0.45, 0.8, ab.x) * mix(0.012, 0.16, uDay);
  return v;
}
