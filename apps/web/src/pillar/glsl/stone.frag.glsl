uniform float uBurns[CHAPTERS];
uniform float uClimbs; /* the chapter that the light has come to */
uniform float uCrown;
varying vec3 vAt;
varying vec3 vOn;
varying vec3 vNormal_;
varying float vTone;

const vec3 MOON = normalize(vec3(-0.62, 0.42, 0.28));
const vec3 GOLD = vec3(1.0, 0.56, 0.2);

void main() {
  vec3 n = normalize(vNormal_);
  if (vAt.y < -0.01) discard;
  float grain = grainOf(vOn * 0.9);
  float deep = noise3(vOn * 4.0);
  /* Black basalt, worn and oiled by many lamps, and bowls of clay. */
  vec3 stone = mix(vec3(0.3, 0.285, 0.265), vec3(0.62, 0.58, 0.53), grain) * (0.7 + 0.5 * deep);
  stone = mix(stone, vec3(0.5, 0.36, 0.25) * (0.7 + 0.5 * grain), vTone);
  n = normalize(n + (vec3(noise3(vOn * 31.0), noise3(vOn * 31.0 + 7.0), noise3(vOn * 31.0 + 15.0)) - 0.5) * 0.4);

  float moon = max(0.0, dot(n, MOON));
  float edge = pow(1.0 - abs(n.z), 3.0) * smoothstep(-0.25, 0.6, -n.x);
  vec3 c = stone * SILVER * (0.026 + 0.21 * moon + 0.3 * edge);

  /* Each lamp lights the stone it stands by. */
  float near = (vAt.y - FIRST) / NEXT + 1.0;
  float gold = 0.0;
  for (int i = -6; i <= 5; i++) {
    float chapter = floor(near) + float(i);
    if (chapter < 1.0 || chapter > float(CHAPTERS)) continue;
    float burns = uBurns[int(chapter) - 1];
    if (burns < 0.01) continue;
    vec3 way = lampAt(chapter, LAMP_OUT) + vec3(0.0, 0.13, 0.0) - vAt;
    float far = dot(way, way);
    gold += burns * (0.25 + max(0.0, dot(n, way) / sqrt(far))) / (1.0 + far * 52.0);
  }
  vec3 way = lampAt(uClimbs, LAMP_OUT + 0.12) + vec3(0.0, 0.12, 0.0) - vAt;
  float far = dot(way, way);
  gold += 1.5 * (0.2 + max(0.0, dot(n, way) / sqrt(far))) / (1.0 + far * 11.0);
  way = vec3(0.0, 10.1, 0.0) - vAt;
  far = dot(way, way);
  gold += uCrown * 1.7 * (0.3 + max(0.0, dot(n, way) / sqrt(far))) / (1.0 + far * 1.5);
  c += stone * GOLD * gold * 1.15;

  if (uFlip < 0.0) c *= 0.5 * exp(-vAt.y * 0.42);
  /* As everything else on the altar is shown: bright light turns softly to white. */
  c = 1.0 - exp(-c * 1.55);
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}
