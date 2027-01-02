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

  constructor(private readonly session: MediaSession | undefined = (navigator as { mediaSession?: MediaSession }).mediaSession) {}

  show({ title, from }: Shown, deeds: Partial<Record<MediaSessionAction, MediaSessionActionHandler>>): void {
    const { session } = this;
    if (!session) return;
    this.isThere = true;
    session.metadata = new MediaMetadata({ title, artist: from, artwork: [PICTURE] });
    for (const [deed, does] of Object.entries(deeds)) session.setActionHandler(deed as MediaSessionAction, does);
  }

  now({ isHeard, at, long, speed }: Along): void {
    const { session } = this;
    if (!session || !this.isThere) return;
    session.playbackState = isHeard ? "playing" : "paused";
    if (long > 0) session.setPositionState({ position: Math.min(Math.max(0, at), long), duration: long, playbackRate: speed });
  }

  /** There is nothing to go on with. */
  end(): void {
    if (this.session && this.isThere) this.session.playbackState = "none";
    this.isThere = false;
  }
}
