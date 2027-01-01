import { at, n, ring } from "../kit.mjs";
const spin = (deg, cx, cy, inner) => `<g transform="rotate(${n(deg)} ${cx} ${cy})">${inner}</g>`;
const S = {};

const placed = (x, y, s, turn, inner) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${inner}</g>`;
const kite = (x, y, s, turn) => ({
  solid: placed(x, y, s, turn, `<path d="M0-16 14-1 0 16-14-1Z"/><path d="M0 14 5.5 23H-5.5Z"/>`),
  cut: placed(x, y, s, turn, `<path d="M0-18V15.4M-15-0.5Q0-12 15-0.5" fill="none" stroke-width="${n(2 / s)}"/><path d="M-6 15.4H6" fill="none" stroke-width="${n(1.8 / s)}"/>`),
});
{
  const a = kite(21, 23, 1.14, 24), b = kite(48, 16, 0.78, 24);
  S.kites = { solid: a.solid + b.solid + `<path d="M28 33.5C36 40 41 50 42 62M52.6 23.4C57 34 52 50 42 62" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>`, cut: a.cut + b.cut };
}
S.amulet = {
  solid: `<path d="M12 3C14 13 22 17 29 19M52 3C50 13 42 17 35 19" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="20" r="4.4"/><circle cx="32" cy="42" r="18.5"/>${ring(12, (d) => { const [x, y] = at(32, 42, 18.5, d); return `<circle cx="${x}" cy="${y}" r="2.6"/>`; }, 15)}`,
  cut: `<circle cx="32" cy="19.6" r="1.7"/><circle cx="32" cy="42" r="14.6" fill="none" stroke-width="2"/>${ring(8, (d) => spin(d, 32, 42, `<path d="M32 30.6Q35.4 35 32 39Q28.6 35 32 30.6Z"/>`))}<circle cx="32" cy="42" r="1.9"/>`,
};
S.tiger = {
  solid: `<path d="M32 10C38 10 42 11 45 13C47 8 53 7 56 11C59 15 57 20 53 22C55 26 56 31 55 36C54 46 45 57 32 57S10 46 9 36C8 31 9 26 11 22C7 20 5 15 8 11C11 7 17 8 19 13C22 11 26 10 32 10Z"/>`,
  cut: `<path d="M32 13V21M26 13.5 28 20M38 13.5 36 20" fill="none" stroke-width="2.4"/><path d="M10 29 18 31M9.5 36 17 36.5M11.5 43.5 18.5 41.5M54 29 46 31M54.5 36 47 36.5M52.5 43.5 45.5 41.5" fill="none" stroke-width="2.4"/><path d="M18.5 28.5Q23 24.5 28 29.5Q22.5 32 18.5 28.5ZM45.5 28.5Q41 24.5 36 29.5Q41.5 32 45.5 28.5Z"/><path d="M27.5 39H36.5L32 43.6Z"/><path d="M32 43V46.5Q28 51.5 23.5 48M32 46.5Q36 51.5 40.5 48" fill="none" stroke-width="2.2"/><circle cx="12.6" cy="15" r="2.2"/><circle cx="51.4" cy="15" r="2.2"/>`,
};
{
  const florets = [[32, 13, 8], [20.5, 17, 7.6], [43.5, 17, 7.6], [12, 26, 7], [52, 26, 7], [26, 25, 7.4], [38, 25, 7.4], [18.5, 33, 7], [45.5, 33, 7], [32, 35, 8]];
  S.cauliflower = {
    solid: florets.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="#000" stroke-width="1.9"/>`).join("") + `<path d="M32 61C17 61 6 53 3.5 35C12 36 20 41 24.5 49.5C26 45 28.6 42.4 32 41C35.4 42.4 38 45 39.5 49.5C44 41 52 36 60.5 35C58 53 47 61 32 61Z" stroke="#000" stroke-width="2.6"/>`,
    cut: `<path d="M10.5 42.5C15 47 19.5 52 22.5 57.5M53.5 42.5C49 47 44.5 52 41.5 57.5M32 47V60" fill="none" stroke-width="2" stroke-linecap="round"/>`,
  };
}
S.strawberries = {
  solid: `<path d="M20 9C27 5 38 6 44 14" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M23 19C31 17 39 22 39 31C39 42 30 53 22 60C13 54 5 43 5 32C5 22 14 17 23 19Z"/><path d="M46 21C53 20 60 24 60 31C60 39 53 46 47 50C41 47 36 40 36 32C36 25 40 21 46 21Z"/><path d="M21 8 24 15 33 14 28 21 32 27 22 24 13 28 16 21 9 15 18 15Z"/><path d="M45 13 47 18 54 17 50.5 22 53 27 46 24.6 39 27 41.5 22 38 17.5 43.5 18Z"/>`,
  cut: `<path d="M39 25C37.5 29 37.5 37 41 42.5" fill="none" stroke-width="2.2"/><path d="M9 14 16 20 12.6 28.6 22 24.6 32.6 27.6 28.4 21 33.6 13.4M38 17 41 22 38.6 27.6 46 25.2 53.6 27.6 51 22 54.6 16.4" fill="none" stroke-width="1.8"/>${[[12, 35], [20, 31.5], [28, 34.5], [15, 43.5], [23.5, 41.5], [31.5, 42.5], [21.5, 51]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.3" ry="2"/>`).join("")}${[[44.5, 31.5], [52, 31], [47.5, 39], [54.6, 37.4]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.1" ry="1.7"/>`).join("")}`,
};
S.fawn = {
  solid: `<path d="M20 24C17 16 11 12 5 12C6 19 11 24 18 26ZM30 23C31 14 36 9 43 8C43 15 39 22 32 26Z"/><path d="M15 27C17 21 31 20 33 26C35 31 33 35 33 38C44 37 56 41 58 50C59 56 55 59 49 59H17C12 59 11 55 16 54L26 52C21 49 19 44 20 39C14 39 8 38 7 35C7 32 12 31 15 27Z"/><path d="M57 46C61 44 62 48 60 51Z"/>`,
  cut: `<circle cx="20.5" cy="29.5" r="1.9"/><path d="M27 53C34 55 40 53 44 48" fill="none" stroke-width="2.2" stroke-linecap="round"/>${[[37, 43], [43, 42.5], [49, 45], [33, 47.5], [39.5, 48], [53, 50], [47.5, 51]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5"/>`).join("")}<path d="M9 15.5Q13 18 16.5 22.5M39.5 11.5Q35 15 33 20.5" fill="none" stroke-width="1.8" stroke-linecap="round"/>`,
};
S.lamp = {
  solid: `<path d="M32 4C38 12 41.5 16.5 41.5 22A9.5 9.5 0 0 1 22.5 22C22.5 16.5 26 12 32 4Z"/><path d="M30.6 30H33.4V36H30.6Z"/><path d="M7 34H57C57 45 48 52 38 53.4V56H45.5V61H18.5V56H26V53.4C16 52 7 45 7 34Z"/>`,
  cut: `<path d="M32 15C34.8 19 36 20.8 36 23.2A4 4 0 0 1 28 23.2C28 20.8 29.2 19 32 15Z"/><path d="M6 39H58" fill="none" stroke-width="2"/>${Array.from({ length: 7 }, (_, i) => { const x = 17 + i * 5; return `<path d="M${x} 41.6Q${x + 2} 44.8 ${x} 46.6Q${x - 2} 44.8 ${x} 41.6Z"/>`; }).join("")}`,
};
S.rose = {
  solid: `<path d="M31 47C22 62 9 61 2.5 56C8 47 20 43 31 47ZM33 47C42 62 55 61 61.5 56C56 47 44 43 33 47Z"/>${ring(5, (d) => { const [x, y] = at(32, 25.5, 11.6, d); return `<circle cx="${x}" cy="${y}" r="12"/>`; })}`,
  cut: `${ring(5, (d) => { const [x, y] = at(32, 25.5, 12.4, d), [u, v] = at(32, 25.5, 24.5, d); return `<path d="M${x} ${y}L${u} ${v}" fill="none" stroke-width="2"/>`; }, 36)}<circle cx="32" cy="25.5" r="13" fill="none" stroke-width="2"/>${ring(3, (d) => { const [x, y] = at(32, 25.5, 13, d), [u, v] = at(32, 25.5, 6.6, d + 95), [c, e] = at(32, 25.5, 12, d + 62); return `<path d="M${x} ${y}Q${c} ${e} ${u} ${v}" fill="none" stroke-width="2" stroke-linecap="round"/>`; })}<path d="M32 23.4A2.6 2.6 0 1 1 29.6 27" fill="none" stroke-width="2" stroke-linecap="round"/><path d="M8 55Q18 50 27.5 49.5M56 55Q46 50 36.5 49.5" fill="none" stroke-width="1.8" stroke-linecap="round"/>`,
};

export default Object.fromEntries(Object.entries(S).map(([id, { solid, cut }]) => [id, `${solid}<g fill="#000" stroke="#000" stroke-width="0">${cut}</g>`]));
