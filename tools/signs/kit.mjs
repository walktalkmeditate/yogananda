/** What the signs are drawn with. White is printed, black is carved away. All in a 64 by 64 square. */
export const n = (x) => Math.round(x * 100) / 100;
const lines = (color) => (d, w = 2.4) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const P = (d) => `<path d="${d}"/>`;
export const O = (x, y, r, ry = r) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${r}" ry="${ry}"/>`;
export const L = lines("#fff");
export const C = lines("#000");
/** Printed, with a carved edge that sets it off from what is behind. */
export const E = (inner, w = 2.2) => `<g stroke="#000" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke">${inner}</g>`;
export const K = (inner) => `<g fill="#000">${inner}</g>`;
export const M = (inner) => `<g transform="matrix(-1 0 0 1 64 0)">${inner}</g>`;
export const B = (inner) => inner + M(inner);
export const R = (deg, inner, x = 32, y = 32) => `<g transform="rotate(${n(deg)} ${x} ${y})">${inner}</g>`;
export const T = (x, y, s, inner, turn = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${s})">${inner}</g>`;
export const at = (x, y, r, deg) => [n(x + r * Math.sin((deg * Math.PI) / 180)), n(y - r * Math.cos((deg * Math.PI) / 180))];
export const ring = (count, make, from = 0) => Array.from({ length: count }, (_, i) => make(from + (360 / count) * i, i)).join("");
export const many = (count, make) => Array.from({ length: count }, (_, i) => make(i)).join("");
export const spiral = (x, y, from, to, turns, start = 0) => {
  const steps = Math.round(turns * 24);
  return Array.from({ length: steps + 1 }, (_, i) => `${i ? "L" : "M"}${at(x, y, from + ((to - from) * i) / steps, start + (360 * turns * i) / steps).join(" ")}`).join("");
};
export const star = (x, y, r, points = 5, inner = 0.45) => P(Array.from({ length: points * 2 }, (_, i) => `${i ? "L" : "M"}${at(x, y, i % 2 ? r * inner : r, (180 / points) * i).join(" ")}`).join("") + "Z");
export const svg = (id, drawn, size = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"${size}><mask id="${id}"><g fill="#fff">${drawn}</g></mask><path fill="currentColor" d="M0 0h64v64H0z" mask="url(#${id})"/></svg>`;
