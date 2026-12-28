/*
 * "The opal-blue spiritual eye, ringed in gold and centered with a white pentagonal star."
 * Kashi Moni, Lahiri Mahasaya's wife, in Autobiography of a Yogi, chapter 31, telling what she saw when he
 * touched her forehead. The one place on the site where anything is blue.
 */
float star(vec2 p, float size) {
  const vec2 a = vec2(0.809016994, -0.587785252);
  const vec2 b = vec2(-0.809016994, -0.587785252);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(a, p), 0.0) * a;
  p -= 2.0 * max(dot(b, p), 0.0) * b;
  p.x = abs(p.x);
  p.y -= size;
  vec2 edge = 0.42 * vec2(0.587785252, 0.809016994) - vec2(0.0, 1.0);
  float along = clamp(dot(p, edge) / dot(edge, edge), 0.0, size);
  return length(p - edge * along) * sign(p.y * edge.x - p.x * edge.y);
}

/* The ring is one unit out from the middle, and y points up. */
vec3 spiritualEye(vec2 p, float time) {
  float r = length(p);
  float ring = exp(-sq((r - 1.0) / 0.062));
  vec3 light = mix(FLAME, CORE, ring) * (ring * 1.05 + 0.3 * exp(-abs(r - 1.0) * 5.5));
  light += EMBER * 0.14 * exp(-max(0.0, r - 1.0) * 1.5) * step(1.0, r);

  float within = smoothstep(0.97, 0.88, r);
  float turn = 1.6 / (r + 0.45) + time * 0.05;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
  float opal = cloud(q * 2.4 + vec2(time * 0.03, 5.0));
  vec3 blue = mix(vec3(0.13, 0.27, 0.78), vec3(0.02, 0.055, 0.27), smoothstep(0.05, 1.0, r));
  blue += vec3(0.16, 0.34, 0.5) * smoothstep(0.42, 0.78, opal) * (1.0 - 0.5 * r);
  light += blue * within;

  float s = star(p, 0.235);
  float body = smoothstep(0.012, -0.012, s);
  vec3 white = vec3(1.0, 0.99, 0.97);
  light = mix(light, white, body);
  light += vec3(0.62, 0.76, 1.0) * exp(-max(s, 0.0) * 9.0) * 0.55 * (1.0 - body);
  return light;
}

vec3 whirlingLight(vec2 p, float time) {
  float r = length(p);
  float turn = 2.6 / (r + 0.3) + time * 0.55;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
  float a = cloud(q * 1.7 + 3.0);
  float b = cloud(q * 3.6 - vec2(0.0, time * 0.2));
  float mass = smoothstep(0.38, 0.78, a * 0.68 + b * 0.42) * exp(-r * 0.95);
  return mix(vec3(0.3, 0.46, 1.0), vec3(1.0, 0.93, 0.84), smoothstep(0.34, 0.66, b)) * mass * 1.25 + CORE * 0.34 * exp(-r * 3.2);
}
