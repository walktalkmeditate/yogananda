/* A flame that is shown to a friend, or waited for, and the small lamps that go around it. LAMPS is how many. */
uniform float uShines[LAMPS];
/* The middle of the ring, and half its width, in pixels. */
uniform vec3 uRing;
uniform float uTurned;
/* How tall the flame in the middle stands, 0 to 1, and how far the ground is open, so that a camera's picture shows behind it. */
uniform float uTall;
uniform float uOpen;

const float AROUND = 6.2831853;
const vec3 BRASS = vec3(0.62, 0.42, 0.16);

/* A small bowl of brass under a flame. It is as light as what shines on it. */
vec4 bowl(vec2 p, float light) {
  float side = 0.34 * sqrt(max(0.0, 1.0 - sq((p.y + 0.02) / 0.27)));
  float body = smoothstep(0.03, -0.02, abs(p.x) - side) * smoothstep(0.03, -0.01, p.y) * step(-0.3, p.y);
  float rim = exp(-sq((p.y + 0.01) / 0.035)) * smoothstep(0.38, 0.33, abs(p.x));
  float foot = smoothstep(0.02, -0.01, abs(p.x) - 0.15) * smoothstep(0.03, 0.0, abs(p.y + 0.31) - 0.02);
  float shade = 0.25 + 0.75 * smoothstep(0.34, -0.1, abs(p.x + 0.08));
  return vec4(BRASS * (shade * light + rim * light * 1.3), clamp(max(body, foot) + rim, 0.0, 1.0));
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 c = (px - uRing.xy) / uRing.z;
  float far = length(c);

  /* The dark is not quite empty: smoke from the lamps stands in it. */
  float smoke = noise(c * 1.7 + vec2(0.0, uTime * 0.05));
  vec3 ground = vec3(0.022, 0.017, 0.013) + EMBER * (0.05 + 0.05 * smoke) * exp(-sq(far * 0.95)) * (0.35 + 0.65 * uTall);
  float closed = 1.0 - uOpen * smoothstep(0.84, 0.74, far);
  vec3 color = ground * closed;
  float solid = closed;

  /* The flame in the middle, on its own lamp. */
  float tall = 0.62;
  vec2 m = vec2(c.x, -(c.y - 0.3)) / tall;
  float glow = uTall * uLife.x;
  vec3 light = mix(EMBER, FLAME, 0.5) * exp(-length(m - vec2(0.0, 0.42)) * 2.9) * 0.55 * glow;
  /* Whatever costs much is worked out only where it can be seen. */
  if (abs(m.x) < 0.5 && m.y < 0.15 && m.y > -0.5) {
    vec4 cup = bowl(m / vec2(1.15) + vec2(0.0, 0.015), 0.1 + 0.9 * uTall);
    color = mix(color, cup.rgb, cup.a);
    solid = max(solid, cup.a);
    vec4 thread = wick(m);
    color = mix(color, thread.rgb * mix(vec3(0.5), vec3(1.0), uTall), thread.a);
  }
  if (uTall > 0.01 && abs(m.x) < 0.9 && m.y > -0.02 && m.y < 1.4) {
    vec4 fire = flame(m / vec2(mix(0.7, 1.0, uTall), uTall * uBody.y), uBeat, uBody.x);
    color = mix(color, fire.rgb, fire.a * smoothstep(0.0, 0.2, uTall));
    solid = max(solid, fire.a);
  }

  /* The lamps around it. Only the nearest ones can be seen from here. */
  if (abs(far - 1.0) < 0.45) {
    float here = atan(c.x, -c.y) / AROUND - uTurned;
    /* No bowl stands before a flame. */
    vec4 burning = vec4(0.0);
    for (int i = 0; i < LAMPS; i++) {
      float at = (float(i) + 0.5) / float(LAMPS);
      float off = abs(fract(here - at + 0.5) - 0.5) * float(LAMPS);
      if (off > 2.6) continue;
      float angle = (at + uTurned) * AROUND;
      float shines = uShines[i];
      /* The middle of its flame is what lies on the ring. */
      vec2 p = vec2(c.x - sin(angle), -(c.y + cos(angle))) / 0.2 + vec2(0.0, 0.42);
      if (abs(p.x) > 1.7 || abs(p.y - 0.45) > 1.7) continue;
      light += mix(EMBER, FLAME, 0.62) * exp(-sq(length(p - vec2(0.0, 0.45)) / 0.62)) * 0.5 * shines;
      if (abs(p.x) < 0.45 && p.y < 0.12) {
        vec4 small = bowl(p * 1.05, 0.13 + 0.8 * shines + 0.05 * uTall);
        color = mix(color, small.rgb, small.a);
        solid = max(solid, small.a * 0.95);
      }
      if (shines > 0.01 && abs(p.x) < 0.75 && p.y > -0.02 && p.y < 1.35) {
        vec4 fire = flame(p / vec2(1.25, 1.02 * mix(0.25, 1.0, shines)), float(i) * 1.7 + 2.0, 0.0);
        float burns = fire.a * min(1.0, shines * 3.0);
        burning = vec4(mix(burning.rgb, fire.rgb, burns / max(burns + burning.a * (1.0 - burns), 0.001)), max(burning.a, burns));
      }
    }
    color = mix(color, burning.rgb, burning.a);
    solid = max(solid, burning.a);
  }
  color += light;
  color += (fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  gl_FragColor = vec4(color, max(solid, clamp(max(light.r, light.g) * 1.2, 0.0, 1.0)));
}
