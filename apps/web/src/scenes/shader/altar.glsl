/* Worn sandstone: broad weathering, fine grit, and pits. */
float stoneGrain(vec2 p) {
  float broad = cloud(p * vec2(1.6, 4.2) + 11.0);
  float grit = noise(p * 260.0) * 0.6 + noise(p * 120.0) * 0.4;
  float bed = noise(vec2(p.x * 2.4 + 0.6 * noise(p * 3.0), p.y * 46.0));
  float pits = smoothstep(0.8, 0.97, noise(p * 150.0 + 30.0)) * 0.42;
  return clamp(broad * 0.5 + grit * 0.32 + bed * 0.2 - pits, 0.0, 1.0);
}

/* On the last altar there is no picture, only dark glass, and what forms in it when all is still. */
void glass(vec2 px, inout float tone, inout vec3 fire) {
  if (archway(px, uPicture).x > 0.0 || px.y > uPicture.w) return;
  float across = uPicture.z - uPicture.x;
  vec2 mid = vec2(uPicture.x + across * 0.5, uPicture.y + across * 0.56);
  vec2 p = vec2(px.x - mid.x, mid.y - px.y) / (across * 0.27 * (1.0 + 0.035 * sin(uTime * 0.5712)));
  float sheen = smoothstep(0.5, 0.0, abs(dot(px - uPicture.xy, vec2(0.8, 0.6)) / across - 0.62)) * 0.028;
  tone = 0.018 + sheen * mix(0.4, 1.0, uDay);
  fire = mix(EMBER, FLAME, 0.5) * 0.12 * exp(-length((px - uFlame) / uFlameSize) * 0.9) * uLit;
  vec2 back = vec2(uPicture.z - (uFlame.x - uPicture.z) * 0.55, uFlame.y - uFlameSize * 0.12);
  vec4 f = flame(vec2(px.x - back.x, back.y - px.y) / (uFlameSize * 0.8 * vec2(1.0, uBody.y)), uBeat, -uBody.x);
  fire += f.rgb * f.a * 0.2 * uLit;
  float gathering = uGlass * (1.0 - uGlass) * 2.4;
  fire += whirlingLight(p * 0.8, uTime) * gathering * 0.6;
  fire += spiritualEye(p, uTime) * smoothstep(0.35, 1.0, uGlass) * 0.9;
}

/* The lamps set on the last altar burn inside its glass, in a ring around where the light forms. */
void lampsWithin(vec2 q, inout float tone, inout vec3 fire) {
  for (int i = 0; i < OFFERED; i++) {
    if (uOffered[i].w > 0.0) ownFlame(q, uOffered[i], float(i), tone, fire);
  }
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 q = vec2(uWidth - (uSize.x - px.x) / uUnit, (px.y - uHorizon) / uUnit);
  float tone = 0.0;
  vec3 fire = vec3(0.0);

  /* The ledge: a worn stone top that catches the light, and a face in shadow for the words. */
  float lip = uUnit * 0.052;
  float topEdge = uLedge - lip + (noise(vec2(px.x / uUnit * 9.0, 2.0)) - 0.5) * uUnit * 0.003;
  /* The light is only as strong as the flame: blown low, the stone goes dim. */
  float glow = mix(0.32, 1.0, clamp(uBody.y, 0.0, 1.7));
  float flick = glow * (0.86 + 0.2 * (noise(vec2(uTime * 5.0, uBeat)) - 0.5) + 0.22 * (noise(vec2(uTime * 1.9, uBeat + 7.0)) - 0.5));
  vec2 g = px / uUnit;

  if (px.y > topEdge) {
    float grain = stoneGrain(g);
    float isTop = smoothstep(lip + uUnit * 0.0016, lip - uUnit * 0.0016, px.y - topEdge);
    float top = (0.2 + 0.72 * grain) * mix(0.09, 0.92, uDay);
    float faceTone = (0.045 + 0.075 * grain) * mix(0.6, 1.25, uDay);
    float worn = exp(-abs(px.y - topEdge - lip) / (uUnit * 0.004));
    faceTone += worn * 0.09 * mix(0.35, 1.0, uDay) * (0.4 + grain);
    faceTone *= mix(1.0, 0.72, smoothstep(0.0, uUnit * 0.4, px.y - uLedge));
    tone = mix(faceTone, top, isTop);

    float inShade = smoothstep(uUnit * 0.05, 0.0, max(uPicture.x - px.x, px.x - uPicture.z));
    tone *= 1.0 - 0.72 * isTop * inShade * exp(-sq((px.y - uPicture.w) / (lip * 0.42)));

    /* A lamp raised over the ledge lights it more widely, and less. */
    float raised = max(0.0, (uStand.y - uFlame.y) / uFlameSize);
    vec2 d = (px - uStand) / uFlameSize / (1.0 + 0.4 * raised);
    float pool = exp(-length(d * vec2(0.42, 1.5)));
    float spill = exp(-length(d * vec2(0.36, 0.62)) * 1.05);
    float light = flick * mix(0.62, 1.0, uLamps) * uLit / (1.0 + 0.22 * raised);
    fire = mix(EMBER, FLAME, 0.6) * (isTop * pool * 1.35 + (1.0 - isTop) * spill * 0.3) * (0.15 + 1.25 * grain) * light;

    float tall = uUnit * 0.07;
    molding(px, (px.y - topEdge - lip - uUnit * 0.006) / tall, tall, vec3(uStand, uFlameSize * (1.0 + 0.3 * raised)), uLit * flick / (1.0 + 0.22 * raised), tone, fire);

    if (uHand.w > 0.0) {
      vec2 h = (px - pixelOf(uHand.xy)) / (uHand.z * uUnit);
      fire += mix(EMBER, FLAME, 0.6) * exp(-length(h) * 0.55) * 0.8 * (0.15 + 1.25 * grain) * (0.4 + 0.6 * isTop);
    }
    vec2 c = (px - uCarried.xy) / uCarried.z;
    fire += mix(EMBER, FLAME, 0.6) * exp(-length(c) * 0.5) * 0.62 * (0.15 + 1.25 * grain) * flick * uCarried.w
      * smoothstep(0.0, 0.14, 1.0 - px.y / uSize.y);
  } else {
    view(q, tone, fire);
    tone *= mix(0.8, 1.0, uLit);
    vec2 d = (px - uFlame) / uFlameSize;
    fire += mix(EMBER, FLAME, 0.4) * exp(-length(d + vec2(0.0, 0.5)) * 1.5) * 0.3 * flick * uLamps * uLit;
  }

  float wide = (uPicture.z - uPicture.x) * 0.105;
  shrine(px, uPicture, wide, vec3(uFlame + vec2(uBody.x * uFlameSize * 0.4, 0.0), uFlameSize), uLit * glow, 1.0, tone, fire);
  if (uGlass > 0.0) {
    glass(px, tone, fire);
    lampsWithin(q, tone, fire);
  }
  incense(px, vec2(uStand.x + uFlameSize * 1.02, uStand.y + uFlameSize * 0.12), uFlameSize * 1.25, tone, fire);

  oilLamp(px, uFlame, uFlameSize, uBeat, uLit, uBody, tone, fire);

  /* Between altars the world goes dark, except for the flame being carried across. */
  vec2 edge = (px / uSize - 0.5) * vec2(0.9, 0.8);
  tone *= 1.0 - 0.93 * dot(edge, edge);
  float gone = smoothstep(0.0, 0.75, abs(uAway));
  float fade = uAway > 0.0
    ? smoothstep(1.0, 0.62 - gone * 0.4, px.y / uSize.y)
    : smoothstep(0.0, gone * 0.5 + 0.001, px.y / uSize.y);
  fade = mix(1.0, fade, smoothstep(0.0, 0.12, abs(uAway)));
  tone *= fade;
  fire *= mix(1.0, fade, 0.7);

  if (uCarried.w > 0.0) {
    vec2 c = vec2(px.x - uCarried.x, uCarried.y - px.y) / uCarried.z;
    fire += mix(EMBER, FLAME, 0.45) * exp(-length(c - vec2(0.0, 0.4)) * 1.25) * 0.42 * flick * uCarried.w;
    vec4 moving = flame(c / vec2(1.0, uCarriedBody.y), 2.0, uCarriedBody.x);
    fire = mix(fire, moving.rgb * 1.2, moving.a * uCarried.w);
    tone = mix(tone, 0.0, moving.a * uCarried.w);
  }

  float speck = hash(floor(px / max(1.0, uSize.y / 900.0)) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5;
  tone += speck * mix(0.022, 0.05, uDay) * (0.3 + 0.7 * fade);
  gl_FragColor = vec4(SILVER * clamp(tone, 0.0, 1.0) + fire, 1.0);
}
