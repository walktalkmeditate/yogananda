/** In seconds: how long light takes to gather under the hands, how long to go once they lift, and how long to wait for them. */
const [GATHERS, GOES, WAITS] = [1.8, 1.6, 15];
/** A touch that gathered less than this was only passing. */
const ENOUGH = 0.5;

/** The end of arati: hands are held to the flame, light gathers under them, and they carry it away. */
export class Blessing {
  /** How much light has gathered, 0 to 1. */
  light = 0;
  received = false;
  over = false;
  private alone = 0;

  step(hands: boolean, seconds: number): void {
    this.light = Math.min(1, Math.max(0, this.light + (hands ? seconds / GATHERS : -seconds / GOES)));
    this.alone = hands ? 0 : this.alone + seconds;
    this.received ||= this.light > ENOUGH;
    this.over = !hands && (this.received ? this.light === 0 : this.alone > WAITS);
  }
}
