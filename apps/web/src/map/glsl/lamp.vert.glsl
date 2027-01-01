attribute vec3 how; /* how much of it burns, whether it was chosen, and which one it is */
uniform float uFine;
varying vec3 vHow;

void main() {
  vHow = how;
  gl_Position = uToWindow * uToEye * vec4(position, 1.0);
  float near = smoothstep(0.75, 0.05, length(uFrom - position));
  float wide = how.z < 0.0 ? 92.0 : mix(26.0, 64.0 + 34.0 * how.x, step(0.001, how.x)) * (0.85 + 0.6 * near) + 26.0 * how.y;
  gl_PointSize = wide * uFine;
}
