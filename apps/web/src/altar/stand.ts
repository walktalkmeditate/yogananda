import { lightAt, Shy } from "@yogananda/core";
import { room } from "../scenes/room.ts";
import { StaysAwake } from "./awake.ts";
import { keep, recall } from "./keep.ts";

/** A phone lying on its side, as it stands in a holder. */
const ON_ITS_SIDE = matchMedia("(orientation: landscape) and (max-height: 34rem) and (pointer: coarse)");
/** Left alone this long, the altar settles into lamplight. A touch brings it back. */
const SETTLES = { waits: 150, comes: 24, goes: 1 };
/** How much of the light goes, by day and by night. */
const DIMMED = { day: 0.45, night: 0.72 };
/** After a while without a touch it draws fewer pictures a second, and fewer still once it has settled. */
const [CALM_AFTER_S, CALM_MS, SETTLED_MS] = [30, 30, 46];
const LOOKS_EVERY_MS = 500;
/** The whole picture wanders by a few pixels, so that no edge burns into a screen that is on for hours. */
const [WANDERS_PX, WANDERS_EVERY_S] = [4, 40];
const SHOWS_WAY_OUT_MS = 5000;
/** Long enough to read how to put the altar on a Home Screen, which is said once. */
const SHOWS_HOME_MS = 14_000;
const FROM_HOME_SCREEN = matchMedia("(display-mode: standalone)");

interface Page {
  /** The altar in front of the visitor. */
  here(): HTMLElement;
  /** How long the visitor has been still, in seconds. */
  still(): number;
  hour(): number;
}

/** The altar with nothing around it, filling the screen, which stays on. Turning a phone on its side opens it. */
export function letItStand(page: Page): void {
  const root = document.documentElement;
  const open = document.querySelector<HTMLButtonElement>("[data-stand]");
  if (!open) return;
  const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const [bar, dusk, said, fill, home] = [find("[data-way-out]"), find("[data-dusk]"), find("[data-stand-said]"), find("[data-fill]"), find("[data-stand-home]")];
  const settling = new Shy(SETTLES);
  const screen = new StaysAwake(document, navigator.wakeLock, (on) => (said.textContent = on ? "" : "This browser may let the screen go dark. A phone that is charging stays on longer."));
  let looking: number | undefined;
  let hides = 0;
  let began = 0;

  const isStanding = () => looking !== undefined;
  const canFill = () => document.fullscreenEnabled === true && !document.fullscreenElement;

  const showWayOut = () => {
    if (!isStanding()) return;
    fill.hidden = !canFill();
    bar.dataset["shown"] = "";
    clearTimeout(hides);
    hides = window.setTimeout(hideWayOut, home.hidden ? SHOWS_WAY_OUT_MS : SHOWS_HOME_MS);
  };

  const hideWayOut = () => {
    delete bar.dataset["shown"];
    home.hidden = true;
  };

  const tellOfHomeScreen = () => {
    if (document.fullscreenEnabled || FROM_HOME_SCREEN.matches || recall("told-home-screen", false)) return;
    home.hidden = false;
    keep("told-home-screen", true);
  };

  const look = () => {
    const still = page.still();
    settling.step(still, LOOKS_EVERY_MS / 1000);
    const { day } = lightAt(page.hour());
    dusk.style.opacity = (settling.here * (DIMMED.night + (DIMMED.day - DIMMED.night) * day)).toFixed(3);
    room.rest = settling.here > 0.5 ? SETTLED_MS : still > CALM_AFTER_S ? CALM_MS : 0;
    const turn = Math.floor((performance.now() - began) / 1000 / WANDERS_EVERY_S);
    root.style.setProperty("--wander", `${Math.round(WANDERS_PX * Math.sin(turn * 0.9))}px ${Math.round(WANDERS_PX * Math.sin(turn * 0.55))}px`);
  };

  /** The page is laid out anew, so the altar that was in front of the visitor is brought back there. */
  const bringBack = (altar: HTMLElement) => altar.scrollIntoView({ behavior: "instant" });

  const stand = () => {
    if (isStanding()) return;
    const altar = page.here();
    root.dataset["standing"] = "";
    bar.hidden = dusk.hidden = false;
    bringBack(altar);
    began = performance.now();
    looking = window.setInterval(look, LOOKS_EVERY_MS);
    void screen.keep();
    tellOfHomeScreen();
    showWayOut();
  };

  const leave = () => {
    if (!isStanding()) return;
    const altar = page.here();
    clearInterval(looking);
    looking = undefined;
    room.rest = 0;
    settling.here = 0;
    dusk.style.opacity = "0";
    bar.hidden = dusk.hidden = true;
    delete root.dataset["standing"];
    root.style.removeProperty("--wander");
    void screen.letGo();
    if (document.fullscreenElement) void document.exitFullscreen();
    bringBack(altar);
  };

  const fillTheScreen = () => {
    if (canFill()) void root.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
  };

  open.addEventListener("click", () => {
    stand();
    fillTheScreen();
  });
  fill.addEventListener("click", fillTheScreen);
  find("[data-leave]").addEventListener("click", leave);
  ON_ITS_SIDE.addEventListener("change", () => (ON_ITS_SIDE.matches ? stand() : leave()));
  document.addEventListener("fullscreenchange", () => {
    fill.hidden = !canFill();
    if (!document.fullscreenElement && !ON_ITS_SIDE.matches) leave();
  });
  addEventListener("keydown", (event) => (event.key === "Escape" ? leave() : showWayOut()));
  addEventListener("pointerup", showWayOut);
  addEventListener("pointermove", (event) => event.pointerType === "mouse" && showWayOut());
  if (ON_ITS_SIDE.matches) stand();
}
