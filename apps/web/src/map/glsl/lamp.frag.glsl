varying vec3 vHow;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  p.y = -p.y;
  float r = length(p);
  float burns = vHow.x;

  /* Chapter 26 is in no place. Its light is the spiritual eye, and it opens when the chapter is finished. */
  if (vHow.z < 0.0) {
    vec3 eye = spiritualEye(p * 3.1, uTime) * mix(0.34, 1.0, burns);
    gl_FragColor = vec4(eye * smoothstep(1.0, 0.72, r), 1.0);
    return;
  }

  /* Seen from so high, a flame is only its light, which drifts, trembles a little, and now and then dips as air passes over. */
  float own = vHow.z * 19.0;
  float drift = sin(uTime * 0.83 + own) * 0.5 + sin(uTime * 1.37 + own * 1.7) * 0.3 + sin(uTime * 2.9 + own * 2.3) * 0.2;
  float tremble = sin(uTime * 11.3 + own * 3.1) * sin(uTime * 7.7 + own);
  float dips = smoothstep(0.93, 1.0, sin(uTime * 0.11 * (1.0 + 0.3 * fract(own)) + own * 5.0)) * (0.5 + 0.5 * sin(uTime * 5.1));
  float flicker = 0.92 + 0.09 * drift + 0.03 * tremble - 0.22 * dips;
  /* A dark lamp: its rim, with the moon on it. */
  float rim = smoothstep(0.09, 0.0, abs(r - 0.3)) * (0.55 + 0.45 * dot(normalize(p + 1e-4), vec2(-0.7, 0.7)));
  vec3 dark = MOONLIT * rim * 0.85;
  /* A burning one: a small flame, and its light in the air. */
  float core = exp(-r * r * 210.0) * 1.6 + exp(-r * r * 60.0) * 0.8;
  float air = exp(-r * 5.2) * (0.42 + 0.3 * burns) * flicker;
  float rays = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 6.0) + exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 6.0);
  vec3 lit = vec3(1.0, 0.93, 0.76) * core + vec3(1.0, 0.61, 0.24) * (air + 0.3 * rays * burns * flicker);
  vec3 c = mix(dark, lit, smoothstep(0.0, 0.12, burns));
  /* A ring that spreads from the one that was chosen, as on water. */
  float spreads = fract(uTime * 0.22);
  c += vec3(1.0, 0.72, 0.38) * vHow.y * (1.0 - spreads) * smoothstep(0.035, 0.0, abs(r - 0.22 - 0.62 * spreads)) * 0.5;
  gl_FragColor = vec4(c * smoothstep(1.0, 0.8, r), 1.0);
}
