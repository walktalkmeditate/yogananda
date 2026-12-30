varying vec2 vUv;
uniform sampler2D uPicture;
uniform sampler2D uBloom;
uniform vec2 uSize;
uniform float uSeconds;
uniform float uBlooms;
uniform float uDim;

float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/* How film answers light: slowly in the dark, evenly in the middle, and gently at the top. */
vec3 film(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 c = texture2D(uPicture, vUv).rgb + texture2D(uBloom, vUv).rgb * uBlooms;
  vec2 edge = vUv - 0.5;
  edge.x *= min(1.0, uSize.x / uSize.y * 0.8);
  c *= 1.0 - 0.62 * dot(edge, edge) * 1.5;
  c = pow(film(c * uDim), vec3(1.0 / 2.2));
  float speck = grain(floor(gl_FragCoord.xy / max(1.0, uSize.y / 1000.0)) + floor(mod(uSeconds * 12.0, 97.0)) * 3.7) - 0.5;
  gl_FragColor = vec4(c + speck * 0.022, 1.0);
}
