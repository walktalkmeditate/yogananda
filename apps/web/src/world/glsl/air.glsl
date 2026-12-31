/* What every part of a place shares: the hour, the sky, the fires, and the air between things and the eye. */
#define PI 3.14159265

uniform float uTime;
/* How far color has come into the world, 0 in black and white and 1 in full color. */
uniform float uColor;
uniform float uDay;
uniform float uStars;
uniform float uSeen;
/* How much more of the stars is seen here than elsewhere, 0 to 1. */
uniform float uStarry;
/* How near the sun is to the horizon, 0 to 1. Its light is gold then, in black and white too. */
uniform float uLow;
uniform float uLamps;
/* How still the air has become around someone who sits still, 0 to 1. */
uniform float uCalm;
uniform vec3 uSun;
uniform vec3 uSunlight;
uniform vec3 uGlow;
uniform vec3 uZenith;
uniform vec3 uHorizon;
/* The moon: where it is, and in w how far through its month. */
uniform vec4 uMoon;
uniform float uMoonSize;
uniform float uMoonlight;
uniform float uCloud;
uniform float uCovered;
/* How thick the air is, how thick the mist on the ground is, and how high up that reaches from uGround. */
uniform vec3 uFog;
uniform float uGround;
/* Fires: where, and how strong. How far each reaches is in uReach. */
uniform vec4 uFires[FIRES];
uniform float uReach[FIRES];
/* 1 while the picture that water holds is drawn, and how high that water is. */
uniform float uMirror;
uniform float uWaterline;

const vec3 SILVER = vec3(1.0, 0.978, 0.935);
const vec3 FIRE = vec3(1.0, 0.44, 0.125);
const vec3 EMBER = vec3(0.86, 0.13, 0.012);
const vec3 CORE = vec3(1.0, 0.78, 0.4);
/* How much of the sun reaches what lies flat on an altar, which stands in the shade of its own arch. */
const float IN_SHADE = 0.22;

float sq(float x) {
  return x * x;
}

float luma(vec3 c) {
  return dot(c, vec3(0.24, 0.67, 0.09));
}

/* Daylight, in black and white until color comes. */
vec3 silver(vec3 c) {
  return mix(luma(c) * SILVER, c, uColor);
}

/* The gold of a low sun. It stays in black and white too, but quieter. */
vec3 golden(vec3 c) {
  return mix(mix(luma(c) * SILVER, c, 0.46) * 0.74, c, uColor);
}

/* Sunlight coming back from something. A low sun is gold on it even in black and white. */
vec3 inSunlight(vec3 albedo, float amount) {
  vec3 c = albedo * uSunlight * amount;
  return mix(mix(silver(c), luma(albedo) * golden(uSunlight) * amount, uLow), c, uColor);
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float hash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
    mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z);
}

float cloud(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + vec2(17.0, 9.2);
    a *= 0.5;
  }
  return v;
}

/* The sky without clouds or stars. Daylight comes back, and the gold around a low sun is kept apart in `gold`. */
vec3 clearSky(vec3 d, out vec3 gold) {
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(clamp(up * 1.25, 0.0, 1.0), 0.46));
  float near = max(dot(d, uSun), 0.0);
  float side = max(0.0, 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)));
  gold = uGlow * (0.22 * pow(side, 3.5) * exp(-up * 5.2) + 0.2 * pow(near, 9.0) * exp(-up * 2.0) + 0.42 * pow(near, 60.0) + 1.3 * pow(near, 700.0));
  return c;
}

/* What the air far off looks like in this direction. */
vec3 haze(vec3 d) {
  vec3 gold;
  vec3 c = clearSky(normalize(vec3(d.x, max(d.y, 0.0) * 0.35 + 0.012, d.z)), gold);
  return silver(c) + golden(gold);
}

/* A thing seen through the air between it and the eye. */
vec3 throughAir(vec3 c, vec3 at) {
  vec3 way = at - cameraPosition;
  float far = length(way);
  vec3 d = way / far;
  float low = exp(-max(at.y - uGround, 0.0) / uFog.z);
  float thick = uFog.x * far + uFog.y * far * low;
  return mix(c, haze(d), 1.0 - exp(-thick));
}

/*
 * Light on a surface: the sun or the moon, the sky all around, and every fire near.
 * `gloss` runs from 0 for plaster to 1 for polished brass. `open` is how much of the sky it sees.
 */
vec3 shade(vec3 albedo, vec3 n, vec3 at, float gloss, float open, float sunny) {
  vec3 v = normalize(cameraPosition - at);
  float facing = max(dot(n, uSun), 0.0);
  vec3 sky = mix(uHorizon * 0.38, mix(uHorizon, uZenith, 0.55), 0.5 + 0.5 * n.y);
  sky *= mix(0.5, 1.12, 0.5 + 0.5 * dot(n, uSun));
  vec3 c = silver(albedo * sky * open) + inSunlight(albedo, facing * sunny);
  float moonFacing = max(dot(n, uMoon.xyz), 0.0);
  c += silver(albedo * vec3(0.034, 0.045, 0.074)) * uStars * open * (0.6 + 0.4 * n.y);
  c += silver(albedo * vec3(0.5, 0.62, 0.9)) * moonFacing * uMoonlight * sunny * 0.35;

  vec3 r = reflect(-v, n);
  vec3 gold;
  vec3 mirrored = clearSky(vec3(r.x, abs(r.y), r.z), gold);
  float edge = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 5.0);
  float shines = gloss * mix(0.45, 1.0, edge);
  vec3 tint = mix(vec3(1.0), albedo * 2.2, step(0.6, gloss));
  c += (silver(mirrored * tint) * 0.55 + golden(gold) * 0.4) * shines * open;

  vec3 warm = vec3(0.0);
  vec3 lights = vec3(0.0);
  for (int i = 0; i < FIRES; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec3 to = uFires[i].xyz - at;
    float away = length(to);
    vec3 l = to / away;
    float falls = uFires[i].w / (1.0 + sq(away / uReach[i]) * 9.0) * smoothstep(5.0, 1.0, away / uReach[i]);
    warm += FIRE * falls * max(0.0, (dot(n, l) + 0.18) / 1.18);
    lights += mix(FIRE, CORE, 0.5) * falls * pow(max(dot(r, l), 0.0), mix(6.0, 48.0, gloss)) * gloss * 1.6;
  }
  vec3 by = mix(vec3(luma(albedo)), albedo, 0.45 + 0.55 * uColor);
  return c + (by * warm * 1.25 + lights * tint) * mix(0.62, 1.0, uLamps);
}

/* Polished metal has no color but what it mirrors: the cloth below it, the row of lamps, the sky, and every flame. */
vec3 polished(vec3 metal, vec3 n, vec3 at) {
  vec3 v = normalize(cameraPosition - at);
  vec3 r = reflect(-v, n);
  vec3 gold;
  vec3 above = clearSky(vec3(r.x, abs(r.y), r.z), gold);
  vec3 seen = mix(vec3(0.16, 0.07, 0.03) * (0.35 + 0.65 * uLamps + 0.9 * uDay), silver(above) * 0.75 + golden(gold) * 0.6, smoothstep(-0.12, 0.3, r.y));
  float row = exp(-sq((r.y - 0.1) / 0.13)) * (0.25 + 0.75 * pow(0.5 + 0.5 * cos(r.x * 11.0 + at.x * 3.0), 4.0));
  seen += mix(FIRE, CORE, 0.5) * row * 0.7 * uLamps;
  for (int i = 0; i < FIRES; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec3 to = uFires[i].xyz - at;
    float away = length(to);
    float along = max(dot(r, to / away), 0.0);
    seen += mix(FIRE, CORE, 0.6) * uFires[i].w * (pow(along, 90.0) * 5.0 + pow(along, 9.0) * 0.55) / (1.0 + sq(away / uReach[i]) * 9.0);
  }
  float edge = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 4.0);
  return seen * mix(metal, vec3(1.0), 0.35 * edge);
}

/* What comes through something thin that a fire stands behind. */
vec3 lightThrough(vec3 albedo, vec3 n, vec3 at) {
  vec3 warm = vec3(0.0);
  for (int i = 0; i < FIRES; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec3 to = uFires[i].xyz - at;
    float away = length(to);
    warm += mix(FIRE, CORE, 0.3) * uFires[i].w * max(0.0, 0.25 - dot(n, to / away)) / (1.0 + sq(away / uReach[i]) * 9.0);
  }
  return albedo * warm * mix(0.62, 1.0, uLamps);
}
