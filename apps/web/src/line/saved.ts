import { asSpoken, unsave, type Saved } from "@yogananda/core";
import { keep } from "../altar/keep.ts";
import { hearing, saves } from "./deeds.ts";
import { voice } from "./voice.ts";

const find = <T extends HTMLElement>(selector: string, within: ParentNode = document) => within.querySelector<T>(selector)!;
const { names, recorded } = JSON.parse(find("[data-site]").textContent) as { names: Record<string, string>; recorded: string[] };
const list = find("[data-saves]");
const say = (words: string) => (find("[data-said]").textContent = words);

function row(saved: Saved): Node {
  const one = find<HTMLTemplateElement>("[data-one]").content.cloneNode(true) as DocumentFragment;
  find("h2", one).textContent = names[saved.master] ?? "";
  find("blockquote p", one).textContent = asSpoken(saved);
  find(".from", one).textContent = saved.from;
  const open = find<HTMLAnchorElement>("[data-open]", one);
  open.hidden = !saved.day;
  open.href = `/day/${saved.day}/`;
  if (saved.day && recorded.includes(saved.day)) hearing(find<HTMLButtonElement>("[data-hear]", one), () => `/voice/${saved.day}.mp3`, say);
  find("[data-remove]", one).addEventListener("click", () => {
    if (saved.day && voice.saying === `/voice/${saved.day}.mp3`) voice.hush();
    keep("saves", unsave(saves(), saved));
    show();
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
addEventListener("storage", show);
addEventListener("pageshow", show);
show();
