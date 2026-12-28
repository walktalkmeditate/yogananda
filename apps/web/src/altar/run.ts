import {
  carriedFlame,
  lampsAt,
  lineForMaster,
  occasionOn,
  setAfloat,
  type Line,
  type Offering,
} from "@yogananda/core";
import { SCENES } from "../scenes/index.ts";
import { play } from "../scenes/stage.ts";
import { keep, recall } from "./keep.ts";
import { passage } from "./passage.ts";
import { ambience, strikeBell } from "./sound.ts";

const KINDLING_S = 1.7;
const HOLD_MS = 650;
const BETWEEN_SCENES_MS = 250;
const MINUTE_MS = 60_000;

type Spoken = Line & { from: string };
interface Told {
  at: string;
  title: string;
  text: string;
  sure: string;
  source: string;
}

const query = new URLSearchParams(location.search);
const askedDay = query.get("day");
const today = (): Date => {
  const now = new Date();
  if (!askedDay) return now;
  const [month = 1, day = 1] = askedDay.split("-").map(Number);
  return new Date(now.getFullYear(), month - 1, day, now.getHours(), now.getMinutes());
};
const clock = () => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};
const askedHour = query.get("hour");
let hour = askedHour === null ? clock : () => Number(askedHour);

const still = matchMedia("(prefers-reduced-motion: reduce)");
const furthest = () => document.documentElement.scrollHeight - innerHeight;
const find = <T extends HTMLElement>(within: ParentNode, selector: string) => within.querySelector<T>(selector)!;

let offerings = recall<Offering[]>("offerings", []);

class Altar {
  readonly id: string;
  readonly guru: string | undefined;
  readonly lamp: HTMLElement;
  private readonly lines: Spoken[];
  private readonly stories: Told[];
  /** When its lamp was lit, in the page's own time. The first two altars are burning already. */
  private litAt: number | undefined;
  private plateInView = false;
  refresh = () => {};
  warm = () => {};

  constructor(readonly section: HTMLElement) {
    this.id = section.id;
    this.guru = section.dataset["guru"];
    this.lamp = find(section, "[data-lamp]");
    this.lines = JSON.parse(find(section, "[data-lines]").textContent) as Spoken[];
    this.stories = JSON.parse(find(section, "[data-stories]").textContent) as Told[];
    if (!this.guru) this.kindle();
    if (this.id === "lahiri-mahasaya" && !recall("developed", false)) this.layPlate();
  }

  /** The first time, this picture is a blank plate until it has been lit and is in view. */
  private layPlate(): void {
    this.section.dataset["plate"] = "blank";
    new IntersectionObserver(
      ([entry]) => {
        this.plateInView = entry?.isIntersecting ?? false;
        this.develop();
      },
      { threshold: 0.6 },
    ).observe(find(this.section, ".picture"));
  }

  private develop(): void {
    if (this.section.dataset["plate"] !== "blank" || !this.plateInView || !this.isLit) return;
    this.section.dataset["plate"] = "developing";
    keep("developed", true);
  }

  kindle(): void {
    if (this.litAt !== undefined) return;
    this.litAt = performance.now();
    this.section.style.setProperty("--lit", "1");
    this.develop();
  }

  get lit(): number {
    if (still.matches) return 1;
    if (this.litAt === undefined) return 0;
    const t = Math.min(1, (performance.now() - this.litAt) / 1000 / KINDLING_S);
    return t * t * (3 - 2 * t);
  }

  get isLit(): boolean {
    return this.litAt !== undefined;
  }

  /** Where the foot of its flame sits, measured from the top of its own section. */
  get flameFoot(): { x: number; y: number } {
    const lamp = this.lamp.getBoundingClientRect();
    const own = this.section.getBoundingClientRect();
    return { x: lamp.left + lamp.width / 2, y: lamp.bottom - lamp.height * 0.24 - own.top };
  }

  showToday(): void {
    const date = today();
    const line = lineForMaster(this.lines, this.id, date) as Spoken | undefined;
    if (line) {
      find(this.section, "[data-line]").textContent = line.kind === "quote" ? `“${line.text}”` : line.text;
      find(this.section, "[data-from]").textContent = line.from;
    }
    const occasion = occasionOn(date);
    const note = find(this.section, "[data-occasion]");
    note.hidden = !occasion?.masters.includes(this.id);
    note.textContent = occasion?.name ?? "";
  }

  story(at: string): Told | undefined {
    return this.stories.find((story) => story.at === at);
  }

  say(words: string): void {
    find(this.section, "[data-said]").textContent = words;
  }

  offer(): void {
    offerings = setAfloat(recall("offerings", offerings), this.id, Date.now());
    keep("offerings", offerings);
    this.kindle();
    this.say("Lit for twelve hours. Only you can see it.");
    navigator.vibrate?.(12);
    if (still.matches) this.refresh();
  }
}

const altars = [...document.querySelectorAll<HTMLElement>("[data-altar]")].map((section) => new Altar(section));

/** The flame being carried from a guru's lamp to a disciple's that isn't lit yet. */
function carried(): { x: number; y: number; strength: number } | undefined {
  if (still.matches) return undefined;
  for (const [i, to] of altars.entries()) {
    const from = altars[i - 1];
    if (!from || !to.guru) continue;
    const progress = passage(scrollY, from.section.offsetTop, to.section.offsetTop, furthest());
    if (progress <= 0) continue;
    const flame = carriedFlame(progress);
    if (flame.arrives) to.kindle();
    if (to.isLit && !flame.arrives) continue;
    if (progress >= 1 || flame.strength <= 0) continue;
    const a = from.flameFoot;
    const b = to.flameFoot;
    return {
      x: a.x + (b.x - a.x) * flame.along,
      y: a.y + (b.y - a.y) * flame.along - 0.07 * innerHeight * Math.sin(Math.PI * flame.along),
      strength: flame.strength,
    };
  }
  return undefined;
}

for (const altar of altars) {
  altar.showToday();
  const scene = SCENES[altar.id];
  if (!scene) continue;
  const spots = new Map(
    [...altar.section.querySelectorAll<HTMLElement>(".spot")].map((spot) => [spot.dataset["story"]!, spot]),
  );
  const playing = play(
    scene,
    {
      section: altar.section,
      canvas: find(altar.section, "canvas"),
      picture: find(altar.section, ".picture"),
      lamp: altar.lamp,
      words: find(altar.section, ".words"),
      spots,
    },
    {
      hour: () => hour(),
      lit: () => altar.lit,
      carried,
      beat: altar.guru ? 1 + altars.indexOf(altar) : 1,
      feast: () => occasionOn(today())?.masters.includes(altar.id) ?? false,
      offered: () => lampsAt(offerings, altar.id, Date.now()),
    },
  );
  altar.refresh = playing.refresh;
  altar.warm = playing.warm;
}
altars.forEach((altar, i) => setTimeout(() => altar.warm(), (i + 1) * BETWEEN_SCENES_MS));
const refreshAll = () => altars.forEach((altar) => altar.refresh());
const showToday = () => altars.forEach((altar) => altar.showToday());
setInterval(showToday, 60_000);
document.addEventListener("visibilitychange", showToday);
addEventListener("altar:hour", (event) => {
  const chosen = (event as CustomEvent<number>).detail;
  hour = () => chosen;
  refreshAll();
});

/* Stories. */
const dialog = find<HTMLDialogElement>(document, "[data-dialog]");
for (const altar of altars) {
  for (const button of altar.section.querySelectorAll<HTMLElement>("[data-story]")) {
    button.addEventListener("click", () => {
      const story = altar.story(button.dataset["story"]!);
      if (!story) return;
      find(dialog, "[data-title]").textContent = story.title;
      find(dialog, "[data-text]").textContent = story.text;
      find(dialog, "[data-sure]").textContent = story.sure;
      find(dialog, "[data-source]").textContent = story.source;
      dialog.showModal();
    });
  }
}
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());

/* Setting a lamp: hold the flame and let go, or use the button. */
for (const altar of altars) {
  find(altar.section, "[data-offer]").addEventListener("click", () => altar.offer());
  let held: number | undefined;
  altar.lamp.addEventListener("pointerdown", (event) => {
    held = performance.now();
    altar.lamp.setPointerCapture(event.pointerId);
    altar.say("Think of someone, and let go.");
  });
  altar.lamp.addEventListener("pointerup", () => {
    if (held !== undefined && performance.now() - held >= HOLD_MS) altar.offer();
    else altar.say("Hold longer, think of someone, and let go.");
    held = undefined;
  });
  altar.lamp.addEventListener("pointercancel", () => {
    held = undefined;
    altar.say("");
  });
  altar.lamp.addEventListener("contextmenu", (event) => event.preventDefault());
}

/* One minute: a bell, the line, silence, and a bell. */
let rising: number | undefined;
const rise = (finished: boolean) => {
  if (rising === undefined) return;
  clearTimeout(rising);
  rising = undefined;
  delete document.documentElement.dataset["sitting"];
  if (finished) strikeBell();
};
for (const altar of altars) {
  find(altar.section, "[data-minute]").addEventListener("click", (event) => {
    event.stopPropagation();
    if (rising !== undefined) return;
    altar.section.scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    document.documentElement.dataset["sitting"] = "";
    strikeBell();
    rising = window.setTimeout(() => rise(true), MINUTE_MS);
  });
}
addEventListener("click", () => rise(false));
addEventListener("keydown", (event) => event.key === "Escape" && rise(false));

/* Sound, and the small lamps that show where you are. */
const sound = find(document, "[data-sound]");
const playPlace = ambience();
let here = altars[0];
let audible = false;
const tune = () => playPlace(audible && !document.hidden ? here?.id : undefined);
sound.addEventListener("click", () => {
  audible = !audible;
  sound.setAttribute("aria-pressed", String(audible));
  tune();
});
document.addEventListener("visibilitychange", tune);

const marks = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>("nav a")].map((link) => [link.hash.slice(1), link]),
);
const notice = () => {
  const middle = scrollY + innerHeight / 2;
  here = altars.findLast((altar) => altar.section.offsetTop <= middle) ?? altars[0];
  altars.slice(0, altars.indexOf(here!)).forEach((altar) => altar.kindle());
  if (scrollY + 2 >= Math.min(here!.section.offsetTop, furthest())) here!.kindle();
  for (const altar of altars) {
    const mark = marks.get(altar.id);
    mark?.toggleAttribute("data-lit", altar.isLit || still.matches);
    if (altar === here) mark?.setAttribute("aria-current", "true");
    else mark?.removeAttribute("aria-current");
  }
  tune();
};
addEventListener("scroll", notice, { passive: true });
addEventListener("resize", notice);
notice();
