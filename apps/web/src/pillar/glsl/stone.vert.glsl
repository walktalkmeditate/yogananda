attribute float tone;
varying vec3 vAt;
varying vec3 vOn;
varying vec3 vNormal_;
varying float vTone;

void main() {
  vOn = position;
  vAt = turned(position);
  vNormal_ = turned(normal);
  vTone = tone;
  vec3 p = vAt;
  p.y *= uFlip;
  /* Its picture in the water is never quite still. */
  if (uFlip < 0.0) p.x += 0.022 * sin(p.y * 11.0 + uTime * 1.5) * min(1.0, -p.y * 2.0);
  gl_Position = toWindow(p);
}
