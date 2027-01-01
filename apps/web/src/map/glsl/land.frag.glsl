uniform sampler2D uRelief;
uniform sampler2D uShape;
uniform sampler2D uLamplight;
varying vec2 vOn;
varying vec3 vAt;

void main() {
  float seen = texture2D(uRelief, vOn).r;
  float land = smoothstep(0.25, 0.75, texture2D(uShape, vOn).g);

  /* From near, the photograph is too coarse, and the ground has a grain of its own. */
  float near = smoothstep(0.32, 0.07, length(uFrom - vAt));
  seen *= 1.0 + near * land * 0.75 * (cloud(vOn.yx * 95.0) + 0.5 * cloud(vOn * 390.0) - 0.75);
  seen *= mix(0.62, 1.0, max(land, 1.0 - near));

  /* Clouds are over it, and only their shadows are seen. */
  float clouds = cloud(vOn * vec2(7.0, 6.6) + vec2(uTime * 0.006, uTime * 0.0025));
  float lit = 1.0 - 0.42 * smoothstep(0.42, 0.72, clouds);
  vec3 c = MOONLIT * (seen * 0.95 + 0.85 * seen * seen) * lit;

  /* The moon stands over the Bay of Bengal, and the water there glitters. */
  vec2 fromMoon = (vOn - vec2(0.66, 0.66)) * vec2(1.0, 1.25);
  float path = exp(-dot(fromMoon, fromMoon) * 13.0);
  vec2 wave = vOn * vec2(420.0, 400.0);
  float glitter = noise(wave + vec2(uTime * 0.5, uTime * 0.2)) * noise(wave * 2.3 - vec2(uTime * 0.6, uTime * 0.8));
  c += MOONLIT * (1.0 - land) * path * (0.1 + 0.07 * glitter + 0.16 * smoothstep(0.5, 0.8, glitter)) * (0.55 + 0.45 * lit);

  /* Lamplight on the ground. */
  float glow = texture2D(uLamplight, vOn).r;
  c += vec3(1.0, 0.6, 0.23) * glow * (0.07 + 1.25 * seen) * (1.0 - 0.45 * near);

  vec2 edge = smoothstep(vec2(0.0), vec2(0.16), vOn) * smoothstep(vec2(0.0), vec2(0.16, 0.13), 1.0 - vOn);
  c = mix(DARK_SEA, c, edge.x * edge.y);
  gl_FragColor = vec4(overTheEarth(c, vAt), 1.0);
}
