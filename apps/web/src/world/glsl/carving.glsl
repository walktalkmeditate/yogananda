/* A row of carved lotus petals: `u` counts petals along the row, `v` runs from their roots to their tips. */
float petals(float u, float v) {
  float x = abs(fract(u) - 0.5) * 2.0;
  float reach = 0.97 * sqrt(max(0.0, 1.0 - v * v * v)) * smoothstep(-0.5, 0.35, v);
  float front = smoothstep(0.0, 0.2, reach - x) * (0.62 + 0.3 * (1.0 - x));
  float heart = smoothstep(0.0, 0.16, reach * 0.62 - x) * smoothstep(0.86, 0.7, v) * 0.2;
  float y = abs(fract(u + 0.5) - 0.5) * 2.0;
  float behind = smoothstep(0.0, 0.2, 0.9 * sqrt(max(0.0, 1.0 - v * v)) - y) * 0.42;
  return max(front + heart, behind);
}

/* A frame's carving at `v` across it, 0 at the picture and 1 outside, and `s` along it in frame widths. */
float carving(float v, float s) {
  if (v < 0.13) return 0.95 * sqrt(max(0.0, 1.0 - sq((v - 0.065) / 0.065)));
  if (v < 0.34) {
    vec2 bead = vec2((fract(s / 0.21) - 0.5) * 2.1, (v - 0.235) / 0.095);
    return 0.16 + 0.72 * sqrt(max(0.0, 1.0 - dot(bead, bead)));
  }
  if (v < 0.9) return 0.12 + 0.82 * petals(s / 0.5, (v - 0.34) / 0.56);
  return 0.35 + 0.6 * sqrt(max(0.0, 1.0 - sq((v - 0.95) / 0.05)));
}

/* Old stone: broad stains, a fine grain, and here and there a chip. */
float grainOf(vec3 p) {
  float broad = noise3(p * 7.0) * 0.6 + noise3(p * 17.0) * 0.4;
  float fine = noise3(p * 130.0) * 0.55 + noise3(p * 270.0) * 0.45;
  float chips = smoothstep(0.8, 0.96, noise3(p * 74.0 + 9.0));
  return clamp(0.36 + 0.42 * broad + 0.42 * (fine - 0.5) - 0.38 * chips, 0.0, 1.0);
}
