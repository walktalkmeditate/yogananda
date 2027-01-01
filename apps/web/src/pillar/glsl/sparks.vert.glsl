attribute vec3 own; /* three numbers of its own. Below 0 the first is one of the train behind the light that climbs */
uniform float uClimbs;
uniform float uFine;
uniform vec3 uHand;
uniform float uPull;
varying float vBright;

void main() {
  float size;
  vec3 p;
  if (own.x < 0.0) {
    float behind = own.y;
    float chapter = uClimbs - behind * uPull;
    p = lampAt(chapter, LAMP_OUT + 0.13 + 0.02 * sin(uTime * 2.0 + own.z * 6.0)) + vec3(0.0, 0.12, 0.0);
    size = mix(15.0, 2.0, abs(behind));
    vBright = mix(1.0, 0.0, abs(behind)) * (abs(behind) < 0.01 ? 1.5 : 0.5);
  } else {
    /* Light rises around the pillar as breath does, drawn to the flame at its top. */
    float breath = uTime * 0.021 + 0.011 * sin(uTime * 0.5712);
    float up = fract(own.x + breath * (0.6 + 0.8 * own.y));
    float chapter = 1.0 + up * 54.0;
    float out_ = mix(0.2 + 0.5 * own.z * own.z, 0.06, smoothstep(0.55, 1.0, up));
    p = lampAt(chapter, out_);
    float a = own.y * 6.2831 + up * 2.0;
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    size = 1.8 + 2.4 * own.z;
    vBright = smoothstep(0.0, 0.1, up) * smoothstep(1.0, 0.93, up) * (0.34 + 0.7 * own.z) * (0.65 + 0.35 * sin(uTime * 1.3 + own.y * 40.0));
  }
  p.y *= uFlip;
  vec4 at = toWindow(p);
  /* They feel the hand, and come to it. */
  vec2 to = uHand.xy - at.xy / at.w;
  float far = length(to * vec2(uStands.w / uStands.z, 1.0));
  if (own.x >= 0.0) at.xy += to * uHand.z * 0.55 * exp(-far * far * 26.0) * at.w;
  gl_Position = at;
  gl_PointSize = size * uFine * (own.x < 0.0 ? 2.4 : 1.6);
}
