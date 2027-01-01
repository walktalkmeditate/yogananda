import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from "three";
import type { Life } from "./life.ts";
import { footShadow, type Mood, type Thing, wanders, Warmth } from "./things.ts";

/** How far it leans, and how high the middle of its gourd is. */
const [LEANS, HEART] = [-0.46, 0.29];
const [NECK_FROM, NECK_TO] = [0.2, 1.02];
const FACE = 0.235;
const STRINGS = [-0.021, -0.007, 0.007, 0.021];
/** In seconds, how long a hand takes to go over the four strings. */
const ROUND_S = 5.1;

/** A tanpura leaning in its ring. It sounds under every chant, and light goes along its strings as it does. */
export class Tanpura implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly body = new Group();
  private readonly sounds = { value: 0 };
  private readonly round = { value: 0 };

  constructor() {
    const gourd = this.warmth.of(`
  float grain = noise3(vOwn * vec3(9.0, 3.0, 9.0)) * 0.6 + noise3(vOwn * 42.0) * 0.4;
  albedo = vec3(0.34, 0.145, 0.045) * (0.5 + 0.75 * grain);
  gloss = 0.5;`);
    const face = this.warmth.of(`
  float r = length(vUv - 0.5) * 2.0;
  float grain = noise(vec2(vUv.x * 60.0, vUv.y * 4.0));
  float inlay = smoothstep(0.03, 0.0, abs(r - 0.86)) * step(0.35, fract(atan(vUv.y - 0.5, vUv.x - 0.5) * 6.4));
  albedo = mix(vec3(0.5, 0.29, 0.12) * (0.7 + 0.4 * grain), vec3(0.72, 0.64, 0.48), max(inlay, smoothstep(0.93, 0.97, r)));
  gloss = 0.35;`);
    const neck = this.warmth.of(`
  float grain = noise3(vOwn * vec3(60.0, 5.0, 40.0));
  float edge = smoothstep(0.62, 0.78, abs(vUv.x * 2.0 - 1.0));
  albedo = mix(vec3(0.27, 0.115, 0.04) * (0.6 + 0.7 * grain), vec3(0.7, 0.62, 0.46), edge * step(0.5, n.z));
  gloss = 0.4;`);
    const bone = this.warmth.of("albedo = vec3(0.72, 0.65, 0.5); gloss = 0.4;");
    const cloth = this.warmth.of("albedo = vec3(0.42, 0.05, 0.03) * (0.6 + 0.6 * noise3(vOwn * 50.0)); gloss = 0.08;");
    /* Each string has its own turn, and the light of it runs up from the bridge and is gone before the next round. */
    const string = this.warmth.of(
      `
  float own = floor((vOwn.x + 0.028) / 0.014);
  float since = fract(uRound - own * 0.25);
  float light = exp(-sq((vOwn.y - ${HEART.toFixed(2)} - since * 2.6) / 0.16)) + 0.5 * exp(-since * 5.0);
  albedo = vec3(0.62, 0.5, 0.3);
  gloss = 0.8;
  glows += mix(FIRE, CORE, 0.55) * (0.16 * uLamps + 2.4 * light * uSounds);`,
      { uniforms: { uSounds: this.sounds, uRound: this.round }, also: ["uniform float uSounds;\nuniform float uRound;"] },
    );

    const shell = new Mesh(new SphereGeometry(0.29, 36, 24).scale(1, 0.96, 0.86), gourd);
    const front = new Mesh(new CircleGeometry(FACE, 40), face);
    front.position.z = 0.158;
    const long = NECK_TO - NECK_FROM;
    const arm = new Mesh(new BoxGeometry(0.082, long, 0.056).translate(0, NECK_FROM + long / 2, 0.138), neck);
    const shoulder = new Mesh(new CylinderGeometry(0.041, 0.1, 0.14, 20).translate(0, NECK_FROM + 0.05, 0.1), gourd);
    const head = new Mesh(new SphereGeometry(0.05, 18, 12).scale(1, 0.8, 0.7).translate(0, NECK_TO, 0.138), gourd);
    const bridge = new Mesh(new BoxGeometry(0.1, 0.022, 0.03).translate(0, -0.05, 0.172), bone);
    const nut = new Mesh(new BoxGeometry(0.07, 0.014, 0.024).translate(0, NECK_TO - 0.19, 0.17), bone);
    const strings = STRINGS.map((x) => new Mesh(new BoxGeometry(0.0055, NECK_TO - 0.1, 0.0055).translate(x, (NECK_TO - 0.2) / 2, 0.184), string));
    const pegs = [
      [-0.085, NECK_TO - 0.07, Math.PI / 2], [0.085, NECK_TO - 0.12, Math.PI / 2],
    ].map(([x = 0, y = 0, roll = 0]) => new Mesh(new CylinderGeometry(0.013, 0.021, 0.1, 12).rotateZ(roll).translate(x, y, 0.138), bone));
    const face_pegs = [-0.017, 0.017].map((x, i) => new Mesh(new CylinderGeometry(0.015, 0.012, 0.07, 12).rotateX(Math.PI / 2).translate(x, NECK_TO - 0.05 - i * 0.05, 0.2), bone));
    this.body.add(shell, front, arm, shoulder, head, bridge, nut, ...strings, ...pegs, ...face_pegs);
    this.body.position.set(-0.17, HEART, 0);
    this.body.rotation.set(-0.12, 0.1, LEANS);
    const ring = new Mesh(new TorusGeometry(0.19, 0.055, 12, 36).rotateX(Math.PI / 2), cloth);
    ring.position.set(-0.17, 0.05, 0);
    this.group.add(this.body, ring, footShadow(1.05, 0.75));
  }

  /** `open` is how strongly it sounds. Untouched, a string stirs now and then in the air. */
  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.round.value = (time / ROUND_S) % 1;
    const plucked = Math.sin(Math.PI * Math.min(1, Math.max(0, stir)));
    this.sounds.value = Math.max(open, 0.7 * plucked, 0.3 * near, 0.1 * awake);
    this.body.rotation.z = LEANS + 0.006 * breath + awake * (0.008 * wanders(time * 0.6, 7) + 0.03 * gust);
  }
}
