import {
  GRAVITY,
  AIR_DRAG,
  DRAG_COEF_VERTICAL,
  ENGINE_BURN_ACCEL,
  GUIDANCE_ACCEL,
  ARM_REACH,
  ARM_HEIGHT_MIN,
  ARM_HEIGHT_MAX,
  CATCH_POSITION_TOLERANCE,
  CATCH_HEIGHT_TOLERANCE,
  CATCH_VELOCITY_MAX,
  CATCH_TILT_MAX_DEG,
  CATCH_ARM_OPENNESS_MAX,
  AIR_BRAKE_DRAG_MULT,
  airDensityRatio,
  windEffectRatio,
} from "@hoverslam/shared";
import type { BoosterState } from "../schema/GameState.js";

const CATCH_TARGET_ALT = 90; // where suicide burn aims for vy=0

/**
 * Step a booster's physics for `dt` seconds.
 * Includes gravity, air drag, wind, scripted landing burn.
 *
 * @param b   booster schema (pos/vel/rotation mutated in place)
 * @param dt  delta seconds
 * @param windX horizontal wind force x
 * @param windZ horizontal wind force z
 * @param towerX tower base x (for tilting toward target)
 * @param towerZ tower base z
 * @param returning whether booster is in returning phase (only then engines fire)
 */
export function stepBooster(
  b: BoosterState,
  dt: number,
  windX: number,
  windZ: number,
  towerX: number,
  towerZ: number,
  returning: boolean,
): void {
  // ── Gravity ─────────────────────────────────────────────
  b.vel.y += GRAVITY * dt;

  // ── Atmospheric density (US Standard Atmosphere approximation) ─────
  // 1.0 at sea level → 0 above Kármán line. No drag in space.
  const density = airDensityRatio(b.pos.y);

  // Grid-fin air brake multiplier — only effective in atmosphere
  const brakeMult = b.airBrake === 1 ? AIR_BRAKE_DRAG_MULT : 1;

  // ── Quadratic vertical drag — scales with atmosphere ────
  if (b.vel.y !== 0 && density > 0) {
    const vyAbs = Math.abs(b.vel.y);
    const dragAccel = DRAG_COEF_VERTICAL * vyAbs * vyAbs * density * brakeMult;
    const dragDelta = Math.sign(b.vel.y) * dragAccel * dt;
    if (Math.abs(dragDelta) > vyAbs) b.vel.y = 0;
    else b.vel.y -= dragDelta;
  }

  // ── Horizontal drag (mild, linear) — scales with atmosphere ─
  if (density > 0) {
    const horizDrag = AIR_DRAG * dt * density * brakeMult;
    b.vel.x *= 1 - horizDrag;
    b.vel.z *= 1 - horizDrag;
  }

  // ── Wind force (only in lower atmosphere; zero in space) ─
  const windScale = windEffectRatio(b.pos.y);
  if (windScale > 0) {
    b.vel.x += windX * dt * 0.05 * windScale;
    b.vel.z += windZ * dt * 0.05 * windScale;
  }

  // ── Trajectory-predictive lateral guidance ────────────────
  // Real SpaceX: uses grid fins + RCS to aim trajectory at landing target.
  // We compute REQUIRED lateral velocity (vx, vz) that puts the booster at the
  // tower by the time it reaches catch altitude. Then apply RCS thrust to
  // gradually drive actual velocity toward required velocity.
  //
  // Active conditions (any of):
  //   - altitude > 100m (high-altitude descent guidance)
  //   - horizontal distance > 15m (need to move toward target, even at hover)
  // This lets the booster recover from manual pilot displacements: e.g. when
  // the player manually moved away from the tower and re-enabled autopilot.
  if (returning && b.pos.y > 50) {
    const dxT = towerX - b.pos.x;
    const dzT = towerZ - b.pos.z;
    const horizDist = Math.hypot(dxT, dzT);
    const needsRepositioning = b.pos.y > 100 || horizDist > 15;

    // ── Boostback burn (SpaceX-style) ──────────────────────────
    // When booster is high AND far from target, fire the main engine with
    // lateral component to cancel horizontal velocity and start the return
    // trajectory. Real Super Heavy does this just after stage separation —
    // 6 engines burn for ~50s to flip horizontal velocity from prograde to
    // retrograde, then coasts back over the launch site.
    //
    // Without this, the eta-based RCS guidance below caps lateral velocity
    // at ~20 m/s, so a booster 1km downrange takes 50+ seconds to drift
    // back — by which time it's too low and flies in horizontally.
    if (b.pos.y > 600 && horizDist > 80) {
      const tx = dxT / horizDist;
      const tz = dzT / horizDist;
      // Target lateral velocity that closes the gap in ~6s (capped for safety)
      const desiredLatSpeed = Math.min(120, horizDist / 6);
      const reqVx = tx * desiredLatSpeed;
      const reqVz = tz * desiredLatSpeed;
      const errX = reqVx - b.vel.x;
      const errZ = reqVz - b.vel.z;
      const errMag = Math.hypot(errX, errZ);
      if (errMag > 0.5) {
        // Main-engine class thrust (3-6 Raptors lateral component)
        // Use up to engine thrust accel (~32 m/s²), scaled by error magnitude.
        const thrust = Math.min(32, errMag * 4);
        const scale = thrust / errMag;
        b.vel.x += errX * scale * dt;
        b.vel.z += errZ * scale * dt;
      }
    }

    if (needsRepositioning) {
      // ETA: time available to reach target. If falling fast, use altitude-based.
      // If hovering or moving slowly, use a fixed ~3s plan so RCS doesn't request
      // insane velocity (which would just clip to maxRcs and overshoot).
      const altRemaining = Math.max(1, b.pos.y - 92);
      const eta =
        b.vel.y < -3
          ? altRemaining / Math.abs(b.vel.y)
          : Math.max(2, horizDist / 18); // assume ~18 m/s lateral cruise

      // Velocity needed to arrive at (towerX, towerZ) over ETA — capped at 20 m/s
      // lateral speed so the booster doesn't whip around
      const reqVxRaw = dxT / eta;
      const reqVzRaw = dzT / eta;
      const reqMag = Math.hypot(reqVxRaw, reqVzRaw);
      const reqCap = 20;
      const reqScale = reqMag > reqCap ? reqCap / reqMag : 1;
      const reqVx = reqVxRaw * reqScale;
      const reqVz = reqVzRaw * reqScale;

      const errX = reqVx - b.vel.x;
      const errZ = reqVz - b.vel.z;
      const errMag = Math.hypot(errX, errZ);
      const maxRcs = GUIDANCE_ACCEL * 3.5; // ~16 m/s² lateral authority
      if (errMag > 0.05) {
        const scale = Math.min(maxRcs, errMag / 0.5) / errMag;
        b.vel.x += errX * scale * dt;
        b.vel.z += errZ * scale * dt;
        b.rcsX = errX * scale;
        b.rcsZ = errZ * scale;
      } else {
        b.rcsX = 0;
        b.rcsZ = 0;
      }
    } else {
      // Aligned + low altitude — aggressive damping for clean catch (no oscillation)
      const damping = Math.max(0, 1 - 6.0 * dt);
      const beforeVx = b.vel.x;
      const beforeVz = b.vel.z;
      b.vel.x *= damping;
      b.vel.z *= damping;
      b.rcsX = (b.vel.x - beforeVx) / Math.max(dt, 0.001);
      b.rcsZ = (b.vel.z - beforeVz) / Math.max(dt, 0.001);
    }
  } else {
    b.rcsX = 0;
    b.rcsZ = 0;
  }

  // ── Suicide burn landing (realistic retrograde) ─────────────
  // Physics:
  //   To bring vy → 0 over remaining altitude Δh, required deceleration:
  //     a_req = vy² / (2·Δh)
  //   Engine provides ENGINE_BURN_ACCEL m/s² upward (already net of nothing).
  //   Effective net deceleration of falling = engine_thrust − gravity.
  //   Fire engine when free-fall alone won't stop us in time.
  //
  // Above ENGINE_IGNITION_ALT (~1.2km): pure free fall, drag picks up terminal velocity.
  // Below that: evaluate suicide burn every tick, modulate thrust.
  // In hover band (88-95m): maintain ~0 m/s for catch window.
  // Below 88m: catch missed, free fall to ground.
  // ── Real-world suicide burn ignition logic (Hoverslam) ──
  //
  // Engine ignites ONLY when free-fall can no longer be arrested by max thrust
  // alone (the "point of no return" for a soft landing). Before that altitude
  // it's optimal NOT to fire — burning earlier wastes fuel and induces hover.
  //
  // Physics:
  //   max net upward decel = ENGINE_BURN_ACCEL − g
  //   distance to stop from current fall speed: v² / (2 · max_net_decel)
  //   If remaining altitude < that distance, we MUST fire now.
  //
  // Real SpaceX Super Heavy fires its landing engines at ~1km AGL while falling
  // at ~250 m/s — matching this calculation exactly.
  let enginesOn = false;
  if (returning) {
    const distToTower = Math.hypot(b.pos.x - towerX, b.pos.z - towerZ);
    const isFarFromTarget = distToTower > 30;

    // ── Repositioning mode ──
    // When the booster is far from the catch target at low/mid altitude,
    // the engine fires to MAINTAIN (or gently climb to) a safe altitude,
    // giving the lateral RCS time to bring the booster back over the tower.
    // Real SpaceX equivalent: a soft "hover-translate" before final approach.
    if (
      isFarFromTarget &&
      b.pos.y > 30 &&
      b.pos.y < 200 &&
      b.vel.y < 3
    ) {
      // Counter gravity + slight climb. Caps at ~3 m/s upward.
      const thrust = b.vel.y < 0 ? ENGINE_BURN_ACCEL * 0.85 : 11.5;
      b.vel.y += thrust * dt;
      enginesOn = true;
    } else if (b.vel.y < 1) {
      // ── Normal suicide burn / hover-band logic (close to target) ──
      const altAboveTarget = b.pos.y - CATCH_TARGET_ALT;
      const fallSpeed = Math.abs(Math.min(0, b.vel.y));

      if (b.pos.y > 95 && altAboveTarget > 0.5) {
        const maxNetDecel = ENGINE_BURN_ACCEL - 9.81;
        const ignitionDistance =
          maxNetDecel > 0 ? (fallSpeed * fallSpeed) / (2 * maxNetDecel) : Infinity;
        if (altAboveTarget < ignitionDistance * 1.1) {
          const requiredNetDecel =
            (fallSpeed * fallSpeed) / (2 * altAboveTarget);
          const requiredThrust = requiredNetDecel + 9.81;
          const thrust = Math.min(ENGINE_BURN_ACCEL, requiredThrust);
          b.vel.y += thrust * dt;
          enginesOn = true;
        }
      } else if (b.pos.y > 88 && b.pos.y <= 95) {
        // Hover band — maintain altitude for catch window (only when aligned)
        if (!isFarFromTarget) {
          if (b.vel.y < -0.5) {
            b.vel.y += ENGINE_BURN_ACCEL * dt;
            enginesOn = true;
          } else if (b.vel.y < 0.5) {
            b.vel.y += 9.81 * dt;
            enginesOn = true;
          }
        }
      }
    }
  }
  b.status = enginesOn ? "burning" : "falling";

  // ── Tilt toward upright (gentle) ──────────────────────
  const tiltDamping = 1 - 0.4 * dt;
  b.rotation *= tiltDamping;

  // ── Integrate position ─────────────────────────────────
  b.pos.x += b.vel.x * dt;
  b.pos.y += b.vel.y * dt;
  b.pos.z += b.vel.z * dt;

  // (towerX/towerZ unused for now but reserved for guidance/tilt logic)
  void towerX;
  void towerZ;
}

/**
 * Strict catch evaluation. The booster must be within a small box centered on
 * the actual arm tip world position. The arm tip is:
 *   towerX + cos(armRotation) * ARM_REACH
 *   armHeightMin + armHeight * (armHeightMax - armHeightMin)
 *   towerZ + sin(armRotation) * ARM_REACH
 */
export function evaluateCatch(
  b: BoosterState,
  armRotation: number,
  armHeightNormalized: number,
  armOpenness: number,
  towerX: number,
  towerZ: number,
): { caught: boolean; perfect: boolean; reason: string } {
  const armTipX = towerX + Math.cos(armRotation) * ARM_REACH;
  const armTipZ = towerZ + Math.sin(armRotation) * ARM_REACH;
  const armTipY =
    ARM_HEIGHT_MIN + armHeightNormalized * (ARM_HEIGHT_MAX - ARM_HEIGHT_MIN);

  const dxXZ = Math.hypot(b.pos.x - armTipX, b.pos.z - armTipZ);
  const dy = Math.abs(b.pos.y - armTipY);

  const velMag = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
  const tiltDeg = (Math.abs(b.rotation) * 180) / Math.PI;

  if (dxXZ > CATCH_POSITION_TOLERANCE)
    return { caught: false, perfect: false, reason: `xz=${dxXZ.toFixed(1)}` };
  if (dy > CATCH_HEIGHT_TOLERANCE)
    return { caught: false, perfect: false, reason: `dy=${dy.toFixed(1)}` };
  if (velMag > CATCH_VELOCITY_MAX)
    return { caught: false, perfect: false, reason: `vel=${velMag.toFixed(1)}` };
  if (tiltDeg > CATCH_TILT_MAX_DEG)
    return { caught: false, perfect: false, reason: `tilt=${tiltDeg.toFixed(0)}°` };
  if (armOpenness > CATCH_ARM_OPENNESS_MAX)
    return { caught: false, perfect: false, reason: `open=${armOpenness.toFixed(2)}` };

  const perfect =
    dxXZ < CATCH_POSITION_TOLERANCE * 0.4 &&
    dy < CATCH_HEIGHT_TOLERANCE * 0.4 &&
    velMag < CATCH_VELOCITY_MAX * 0.5;

  return { caught: true, perfect, reason: "ok" };
}
