/*
 * A mala in the dark, by the light of one lamp. The beads come down out of the night toward the flame, and the sign
 * carved in each fills with light when it is told.
 */
uniform sampler2D uSigns;
/* Each bead's middle, its radius, and how much light is in its carving. */
uniform vec4 uBeads[SEEN];
/* How far around the loop it is, which place on the sheet its sign has (none if it is turned away), whether it is the guru bead, and a number of its own. */
uniform vec4 uTurned[SEEN];
/* The middle of the loop, its radius, and half the thickness of the string. */
uniform vec4 uLoop;
/* The foot of the flame, how tall it is, and where the ledge under it begins. */
uniform vec4 uLampAt;
/* The light that comes when the last bead has been told, 0 to 1. */
uniform float uRound;

/* How deep the carving is at `uv`, 0 to 1 across the sign. A larger `blur` is softer. */
float carved(vec2 uv, float place, float blur) {
  if (place < 0.0) return 0.0;
  float within = smoothstep(0.5, 0.47, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
  return within * texture2D(uSigns, (vec2(mod(place, 4.0), floor(place / 4.0)) + clamp(uv, 0.02, 0.98)) / 4.0, blur).a;
}

/* Gold that a flame throws at this distance, in flames. */
float reaches(float away) {
  return 1.0 / (1.0 + 0.3 * away + 0.075 * away * away);
}

void bead(vec2 px, vec4 at, vec4 turned, vec3 flameAt, float flick, inout float tone, inout vec3 fire) {
  vec2 p = vec2(px.x - at.x, at.y - px.y) / at.z;
  float r2 = dot(p, p);
  if (r2 > 1.1) return;
  float cover = smoothstep(1.0, 1.0 - 2.2 / at.z, sqrt(r2));
  vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r2)));

  /* The bead's own frame: it hangs along the string, and rolls as it comes. */
  float c = cos(turned.x);
  float s = sin(turned.x);
  vec3 own = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z);
  float roll = clamp(turned.x * 2.1, -1.35, 1.35);
  float rc = cos(roll);
  float rs = sin(roll);
  vec3 m = vec3(own.x, rc * own.y - rs * own.z, rs * own.y + rc * own.z);

  /* Dark, close wood, worn smooth by hands. */
  float seed = turned.w * 7.31;
  float rings = noise(vec2(length(vec2(m.x * 1.4 + 0.35, m.z * 1.1)) * 13.0 + seed, m.y * 1.3 + seed));
  float grain = noise(vec2(m.x * 34.0 + seed, m.y * 4.0)) * 0.5 + rings * 0.7;
  float wood = 0.42 + 0.55 * grain;

  vec2 uv = vec2(m.x, -m.y) / 1.36 + 0.5;
  float facing = smoothstep(0.1, 0.4, m.z);
  float deep = carved(uv, turned.y, 0.0) * facing;
  float e = 0.022;
  vec2 slope = vec2(carved(uv + vec2(e, 0.0), turned.y, 0.4) - carved(uv - vec2(e, 0.0), turned.y, 0.4), carved(uv - vec2(0.0, e), turned.y, 0.4) - carved(uv + vec2(0.0, e), turned.y, 0.4)) * facing;
  vec3 lean = vec3(c * slope.x + s * slope.y, -s * slope.x + c * slope.y, 0.0);
  vec3 bumped = normalize(n + lean * 0.62 + 0.05 * vec3(noise(m.xy * 21.0 + seed) - 0.5, noise(m.xy * 21.0 + seed + 9.0) - 0.5, 0.0));

  vec3 toFlame = vec3(flameAt.x - px.x, px.y - flameAt.y, flameAt.z) / at.z - vec3(0.0, 0.0, n.z);
  float away = length(toFlame) * at.z / uLampAt.z;
  vec3 l = normalize(toFlame);
  float lit = max(0.0, dot(bumped, l) * 0.88 + 0.12) * reaches(away) * flick;
  float gloss = pow(max(0.0, dot(reflect(-l, bumped), vec3(0.0, 0.0, 1.0))), 26.0) * reaches(away) * flick;

  /* Where it touches the next one, there is no light. */
  float between = 1.0 - 0.7 * smoothstep(0.62, 1.0, abs(own.y)) * smoothstep(0.75, 0.1, abs(own.x));
  float hollow = 1.0 - 0.62 * deep;
  vec3 gold = mix(EMBER, FLAME, clamp(0.38 + lit * 0.7, 0.0, 1.0)) * lit * wood * 2.3 * hollow + CORE * gloss * 0.62 * hollow;
  float silver = (0.035 + 0.11 * max(0.0, dot(bumped, normalize(vec3(0.5, 0.74, 0.45)))) + 0.16 * pow(max(0.0, dot(reflect(vec3(-0.5, -0.74, -0.45), bumped), vec3(0.0, 0.0, 1.0))), 14.0)) * wood * hollow;

  /* The light in the carving, and what of it falls on the wood beside it. */
  float glow = at.w;
  float soft = carved(uv, turned.y, 3.6) * facing;
  float breath = 0.9 + 0.1 * sin(uTime * 1.1);
  /* It lies in the groove as in a coal: brightest down the middle, orange where the walls are, and never quite even. */
  float middle = smoothstep(0.45, 0.98, carved(uv, turned.y, 2.1) * facing);
  float wall = clamp(length(slope), 0.0, 1.0);
  float coal = 0.8 + 0.4 * noise(m.xy * 5.0 + vec2(seed, -uTime * 0.35));
  vec3 burning = mix(mix(EMBER, FLAME, 0.7), mix(FLAME, CORE, 0.8), middle * coal) * (0.82 + 0.34 * middle) * (1.0 - 0.45 * wall);
  vec3 within = burning * deep + mix(EMBER, FLAME, 0.45) * soft * 0.55;
  within += mix(EMBER, FLAME, 0.3) * 0.16 * pow(1.0 - n.z, 1.5);

  tone = mix(tone, silver * between, cover);
  fire = mix(fire, gold * between + within * glow * breath, cover);
}

/* The threads that hang from the guru bead, bound twice. */
void tassel(vec2 px, vec4 at, vec3 flameAt, float flick, inout float tone, inout vec3 fire) {
  vec2 p = vec2(px.x - at.x + at.z * 0.96, px.y - at.y - at.z * 0.18) / at.z;
  p.x += 0.1 * sin(uTime * 0.7) * p.y * (1.0 - 0.8 * uCalm) * 0.4;
  if (p.x < -0.8 || p.x > 1.0 || p.y < -0.3 || p.y > 2.6) return;
  float cord = smoothstep(0.075, 0.04, abs(p.x - 0.34 * exp(-p.y * 5.0) + 0.05)) * step(p.y, 0.4) * step(-0.12, p.y);
  float knot = smoothstep(0.19, 0.14, length((p - vec2(-0.05, 0.42)) * vec2(1.0, 0.85)));
  float wide = 0.12 + 0.2 * smoothstep(0.5, 1.1, p.y) + 0.05 * p.y;
  float x = (p.x + 0.05) / wide;
  float hair = noise(vec2(x * 17.0 + 3.0, p.y * 0.8)) * 0.6 + noise(vec2(x * 41.0, p.y * 1.2)) * 0.4;
  float ends = 2.05 + 0.24 * noise(vec2(x * 15.0, 2.0)) - 0.16 * x * x;
  float hangs = smoothstep(1.0, 0.86, abs(x)) * smoothstep(0.5, 0.56, p.y) * smoothstep(ends, ends - 0.08, p.y);
  float bound = exp(-sq((p.y - 0.74) / 0.05));
  float on = max(max(cord, knot), hangs);
  if (on <= 0.0) return;
  float round_ = sqrt(max(0.0, 1.0 - min(1.0, x * x)));
  float away = length(vec2(px.x - flameAt.x, px.y - flameAt.y)) / uLampAt.z;
  float lit = reaches(away) * flick * (0.35 + 0.65 * max(0.0, 0.5 + 0.5 * p.y / 2.0)) * (0.4 + 0.9 * hair) * mix(0.5, 1.0, round_);
  tone = mix(tone, 0.035 * (0.4 + hair), on);
  fire = mix(fire, mix(EMBER, FLAME, 0.35 + 0.5 * bound) * lit * (1.5 + 1.2 * bound + 0.8 * knot) + EMBER * 0.14 * at.w * hair, on);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  float size = uLampAt.z;
  float flick = 0.9 + 0.16 * (noise(vec2(uTime * 4.2, 3.0)) - 0.5) * (1.0 - 0.8 * uCalm) + 0.14 * (noise(vec2(uTime * 1.7, 9.0)) - 0.5);
  vec3 flameAt = vec3(uLampAt.x + uBody.x * size * 0.3, uLampAt.y - size * 0.5, size * 1.15);
  float from = length(px - flameAt.xy) / size;

  /* A plastered wall, not far behind. The beads stand between it and the lamp. */
  vec2 g = px / size;
  float plaster = 0.55 + 0.35 * cloud(g * 0.9) + 0.22 * noise(g * 7.0) + 0.12 * noise(g * 31.0);
  float shade = 0.0;
  for (int i = 0; i < SEEN; i++) {
    vec4 at = uBeads[i];
    if (at.z <= 0.0) continue;
    vec2 thrown = at.xy + (at.xy - flameAt.xy) * 0.2;
    shade = max(shade, smoothstep(1.55, 0.7, length(px - thrown) / at.z) * smoothstep(9.0, 2.0, length(thrown - flameAt.xy) / size));
  }
  float tone = 0.008 + 0.012 * plaster * smoothstep(1.0, 0.0, px.y / uSize.y);
  float onWall = (0.42 * exp(-from * 0.62) + 0.1 * exp(-from * 0.2)) * flick * (1.0 - 0.72 * shade);
  vec3 fire = mix(EMBER, FLAME, clamp(0.25 + onWall, 0.0, 0.8)) * onWall * plaster;
  fire += mix(EMBER, FLAME, 0.6) * uRound * (0.1 + 0.42 * exp(-length((px - vec2(uBeads[0].x, uBeads[0].y)) / uSize.y) * 2.6)) * plaster;

  /* The ledge the lamp stands on. */
  float under = px.y - uLampAt.w;
  if (under > 0.0) {
    float back = clamp(under / max(1.0, uSize.y - uLampAt.w), 0.0, 1.0);
    vec2 d = (px - uLampAt.xy) / size * vec2(0.55, 1.9);
    float pool = exp(-length(d) * 0.9) * flick;
    float stone = 0.35 + 0.5 * cloud(vec2(g.x * 2.0, g.y * 6.0)) + 0.3 * noise(vec2(g.x * 22.0, g.y * 60.0));
    tone = 0.01 + 0.014 * stone;
    fire = mix(EMBER, FLAME, 0.55) * pool * stone * (0.95 - 0.5 * back) + mix(EMBER, FLAME, 0.6) * uRound * 0.12 * stone;
    fire *= smoothstep(0.0, 2.0, under);
  }

  /* The string. */
  float off = abs(length(px - uLoop.xy) - uLoop.z);
  float string_ = smoothstep(uLoop.w + 0.7, uLoop.w - 0.7, off) * step(px.x, uLoop.x);
  float twist = 0.6 + 0.5 * sin(atan(px.y - uLoop.y, uLoop.x - px.x) * uLoop.z / uLoop.w * 0.9);
  tone = mix(tone, 0.05 * twist, string_);
  fire = mix(fire, mix(EMBER, FLAME, 0.5) * reaches(from) * twist * 0.9 * flick, string_);

  oilLamp(px, uLampAt.xy, size, 2.0, 1.0, uBody, tone, fire);
  for (int i = 0; i < SEEN; i++) {
    if (uBeads[i].z <= 0.0) continue;
    if (uTurned[i].z > 0.5) tassel(px, uBeads[i], flameAt, flick, tone, fire);
    bead(px, uBeads[i], uTurned[i], flameAt, flick, tone, fire);
  }

  vec2 edge = px / uSize - 0.5;
  tone *= 1.0 - 0.9 * dot(edge, edge);
  tone += (hash(floor(px) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5) * 0.014;
  gl_FragColor = vec4(SILVER * clamp(tone, 0.0, 1.0) + fire, 1.0);
}
