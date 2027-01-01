attribute vec2 which; /* the chapter, or 0 for the great flame, and a number of its own */
attribute vec4 life; /* how it leans, how tall it stands, how much light it gives, and a wisp on its way up */
uniform float uBurns[CHAPTERS];
uniform float uLarge[CHAPTERS];
uniform float uCrown;
uniform vec2 uWindow;
uniform float uClimbs;
varying vec2 vUv;
varying vec3 vHow; /* how much it burns, its seed, and how large it is in the window */
varying vec4 vLife;

void main() {
  vLife = life;
  bool isCrown = which.x < 0.5;
  float burns = isCrown ? uCrown : uBurns[int(which.x) - 1];
  float size = isCrown ? 0.82 : 0.2 * uLarge[int(which.x) - 1];
  /* The one whose turn it is stands taller. */
  if (!isCrown) size *= 1.0 + 0.55 * exp(-abs(which.x - uClimbs) * 2.2);
  vec3 foot = isCrown ? vec3(0.0, 9.72, 0.0) : lampAt(which.x, LAMP_OUT) + vec3(0.0, 0.065, 0.0);
  foot.y *= uFlip;
  vec2 corner = vec2(position.x * 3.6, position.y * 3.6 - 1.36);
  vUv = corner;
  vHow = vec3(burns, which.y, size * uStands.w * uWindow.y * 0.5);
  vec4 at = toWindow(foot);
  at.xy += corner * vec2(1.0, uFlip) * size * uStands.zw * AWAY;
  /* A little toward us, so that it isn't cut by its own bowl. */
  at.z -= 0.006 * at.w;
  gl_Position = burns < 0.004 ? vec4(2.0) : at;
}
