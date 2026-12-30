interface Shore {
  /** GLSL for how far out from the waves' last reach a point `vAt` of the water is, and how far along the coast. */
  out: string;
  along: string;
  /** How far the breakers are apart, and how far out they begin. */
  apart: number;
  reach: number;
}

/** Waves that come in one behind another, break, and run up the sand. */
export const surf = ({ out, along, apart, reach }: Shore): { own: string } => ({
  own: `
  float out_ = ${out};
  float along_ = ${along};
  float wander = 1.7 * (noise(vec2(along_ * 0.2, uTime * 0.03)) - 0.5) + 0.5 * (noise(vec2(along_ * 0.9, uTime * 0.05 + 7.0)) - 0.5);
  float near = smoothstep(${reach.toFixed(1)}, ${(reach * 0.35).toFixed(1)}, out_);
  float turn = (out_ + wander) / ${apart.toFixed(1)} + uTime * 0.085;
  float roll = fract(turn);
  float lasts = noise(vec2(along_ * 0.16 + floor(turn) * 5.0, floor(turn) * 3.0));
  float crest = smoothstep(0.0, 0.07, roll) * smoothstep(0.1 + 0.42 * lasts, 0.08, roll) * near;
  float torn = cloud(vec2(along_ * 1.3, out_ * 2.6 + uTime * 0.5));
  float fine = noise(vec2(along_ * 7.0, out_ * 11.0 + uTime * 1.4));
  white = max(white, crest * smoothstep(0.3, 0.58, torn + 0.3 * crest + 0.16 * fine) * 0.95);
  float lace = smoothstep(0.04, 0.0, abs(torn - 0.5 - 0.12 * (fine - 0.5))) * smoothstep(3.2, 0.2, out_) * 0.5;
  float edge_ = smoothstep(0.32, 0.0, abs(out_ + 0.35 + 0.3 * sin(uTime * 0.53) + 0.3 * wander)) * 0.8 * smoothstep(0.25, 0.6, torn + 0.3 * fine);
  white = max(white, max(lace, edge_));
  body = mix(body, uShallow * (sky + uSunlight * 0.3), smoothstep(7.0, 0.0, out_) * 0.6);
  body += uShallow * uSunlight * 0.4 * smoothstep(0.0, 0.05, roll) * smoothstep(0.16, 0.05, roll) * near;
  shines *= 1.0 - 0.5 * crest;`,
});
