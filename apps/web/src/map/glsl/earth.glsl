uniform mat4 uToEye;
uniform mat4 uToWindow;
uniform vec3 uFrom;

const vec3 MOONLIT = vec3(0.97, 0.955, 0.92);
const vec3 DARK_SEA = vec3(0.041, 0.04, 0.038);
const vec3 IN_THE_AIR = vec3(0.33, 0.322, 0.305);

/* The further one looks across the earth, the more air there is between. */
vec3 overTheEarth(vec3 c, vec3 at) {
  float across = 1.0 - max(0.0, dot(normalize(at), normalize(uFrom - at)));
  return mix(c, IN_THE_AIR, 0.62 * smoothstep(0.62, 1.0, across));
}
