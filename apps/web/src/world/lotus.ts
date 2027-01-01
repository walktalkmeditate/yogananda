import { PETALS } from "@yogananda/core";
import { Mesh, RingGeometry, type ShaderMaterial } from "three";
import { stuff } from "./stuff.ts";

/** "The thousand-petaled lotus of light." Twenty rows of fifty petals each around the carved eye. */
const [ROWS, IN_EACH] = [20, 50];
if (ROWS * IN_EACH !== PETALS) throw new Error("The lotus has as many petals as are counted");
/** How far out the first row begins and the last one ends, in radii of the eye's stone. */
export const [LOTUS_FROM, LOTUS_TO] = [0.94, 2.05];

/**
 * A petal is carved for each hour that somebody has sat. They don't come one beside the other, but as a lotus sets its
 * own: each nearly as far from the last as it can be.
 */
export const carvedLotus = (petals: number): Mesh => {
  const material: ShaderMaterial = stuff({
    uniforms: { uPetals: { value: petals } },
    also: ["uniform float uPetals;"],
    surface: `
  float r = length(vOwn.xy);
  float round_ = atan(vOwn.x, vOwn.y) / (2.0 * PI) + 0.5;
  float apart = (${LOTUS_TO.toFixed(3)} - ${LOTUS_FROM.toFixed(3)}) / ${ROWS.toFixed(1)};
  bool isPetal = false;
  for (int row = 0; row < ${ROWS}; row++) {
    float at_ = ${LOTUS_FROM.toFixed(3)} + apart * float(row) * 0.8;
    float up = (r - at_) / (apart * 4.7);
    if (up < 0.0 || up > 1.0) continue;
    float turns = round_ * ${IN_EACH.toFixed(1)} + 0.5 * mod(float(row), 2.0);
    float one = mod(floor(turns), ${IN_EACH.toFixed(1)});
    if (float(row) * ${IN_EACH.toFixed(1)} + mod(one * 29.0, ${IN_EACH.toFixed(1)}) >= uPetals) continue;
    float across = (fract(turns) - 0.5) * 2.0;
    float half_ = 0.98 * sin(PI * pow(0.1 + 0.9 * up, 0.72));
    float edge = half_ - abs(across);
    if (edge <= 0.0) continue;
    float rim = smoothstep(0.3, 0.0, min(edge, (1.0 - up) * 1.6));
    float rib = smoothstep(0.16, 0.0, abs(across)) * (1.0 - up);
    vec2 out_ = vOwn.xy / max(r, 0.001);
    vec2 side = vec2(out_.y, -out_.x);
    n = normalize(vec3(side * across * 0.6 + out_ * (up - 0.3) * 0.8, 1.0));
    albedo = vec3(0.86, 0.81, 0.74) * mix(1.0, 0.5, uLamps * (1.0 - uDay)) * (0.72 + 0.28 * noise3(vAt * 160.0)) * mix(0.3, 1.0, smoothstep(0.1, 0.85, up)) * (1.0 - 0.45 * rim - 0.3 * rib);
    glows = mix(EMBER, FIRE, 0.8) * (0.055 * rim + 0.03 * (1.0 - up)) * (0.75 + 0.25 * sin(uTime * 0.5712 + float(row) * 0.35)) * uLamps;
    isPetal = true;
    break;
  }
  if (!isPetal) discard;`,
  });
  const mesh = new Mesh(new RingGeometry(LOTUS_FROM, LOTUS_TO, 64, 1), material);
  mesh.visible = petals > 0;
  return mesh;
};
