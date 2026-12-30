uniform sampler2D uSheet;
/* Where on the photograph this is, in its own pixels. */
varying vec2 vPhoto;
varying vec2 vUv;
varying vec3 vAt;
//ALSO

/* The light a photograph was taken in, turned into the light there is now. */
vec3 inThisLight(vec3 albedo, vec3 n, vec3 at) {
  float toSun = 0.5 + 0.5 * dot(n, uSun);
  vec3 sky = mix(uHorizon, uZenith, 0.45);
  vec3 c = silver(albedo * sky * 0.95) + inSunlight(albedo, 0.42 * mix(0.55, 1.1, toSun));
  vec3 night = vec3(0.022, 0.031, 0.056) + vec3(0.075, 0.095, 0.15) * uMoonlight * (0.4 + 0.6 * max(0.0, dot(n, uMoon.xyz)));
  c += silver(albedo * night) * uStars;
  vec3 warm = vec3(0.0);
  for (int i = 0; i < FIRES; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec3 to = uFires[i].xyz - at;
    float away = length(to);
    warm += FIRE * uFires[i].w * (0.45 + 0.55 * max(0.0, dot(n, to / away))) / (1.0 + sq(away / uReach[i]) * 9.0) * smoothstep(5.0, 1.0, away / uReach[i]);
  }
  return c + mix(vec3(luma(albedo)), albedo, 0.45 + 0.55 * uColor) * warm * 1.5 * mix(0.62, 1.0, uLamps);
}

void main() {
  if (uMirror > 0.5 && vAt.y < uWaterline) discard;
  vec2 uv = vUv;
  //MOVES
  vec4 seen = texture2D(uSheet, uv);
  //SEEN
  if (seen.a < 0.015) discard;
  vec3 albedo = max(vec3(0.0), mix(vec3(luma(seen.rgb)), seen.rgb, 1.3));
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)) + vec3(0.0, 0.0, 1e-7));
  if (dot(n, cameraPosition - vAt) < 0.0) n = -n;
  vec3 glows = vec3(0.0);
  //SURFACE
  gl_FragColor = vec4(throughAir(inThisLight(albedo, n, vAt) + glows, vAt), seen.a);
}
