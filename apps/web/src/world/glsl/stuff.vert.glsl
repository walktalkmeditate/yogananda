varying vec3 vAt;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vOwn;
varying vec3 vTint;
#ifdef FRAMED
attribute vec3 aAlong;
attribute vec3 aAcross;
varying vec3 vAlong;
varying vec3 vAcross;
#endif
uniform float uTime;
//PLACES

void main() {
  vec3 p = position;
  vec3 n = normal;
  vOwn = p;
  vUv = uv;
  vTint = vec3(1.0);
#ifdef USE_COLOR
  vTint = color;
#endif
  mat4 place = modelMatrix;
#ifdef USE_INSTANCING
  place = modelMatrix * instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  vTint *= instanceColor;
#endif
  //MOVES
  vec4 at = place * vec4(p, 1.0);
  vNormal = normalize(mat3(place) * n + vec3(1e-6, 2e-6, 1e-6));
#ifdef FRAMED
  vAlong = normalize(mat3(place) * aAlong);
  vAcross = normalize(mat3(place) * aAcross);
#endif
  //SWAYS
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
