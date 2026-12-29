/* One altar for all five: a carved arch that rises to a point, open to the country and the sky behind it. */
uniform vec4 uPictures[ICONS];
uniform vec4 uWicks[ICONS];
uniform vec4 uBodies[ICONS];
uniform float uToday;
/* How far the carved eye over the altar has woken, 0 to 1. */
uniform float uAwake;

/* How far the room has dimmed around the flame lifted in arati, and whether the lamps wait for the morning's flame. */
uniform float uArati;
uniform float uWaiting;
/* The incense: its foot, how tall a whole stick is, and how much of one stands there. Then whether it burns, whether it has burned out, and how far it leans. */
uniform vec4 uStick;
uniform vec4 uStickBurns;
/* The light that rises when it is out. */
uniform float uRisen;

/* The sun rises and sets behind the middle of the altar. */
const float SUN_X = 1.2;
/* How far below the scene's horizon the water ends, how tall the snows stand, and how far the land has come into view. */
uniform float uSea;
uniform float uTall;
uniform float uArrived;
/* How far the star over the altar has opened for someone who sits still, 0 to 1. */
uniform float uOpen;

/* The screen's middle, half width and crown, and the width of its center picture. */
void measure(out float mid, out float half_, out float crown, out float across) {
  float left = 1e5;
  float right = -1e5;
  for (int i = 0; i < ICONS; i++) {
    left = min(left, uPictures[i].x);
    right = max(right, uPictures[i].z);
  }
  vec4 center = uPictures[CENTER];
  across = center.z - center.x;
  mid = (center.x + center.z) * 0.5;
  half_ = min((right - left) * 0.5 + across * 0.4, uSize.x * 0.5 - across * 0.03);
  crown = center.y - across * 0.98;
}

float skyline(float x, float mid, float half_, float crown, float across) {
  float away = abs(x - mid) / half_;
  float shoulder = clamp((away - 0.55) / 0.45, 0.0, 1.0);
  return crown + across * (0.52 * (1.0 - exp(-away * 5.5)) + 0.16 * away + 0.75 * (1.0 - sqrt(max(0.0, 1.0 - shoulder * shoulder))));
}

float eyeRelief(vec2 p) {
  float r = length(p);
  return max(exp(-sq((r - 1.0) / 0.11)), max(0.55 * smoothstep(0.03, -0.03, star(p, 0.46)), 0.35 * exp(-sq((r - 0.78) / 0.04))));
}


uniform sampler2D uTerrain;
uniform sampler2D uCity;
uniform sampler2D uCityLights;
uniform sampler2D uBluff;
uniform sampler2D uBluffLights;
uniform sampler2D uBeach;
uniform sampler2D uFishingBoat;

float daylight() { return mix(0.05, 1.02, pow(uDay, 1.15)) * (1.0 - 0.28 * lowSun()) + 0.17 * moonlight(); }
float lampLit() { return uLamps * (1.0 - smoothstep(0.35, 0.75, uDay)) * 1.25; }
float inside(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }

/*
 * All five places as one country: tone in x, firelight in y, cover in z, and sunlight on the snows in w.
 * `sides` is how far the window reaches to the left and the right of the middle, and the land with it.
 */
vec4 country(vec2 r, vec2 sides, float air) {
  vec4 seen = vec4(0.0);

  /* The snows, highest behind Babaji. */
  vec2 q = vec2(1.467 - (r.x + 0.34) / (1.12 * uTall), r.y / (1.28 * uTall) + 0.02);
  vec2 uv = vec2(q.x / 2.4, 1.0 - (q.y + 0.62) / 1.04);
  if (inside(uv) > 0.0 && r.y < 0.02) {
    vec4 t = texture2D(uTerrain, uv);
    t.xyz /= max(t.a, 0.004);
    float far = t.z * 22.0;
    float level = 1.02 - q.y * far / 1.32;
    float peaks = smoothstep(1.3, 2.4, level);
    float lit = mix(t.y * 0.85, t.x * 1.1, 0.62) * mix(0.05, 1.12, uDay) * (1.0 - 0.35 * lowSun()) + (0.35 * t.y + 0.4 * t.x) * moonlight() * (0.35 + 0.65 * peaks);
    float haze = 1.0 - exp(-far * mix(0.03, 0.07, uDay));
    float mist = smoothstep(-0.26 * uTall, -0.02, r.y + 0.05 * (cloud(vec2(r.x * 2.2 - uTime * 0.01, r.y * 5.0)) - 0.4));
    float tone = mix(mix(lit, air * 0.9, haze * mix(1.0, 0.3, peaks)), air * 0.94, mist);
    seen = vec4(tone, 0.0, t.a, (0.25 + 0.75 * peaks) * (0.25 * t.y + t.x) * lowSun() * (1.0 - mist) * t.a);
  }
  /* Benares, from the near ghats on the left, away to nothing. */
  float wide = max(1.0, sides.x / 1.14);
  vec2 c = vec2(2.4 - (r.x + 1.16 * wide) / (0.64 * wide), r.y / (0.95 * sqrt(wide)));
  uv = vec2(c.x / 2.4, (c.y + 0.62) / 0.82);
  float s = pow(clamp(c.x / 2.4, 0.0, 1.0), 1.55);
  if (inside(uv) > 0.0 && c.y < 0.17 * s + 0.002) {
    vec4 t = texture2D(uCity, uv);
    float lit = t.r * (0.8 + 0.3 * noise(c * vec2(60.0, 30.0))) * daylight();
    float veil = clamp(mix(0.9, 0.04, pow(s, 0.42)), 0.0, 1.0);
    seen = mix(seen, vec4(mix(lit, air * 0.95, veil), 0.0, 1.0, 0.0), t.a);
    seen.y += texture2D(uCityLights, uv).r * lampLit() * (1.0 - veil * 0.6);
  }
  /* Palms on the shore at Puri. */
  vec2 h = vec2(1.33 + (r.x - 0.2) / 1.1, r.y / 1.1 + 0.085);
  uv = (h - vec2(0.7, -0.3)) / vec2(1.25, 0.75);
  if (h.x > 1.2 && h.x < 1.5 && h.y < 0.1 && h.y > -0.3) {
    vec4 t = texture2D(uBeach, uv);
    seen = mix(seen, vec4(mix(t.r * daylight(), air, 0.32), 0.0, 1.0, 0.0), t.a);
  }
  /* The bluff at Encinitas, coming in from the right. */
  wide = max(0.8, (sides.y - 0.44) / 1.1);
  vec2 b = vec2(1.72 - (r.x - 0.46) / wide, (r.y + 0.25 * wide) / wide);
  uv = (b - vec2(0.6, -0.34)) / vec2(1.3, 0.8);
  if (inside(uv) > 0.0) {
    vec4 t = texture2D(uBluff, uv);
    float lit = t.r * (0.8 + 0.4 * noise(b * vec2(70.0, 26.0)) * noise(b * vec2(170.0, 60.0))) * daylight();
    seen = mix(seen, vec4(mix(lit, air, 0.12), 0.0, 1.0, 0.0), t.a);
    seen.y += texture2D(uBluffLights, uv).r * lampLit();
  }
  seen.yzw *= uArrived;
  return seen;
}

/* The gold of a sun that is near the horizon, behind the one in the middle. */
vec3 gold(vec2 r) {
  float up = max(0.0, -r.y);
  float low = lowSun();
  vec3 g = mix(EMBER, FLAME, 0.7) * low * 0.5 * exp(-up * 2.1) * exp(-sq(r.x * 0.95));
  g += mix(FLAME, CORE, 0.55) * low * 0.7 * exp(-length(r + vec2(0.0, uSun * 1.1)) * 4.5);
  return g;
}

float skyOver(vec2 r, vec2 q) {
  float night = 1.0 - smoothstep(0.1, 0.4, uDay);
  float along = r.x * 0.86 - r.y * 0.5;
  float off = r.x * 0.5 + r.y * 0.86 + 0.6 * mix(1.0, uTall, 0.8) + 0.07 * (cloud(vec2(along * 2.0, 3.0)) - 0.5);
  float band = exp(-sq(off / 0.2));
  float dust = smoothstep(0.4, 0.62, cloud(vec2(along * 3.1 + 5.0, off * 7.0 + 2.0))) * exp(-sq(off / 0.085));
  float milky = band * (0.3 + 1.1 * cloud(vec2(along * 4.0, off * 6.0) + 4.0)) * (1.0 - 0.75 * dust) * 0.3;
  milky += stars(vec2(r.x + 1.2, r.y - 0.1) * 1.9) * band * 0.9;
  milky *= uStars * smoothstep(0.0, -0.4, r.y);
  return cloudySky(vec2(r.x + 1.2, r.y * 0.75), 1.2, -0.02) + stars(vec2(r.x + 1.2, r.y * 0.9 - 0.05)) * uStars * 1.25 + milky + moon(q) * night;
}

/* The eye as wide as the sky, `p` one at its ring, and the star in the middle of it, `s` one at the carved star's rim. */
vec3 openedEye(vec2 p, vec2 s) {
  float r = length(p);
  float ring = exp(-sq((r - 1.0) / 0.017));
  vec3 light = mix(FLAME, CORE, 0.5) * (0.62 * ring + 0.2 * exp(-abs(r - 1.0) * 11.0));
  float opal = cloud(p * 2.2 + vec2(uTime * 0.012, 5.0 - uTime * 0.008));
  vec3 blue = mix(vec3(0.055, 0.13, 0.46), vec3(0.012, 0.03, 0.17), smoothstep(0.0, 0.95, r)) * (0.55 + 0.9 * opal);
  light += blue * smoothstep(1.0, 0.93, r);

  float away = length(s);
  float edge = star(s, 0.62);
  float turn = atan(s.x, s.y);
  float rays = pow(abs(cos(turn * 2.5)), 90.0) * exp(-away * 0.75) * 0.5;
  light += vec3(0.72, 0.84, 1.0) * (0.5 * exp(-max(edge, 0.0) * 4.2) + 0.2 * exp(-away * 0.8) + rays);
  return mix(light, vec3(1.0, 0.995, 0.98), smoothstep(0.05, -0.05, edge));
}

void landscape(vec2 r, vec2 q, vec2 sides, float moonAcross, inout float tone, inout vec3 fire) {
  float air = clearSky(vec2(r.x + 1.2, 0.0), 1.2);
  if (r.y < 0.0) {
    tone = skyOver(r, q);
    fire = gold(r);
  } else {
    vec2 ab = ripples(vec2(r.x + 1.2, r.y), 0.8);
    float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
    vec2 back = vec2(r.x + wave * r.y * 0.16, -r.y * 0.92 + wave * r.y * 0.8);
    back.y = min(back.y, -0.001);
    vec4 land = country(back, sides, air);
    float dark = mix(0.9, 0.5, smoothstep(0.0, 0.4, r.y));
    tone = mix(clearSky(vec2(back.x + 1.2, back.y), 1.2), land.x, land.z) * dark * (1.0 + wave * 0.45);
    float path = exp(-sq(r.x / (0.05 + r.y * 0.5))) * smoothstep(0.45, 0.8, ab.y) * (0.3 + 0.7 * ab.x);
    tone += path * 0.35 * uDay * (1.0 - lowSun());
    fire = gold(back) * (1.0 - 0.8 * land.z) * dark * (0.8 + 1.4 * wave) + mix(FLAME, CORE, 0.4) * path * lowSun() * 1.1 + warm(land.y) * 0.6;
    tone += exp(-sq((r.x - moonAcross) / (0.05 + r.y * 0.4))) * smoothstep(0.5, 0.8, ab.y) * 0.5 * moonlight();
    /* Lamps set on the river, drifting out to sea. */
    for (int i = 0; i < 9; i++) {
      vec2 apart;
      vec4 lamp = feastLamp(vec2(r.x + 1.2, r.y), vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0), apart);
      float away = 1.0 / (max(r.y, 0.004) + 0.02);
      float seed = hash(floor(vec2((r.x + 1.2) * away * 1.15 + uTime * 0.012, log(away) * 5.2)) + vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0) + 77.0);
      lamp.w = step(0.02, lamp.y) * step(0.45, seed);
      if (lamp.w <= 0.0) continue;
      float near = smoothstep(1.12, 0.5, abs(apart.x)) * smoothstep(1.12, 0.5, abs(apart.y));
      vec2 d = vec2(r.x + 1.2, r.y) - lamp.xy;
      fire += near * (mix(EMBER, FLAME, 0.45) * exp(-length(d) / lamp.z * 0.8) * 0.45 + lampStreak(vec2(r.x + 1.2, r.y), lamp, wave)) * (0.25 + 0.75 * uLamps);
      vec4 f = flame(vec2(d.x, -d.y) / (lamp.z * 1.1), seed * 40.0, 0.0);
      fire = mix(fire, f.rgb * 1.15, f.a * near);
    }
  }
  vec4 land = country(r, sides, air);
  float over = land.z;
  tone = mix(tone, land.x, over);
  fire *= 1.0 - 0.88 * over;
  fire += warm(land.y) + mix(FLAME, CORE, 0.35) * land.w * 0.8;
  float mist = (0.35 + 0.65 * uMist) * exp(-abs(r.y - 0.012) * 26.0) * smoothstep(0.2, 0.7, cloud(vec2(r.x * 2.4 - uTime * 0.015, r.y * 7.0)));
  tone = mix(tone, air * 0.96, clamp(mist * 0.8, 0.0, 0.85));
  /* The boat on Galilee. */
  vec2 b = (r - vec2(-0.06 + 0.05 * sin(uTime * 0.03), 0.085)) / 0.3;
  vec2 uv = vec2(b.x + 0.5, 0.9 - abs(b.y) * (b.y > 0.0 ? 2.2 : 1.0));
  if (inside(uv) > 0.0) {
    vec4 t = texture2D(uFishingBoat, uv);
    float shown = t.a * (b.y > 0.0 ? 0.4 : 1.0);
    tone = mix(tone, t.r * mix(0.12, 0.85, uDay), shown);
    fire *= 1.0 - 0.85 * shown;
  }
}

/* A stick in a small brass cup, with ashes around it. A thin gray end of ash clings over the ember. */
void stickOfIncense(vec2 px, float glow, inout float tone, inout vec3 fire) {
  float whole = uStick.z;
  vec2 p = vec2(px.x - uStick.x, uStick.y - px.y);
  if (whole <= 0.0 || abs(p.x) > whole * 0.5 || p.y < -whole * 0.12 || p.y > whole * 1.35) return;
  float by = (0.5 + 0.6 * clamp(glow, 0.0, 1.4)) * uLit;
  float stands = whole * 0.045;
  float tall = stands + whole * uStick.w;
  float middle = uStickBurns.z * p.y;
  float half_ = max(1.0, whole * 0.0115);
  float on = smoothstep(half_ + 0.6, half_ - 0.6, abs(p.x - middle)) * smoothstep(tall + 0.6, tall - 0.6, p.y) * step(stands, p.y);
  float round_ = 0.4 + 0.6 * sqrt(max(0.0, 1.0 - sq((p.x - middle) / (half_ + 0.6))));
  /* Bare bamboo at the foot, and rolled dark paste above it, with a grain. */
  float bare = smoothstep(whole * 0.014, 0.0, p.y - stands - whole * 0.055);
  float rolled = mix(0.72 + 0.4 * noise(vec2(p.x / half_, p.y / half_ * 0.6)), 1.25, bare);
  tone = mix(tone, (0.06 + 0.4 * uDay) * round_ * rolled, on);
  fire = mix(fire, mix(EMBER, FLAME, 0.62) * (0.5 + 0.35 * bare) * by * round_ * rolled, on);

  /* The cup, turned from brass, and the ashes that have fallen by it. */
  float ash = whole * 0.16;
  float strewn = smoothstep(0.58, 0.8, noise(px / max(1.0, whole * 0.012))) * exp(-sq(p.x / ash) - sq((p.y + whole * 0.004) / (whole * 0.02)));
  strewn *= max(uStickBurns.y, uStickBurns.x * 0.55) * step(px.y, uLedge - 1.0);
  tone = mix(tone, 0.34 + 0.45 * uDay, strewn);
  fire = mix(fire, mix(FLAME, CORE, 0.35) * 0.42 * by, strewn * 0.8);
  vec2 c = vec2(p.x, p.y) / (whole * 0.085);
  float up = clamp(c.y / 0.8, 0.0, 1.0);
  float wide = max(0.44 * smoothstep(0.3, 0.0, up), 0.95 * pow(up, 0.42) * smoothstep(0.08, 0.3, up));
  float bowl = smoothstep(0.07, -0.07, max(abs(c.x) - max(wide, 0.22), max(-c.y, c.y - 0.8)));
  float shine = 0.22 + 0.8 * exp(-sq((c.x / max(wide, 0.22) - 0.35) / 0.28)) + 0.55 * exp(-sq((c.y - 0.75) / 0.09));
  tone = mix(tone, (0.05 + 0.4 * uDay) * shine, bowl);
  fire = mix(fire, mix(EMBER, FLAME, 0.55) * 0.8 * by * shine, bowl);

  if (uStickBurns.x > 0.0) {
    vec2 tip = vec2(uStickBurns.z * tall, tall);
    float away = length(p - tip);
    float breath = 0.75 + 0.35 * noise(vec2(uTime * 0.9, 4.0));
    float r = max(1.8, whole * 0.016);
    fire += (mix(EMBER, FLAME, 0.4) * 2.2 * exp(-sq(away / r)) + EMBER * (0.42 * exp(-away / (r * 3.2)) + 0.1 * exp(-away / (r * 14.0)))) * breath;
    vec2 a = p - tip - vec2(0.0, r * 0.7);
    float clings = smoothstep(half_ + 0.5, half_ - 0.5, abs(a.x - 0.18 * a.y)) * step(0.0, a.y) * smoothstep(r * 3.4, r * 3.0, a.y);
    tone = mix(tone, 0.2 + 0.45 * uDay, clings * 0.8);
  }
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 q = vec2(uWidth - (uSize.x - px.x) / uUnit, (px.y - uHorizon) / uUnit);
  float tone = 0.0;
  vec3 fire = vec3(0.0);

  float mid, half_, crown, across;
  measure(mid, half_, crown, across);
  float lip = uFlameSize * 0.62;
  float topEdge = uLedge - lip;
  vec2 g = px / across;
  float grain = clamp(0.24 + 0.24 * cloud(g * vec2(1.4, 2.6)) + 0.2 * noise(g * 70.0) + 0.14 * noise(g * 150.0) - 0.4 * smoothstep(0.84, 0.97, noise(g * 46.0 + 9.0)), 0.0, 1.0);

  /* What all five flames together throw on the stone. */
  float glow = 0.0;
  for (int i = 0; i < ICONS; i++) {
    vec2 d = (px - uWicks[i].xy + vec2(0.0, uWicks[i].z * 0.5)) / uWicks[i].z;
    float flick = 0.86 + 0.24 * noise(vec2(uTime * 3.4, float(i) * 9.0));
    flick *= mix(0.32, 1.0, clamp(uBodies[i].y, 0.0, 1.7));
    glow += (exp(-length(d * vec2(0.62, 0.5))) + 0.1 * exp(-length(d) * 0.2)) * uWicks[i].w * flick;
  }
  if (uHand.w > 0.0) {
    vec2 d = (px - pixelOf(uHand.xy)) / (uHand.z * uUnit);
    glow += 0.85 * exp(-length(d) * 0.5) + 0.12 * exp(-length(d) * 0.17);
  }
  float strength = mix(0.6, 1.0, uLamps);

  if (px.y > topEdge) {
    float isTop = smoothstep(lip + 1.0, lip - 1.0, px.y - topEdge);
    float top = (0.2 + 0.72 * grain) * mix(0.09, 0.92, uDay);
    float face_ = (0.05 + 0.08 * grain) * mix(0.6, 1.25, uDay) * mix(1.0, 0.55, smoothstep(0.0, across * 1.6, px.y - uLedge));
    tone = mix(face_, top, isTop);
    fire = mix(EMBER, FLAME, 0.6) * glow * (isTop * 0.95 + (1.0 - isTop) * 0.2) * (0.15 + 1.2 * grain) * strength;
  } else {
    vec2 r = (px - vec2(mid, uHorizon + uSea * uUnit)) / half_;
    
    /* The air over each flame trembles, and what is behind it with it. */
    float heat = 0.0;
    for (int i = 0; i < ICONS; i++) {
      vec2 d = (px - uWicks[i].xy) / uWicks[i].z;
      heat += exp(-sq(d.x / 0.3)) * smoothstep(-0.8, -1.3, d.y) * smoothstep(-4.2, -1.6, d.y) * uWicks[i].w;
    }
    if (heat > 0.01) r += heat * 0.011 * (vec2(noise(vec2(px.x / uFlameSize * 5.0, px.y / uFlameSize * 3.0 + uTime * 7.0)), noise(vec2(px.x / uFlameSize * 4.0 + 9.0, px.y / uFlameSize * 3.0 + uTime * 6.0))) - 0.5);
    landscape(r, q, vec2(mid, uSize.x - mid) / half_, (pixelOf(uMoonAt.xy).x - mid) / half_, tone, fire);
    fire *= 1.0 - 0.6 * uArati;
    /* The star opens, and the altar stands inside the spiritual eye. */
    if (uOpen > 0.0) {
      vec2 e = vec2(px.x - mid, uPictures[CENTER].y - across * 0.43 - px.y);
      vec2 wide = e / (half_ * mix(0.1, 0.74, uOpen) * (1.0 + 0.01 * sin(uTime * 0.5712)));
      float within = smoothstep(1.0, 0.93, length(wide));
      tone *= 1.0 - uOpen * mix(0.72, 0.8, within);
      fire *= 1.0 - uOpen * mix(0.4, 0.75, within);
      fire += openedEye(wide, e / (across * 0.155)) * uOpen;
    }
    vec3 openFire = fire;
    float openTone = tone;
    float y = skyline(px.x, mid, half_, crown, across);
    float slope = skyline(px.x + 1.0, mid, half_, crown, across) - y;
    float steep = sqrt(1.0 + slope * slope);
    float side = half_ - abs(px.x - mid);
    float deep = min((px.y - y) / steep, side);
    if (deep > 0.0) {
      float band = across * 0.125;
      float light = mix(0.05, 0.62, uDay) * (0.42 + 0.8 * grain) + 0.05 * moonlight();
      tone = light * mix(1.0, 0.72, smoothstep(0.0, across * 2.4, px.y - crown));
      fire = mix(EMBER, FLAME, clamp(0.3 + glow * 0.5, 0.0, 1.0)) * glow * (0.12 + 0.95 * grain) * 0.72 * strength;

      /* Rays cut lightly into the stone, spreading from the light over the altar. */
      vec2 from = px - vec2(mid, uPictures[CENTER].y - across * 0.43);
      float turn = atan(from.x, from.y) * 15.0;
      float groove = smoothstep(0.1, 0.02, abs(fract(turn) - 0.5)) * smoothstep(0.32, 0.6, length(from) / across);
      tone *= 1.0 - 0.32 * groove;
      fire *= 1.0 - 0.36 * groove;
      if (deep < band) {
        bool upright = side < (px.y - y) / steep;
        float s = upright ? px.y / band : (px.x - mid) * steep / band;
        float v = 1.0 - deep / band;
        float e = 0.03;
        float h = carving(v, s);
        vec2 lean = vec2(carving(v, s + e) - h, h - carving(v - e, s)) / e * 0.3;
        if (upright) lean = vec2(sign(px.x - mid) * lean.y, lean.x);
        else lean = vec2(lean.x, -lean.y);
        vec2 lightOn = catchLight(lean, h, vec2(mid - px.x, topEdge - across * 0.4 - px.y), across * 2.6);
        tone = (0.42 + 0.3 * grain) * (lightOn.x * mix(0.05, 0.95, uDay) + 0.05 * moonlight()) + 0.012;
        fire = mix(EMBER, FLAME, 0.5) * lightOn.y * (0.5 + 0.7 * grain) * 0.95 * strength * uLit;
      }

      if (deep >= band) {
        tone = openTone * mix(1.0, 0.82, smoothstep(band * 1.7, band, deep));
        fire = openFire;
        /* The shelf the upper three stand on. */
        for (int i = 0; i < ICONS; i++) {
          if (uWicks[i].y > topEdge - uWicks[i].z * 0.4) continue;
          float d = px.y - uWicks[i].y - uWicks[i].z * 0.02;
          float beam = smoothstep(-1.0, 1.0, d) * smoothstep(1.0, -1.0, d - across * 0.12);
          float edge = exp(-abs(d - 1.0) / (across * 0.012));
          tone = mix(tone, light * (0.55 + 0.7 * edge) * (1.0 - 0.45 * d / (across * 0.12)), beam);
          fire = mix(fire, mix(EMBER, FLAME, clamp(0.3 + glow * 0.5, 0.0, 1.0)) * glow * (0.12 + 0.95 * grain) * 0.6 * strength * (0.8 + edge), beam);
        }
      }

      /* The spiritual eye, carved over the altar and asleep until someone sits. */
      vec2 p = vec2(px.x - mid, uPictures[CENTER].y - across * 0.43 - px.y) / (across * 0.155);
      if (length(p) < 1.6 && uOpen < 1.0) {
        float here = smoothstep(1.35, 1.1, length(p)) * (1.0 - uOpen);
        float e = 0.05;
        float h = eyeRelief(p);
        vec2 lean = vec2(eyeRelief(p + vec2(e, 0.0)) - h, h - eyeRelief(p + vec2(0.0, e))) / e * 0.42;
        vec2 lightOn = catchLight(lean, 0.5 + h, vec2(0.0, across * 1.4), across * 2.0);
        float breath = 0.7 + 0.3 * sin(uTime * 0.5712);
        tone = mix(tone, 0.6 * lightOn.x * mix(0.05, 1.0, uDay), here);
        fire = mix(fire, mix(EMBER, FLAME, 0.75) * (lightOn.y * 0.8 + h * 0.52 * breath) * strength * uLit, here);
      }

      /* When the light has been offered three times, it opens. */
      if (uAwake > 0.0) {
        float breath = 1.0 + 0.05 * sin(uTime * 1.2);
        fire *= 1.0 - 0.9 * uAwake * smoothstep(1.25, 0.95, length(p));
        fire += spiritualEye(p / (1.02 * breath), uTime) * uAwake * 1.1;
        fire += mix(EMBER, FLAME, 0.7) * exp(-length(p) * 0.42) * 0.5 * uAwake * (0.4 + 0.8 * grain);
      }
    }
  }

  for (int i = 0; i < ICONS; i++) {
    vec4 wick = uWicks[i];
    vec4 rect = uPictures[i];
    float own = float(i) == uToday ? 1.0 : 0.42;
    vec2 body = uBodies[i].xy;
    vec3 lamp = vec3(wick.xy + vec2(body.x * wick.z * 0.4, 0.0), wick.z);
    shrine(px, rect, (rect.z - rect.x) * 0.105, lamp, wick.w * mix(0.32, 1.0, clamp(body.y, 0.0, 1.7)), max(own, max(uAwake, uOpen)), tone, fire);

    /* A bracket for a lamp that doesn't stand on the ledge. */
    if (wick.y < topEdge - wick.z * 0.4) {
      vec2 d = vec2(px.x - wick.x, px.y - wick.y - wick.z * 0.3) / wick.z;
      float body = smoothstep(0.02, -0.02, max(abs(d.x) - 0.95 + 1.2 * max(0.0, d.y), max(-d.y, d.y - 0.42)));
      tone = mix(tone, (0.3 + 0.5 * grain) * mix(0.05, 0.85, uDay) * (1.0 - 1.3 * d.y), body);
      fire = mix(fire, mix(EMBER, FLAME, 0.5) * (0.5 - 0.9 * d.y) * wick.w * strength, body);
    }
    oilLamp(px, wick.xy, wick.z, float(i) * 3.0 + 1.0, wick.w, body, tone, fire);
    /* While they wait, one wick has kept an ember. */
    if (i == CENTER && uWaiting > 0.0) {
      float away = length(px - wick.xy + vec2(-0.004, 0.105) * wick.z) / wick.z;
      float breath = 0.62 + 0.38 * sin(uTime * 1.35);
      fire += uWaiting * breath * (mix(EMBER, FLAME, 0.55) * (2.4 * exp(-sq(away / 0.05)) + 0.75 * exp(-away * 5.5)) + EMBER * 0.34 * exp(-away * 1.15));
    }
  }
  stickOfIncense(px, glow, tone, fire);
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w <= 0.0) continue;
    vec2 at = pixelOf(lamp.xy);
    vec2 blown = airAt(at);
    ownFlame(q, lamp, float(i), tone, fire);
    oilLamp(px, at, lamp.z * uUnit * 1.2, float(i) * 5.0 + 2.0, 1.0, vec2(clamp(blown.x * 2.4, -1.4, 1.4), 1.0), tone, fire);
  }

  tone *= 1.0 - 0.62 * uArati;
  /* Light fills the altar like a slow dawn, brightest where the star is. */
  if (uRisen > 0.0) {
    float from = length(vec2(px.x - mid, uPictures[CENTER].y - across * 0.43 - px.y)) / across;
    tone = mix(tone, tone * 1.6 + 0.05, uRisen);
    fire += (fire * 0.7 + mix(FLAME, CORE, 0.45) * (0.5 * exp(-from * 0.75) + 0.13)) * uRisen;
  }
  vec2 edge = (px / uSize - 0.5) * vec2(0.9, 0.8);
  tone *= 1.0 - 0.93 * dot(edge, edge);
  float gone = smoothstep(0.0, 0.75, abs(uAway));
  float fade = mix(1.0, smoothstep(1.0, 0.62 - gone * 0.4, px.y / uSize.y), smoothstep(0.0, 0.12, abs(uAway)));
  tone *= fade;
  fire *= mix(1.0, fade, 0.7);
  float speck = hash(floor(px / max(1.0, uSize.y / 900.0)) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5;
  tone += speck * mix(0.022, 0.05, uDay) * (0.3 + 0.7 * fade);
  gl_FragColor = vec4(SILVER * clamp(tone, 0.0, 1.0) + fire, 1.0);
}
