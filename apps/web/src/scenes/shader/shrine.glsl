/* A row of carved lotus petals: `u` counts petals along the row, `v` runs from their roots to their tips. */
float petals(float u, float v) {
  float x = abs(fract(u) - 0.5) * 2.0;
  float reach = 0.97 * sqrt(max(0.0, 1.0 - v * v * v)) * smoothstep(-0.5, 0.35, v);
  float front = smoothstep(0.0, 0.2, reach - x) * (0.62 + 0.3 * (1.0 - x));
  float heart = smoothstep(0.0, 0.16, reach * 0.62 - x) * smoothstep(0.86, 0.7, v) * 0.2;
  float y = abs(fract(u + 0.5) - 0.5) * 2.0;
  float behind = smoothstep(0.0, 0.2, 0.9 * sqrt(max(0.0, 1.0 - v * v)) - y) * 0.42;
  return max(front + heart, behind);
}

/* The frame's carving at `v` across it, 0 at the picture and 1 outside, and `s` along it in frame widths. */
float carving(float v, float s) {
  if (v < 0.13) return 0.95 * sqrt(max(0.0, 1.0 - sq((v - 0.065) / 0.065)));
  if (v < 0.34) {
    vec2 bead = vec2((fract(s / 0.21) - 0.5) * 2.1, (v - 0.235) / 0.095);
    return 0.16 + 0.72 * sqrt(max(0.0, 1.0 - dot(bead, bead)));
  }
  if (v < 0.9) return 0.12 + 0.82 * petals(s / 0.5, (v - 0.34) / 0.56);
  return 0.35 + 0.6 * sqrt(max(0.0, 1.0 - sq((v - 0.95) / 0.05)));
}

/* Distance outside a picture with a round arched top, in x, and distance along its edge from the crown, in y. */
vec2 archway(vec2 px, vec4 rect) {
  float r = (rect.z - rect.x) * 0.5;
  vec2 p = px - vec2(rect.x + r, rect.y + r);
  if (p.y < 0.0) return vec2(length(p) - r, atan(p.x, -p.y) * r);
  return vec2(abs(p.x) - r, sign(p.x) * (1.5707963 * r + p.y));
}

/* The frame grows into a point at its crown. */
float frameWidth(float s, float wide) {
  return wide * (1.0 + 1.05 * exp(-abs(s) / (wide * 0.95)));
}

float relief(vec2 px, vec4 rect, float wide) {
  vec2 a = archway(px, rect);
  return carving(clamp(a.x / frameWidth(a.y, wide), 0.0, 1.0), a.y / wide);
}

/* How a carved surface catches the sky in x and a flame in y. */
vec2 catchLight(vec2 slope, float height, vec2 toLamp, float far) {
  vec3 n = normalize(vec3(-slope, 0.72));
  float sky = max(0.0, dot(n, normalize(vec3(-0.42, -0.72, 0.62))));
  vec3 lamp = normalize(vec3(toLamp, far * 0.5));
  float flame_ = max(0.0, dot(n, lamp)) / (1.0 + 2.6 * sq(length(toLamp) / far));
  float deep = 0.35 + 0.65 * smoothstep(0.0, 0.5, height);
  return vec2(sky, flame_) * deep;
}

/* The arched, carved frame around a picture, and the light behind it. */
void shrine(vec2 px, vec4 rect, float wide, vec3 lamp, float lit, float glory, inout float tone, inout vec3 fire) {
  float across = rect.z - rect.x;
  if (px.x < rect.x - across * 1.6 || px.x > rect.z + across * 1.6 || px.y < rect.y - across * 1.3 || px.y > rect.w + wide) return;
  vec2 a = archway(px, rect);
  float full = frameWidth(a.y, wide);

  if (a.x > full && px.y < rect.w) {
    vec2 from = px - vec2(rect.x + across * 0.5, rect.y + across * 0.62);
    float out_ = (a.x - full) / across;
    float turn = atan(from.x, -from.y) * 30.0 / 3.14159;
    float thin = pow(abs(cos(turn * 3.14159)), 34.0);
    float broad = pow(abs(cos((turn * 0.5 + 0.25) * 3.14159)), 10.0);
    float up = smoothstep(0.25, -0.3, from.y / across);
    float breath = 0.78 + 0.22 * sin(uTime * 0.5712);
    float rays = (thin * exp(-out_ * 4.6) + broad * 0.4 * exp(-out_ * 3.0)) * up;
    float halo = 0.55 * exp(-out_ * 7.0) * (0.35 + 0.65 * up);
    float shine = (rays * 0.75 + halo) * breath * glory;
    fire += mix(EMBER, FLAME, 0.72) * shine * mix(0.34, 0.62, uLamps) * lit;
    tone += (rays * 0.5 + halo * 0.35) * breath * glory * 0.3 * uDay;
    return;
  }
  if (px.y > rect.w) {
    float side = max(rect.x - px.x, px.x - rect.z);
    if (side > wide * 1.35) return;
  } else if (a.x <= 0.0) return;

  float e = max(1.0, wide * 0.035);
  float h;
  vec2 slope;
  if (px.y > rect.w) {
    float v = (px.y - rect.w) / wide;
    h = 0.75 * sqrt(max(0.0, 1.0 - sq((v - 0.5) / 0.5)));
    slope = vec2(0.0, (v - 0.5) * 1.6);
  } else {
    h = relief(px, rect, wide);
    slope = vec2(relief(px + vec2(e, 0.0), rect, wide) - h, relief(px + vec2(0.0, e), rect, wide) - h) * wide / e * 0.34;
  }
  /* A lamp that stands far off is a brighter one, so the frame is never left dark. */
  float far = max(across * 1.15, 0.95 * length(lamp.xy - vec2(rect.x + across * 0.5, rect.w - across * 0.6)));
  vec2 light = catchLight(slope, h, lamp.xy - vec2(0.0, lamp.z * 0.55) - px, far);
  if (uHand.w > 0.0) light.y += 1.5 * catchLight(slope, h, pixelOf(uHand.xy) - px, across * 0.6).y;
  float worn = 0.72 + 0.4 * noise(px / wide * 9.0) + 0.16 * (noise(px / wide * 40.0) - 0.5);
  float stone = 0.6 * worn;
  float cover = px.y > rect.w ? 1.0 : smoothstep(0.0, 1.5, full - a.x);
  tone = mix(tone, stone * (light.x * mix(0.05, 0.92, uDay) + 0.05 * moonlight()) + 0.012, cover);
  float flick = 0.88 + 0.2 * (noise(vec2(uTime * 4.0, rect.x)) - 0.5);
  vec3 gold = mix(EMBER, FLAME, clamp(0.35 + light.y, 0.0, 1.0)) * light.y * (0.55 + 0.75 * worn) * 1.35;
  fire = mix(fire, gold * flick * lit * mix(0.62, 1.0, uLamps), cover);
}

/* Lotus carving along the front of a ledge, `v` from 0 at its top to 1. */
void molding(vec2 px, float v, float tall, vec3 lamp, float lit, inout float tone, inout vec3 fire) {
  if (v < 0.0 || v > 1.0) return;
  float u = px.x / (tall * 0.86);
  float e = 0.03;
  float h = petals(u, v);
  vec2 slope = vec2(petals(u + e, v) - h, petals(u, v + e) - h) / e * 0.22;
  vec2 light = catchLight(slope, h, lamp.xy - px, lamp.z * 3.4);
  if (uHand.w > 0.0) light.y += 1.4 * catchLight(slope, h, pixelOf(uHand.xy) - px, lamp.z * 2.6).y;
  float worn = 0.6 + 0.55 * noise(px / tall * 7.0);
  tone = mix(tone, worn * (light.x * mix(0.03, 0.34, uDay)) + 0.02, 0.9);
  fire += mix(EMBER, FLAME, 0.5) * light.y * worn * 0.95 * lit * mix(0.62, 1.0, uLamps);
}

/* A stick of incense standing at `foot`, `tall` high. Its smoke is drawn over the scene, since the air carries it. */
void incense(vec2 px, vec2 foot, float tall, inout float tone, inout vec3 fire) {
  vec2 d = vec2(px.x - foot.x, foot.y - px.y) / tall;
  if (abs(d.x) > 0.4 || d.y < -0.2 || d.y > 1.2) return;
  float stick = smoothstep(0.022, 0.008, abs(d.x - 0.1 * d.y)) * step(0.0, d.y) * step(d.y, 1.0);
  tone = mix(tone, mix(0.05, 0.3, uDay), stick);
  float cup = smoothstep(0.02, -0.02, length(vec2(d.x, d.y * 1.5)) - 0.15) * step(0.0, d.y);
  tone = mix(tone, mix(0.04, 0.34, uDay) * (1.0 - 1.8 * abs(d.x)), cup);
  fire += EMBER * smoothstep(0.045, 0.01, length(d - vec2(0.1, 1.0))) * (1.1 + 0.4 * noise(vec2(uTime * 1.3, 4.0)));
}

/*
 * What the flame burns in. The flame stands at the origin and is one unit tall, and `lit` is its light.
 * Each altar has its own, and `VESSEL` says which.
 */

/* The dark a vessel leaves where it meets the ledge. */
float standingShadow(vec2 p, float wide, float foot) {
  return 1.0 - 0.75 * exp(-sq(p.x / wide)) * exp(-sq((p.y - foot) / 0.055));
}

/* A pool of oil seen at a slant, with the flame's light on it. */
void oil(vec2 p, float wide, float lit, inout float tone, inout vec3 fire) {
  float pool = smoothstep(0.012, -0.012, length(vec2(p.x, (p.y + 0.02) * 3.7)) - wide);
  tone = mix(tone, mix(0.03, 0.13, uDay), pool);
  fire = mix(fire, FLAME * 0.75 * exp(-abs(p.x) * 3.4) * lit, pool);
}

/* Turned brass, `wide` across at this height. It shows the flame above it as a bright line, and the sky as another. */
void brass(vec2 p, float wide, float facing, float cover, float lit, inout float tone, inout vec3 fire) {
  float x = p.x / max(wide, 0.001);
  float round_ = sqrt(max(0.0, 1.0 - x * x));
  float line_ = exp(-sq((x - 0.12) / 0.2));
  float edge = smoothstep(0.55, 0.98, abs(x));
  tone = mix(tone, (0.08 + 0.5 * exp(-sq((x + 0.5) / 0.22)) + 0.2 * round_) * mix(0.06, 0.9, uDay), cover);
  vec3 gold = mix(EMBER * 0.8, FLAME, 0.45 + 0.55 * line_);
  fire = mix(fire, gold * (0.1 + 0.75 * line_ + 0.22 * edge + 0.16 * round_) * facing * lit, cover);
}

#if VESSEL == 0
/* A small clay cup. */
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  float bowl = max(length(vec2(p.x * 0.96, (p.y + 0.02) * 1.42)) - 0.42, p.y + 0.02);
  tone *= standingShadow(p, 0.5, -0.33);
  float clay = smoothstep(0.012, -0.012, bowl) * step(-0.31, p.y);
  float clayTone = mix(0.05, 0.34, uDay) * (0.7 + 0.5 * noise(p * 14.0));
  tone = mix(tone, clayTone * (1.0 - 0.6 * smoothstep(0.1, 0.44, abs(p.x))), clay);
  fire = mix(fire, EMBER * 0.13 * smoothstep(-0.31, 0.0, p.y) * lit, clay);
  oil(p, 0.42, lit, tone, fire);
}
#elif VESSEL == 1
/* The clay lamp of Galilee: a closed round body, a hole in its top for oil, and the wick at the end of a spout. */
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  tone *= standingShadow(p - vec2(0.36, 0.0), 0.6, -0.34);
  vec2 b = (p - vec2(0.42, -0.17)) / vec2(0.4, 0.17);
  vec2 way = vec2(0.953, -0.302);
  float along = clamp(dot(p - vec2(-0.02, -0.075), way), 0.0, 0.34);
  float spout = length(p - vec2(-0.02, -0.075) - way * along) - 0.088 - 0.06 * along;
  float loop_ = abs(length((p - vec2(0.86, -0.1)) / vec2(1.0, 1.15)) - 0.075) - 0.028;
  float body = (length(b) - 1.0) * 0.2;
  float solid = smoothstep(0.012, -0.012, min(min(body, spout), loop_));
  float up = clamp(0.5 + (p.y + 0.18) * 3.0, 0.0, 1.0);
  float worn = 0.72 + 0.5 * noise(p * 15.0);
  float ribs = 0.88 + 0.12 * sin(atan(b.y + 1.6, b.x) * 60.0) * step(body, 0.0);
  float near = 1.0 / (1.0 + 7.0 * dot(p, p));
  float edge = smoothstep(-0.05, 0.0, min(min(body, spout), loop_));
  tone = mix(tone, (0.12 + 0.6 * up) * worn * ribs * mix(0.06, 0.68, uDay) * (1.0 - 0.5 * edge), solid);
  fire = mix(fire, mix(EMBER, FLAME, 0.35 + 0.5 * near) * (0.07 + 1.35 * up * near) * worn * ribs * (1.0 - 0.6 * edge) * lit, solid);
  vec2 hole = (p - vec2(0.42, -0.035)) / vec2(0.1, 0.021);
  float dark = smoothstep(1.1, 0.8, length(hole));
  tone = mix(tone, 0.02, dark);
  fire = mix(fire, EMBER * 0.12 * lit, dark);
  float wick = smoothstep(0.014, 0.0, length((p - vec2(-0.02, 0.005)) / vec2(1.0, 0.45)) - 0.05);
  tone = mix(tone, 0.03, wick);
  fire = mix(fire, FLAME * 0.6 * lit, wick);
  fire += mix(FLAME, CORE, 0.3) * exp(-length((p - vec2(-0.02, 0.01)) * vec2(1.0, 1.5)) * 8.5) * 1.1 * lit;
}
#elif VESSEL == 2
/* A stone from the mountain, hollowed for oil, with a little snow still on it. */
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  tone *= standingShadow(p, 0.75, -0.36);
  float turn = atan(p.y + 0.2, p.x);
  float rough = 0.1 * (noise(vec2(turn * 2.2, 3.0)) - 0.5) + 0.045 * (noise(p * 13.0) - 0.5);
  float rock = max(length(vec2(p.x * 0.72, (p.y + 0.07) * 1.55)) - 0.46 - rough, -p.y - 0.36);
  float top = p.y + 0.015 + 0.05 * (noise(vec2(p.x * 6.0, 1.0)) - 0.5) - 0.07 * sq(p.x / 0.5);
  float stone = smoothstep(0.014, -0.014, max(rock, top));
  float facets = 0.5 + 0.5 * noise(p * vec2(7.0, 10.0)) + 0.35 * (noise(p * 30.0) - 0.5);
  float up = clamp(0.62 + p.y * 1.7, 0.0, 1.0);
  tone = mix(tone, facets * (0.14 + 0.5 * up) * mix(0.07, 0.95, uDay), stone);
  fire = mix(fire, mix(EMBER, FLAME, 0.4) * facets * (0.08 + 0.55 * up / (1.0 + 5.0 * dot(p, p))) * lit, stone);
  oil(p + vec2(0.0, 0.012), 0.3, lit, tone, fire);
  float snow = smoothstep(0.075, 0.02, abs(top + 0.045)) * smoothstep(0.34, 0.46, abs(p.x) + 0.12 * noise(p * 9.0)) * smoothstep(0.02, -0.02, rock);
  tone = mix(tone, mix(0.14, 0.97, uDay), snow);
  fire = mix(fire, mix(EMBER, FLAME, 0.7) * 0.75 * lit / (1.0 + 2.0 * dot(p, p)), snow);
}
#elif VESSEL == 3
/* A brass lamp on a turned stem, as it stands before an altar in Bengal. */
float stemWidth(float y) {
  if (y > -0.2) return 0.4 * sqrt(clamp((y + 0.2) / 0.18, 0.0, 1.0));
  float ring = 0.085 * exp(-sq((y + 0.27) / 0.035)) + 0.1 * exp(-sq((y + 0.62) / 0.055)) + 0.06 * exp(-sq((y + 0.76) / 0.022));
  float foot = 0.36 * smoothstep(-0.92, -1.22, y) + 0.09 * step(y, -1.22);
  return 0.045 + ring + foot;
}
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  tone *= standingShadow(p, 0.6, -1.34);
  if (p.y < -0.01 && p.y > -1.33) {
    float wide = stemWidth(p.y);
    float slope = stemWidth(p.y + 0.02) - wide;
    float cover = smoothstep(0.012, -0.012, abs(p.x) - wide);
    float facing = (0.55 + 0.45 * clamp(-slope * 26.0, -0.8, 1.0)) * (0.55 + 0.45 * smoothstep(-1.4, 0.0, p.y));
    brass(p, wide, facing, cover, lit * 1.15, tone, fire);
  }
  oil(p, 0.42, lit, tone, fire);
}
#elif VESSEL == 4
/* A brass lamp hung on three chains from one, the way lamps hang in the temples of Orissa. */
float links(vec2 p, float along) {
  float turn = 0.5 + 0.5 * sin(along * 62.0);
  return smoothstep(0.009, 0.0, abs(abs(p.x) - 0.017 * turn) - 0.007);
}
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  vec2 h = vec2(p.x + uSwing * p.y, p.y);
  const float RING = 1.72;
  float near = 1.0 / (1.0 + 0.55 * dot(p, p));
  float chain = h.y > RING ? links(h, h.y) : 0.0;
  if (h.y > 0.0 && h.y < RING) {
    float t = h.y / RING;
    chain = links(vec2(abs(h.x) - 0.44 * (1.0 - t), 0.0), h.y);
  }
  chain = max(chain, smoothstep(0.014, 0.0, abs(length(h - vec2(0.0, RING)) - 0.05) - 0.014));
  tone = mix(tone, 0.4 * mix(0.1, 0.8, uDay), chain * 0.9);
  fire = mix(fire, mix(EMBER, FLAME, 0.7) * (0.06 + 0.95 * near) * lit, chain * 0.9);
  if (h.y < 0.03 && h.y > -0.62) {
    float bowl = 0.47 * sqrt(clamp((h.y + 0.34) / 0.34, 0.0, 1.0));
    float drop_ = 0.07 * exp(-sq((h.y + 0.39) / 0.045)) + 0.035 * smoothstep(-0.58, -0.44, h.y);
    float wide = max(bowl, drop_) + 0.03 * step(-0.025, h.y);
    float cover = smoothstep(0.012, -0.012, abs(h.x) - wide);
    brass(h, wide, 0.42 + 0.5 * smoothstep(-0.4, 0.0, h.y), cover, lit * 1.1, tone, fire);
  }
  oil(h - vec2(0.0, 0.03), 0.45, lit, tone, fire);
}
#elif VESSEL == 5
/* An open lotus of thin alabaster, so the flame shines through its petals. */
void vessel(vec2 p, float lit, inout float tone, inout vec3 fire) {
  tone *= standingShadow(p, 0.6, -0.34);
  for (int row = 0; row < 2; row++) {
    float n = float(row);
    float tall = 0.52 - 0.1 * n;
    float v = (p.y + 0.34) / tall;
    if (v < 0.0 || v > 1.0) continue;
    float wide = (0.24 + (0.36 + 0.13 * n) * sqrt(v)) * (1.0 + 0.1 * v);
    float x = p.x / wide;
    if (abs(x) > 1.0) continue;
    float u = asin(x) * (2.1 + 0.35 * n) + 0.5 * n + 0.5;
    float h = petals(u, v);
    float leaf = smoothstep(0.02, 0.16, h);
    float through = (0.3 + 0.8 * smoothstep(0.0, 0.55, v)) * exp(-abs(x) * 0.7);
    float vein = 0.82 + 0.18 * cos((fract(u) - 0.5) * 34.0) * (1.0 - v);
    tone = mix(tone, (0.18 + 0.72 * h) * vein * mix(0.05, 0.85, uDay) * (1.0 - 0.35 * abs(x)), leaf);
    fire = mix(fire, mix(EMBER, mix(FLAME, CORE, 0.3 * v), 0.55 + 0.45 * v) * through * vein * (0.35 + 0.62 * h) * lit * (1.0 - 0.25 * n), leaf);
  }
}
#endif

/* The altar's lamp and its one flame, standing at `foot`. `body` is how the air has left the flame. */
void oilLamp(vec2 px, vec2 foot, float size, float beat, float lit, vec2 body, inout float tone, inout vec3 fire) {
  vec2 p = vec2(px.x - foot.x, foot.y - px.y) / size;
#if VESSEL == 4
  if (abs(p.x) < 0.3 && p.y >= 2.0) vessel(p, lit, tone, fire);
#endif
  /* Wide enough for a flame blown flat. */
  if (abs(p.x) > 2.7 || p.y < -1.5 || p.y > 2.0) return;
  float flick = 0.86 * uLife.x;
  vessel(p, flick * lit, tone, fire);
  vec2 grown = 1.02 * mix(0.35, 1.0, lit) * vec2(mix(1.3, 1.0, body.y), body.y / sqrt(1.0 + 0.3 * body.x * body.x));
  vec2 at = vec2(p.x, p.y + 0.01) / grown;
  float lean = body.x * mix(0.4, 1.0, clamp(body.y, 0.0, 1.0));
  vec4 f = flame(at, beat, lean);
  vec4 loose = wisp(at, beat, lean, uLife.y);
  f = mix(f, loose, loose.a * (1.0 - f.a));
  f.a *= smoothstep(0.0, 0.15, lit);
  fire = mix(fire, f.rgb * 1.2, f.a);
  tone = mix(tone, 0.0, f.a);
  vec4 w = wick(at);
  fire = mix(fire, w.rgb * mix(0.12, 1.0, lit), w.a);
  tone = mix(tone, 0.0, w.a);
  /* The glow in the air around it. Look long enough, in still air, and there is a ring in it. */
  float out_ = length((p - vec2(0.0, 0.46 * grown.y)) * vec2(1.0, 0.86));
  float edge = smoothstep(1.55, 0.85, out_);
  fire += mix(EMBER, FLAME, 0.62) * (0.34 * exp(-out_ * 2.7) * flick + 0.075 * uCalm * exp(-sq((out_ - 1.12) / 0.085))) * edge * lit * mix(0.55, 1.0, uLamps);
}
