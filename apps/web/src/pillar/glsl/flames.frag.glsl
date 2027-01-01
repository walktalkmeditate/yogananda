varying vec2 vUv;
varying vec3 vHow;
varying vec4 vLife;

void main() {
  float burns = vHow.x;
  vec2 p = vUv / (mix(0.55, 1.0, burns) * vec2(mix(1.3, 1.0, vLife.y), vLife.y));
  vec4 f = abs(p.x) < 1.5 && p.y > -0.02 && p.y < 1.5 ? flame(p, vHow.y, vLife.x) : vec4(0.0);
  vec4 loose = abs(p.x) < 1.6 && p.y > 0.6 && p.y < 1.9 ? wisp(p, vHow.y, vLife.x, vLife.w) : vec4(0.0);
  f = mix(f, loose, loose.a * (1.0 - f.a));
  vec2 from = vUv - vec2(0.0, 0.42);
  float fades = 1.0 - smoothstep(0.0, 1.78, length(from));
  float halo = exp(-length(from * vec2(1.0, 0.8)) * 2.9) * fades * fades * fades;
  vec3 c = f.rgb * f.a * 0.62 + FIRE * halo * 0.5 * vLife.z;
  c *= smoothstep(0.0, 0.25, burns);
  if (uFlip < 0.0) c *= 0.4;
  c = 1.0 - exp(-c * 1.5);
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)) * (0.5 + 0.5 * burns), 1.0);
}
