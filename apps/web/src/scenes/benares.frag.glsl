precision highp float;

uniform vec2 uSize;
uniform float uTime;
uniform float uUnit;
uniform float uHorizon;
uniform float uLedge;
uniform vec4 uPicture;
uniform vec2 uFlame;
uniform float uFlameSize;
uniform float uWind;

uniform float uSun;
uniform float uDay;
uniform float uStars;
uniform float uMist;
uniform float uLamps;
uniform float uMoon;

uniform sampler2D uStone;
uniform sampler2D uLights;
uniform sampler2D uBoatman;
uniform vec4 uCity;
uniform vec4 uAfloat[AFLOAT];
uniform vec4 uBoat;
uniform vec4 uBirds[BIRDS];

const vec2 MOON_AT = vec2(1.5, -0.27);
const vec3 SILVER = vec3(1.0, 0.985, 0.955);
const vec3 FLAME = vec3(1.0, 0.56, 0.17);
const vec3 EMBER = vec3(0.95, 0.30, 0.05);
const vec3 CORE = vec3(1.0, 0.90, 0.62);

/* pow() is undefined for a negative base, so squares go through here. */
float sq(float x) {
  return x * x;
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

float nearness(float x) {
  return pow(clamp(x / uCity.x, 0.0, 1.0), 1.55);
}

/* Scene space: x runs 0 to the city's width, ending at the right edge. y runs down from the horizon. */
float clearSky(vec2 q) {
  float up = clamp(-q.y / 0.95, 0.0, 1.0);
  float low = mix(0.075, 0.95, pow(uDay, 0.8));
  float high = mix(0.012, 0.5, uDay);
  float v = mix(low, high, pow(up, 0.7));
  float near = 1.0 - smoothstep(0.0, 0.55, abs(uSun));
  return v + near * 0.46 * exp(-up * 3.4) * exp(-sq((q.x - 1.15) * 0.72));
}

float sky(vec2 q) {
  float up = clamp(-q.y / 0.95, 0.0, 1.0);
  float drift = cloud(vec2(q.x * 1.3 - uTime * 0.006, q.y * 4.2 + 3.0));
  float bank = smoothstep(0.4, 0.8, drift) * smoothstep(0.0, 0.4, up + 0.1);
  return clearSky(q) + bank * mix(0.018, 0.26, uDay) - (1.0 - bank) * 0.05 * uDay * up;
}

float stars(vec2 q) {
  vec2 cell = floor(q * 95.0);
  float seed = hash(cell + 3.0);
  if (seed < 0.965) return 0.0;
  vec2 at = (cell + 0.5 + 0.6 * (vec2(hash(cell + 7.0), hash(cell + 13.0)) - 0.5)) / 95.0;
  float d = length(q - at) * 95.0;
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.7 + seed * 2.0) + seed * 300.0);
  float high = smoothstep(-0.03, -0.4, q.y);
  return smoothstep(0.2, 0.0, d) * twinkle * high * (0.35 + 9.0 * (seed - 0.965));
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

vec4 city(vec2 q, float s, out float glow) {
  vec2 uv = vec2(q.x / uCity.x, (q.y + uCity.y) / (uCity.y + uCity.z));
  glow = 0.0;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec4 t = texture2D(uStone, uv);
  glow = texture2D(uLights, uv).r;
  return t;
}

float farBank(vec2 q) {
  float top = -0.012 - 0.012 * noise(vec2(q.x * 38.0, 1.0)) - 0.006 * noise(vec2(q.x * 130.0, 4.0));
  return smoothstep(top - 0.002, top + 0.002, q.y) * smoothstep(0.75, 0.3, q.x);
}

/* The stone of the city under this light: tone in x, firelight in y, cover in z. */
vec3 cityAt(vec2 q, float s) {
  float glow;
  vec4 stone = city(q, s, glow);
  vec2 wall = vec2(q.x, q.y) / (0.04 + s);
  float stain = 0.78 + 0.44 * noise(wall * vec2(34.0, 7.0)) * noise(wall * vec2(9.0, 14.0) + 5.0) + 0.16 * (noise(wall * 90.0) - 0.5);
  float near = 1.0 - smoothstep(0.0, 0.55, abs(uSun));
  float lit = stone.r * stain * mix(0.05, 1.02, pow(uDay, 1.25)) * (1.0 - near * 0.34);
  lit += stone.r * 0.085 * uStars * sin(3.14159 * uMoon);

  float air = mix(0.075, 0.9, pow(uDay, 0.85)) + near * 0.16;
  float far = mix(0.93, 0.03, pow(s, 0.42)) * mix(0.86, 1.0, uMist);
  float ground = exp(-max(0.0, -q.y + s * 0.03) * 8.0 / (0.2 + s));
  float drift = cloud(vec2(q.x * 2.4 - uTime * 0.014, q.y * 5.0 + uTime * 0.004));
  float veil = clamp(far + uMist * ground * 0.72 * smoothstep(0.18, 0.75, drift), 0.0, 1.0);
  float evening = 1.0 - smoothstep(0.35, 0.75, uDay);
  return vec3(mix(lit, air, veil), glow * uLamps * evening * (1.0 - veil * 0.6), stone.a);
}

/* Everything above the water: tone in x, firelight in y. */
vec2 land(vec2 q, float s) {
  float night = 1.0 - smoothstep(0.1, 0.4, uDay);
  float v = sky(q) + stars(q) * uStars + moon(q, MOON_AT) * night;
  for (int i = 0; i < BIRDS; i++) {
    vec2 d = (q - uBirds[i].xy) / uBirds[i].z;
    if (abs(d.x) > 1.2 || abs(d.y) > 1.2) continue;
    float wing = abs(d.y + uBirds[i].w * abs(d.x) * (1.3 - abs(d.x)) - 0.1 * abs(d.x));
    v = mix(v, v * 0.28, smoothstep(0.17, 0.05, wing) * smoothstep(1.0, 0.8, abs(d.x)) * uDay);
  }
  v = mix(v, clearSky(vec2(q.x, 0.0)) * 0.72, farBank(q) * 0.7);
  vec3 stone = cityAt(q, s);
  return vec2(mix(v, stone.x, stone.z), stone.y * step(0.02, stone.z + stone.y));
}

/* What the river shows of it. */
vec2 mirrored(vec2 q) {
  float s = nearness(q.x);
  q.y = min(q.y, uCity.w * s - 0.001);
  vec3 stone = cityAt(q, s);
  return vec2(mix(clearSky(q), stone.x, stone.z), stone.y);
}

vec4 boat(vec2 q, float wave) {
  vec2 p = (q - uBoat.xy) / uBoat.z;
  float turned = uBoat.w;
  float under = step(0.0, p.y);
  p.x += under * wave * 0.05;
  vec2 uv = vec2(turned < 0.0 ? p.x + 0.5 : 0.5 - p.x, 0.87 - abs(p.y) * mix(2.0, 2.35, under));
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec4 t = texture2D(uBoatman, uv);
  t.a *= mix(1.0, 0.5, under);
  return t;
}

vec3 warm(float amount) {
  return mix(EMBER, FLAME, clamp(amount * 1.4, 0.0, 1.0)) * amount;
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

/* Worn sandstone: broad weathering, fine grit, and pits. */
float stoneGrain(vec2 p) {
  float broad = cloud(p * vec2(1.6, 4.2) + 11.0);
  float grit = noise(p * 260.0) * 0.6 + noise(p * 120.0) * 0.4;
  float bed = noise(vec2(p.x * 2.4 + 0.6 * noise(p * 3.0), p.y * 46.0));
  float pits = smoothstep(0.8, 0.97, noise(p * 150.0 + 30.0)) * 0.42;
  return clamp(broad * 0.5 + grit * 0.32 + bed * 0.2 - pits, 0.0, 1.0);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 q = vec2(uCity.x - (uSize.x - px.x) / uUnit, (px.y - uHorizon) / uUnit);
  float s = nearness(q.x);
  float shore = uCity.w * s;

  float tone;
  vec3 fire = vec3(0.0);

  if (q.y < shore) {
    vec2 seen = land(q, s);
    tone = seen.x;
    fire += warm(seen.y) * 0.95;
    vec4 standing = boat(q, 0.0);
    tone = mix(tone, standing.r * mix(0.1, 0.8, uDay), standing.a);
  } else {
    float below = q.y - shore;
    float reach = max(q.y, 0.002);
    float away = 1.0 / (reach + 0.02);
    vec2 water = vec2(q.x * away, away);
    float a = noise(vec2(water.x * 0.9 + uTime * 0.16, water.y * 2.3 - uTime * 0.5));
    float b = noise(vec2(water.x * 2.6 - uTime * 0.22, water.y * 5.2 + uTime * 0.62));
    float wave = (a - 0.5) * 0.75 + (b - 0.5) * 0.4;
    vec2 back = vec2(q.x + wave * reach * 0.11, shore - below + wave * reach * 0.62);
    float smear = 0.004 + reach * 0.085;
    vec2 seen = (mirrored(back) * 2.0 + mirrored(back + vec2(0.0, smear)) + mirrored(back - vec2(0.0, smear))) * 0.25;
    float steep = smoothstep(0.0, 0.34, below);
    tone = seen.x * mix(0.9, 0.42, steep) * (1.0 + wave * 0.34);
    float fleck = smoothstep(0.62, 0.86, b) * smoothstep(0.4, 0.75, a);
    tone += fleck * mix(0.02, 0.3, uDay) * (0.35 + 0.65 * steep);
    float path = exp(-sq((q.x - MOON_AT.x) / (0.03 + reach * 0.3)));
    tone += path * smoothstep(0.5, 0.8, b) * (0.25 + 0.75 * a) * 0.5 * uStars * sin(3.14159 * uMoon);
    fire += warm(seen.y) * mix(0.8, 0.3, steep) * (0.75 + 0.9 * wave);

    float mist = uMist * exp(-below * 9.0) * smoothstep(0.15, 0.7, cloud(vec2(q.x * 2.0 - uTime * 0.018, below * 6.0 + uTime * 0.008)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0)) * 0.94, clamp(mist, 0.0, 0.9));

    vec4 b0 = boat(q, wave);
    tone = mix(tone, b0.r * mix(0.1, 0.8, uDay), b0.a);

    for (int i = 0; i < AFLOAT; i++) {
      vec4 lamp = uAfloat[i];
      vec2 d = q - lamp.xy;
      if (abs(d.x) > lamp.z * 9.0 || d.y > lamp.z * 22.0 || d.y < -lamp.z * 9.0) continue;
      float power = lamp.w * uLamps;
      if (d.y > 0.0) {
        float broken = 0.35 + 1.3 * smoothstep(-0.2, 0.3, wave);
        float streak = exp(-sq(d.x / (lamp.z * (0.36 + d.y * 3.0) + wave * lamp.z * 0.4))) * exp(-d.y / (lamp.z * 5.2));
        fire += mix(EMBER, FLAME, 0.62) * streak * broken * power * 0.62;
      }
    }
  }

  for (int i = 0; i < AFLOAT; i++) {
    vec4 lamp = uAfloat[i];
    vec2 d = q - lamp.xy;
    float r = length(d) / lamp.z;
    if (r > 9.0) continue;
    float power = lamp.w * uLamps;
    fire += mix(EMBER, FLAME, 0.45) * exp(-r * 0.62) * 0.3 * power;
    vec2 p = vec2(d.x, -d.y) / (lamp.z * 1.15);
    float cup = smoothstep(0.03, -0.03, length(vec2(p.x * 0.72, (p.y + 0.02) * 2.4)) - 0.3) * step(p.y, 0.03);
    tone = mix(tone, 0.03, cup);
    vec4 f = flame(p, lamp.x * 40.0, uWind * 0.3);
    fire = mix(fire, f.rgb * 1.15, f.a * lamp.w * mix(0.75, 1.0, uLamps));
    tone = mix(tone, 0.0, f.a * lamp.w * mix(0.75, 1.0, uLamps));
  }

  /* The ledge: a worn stone top that catches the light, and a face in shadow for the words. */
  float lip = uUnit * 0.052;
  float topEdge = uLedge - lip + (noise(vec2(px.x / uUnit * 9.0, 2.0)) - 0.5) * uUnit * 0.003;
  vec2 g = px / uUnit;
  float flick = 0.86 + 0.2 * (noise(vec2(uTime * 5.0, 1.0)) - 0.5) + 0.22 * (noise(vec2(uTime * 1.9, 8.0)) - 0.5);
  if (px.y > topEdge) {
    float grain = stoneGrain(g);
    float across = clamp((px.y - topEdge) / lip, 0.0, 1.0);
    float isTop = smoothstep(lip + uUnit * 0.0016, lip - uUnit * 0.0016, px.y - topEdge);
    float top = (0.2 + 0.72 * grain) * mix(0.09, 0.92, uDay);
    float faceTone = (0.045 + 0.075 * grain) * mix(0.6, 1.25, uDay);
    float worn = exp(-abs(px.y - topEdge - lip) / (uUnit * 0.004));
    faceTone += worn * 0.09 * mix(0.35, 1.0, uDay) * (0.4 + grain);
    faceTone *= mix(1.0, 0.72, smoothstep(0.0, uUnit * 0.4, px.y - uLedge));
    tone = mix(faceTone, top, isTop);

    float inShade = smoothstep(uUnit * 0.05, 0.0, max(uPicture.x - px.x, px.x - uPicture.z));
    tone *= 1.0 - 0.72 * isTop * inShade * exp(-sq((px.y - uPicture.w) / (lip * 0.42)));

    vec2 d = (px - uFlame) / uFlameSize;
    float pool = exp(-length(d * vec2(0.42, 1.5)) * 1.0);
    float spill = exp(-length(d * vec2(0.36, 0.62)) * 1.05);
    float light = flick * mix(0.62, 1.0, uLamps);
    fire = mix(EMBER, FLAME, 0.6) * (isTop * pool * 1.35 + (1.0 - isTop) * spill * 0.3) * (0.15 + 1.25 * grain) * light;
  } else {
    vec2 d = (px - uFlame) / uFlameSize;
    fire += mix(EMBER, FLAME, 0.4) * exp(-length(d + vec2(0.0, 0.5)) * 1.5) * 0.3 * flick * uLamps;
  }

  /* The lamp itself: a small clay cup and one flame. */
  vec2 p = vec2(px.x - uFlame.x, uFlame.y - px.y) / uFlameSize;
  float rim = length(vec2(p.x, (p.y + 0.02) * 3.7)) - 0.42;
  float bowl = max(length(vec2(p.x * 0.96, (p.y + 0.02) * 1.42)) - 0.42, p.y + 0.02);
  float shadow = exp(-sq(p.x / 0.5)) * exp(-sq((p.y + 0.33) / 0.055));
  tone *= 1.0 - 0.75 * shadow;
  float clay = smoothstep(0.012, -0.012, bowl) * step(-0.31, p.y);
  float clayTone = mix(0.05, 0.34, uDay) * (0.7 + 0.5 * noise(p * 14.0));
  tone = mix(tone, clayTone * (1.0 - 0.6 * smoothstep(0.1, 0.44, abs(p.x))), clay);
  fire = mix(fire, EMBER * 0.13 * flick * smoothstep(-0.31, 0.0, p.y), clay);
  float oil = smoothstep(0.012, -0.012, rim);
  tone = mix(tone, mix(0.03, 0.13, uDay), oil);
  fire = mix(fire, FLAME * 0.75 * flick * exp(-abs(p.x) * 3.4), oil);
  vec4 f = flame(vec2(p.x, p.y + 0.01) / 1.02, 2.0, uWind);
  fire = mix(fire, f.rgb * 1.2, f.a);
  tone = mix(tone, 0.0, f.a);

  vec2 edge = (px / uSize - 0.5) * vec2(0.9, 0.8);
  tone *= 1.0 - 0.62 * dot(edge, edge) * 1.5;
  float speck = hash(floor(px / max(1.0, uSize.y / 900.0)) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5;
  tone += speck * mix(0.022, 0.05, uDay);

  vec3 color = SILVER * clamp(tone, 0.0, 1.0) + fire;
  gl_FragColor = vec4(color, 1.0);
}
