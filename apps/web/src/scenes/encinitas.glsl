uniform sampler2D uBluff;
uniform sampler2D uLights;
uniform sampler2D uSail;
uniform vec4 uBluffAt;
uniform vec4 uSailAt;
uniform vec4 uGull;

const vec2 MOON_AT = vec2(1.98, -0.27);
const float SUN_X = 2.06;

/* The foot of the bluff, where the surf breaks. */
float surfAt(float y) {
  return 1.52 + 1.02 * y + 0.03 * noise(vec2(y * 14.0, 6.0));
}

void view(vec2 q, inout float tone, inout vec3 fire) {
  if (q.y < 0.0) {
    tone = heavens(q, SUN_X, MOON_AT, -0.02);
    float fog = uMist * exp(q.y * 22.0) * smoothstep(0.25, 0.7, cloud(vec2(q.x * 1.6 - uTime * 0.012, 3.0)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X), fog * 0.8);
  } else {
    float reach = max(q.y, 0.002);
    float away = 1.0 / (reach + 0.03);
    vec2 ab = ripples(q, 1.0);
    float wave = (ab.x - 0.5) * 0.75 + (ab.y - 0.5) * 0.4;
    tone = openWater(q, ab, SUN_X, MOON_AT);

    /* Long Pacific swells coming in, and the white lines they break into below the bluff. */
    float along = away;
    float out_ = (q.x - surfAt(q.y)) * away;
    float ragged = noise(vec2(along * 0.32, 4.0)) * 1.3 + noise(vec2(along * 1.1, 1.0)) * 0.4;
    float roll = out_ * 0.52 + along * 0.05 + uTime * 0.085 + ragged * 0.4;
    float phase = fract(roll);
    float which = floor(roll);
    float swell = sin(6.28318 * phase);
    tone *= 1.0 + 0.2 * swell * smoothstep(12.0, 1.0, out_);
    float breaking = smoothstep(4.6, 2.2, out_ + 1.4 * (noise(vec2(which * 3.0, along * 0.2)) - 0.5)) * smoothstep(-0.7, 0.0, out_);
    float gap = smoothstep(0.3, 0.52, noise(vec2(along * 0.42 + which * 5.0, which)) + 0.35 * smoothstep(1.6, 0.2, out_));
    float lace = smoothstep(0.36, 0.66, noise(vec2(out_ * 3.4 + which * 7.0, along * 5.5)) * 0.56 + noise(vec2(out_ * 10.0, along * 17.0)) * 0.46);
    float crest = smoothstep(0.2, 0.02, phase) + smoothstep(0.97, 1.0, phase);
    float behind = smoothstep(0.1, 0.24, phase) * smoothstep(0.85, 0.3, phase) * smoothstep(3.2, 0.6, out_);
    float foam = clamp(crest * breaking * gap * (0.7 + 0.45 * lace) + behind * lace * gap * 0.8, 0.0, 1.0);
    float white = mix(0.09, 0.97, pow(uDay, 0.8)) + lowSun() * 0.1 + 0.24 * moonlight();
    tone = mix(tone, white, foam);

    /* "An oceanic joy broke upon calm endless shores": a lamp set here gives itself to the waves, and they break gold. */
    for (int i = 0; i < OFFERED; i++) {
      vec4 lamp = uOffered[i];
      if (lamp.w <= 0.0) continue;
      float there = 1.0 / (lamp.y + 0.03);
      float since = uOfferedAge[i].x - 1.4;
      float joy = smoothstep(0.0, 3.5, since) * exp(-max(0.0, since - 6.0) / 7.0);
      float shoreward = (lamp.x - surfAt(lamp.y)) * there - out_;
      float near = exp(-sq((away - there) / (1.7 + 9.0 * joy)) - sq((shoreward - 1.2) / (2.4 + 7.0 * joy)));
      float line_ = max(foam, 0.32 * smoothstep(0.1, 0.9, swell) * smoothstep(6.0, 1.0, out_));
      fire += mix(EMBER, FLAME, 0.4 + 0.6 * foam) * line_ * near * (0.62 + 0.9 * joy) * mix(0.62, 1.0, uLamps) * lamp.w;
      tone *= 1.0 - 0.55 * foam * near;
    }

    float haze = uMist * exp(-reach * 16.0) * smoothstep(0.2, 0.7, cloud(vec2(q.x * 1.8 - uTime * 0.012, reach * 8.0)));
    tone = mix(tone, clearSky(vec2(q.x, 0.0), SUN_X) * 0.96, clamp(haze, 0.0, 0.85));
    feast(q, wave, tone, fire);
    streaks(q, 0.0, wave, fire);
  }
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w <= 0.0) continue;
    rose(around(q, lamp), lamp.w, tone, fire);
    ownFlame(q, lamp, float(i), tone, fire);
  }

  vec2 s = (q - uSailAt.xy) / uSailAt.z;
  float under = step(0.0, s.y);
  vec2 su = vec2(s.x + 0.5, 0.94 - abs(s.y) * mix(1.0, 1.4, under));
  if (su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0) {
    vec4 sail = texture2D(uSail, su);
    tone = mix(tone, sail.r * mix(0.16, 1.06, uDay), sail.a * mix(1.0, 0.25, under));
  }

  vec2 uv = (q - uBluffAt.xy) / uBluffAt.zw;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 land = texture2D(uBluff, uv);
    float worn = 0.8 + 0.4 * noise(q * vec2(70.0, 26.0)) * noise(q * vec2(170.0, 60.0));
    float lit = land.r * worn * (mix(0.045, 1.0, uDay) * (1.0 - 0.3 * lowSun()) + 0.085 * moonlight());
    tone = mix(tone, lit, land.a);
    fire *= 1.0 - land.a;
    float evening = 1.0 - smoothstep(0.35, 0.75, uDay);
    fire += warm(texture2D(uLights, uv).r * uLamps * evening * (0.92 + 0.08 * noise(vec2(uTime * 2.2, 1.0))));
  }

  /* Dune grass along the ledge, bending with the sea wind and with the visitor's hand. */
  float ledge = (uLedge - uHorizon) / uUnit - 0.052;
  float up = ledge - q.y;
  if (up > -0.01 && up < 0.13) {
    float blown = airAt(pixelOf(vec2(q.x, ledge - 0.04))).x;
    for (int layer = 0; layer < 3; layer++) {
      float n = float(layer);
      float wide = 0.0085 - 0.0014 * n;
      float gust = 0.24 * sin(uTime * 0.9 + q.x * 5.0 + n) + 0.18 * sin(uTime * 2.1 + q.x * 13.0) - clamp(blown * 2.2, -1.6, 1.6);
      float lean = (0.42 + gust) * up * up * 9.0;
      float x = (q.x + lean * 0.12 * (1.0 + n * 0.3)) / wide + n * 0.37;
      float blade = floor(x);
      float tall = (0.018 + 0.072 * pow(hash(vec2(blade, n + 2.0)), 2.2)) * smoothstep(0.25, 0.6, noise(vec2(q.x * 7.0 + n * 3.0, 4.0)) + 0.12);
      float edge = 0.36 * (1.0 - clamp(up / max(tall, 0.001), 0.0, 1.0));
      float here = smoothstep(edge, edge * 0.5, abs(fract(x) - 0.5)) * step(up, tall);
      tone = mix(tone, (0.1 + 0.5 * up / 0.09) * mix(0.09, 0.62, uDay), here * 0.92);
      fire *= 1.0 - 0.7 * here;
    }
  }

  float gull = bird((q - uGull.xy) / uGull.z, uGull.w);
  tone = mix(tone, mix(0.2, 0.98, uDay), gull * mix(0.5, 0.95, uDay));
}
