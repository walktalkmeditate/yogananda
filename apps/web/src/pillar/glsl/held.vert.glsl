/* Sparks that hold the shape of a thing. */
uniform vec2 uReach;  /* how much of the canvas half the thing takes, each way */
uniform float uSpark; /* how large one spark is, in pixels */
uniform float uTime;
uniform float uSways;
attribute float own;
varying float vHeat;

void main() {
  vec2 p = position.xy;
  /* It turns a little, as a thing does that hangs by a thread, and breathes with the altar. */
  float turn = uSways * 0.3 * sin(uTime * 0.43);
  float deep = (fract(own * 7.13) - 0.5) * 0.12;
  p.x = p.x * cos(turn) + deep * sin(turn);
  p.y += uSways * 0.025 * sin(uTime * 0.571);
  p += uSways * 0.005 * vec2(sin(uTime * 1.3 + own * 40.0), cos(uTime * 1.1 + own * 57.0));

  vec2 at = p * uReach;
  /* No spark is cut off at the edge of the canvas. */
  float whole = (1.0 - smoothstep(0.8, 0.98, abs(at.x))) * (1.0 - smoothstep(0.8, 0.98, abs(at.y)));
  /* The lamp is on its left. A gleam goes over it now and then, and each spark has a life of its own. */
  float lamplight = 0.62 - 0.16 * p.x;
  float gleam = exp(-pow((p.x + p.y * 0.5 - mix(-3.0, 6.0, fract(uTime / 7.0))) * 2.6, 2.0));
  float lives = 0.5 + 0.5 * sin(uTime * (1.2 + 2.6 * fract(own * 3.7)) + own * 80.0);
  vHeat = whole * (lamplight * (0.74 + 0.34 * lives) + uSways * 0.24 * gleam);
  gl_Position = vec4(at, 0.0, 1.0);
  gl_PointSize = uSpark * (0.85 + 0.45 * fract(own * 5.3) + 0.35 * gleam * uSways);
}
