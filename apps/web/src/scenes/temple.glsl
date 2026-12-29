/* One altar for all five: a carved stone screen that rises to a point, standing under the open sky. */
uniform vec4 uPictures[ICONS];
uniform vec4 uWicks[ICONS];
uniform vec4 uBodies[ICONS];
uniform float uToday;
/* How far the carved eye over the altar has woken, 0 to 1. */
uniform float uAwake;

const vec2 MOON_AT = vec2(2.02, -0.86);
const float SUN_X = 1.2;

/* The screen's middle, half width and crown, and the width of its center picture. */
void measure(out float mid, out float half_, out float crown, out float across) {
  float left = 1e5;
  float right = -1e5;
  for (int i = 0; i < ICONS; i++) {
    left = min(left, uPictures[i].x);
    right = max(right, uPictures[i].z);
  }
  vec4 center = uPictures[CENTER];
  across = center.z - center.x;
  mid = (center.x + center.z) * 0.5;
  half_ = min((right - left) * 0.5 + across * 0.4, uSize.x * 0.5 - across * 0.03);
  crown = center.y - across * 0.98;
}

float skyline(float x, float mid, float half_, float crown, float across) {
  float away = abs(x - mid) / half_;
  float shoulder = clamp((away - 0.55) / 0.45, 0.0, 1.0);
  return crown + across * (0.52 * (1.0 - exp(-away * 5.5)) + 0.16 * away + 0.75 * (1.0 - sqrt(max(0.0, 1.0 - shoulder * shoulder))));
}

float eyeRelief(vec2 p) {
  float r = length(p);
  return max(exp(-sq((r - 1.0) / 0.11)), max(0.55 * smoothstep(0.03, -0.03, star(p, 0.46)), 0.35 * exp(-sq((r - 0.78) / 0.04))));
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 q = vec2(uWidth - (uSize.x - px.x) / uUnit, (px.y - uHorizon) / uUnit);
  float tone = 0.0;
  vec3 fire = vec3(0.0);

  float mid, half_, crown, across;
  measure(mid, half_, crown, across);
  float lip = uFlameSize * 0.62;
  float topEdge = uLedge - lip;
  vec2 g = px / across;
  float grain = clamp(0.24 + 0.24 * cloud(g * vec2(1.4, 2.6)) + 0.2 * noise(g * 70.0) + 0.14 * noise(g * 150.0) - 0.4 * smoothstep(0.84, 0.97, noise(g * 46.0 + 9.0)), 0.0, 1.0);

  /* What all five flames together throw on the stone. */
  float glow = 0.0;
  for (int i = 0; i < ICONS; i++) {
    vec2 d = (px - uWicks[i].xy + vec2(0.0, uWicks[i].z * 0.5)) / uWicks[i].z;
    float flick = 0.86 + 0.24 * noise(vec2(uTime * 3.4, float(i) * 9.0));
    flick *= mix(0.32, 1.0, clamp(uBodies[i].y, 0.0, 1.7));
    glow += (exp(-length(d * vec2(0.62, 0.5))) + 0.1 * exp(-length(d) * 0.2)) * uWicks[i].w * flick;
  }
  if (uHand.w > 0.0) {
    vec2 d = (px - pixelOf(uHand.xy)) / (uHand.z * uUnit);
    glow += 0.85 * exp(-length(d) * 0.5) + 0.12 * exp(-length(d) * 0.17);
  }
  float strength = mix(0.6, 1.0, uLamps);

  if (px.y > topEdge) {
    float isTop = smoothstep(lip + 1.0, lip - 1.0, px.y - topEdge);
    float top = (0.2 + 0.72 * grain) * mix(0.09, 0.92, uDay);
    float face_ = (0.05 + 0.08 * grain) * mix(0.6, 1.25, uDay) * mix(1.0, 0.55, smoothstep(0.0, across * 1.6, px.y - uLedge));
    tone = mix(face_, top, isTop);
    fire = mix(EMBER, FLAME, 0.6) * glow * (isTop * 0.95 + (1.0 - isTop) * 0.2) * (0.15 + 1.2 * grain) * strength;
  } else {
    tone = heavens(q, SUN_X, MOON_AT, 0.0);
    float y = skyline(px.x, mid, half_, crown, across);
    float slope = skyline(px.x + 1.0, mid, half_, crown, across) - y;
    float steep = sqrt(1.0 + slope * slope);
    float side = half_ - abs(px.x - mid);
    float deep = min((px.y - y) / steep, side);
    fire += mix(EMBER, FLAME, 0.5) * 0.2 * exp(-length((px - vec2(mid, topEdge - across)) / vec2(half_, across * 2.0)) * 1.5) * uLamps * uLit;
    if (deep > 0.0) {
      float band = across * 0.125;
      float light = mix(0.05, 0.62, uDay) * (0.42 + 0.8 * grain) + 0.05 * moonlight();
      tone = light * mix(1.0, 0.72, smoothstep(0.0, across * 2.4, px.y - crown));
      fire = mix(EMBER, FLAME, clamp(0.3 + glow * 0.5, 0.0, 1.0)) * glow * (0.12 + 0.95 * grain) * 0.72 * strength;

      /* Rays cut lightly into the stone, spreading from the light over the altar. */
      vec2 from = px - vec2(mid, uPictures[CENTER].y - across * 0.43);
      float turn = atan(from.x, from.y) * 15.0;
      float groove = smoothstep(0.1, 0.02, abs(fract(turn) - 0.5)) * smoothstep(0.32, 0.6, length(from) / across);
      tone *= 1.0 - 0.32 * groove;
      fire *= 1.0 - 0.36 * groove;
      if (deep < band) {
        bool upright = side < (px.y - y) / steep;
        float s = upright ? px.y / band : (px.x - mid) * steep / band;
        float v = 1.0 - deep / band;
        float e = 0.03;
        float h = carving(v, s);
        vec2 lean = vec2(carving(v, s + e) - h, h - carving(v - e, s)) / e * 0.3;
        if (upright) lean = vec2(sign(px.x - mid) * lean.y, lean.x);
        else lean = vec2(lean.x, -lean.y);
        vec2 lightOn = catchLight(lean, h, vec2(mid - px.x, topEdge - across * 0.4 - px.y), across * 2.6);
        tone = (0.42 + 0.3 * grain) * (lightOn.x * mix(0.05, 0.95, uDay) + 0.05 * moonlight()) + 0.012;
        fire = mix(EMBER, FLAME, 0.5) * lightOn.y * (0.5 + 0.7 * grain) * 0.95 * strength * uLit;
      }

      /* The spiritual eye, carved over the altar and asleep until someone sits. */
      vec2 p = vec2(px.x - mid, uPictures[CENTER].y - across * 0.43 - px.y) / (across * 0.155);
      if (length(p) < 1.6) {
        float e = 0.05;
        float h = eyeRelief(p);
        vec2 lean = vec2(eyeRelief(p + vec2(e, 0.0)) - h, h - eyeRelief(p + vec2(0.0, e))) / e * 0.42;
        vec2 lightOn = catchLight(lean, 0.5 + h, vec2(0.0, across * 1.4), across * 2.0);
        float breath = 0.7 + 0.3 * sin(uTime * 0.5712);
        tone = mix(tone, 0.6 * lightOn.x * mix(0.05, 1.0, uDay), smoothstep(1.35, 1.1, length(p)));
        fire = mix(fire, mix(EMBER, FLAME, 0.75) * (lightOn.y * 0.8 + h * 0.52 * breath) * strength * uLit, smoothstep(1.35, 1.1, length(p)));
      }

      /* When the light has been offered three times, it opens. */
      if (uAwake > 0.0) {
        float breath = 1.0 + 0.05 * sin(uTime * 1.2);
        fire *= 1.0 - 0.9 * uAwake * smoothstep(1.25, 0.95, length(p));
        fire += spiritualEye(p / (1.02 * breath), uTime) * uAwake * 1.1;
        fire += mix(EMBER, FLAME, 0.7) * exp(-length(p) * 0.42) * 0.5 * uAwake * (0.4 + 0.8 * grain);
      }
    }
  }

  for (int i = 0; i < ICONS; i++) {
    vec4 wick = uWicks[i];
    vec4 rect = uPictures[i];
    float own = float(i) == uToday ? 1.0 : 0.42;
    vec2 body = uBodies[i].xy;
    vec3 lamp = vec3(wick.xy + vec2(body.x * wick.z * 0.4, 0.0), wick.z);
    shrine(px, rect, (rect.z - rect.x) * 0.105, lamp, wick.w * mix(0.32, 1.0, clamp(body.y, 0.0, 1.7)), max(own, uAwake), tone, fire);

    /* A bracket for a lamp that doesn't stand on the ledge. */
    if (wick.y < topEdge - wick.z * 0.4) {
      vec2 d = vec2(px.x - wick.x, px.y - wick.y - wick.z * 0.3) / wick.z;
      float body = smoothstep(0.02, -0.02, max(abs(d.x) - 0.95 + 1.2 * max(0.0, d.y), max(-d.y, d.y - 0.42)));
      tone = mix(tone, (0.3 + 0.5 * grain) * mix(0.05, 0.85, uDay) * (1.0 - 1.3 * d.y), body);
      fire = mix(fire, mix(EMBER, FLAME, 0.5) * (0.5 - 0.9 * d.y) * wick.w * strength, body);
    }
    oilLamp(px, wick.xy, wick.z, float(i) * 3.0 + 1.0, wick.w, body, tone, fire);
  }
  for (int i = 0; i < OFFERED; i++) {
    vec4 lamp = uOffered[i];
    if (lamp.w <= 0.0) continue;
    vec2 at = pixelOf(lamp.xy);
    vec2 blown = airAt(at);
    ownFlame(q, lamp, float(i), tone, fire);
    oilLamp(px, at, lamp.z * uUnit * 1.2, float(i) * 5.0 + 2.0, 1.0, vec2(clamp(blown.x * 2.4, -1.4, 1.4), 1.0), tone, fire);
  }

  vec2 edge = (px / uSize - 0.5) * vec2(0.9, 0.8);
  tone *= 1.0 - 0.93 * dot(edge, edge);
  float gone = smoothstep(0.0, 0.75, abs(uAway));
  float fade = mix(1.0, smoothstep(1.0, 0.62 - gone * 0.4, px.y / uSize.y), smoothstep(0.0, 0.12, abs(uAway)));
  tone *= fade;
  fire *= mix(1.0, fade, 0.7);
  float speck = hash(floor(px / max(1.0, uSize.y / 900.0)) + floor(mod(uTime * 10.0, 97.0)) * 3.7) - 0.5;
  tone += speck * mix(0.022, 0.05, uDay) * (0.3 + 0.7 * fade);
  gl_FragColor = vec4(SILVER * clamp(tone, 0.0, 1.0) + fire, 1.0);
}
