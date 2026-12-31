  float x = position.x * uSpan;
  float part = position.y;
  float straight = uHangs - uRound;
  float fromHem;
  vec2 lies;
  float turned = 0.0;
  float down = 0.0;
  if (part < 2.0) {
    fromHem = part < 1.0 ? (part - 1.0) * uFringe : (part - 1.0) * straight;
    lies = vec2(uEdge + uRound, uTop - uHangs + fromHem);
    down = clamp(1.0 - fromHem / straight, 0.0, 1.2);
  } else if (part < 3.0) {
    turned = (part - 2.0) * 1.5707963;
    fromHem = straight + turned * uRound;
    lies = vec2(uEdge + uRound * cos(turned), uTop - uRound + uRound * sin(turned));
  } else {
    turned = 1.5707963;
    fromHem = straight + 1.5707963 * uRound + (part - 3.0) * (uEdge - uBack);
    lies = vec2(uEdge - (part - 3.0) * (uEdge - uBack), uTop);
  }
  float slant = down > 0.0 ? (fold(x + 0.003, down) - fold(x - 0.003, down)) / 0.006 : 0.0;
  p = vec3(x, lies.y, lies.x + (down > 0.0 ? fold(x, down) : 0.0));
  n = normalize(vec3(-slant, sin(turned) + 0.12 * down, cos(turned)));
  vUv = vec2(x, fromHem);
