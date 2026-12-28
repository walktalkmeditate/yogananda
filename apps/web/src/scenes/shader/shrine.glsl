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
  vec2 light = catchLight(slope, h, lamp.xy - vec2(0.0, lamp.z * 0.55) - px, across * 1.15);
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
  float worn = 0.6 + 0.55 * noise(px / tall * 7.0);
  tone = mix(tone, worn * (light.x * mix(0.03, 0.34, uDay)) + 0.02, 0.9);
  fire += mix(EMBER, FLAME, 0.5) * light.y * worn * 0.95 * lit * mix(0.62, 1.0, uLamps);
}

/* A stick of incense standing at `foot`, `tall` high, with its thread of smoke. */
void incense(vec2 px, vec2 foot, float tall, inout float tone, inout vec3 fire) {
  vec2 d = vec2(px.x - foot.x, foot.y - px.y) / tall;
  if (abs(d.x) > 1.6 || d.y < -0.2 || d.y > 6.0) return;
  float lean = 0.1 * d.y;
  float stick = smoothstep(0.022, 0.008, abs(d.x - lean)) * step(0.0, d.y) * step(d.y, 1.0);
  tone = mix(tone, mix(0.05, 0.3, uDay), stick);
  float cup = smoothstep(0.02, -0.02, length(vec2(d.x, (d.y - 0.0) * 1.5)) - 0.15) * step(0.0, d.y);
  tone = mix(tone, mix(0.04, 0.34, uDay) * (1.0 - 1.8 * abs(d.x)), cup);
  vec2 tip = d - vec2(0.1, 1.0);
  fire += EMBER * smoothstep(0.045, 0.01, length(tip)) * (1.1 + 0.4 * noise(vec2(uTime * 1.3, 4.0)));

  float up = tip.y;
  if (up <= 0.0) return;
  float veil = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float curl = 0.05 * sin(up * 3.4 - uTime * 0.9 + k * 0.8) * smoothstep(0.3, 1.8, up);
    curl += 0.62 * (noise(vec2(up * 0.85 - uTime * 0.21, k * 0.55)) - 0.5) * smoothstep(0.5, 3.6, up);
    float wide = 0.014 + 0.026 * up * (1.0 + 0.5 * k);
    veil += exp(-sq((tip.x - curl - uWind * 0.05 * up * up) / wide)) * (1.0 - 0.2 * k) * (0.55 + 0.45 * noise(vec2(up * 2.3 - uTime * 0.7, k * 5.0)));
  }
  veil *= smoothstep(5.0, 1.2, up) * 0.3;
  tone = mix(tone, mix(0.3, 0.98, uDay), clamp(veil, 0.0, 0.6));
  fire += FLAME * veil * 0.09 * uLamps * exp(-up * 0.8);
}

/* A small clay cup of oil and one flame, standing at `foot`. */
void oilLamp(vec2 px, vec2 foot, float size, float beat, float lit, inout float tone, inout vec3 fire) {
  vec2 p = vec2(px.x - foot.x, foot.y - px.y) / size;
  if (abs(p.x) > 1.2 || p.y < -0.8 || p.y > 2.0) return;
  float flick = 0.86 + 0.2 * (noise(vec2(uTime * 5.0, beat)) - 0.5) + 0.22 * (noise(vec2(uTime * 1.9, beat + 7.0)) - 0.5);
  float rim = length(vec2(p.x, (p.y + 0.02) * 3.7)) - 0.42;
  float bowl = max(length(vec2(p.x * 0.96, (p.y + 0.02) * 1.42)) - 0.42, p.y + 0.02);
  float shadow = exp(-sq(p.x / 0.5)) * exp(-sq((p.y + 0.33) / 0.055));
  tone *= 1.0 - 0.75 * shadow;
  float clay = smoothstep(0.012, -0.012, bowl) * step(-0.31, p.y);
  float clayTone = mix(0.05, 0.34, uDay) * (0.7 + 0.5 * noise(p * 14.0));
  tone = mix(tone, clayTone * (1.0 - 0.6 * smoothstep(0.1, 0.44, abs(p.x))), clay);
  fire = mix(fire, EMBER * 0.13 * flick * smoothstep(-0.31, 0.0, p.y) * lit, clay);
  float oil = smoothstep(0.012, -0.012, rim);
  tone = mix(tone, mix(0.03, 0.13, uDay), oil);
  fire = mix(fire, FLAME * 0.75 * flick * exp(-abs(p.x) * 3.4) * lit, oil);
  vec4 f = flame(vec2(p.x, p.y + 0.01) / (1.02 * mix(0.35, 1.0, lit)), beat, uWind);
  f.a *= smoothstep(0.0, 0.15, lit);
  fire = mix(fire, f.rgb * 1.2, f.a);
  tone = mix(tone, 0.0, f.a);
}
