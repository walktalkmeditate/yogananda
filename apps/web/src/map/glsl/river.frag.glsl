varying vec3 vStream;
varying vec3 vAt;

void main() {
  /* Moonlight runs down it to the sea. */
  float runs = pow(0.5 + 0.5 * sin(vStream.y * 9.0 - uTime * 0.55), 14.0);
  float ripples = 0.8 + 0.2 * sin(vStream.y * 120.0 - uTime * 1.6);
  float edge = 1.0 - vStream.x * vStream.x;
  float far = smoothstep(1.35, 0.75, length(uFrom - vAt));
  float strong = (0.2 + 0.17 * vStream.z + 0.55 * runs) * ripples * mix(0.62, 1.0, far);
  /* A shore only shows where the land ends. */
  if (vStream.z < 0.0) strong = 0.2;
  gl_FragColor = vec4(MOONLIT, edge * strong);
}
