import { asSpoken, unsave, type Saved } from "@yogananda/core";
import { hearing, keepSaves, onSaves, saves } from "./deeds.ts";
import { voice } from "./voice.ts";

const find = <T extends HTMLElement>(selector: string, within: ParentNode = document) => within.querySelector<T>(selector)!;
/** The masters' names, and each day's line as it is now, with its recording. */
const { names, days } = JSON.parse(find("[data-site]").textContent) as { names: Record<string, string>; days: Record<string, { text: string; voice?: string }> };
const list = find("[data-saves]");
const say = (words: string) => (find("[data-said]").textContent = words);

function row(saved: Saved): Node {
  const one = find<HTMLTemplateElement>("[data-one]").content.cloneNode(true) as DocumentFragment;
  find("h2", one).textContent = names[saved.master] ?? "";
  find("blockquote p", one).textContent = asSpoken(saved);
  find(".from", one).textContent = saved.from;
  /* A day can be given another line after someone saved this one. Then the day no longer opens or says these words. */
  const day = saved.day && days[saved.day]?.text === saved.text ? days[saved.day] : undefined;
  const open = find<HTMLAnchorElement>("[data-open]", one);
  open.hidden = !day;
  open.href = `/day/${saved.day}/`;
  hearing(find<HTMLButtonElement>("[data-hear]", one), () => day?.voice, say);
  find("[data-remove]", one).addEventListener("click", () => {
    if (day?.voice && voice.saying === day.voice) voice.hush();
    keepSaves(unsave(saves(), saved));
    say("Removed.");
  });
  return one;
}

function show(): void {
  const all = saves();
  find("[data-none]").hidden = all.length > 0;
  find("[data-kept]").hidden = all.length === 0;
  list.replaceChildren(...all.map(row));
}
onSaves(show);
show();
