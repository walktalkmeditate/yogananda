uniform float uSpark; /* how far along the whole way the spark is, in stretches of it */
varying vec4 vLeg;

void main() {
  float t = vLeg.x;
  float side = abs(vLeg.y);
  if (t > vLeg.z) discard;
  float line = smoothstep(0.42, 0.08, side);
  float behind = uSpark - (vLeg.w + t);
  float trail = step(0.0, behind) * exp(-behind * 2.6);
  float head = exp(-behind * behind * 900.0);
  /* While it is being drawn, its end glows. */
  float tip = exp(-(vLeg.z - t) * 26.0) * step(vLeg.z, 0.999);
  vec3 c = vec3(1.0, 0.64, 0.27) * (line * (0.3 + 1.1 * trail) + (1.0 - side) * (0.26 * trail));
  c += vec3(1.0, 0.9, 0.7) * (1.0 - side) * (1.3 * head + 1.2 * tip);
  gl_FragColor = vec4(c, 1.0);
}
