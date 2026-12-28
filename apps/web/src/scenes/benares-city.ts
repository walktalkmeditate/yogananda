/**
 * The river front of Benares, drawn once into two textures: the stone, and the lights in it.
 * The bank curves away to the left, so everything shrinks toward the horizon by `nearness`.
 */

export const CITY = { width: 2.4, above: 0.62, below: 0.2 };

const SCALE = 1000;
const HORIZON = CITY.above * SCALE;
const WATERLINE = 0.17;
const TERRACE = -0.035;

export const nearness = (x: number): number => Math.pow(Math.min(1, Math.max(0, x / CITY.width)), 1.55);

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const gray = (tone: number, alpha = 1): string => {
  const v = Math.round(Math.min(1, Math.max(0, tone)) * 255);
  return `rgba(${v},${v},${v},${alpha})`;
};

export interface City {
  stone: HTMLCanvasElement;
  lights: HTMLCanvasElement;
}

export function drawCity(): City {
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = CITY.width * SCALE;
    canvas.height = (CITY.above + CITY.below) * SCALE;
    return canvas;
  };
  const stone = make();
  const lights = make();
  const ink = stone.getContext("2d")!;
  const glow = lights.getContext("2d")!;
  glow.fillStyle = "black";
  glow.fillRect(0, 0, lights.width, lights.height);
  glow.shadowColor = "rgba(255,255,255,0.8)";
  glow.shadowBlur = 10;
  const random = seeded(1895);
  const between = (a: number, b: number) => a + (b - a) * random();

  const px = (x: number) => x * SCALE;
  const py = (x: number, height: number) => HORIZON - height * nearness(x) * SCALE;

  /** A wall face between two heights, its edges running to the horizon. */
  const face = (x0: number, x1: number, low: number, high: number, fill: string | CanvasGradient) => {
    ink.fillStyle = fill;
    ink.beginPath();
    ink.moveTo(px(x0), py(x0, low));
    ink.lineTo(px(x0), py(x0, high));
    ink.lineTo(px(x1), py(x1, high));
    ink.lineTo(px(x1), py(x1, low));
    ink.closePath();
    ink.fill();
  };

  const wallShade = (x: number, low: number, high: number, tone: number) => {
    const shade = ink.createLinearGradient(0, py(x, high), 0, py(x, low));
    shade.addColorStop(0, gray(tone));
    shade.addColorStop(0.7, gray(tone * 0.82));
    shade.addColorStop(1, gray(tone * 0.6));
    return shade;
  };

  const arch = (context: CanvasRenderingContext2D, x: number, height: number, w: number, h: number, fill: string) => {
    const s = nearness(x) * SCALE;
    const left = px(x) - (w * s) / 2;
    const bottom = py(x, height);
    context.fillStyle = fill;
    context.beginPath();
    context.moveTo(left, bottom);
    context.lineTo(left, bottom - h * s * 0.62);
    context.quadraticCurveTo(left, bottom - h * s * 0.92, left + (w * s) / 2, bottom - h * s);
    context.quadraticCurveTo(left + w * s, bottom - h * s * 0.92, left + w * s, bottom - h * s * 0.62);
    context.lineTo(left + w * s, bottom);
    context.closePath();
    context.fill();
  };

  const window = (x: number, height: number, w: number, h: number, tone: number) => {
    arch(ink, x, height - h * 0.08, w * 1.5, h * 1.2, gray(tone * 1.12));
    arch(ink, x, height, w, h, gray(tone * 0.2));
    if (random() < 0.13) arch(glow, x, height, w, h, gray(between(0.45, 1)));
  };

  const dome = (x: number, base: number, w: number, tone: number) => {
    const s = nearness(x) * SCALE;
    const cx = px(x);
    const y = py(x, base);
    const r = (w * s) / 2;
    const shade = ink.createLinearGradient(cx - r, 0, cx + r, 0);
    shade.addColorStop(0, gray(tone * 0.62));
    shade.addColorStop(0.4, gray(tone * 1.15));
    shade.addColorStop(1, gray(tone * 0.5));
    ink.fillStyle = shade;
    ink.beginPath();
    ink.moveTo(cx - r, y);
    ink.bezierCurveTo(cx - r * 1.2, y - r * 1.1, cx - r * 0.3, y - r * 1.4, cx, y - r * 1.9);
    ink.bezierCurveTo(cx + r * 0.3, y - r * 1.4, cx + r * 1.2, y - r * 1.1, cx + r, y);
    ink.fill();
    ink.fillRect(cx - r * 0.05, y - r * 2.5, r * 0.1, r * 0.7);
  };

  /** A small domed pavilion on slim columns. */
  const pavilion = (x: number, base: number, w: number, tone: number) => {
    const s = nearness(x) * SCALE;
    const cx = px(x);
    const y = py(x, base);
    const half = (w * s) / 2;
    ink.fillStyle = gray(tone * 0.8);
    for (const side of [-0.9, -0.32, 0.32, 0.9]) ink.fillRect(cx + side * half - half * 0.07, y - half * 1.3, half * 0.14, half * 1.3);
    ink.fillRect(cx - half * 1.2, y - half * 1.46, half * 2.4, half * 0.2);
    dome(x, base + w * 0.72, w * 0.86, tone);
  };

  /** A temple tower: the curved, ribbed spire of north India. */
  const spire = (x: number, base: number, w: number, h: number, tone: number) => {
    const s = nearness(x) * SCALE;
    const cx = px(x);
    const bottom = py(x, base);
    const half = (w * s) / 2;
    const height = h * s;
    const widthAt = (t: number) => half * (1 - 0.8 * Math.pow(t, 2.3));
    const shade = ink.createLinearGradient(cx - half, 0, cx + half, 0);
    shade.addColorStop(0, gray(tone * 0.66));
    shade.addColorStop(0.38, gray(tone * 1.12));
    shade.addColorStop(1, gray(tone * 0.52));
    ink.fillStyle = shade;
    ink.beginPath();
    ink.moveTo(cx - half, bottom);
    for (let t = 0; t <= 1; t += 0.05) ink.lineTo(cx - widthAt(t), bottom - t * height);
    for (let t = 1; t >= 0; t -= 0.05) ink.lineTo(cx + widthAt(t), bottom - t * height);
    ink.closePath();
    ink.fill();
    ink.strokeStyle = gray(tone * 0.4, 0.75);
    ink.lineWidth = Math.max(0.5, half * 0.035);
    for (const rib of [-0.62, -0.28, 0.28, 0.62]) {
      ink.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) ink.lineTo(cx + rib * widthAt(t), bottom - t * height);
      ink.stroke();
    }
    for (let band = 0.08; band < 0.95; band += 0.055) {
      ink.beginPath();
      ink.moveTo(cx - widthAt(band), bottom - band * height);
      ink.lineTo(cx + widthAt(band), bottom - band * height);
      ink.globalAlpha = 0.35;
      ink.stroke();
      ink.globalAlpha = 1;
    }
    const top = bottom - height;
    ink.fillStyle = gray(tone * 0.95);
    ink.beginPath();
    ink.ellipse(cx, top - half * 0.05, half * 0.3, half * 0.13, 0, 0, Math.PI * 2);
    ink.fill();
    ink.beginPath();
    ink.ellipse(cx, top - half * 0.26, half * 0.12, half * 0.16, 0, 0, Math.PI * 2);
    ink.fill();
    ink.fillRect(cx - half * 0.022, top - half * 0.95, half * 0.045, half * 0.7);
  };

  const temple = (x: number, base: number, size: number, tone: number) => {
    spire(x - size * 0.34 * nearness(x), base, size * 0.42, size * 0.95, tone * 0.86);
    spire(x + size * 0.34 * nearness(x), base, size * 0.42, size * 0.9, tone * 0.82);
    spire(x, base, size * 0.72, size * 1.9, tone);
    spire(x, base, size * 0.34, size * 0.85, tone * 1.08);
  };

  const palace = (x0: number, x1: number, high: number, tone: number) => {
    const low = TERRACE;
    const plinth = low + (high - low) * 0.42;
    face(x0, x1, low, high, wallShade(x1, low, high, tone));
    face(x0, x1, low, plinth, wallShade(x1, low, plinth, tone * 0.86));
    face(x0, x1, plinth - 0.004, plinth + 0.004, gray(tone * 1.25));
    const storeys = high > 0.24 ? 3 : 2;
    const count = Math.max(3, Math.round((x1 - x0) / (0.03 * nearness(x1) + 0.003)));
    for (let row = 0; row < storeys; row += 1) {
      const level = plinth + 0.012 + (high - plinth) * (row / storeys);
      const tall = ((high - plinth) / storeys) * 0.6;
      for (let i = 0; i < count; i += 1) window(x0 + ((i + 0.5) / count) * (x1 - x0), level, tall * 0.42, tall, tone);
      face(x0, x1, level + tall * 1.3, level + tall * 1.3 + 0.005, gray(tone * 1.2));
    }
    face(x0, x1, high - 0.002, high + 0.01, gray(tone * 1.26));
    for (const x of random() < 0.75 ? [x0, x1] : [x0]) bastion(x, low + (high - low) * between(0.62, 1.02), tone * 0.96);
    if (random() < 0.55) pavilion(x0 + (x1 - x0) * between(0.3, 0.7), high + 0.01, between(0.04, 0.06), tone * 1.06);
  };

  /** A narrow house of open verandas, washing and shutters. */
  const house = (x0: number, x1: number, high: number, tone: number) => {
    const low = TERRACE;
    face(x0, x1, low, high, wallShade(x1, low, high, tone));
    const storeys = Math.max(2, Math.round((high - low) / 0.062));
    for (let row = 0; row < storeys; row += 1) {
      const floor = low + ((row + 0.12) / storeys) * (high - low);
      const tall = ((high - low) / storeys) * 0.62;
      const inset = (x1 - x0) * 0.1;
      if (random() < 0.5) {
        face(x0 + inset, x1 - inset, floor, floor + tall, gray(tone * 0.24));
        for (let post = 1; post < 5; post += 1) {
          const at = x0 + inset + (post / 5) * (x1 - x0 - inset * 2);
          face(at, at + (x1 - x0) * 0.025, floor, floor + tall, gray(tone * 0.95));
        }
        if (random() < 0.22) {
          const at = x0 + inset + random() * (x1 - x0 - inset * 2);
          arch(glow, at, floor, tall * 0.5, tall * 0.8, gray(0.7));
        }
      } else {
        for (const at of [0.28, 0.72]) window(x0 + (x1 - x0) * at, floor, tall * 0.4, tall * 0.86, tone);
      }
      face(x0, x1, floor - 0.008, floor - 0.003, gray(tone * 1.2));
    }
    face(x0, x1, high, high + 0.008, gray(tone * 1.22));
  };

  /** The round towers that brace the palaces against the monsoon river. */
  const bastion = (x: number, high: number, tone: number) => {
    const s = nearness(x) * SCALE;
    const half = 0.017 * s;
    const cx = px(x);
    const shade = ink.createLinearGradient(cx - half, 0, cx + half, 0);
    shade.addColorStop(0, gray(tone * 0.6));
    shade.addColorStop(0.4, gray(tone * 1.18));
    shade.addColorStop(1, gray(tone * 0.46));
    ink.fillStyle = shade;
    const low = TERRACE - 0.05;
    ink.beginPath();
    ink.moveTo(cx - half * 1.35, py(x, low));
    ink.lineTo(cx - half, py(x, high));
    ink.lineTo(cx + half, py(x, high));
    ink.lineTo(cx + half * 1.35, py(x, low));
    ink.fill();
    ink.fillStyle = gray(tone * 1.2);
    for (const band of [0, 0.34, 0.66]) ink.fillRect(cx - half * 1.14, py(x, high - band * (high - low) * 0.8) - half * 0.2, half * 2.28, half * 0.22);
    if (random() < 0.7) pavilion(x, high + 0.003, 0.032, tone);
  };

  const tree = (x: number, base: number, size: number) => {
    const s = nearness(x) * SCALE;
    for (let i = 0; i < 70; i += 1) {
      const angle = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * size * s;
      const y = py(x, base) - size * s * 0.9 + Math.sin(angle) * out * 0.72;
      ink.fillStyle = gray(between(0.1, 0.27) + (y < py(x, base) - size * s ? 0.1 : 0), 0.85);
      ink.beginPath();
      ink.ellipse(px(x) + Math.cos(angle) * out, y, size * s * between(0.08, 0.2), size * s * between(0.06, 0.13), angle, 0, Math.PI * 2);
      ink.fill();
    }
  };

  const steps = () => {
    const count = 13;
    for (let i = 0; i < count; i += 1) {
      const top = TERRACE - (i / count) * (WATERLINE + TERRACE);
      const next = TERRACE - ((i + 1) / count) * (WATERLINE + TERRACE);
      const tone = 0.74 - i * 0.02;
      face(0, CITY.width, next, top, gray(tone * 0.46));
      face(0, CITY.width, top - (top - next) * 0.5, top, gray(tone));
    }
  };

  /** Piers that break the long run of steps. */
  const pier = (x: number) => {
    const w = 0.035 * nearness(x);
    face(x, x + w, -WATERLINE - 0.005, TERRACE + 0.004, wallShade(x, -WATERLINE, TERRACE, 0.44));
    face(x, x + w, TERRACE, TERRACE + 0.007, gray(0.58));
    if (random() < 0.4) pavilion(x + w / 2, TERRACE + 0.007, 0.04, 0.5);
  };

  const parasol = (x: number, height: number) => {
    const s = nearness(x) * SCALE;
    const cx = px(x);
    const y = py(x, height);
    const r = between(0.019, 0.026) * s;
    ink.strokeStyle = gray(0.2);
    ink.lineWidth = Math.max(0.5, r * 0.06);
    ink.beginPath();
    ink.moveTo(cx + r * 0.1, y);
    ink.lineTo(cx, y - r * 1.5);
    ink.stroke();
    ink.save();
    ink.translate(cx, y - r * 1.5);
    ink.rotate(between(-0.28, 0.28));
    const shade = ink.createLinearGradient(0, -r * 0.5, 0, r * 0.2);
    shade.addColorStop(0, gray(0.72));
    shade.addColorStop(1, gray(0.36));
    ink.fillStyle = shade;
    ink.beginPath();
    ink.ellipse(0, 0, r, r * 0.36, 0, Math.PI, 0);
    ink.quadraticCurveTo(0, r * 0.22, -r, 0);
    ink.fill();
    ink.restore();
  };

  const person = (x: number, height: number) => {
    const s = nearness(x) * SCALE;
    const tall = between(0.017, 0.021) * s;
    const cx = px(x);
    const y = py(x, height);
    const cloth = random() < 0.6 ? between(0.72, 0.95) : between(0.12, 0.34);
    ink.fillStyle = gray(cloth);
    ink.beginPath();
    ink.ellipse(cx, y - tall * 0.42, tall * 0.15, tall * 0.44, 0, 0, Math.PI * 2);
    ink.fill();
    ink.fillStyle = gray(0.12);
    ink.beginPath();
    ink.arc(cx, y - tall * 0.93, tall * 0.1, 0, Math.PI * 2);
    ink.fill();
  };

  /** A gardener with his garlands, seated under a parasol at the head of the steps. */
  const flowerSeller = (x: number) => {
    const s = nearness(x) * SCALE;
    parasol(x, -0.075);
    person(x - 0.008, -0.088);
    for (let strand = 0; strand < 5; strand += 1) {
      for (let bead = 0; bead < 9; bead += 1) {
        const across = (bead / 8 - 0.5) * 0.012;
        const hang = 0.016 * (1 - Math.pow(bead / 4 - 1, 2));
        ink.fillStyle = gray(between(0.86, 1));
        ink.beginPath();
        ink.arc(px(x + 0.006 + strand * 0.013 + across), py(x, -0.066) + hang * s, 0.0021 * s, 0, Math.PI * 2);
        ink.fill();
      }
    }
  };

  const mooredBoat = (x: number) => {
    const s = nearness(x) * SCALE;
    const cx = px(x);
    const y = py(x, -WATERLINE - 0.004);
    const long = between(0.07, 0.11) * s;
    ink.fillStyle = gray(0.09);
    ink.beginPath();
    ink.moveTo(cx - long / 2, y - long * 0.13);
    ink.quadraticCurveTo(cx - long * 0.3, y + long * 0.05, cx, y + long * 0.05);
    ink.quadraticCurveTo(cx + long * 0.32, y + long * 0.05, cx + long / 2, y - long * 0.17);
    ink.quadraticCurveTo(cx + long * 0.2, y - long * 0.04, cx - long / 2, y - long * 0.13);
    ink.fill();
    if (random() < 0.45) {
      ink.strokeStyle = gray(0.1);
      ink.lineWidth = Math.max(0.5, long * 0.014);
      ink.beginPath();
      ink.moveTo(cx, y);
      ink.lineTo(cx + long * 0.04, y - long * between(1, 1.5));
      ink.stroke();
    }
  };

  const lampOnSteps = (x: number, height: number) => {
    const s = nearness(x) * SCALE;
    glow.fillStyle = gray(1);
    glow.beginPath();
    glow.ellipse(px(x), py(x, height), Math.max(0.7, 0.0028 * s), Math.max(1, 0.0052 * s), 0, 0, Math.PI * 2);
    glow.fill();
  };

  /** Rows of the city behind the river front, climbing the hill. */
  for (const [lift, tone] of [[0.36, 0.78], [0.29, 0.7]] as const) {
    let x = 0.12;
    while (x < CITY.width) {
      const w = between(0.04, 0.1) * nearness(x) + 0.005;
      const high = lift * between(0.68, 1);
      face(x, x + w, 0, high, wallShade(x, 0, high, tone * between(0.84, 1.1)));
      if (random() < 0.7) window(x + w / 2, high * 0.87, 0.01, 0.022, tone);
      if (random() < 0.5) window(x + w / 2, high * 0.74, 0.01, 0.022, tone);
      if (random() < 0.16) temple(x + w / 2, high - 0.03, between(0.06, 0.1), tone);
      if (random() < 0.08) tree(x + w / 2, high - 0.02, between(0.035, 0.055));
      x += w * between(0.9, 1.15);
    }
  }

  face(0, CITY.width, TERRACE - 0.01, 0.08, gray(0.42));

  let x = 0.1;
  while (x < CITY.width + 0.2) {
    const s = nearness(x);
    const kind = random();
    const tone = between(0.56, 0.84);
    if (kind < 0.24) {
      const w = between(0.13, 0.19) * s + 0.006;
      temple(x + w * 0.5, TERRACE, between(0.1, 0.145), tone * 0.92);
      x += w * 0.9;
    } else if (kind < 0.62) {
      const w = between(0.05, 0.085) * s + 0.005;
      house(x, x + w, between(0.14, 0.27), tone);
      x += w;
    } else {
      const w = between(0.13, 0.24) * s + 0.006;
      palace(x, x + w, between(0.17, 0.3), tone);
      x += w + 0.002;
    }
    if (random() < 0.13) tree(x, TERRACE, between(0.04, 0.065));
  }

  steps();
  for (let at = 0.2; at < CITY.width; at += 0.24 * nearness(at) + 0.02) pier(at);
  const onSteps = () => between(-WATERLINE + 0.012, TERRACE);
  for (let i = 0; i < 40; i += 1) parasol(0.3 + Math.sqrt(random()) * (CITY.width - 0.3), onSteps());
  for (let i = 0; i < 260; i += 1) person(0.3 + Math.sqrt(random()) * (CITY.width - 0.3), onSteps());
  flowerSeller(2.02);
  for (let i = 0; i < 26; i += 1) mooredBoat(0.35 + Math.sqrt(random()) * (CITY.width - 0.4));
  for (let i = 0; i < 110; i += 1) {
    const height = -WATERLINE + 0.012 + Math.pow(random(), 2) * (WATERLINE + TERRACE);
    lampOnSteps(0.25 + Math.sqrt(random()) * (CITY.width - 0.25), height);
  }

  return { stone, lights };
}

/** A country boat with a boatman at the stern pole, and a lantern in the bow. */
export function drawBoat(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ink = canvas.getContext("2d")!;
  const hull = ink.createLinearGradient(0, 176, 0, 226);
  hull.addColorStop(0, gray(0.34));
  hull.addColorStop(0.3, gray(0.16));
  hull.addColorStop(1, gray(0.05));
  ink.fillStyle = hull;
  ink.beginPath();
  ink.moveTo(40, 158);
  ink.quadraticCurveTo(110, 222, 250, 226);
  ink.quadraticCurveTo(400, 224, 478, 144);
  ink.quadraticCurveTo(392, 186, 256, 188);
  ink.quadraticCurveTo(120, 188, 40, 158);
  ink.fill();

  ink.strokeStyle = gray(0.12);
  ink.lineWidth = 4;
  ink.lineCap = "round";
  ink.beginPath();
  ink.moveTo(462, 62);
  ink.lineTo(382, 226);
  ink.stroke();

  ink.fillStyle = gray(0.86);
  ink.beginPath();
  ink.moveTo(404, 176);
  ink.quadraticCurveTo(398, 140, 408, 122);
  ink.lineTo(430, 120);
  ink.quadraticCurveTo(436, 146, 432, 172);
  ink.fill();
  ink.strokeStyle = gray(0.16);
  ink.lineWidth = 11;
  ink.beginPath();
  ink.moveTo(420, 122);
  ink.quadraticCurveTo(420, 98, 426, 88);
  ink.moveTo(424, 92);
  ink.quadraticCurveTo(438, 104, 444, 100);
  ink.moveTo(424, 96);
  ink.quadraticCurveTo(430, 122, 434, 118);
  ink.stroke();
  ink.fillStyle = gray(0.14);
  ink.beginPath();
  ink.arc(430, 72, 10, 0, Math.PI * 2);
  ink.fill();
  ink.fillStyle = gray(0.8);
  ink.beginPath();
  ink.ellipse(429, 64, 12, 7, -0.2, Math.PI, 0);
  ink.fill();

  for (const [x, tone] of [[196, 0.8], [246, 0.3], [292, 0.9]] as const) {
    ink.fillStyle = gray(tone);
    ink.beginPath();
    ink.moveTo(x - 17, 190);
    ink.quadraticCurveTo(x - 17, 152, x, 148);
    ink.quadraticCurveTo(x + 17, 152, x + 18, 190);
    ink.fill();
    ink.fillStyle = gray(0.15);
    ink.beginPath();
    ink.arc(x + 1, 138, 9, 0, Math.PI * 2);
    ink.fill();
  }
  return canvas;
}
