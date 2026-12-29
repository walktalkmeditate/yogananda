/* The flame in a visitor's hand, and the line of light the eye keeps for a moment behind a moving flame. */
uniform vec4 uTrail[TRAIL];

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 c = vec2(px.x - uFlame.x, uFlame.y - px.y) / uFlameSize;
  vec3 light = mix(EMBER, FLAME, 0.45) * exp(-length(c - vec2(0.0, 0.4)) * 1.2) * 0.42;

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

  vec4 f = flame(c / vec2(mix(1.3, 1.0, uBody.y), uBody.y), uBeat, uBody.x);
  light = mix(light, f.rgb * 1.2, f.a);
  gl_FragColor = vec4(light, f.a);
}
