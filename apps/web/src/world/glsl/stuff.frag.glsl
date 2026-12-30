varying vec3 vAt;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vOwn;
varying vec3 vTint;
#ifdef FRAMED
varying vec3 vAlong;
varying vec3 vAcross;
#endif
//PLACES

/* Turns a surface by how its height changes, measured on the screen itself. */
vec3 bumped(vec3 n, float height, float deep) {
  vec3 dx = dFdx(vAt);
  vec3 dy = dFdy(vAt);
  float hx = dFdx(height) * deep;
  float hy = dFdy(height) * deep;
  vec3 a = cross(dy, n);
  vec3 b = cross(n, dx);
  float det = dot(dx, a);
  vec3 turned = abs(det) * n - sign(det) * (hx * a + hy * b);
  float long_ = length(turned);
  return long_ > 1e-12 ? turned / long_ : n;
}

void main() {
  if (uMirror > 0.5 && vAt.y < uWaterline) discard;
  vec3 albedo = vec3(0.5) * vTint;
  vec3 n = normalize(vNormal + vec3(0.0, 0.0, 1e-5)) * (gl_FrontFacing ? 1.0 : -1.0);
  float gloss = 0.0;
  float open = 1.0;
  float sunny = 1.0;
  float solid = 1.0;
  vec3 glows = vec3(0.0);
  //SURFACE
  vec3 c = shade(albedo, n, vAt, gloss, open, sunny) + glows;
  gl_FragColor = vec4(throughAir(c, vAt), solid);
}
