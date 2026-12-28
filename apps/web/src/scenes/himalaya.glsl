uniform sampler2D uTerrain;
uniform sampler2D uRock;
uniform sampler2D uTrees;
uniform vec4 uEagle;

const vec2 MOON_AT = vec2(1.02, -0.36);
const float SUN_X = 0.75;
const vec2 HEARTH = vec2(2.15, 0.112);

void view(vec2 q, inout float tone, inout vec3 fire) {
  tone = heavens(q, SUN_X, MOON_AT, -0.05);
  tone = mix(tone, tone * 0.25, bird((q - uEagle.xy) / uEagle.z, uEagle.w) * smoothstep(0.1, 0.4, uDay));

  vec4 land = texture2D(uTerrain, vec2(q.x / 2.4, 1.0 - (q.y + 0.62) / 1.04));
  float cover = land.a;
  land.xyz /= max(cover, 0.004);
  float far = land.z * 22.0;
  float level = 1.02 - q.y * far / 1.32;
  float air = clearSky(vec2(q.x, 0.0), SUN_X);
  if (cover > 0.0) {
    float peaks = smoothstep(1.3, 2.6, level);
    float lit = mix(land.y * 0.85, land.x * 1.1, 0.62 + 0.38 * lowSun()) * mix(0.05, 1.12, uDay);
    lit += peaks * land.x * lowSun() * 0.55;
    lit += land.y * 0.17 * moonlight();
    float haze = 1.0 - exp(-far * mix(0.03, 0.062, uDay));
    tone = mix(tone, mix(lit, air * 0.88, haze * mix(1.0, 0.24, peaks)), cover);
  }

  /* A sea of cloud filling the valleys. It rises and thins as it moves. */
  float depth = cover > 0.5 ? far : 22.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float at = 11.0 - n * 3.6;
    if (at > depth) continue;
    vec2 p = vec2((q.x - 1.35) * at * 0.42 + uTime * (0.012 + 0.006 * n) + n * 7.0, n * 3.0 + uTime * 0.004);
    float top = 0.62 - 0.13 * n + 0.34 * cloud(p) + 0.1 * uMist;
    float here = 1.02 - q.y * at / 1.32;
    float body = smoothstep(top + 0.1, top - 0.16, here);
    float billow = 0.72 + 0.5 * cloud(vec2(p.x * 2.6, here * 5.0 - uTime * 0.01));
    float shade = mix(0.05, 0.98, pow(uDay, 0.85)) + lowSun() * 0.12 + 0.1 * moonlight();
    tone = mix(tone, shade * billow * (1.0 - 0.1 * n), body * 0.92);
  }

  vec2 tuv = vec2((q.x - 1.3) / 0.6, (q.y + 0.28) / 0.96);
  if (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
    vec4 tree = texture2D(uTrees, tuv);
    float air2 = mix(0.05, 0.86, pow(uDay, 0.85)) + lowSun() * 0.1;
    float veil = 0.25 + 0.45 * uMist * smoothstep(0.35, 0.7, cloud(vec2(q.x * 2.0 - uTime * 0.02, q.y * 3.0))) * smoothstep(0.0, 0.3, q.y);
    tone = mix(tone, mix(tree.r * mix(0.07, 0.85, uDay), air2, veil), tree.a);
  }

  vec2 uv = vec2(q.x - 1.42, (q.y + 0.7) / 1.42);
  if (uv.x > 0.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 rock = texture2D(uRock, vec2(uv.x, 1.0 - uv.y));
    rock.rgb /= max(rock.a, 0.004);
    float day = mix(rock.g, rock.r * 1.15, 0.3 + 0.45 * lowSun()) * (mix(0.035, 1.15, uDay) + 0.13 * moonlight());
    tone = mix(tone, day, rock.a);
    float breath = 0.8 + 0.34 * noise(vec2(uTime * 1.7, 3.0)) + 0.16 * noise(vec2(uTime * 6.0, 9.0));
    fire = mix(fire, mix(EMBER, FLAME, clamp(rock.b * 1.3, 0.0, 1.0)) * rock.b * 1.25 * breath * mix(0.6, 1.0, uLamps), rock.a);
    vec2 hearth = q - HEARTH;
    fire += mix(EMBER, FLAME, 0.5) * exp(-length(hearth * vec2(1.0, 1.3)) * 17.0) * 0.5 * breath;
    for (int i = 0; i < 5; i++) {
      float n = float(i);
      float side = (mod(n * 2.0, 5.0) - 2.0) * 0.0105;
      float tall = (0.066 - 1.5 * abs(side)) * (0.72 + 0.5 * noise(vec2(uTime * 1.9 + n * 5.0, n)));
      vec4 f = flame(vec2((hearth.x - side) * 0.8, -hearth.y) / tall, n * 11.0, -side * 9.0);
      fire = mix(fire, f.rgb, f.a * 0.72);
      tone = mix(tone, 0.0, f.a * 0.72);
    }
    vec2 log_ = (hearth - vec2(0.0, 0.004)) * vec2(1.0, 4.6);
    float wood = smoothstep(0.038, 0.03, length(log_));
    float coal = noise(hearth * 230.0 + vec2(0.0, uTime * 0.2));
    tone = mix(tone, 0.03, wood);
    fire = mix(fire, mix(EMBER * 0.5, FLAME, smoothstep(0.4, 0.8, coal)) * breath, wood * 0.8);

    /* The blanket kept for Lahiri, folded in the corner. */
    vec2 fold = (q - vec2(2.265, 0.118)) / vec2(0.036, 0.0085);
    fold.y -= 0.35 * fold.x * fold.x + 0.14 * sin(fold.x * 5.0 + 1.0) - 0.2;
    float wool = smoothstep(1.1, 0.85, pow(abs(fold.x), 4.0) + pow(abs(fold.y), 3.0));
    float layers = (0.6 + 0.4 * smoothstep(0.0, 0.7, abs(fold.y - 0.15))) * (0.72 + 0.4 * noise(fold * vec2(26.0, 9.0)));
    tone = mix(tone, 0.5 * layers * mix(0.05, 0.8, uDay), wool);
    fire = mix(fire, mix(EMBER, FLAME, 0.7) * layers * (0.3 - 0.16 * fold.x) * breath, wool);
  }

  /* On a feast night, lamps climb the path. */
  if (uFeast > 0.0) {
    for (int i = 0; i < 16; i++) {
      float n = float(i) / 15.0;
      vec2 at = vec2(1.7 + 0.36 * n + 0.025 * sin(n * 21.0), 0.33 - 0.15 * n);
      drawLamp(q, vec4(at, 0.012 - 0.005 * n, uFeast), tone, fire);
    }
  }
  offeringsOnGround(q, tone, fire);

  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float size = 26.0 - n * 7.0;
    vec2 p = q * size + vec2(uTime * (0.35 + 0.1 * n) + sin(uTime * 0.3 + n) * 0.6 + uWind * 2.0, -uTime * (0.95 + 0.35 * n));
    vec2 cell = floor(p);
    float seed = hash(cell + n * 31.0);
    if (seed > 0.86) {
      vec2 at = 0.5 + 0.55 * (vec2(hash(cell + 3.0), hash(cell + 8.0)) - 0.5);
      float flake = smoothstep(0.075 + 0.02 * n, 0.01, length(fract(p) - at));
      tone += flake * mix(0.1, 0.5, uDay);
      fire += FLAME * flake * 0.5 * exp(-length(q - HEARTH) * 5.0) * uLamps;
    }
  }
}
