import type { PlayerInput } from "@hoverslam/shared";

export type ArmState = {
  rotation: number;
  height: number;
  openness: number;
};

export type PilotState = {
  pitch: number; // -1..1 (forward/back)
  yaw: number;   // -1..1 (side)
  roll: number;  // -1..1 (axial)
};

export class InputController {
  private keys = new Set<string>();
  private arm: ArmState = { rotation: 0, height: 0.55, openness: 1 };
  private pilot: PilotState = { pitch: 0, yaw: 0, roll: 0 };
  /** Throttle 0..1 (player-controlled). */
  throttle = 1;
  /** True while X key held — extends grid fins for fuel-free deceleration. */
  airBrake = false;
  private closeArmsPending = false;
  private returnPending = false;
  private seq = 0;
  mode: "arm" | "pilot" = "arm";

  constructor() {
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === " ") {
        this.closeArmsPending = true;
        e.preventDefault();
      }
      if (k === "b") {
        this.returnPending = true;
      }
      // Prevent browser scroll on arrows (in case user accidentally hits them)
      if (k.startsWith("arrow")) e.preventDefault();
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener("blur", () => this.keys.clear());
  }

  setMode(m: "arm" | "pilot"): void {
    if (this.mode !== m) {
      if (m === "arm") {
        this.pilot.pitch = 0;
        this.pilot.yaw = 0;
        this.pilot.roll = 0;
      }
      this.mode = m;
    }
  }

  update(dt: number): void {
    // Throttle is always controllable (Shift/Ctrl) — works in BOTH phases
    const thrRate = 1.0;
    if (this.keys.has("shift")) {
      this.throttle = Math.min(1, this.throttle + thrRate * dt);
    }
    if (this.keys.has("control")) {
      this.throttle = Math.max(0, this.throttle - thrRate * dt);
    }
    // Air brake — X key, instantaneous on/off
    this.airBrake = this.keys.has("x");
    // WASD context-aware: arm in return phase, rocket pilot in ascend
    if (this.mode === "arm") this.updateArm(dt);
    else this.updatePilot(dt);
  }

  private updateArm(dt: number): void {
    // Arm only uses WASD (arrow keys are reserved for rocket steering)
    const rotSpeed = 1.4;
    const heightSpeed = 0.6;
    const openSpeed = 3.0;
    if (this.keys.has("a")) this.arm.rotation -= rotSpeed * dt;
    if (this.keys.has("d")) this.arm.rotation += rotSpeed * dt;
    if (this.keys.has("w"))
      this.arm.height = Math.min(1, this.arm.height + heightSpeed * dt);
    if (this.keys.has("s"))
      this.arm.height = Math.max(0, this.arm.height - heightSpeed * dt);
    if (this.keys.has("q"))
      this.arm.openness = Math.min(1, this.arm.openness + openSpeed * dt);
    if (this.keys.has("e"))
      this.arm.openness = Math.max(0, this.arm.openness - openSpeed * dt);
    while (this.arm.rotation > Math.PI) this.arm.rotation -= Math.PI * 2;
    while (this.arm.rotation < -Math.PI) this.arm.rotation += Math.PI * 2;
  }

  private updatePilot(dt: number): void {
    const responseRate = 2.5;
    const centerRate = 1.5;

    const ax = (a: number, want: number) => {
      if (want !== 0) {
        return Math.max(-1, Math.min(1, a + want * responseRate * dt));
      }
      const sign = Math.sign(a);
      return a - sign * Math.min(Math.abs(a), centerRate * dt);
    };

    let pitchInput = 0;
    let yawInput = 0;
    let rollInput = 0;
    if (this.keys.has("w")) pitchInput += 1;
    if (this.keys.has("s")) pitchInput -= 1;
    if (this.keys.has("a")) yawInput -= 1;
    if (this.keys.has("d")) yawInput += 1;
    if (this.keys.has("q")) rollInput -= 1;
    if (this.keys.has("e")) rollInput += 1;

    this.pilot.pitch = ax(this.pilot.pitch, pitchInput);
    this.pilot.yaw = ax(this.pilot.yaw, yawInput);
    this.pilot.roll = ax(this.pilot.roll, rollInput);
  }

  armState(): Readonly<ArmState> {
    return this.arm;
  }
  pilotState(): Readonly<PilotState> {
    return this.pilot;
  }

  buildInputMessage(): PlayerInput {
    const close = this.closeArmsPending;
    const retn = this.returnPending;
    this.closeArmsPending = false;
    this.returnPending = false;
    return {
      seq: ++this.seq,
      armRotation: this.arm.rotation,
      armHeight: this.arm.height,
      armOpenness: this.arm.openness,
      closeArms: close,
      pitch: this.pilot.pitch,
      yaw: this.pilot.yaw,
      roll: this.pilot.roll,
      throttle: this.throttle,
      triggerReturn: retn,
      autopilotEnabled: false, // overridden in main.ts
      airBrake: this.airBrake,
      timestamp: Date.now(),
    };
  }
}
