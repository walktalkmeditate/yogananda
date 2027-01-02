import { bellsOf, type Ring, setOn, type Setting, type Stick } from "@yogananda/core";
import type { Phone } from "../phone/phone.ts";
import { type Rung, trackOf } from "./track.ts";

/** The first bell rings a little after the stick is lit, once the phone has been laid down. */
export const SETTLES_S = 5;
/** A recording that is further from the clock than this has rested in between. */
const OFF_S = 2;

export const bellAt = (ring: Ring): string => `/voice/bell-${ring}.mp3`;

interface Given {
  bring(ring: Ring): Promise<Uint8Array<ArrayBuffer> | undefined>;
  now(): number;
  /** Makes one recording out of these, and says where it can be played from. */
  address(rings: Rung[]): string;
}

const given: Given = {
  bring: (ring) =>
    fetch(bellAt(ring))
      .then(async (found) => (found.ok ? new Uint8Array(await found.arrayBuffer()) : undefined))
      .catch(() => undefined),
  now: () => Date.now(),
  address: (rings) => URL.createObjectURL(new Blob(trackOf(rings), { type: "audio/mpeg" })),
};

/** Each bell of a stick, and how many seconds after it was lit that rings. */
const ringsOf = (setting: Setting, stick: Stick): { at: number; ring: Ring }[] => bellsOf(setOn(setting, stick)).map(({ at, ring }) => ({ at: at ? at * 60 : SETTLES_S, ring }));

/** The bells of a sitting. They are one recording as long as the sitting, so that they ring with the phone locked too. In an app the phone keeps them. */
export class Bells {
  private readonly sounds = new Map<Ring, Uint8Array<ArrayBuffer>>();
  private sitting: { setting: Setting; stick: Stick } | undefined;
  /** When the recording that plays now was begun. */
  private begun = 0;
  private readonly alone = new Map<Ring, string>();

  constructor(
    private readonly player: HTMLAudioElement,
    private readonly page: Given = given,
    /** What plays a single bell, for somebody who chooses one. */
    private readonly second?: HTMLAudioElement,
    private readonly phone?: Phone,
  ) {
    player.addEventListener("play", () => this.sitting && this.isOff() && this.play());
  }

  /** Whether the recording isn't where the clock is, because it has rested. */
  private isOff(): boolean {
    return Math.abs((this.page.now() - this.begun) / 1000 - this.player.currentTime) > OFF_S;
  }

  /** Whether any of them is heard now, or may be before the recording is over. */
  get isPlaying(): boolean {
    if (this.phone) return this.sitting !== undefined && this.page.now() < this.sitting.stick.at + this.sitting.stick.minutes * 60_000;
    return [this.player, this.second].some((player) => player && !player.paused && !player.ended);
  }

  /** Brings along the sounds that will be wanted. A phone lets a page play something only at the touch itself, and there is no time then. */
  async bring(setting: Setting): Promise<void> {
    await Promise.all(
      bellsOf(setting).map(async ({ ring }) => {
        if (this.sounds.has(ring)) return;
        const sound = await this.page.bring(ring);
        if (sound) this.sounds.set(ring, sound);
      }),
    );
  }

  /** Rings one bell, now. */
  async hear(ring: Ring): Promise<void> {
    if (this.second) await this.ring(ring, this.second);
  }

  private async ring(ring: Ring, player: HTMLAudioElement): Promise<void> {
    if (!this.sounds.has(ring)) {
      const sound = await this.page.bring(ring);
      if (!sound) return;
      this.sounds.set(ring, sound);
      /* Another stick may have been lit while it came. */
      if (this.sitting && player === this.player) return;
    }
    const address = this.alone.get(ring) ?? this.page.address([{ at: 0, sound: this.sounds.get(ring)! }]);
    this.alone.set(ring, address);
    player.src = address;
    await player.play().catch(() => undefined);
  }

  /** Plays the bells that are still to come. */
  begin(setting: Setting, stick: Stick): void {
    const sitting = { setting, stick };
    this.sitting = sitting;
    if (this.phone) {
      const { at, minutes } = stick;
      this.phone.sit({ at, minutes, bells: ringsOf(setting, stick) }).catch((error: unknown) => console.error(error));
      return;
    }
    if (bellsOf(setting).every(({ ring }) => this.sounds.has(ring))) return this.play();
    /* A phone only goes on playing what began at the touch, so until the bells are here there is silence. */
    this.start([]);
    void this.bring(setting).then(() => this.sitting === sitting && this.play());
  }

  private play(): void {
    const { setting, stick } = this.sitting!;
    const passed = (this.page.now() - stick.at) / 1000;
    const rings = ringsOf(setting, stick).flatMap(({ at, ring }): Rung[] => {
      const sound = this.sounds.get(ring);
      const when = at - passed;
      return sound && when >= 0 ? [{ at: when, sound }] : [];
    });
    if (rings.length) this.start(rings);
    else this.letGo();
  }

  private start(rings: Rung[]): void {
    this.letGo();
    this.begun = this.page.now();
    this.player.src = this.page.address(rings);
    void this.player.play().catch(() => undefined);
  }

  /** Ends with the last bell, if there is one. It rings where the others did, because a phone lets nothing else play that no finger has just begun. */
  end(last: Ring | undefined): void {
    this.sitting = undefined;
    this.phone?.rise().catch((error: unknown) => console.error(error));
    this.letGo();
    if (last) void this.ring(last, this.player);
  }

  private letGo(): void {
    this.player.pause();
    if (this.player.src.startsWith("blob:") && ![...this.alone.values()].includes(this.player.src)) URL.revokeObjectURL(this.player.src);
    this.player.removeAttribute("src");
  }
}
