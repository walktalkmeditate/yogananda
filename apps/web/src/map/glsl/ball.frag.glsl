varying vec3 vAt;

void main() {
  gl_FragColor = vec4(overTheEarth(DARK_SEA, vAt), 1.0);
}
