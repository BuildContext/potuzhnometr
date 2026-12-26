/** Пружина: догоняет цель, проскакивает её и успокаивается. */
export class Spring {
  value = 0;
  speed = 0;
  private stiffness: number;
  private damping: number;

  constructor(stiffness: number, damping: number) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  push(speed: number): void {
    this.speed += speed;
  }

  step(dt: number, target = 0): number {
    // Считается мелкими шагами: на редких кадрах иначе разлетится.
    let left = Math.min(dt, 0.1);
    while (left > 0) {
      const step = Math.min(left, 1 / 120);
      this.speed += ((target - this.value) * this.stiffness - this.speed * this.damping) * step;
      this.value += this.speed * step;
      left -= step;
    }
    return this.value;
  }
}
