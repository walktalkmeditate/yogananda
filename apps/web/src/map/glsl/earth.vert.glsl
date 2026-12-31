varying vec2 vOn;
varying vec3 vAt;

void main() {
  vOn = uv;
  vAt = position;
  gl_Position = uToWindow * uToEye * vec4(position, 1.0);
}
