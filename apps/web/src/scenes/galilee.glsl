uniform sampler2D uBoatDrawing;
uniform sampler2D uCoals;
uniform vec4 uBoat;
uniform vec4 uBirds[BIRDS];

const vec2 MOON_AT = vec2(1.45, -0.3);
const float SUN_X = 1.95;
const vec2 FIRE_AT = vec2(2.13, 0.235);

float shoreAt(float x) {
  return 0.085 + (2.4 - x) * 0.27 + 0.012 * noise(vec2(x * 7.0, 3.0)) + 0.006 * sin(uTime * 0.55 + x * 5.0);
}

/* Pebbles in one layer of ground: how high this point stands on its stone, and the stone's own shade. */
vec2 pebbles(vec2 p) {
  vec2 cell = floor(p);
  vec2 best = vec2(9.0, 0.0);
  float second = 9.0;
  for (int i = 0; i < 9; i++) {
    vec2 n = cell + vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0);
    vec2 d = p - n - 0.5 - 0.7 * (vec2(hash(n + 2.0), hash(n + 9.0)) - 0.5);
    float turn = 6.28318 * hash(n + 51.0);
    float along = dot(d, vec2(cos(turn), sin(turn)));
    float size = 0.55 + 0.75 * hash(n + 37.0);
    float far = (dot(d, d) - 0.42 * along * along) / (size * size);
    if (far < best.x) {
      second = best.x;
      best = vec2(far, hash(n + 23.0) + 0.55 * d.y - 0.25 * d.x);
    } else second = min(second, far);
  }
  float round_ = smoothstep(0.62, 0.3, sqrt(best.x)) * smoothstep(0.0, 0.2, sqrt(second) - sqrt(best.x));
  return vec2(round_, best.y);
}

/* The long flat heights across the lake, and nearer hills coming down on the right. */
vec2 hills(vec2 q) {
  float far = -0.052 - 0.022 * noise(vec2(q.x * 1.5, 2.0)) - 0.007 * noise(vec2(q.x * 9.0, 4.0));
  float near = -0.006 - 0.17 * smoothstep(1.75, 2.75, q.x) - 0.02 * noise(vec2(q.x * 4.0, 9.0)) * smoothstep(1.6, 2.2, q.x);
  near -= 0.09 * smoothstep(0.9, 0.0, q.x);
  return vec2(smoothstep(far - 0.0015, far + 0.0015, q.y), smoothstep(near - 0.0015, near + 0.0015, q.y));
}

float landAndSky(vec2 q) {
  float v = heavens(q, SUN_X, MOON_AT, 0.02);
  vec2 h = hills(q);
  float air = clearSky(vec2(q.x, 0.0), SUN_X);
  float folds = 0.8 + 0.35 * noise(vec2(q.x * 16.0 + q.y * 40.0, q.y * 30.0));
  v = mix(v, mix(air * 0.62, 0.42 * uDay * folds, 0.35), h.x);
  v = mix(v, mix(air * 0.34, 0.5 * uDay * folds, 0.5), h.y);
  float mist = uMist * exp(q.y * 26.0) * smoothstep(0.2, 0.7, cloud(vec2(q.x * 2.2 - uTime * 0.012, q.y * 7.0)));
  return mix(v, air * 0.95, clamp(mist, 0.0, 0.9));
}

vec4 boat(vec2 q, float wave) {
  vec2 p = (q - uBoat.xy) / uBoat.z;
  float tilt = uBoat.w;
  p = vec2(p.x + p.y * tilt, p.y - p.x * tilt);
  float under = step(0.0, p.y);
  p.x += under * wave * 0.06;
  vec2 uv = vec2(p.x + 0.5, 0.9 - abs(p.y) * mix(1.0, 1.2, under));
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec4 t = texture2D(uBoatDrawing, uv);
  t.a *= mix(1.0, 0.5, under);
  return t;
}

/* "And there was a great calm." Stillness spreads from each lamp set on the lake, behind one ring. */
float calmAt(vec2 q, out float ring) {
  float calm = 0.0;
  ring = 0.0;
  float away = 1.0 / (max(q.y, 0.002) + 0.02);
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    float since = uOfferedAge[i].x - 1.2;
    if (lamp.w <= 0.0 || since <= 0.0) continue;
    float there = 1.0 / (lamp.y + 0.02);
    float r = length(vec2((q.x - lamp.x) * there, (away - there) * 0.8));
    float reach = 3.1 * (1.0 - exp(-since / 4.5));
    calm = max(calm, smoothstep(reach, reach * 0.5, r));
    ring += exp(-sq((r - reach) / 0.16)) * exp(-since / 5.0);
  }
  return calm;
}

void view(vec2 q, inout float tone, inout vec3 fire) {
  float shore = shoreAt(q.x);
  vec2 fromFire = q - FIRE_AT;
  float breath = 0.82 + 0.3 * noise(vec2(uTime * 1.1, 4.0));

  if (q.y < 0.0) {
    tone = landAndSky(q);
    for (int i = 0; i < BIRDS; i++) {
      tone = mix(tone, tone * 0.3, bird((q - uBirds[i].xy) / uBirds[i].z, uBirds[i].w) * uDay);
    }
  } else if (q.y < shore) {
    float ring;
    float calm = calmAt(q, ring);
    vec2 ab = mix(ripples(q, 0.6), vec2(0.5), calm * 0.95);
    float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4 + ring * 0.35;
    float reach = max(q.y, 0.002);
    float mirror = landAndSky(vec2(q.x + wave * reach * 0.1, min(-0.001, -q.y + wave * reach * 0.8)));
    float open = openWater(q, ab, SUN_X, MOON_AT);
    tone = mix(mirror * 0.88, open, smoothstep(0.0, 0.2, reach) * (1.0 - 0.92 * calm)) + ring * 0.06;
    float mist = uMist * exp(-reach * 10.0) * smoothstep(0.15, 0.7, cloud(vec2(q.x * 2.0 - uTime * 0.015, reach * 6.0)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X) * 0.92, clamp(mist, 0.0, 0.88));

    vec4 vessel = boat(q, wave);
    tone = mix(tone, vessel.r * mix(0.1, 0.85, uDay), vessel.a);
    float lapping = smoothstep(0.007, 0.0, shore - q.y) * (0.35 + 0.65 * noise(vec2(q.x * 26.0 - uTime * 0.2, uTime * 0.5)));
    tone += lapping * mix(0.03, 0.26, uDay);
    fire += FLAME * exp(-length(fromFire * vec2(1.0, 0.8)) * 9.0) * 0.32 * smoothstep(-0.1, 0.3, wave + 0.1) * breath * uLamps;
    feast(q, wave, tone, fire);
    streaks(q, 0.0, wave, fire);
  } else {
    float away = 1.0 / (q.y + 0.06);
    vec2 ground = vec2((q.x - 1.2) * away, away * 1.25);
    vec2 large = pebbles(ground * 13.0);
    vec2 small = pebbles(ground * 31.0 + 7.0);
    float drift = smoothstep(0.42, 0.58, cloud(ground * vec2(1.4, 1.1)));
    vec2 stone = mix(small, large, drift);
    float stones = clamp(0.16 + 0.62 * stone.y, 0.0, 1.0) * mix(0.24, 1.0, stone.x) + 0.12 * noise(ground * 90.0);
    float dry = smoothstep(0.0, 0.09, q.y - shore);
    float light = mix(0.055, 0.8, uDay) + lowSun() * 0.06;
    tone = (0.13 + 1.02 * stones) * light;
    float wet = clearSky(vec2(q.x, -0.2), SUN_X) * 0.55;
    tone = mix(mix(tone * 0.6, wet, 0.55), tone, dry);
    tone += moonlight() * 0.03 * stones;

    float glow = exp(-length(fromFire * vec2(1.0, 1.9)) * 7.5);
    fire += mix(EMBER, FLAME, 0.5) * glow * (0.25 + 1.1 * stones) * breath * 0.85 * uLamps;
  }

  vec4 standing = boat(q, 0.0);
  if (q.y < 0.0) tone = mix(tone, standing.r * mix(0.1, 0.85, uDay), standing.a);

  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w <= 0.0) continue;
    spoutedLamp(around(q, lamp), lamp.w, tone, fire);
    ownFlame(q, lamp, float(i), tone, fire);
  }

  vec2 uv = vec2(fromFire.x / 0.2 + 0.5, 0.5 - fromFire.y / 0.1);
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 hearth = texture2D(uCoals, uv);
    float coal = noise(fromFire * 260.0 + vec2(0.0, uTime * 0.12));
    float heat = hearth.g * smoothstep(0.25, 0.8, coal * 0.75 + 0.3 * breath);
    tone = mix(tone, hearth.r * mix(0.16, 0.8, uDay), hearth.a);
    fire = mix(fire, mix(EMBER * 0.7, FLAME * 1.15, heat) * (0.25 + heat), hearth.g * hearth.a);
    fire += FLAME * 0.2 * hearth.r * hearth.a * (1.0 - hearth.g) * breath;
  }
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    vec2 base = FIRE_AT + vec2((n - 1.5) * 0.017, -0.006 - 0.004 * mod(n, 2.0));
    float tall = 0.02 + 0.014 * noise(vec2(uTime * 1.6 + n * 9.0, n));
    vec4 f = flame(vec2(q.x - base.x, base.y - q.y) / tall, n * 7.0, 0.15 + clamp(airAt(pixelOf(base)).x * 2.4, -1.3, 1.3));
    fire = mix(fire, f.rgb, f.a * 0.8);
    tone = mix(tone, 0.0, f.a * 0.8);
  }
}
