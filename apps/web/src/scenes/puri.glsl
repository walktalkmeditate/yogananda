uniform sampler2D uHouse;
uniform sampler2D uLights;
uniform vec4 uHouseAt;
uniform vec4 uBirds[BIRDS];

const vec2 MOON_AT = vec2(2.05, -0.24);
const float SUN_X = 2.1;

/* The water's edge runs across the view, bending away down the beach on the left. */
float edgeAt(float x) {
  return 0.022 + 0.158 * smoothstep(1.15, 2.05, x) + 0.05 * smoothstep(2.0, 2.6, x) + 0.004 * noise(vec2(x * 11.0, 5.0));
}

/* A visitor's flames among the stars, each joined to the one before it by a thread of light. */
void ownStars(vec2 q, inout float tone, inout vec3 fire) {
  vec4 before = vec4(0.0);
  for (int i = 0; i < OFFERED; i++) {
    vec4 star = uOffered[i];
    if (star.w <= 0.0) break;
    vec2 d = (q - star.xy) / star.z;
    float r = length(d);
    if (before.w > 0.0) {
      vec2 way = star.xy - before.xy;
      float drawn = smoothstep(0.6, 1.0, star.w) * smoothstep(1.5, 4.5, uOfferedAge[i].x);
      float along = clamp(dot(q - before.xy, way) / dot(way, way), 0.0, drawn);
      float thread = exp(-sq(length(q - before.xy - way * along) * uUnit / 0.9));
      fire += FLAME * thread * mix(0.42, 0.7, uDay) * (0.75 + 0.25 * noise(vec2(along * 9.0 - uTime * 0.6, float(i))));
      tone *= 1.0 - 0.5 * thread * uDay;
    }
    before = star;
    if (r > 9.0) continue;
    float twinkle = 0.86 + 0.14 * sin(uTime * 1.9 + float(i) * 2.0) + 0.1 * sin(uTime * 5.3 + float(i));
    vec2 a = abs(d);
    float rays = exp(-a.x * 1.05 - a.y * 11.0) + exp(-a.y * 1.05 - a.x * 11.0) + 0.45 * exp(-length(a) * 1.4) * smoothstep(0.24, 0.0, abs(a.x - a.y) / (r + 0.4));
    float shine = star.w * twinkle;
    float core = smoothstep(0.52, 0.16, r) * star.w;
    fire += (mix(EMBER, FLAME, 0.75) * exp(-r * 0.8) * 0.42 + mix(FLAME, CORE, 0.45) * rays * 0.95) * shine;
    fire = mix(fire, CORE * 1.15, core);
    tone = mix(tone, tone * 0.35, max(core, exp(-r * 0.9) * 0.8 * star.w));
  }
}

/* Their light on the sea, a thin path under each. */
vec3 starPaths(vec2 q, vec2 ab) {
  vec3 light = vec3(0.0);
  for (int i = 0; i < OFFERED; i++) {
    if (uOffered[i].w <= 0.0) break;
    light += FLAME * exp(-sq((q.x - uOffered[i].x) / (0.006 + q.y * 0.075))) * uOffered[i].w;
  }
  return light * smoothstep(0.5, 0.8, ab.y) * (0.25 + 0.75 * ab.x) * 0.55 * uLamps;
}

void view(vec2 q, inout float tone, inout vec3 fire) {
  if (q.y < 0.0) {
    tone = heavens(q, SUN_X, MOON_AT, 0.05);
    ownStars(q, tone, fire);
    for (int i = 0; i < BIRDS; i++) {
      tone = mix(tone, tone * 0.35, bird((q - uBirds[i].xy) / uBirds[i].z, uBirds[i].w) * uDay);
    }
    float haze = exp(q.y * 34.0) * uMist;
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X), haze * 0.6);
  } else {
    float reach = max(q.y, 0.002);
    float away = 1.0 / (reach + 0.03);
    float edge = edgeAt(q.x);
    /* How far out from the water's edge this point lies, and how far along the beach. */
    float out_ = away - 1.0 / (edge + 0.03);
    float along = (q.x - 1.2) * away;
    vec2 ab = ripples(q, 1.5);
    float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
    float sea = openWater(q, ab, SUN_X, MOON_AT);
    float white = mix(0.1, 0.98, pow(uDay, 0.8)) + lowSun() * 0.1 + 0.26 * moonlight();

    /* Breakers: each lifts, darkens in front, turns over white, and spends itself up the sand. */
    float ragged = noise(vec2(along * 0.34, 2.0)) * 1.1 + noise(vec2(along * 1.3, 8.0)) * 0.3;
    float roll = out_ * 0.2 + uTime * 0.13 + ragged * 0.42;
    float phase = fract(roll);
    float which = floor(roll);
    float shoal = smoothstep(17.0, 6.0, out_) * smoothstep(-0.5, 0.4, out_);
    float broken = smoothstep(0.32, 0.6, noise(vec2(along * 0.5 + which * 7.0, which * 3.0)) + 0.5 * smoothstep(8.0, 1.0, out_));
    float face = smoothstep(0.34, 0.12, phase) * smoothstep(0.0, 0.08, phase);
    float crest = smoothstep(0.17, 0.02, phase) + smoothstep(0.975, 1.0, phase);
    float behind = smoothstep(0.1, 0.24, phase) * smoothstep(0.78, 0.3, phase) * smoothstep(9.0, 1.0, out_);
    float lace = smoothstep(0.36, 0.66, noise(vec2(along * 9.0 + which * 5.0, out_ * 5.0 + which)) * 0.62 + noise(vec2(along * 26.0, out_ * 13.0)) * 0.4);
    sea *= 1.0 - 0.5 * face * shoal;
    float foam = clamp(crest * shoal * broken * (0.75 + 0.4 * lace) + behind * lace * broken * 0.7, 0.0, 1.0);
    sea = mix(sea, white, foam);

    /* The last of each wave slides up the beach, thins, and drains back. */
    float swash = 0.55 + 0.55 * sin(uTime * 0.8168 + ragged * 2.4) + 0.18 * noise(vec2(along * 2.2, 1.0));
    float land = smoothstep(0.03, -0.03, out_ + swash);
    vec2 ground = vec2(along, away);
    float grains = 0.74 + 0.2 * cloud(ground * vec2(0.8, 2.2)) + 0.14 * noise(ground * 34.0);
    float prints = smoothstep(0.66, 0.84, noise(ground * vec2(5.0, 7.0))) * 0.16 * smoothstep(1.0, 3.0, -out_);
    float sand = (0.78 * grains - prints) * mix(0.07, 1.0, uDay) + lowSun() * 0.05 + 0.1 * moonlight();
    float wetness = smoothstep(3.0, 0.2, -(out_ + swash));
    float gloss = clearSky(vec2(q.x, -0.1 - wave * 0.05), SUN_X) * 0.78;
    sand = mix(sand, mix(sand * 0.5, gloss, 0.66), wetness * 0.9);
    float sheet = smoothstep(0.9, 0.0, out_ + swash) * (1.0 - land) * smoothstep(0.35, 0.6, lace);
    float lip = smoothstep(0.16, 0.0, abs(out_ + swash)) * (0.45 + 0.55 * lace);
    tone = mix(mix(sea, white, sheet * 0.7), sand, land);
    tone = mix(tone, white, clamp(lip, 0.0, 1.0) * 0.85);

    float salt = uMist * exp(-reach * 13.0) * smoothstep(0.2, 0.7, cloud(vec2(q.x * 2.0 - uTime * 0.03, reach * 8.0)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X) * 0.95, clamp(salt, 0.0, 0.7));

    fire += starPaths(q, ab) * (1.0 - land) * (1.0 - foam);
    if (land < 0.5) feast(q, wave, tone, fire);
    if (uHand.w > 0.0) fire += lampStreak(q, vec4(uHand.x, max(uHand.y, 0.004), uHand.z * 0.8, 1.0), wave) * (1.0 - 0.7 * land);
  }

  /*
   * On its way up it is still a flame, and it dwindles into its star.
   * Asking for `w` between 0 and 1 in one `if` crashes the shader compiler of macOS 26, and every altar with it.
   */
  for (int i = 0; i < OFFERED; i++) {
    vec4 star = uOffered[i];
    if (star.w <= 0.0 || star.w >= 1.0) continue;
    ownFlame(q, vec4(star.xy, star.z * (1.02 - star.w), 1.0), float(i), tone, fire);
  }

  vec2 uv = (q - uHouseAt.xy) / uHouseAt.zw;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 house = texture2D(uHouse, uv);
    float worn = 0.82 + 0.36 * noise(q * vec2(150.0, 90.0)) * noise(q * 40.0);
    float lit = house.r * worn * (mix(0.055, 1.02, uDay) * (1.0 - 0.25 * lowSun()) + 0.09 * moonlight());
    tone = mix(tone, lit, house.a);
    fire *= 1.0 - house.a;
    float evening = 1.0 - smoothstep(0.35, 0.75, uDay);
    fire += warm(texture2D(uLights, uv).r * uLamps * evening * (0.9 + 0.1 * sin(uTime * 3.0)));
  }
}
