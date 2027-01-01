varying vec3 vAt;
uniform sampler2D uMirrored;
uniform vec2 uSize;
uniform vec3 uWaves;
/* Where it was touched, when, and how hard. */
uniform vec4 uTouches[TOUCHES];
uniform vec3 uDeep;
uniform vec3 uShallow;
//ALSO

/* How the surface leans here. Waves too small to be seen at this distance are left out, and make it rough instead. */
vec2 leaning(vec2 p, float foot, out float rough) {
  vec2 g = vec2(0.0);
  rough = 0.0;
  float f = uWaves.x;
  float a = uWaves.y;
  p += (vec2(noise(p * f * 0.11 + uTime * 0.02), noise(p * f * 0.13 + 40.0 - uTime * 0.017)) - 0.5) * 5.0 / f;
  float gusts = 0.45 + 1.1 * noise(p * f * 0.045 + vec2(uTime * 0.03, 7.0));
  for (int i = 0; i < 13; i++) {
    float turn = uWaves.z + 2.3 * sin(float(i) * 12.9 + 1.0);
    vec2 way = vec2(sin(turn), cos(turn));
    float phase = dot(p, way) * f - uTime * sqrt(f) * 0.75 + float(i) * 5.3;
    float seen = exp(-sq(foot * f * 0.5));
    float crest = cos(phase) * (1.0 + 0.35 * sin(phase));
    g += way * crest * a * seen;
    rough += a * a * (1.0 - seen * seen) * 0.5;
    f *= 1.36;
    a *= mix(1.0, gusts, smoothstep(2.0, 9.0, float(i))) * 0.955;
  }
  for (int i = 0; i < TOUCHES; i++) {
    vec4 touch = uTouches[i];
    if (touch.w <= 0.0) continue;
    float since = uTime - touch.z;
    if (since > 7.0) continue;
    vec2 out_ = p - touch.xy;
    float r = length(out_) + 1e-3;
    float front = r - since * 0.9;
    g += out_ / r * touch.w * cos(front * 11.0) * exp(-sq(front / 0.42)) * exp(-since * 0.62) / (1.0 + r * 0.35);
  }
  return g;
}

void main() {
  vec3 way = vAt - cameraPosition;
  float far = length(way);
  vec3 d = way / far;
  float foot = far * far / max(0.05, -way.y) / uSize.y * 0.9;
  float rough;
  vec2 g = leaning(vAt.xz, foot, rough);
  vec2 swell;
  float swellHigh = swellAt(vAt.xz, swell);
  g += swell;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float facing = clamp(dot(n, -d), 0.0, 1.0);
  float shines = mix(0.05, 1.0, pow(1.0 - facing, 3.4));

  /* What it mirrors is looked up where a leaning surface would send the eye. Rough water smears it up and down. */
  vec2 uv = gl_FragCoord.xy / uSize;
  uv.y = 1.0 - uv.y;
  float blurs = sqrt(rough);
  g = clamp(g, -1.4, 1.4);
  vec2 bends = vec2(g.x * 0.32, abs(g.y) * 0.62 + g.y * 0.2) / (1.0 + far * 0.045);
  vec2 at = uv + bends;
  vec3 mirrored = vec3(0.0);
  float reach = min(0.2, blurs * 0.85);
  for (int i = 0; i < 5; i++) {
    float t = float(i) / 4.0;
    vec2 shift = vec2((hash(gl_FragCoord.xy + float(i) * 7.0) - 0.5) * reach * 0.16, (t + 0.2 * hash(gl_FragCoord.yx + float(i))) * reach);
    mirrored += texture2D(uMirrored, clamp(at + shift, 0.002, 0.998)).rgb * (1.0 - 0.6 * t);
  }
  mirrored /= 3.5;

  vec3 sky = mix(uHorizon, uZenith, 0.6);
  vec3 body = mix(uDeep, uShallow, clamp(0.25 + g.y * 1.4, 0.0, 1.0)) * (sky * 0.9 + uSunlight * max(uSun.y, 0.0) * 0.35 + vec3(0.5, 0.62, 0.9) * uMoonlight * 0.02);
  float white = 0.0;
  if (uSwell > 0.0) {
    float torn = cloud(vAt.xz * 1.9 + vec2(uTime * 0.25, -uTime * 0.4)) * 0.75 + noise(vAt.xz * 9.0 + uTime) * 0.25;
    white = smoothstep(0.52, 0.86, torn + swellHigh / uSwell * 0.42 - 0.12) * smoothstep(0.02, 0.12, uSwell) * 0.85;
    body += silver(uShallow) * max(0.0, swellHigh / uSwell) * 0.18 * uDay;
  }
  //OWN
  vec3 c = mix(silver(body), mirrored, shines);
  c = mix(c, silver(vec3(0.8) * (sky + uSunlight * 0.55)) , clamp(white, 0.0, 1.0));

  /* The sun's and the moon's glitter, wave by wave. */
  vec3 r = reflect(d, n);
  r.y = abs(r.y);
  float wide = mix(900.0, 60.0, clamp(blurs * 2.2, 0.0, 1.0));
  float bySun = pow(max(dot(r, uSun), 0.0), wide) * smoothstep(-0.12, 0.03, uSun.y);
  c += inSunlight(vec3(1.0), bySun * mix(2.0, 0.55, clamp(blurs * 2.0, 0.0, 1.0)));
  float byMoon = pow(max(dot(r, uMoon.xyz), 0.0), wide * 0.7) * uMoonlight;
  c += silver(vec3(0.7, 0.8, 1.0)) * byMoon * 0.55;
  gl_FragColor = vec4(throughAir(c, vAt), 1.0);
}
