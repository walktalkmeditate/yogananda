/*
 * A flame at the origin, one unit tall, pointing up, as a lamp of ghee burns: clear at its foot, a dim hollow around the
 * wick where nothing burns yet, then the bright body, and an edge of deeper orange that ends in nothing.
 * Waves climb it, and pinch it as they go. In still air it hardly moves, and stands taller.
 */
vec4 flame(vec2 p, float seed, float lean) {
  float restless = 1.0 - 0.93 * uCalm;
  float rise = clamp(p.y, 0.0, 1.5);
  float sway = (noise(vec2(uTime * 1.1 + seed, rise * 1.2 - uTime * 1.2)) - 0.5) * 0.44 * restless;
  float lick = (noise(vec2(seed * 5.0 + 3.0, rise * 3.4 - uTime * 3.6)) - 0.5) * 0.11 * restless;
  p.x -= (sway + lean) * rise * rise + lick * rise;
  float tip = 1.0 + 0.2 * (noise(vec2(uTime * 2.3 + seed * 3.0, 5.0)) - 0.5) * restless + uCalm * (0.1 + 0.012 * sin(uTime * 0.5712));
  float y = p.y / tip;
  if (y < 0.0 || y > 1.02) return vec4(0.0);
  float up = clamp(y, 0.0, 1.0);
  float pinch = 1.0 + 0.3 * (noise(vec2(seed * 2.0, up * 3.2 - uTime * 3.4)) - 0.5) * restless * up;
  float width = 0.37 * pow(up, 0.46) * pow(1.0 - up, 0.92) * (1.0 + 0.16 * up) * pinch;
  float deep = width - abs(p.x);
  float inside = clamp(deep / max(width, 0.02), 0.0, 1.0);

  float bright = smoothstep(0.0, 0.62, inside) * smoothstep(0.06, 0.36, up) * smoothstep(1.04, 0.62, up);
  vec3 color = mix(mix(EMBER * 1.3, FIRE * 1.7, smoothstep(0.0, 0.34, inside)), vec3(1.0, 0.74, 0.36) * 4.2, bright);
  float hollow = exp(-sq((up - 0.12) / 0.11) - sq(p.x / 0.055));
  color = mix(color, EMBER * 0.5, 0.72 * hollow);
  float body = smoothstep(-0.014, 0.05, deep);
  float solid = mix(0.3, 1.0, smoothstep(0.0, 0.3, up)) * mix(0.55, 1.0, smoothstep(1.0, 0.72, up)) * (1.0 - 0.3 * hollow);
  return vec4(color, body * solid);
}

/* A wisp that has come loose from the tip of such a flame, and is `gone` so far up, 0 to 1. */
vec4 wisp(vec2 p, float seed, float lean, float gone) {
  if (gone <= 0.0) return vec4(0.0);
  float rise = clamp(p.y, 0.0, 1.9);
  p.x -= lean * rise * rise + (noise(vec2(seed * 3.0, uTime * 2.6)) - 0.5) * 0.3 * gone;
  float left = 1.0 - gone;
  vec2 d = (p - vec2(0.0, 1.0 + 0.62 * gone)) / vec2(0.085 * (0.45 + 0.55 * left), 0.2 * (0.35 + 0.65 * left));
  float body = smoothstep(1.0, 0.1, length(vec2(d.x * (1.0 + 0.6 * max(0.0, d.y)), d.y)));
  return vec4(mix(EMBER * 1.3, FIRE * 2.2, body), body * left * left * 0.85);
}
