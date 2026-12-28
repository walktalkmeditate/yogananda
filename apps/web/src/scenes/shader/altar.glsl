/* Worn sandstone: broad weathering, fine grit, and pits. */
float stoneGrain(vec2 p) {
  float broad = cloud(p * vec2(1.6, 4.2) + 11.0);
  float grit = noise(p * 260.0) * 0.6 + noise(p * 120.0) * 0.4;
  float bed = noise(vec2(p.x * 2.4 + 0.6 * noise(p * 3.0), p.y * 46.0));
  float pits = smoothstep(0.8, 0.97, noise(p * 150.0 + 30.0)) * 0.42;
  return clamp(broad * 0.5 + grit * 0.32 + bed * 0.2 - pits, 0.0, 1.0);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 q = vec2(uWidth - (uSize.x - px.x) / uUnit, (px.y - uHorizon) / uUnit);
  float tone = 0.0;
  vec3 fire = vec3(0.0);

  /* The ledge: a worn stone top that catches the light, and a face in shadow for the words. */
  float lip = uUnit * 0.052;
  float topEdge = uLedge - lip + (noise(vec2(px.x / uUnit * 9.0, 2.0)) - 0.5) * uUnit * 0.003;
  float flick = 0.86 + 0.2 * (noise(vec2(uTime * 5.0, uBeat)) - 0.5) + 0.22 * (noise(vec2(uTime * 1.9, uBeat + 7.0)) - 0.5);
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

    vec2 d = (px - uFlame) / uFlameSize;
    float pool = exp(-length(d * vec2(0.42, 1.5)));
    float spill = exp(-length(d * vec2(0.36, 0.62)) * 1.05);
    float light = flick * mix(0.62, 1.0, uLamps) * uLit;
    fire = mix(EMBER, FLAME, 0.6) * (isTop * pool * 1.35 + (1.0 - isTop) * spill * 0.3) * (0.15 + 1.25 * grain) * light;

    vec2 c = (px - uCarried.xy) / uCarried.z;
    fire += mix(EMBER, FLAME, 0.6) * exp(-length(c) * 0.5) * 0.62 * (0.15 + 1.25 * grain) * flick * uCarried.w
      * smoothstep(0.0, 0.14, 1.0 - px.y / uSize.y);
  } else {
    view(q, tone, fire);
    tone *= mix(0.8, 1.0, uLit);
    vec2 d = (px - uFlame) / uFlameSize;
    fire += mix(EMBER, FLAME, 0.4) * exp(-length(d + vec2(0.0, 0.5)) * 1.5) * 0.3 * flick * uLamps * uLit;
  }

  /* The lamp itself: a small clay cup and one flame. */
  vec2 p = vec2(px.x - uFlame.x, uFlame.y - px.y) / uFlameSize;
  float rim = length(vec2(p.x, (p.y + 0.02) * 3.7)) - 0.42;
  float bowl = max(length(vec2(p.x * 0.96, (p.y + 0.02) * 1.42)) - 0.42, p.y + 0.02);
  float shadow = exp(-sq(p.x / 0.5)) * exp(-sq((p.y + 0.33) / 0.055));
  tone *= 1.0 - 0.75 * shadow;
  float clay = smoothstep(0.012, -0.012, bowl) * step(-0.31, p.y);
  float clayTone = mix(0.05, 0.34, uDay) * (0.7 + 0.5 * noise(p * 14.0));
  tone = mix(tone, clayTone * (1.0 - 0.6 * smoothstep(0.1, 0.44, abs(p.x))), clay);
  fire = mix(fire, EMBER * 0.13 * flick * smoothstep(-0.31, 0.0, p.y) * uLit, clay);
  float oil = smoothstep(0.012, -0.012, rim);
  tone = mix(tone, mix(0.03, 0.13, uDay), oil);
  fire = mix(fire, FLAME * 0.75 * flick * exp(-abs(p.x) * 3.4) * uLit, oil);
  vec4 f = flame(vec2(p.x, p.y + 0.01) / (1.02 * mix(0.35, 1.0, uLit)), uBeat, uWind);
  f.a *= smoothstep(0.0, 0.15, uLit);
  fire = mix(fire, f.rgb * 1.2, f.a);
  tone = mix(tone, 0.0, f.a);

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
    vec4 moving = flame(c, 2.0, uWind);
    fire = mix(fire, moving.rgb * 1.2, moving.a * uCarried.w);
    tone = mix(tone, 0.0, moving.a * uCarried.w);
  }

  float speck = hash(floor(px / max(1.0, uSize.y / 900.0)) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5;
  tone += speck * mix(0.022, 0.05, uDay) * (0.3 + 0.7 * fade);
  gl_FragColor = vec4(SILVER * clamp(tone, 0.0, 1.0) + fire, 1.0);
}
