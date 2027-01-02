varying vec2 vUv;
uniform sampler2D uPicture;
uniform sampler2D uBloom;
uniform vec2 uSize;
uniform float uSeconds;
uniform float uBlooms;
uniform float uDim;
/* The place that is being left, as it was last seen: its picture and its glow, how it lies now (scale, across, up), how far the new one has come over it, from which side, and around what. */
uniform sampler2D uLeft;
uniform sampler2D uLeftBloom;
uniform vec3 uLies;
/* How brightly it was shown, and how strong its glow was. */
uniform vec2 uLeftLight;
uniform vec4 uComing;
/* How far everything has melted into light, 0 to 1. */
uniform float uMelt;
/* Whether the edges in the picture are still as they were drawn, in steps. */
uniform float uRough;

float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float soft(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1.0, 0.0)), f.x), mix(grain(i + vec2(0.0, 1.0)), grain(i + vec2(1.0, 1.0)), f.x), f.y);
}

/* How film answers light: slowly in the dark, evenly in the middle, and gently at the top. */
vec3 film(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

/* The light that film would have to see to show this. */
vec3 filmedAs(vec3 shown) {
  vec3 y = pow(clamp(shown, 0.0, 1.0), vec3(2.2));
  vec3 a = 2.51 - 2.43 * y;
  vec3 b = 0.03 - 0.59 * y;
  return (sqrt(b * b + 0.56 * a * y) - b) / (2.0 * a);
}

/* The picture quivers, falls into grains of light like sugar in water, and becomes a shining sea. It begins around the middle. */
vec3 melting(float melted) {
  vec2 wide = vec2(uSize.x / uSize.y, 1.0);
  vec2 p = vUv * wide;
  float t = clamp(melted * 1.5 - 0.5 * length(vUv - 0.5), 0.0, 1.0);
  float quivers = smoothstep(0.0, 0.25, t);
  float loose = smoothstep(0.15, 0.7, t);
  vec2 warp = vec2(soft(p * 3.1 + vec2(uSeconds * 0.21, 0.0)) + 0.5 * soft(p * 7.0 - uSeconds * 0.3), soft(p * 3.1 + vec2(20.0, uSeconds * 0.17)) + 0.5 * soft(p * 7.0 + 9.0 + uSeconds * 0.27)) - 0.75;
  vec2 at = vUv + quivers * 0.006 * (vec2(soft(vUv * vec2(9.0, 60.0) + uSeconds * vec2(1.0, 6.0)), soft(vUv * vec2(50.0, 9.0) - uSeconds * vec2(5.0, 1.0))) - 0.5) + loose * loose * 0.2 * warp;
  vec4 was = texture2D(uPicture, clamp(at, 0.002, 0.998));
  vec3 c = mix(filmedAs(was.rgb), was.rgb, clamp(was.a, 0.0, 1.0));
  float sea = smoothstep(0.42, 1.0, t);
  vec2 q = p + warp * 0.55;
  float swell = soft(q * vec2(1.7, 3.3) + vec2(uSeconds * 0.06, uSeconds * 0.1)) * 0.62 + soft(q * vec2(4.1, 8.3) - vec2(uSeconds * 0.09, -uSeconds * 0.14)) * 0.38;
  float crest = 1.0 - abs(soft(q * vec2(3.3, 7.0) + vec2(-uSeconds * 0.12, uSeconds * 0.16)) * 2.0 - 1.0);
  float crossing = 1.0 - abs(soft(q * vec2(4.7, 6.1) + vec2(uSeconds * 0.13, -uSeconds * 0.1) + 31.0) * 2.0 - 1.0);
  vec3 light = mix(vec3(0.24, 0.33, 0.58), vec3(1.3, 0.78, 0.36), smoothstep(0.22, 0.7, swell)) * (0.55 + 0.7 * swell);
  light += vec3(1.0, 0.86, 0.62) * (pow(crest, 9.0) * 0.5 + pow(crest * crossing, 7.0) * 1.3);
  c = mix(c, light, sea);
  /* The grains: three loose sheets of them, each its own way round, holding the colors of what they were. */
  float many = loose * (1.0 - 0.72 * sea);
  for (int k = 0; k < 3 && many > 0.0; k++) {
    float turn = 0.5 + float(k) * 1.1;
    mat2 round_ = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    float fine = 46.0 + 27.0 * float(k);
    vec2 g = round_ * (p + warp * 0.16 - vec2(0.0, uSeconds * (0.012 + 0.006 * float(k)))) * fine;
    vec2 cell = floor(g);
    float seed = grain(cell + 17.0 * float(k));
    vec2 in_ = fract(g) - 0.5 - 0.6 * (vec2(grain(cell + 5.0), grain(cell + 41.0)) - 0.5);
    float twinkles = 0.5 + 0.5 * sin(uSeconds * (0.8 + 2.2 * seed) + 40.0 * seed);
    c += (c * 1.6 + vec3(0.5, 0.4, 0.26)) * exp(-dot(in_, in_) * 95.0) * twinkles * step(0.35, seed) * many * 1.7;
  }
  return c;
}

float brightness(vec3 c) {
  float l = dot(max(c, 0.0), vec3(0.299, 0.587, 0.114));
  return l / (1.0 + l);
}

/* The picture with its edges smoothed along the way they run, after Timothy Lottes's FXAA. A master's picture is left as it is, up to where something else begins. */
vec4 smoothed(vec2 at) {
  vec4 middle = texture2D(uPicture, at);
  if (uRough < 0.5) return middle;
  vec2 one = 1.0 / uSize;
  vec4 a = texture2D(uPicture, at + one * vec2(-1.0, 1.0));
  vec4 b = texture2D(uPicture, at + one);
  vec4 c = texture2D(uPicture, at - one);
  vec4 d = texture2D(uPicture, at + one * vec2(1.0, -1.0));
  if (middle.a + a.a + b.a + c.a + d.a < 0.5) return middle;
  float nw = brightness(a.rgb);
  float ne = brightness(b.rgb);
  float sw = brightness(c.rgb);
  float se = brightness(d.rgb);
  float m = brightness(middle.rgb);
  float least = min(m, min(min(nw, ne), min(sw, se)));
  float most = max(m, max(max(nw, ne), max(sw, se)));
  if (most - least < max(0.02, most * 0.1)) return middle;
  vec2 way = vec2(-(nw + ne) + (sw + se), (nw + sw) - (ne + se));
  float sharpest = 1.0 / (min(abs(way.x), abs(way.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078125));
  way = clamp(way * sharpest, -6.0, 6.0) * one;
  vec4 near = 0.5 * (texture2D(uPicture, at - way / 6.0) + texture2D(uPicture, at + way / 6.0));
  vec4 wide = 0.5 * near + 0.25 * (texture2D(uPicture, at - way * 0.5) + texture2D(uPicture, at + way * 0.5));
  float l = brightness(wide.rgb);
  return l < least || l > most ? near : wide;
}

/* Light as film keeps it. A master's picture isn't filmed: it is shown as it is, and only the glow of a flame before it falls over it. */
vec3 kept(vec4 seen, vec3 glow, float darker) {
  vec3 filmed = pow(film((max(seen.rgb, 0.0) + glow) * darker), vec3(1.0 / 2.2));
  vec3 shone = pow(film(glow * 0.6), vec3(1.0 / 2.2));
  vec3 own = seen.rgb + shone * shone * (1.0 - clamp(seen.rgb, 0.0, 1.0));
  return mix(own, filmed, clamp(seen.a, 0.0, 1.0));
}

void main() {
  vec2 edge = vUv - 0.5;
  edge.x *= min(1.0, uSize.x / uSize.y * 0.8);
  float darker = (1.0 - 0.93 * dot(edge, edge)) * uDim;
  vec3 glow = texture2D(uBloom, vUv).rgb * uBlooms;
  vec3 c = kept(smoothed(vUv), glow, darker);
  if (uMelt > 0.0) c = mix(c, kept(vec4(melting(uMelt), 1.0), glow, darker), smoothstep(0.0, 0.06, uMelt));
  if (uLies.x > 0.0) {
    vec2 wide = vec2(uSize.x / uSize.y, 1.0);
    vec2 at = (((vUv - 0.5) * wide - uLies.yz) / uLies.x) / wide + 0.5;
    vec2 beyond = max(vec2(0.0), abs(at - 0.5) - 0.5);
    vec3 before = kept(texture2D(uLeft, at), texture2D(uLeftBloom, at).rgb * uLeftLight.y, (1.0 - 0.93 * dot(edge, edge)) * uLeftLight.x);
    float t;
    if (uComing.y == 0.0) {
      float away = length((vUv - uComing.zw) * wide);
      t = smoothstep(0.0, 1.0, uComing.x * 1.7 - 0.7 * smoothstep(0.1, 1.1, away));
    } else {
      float x = uComing.y > 0.0 ? 1.0 - vUv.x : vUv.x;
      t = smoothstep(-0.2, 0.2, uComing.x * 1.4 - 0.2 - x);
    }
    t = max(t, smoothstep(0.0, 0.01, max(beyond.x, beyond.y)));
    c = mix(before, c, t);
  }
  float speck = grain(floor(gl_FragCoord.xy / max(1.0, uSize.y / 1000.0)) + floor(mod(uSeconds * 12.0, 97.0)) * 3.7) - 0.5;
  gl_FragColor = vec4(c + speck * 0.022, 1.0);
}
