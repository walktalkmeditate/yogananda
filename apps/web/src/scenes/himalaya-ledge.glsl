precision highp float;
uniform vec2 uSize;

/*
 * The ledge and its cave, carved once into a texture: light from the left in x, light from the sky in y,
 * light from the fire in z, and cover in w. It spans x 1.42 to 2.42 and y -0.7 to 0.72 of the scene.
 */
float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float box(vec3 p, vec3 half_, float round_) {
  vec3 d = abs(p) - half_ + round_;
  return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - round_;
}

float blend(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

/* Slate: beds that dip a little to the right, cracked across, weathered round. */
float slate(vec3 p) {
  float tilt = p.y + 0.13 * p.x - 0.06 * p.z + 0.03 * noise(p * 3.0);
  float beds = noise(vec3(p.x * 2.2, tilt * 26.0, p.z * 2.2)) + 0.5 * noise(vec3(p.x * 5.0, tilt * 61.0, p.z * 5.0));
  return 0.034 * beds + 0.075 * noise(p * 4.6) + 0.03 * noise(p * 12.0) + 0.011 * noise(p * 31.0);
}

const vec3 FIRE = vec3(2.17, -0.118, 0.36);

float rock(vec3 p) {
  float ground = p.y + 0.165 + 0.32 * smoothstep(1.98, 1.5, p.x + 0.1 * noise(p * 3.0)) - 0.03 * p.z;
  ground = max(ground, -(p.x - 1.44 - 0.12 * noise(p * vec3(2.0, 5.0, 3.0))));
  float mass = box(p - vec3(2.42, 0.46, 0.98), vec3(0.5, 0.6, 0.66), 0.13);
  mass = blend(mass, box(p - vec3(2.34, 0.13, 0.42), vec3(0.42, 0.085, 0.3), 0.06), 0.1);
  mass = blend(mass, box(p - vec3(1.93, -0.09, 0.62), vec3(0.075, 0.12, 0.13), 0.05), 0.07);
  float hollow = length((p - vec3(2.24, -0.09, 0.36)) / vec3(0.27, 0.125, 0.5)) - 1.0;
  mass = max(mass, -hollow * 0.125);
  float boulder = length((p - vec3(1.8, -0.17, 0.1)) / vec3(1.0, 0.72, 1.0)) - 0.062;
  float all = min(blend(ground, mass, 0.05), boulder);
  return (all - slate(p) + 0.07) * 0.62;
}

float open_(vec3 p, vec3 n) {
  float v = 0.0;
  float a = 1.0;
  for (int i = 1; i <= 5; i++) {
    float d = 0.02 * float(i * i) * 0.6;
    v += a * (d - rock(p + n * d) / 0.62);
    a *= 0.62;
  }
  return clamp(1.0 - 3.4 * v, 0.0, 1.0);
}

float reaches(vec3 from, vec3 to) {
  vec3 way = to - from;
  float far = length(way);
  way /= far;
  float clear_ = 1.0;
  float t = 0.03;
  for (int i = 0; i < 26; i++) {
    float d = rock(from + way * t);
    clear_ = min(clear_, 9.0 * d / t);
    t += clamp(d, 0.012, 0.06);
    if (t > far - 0.03) break;
  }
  return clamp(clear_, 0.0, 1.0);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize;
  vec2 q = vec2(1.42 + uv.x, -0.7 + 1.42 * uv.y);
  vec3 eye = vec3(1.72, 0.06, -2.1);
  vec3 ray = normalize(vec3(q.x, -q.y, 0.0) - eye);
  float t = 1.3;
  bool hit = false;
  for (int i = 0; i < 130; i++) {
    float d = rock(eye + ray * t);
    if (d < 0.0007) { hit = true; break; }
    t += d;
    if (t > 4.4) break;
  }
  if (!hit) { gl_FragColor = vec4(0.0, 0.0, 0.0, step(2.0, q.x)); return; }
  vec3 p = eye + ray * t;
  vec2 e = vec2(0.0016, 0.0);
  vec3 n = normalize(vec3(rock(p + e.xyy) - rock(p - e.xyy), rock(p + e.yxy) - rock(p - e.yxy), rock(p + e.yyx) - rock(p - e.yyx)));
  float shade = open_(p, n);
  float vein = smoothstep(0.035, 0.0, abs(noise(p * vec3(3.0, 7.0, 3.0) + 9.0) - 0.5)) * smoothstep(0.55, 0.7, noise(p * 2.4 + 20.0));
  float snow = smoothstep(0.72, 0.9, n.y) * smoothstep(0.42, 0.62, noise(p * vec3(6.0, 2.0, 6.0))) * smoothstep(0.35, 0.8, shade);
  float stone = mix(0.3 + 0.26 * noise(p * 17.0), 0.92, max(vein * 0.8, snow));
  float side = clamp(dot(n, normalize(vec3(-0.8, 0.45, -0.4))), 0.0, 1.0);
  float above = 0.35 + 0.65 * clamp(n.y * 0.7 + 0.3 - 0.35 * n.z, 0.0, 1.0);
  vec3 away = FIRE + vec3(0.0, 0.035, -0.03) - p;
  float near = 1.0 / (1.0 + 60.0 * dot(away, away));
  float lit = clamp(dot(n, normalize(away)) * 0.75 + 0.25, 0.0, 1.0) * near * mix(0.16, 1.0, reaches(p + n * 0.006, FIRE + vec3(0.0, 0.035, -0.03)));
  gl_FragColor = vec4(stone * side * (0.3 + 0.7 * shade), stone * above * shade, clamp(lit * (0.45 + stone) * 1.5, 0.0, 1.0), 1.0);
}
