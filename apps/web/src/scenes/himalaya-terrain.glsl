precision highp float;
uniform vec2 uSize;

/*
 * The snows seen from the hills near Ranikhet, traced once into a texture:
 * light from the left in x, light from above in y, distance in z, and cover in w.
 */
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 noised(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
              du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}

float peak(vec2 p, vec2 at, float wide) {
  return exp(-dot(p - at, p - at) / (wide * wide));
}

float height(vec2 p, int detail) {
  float rise = 2.5 * peak(p, vec2(1.15, 13.0), 2.1) + 2.2 * peak(p, vec2(3.1, 13.6), 1.7)
    + 2.0 * peak(p, vec2(-2.6, 13.2), 2.2) + 1.8 * peak(p, vec2(-5.0, 14.0), 2.0) + 1.7 * peak(p, vec2(5.6, 14.0), 2.0);
  float base = mix(0.32, 1.35, smoothstep(6.5, 12.0, p.y)) + rise * 0.62;
  float v = 0.0;
  float a = 0.5;
  vec2 slope = vec2(0.0);
  vec2 x = p * 0.62;
  for (int i = 0; i < 9; i++) {
    if (i >= detail) break;
    vec3 n = noised(x);
    slope += n.yz;
    v += a * n.x / (1.0 + dot(slope, slope));
    a *= 0.46;
    x = mat2(1.6, 1.2, -1.2, 1.6) * x;
  }
  float ridges = v * (1.0 + 1.75 * smoothstep(7.0, 12.0, p.y));
  float valley = 0.55 * smoothstep(1.4, 3.6, p.y) * smoothstep(9.0, 5.0, p.y);
  return base + ridges - valley - 1.15;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize;
  vec2 q = vec2(uv.x * 2.4, mix(-0.62, 0.42, uv.y));
  vec3 eye = vec3(0.0, 1.02, 0.0);
  vec3 ray = normalize(vec3(q.x - 1.35, -q.y, 1.32));
  float t = 1.6;
  float hit = -1.0;
  for (int i = 0; i < 190; i++) {
    vec3 at = eye + ray * t;
    float gap = at.y - height(at.xz, 6);
    if (gap < 0.0012 * t) { hit = t; break; }
    t += max(0.008, gap * 0.36);
    if (t > 22.0) break;
  }
  if (hit < 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 at = eye + ray * hit;
  vec2 e = vec2(0.0019 * hit, 0.0);
  vec3 n = normalize(vec3(
    height(at.xz - e.xy, 8) - height(at.xz + e.xy, 8), 2.0 * e.x,
    height(at.xz - e.yx, 8) - height(at.xz + e.yx, 8)));
  float snow = smoothstep(0.62, 1.2, at.y + 0.3 * noised(at.xz * 4.0).x) * smoothstep(0.2, 0.5, n.y);
  float ground = mix(0.13 + 0.1 * noised(at.xz * 26.0).x, 0.97, snow);
  float side = clamp(dot(n, normalize(vec3(-0.85, 0.42, -0.35))), 0.0, 1.0);
  float above = clamp(dot(n, normalize(vec3(0.25, 0.85, -0.45))), 0.0, 1.0);
  gl_FragColor = vec4(ground * (0.05 + 0.95 * side), ground * (0.12 + 0.88 * above), hit / 22.0, 1.0);
}
