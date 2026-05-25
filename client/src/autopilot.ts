import {
  ARM_HEIGHT_MIN,
  ARM_HEIGHT_MAX,
  ARM_REACH,
  GRAVITY,
  ENGINE_BURN_ACCEL,
  ENGINE_IGNITION_ALT,
} from "@hoverslam/shared";

// Must match server's CATCH_TARGET_ALT (suicide burn aim altitude) for auto-catch
const CATCH_ALT_TARGET = 92;
// Autopilot ascent profile — calibrated to new realistic TWR (1.8-4.0 over 90s)
// Burn to 500m, coast to ~1200m apogee, then return for catch.
const AUTO_BURN_CEILING = 500;       // altitude where engine cuts on the way up
const AUTO_RETURN_TRIGGER_ALT = 800; // request return once past this altitude
const AUTO_RETURN_ALT_HARD = 2000;   // safety cap

export type BoosterTelemetry = {
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  rotation: number;
};

export type AutopilotCommand = {
  // Pilot (active while ascending)
  pitch: number;
  yaw: number;
  roll: number;
  throttle: number;
  triggerReturn: boolean;
  // Arm (active while returning / catching)
  armRotation: number;
  armHeight: number;
  armOpenness: number;
  closeArms: boolean;
};

export type AutopilotInsight = {
  predictedX: number;
  predictedZ: number;
  predictedBearing: number;
  predictedDist: number;
  eta: number;
  catchWindowOpen: boolean;
  locked: boolean;
  status:
    | "STANDBY"
    | "ASCENT-BURN"
    | "ASCENT-COAST"
    | "RETURN-CMD"
    | "TRACKING"
    | "ALIGNING"
    | "CATCH"
    | "LOST";
};

const AUTOPILOT_LS_KEY = "booster.autopilotEnabled";

export class Autopilot {
  enabled: boolean;
  lastInsight: AutopilotInsight | null = null;

  constructor() {
    // Restore previous session's autopilot state so a reload doesn't blast off manually
    this.enabled =
      typeof localStorage !== "undefined" &&
      localStorage.getItem(AUTOPILOT_LS_KEY) === "1";
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(AUTOPILOT_LS_KEY, this.enabled ? "1" : "0");
    } catch {
      /* ignore */
    }
    return this.enabled;
  }

  /** Compute autopilot command for the current game phase. */
  compute(
    b: BoosterTelemetry,
    towerX: number,
    towerZ: number,
    phase: string,
  ): { cmd: AutopilotCommand; insight: AutopilotInsight } {
    if (phase === "ascending") {
      return this.computeAscent(b);
    }
    return this.computeReturn(b, towerX, towerZ);
  }

  // ─── Ascent autopilot ─────────────────────────────────────────
  private computeAscent(b: BoosterTelemetry): {
    cmd: AutopilotCommand;
    insight: AutopilotInsight;
  } {
    // Brief burn to ~60m, then coast to apogee (~425m). Cleanly within timeout.
    let throttle = 1.0;
    if (b.pos.y > AUTO_BURN_CEILING) {
      throttle = 0; // engine off — coast
    }

    // Request return as soon as we're past the trigger altitude — server enforces 5s min.
    // Using altitude only (no velocity) since velocity sync via Vec3.onChange is unreliable.
    const triggerReturn =
      b.pos.y > AUTO_RETURN_TRIGGER_ALT || b.pos.y > AUTO_RETURN_ALT_HARD;

    const insight: AutopilotInsight = {
      predictedX: b.pos.x,
      predictedZ: b.pos.z,
      predictedBearing: 0,
      predictedDist: 0,
      eta: Math.max(0, b.vel.y / 9.81), // time to apogee
      catchWindowOpen: false,
      locked: false,
      status: throttle > 0 ? "ASCENT-BURN" : "ASCENT-COAST",
    };
    if (triggerReturn) insight.status = "RETURN-CMD";
    this.lastInsight = insight;

    return {
      cmd: {
        pitch: 0,
        yaw: 0,
        roll: 0,
        throttle,
        triggerReturn,
        // Arm idle during ascent (parked roughly at catch height)
        armRotation: 0,
        armHeight: 0.7,
        armOpenness: 1,
        closeArms: false,
      },
      insight,
    };
  }

  // ─── Return / catch autopilot ─────────────────────────────────
  private computeReturn(
    b: BoosterTelemetry,
    towerX: number,
    towerZ: number,
  ): { cmd: AutopilotCommand; insight: AutopilotInsight } {
    // Predict booster's XZ at catch altitude using server physics model.
    let predY = b.pos.y;
    let predVy = b.vel.y;
    let predX = b.pos.x;
    let predZ = b.pos.z;
    const predVx = b.vel.x;
    const predVz = b.vel.z;
    const dt = 0.1;
    let eta = 0;
    let safety = 0;
    while (predY > CATCH_ALT_TARGET && safety < 200) {
      const altAbove = Math.max(0, predY - 90);
      const targetVel = -3 - Math.sqrt(altAbove) * 1.6;
      let dvy = GRAVITY * dt;
      if (predY < ENGINE_IGNITION_ALT && predVy < 0 && predVy < targetVel - 2) {
        dvy += ENGINE_BURN_ACCEL * dt;
      } else if (predY < ENGINE_IGNITION_ALT && predVy < targetVel) {
        dvy += ENGINE_BURN_ACCEL * 0.5 * dt;
      }
      predVy += dvy;
      predVy *= 1 - 0.02 * 0.3 * dt;
      predY += predVy * dt;
      predX += predVx * dt;
      predZ += predVz * dt;
      eta += dt;
      safety++;
    }

    const pdx = predX - towerX;
    const pdz = predZ - towerZ;
    const predBearing = Math.atan2(pdz, pdx);
    const predDist = Math.hypot(pdx, pdz);

    const armWorldY = CATCH_ALT_TARGET;
    const armHeightNorm =
      (armWorldY - ARM_HEIGHT_MIN) / (ARM_HEIGHT_MAX - ARM_HEIGHT_MIN);

    // Bearing: predicted while high, actual when close
    const bearing =
      b.pos.y > 130
        ? predBearing
        : Math.atan2(b.pos.z - towerZ, b.pos.x - towerX);

    const armTipX = towerX + Math.cos(bearing) * ARM_REACH;
    const armTipZ = towerZ + Math.sin(bearing) * ARM_REACH;
    const xzOffset = Math.hypot(b.pos.x - armTipX, b.pos.z - armTipZ);
    const yOffset = Math.abs(b.pos.y - armWorldY);

    const speed = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
    const catchWindowOpen = xzOffset < 3.5 && yOffset < 4 && speed < 6.5;
    const locked = predDist < ARM_REACH * 1.5 && b.pos.y < 280;

    let status: AutopilotInsight["status"] = "TRACKING";
    if (b.pos.y > 400) status = "STANDBY";
    else if (catchWindowOpen) status = "CATCH";
    else if (locked) status = "ALIGNING";
    else if (b.pos.y > 0) status = "TRACKING";
    else status = "LOST";

    const insight: AutopilotInsight = {
      predictedX: predX,
      predictedZ: predZ,
      predictedBearing: predBearing,
      predictedDist: predDist,
      eta,
      catchWindowOpen,
      locked,
      status,
    };
    this.lastInsight = insight;

    return {
      cmd: {
        // Pilot idle during return
        pitch: 0,
        yaw: 0,
        roll: 0,
        throttle: 0,
        triggerReturn: false,
        armRotation: bearing,
        armHeight: armHeightNorm,
        armOpenness: catchWindowOpen ? 0.15 : 0.55,
        closeArms: catchWindowOpen,
      },
      insight,
    };
  }
}
