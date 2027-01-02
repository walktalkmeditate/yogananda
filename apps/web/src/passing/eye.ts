import { Beholder } from "@yogananda/core";

/** As many pixels across as are looked at. More would only take longer. */
const LOOKS_AT = 120;
const LOOKS_EVERY_MS = 90;

/** What keeps a phone from seeing. */
export type Blind = "forbidden" | "none";

/** Looks through the phone's camera for a flame that a friend shows. What it sees is looked at here, and neither kept nor sent. */
export class Eye {
  private stream: MediaStream | undefined;
  private looking: ReturnType<typeof setInterval> | undefined;
  private isShut = false;

  constructor(
    private readonly video: HTMLVideoElement,
    /** Hears how sure it is, 0 to 1. */
    private readonly sees: (sure: number) => void,
  ) {}

  /** Undefined if it can see. */
  async open(): Promise<Blind | undefined> {
    const { video } = this;
    if (!navigator.mediaDevices) return "none";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } } });
      /* Whoever asked may have gone back while the phone asked them. */
      if (this.isShut) {
        for (const track of stream.getTracks()) track.stop();
        return undefined;
      }
      this.stream = stream;
    } catch (why) {
      return (why as Error).name === "NotAllowedError" ? "forbidden" : "none";
    }
    await this.darken();
    if (this.isShut) return undefined;
    video.srcObject = this.stream;
    await video.play().catch(() => undefined);
    if (!this.isShut) this.look();
    return undefined;
  }

  /** Small lights in the dark run into each other, unless the camera takes in less of them. Not every camera lets itself be told. */
  private async darken(): Promise<void> {
    const track = this.stream!.getVideoTracks()[0]!;
    const { exposureCompensation: range } = (track.getCapabilities?.() ?? {}) as { exposureCompensation?: { min: number } };
    if (range && range.min < 0) await track.applyConstraints({ advanced: [{ exposureCompensation: Math.max(range.min, -2) } as MediaTrackConstraintSet] }).catch(() => undefined);
  }

  private look(): void {
    const canvas = Object.assign(document.createElement("canvas"), { width: LOOKS_AT, height: LOOKS_AT });
    const small = canvas.getContext("2d", { willReadFrequently: true })!;
    const beholder = new Beholder();
    const shades = new Uint8Array(LOOKS_AT * LOOKS_AT);
    const { video } = this;
    this.looking = setInterval(() => {
      const { videoWidth: wide, videoHeight: high } = video;
      if (!wide || document.hidden) return;
      const size = Math.min(wide, high);
      small.drawImage(video, (wide - size) / 2, (high - size) / 2, size, size, 0, 0, LOOKS_AT, LOOKS_AT);
      const { data } = small.getImageData(0, 0, LOOKS_AT, LOOKS_AT);
      for (let i = 0; i < shades.length; i += 1) shades[i] = (data[i * 4]! * 77 + data[i * 4 + 1]! * 150 + data[i * 4 + 2]! * 29) >> 8;
      this.sees(beholder.see({ shades, wide: LOOKS_AT, high: LOOKS_AT }, performance.now() / 1000));
    }, LOOKS_EVERY_MS);
  }

  shut(): void {
    this.isShut = true;
    clearInterval(this.looking);
    const stream = this.stream ?? null;
    for (const track of stream?.getTracks() ?? []) track.stop();
    this.stream = undefined;
    /* Another eye may be looking through it already. */
    if (this.video.srcObject === stream) this.video.srcObject = null;
  }
}
