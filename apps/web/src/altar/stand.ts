import { lightAt, Shy } from "@yogananda/core";
import { rename } from "../icons/names.ts";
import { phoneHere } from "../phone/phone.ts";
import { room } from "../scenes/room.ts";
import { StaysAwake } from "./awake.ts";
import { keep, recall } from "./keep.ts";
import { LIES, sidewaysOf, turnScreen, upright } from "./sideways.ts";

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
const UPRIGHT = upright();
/** Whether this altar lies on its side in a phone that stays upright: src/pages/sideways.astro. */
const IS_IN_FRAME = window.parent !== window;
/** Whether the altar fills the screen here without being asked to. */
export const standsByItself = (): boolean => !document.fullscreenElement && (IS_IN_FRAME || ON_ITS_SIDE.matches);

interface Page {
  /** How long the visitor has been still, in seconds. */
  still(): number;
  hour(): number;
}

/** The altar with nothing over it, filling the screen, which stays on. Turning a phone on its side opens it. */
export function letItStand(page: Page): void {
  const root = document.documentElement;
  const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const [open, leaves, dusk, said, fill, home, turn] = [find("[data-stand]"), find("[data-leave]"), find("[data-dusk]"), find("[data-stand-said]"), find("[data-fill]"), find("[data-stand-home]"), find("[data-turn]")];
  const settling = new Shy(SETTLES);
  const screen = new StaysAwake(document, navigator.wakeLock, (on) => {
    /* Before the first touch some browsers refuse whatever they will agree to after it. */
    const isSure = navigator.userActivation?.hasBeenActive !== false;
    said.textContent = on || !isSure ? "" : "This browser may let the screen go dark. A phone that is charging stays on longer.";
  });
  let looking: number | undefined;
  let hides = 0;
  let began = 0;
  let hasTurned = IS_IN_FRAME;

  const isStanding = () => looking !== undefined;
  const canFill = () => !IS_IN_FRAME && document.fullscreenEnabled === true && !document.fullscreenElement;

  const showTurn = () => {
    turn.hidden = !hasTurned && !UPRIGHT.matches;
    leaves.hidden = !isStanding() || hasTurned;
    rename(turn, hasTurned ? "Stand it up again" : "Turn it on its side");
  };

  const showWayOut = () => {
    if (!isStanding()) return;
    fill.hidden = !canFill();
    root.dataset["standing"] = "shown";
    clearTimeout(hides);
    hides = window.setTimeout(hideWayOut, home.hidden ? SHOWS_WAY_OUT_MS : SHOWS_HOME_MS);
  };

  const hideWayOut = () => {
    if (isStanding()) root.dataset["standing"] = "";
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

  const stand = () => {
    if (isStanding()) return;
    dusk.hidden = false;
    open.hidden = true;
    began = performance.now();
    looking = window.setInterval(look, LOOKS_EVERY_MS);
    showTurn();
    void screen.keep();
    tellOfHomeScreen();
    showWayOut();
  };

  const leave = () => {
    if (!isStanding() || IS_IN_FRAME) return;
    clearInterval(looking);
    clearTimeout(hides);
    looking = undefined;
    room.rest = 0;
    settling.here = 0;
    dusk.style.opacity = "0";
    fill.hidden = dusk.hidden = home.hidden = true;
    open.hidden = hasTurned = false;
    showTurn();
    delete root.dataset["standing"];
    root.style.removeProperty("--wander");
    void screen.letGo();
    if (document.fullscreenElement) void document.exitFullscreen();
  };

  const fillTheScreen = () => {
    if (canFill()) void root.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
  };

  const turnIt = async () => {
    keep(LIES, !hasTurned);
    if (IS_IN_FRAME) return window.parent.location.replace(location.pathname);
    if (hasTurned) return leave();
    if (!(await turnScreen(document, window.screen.orientation))) return location.replace(sidewaysOf(location.pathname));
    hasTurned = true;
    stand();
    showTurn();
  };

  turn.addEventListener("click", () => void turnIt());
  UPRIGHT.addEventListener("change", showTurn);
  open.addEventListener("click", () => {
    stand();
    fillTheScreen();
  });
  fill.addEventListener("click", fillTheScreen);
  leaves.addEventListener("click", leave);
  ON_ITS_SIDE.addEventListener("change", () => (ON_ITS_SIDE.matches ? stand() : leave()));
  document.addEventListener("fullscreenchange", () => {
    fill.hidden = !isStanding() || !canFill();
    if (document.fullscreenElement) return;
    hasTurned = IS_IN_FRAME;
    showTurn();
    if (!ON_ITS_SIDE.matches) leave();
  });
  addEventListener("keydown", (event) => (event.key === "Escape" ? leave() : showWayOut()));
  addEventListener("pointerup", showWayOut);
  addEventListener("pointermove", (event) => event.pointerType === "mouse" && showWayOut());
  if (IS_IN_FRAME) {
    root.dataset["sideways"] = "";
    /* Whatever isn't an altar is read upright again. */
    document.head.append(Object.assign(document.createElement("base"), { target: "_top" }));
  }
  showTurn();
  if (ON_ITS_SIDE.matches || IS_IN_FRAME) stand();
  /* An app can turn the screen itself, without a touch. In a browser a frame that lies on its side has come instead of this page. */
  else if (phoneHere() && UPRIGHT.matches && recall(LIES, false)) void turnIt();
}
