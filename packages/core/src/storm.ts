/** In seconds: how long a hand has to rest on the water, how long the storm takes to come back if it is taken away too soon, how long the lake stays still, and how long the wind then takes to rise again. */
const [CALMS, RISES_AGAIN, STAYS, RETURNS] = [5, 3, 240, 40];

/** A storm on the lake, which goes down under a hand. */
export class Storm {
  /** 1 in the storm, and 0 when the lake is like glass. */
  rough = 1;
  private stillFor = 0;
  private isStill = false;

  /** `held` is whether a hand rests on the water. True at the moment it becomes still. */
  step(held: boolean, seconds: number): boolean {
    if (this.isStill) {
      this.stillFor = held ? 0 : this.stillFor + seconds;
      this.rough = Math.min(1, Math.max(0, (this.stillFor - STAYS) / RETURNS));
      if (this.rough === 1) this.isStill = false;
      return false;
    }
    this.rough = Math.min(1, Math.max(0, this.rough + (held ? -seconds / CALMS : seconds / RISES_AGAIN)));
    if (this.rough > 0) return false;
    this.isStill = true;
    this.stillFor = 0;
    return true;
  }
}
