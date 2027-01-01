attribute vec4 leg; /* from which lamp to which, how far along, and which side of the thread */
attribute float which;
uniform vec3 uPlaces[LAMPS];
uniform vec2 uLegs[LEGS]; /* how much of it is drawn, and its place among those that are */
uniform vec2 uWindow;
uniform float uFine;
varying vec4 vLeg;

vec3 over(float t) {
  vec3 a = uPlaces[int(leg.x)];
  vec3 b = uPlaces[int(leg.y)];
  float far = length(b - a);
  /* The book goes some ways more than once, and each time the thread lies a little higher or lower. */
  float lift = far * (0.13 + 0.07 * fract(which * 0.618)) * 4.0 * t * (1.0 - t);
  return normalize(mix(a, b, t)) * (mix(length(a), length(b), t) + lift);
}

void main() {
  vLeg = vec4(leg.z, leg.w, uLegs[int(which)]);
  vec4 here = uToWindow * uToEye * vec4(over(leg.z), 1.0);
  vec4 there = uToWindow * uToEye * vec4(over(leg.z + 0.01), 1.0);
  vec2 along = normalize((there.xy / there.w - here.xy / here.w) * uWindow + vec2(1e-5));
  here.xy += vec2(-along.y, along.x) * leg.w * 3.2 * uFine / uWindow * here.w;
  gl_Position = here;
}
