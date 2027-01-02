import type { ShaderMaterial } from "three";
import { type Making, stuff } from "./stuff.ts";

/** What petals are like: deep in the flower they are dark, and a flame behind them shines through. */
export const petals = ({ surface = "", ...more }: Partial<Making> = {}): ShaderMaterial =>
  stuff({
    ...more,
    bothSides: true,
    vertexColors: true,
    surface: `
    float out_ = length(vOwn.xy);
    albedo = vTint * (0.8 + 0.35 * noise3(vOwn * 9.0));
    float deep = smoothstep(-0.12, 0.42, vOwn.z + 0.12 * out_) * mix(1.0, 0.45, smoothstep(0.62, 1.0, out_));
    albedo *= mix(0.3, 1.1, deep);
    open = mix(0.2, 1.0, deep);
    sunny = deep;
    glows = silver(albedo * (mix(uHorizon, uZenith, 0.35) * 0.55 + uSunlight * 0.09) + albedo * vec3(0.5, 0.62, 0.9) * uMoonlight * 0.16) * deep + lightThrough(albedo, n, vAt) * 0.35;${surface}`,
  });
