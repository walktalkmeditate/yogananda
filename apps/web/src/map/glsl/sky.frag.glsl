varying vec3 vAt;

/* A star here and there: one in a few of the cells that the sky is cut into. */
float stars(vec3 way, float fine) {
  vec3 cell = floor(way * fine);
  float which = hash3(cell);
  vec3 star = normalize(cell + 0.5 + 0.6 * (vec3(hash3(cell + 7.0), hash3(cell + 13.0), hash3(cell + 29.0)) - 0.5));
  float isHere = step(0.72, which) * step(length(floor(star * fine) - cell), 0.5);
  float size = length(fwidth(way)) * 1.15;
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.7 + 2.0 * hash3(cell + 41.0)) + which * 60.0);
  return isHere * (1.0 - smoothstep(0.0, size, length(way - star))) * (0.22 + 0.78 * pow(hash3(cell + 3.0), 5.0)) * twinkle;
}

void main() {
  vec3 way = normalize(vAt - uFrom);
  float passes = length(cross(uFrom, way));
  float over = max(0.0, passes - 1.0);
  /* The thin air along the edge of the earth, lit by a moon that stands behind us. */
  vec3 c = IN_THE_AIR * (0.95 * exp(-over / 0.0075) + 0.34 * exp(-over / 0.045));
  c += vec3(0.03, 0.029, 0.028);
  c += MOONLIT * (1.9 * stars(way, 21.0) + 0.9 * stars(way.zxy, 43.0)) * smoothstep(0.004, 0.05, over);
  gl_FragColor = vec4(c, 1.0);
}
