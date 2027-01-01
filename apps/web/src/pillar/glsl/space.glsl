uniform vec4 uStands; /* where the pillar's axis and its foot are in the window, from -1 to 1, and how large one unit is there */
uniform float uTurn;
uniform float uGirth;
uniform float uFlip; /* 1, or -1 for its picture in the water */

/* One looks at it from here: how high the eye is, and how far away. */
const float EYE = 1.7;
const float AWAY = 21.0;

vec4 toWindow(vec3 p) {
  float w = AWAY - p.z;
  float foot = uStands.y + EYE * uStands.w;
  return vec4(p.x * uStands.z * AWAY + uStands.x * w, (p.y - EYE) * uStands.w * AWAY + foot * w, (w / 60.0 * 2.0 - 1.0) * w, w);
}

vec3 turned(vec3 p) {
  float s = sin(uTurn);
  float c = cos(uTurn);
  return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
}

/* The shaft grows slimmer as it rises. */
float shaftAt(float y) {
  return uGirth * mix(0.43, 0.235, smoothstep(0.9, 9.4, y));
}

/* Where the flame of a chapter's lamp is. Between two chapters there is the way from one to the other. */
vec3 lampAt(float chapter, float out_) {
  float y = FIRST + (chapter - 1.0) * NEXT;
  float a = (chapter - 1.0) * AROUND + uTurn;
  float r = shaftAt(y) + uGirth * out_;
  return vec3(sin(a) * r, y, cos(a) * r);
}
const float LAMP_OUT = 0.15;
