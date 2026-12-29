/* What becomes of a visitor's own flame. In every shape here one unit is the height of its flame, which stands at the origin. */

/* A place around the lamp, up and across. */
vec2 around(vec2 q, vec4 lamp) {
  return vec2(q.x - lamp.x, lamp.y - q.y) / (lamp.z * 1.2);
}

/* The flame itself, and the light it gives the air. */
void ownFlame(vec2 q, vec4 lamp, float seed, inout float tone, inout vec3 fire) {
  vec2 p = around(q, lamp);
  float r = length(p - vec2(0.0, 0.4));
  if (r > 9.0) return;
  fire += mix(EMBER, FLAME, 0.5) * exp(-r * 0.62) * 0.36 * mix(0.55, 1.0, uLamps);
  if (r > 2.6) return;
  vec2 blown = airAt(pixelOf(lamp.xy));
  p.y *= 1.0 + 0.8 * min(1.0, dot(blown, blown));
  vec4 f = flame(p, seed * 7.0 + 3.0, clamp(blown.x * 2.6, -1.4, 1.4));
  fire = mix(fire, f.rgb * 1.18, f.a);
  tone = mix(tone, 0.0, f.a);
}

/* Firelight on something close to the flame. */
vec3 byFlame(vec2 p) {
  return mix(EMBER, FLAME, 0.75) * 1.5 / (1.0 + 2.2 * dot(p, p));
}

/* The clay lamp of Jesus's time: a closed round body, a hole for oil, and the wick in a spout. */
void spoutedLamp(vec2 p, float shown, inout float tone, inout vec3 fire) {
  if (abs(p.x) > 1.6 || abs(p.y) > 1.2) return;
  float body = length((p - vec2(0.62, -0.22)) / vec2(0.62, 0.26));
  vec2 s = p - vec2(0.06, -0.1);
  float along = clamp(dot(s, vec2(0.96, -0.28)), 0.0, 0.5);
  float spout = length(s - vec2(0.96, -0.28) * along) / 0.13;
  float loop_ = abs(length((p - vec2(1.27, -0.1)) / vec2(0.16, 0.17)) - 0.75) / 0.3;
  float solid = smoothstep(1.06, 0.94, min(min(body, spout), loop_));
  float up = clamp(0.5 + (p.y + 0.24) * 2.0, 0.0, 1.0);
  tone = mix(tone, (0.12 + 0.5 * up) * mix(0.05, 0.8, uDay), solid * shown);
  fire = mix(fire, byFlame(p * 1.4) * (0.1 + 0.5 * up), solid * shown);
}

/* The leaf boat of the Ganges, heaped with marigolds. */
void leafBoat(vec2 p, float shown, inout float tone, inout vec3 fire) {
  if (abs(p.x) > 1.9 || p.y > 1.0 || p.y < -1.2) return;
  float t = p.x / 1.62;
  float rim = 0.34 * t * t - 0.06;
  float keel = 0.42 * t * t - 0.62 + 0.5 * pow(abs(t), 5.0);
  float hull = smoothstep(0.03, -0.03, p.y - rim) * smoothstep(-0.03, 0.03, p.y - keel) * step(abs(t), 1.0);
  float vein = 0.75 + 0.25 * sin(p.x * 14.0 + p.y * 5.0 * sign(p.x));
  tone = mix(tone, (0.16 + 0.24 * (p.y - keel)) * vein * mix(0.08, 1.0, uDay), hull * shown);
  fire = mix(fire, byFlame(p) * 0.24 * vein, hull * shown);
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float x = (n - 3.5) * 0.34 + 0.05 * sin(n * 5.0);
    vec2 d = p - vec2(x, 0.34 * x * x / 2.62 + 0.0 + 0.07 * mod(n, 2.0));
    float r = length(d) / 0.21;
    if (r > 1.1) continue;
    float ruffle = 0.62 + 0.38 * sin(r * 13.0 + sin(atan(d.y, d.x) * 7.0 + n) * 1.3);
    float bloom = smoothstep(1.0, 0.86, r + 0.09 * sin(atan(d.y, d.x) * 9.0 + n)) * shown;
    tone = mix(tone, ruffle * (0.95 - 0.35 * r) * mix(0.05, 0.85, uDay), bloom);
    fire = mix(fire, mix(FLAME, CORE, 0.25) * ruffle * (0.95 - 0.4 * r) * mix(0.9, 0.45, uDay) * 1.3 / (1.0 + 0.7 * dot(p, p)), bloom);
  }
}

/* An open rose, afloat. */
void rose(vec2 p, float shown, inout float tone, inout vec3 fire) {
  vec2 d = (p - vec2(0.0, -0.2)) / vec2(1.12, 0.5);
  float r = length(d);
  if (r > 1.25) return;
  float turn = atan(d.y, d.x);
  float edge = 1.0 + 0.07 * cos(turn * 5.0 + 0.6);
  float layer = r / edge * 3.4 + 0.32 * sin(turn * 2.5 + floor(r * 3.4) * 2.1);
  float curl = pow(fract(layer), 1.6);
  float open_ = smoothstep(1.0, 0.94, r / edge) * shown;
  float petal = 0.3 + 0.7 * curl;
  tone = mix(tone, petal * mix(0.04, 0.8, uDay) * (0.7 + 0.3 * d.y), open_);
  fire = mix(fire, mix(EMBER, FLAME, 0.35 + 0.5 * curl) * petal * mix(1.15, 0.4, uDay) / (1.0 + 1.6 * r * r), open_);
}

/* The light each lamp lays on the water, and the light of the flame being carried over it. */
void streaks(vec2 q, float shore, float wave, inout vec3 fire) {
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w > 0.0) fire += lampStreak(q, vec4(lamp.x, max(lamp.y, shore + 0.004), min(0.022, lamp.z * 0.8), 1.0), wave) * 0.85;
  }
  if (uHand.w > 0.0) fire += lampStreak(q, vec4(uHand.x, max(uHand.y, shore + 0.004), uHand.z * 0.8, 1.0), wave) * 1.5;
}
