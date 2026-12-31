/* A cloth on a table. Each point of it is given by how far across it is, and by its part: 0 to 1 the fringe, to 2 what hangs, to 3 the bend over the edge, to 4 what lies on top. */
uniform float uSpan;
uniform float uTop;
uniform float uEdge;
uniform float uBack;
uniform float uHangs;
uniform float uFringe;
uniform float uRound;
uniform float uCalm;
/* How the air blows along the front, from one end to the other. */
uniform float uWind[WINDS];

float blowsAt(float x) {
  float at = clamp(x / uSpan + 0.5, 0.0, 0.999) * float(WINDS - 1);
  int i = int(at);
  return mix(uWind[i], uWind[i + 1], smoothstep(0.0, 1.0, fract(at)));
}

/* How far forward the cloth stands at this place, hanging this far down, 0 to 1. The folds open toward the hem. */
float fold(float x, float down) {
  float a = x * 17.0 + 1.9 * sin(x * 4.1 + 0.7) + 1.1 * sin(x * 9.7 + 2.0);
  float deep = 0.55 + 0.45 * sin(x * 3.3 + 1.0) * sin(x * 1.7);
  float wave = 0.5 + 0.5 * sin(a);
  float breath = 0.0022 * sin(x * 6.0 - uTime * 0.7) * (1.0 - 0.75 * uCalm) + 0.0012 * sin(uTime * 0.5712 + x);
  return 0.03 * deep * wave * sqrt(wave) * pow(down, 0.7) + (blowsAt(x) + breath) * down * down;
}
