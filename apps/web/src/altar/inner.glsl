/* One minute. The flame leaves its lamp, the world goes dark, and the light takes form. */
uniform vec4 uSitting;
uniform vec4 uFrom;

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  float risen = uSitting.x;
  float dark = uSitting.y;
  float whirling = uSitting.z;
  float formed = uSitting.w;
  float reach = min(uSize.x, uSize.y) * 0.185;
  vec2 mid = uSize * vec2(0.5, 0.43);
  vec2 p = vec2(px.x - mid.x, mid.y - px.y) / (reach * (1.0 + 0.045 * sin(uTime * 0.5712)));

  vec3 light = whirlingLight(p * 0.62, uTime) * whirling;
  light += spiritualEye(p, uTime) * formed;
  light += mix(EMBER, FLAME, 0.4) * 0.05 * formed * exp(-length(p) * 0.55);

  vec2 at = mix(uFrom.xy, mid + vec2(0.0, uFrom.z * 0.4), risen);
  at.x += sin(3.14159 * risen) * reach * 0.35;
  vec2 c = vec2(px.x - at.x, at.y - px.y) / uFrom.z;
  float burning = 1.0 - smoothstep(0.0, 0.8, whirling + formed);
  light += mix(EMBER, FLAME, 0.45) * exp(-length(c - vec2(0.0, 0.4)) * 1.2) * 0.42 * burning * dark;
  vec4 f = flame(c, uFrom.w, 0.0);
  f.a *= burning;
  light = mix(light, f.rgb * 1.2, f.a);
  gl_FragColor = vec4(light, max(dark, f.a));
}
