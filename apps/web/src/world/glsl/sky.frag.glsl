varying vec3 vWay;

/* The dark seas of the moon's near side, as they lie seen from the northern half of the earth. */
float seas(vec2 p) {
  vec2 a = p + 0.05 * (vec2(noise(p * 5.0), noise(p * 5.0 + 7.0)) - 0.5);
  float dark = 0.95 * exp(-dot(a - vec2(-0.3, 0.48), a - vec2(-0.3, 0.48)) * 13.0);
  dark += 0.9 * exp(-dot(a - vec2(0.24, 0.43), a - vec2(0.24, 0.43)) * 26.0);
  dark += 0.95 * exp(-dot(a - vec2(0.42, 0.12), a - vec2(0.42, 0.12)) * 20.0);
  dark += 0.8 * exp(-dot(a - vec2(0.73, 0.28), a - vec2(0.73, 0.28)) * 80.0);
  dark += 0.75 * exp(-dot((a - vec2(0.66, -0.08)) * vec2(1.4, 1.0), a - vec2(0.66, -0.08)) * 32.0);
  dark += 0.7 * exp(-dot((a - vec2(-0.62, 0.12)) * vec2(1.2, 0.5), a - vec2(-0.62, 0.12)) * 10.0);
  dark += 0.7 * exp(-dot(a - vec2(-0.22, -0.3), a - vec2(-0.22, -0.3)) * 15.0);
  dark += 0.7 * exp(-dot(a - vec2(-0.56, -0.4), a - vec2(-0.56, -0.4)) * 60.0);
  return min(1.0, dark);
}

/* A round body lit from one side. The lit side leans down toward the sun below the horizon, and the rest is there by the earth's own light. */
vec3 moon(vec3 d, out float covers) {
  vec3 at = uMoon.xyz;
  vec3 right = normalize(cross(at, vec3(0.0, 1.0, 0.0)));
  vec2 p = vec2(dot(d, right), dot(d, cross(right, at))) / uMoonSize;
  float r = length(p);
  covers = 0.0;
  if (dot(d, at) < 0.0) return vec3(0.0);
  float full = 0.5 - 0.5 * cos(2.0 * PI * uMoon.w);
  vec3 halo = vec3(0.6, 0.72, 1.0) * (0.03 * exp(-r * 0.34) + 0.012 * exp(-r * 0.09)) * (0.2 + 0.8 * full);
  if (r > 1.05) return halo;
  float lean = uMoon.w < 0.5 ? -0.38 : 0.38;
  vec2 q = vec2(cos(lean) * p.x + sin(lean) * p.y, cos(lean) * p.y - sin(lean) * p.x);
  vec3 face = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
  float lit = smoothstep(-0.03, 0.42, dot(face, vec3(sin(2.0 * PI * uMoon.w), 0.0, -cos(2.0 * PI * uMoon.w))));
  float tone = 0.93 - 0.4 * seas(p) + 0.1 * (noise(p * 13.0) - 0.5) + 0.06 * exp(-dot(p - vec2(-0.1, -0.7), p - vec2(-0.1, -0.7)) * 30.0);
  covers = smoothstep(1.03, 0.95, r);
  return halo + covers * vec3(1.0, 0.95, 0.86) * tone * (lit * 1.5 + 0.02);
}

/* The sky turns around its pole, a good deal faster than the real one, and still too slowly to catch at it. */
vec3 turned(vec3 d) {
  vec3 pole = normalize(vec3(0.18, 0.62, -0.76));
  float t = uTime * 0.0011;
  return d * cos(t) + cross(pole, d) * sin(t) + pole * dot(pole, d) * (1.0 - cos(t));
}

float starsAt(vec3 d, float fine, float few) {
  vec3 q = d * fine;
  vec3 cell = floor(q);
  float seed = hash3(cell + 3.0);
  if (seed < few) return 0.0;
  vec3 at = normalize(cell + 0.5 + 0.55 * (vec3(hash3(cell + 7.0), hash3(cell + 13.0), hash3(cell + 23.0)) - 0.5)) * fine;
  float bright = (seed - few) / (1.0 - few);
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.7 + bright * 2.0) + seed * 700.0);
  return smoothstep(0.26, 0.0, length(q - at)) * twinkle * (0.12 + 1.9 * pow(bright, 7.0));
}

float cloud3(vec3 p) {
  return 0.52 * noise3(p) + 0.27 * noise3(p * 2.1 + 7.0) + 0.14 * noise3(p * 4.3 + 3.0) + 0.07 * noise3(p * 9.1);
}

/* Now and then one falls. */
float falling(vec3 d) {
  float nth = floor(uTime / 43.0);
  float t = fract(uTime / 43.0) * 43.0 / 0.8;
  if (t > 1.0 || d.z > -0.05) return 0.0;
  vec2 from = vec2(1.3 * (hash(vec2(nth, 1.0)) - 0.5), 0.34 + 0.4 * hash(vec2(nth, 2.0)));
  vec2 way = normalize(vec2(hash(vec2(nth, 3.0)) - 0.5, -0.32));
  vec2 to = d.xy / -d.z - from;
  float along = dot(to, way);
  float head = 0.34 * t;
  float off = dot(to, vec2(-way.y, way.x));
  return smoothstep(head - 0.17, head, along) * step(along, head) * exp(-sq(off / 0.0013)) * sin(PI * t);
}

vec3 night(vec3 d) {
  vec3 s = turned(d);
  vec3 across = normalize(vec3(0.78, 0.38, 0.5));
  float off = dot(s, across);
  float band = exp(-sq(off / 0.2));
  float milky = 0.0;
  if (band > 0.01) {
    float dust = smoothstep(0.42, 0.68, cloud3(s * 5.5 + 5.0)) * exp(-sq((off + 0.015) / 0.12));
    milky = band * (0.12 + 1.3 * sq(cloud3(s * 7.0 + 2.0))) * (1.0 - 0.85 * dust);
  }
  vec3 c = vec3(0.55, 0.62, 0.8) * milky * 0.07;
  c *= 1.0 + 2.6 * uStarry;
  c += vec3(0.86, 0.92, 1.0) * (starsAt(s, 150.0, mix(0.955, 0.9, uStarry)) + starsAt(s, 260.0, mix(0.94, 0.86, uStarry)) * (0.2 + 1.1 * band + 0.5 * uStarry) * 0.6) * (1.0 + 0.7 * uStarry);
  c += vec3(0.95, 0.97, 1.0) * falling(d) * 1.6;
  return c * smoothstep(-0.01, mix(0.22, 0.05, uStarry), d.y);
}

void main() {
  vec3 d = normalize(vWay);
  vec3 gold;
  vec3 c = clearSky(d, gold) * (1.0 - 0.6 * uStarry);
  float moonCovers;
  vec3 lune = moon(d, moonCovers) * (1.0 - smoothstep(0.16, 0.5, uDay) * 0.82) * uSeen * (1.0 - uCovered);
  c += night(d) * uStars * (1.0 - moonCovers) + lune;

  /* Clouds on a sheet high over the land. They billow, and are lit from the side the sun is on. */
  if (d.y > 0.0) {
    /* Turned, so that the grid the noise is made on never lies along the window. */
    vec2 p = mat2(0.79, 0.61, -0.61, 0.79) * d.xz / (d.y + 0.17) * 0.8 + vec2(uTime * 0.0034, uTime * 0.0011);
    vec2 billows = vec2(noise(p * 1.9 + 3.0), noise(p * 1.9 + 11.0)) - 0.5;
    float drawn = cloud(p * vec2(1.15, 1.15) + billows * 0.85);
    float torn = cloud(p * 5.3 + billows * 2.0);
    float body_ = drawn + 0.2 * (torn - 0.5);
    float thick = smoothstep(0.66 - uCloud * 0.36, 0.86 - uCloud * 0.2, body_) * smoothstep(0.0, 0.09, d.y);
    if (thick > 0.0) {
      vec2 toSun = mat2(0.79, 0.61, -0.61, 0.79) * normalize(uSun.xz + 1e-4) * 0.13;
      float shaded = clamp((cloud((p + toSun) * vec2(1.15, 1.15) + billows * 0.85) - drawn) * 4.2 + 0.42 + 0.5 * (body_ - 0.6), 0.0, 1.0);
      vec3 body = mix(uHorizon, uZenith, 0.3) * mix(1.25, 0.62, shaded) + uSunlight * 0.27 * (1.0 - shaded) + vec3(0.02, 0.024, 0.034) * uMoonlight;
      float near = pow(max(dot(d, uSun), 0.0), 5.0);
      float rim = (1.0 - thick) * near;
      c = mix(c, body, thick * 0.88);
      gold = gold * (1.0 - 0.6 * thick) + uGlow * thick * (1.0 - shaded) * (0.36 + 1.1 * near) * exp(-d.y * 2.2) * uLow + uGlow * rim * thick * 1.6;
    }
  }
  float disc = smoothstep(0.99975, 0.99988, dot(d, uSun)) * smoothstep(-0.02, 0.01, d.y) * (1.0 - uCovered) * uSeen;
  gold += mix(vec3(1.0, 0.9, 0.75), normalize(uGlow + 1e-4) * 1.5, uLow) * disc * 9.0;
  vec3 seen = silver(c) + golden(gold);
  gl_FragColor = vec4(mix(seen, haze(d), exp(-max(d.y, 0.0) * 34.0) * 0.9 * (1.0 - 0.8 * uStarry)), 1.0);
}
