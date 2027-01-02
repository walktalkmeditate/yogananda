/** What is heard, as a phone shows it. */
interface Shown {
  title: string;
  from: string;
}
/** How far along that is, in seconds, and how fast it goes. */
interface Along {
  isHeard: boolean;
  at: number;
  long: number;
  speed: number;
}
const PICTURE = { src: "/icon/512.png", sizes: "512x512", type: "image/png" };

/** Wherever a phone shows what it plays: behind its lock, in a car, on a pair of headphones with buttons. What is done there is done here. */
export class LockScreen {
  private isThere = false;
  private can: MediaSessionAction[] = [];

  constructor(private readonly session: MediaSession | undefined = (navigator as { mediaSession?: MediaSession }).mediaSession) {}

  show({ title, from }: Shown, deeds: Partial<Record<MediaSessionAction, MediaSessionActionHandler>>): void {
    const { session } = this;
    if (!session) return;
    this.forget();
    this.isThere = true;
    session.metadata = new MediaMetadata({ title, artist: from, artwork: [PICTURE] });
    this.can = Object.keys(deeds) as MediaSessionAction[];
    for (const deed of this.can) session.setActionHandler(deed, deeds[deed]!);
  }

  now({ isHeard, at, long, speed }: Along): void {
    const { session } = this;
    if (!session || !this.isThere) return;
    session.playbackState = isHeard ? "playing" : "paused";
    if (long > 0) session.setPositionState({ position: Math.min(Math.max(0, at), long), duration: long, playbackRate: speed });
  }

  /** There is nothing to go on with. */
  end(): void {
    if (!this.session || !this.isThere) return;
    this.isThere = false;
    this.session.playbackState = "none";
    this.session.metadata = null;
    this.forget();
  }

  /** Whatever could be done with the last thing would do nothing for the next. */
  private forget(): void {
    for (const deed of this.can) this.session!.setActionHandler(deed, null);
    this.can = [];
  }
}
