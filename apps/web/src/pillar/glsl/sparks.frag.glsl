varying float vBright;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float c = (exp(-r * r * 26.0) * 1.4 + exp(-r * 4.2) * 0.42) * vBright * smoothstep(1.0, 0.7, r);
  if (uFlip < 0.0) c *= 0.3;
  gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.25), vec3(1.0, 0.92, 0.74), smoothstep(0.5, 1.4, c)) * c, 1.0);
}
