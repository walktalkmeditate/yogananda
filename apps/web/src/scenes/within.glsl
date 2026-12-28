/* Nowhere: a dark that has depth, and a few lights in it so far off they hardly move. */
void view(vec2 q, inout float tone, inout vec3 fire) {
  float deep = cloud(q * 1.3 + vec2(uTime * 0.004, 2.0));
  tone = 0.012 + 0.03 * smoothstep(0.45, 0.85, deep) + stars(vec2(q.x, q.y - 0.9)) * 0.5;
  offeringsOnGround(q, tone, fire);
}
