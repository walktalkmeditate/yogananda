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

void view(vec2 q, inout float tone, inout vec3 fire) {
  if (q.y < 0.0) {
    tone = heavens(q, SUN_X, MOON_AT, 0.05);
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

    if (land < 0.5) feast(q, wave, tone, fire);
    offerings(q, wave, tone, fire);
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
