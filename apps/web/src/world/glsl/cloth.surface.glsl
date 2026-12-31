  float up = vUv.y;
  float thread = hash(vec2(floor(vUv.x * 900.0), 3.0));
  if (up < 0.0) {
    /* The fringe: gold thread, knotted into tassels. */
    float along = -up / uFringe;
    float knot = fract(vUv.x * 74.0) - 0.5;
    /* A net of thread comes down from the ribbon into knots, and a tassel hangs from each. */
    float net = min(abs(abs(knot) - 0.5 + min(along, 0.3) * 1.55), abs(abs(knot) - min(along, 0.3) * 0.4));
    float neck = smoothstep(0.3, 0.36, along);
    float wide = mix(0.13, 0.3, smoothstep(0.36, 0.8, along)) * mix(1.25, 1.0, smoothstep(0.34, 0.42, along));
    bool there = along < 0.32 ? net < 0.085 || along < 0.06 : abs(knot) < wide && along < 0.86 + 0.14 * thread;
    if (!there) discard;
    float round_ = along < 0.32 ? 0.0 : knot / wide;
    n = normalize(n + vec3(round_ * 0.9 + (thread - 0.5) * 0.5, 0.0, 0.0));
    albedo = vec3(0.6, 0.35, 0.09) * (0.35 + 0.75 * thread) * (1.0 - 0.45 * round_ * round_) * mix(1.0, 0.55, neck * (1.0 - smoothstep(0.38, 0.44, along)));
    gloss = 0.4;
  } else {
    float v = up / uTall;
    /* Over the hem, the pattern goes on: over again, or there and back. */
    if (v > 1.0) {
      float k = (v - 1.0) / (1.0 - uHem);
      v = uMirrors > 0.5 ? uHem + (1.0 - uHem) * abs(1.0 - mod(k, 2.0)) : uHem + (1.0 - uHem) * fract(k);
    }
    vec2 on = vec2(vUv.x / uWide + 0.5, 1.0 - v);
    vec2 fine = vec2(1.0 / uWide, 1.0 / uTall);
    albedo = textureGrad(uCloth, on, dFdx(vUv) * fine, dFdy(vUv) * fine).rgb;
    float gold = smoothstep(uGold.x, uGold.y, dot(albedo, vec3(0.0, 1.0, 0.0)));
    /* A narrow band of gold ribbon is sewn on where the fringe begins. */
    float ribbon = 1.0 - smoothstep(0.0034, 0.004, up);
    albedo = mix(albedo, vec3(0.55, 0.33, 0.09) * (0.7 + 0.5 * step(0.5, fract(vUv.x * 230.0 + up * 230.0))), ribbon);
    gold = max(gold, ribbon);
    vec2 cell = floor(vUv * 760.0);
    n = normalize(n + gold * 0.42 * (vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0)) - 0.5));
    albedo *= mix(1.0, 1.15, gold);
    gloss = mix(0.13, 0.72, gold);
  }
  /* The lamps stand behind what hangs. They shine through it, and the room gives a little back. */
  float hangs = smoothstep(0.7, 0.2, vNormal.y);
  glows = lightThrough(albedo, n, vAt) * 0.5 * hangs + albedo * mix(FIRE, CORE, 0.5) * uLamps * 0.055 * hangs;
  open = mix(1.0, 0.8, hangs);
  sunny = mix(IN_SHADE, 1.0, hangs);
