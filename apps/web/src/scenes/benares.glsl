uniform sampler2D uStone;
uniform sampler2D uLights;
uniform sampler2D uBoatman;
uniform vec4 uCity;
uniform vec4 uAfloat[AFLOAT];
uniform vec4 uBoat;
uniform vec4 uBirds[BIRDS];

const vec2 MOON_AT = vec2(1.5, -0.27);
const float SUN_X = 1.15;

float nearness(float x) {
  return pow(clamp(x / uCity.x, 0.0, 1.0), 1.55);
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
  float near = lowSun();
  float lit = stone.r * stain * mix(0.05, 1.02, pow(uDay, 1.25)) * (1.0 - near * 0.34);
  lit += stone.r * 0.085 * moonlight();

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
  float v = heavens(q, SUN_X, MOON_AT, 0.0);
  for (int i = 0; i < BIRDS; i++) {
    v = mix(v, v * 0.28, bird((q - uBirds[i].xy) / uBirds[i].z, uBirds[i].w) * uDay);
  }
  v = mix(v, clearSky(vec2(q.x, 0.0), SUN_X) * 0.72, farBank(q) * 0.7);
  vec3 stone = cityAt(q, s);
  return vec2(mix(v, stone.x, stone.z), stone.y * step(0.02, stone.z + stone.y));
}

/* What the river shows of it. */
vec2 mirrored(vec2 q) {
  float s = nearness(q.x);
  q.y = min(q.y, uCity.w * s - 0.001);
  vec3 stone = cityAt(q, s);
  return vec2(mix(clearSky(q, SUN_X), stone.x, stone.z), stone.y);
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

void view(vec2 q, inout float tone, inout vec3 fire) {
  float s = nearness(q.x);
  float shore = uCity.w * s;
  if (q.y < shore) {
    vec2 seen = land(q, s);
    tone = seen.x;
    fire += warm(seen.y) * 0.95;
    vec4 standing = boat(q, 0.0);
    tone = mix(tone, standing.r * mix(0.1, 0.8, uDay), standing.a);
  } else {
    float below = q.y - shore;
    float reach = max(q.y, 0.002);
    vec2 ab = ripples(q, 1.0);
    float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
    vec2 back = vec2(q.x + wave * reach * 0.11, shore - below + wave * reach * 0.62);
    float smear = 0.004 + reach * 0.085;
    vec2 seen = (mirrored(back) * 2.0 + mirrored(back + vec2(0.0, smear)) + mirrored(back - vec2(0.0, smear))) * 0.25;
    float steep = smoothstep(0.0, 0.34, below);
    tone = seen.x * mix(0.9, 0.42, steep) * (1.0 + wave * 0.34);
    float fleck = smoothstep(0.62, 0.86, ab.y) * smoothstep(0.4, 0.75, ab.x);
    tone += fleck * mix(0.02, 0.3, uDay) * (0.35 + 0.65 * steep);
    float path = exp(-sq((q.x - MOON_AT.x) / (0.03 + reach * 0.3)));
    tone += path * smoothstep(0.5, 0.8, ab.y) * (0.25 + 0.75 * ab.x) * 0.5 * moonlight();
    fire += warm(seen.y) * mix(0.8, 0.3, steep) * (0.75 + 0.9 * wave);

    float mist = uMist * exp(-below * 9.0) * smoothstep(0.15, 0.7, cloud(vec2(q.x * 2.0 - uTime * 0.018, below * 6.0 + uTime * 0.008)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X) * 0.94, clamp(mist, 0.0, 0.9));

    vec4 passing = boat(q, wave);
    tone = mix(tone, passing.r * mix(0.1, 0.8, uDay), passing.a);
    for (int i = 0; i < AFLOAT; i++) fire += lampStreak(q, uAfloat[i], wave);
    feast(q, wave, tone, fire);
    streaks(q, shore, wave, fire);
  }
  for (int i = 0; i < AFLOAT; i++) drawLamp(q, uAfloat[i], tone, fire);
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w <= 0.0) continue;
    leafBoat(around(q, lamp), lamp.w, tone, fire);
    ownFlame(q, lamp, float(i), tone, fire);
  }
}
