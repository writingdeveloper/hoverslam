import {
  WIND_MIN_SPEED,
  WIND_MAX_SPEED,
  WIND_CHANGE_INTERVAL,
} from "@hoverslam/shared";

export class Wind {
  speed = 0;
  direction = 0; // radians
  private targetSpeed = 0;
  private targetDirection = 0;
  private timeToChange = 0;

  constructor() {
    this.randomizeTarget();
    this.speed = this.targetSpeed;
    this.direction = this.targetDirection;
  }

  update(dt: number): void {
    this.timeToChange -= dt;
    if (this.timeToChange <= 0) {
      this.randomizeTarget();
    }
    // Smoothly interpolate toward target
    const k = Math.min(1, dt * 0.6);
    this.speed += (this.targetSpeed - this.speed) * k;

    let delta = this.targetDirection - this.direction;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    this.direction += delta * k;
  }

  private randomizeTarget(): void {
    this.targetSpeed =
      WIND_MIN_SPEED + Math.random() * (WIND_MAX_SPEED - WIND_MIN_SPEED);
    this.targetDirection = Math.random() * Math.PI * 2;
    this.timeToChange = WIND_CHANGE_INTERVAL * (0.5 + Math.random());
  }

  forceX(): number {
    return Math.cos(this.direction) * this.speed;
  }
  forceZ(): number {
    return Math.sin(this.direction) * this.speed;
  }
}
