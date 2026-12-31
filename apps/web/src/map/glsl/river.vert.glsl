attribute vec3 toward;
attribute vec3 stream; /* which side, how far down the river, and how wide */
uniform vec2 uWindow;
uniform float uFine;
varying vec3 vStream;
varying vec3 vAt;

void main() {
  vStream = stream;
  vAt = position;
  vec4 here = uToWindow * uToEye * vec4(position, 1.0);
  vec4 there = uToWindow * uToEye * vec4(toward, 1.0);
  vec2 along = normalize((there.xy / there.w - here.xy / here.w) * uWindow + vec2(1e-5));
  float wide = max(0.0, stream.z) * (0.8 + 1.4 * smoothstep(0.5, 0.05, length(uFrom - position))) + 0.75;
  here.xy += vec2(-along.y, along.x) * stream.x * wide * uFine / uWindow * here.w;
  gl_Position = here;
}
