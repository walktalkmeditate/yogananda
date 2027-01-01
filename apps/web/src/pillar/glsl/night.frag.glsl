/* The sky, and still water that the pillar stands in. */
uniform vec2 uWindow;
uniform vec3 uGleam; /* where the pillar's light falls on the water, and how much of it there is */
varying vec2 vUv;

float stars(vec2 p, float fine) {
  vec2 cell = floor(p * fine);
  float which = hash(cell);
  vec2 off = fract(p * fine) - 0.5 - 0.6 * (vec2(hash(cell + 7.0), hash(cell + 19.0)) - 0.5);
  float size = fine * 1.1 / uWindow.y;
  float twinkle = 0.7 + 0.3 * sin(uTime * (0.6 + 1.8 * hash(cell + 31.0)) + which * 50.0);
  return step(0.8, which) * (1.0 - smoothstep(size * 0.3, size * 1.6, length(off))) * (0.14 + 0.86 * pow(hash(cell + 3.0), 6.0)) * twinkle;
}

vec3 sky(vec2 p, float over) {
  vec3 c = mix(vec3(0.062, 0.057, 0.052), vec3(0.022, 0.0215, 0.021), smoothstep(0.0, 0.55, over));
  float mist = cloud(vec2(p.x * 1.4 + uTime * 0.006, over * 5.0)) * exp(-over * 7.0);
  c += vec3(0.07, 0.064, 0.056) * mist;
  return c + SILVER * (stars(p, 17.0) + 0.55 * stars(p + 3.7, 34.0)) * smoothstep(0.03, 0.3, over);
}

void main() {
  vec2 p = vec2((vUv.x - 0.5) * uWindow.x / uWindow.y, vUv.y);
  /* The edge of the water is as high as the eye. */
  float edge = (uStands.y + EYE * uStands.w) * 0.5 + 0.5;
  float over = p.y - edge;
  vec3 c;
  if (over > 0.0) c = sky(p, over);
  else {
    float deep = -over / max(edge, 0.02);
    float ripples = (noise(vec2(p.x * 9.0 / (0.1 + deep), 60.0 * sqrt(deep) - uTime * 0.25)) - 0.5) * 0.03 * deep;
    c = sky(vec2(p.x + ripples, 0.0), -over + ripples) * mix(0.78, 0.46, deep);
    /* Lamplight lies on the water toward us. */
    float across = (vUv.x * 2.0 - 1.0 - uGleam.x) * uWindow.x / uWindow.y;
    float streaks = smoothstep(0.35, 0.9, noise(vec2(p.x * 5.0, 90.0 * sqrt(deep) - uTime * 0.5)));
    c += vec3(1.0, 0.55, 0.2) * uGleam.z * exp(-across * across * 5.0) * (0.025 + 0.11 * streaks) * smoothstep(0.0, 0.25, deep);
  }
  gl_FragColor = vec4(c, 1.0);
}
