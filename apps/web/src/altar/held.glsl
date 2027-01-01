/* The flame in a visitor's hand, and the line of light the eye keeps for a moment behind a moving flame. */
uniform vec4 uTrail[TRAIL];
/* Hands held to it: where, how large, and how much light has gathered under each. */
uniform vec4 uHands[HANDS];

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 c = vec2(px.x - uFlame.x, uFlame.y - px.y) / uFlameSize;
  vec3 light = mix(EMBER, FLAME, 0.45) * exp(-length(c - vec2(0.0, 0.4)) * 1.2) * 0.42 * uLife.x;

  float ember = 0.0;
  float bright = 0.0;
  for (int i = 1; i < TRAIL; i++) {
    vec4 a = uTrail[i - 1];
    vec4 b = uTrail[i];
    if (a.z >= 1.0) continue;
    vec2 way = b.xy - a.xy;
    float along = clamp(dot(px - a.xy, way) / max(dot(way, way), 1.0), 0.0, 1.0);
    float d = length(px - a.xy - way * along);
    float left = 1.0 - mix(a.z, b.z, along);
    float wide = uFlameSize * (0.025 + 0.1 * left * left);
    ember = max(ember, left * exp(-sq(d / (wide * 3.0))));
    bright = max(bright, left * left * exp(-sq(d / wide)));
  }
  light += EMBER * ember * 0.4 + mix(FLAME, CORE, bright) * bright * 0.95;

  for (int i = 0; i < HANDS; i++) {
    vec4 hand = uHands[i];
    if (hand.w <= 0.0) continue;
    /* Warm under the palm, and red at the edge, as a hand is with a flame behind it. */
    float d = length(px - hand.xy) / hand.z;
    light += mix(EMBER, FLAME, 0.6) * exp(-d * d * 1.25) * 0.8 * hand.w;
    light += EMBER * exp(-sq((d - 1.02) / 0.24)) * 0.3 * hand.w;
    /* The light on its way there. */
    vec2 from = uFlame - vec2(0.0, uFlameSize * 0.45);
    vec2 way = hand.xy - from;
    float along = clamp(dot(px - from, way) / max(dot(way, way), 1.0), 0.0, 1.0);
    float off = length(px - from - way * along) / hand.z;
    float drift = smoothstep(0.35, 0.75, noise(vec2(along * 5.0 - uTime * 1.5, float(i) * 7.0 + off * 1.4)));
    light += mix(FLAME, CORE, 0.3) * exp(-sq(off / (0.16 + 0.26 * along))) * sin(3.14159 * along) * drift * 0.42 * hand.w;
  }

  vec2 at = c / vec2(mix(1.3, 1.0, uBody.y), uBody.y);
  vec4 f = flame(at, uBeat, uBody.x);
  vec4 loose = wisp(at, uBeat, uBody.x, uLife.y);
  f = mix(f, loose, loose.a * (1.0 - f.a));
  light = mix(light, f.rgb * 1.2, f.a);
  gl_FragColor = vec4(light, f.a);
}
