/** The sound of each place, made from filtered noise, so there is nothing to download. Off until asked for. */

interface Place {
  /** Waves breaking: seconds between them, how deep they sound, and how loud. */
  surf?: { every: number; depth: number; level: number };
  /** Small water against wood and stone. */
  lapping?: number;
  wind?: number;
  fire?: number;
  /** A temple bell a long way off. */
  bell?: boolean;
  /** One low held note, like a tanpura heard through a wall. */
  hum?: number;
}

const PLACES: Record<string, Place> = {
  altar: { fire: 0.3, wind: 0.05, bell: true, hum: 0.16 },
  jesus: { lapping: 0.5, fire: 0.5, wind: 0.06 },
  babaji: { wind: 0.5, fire: 0.55 },
  "lahiri-mahasaya": { lapping: 0.55, wind: 0.05, bell: true },
  "sri-yukteswar": { surf: { every: 7, depth: 620, level: 0.55 }, wind: 0.08 },
  yogananda: { surf: { every: 11, depth: 400, level: 0.52 }, wind: 0.16 },
  within: { hum: 0.34 },
};

const FADE_S = 1.8;

interface Noise {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

let context: AudioContext | undefined;
let hiss: AudioBuffer | undefined;

function open(): AudioContext {
  context ??= new AudioContext();
  if (!hiss) {
    hiss = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
    const samples = hiss.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i += 1) {
      last = 0.96 * last + 0.04 * (Math.random() * 2 - 1);
      samples[i] = last * 4;
    }
    const seam = context.sampleRate / 2;
    for (let i = 0; i < seam; i += 1) {
      const at = samples.length - seam + i;
      samples[at] = samples[at]! * (1 - i / seam) + samples[i]! * (i / seam);
    }
  }
  void context.resume();
  return context;
}

function noise(audio: AudioContext, type: BiquadFilterType, frequency: number, q: number): Noise {
  const source = audio.createBufferSource();
  source.buffer = hiss!;
  source.loop = true;
  source.loopStart = 0.5;
  source.loopEnd = hiss!.duration;
  source.playbackRate.value = 0.9 + Math.random() * 0.2;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain);
  source.start(0, Math.random() * 5);
  return { source, filter, gain };
}

let waitingToRing = false;

/** Strikes a bell. A browser that is still waiting for a tap rings once when it gets one, however often it was asked. */
export function strikeBell(level = 0.3, pitch = 392): void {
  const audio = open();
  if (audio.state === "running") return ring(audio, level, pitch);
  if (waitingToRing) return;
  waitingToRing = true;
  void audio.resume().then(() => {
    waitingToRing = false;
    ring(audio, level, pitch);
  });
}

/** One struck bell. Its upper tones aren't in tune with its lowest, which is what makes it a bell. */
function ring(audio: AudioContext, level: number, pitch: number): void {
  const now = audio.currentTime;
  const out = audio.createGain();
  out.gain.value = level;
  out.connect(audio.destination);
  for (const [ratio, loud, lasts] of [
    [0.5, 0.5, 9], [1, 1, 7.5], [1.19, 0.5, 5], [1.56, 0.35, 4], [2, 0.5, 3.4], [2.66, 0.22, 2], [3.76, 0.13, 1.2],
  ] as const) {
    const tone = audio.createOscillator();
    tone.frequency.value = pitch * ratio;
    const swell = audio.createGain();
    swell.gain.setValueAtTime(0, now);
    swell.gain.linearRampToValueAtTime(loud * 0.4, now + 0.008);
    swell.gain.exponentialRampToValueAtTime(0.0001, now + lasts);
    tone.connect(swell).connect(out);
    tone.start(now);
    tone.stop(now + lasts);
  }
}

function start(name: string): { out: GainNode; stop: () => void } {
  const audio = open();
  const place = PLACES[name] ?? {};
  const out = audio.createGain();
  out.gain.value = 0;
  out.connect(audio.destination);
  const timers = new Set<number>();
  const running: AudioScheduledSourceNode[] = [];
  const steady = (type: BiquadFilterType, frequency: number, q: number): Noise => {
    const made = noise(audio, type, frequency, q);
    made.gain.connect(out);
    running.push(made.source);
    return made;
  };
  const again = (work: () => number) => {
    const run = () => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        run();
      }, work() * 1000);
      timers.add(timer);
    };
    run();
  };

  if (place.wind) {
    const wind = steady("bandpass", 420, 0.7);
    const level = place.wind;
    again(() => {
      const lasts = 3 + Math.random() * 5;
      const gust = 0.35 + Math.random() * 0.65;
      wind.gain.gain.linearRampToValueAtTime(level * gust, audio.currentTime + lasts);
      wind.filter.frequency.linearRampToValueAtTime(260 + 420 * gust, audio.currentTime + lasts);
      return lasts;
    });
  }
  if (place.lapping) {
    const bed = steady("lowpass", 380, 0.4);
    bed.gain.gain.value = place.lapping * 0.32;
    const lap = steady("bandpass", 700, 1.6);
    const level = place.lapping;
    again(() => {
      const now = audio.currentTime;
      lap.filter.frequency.setValueAtTime(480 + Math.random() * 640, now);
      lap.gain.gain.cancelScheduledValues(now);
      lap.gain.gain.setTargetAtTime(level * (0.25 + Math.random() * 0.6), now, 0.09);
      lap.gain.gain.setTargetAtTime(0, now + 0.22, 0.24);
      return 0.7 + Math.random() * 1.9;
    });
  }
  if (place.surf) {
    const { every, depth, level } = place.surf;
    const bed = steady("lowpass", depth * 0.6, 0.3);
    bed.gain.gain.value = level * 0.3;
    for (const late of [0, 0.5]) {
      const wave = steady("lowpass", depth, 0.3);
      let wait = late * every;
      again(() => {
        if (wait) {
          const first = wait;
          wait = 0;
          return first;
        }
        const lasts = every * (0.85 + Math.random() * 0.4);
        const strong = level * (0.55 + Math.random() * 0.5);
        const now = audio.currentTime;
        wave.gain.gain.setTargetAtTime(strong, now, lasts * 0.12);
        wave.gain.gain.setTargetAtTime(0.02, now + lasts * 0.34, lasts * 0.2);
        wave.filter.frequency.setTargetAtTime(depth * 3.4, now, lasts * 0.12);
        wave.filter.frequency.setTargetAtTime(depth * 0.8, now + lasts * 0.34, lasts * 0.22);
        return lasts;
      });
    }
  }
  if (place.fire) {
    const bed = steady("bandpass", 240, 0.5);
    bed.gain.gain.value = place.fire * 0.4;
    const level = place.fire;
    again(() => {
      const snap = noise(audio, "highpass", 1500 + Math.random() * 2500, 0.8);
      const now = audio.currentTime;
      snap.gain.gain.setValueAtTime(level * (0.3 + Math.random() * 1.6), now);
      snap.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015 + Math.random() * 0.05);
      snap.gain.connect(out);
      snap.source.stop(now + 0.1);
      return Math.random() < 0.3 ? 0.04 + Math.random() * 0.1 : 0.2 + Math.random() * 1.3;
    });
  }
  if (place.hum) {
    for (const [ratio, loud] of [[1, 0.5], [1.004, 0.42], [1.5, 0.2], [2.003, 0.2], [3.01, 0.07]] as const) {
      const string = audio.createOscillator();
      string.frequency.value = 98 * ratio;
      const swell = audio.createGain();
      swell.gain.value = loud * place.hum;
      string.connect(swell).connect(out);
      string.start();
      running.push(string);
    }
  }
  if (place.bell) {
    let first = true;
    again(() => {
      if (!first) strikeBell(0.035, 523);
      first = false;
      return 14 + Math.random() * 22;
    });
  }
  return {
    out,
    stop() {
      timers.forEach((timer) => clearTimeout(timer));
      running.forEach((source) => source.stop());
      out.disconnect();
    },
  };
}

/** Plays one place at a time, fading from one to the next. Call with nothing for silence. */
export function ambience(): (name: string | undefined) => void {
  let playing: { name: string; out: GainNode; stop: () => void } | undefined;
  return (name) => {
    if (playing?.name === name) return;
    const leaving = playing;
    playing = undefined;
    if (leaving && context) {
      leaving.out.gain.setTargetAtTime(0, context.currentTime, FADE_S / 4);
      window.setTimeout(leaving.stop, FADE_S * 1000);
    }
    if (!name) return;
    playing = { name, ...start(name) };
    playing.out.gain.setTargetAtTime(0.8, context!.currentTime, FADE_S / 3);
  };
}
