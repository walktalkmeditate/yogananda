import type { Song, YearSong } from "@yogananda/core";
import { played, type Played, type Stroke } from "./played.ts";

const FILES = import.meta.glob<string>("./notes/*.mp3", { query: "?url", import: "default", eager: true });
const fileOf = (note: string): string => FILES[`./notes/${note}.mp3`]!;

/** In seconds: every recording has this much silence before it, because it was packed as MP3. */
const SILENT_S = 0.025;
/** In seconds: the rounds of the drone, which go over into each other wherever they are cut. */
const [DRONE_FROM_S, DRONE_S] = [0.5, 20.4];
/** In seconds: how soon the drone has come, and how long it takes to go. */
const DRONE = { loud: 0.3, comes: 2.5, goes: 5 };
/** In seconds: how far ahead notes are laid out, how often that is done, and how soon the first one can be. A tab that nobody looks at is only woken once a second. */
const [AHEAD_S, EVERY_MS, SOON_S] = [4, 500, 0.15];
const FADES_S = 0.5;
/** The room it is played in: how long it rings, in seconds, between which pitches, in Hz, and how much of each is heard of it. */
const ROOM = { seconds: 2.9, above: 180, below: 5000, tune: 0.36, low: 0.36, silent: 0.018 };
/** The low strings and the harp are played softly, without their brightest tones. */
const SOFT_HZ = 3200;
const LOUD = 1;

/** What an empty room answers: a noise that dies away, without its lowest and its highest tones. */
function echoIn(context: BaseAudioContext): AudioBuffer {
  const { sampleRate: rate } = context;
  const echo = context.createBuffer(2, Math.ceil(ROOM.seconds * rate), rate);
  const [low, high] = [ROOM.below, ROOM.above].map((hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate)) as [number, number];
  for (const side of [0, 1]) {
    const data = echo.getChannelData(side);
    let [soft, deep, all] = [0, 0, 0];
    for (let i = ROOM.silent * rate; i < data.length; i += 1) {
      soft += low * ((Math.random() * 2 - 1) * 10 ** ((-3 * i) / data.length) - soft);
      deep += high * (soft - deep);
      data[Math.floor(i)] = soft - deep;
      all += (soft - deep) ** 2;
    }
    for (let i = 0; i < data.length; i += 1) data[i]! /= Math.sqrt(all);
  }
  return echo;
}

/** The instruments in their room, and everything they play of one song. */
class Players {
  private next = 0;
  private readonly all: GainNode;
  private readonly tune: AudioNode;
  private readonly low: AudioNode;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly sounds: ReadonlyMap<string, AudioBuffer>,
    private readonly song: Played,
    /** When the song begins, by the clock of `context`. */
    readonly begun: number,
  ) {
    const gain = (loud: number, to: AudioNode): GainNode => {
      const node = context.createGain();
      node.gain.value = loud;
      node.connect(to);
      return node;
    };
    /* However many notes come together, it is never too loud. */
    const limit = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.25 });
    limit.connect(context.destination);
    this.all = gain(LOUD, limit);
    const room = new ConvolverNode(context, { buffer: echoIn(context), disableNormalization: true });
    room.connect(this.all);
    this.tune = gain(1, this.all);
    this.tune.connect(gain(ROOM.tune, room));
    const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: SOFT_HZ });
    soft.connect(this.all);
    soft.connect(gain(ROOM.low, room));
    this.low = soft;
    this.hum();
  }

  /** The drone goes under all of it. */
  private hum(): void {
    const { context, begun, song } = this;
    const drone = new AudioBufferSourceNode(context, { buffer: this.sounds.get("drone")!, loop: true, loopStart: DRONE_FROM_S, loopEnd: DRONE_FROM_S + DRONE_S });
    const loud = context.createGain();
    loud.gain.setValueAtTime(0, 0);
    loud.gain.setValueAtTime(0, begun);
    loud.gain.linearRampToValueAtTime(DRONE.loud, begun + DRONE.comes);
    loud.gain.setValueAtTime(DRONE.loud, begun + song.seconds - DRONE.goes);
    loud.gain.linearRampToValueAtTime(0, begun + song.seconds);
    drone.connect(loud).connect(this.all);
    drone.start(begun);
    drone.stop(begun + song.seconds);
  }

  /** Lays out every note that begins within so many seconds. */
  layOut(until: number): void {
    const { strokes } = this.song;
    for (let stroke = strokes[this.next]; stroke && stroke.at < until; stroke = strokes[this.next]) {
      this.play(stroke);
      this.next += 1;
    }
  }

  private play({ note, at, long, from, rate, loud, side, isTune }: Stroke): void {
    const { context } = this;
    const starts = this.begun + at;
    const sound = new AudioBufferSourceNode(context, { buffer: this.sounds.get(note)! });
    const gain = new GainNode(context, { gain: 0 });
    sound.playbackRate.setValueCurveAtTime(rate, starts, long);
    gain.gain.setValueCurveAtTime(loud, starts, long);
    sound.connect(gain).connect(new StereoPannerNode(context, { pan: side })).connect(isTune ? this.tune : this.low);
    sound.start(starts, from + SILENT_S);
    sound.stop(starts + long);
  }

  fade(): void {
    const { currentTime } = this.context;
    this.all.gain.setValueAtTime(LOUD, currentTime);
    this.all.gain.linearRampToValueAtTime(0, currentTime + FADES_S);
  }
}

const notesIn = ({ strokes }: Played): string[] => ["drone", ...new Set(strokes.map(({ note }) => note))];

/** All of a song at once, for whoever wants to look at what would be heard. */
export async function songAsSound(song: Song | YearSong): Promise<AudioBuffer> {
  const whole = played(song);
  const context = new OfflineAudioContext(2, Math.ceil(whole.seconds * 44_100), 44_100);
  const sounds = new Map(await Promise.all(notesIn(whole).map(async (note) => [note, await context.decodeAudioData(await (await fetch(fileOf(note))).arrayBuffer())] as const)));
  new Players(context, sounds, whole, 0).layOut(Infinity);
  return context.startRendering();
}

/** Plays one song at a time. It begins only when somebody touches something for it. */
export class Singer {
  private readonly sounds = new Map<string, AudioBuffer>();
  private now: { context: AudioContext; song: Played; players?: Players; looks?: number } | undefined;

  /** `onEnd` is told when a song has died away by itself. */
  constructor(private readonly onEnd: () => void) {
    /* A phone may have silenced it while something else was open. */
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void this.now?.context.resume();
    });
  }

  get isSinging(): boolean {
    return this.now !== undefined;
  }

  /** In seconds of the song: where it is now. Nothing until it has begun. */
  get at(): number | undefined {
    const { players, context, song } = this.now ?? {};
    if (!players || !context || !song) return undefined;
    const at = context.currentTime - players.begun - song.begins;
    return at < 0 ? undefined : at;
  }

  /** Has to be asked for by a touch itself: a phone lets a page be heard only then. Fails if the notes can't be had. */
  async sing(what: Song | YearSong): Promise<void> {
    this.stop();
    const song = played(what);
    /* Otherwise an iPhone that is set to be silent plays nothing. */
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = "playback";
    const context = new AudioContext();
    void context.resume();
    const now: NonNullable<typeof this.now> = { context, song };
    this.now = now;
    try {
      await Promise.all(notesIn(song).map((note) => this.bring(note, context)));
    } catch (error) {
      if (this.now === now) this.stop();
      throw error;
    }
    if (this.now !== now) return;
    const players = new Players(context, this.sounds, song, context.currentTime + SOON_S);
    now.players = players;
    const look = (): void => {
      const at = context.currentTime - players.begun;
      players.layOut(at + AHEAD_S);
      if (at < song.seconds) return;
      this.stop();
      this.onEnd();
    };
    look();
    now.looks = window.setInterval(look, EVERY_MS);
  }

  private async bring(note: string, context: AudioContext): Promise<void> {
    if (this.sounds.has(note)) return;
    const found = await fetch(fileOf(note));
    if (!found.ok) throw new Error(`There is no ${note}`);
    this.sounds.set(note, await context.decodeAudioData(await found.arrayBuffer()));
  }

  stop(): void {
    const { now } = this;
    if (!now) return;
    this.now = undefined;
    clearInterval(now.looks);
    now.players?.fade();
    setTimeout(() => void now.context.close(), FADES_S * 1000 + 100);
  }
}
