uniform float uStar;
varying vec2 vUv;
void main() {
  /* Over the great flame, once the whole book is finished. */
  vUv = position.xy * 2.0;
  vec4 at = toWindow(vec3(0.0, 11.4, 0.0));
  at.xy += position.xy * 3.0 * uStands.zw * AWAY;
  gl_Position = uStar < 0.004 ? vec4(2.0) : at;
}
// ---
uniform float uStar;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  gl_FragColor = vec4(spiritualEye(vUv * 3.0 / mix(0.4, 1.0, uStar), uTime) * uStar * smoothstep(1.0, 0.75, r), 1.0);
}
