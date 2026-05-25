import {
  PHASE_LAUNCH,
  PHASE_ASCEND_MIN,
  PHASE_ASCEND_MAX,
  PHASE_RETURN_TIMEOUT,
  PHASE_RESULT,
  RETURN_SPAWN_OFFSET,
  TOWER_RING_RADIUS,
  OLM_OFFSET,
  OLM_HEIGHT,
  SCORE_PERFECT_CATCH,
  SCORE_GOOD_CATCH,
  SCORE_STREAK_BONUS,
  PILOT_PITCH_RATE,
  PILOT_YAW_RATE,
  PILOT_ROLL_RATE,
  PILOT_MAX_PITCH,
  PILOT_MAX_YAW,
  ASCENT_MIN_THROTTLE,
  ASCENT_TWR_INITIAL,
  ASCENT_TWR_FINAL,
  MAX_BURN_TIME,
  MAX_ACCEL_G,
  MAX_Q_ALT_MIN,
  MAX_Q_ALT_MAX,
  MAX_Q_THROTTLE_LIMIT,
  RETROGRADE_THRUST_MAX,
  ASCEND_AUTO_RETURN_VY,
  DRAG_COEF_VERTICAL,
  AIR_DRAG,
  ARM_REACH,
  ARM_HEIGHT_MIN,
  ARM_HEIGHT_MAX,
  BOOSTER_RADIUS,
  BOOSTER_HEIGHT,
  TOWER_BASE,
  TOWER_HEIGHT,
  OLM_RADIUS,
  airDensityRatio,
} from "@hoverslam/shared";
import type { GamePhase } from "@hoverslam/shared";
import {
  BoosterState,
  type GameStateSchema,
  type PlayerState,
} from "../schema/GameState.js";
import { Wind } from "./wind.js";
import { stepBooster, evaluateCatch } from "./booster-physics.js";

type CatchAttempt = {
  sessionId: string;
  armRotation: number;
  armHeight: number;
  armOpenness: number;
};

export class RoundSim {
  private phaseTime = 0;
  private wind = new Wind();
  private roundCount = 0;
  private pendingCatchAttempts: CatchAttempt[] = [];
  private boosterFinalized = new Set<string>();
  private returnRequested = new Set<string>(); // player wants to begin descent

  constructor(public state: GameStateSchema) {}

  queueCatchAttempt(attempt: CatchAttempt): void {
    this.pendingCatchAttempts.push(attempt);
  }

  requestReturnFor(sessionId: string): void {
    this.returnRequested.add(sessionId);
  }

  tick(dt: number): void {
    this.phaseTime += dt;
    this.wind.update(dt);
    this.state.wind.speed = this.wind.speed;
    this.state.wind.direction = this.wind.direction;

    const phase = this.state.phase as GamePhase;
    switch (phase) {
      case "waiting":
        this.handleWaiting();
        break;
      case "launching":
        this.handleLaunching(dt);
        break;
      case "ascending":
        this.handleAscending(dt);
        break;
      case "returning":
        this.handleReturning(dt);
        break;
      case "result":
        this.handleResult();
        break;
    }

    this.state.roundTimeLeft = Math.max(0, this.phaseDuration() - this.phaseTime);
    this.pendingCatchAttempts.length = 0;
  }

  // ─── tower placement ─────────────────────────────────────────
  assignTowerPosition(player: PlayerState, takenIndices: Set<number>): void {
    const maxSlots = 8;
    let idx = 0;
    while (idx < maxSlots && takenIndices.has(idx)) idx++;
    takenIndices.add(idx);
    player.towerIndex = idx;
    const angle = (idx / maxSlots) * Math.PI * 2;
    player.towerX = Math.cos(angle) * TOWER_RING_RADIUS;
    player.towerZ = Math.sin(angle) * TOWER_RING_RADIUS;
    player.towerAngle = angle;
    // Alternate ground / sea sites by index
    player.launchSite = idx % 2 === 0 ? "ground" : "sea";
  }

  /** OLM (launch mount) world position for a given player. */
  private olmPos(player: PlayerState): { x: number; z: number } {
    return {
      x: player.towerX + Math.cos(player.towerAngle) * OLM_OFFSET,
      z: player.towerZ + Math.sin(player.towerAngle) * OLM_OFFSET,
    };
  }

  // ─── phase transitions ──────────────────────────────────────
  private setPhase(phase: GamePhase): void {
    this.state.phase = phase;
    this.phaseTime = 0;
  }

  private phaseDuration(): number {
    switch (this.state.phase as GamePhase) {
      case "launching":
        return PHASE_LAUNCH;
      case "ascending":
        return PHASE_ASCEND_MAX;
      case "returning":
        return PHASE_RETURN_TIMEOUT;
      case "result":
        return PHASE_RESULT;
      default:
        return 0;
    }
  }

  // ─── handlers ──────────────────────────────────────────────
  private handleWaiting(): void {
    if (this.state.players.size > 0) {
      this.startRound();
    }
  }

  private startRound(): void {
    this.roundCount++;
    this.state.roundNumber = this.roundCount;
    this.state.boosters.clear();
    this.boosterFinalized.clear();
    this.returnRequested.clear();

    for (const [sid, player] of this.state.players) {
      player.apogee = 0;
      player.pitch = 0;
      player.yaw = 0;
      player.roll = 0;
      player.throttle = 1;
      const olm = this.olmPos(player);
      const b = new BoosterState();
      b.ownerId = sid;
      b.pos.x = olm.x;
      b.pos.y = OLM_HEIGHT + 0.1;
      b.pos.z = olm.z;
      b.vel.x = 0;
      b.vel.y = 0;
      b.vel.z = 0;
      b.rotation = 0;
      b.rotPitch = 0;
      b.rotYaw = 0;
      b.rotRoll = 0;
      b.fuel = 1;
      b.burnElapsed = 0;
      b.separated = 0;
      b.status = "launching";
      this.state.boosters.set(sid, b);
    }

    this.setPhase("launching");
  }

  private handleLaunching(dt: number): void {
    // Booster sits on pad with engines ignition. Slight rumble.
    for (const b of this.state.boosters.values()) {
      b.status = "ignition";
    }
    if (this.phaseTime >= PHASE_LAUNCH) {
      this.setPhase("ascending");
    }
  }

  private handleAscending(dt: number): void {
    for (const [sid, b] of this.state.boosters) {
      const player = this.state.players.get(sid);
      if (!player) continue;

      // ── Server-side autopilot override (when player.autoFlag === 1) ──
      // Real Super Heavy: engine gimbals correct attitude continuously, not
      // instantly. We use a rate-limited P-controller toward vertical instead
      // of snapping rotPitch/rotYaw to 0, so engaging autopilot mid-flight
      // (with an off-vertical attitude) eases the rocket back over ~1-2s.
      if (player.autoFlag === 1) {
        if (b.pos.y > 500) {
          player.throttle = 0;
        } else {
          player.throttle = 1;
        }
        player.pitch = 0;
        player.yaw = 0;
        player.roll = 0;

        // Gimbal-rate-limited correction (≈ 30°/s ceiling, P-gain 2.0)
        const MAX_CORRECTION_RATE = 0.52; // rad/s ≈ 30°/s
        const GAIN = 2.0;
        const correct = (cur: number) => {
          const desired = -cur * GAIN;
          const step = Math.max(-MAX_CORRECTION_RATE, Math.min(MAX_CORRECTION_RATE, desired)) * dt;
          // Don't overshoot zero
          if (Math.abs(step) >= Math.abs(cur)) return 0;
          return cur + step;
        };
        b.rotPitch = correct(b.rotPitch);
        b.rotYaw = correct(b.rotYaw);

        if (this.phaseTime >= PHASE_ASCEND_MIN && (b.pos.y > 2000 || b.vel.y < 1)) {
          this.returnRequested.add(sid);
        }
      }

      // ── Integrate pilot inputs into accumulated attitude ──
      b.rotPitch += player.pitch * PILOT_PITCH_RATE * dt;
      b.rotYaw += player.yaw * PILOT_YAW_RATE * dt;
      b.rotRoll += player.roll * PILOT_ROLL_RATE * dt;
      // Clamp pitch/yaw (rocket can't flip), roll is free
      if (b.rotPitch > PILOT_MAX_PITCH) b.rotPitch = PILOT_MAX_PITCH;
      else if (b.rotPitch < -PILOT_MAX_PITCH) b.rotPitch = -PILOT_MAX_PITCH;
      if (b.rotYaw > PILOT_MAX_YAW) b.rotYaw = PILOT_MAX_YAW;
      else if (b.rotYaw < -PILOT_MAX_YAW) b.rotYaw = -PILOT_MAX_YAW;
      // Wrap roll
      while (b.rotRoll > Math.PI) b.rotRoll -= Math.PI * 2;
      while (b.rotRoll < -Math.PI) b.rotRoll += Math.PI * 2;

      // ── Realistic thrust model ───────────────────────────
      // TWR increases linearly as fuel is consumed (constant thrust, decreasing mass)
      // Real Super Heavy: TWR 1.5 → 3.5 over 155s. Game-tuned: 1.8 → 4.0 over 90s.
      const fuelFraction = b.fuel; // 1.0 = full, 0 = MECO
      const currentTWR =
        ASCENT_TWR_INITIAL +
        (1 - fuelFraction) * (ASCENT_TWR_FINAL - ASCENT_TWR_INITIAL);

      // Max-Q region: auto-throttle to 70% through dense-atmosphere passage
      // (real SpaceX does this around 10-12 km to limit dynamic pressure)
      let throttleCap = 1.0;
      if (b.pos.y >= MAX_Q_ALT_MIN && b.pos.y <= MAX_Q_ALT_MAX) {
        throttleCap = MAX_Q_THROTTLE_LIMIT;
      }
      // MECO: when fuel exhausted, engines off
      if (b.fuel <= 0) {
        throttleCap = 0;
      }

      // ── Throttle (0 = engine off; otherwise min 40% to avoid sputter) ──
      const requestedThrottle = Math.max(0, Math.min(throttleCap, player.throttle));
      const throttle =
        requestedThrottle < 0.05
          ? 0
          : Math.max(ASCENT_MIN_THROTTLE * (throttleCap > 0 ? 1 : 0), requestedThrottle);

      // Raw thrust acceleration = TWR × g × throttle
      const rawThrust = currentTWR * 9.81 * throttle;
      // Cap at 4g per real-rocket envelope (rocket would auto-throttle to maintain this)
      const effectiveThrust = Math.min(rawThrust, MAX_ACCEL_G * 9.81);

      // Burn fuel proportional to thrust commanded
      if (throttle > 0.05 && b.fuel > 0) {
        b.burnElapsed += dt * throttle;
        b.fuel = Math.max(0, 1 - b.burnElapsed / MAX_BURN_TIME);
      }

      // Stage separation at MECO (real Super Heavy: T+~155s, ~70km, ~1500 m/s)
      // In our game: at fuel depletion (MECO) OR when reaching 1500m altitude
      // whichever comes first. Starship visually separates and flies off.
      if (b.separated === 0 && (b.fuel <= 0 || b.pos.y > 1500)) {
        b.separated = 1;
      }

      // ── Thrust direction: rotate (0,1,0) by pitch (X) then yaw (Z) ──
      const cp = Math.cos(b.rotPitch);
      const sp = Math.sin(b.rotPitch);
      const cy = Math.cos(b.rotYaw);
      const sy = Math.sin(b.rotYaw);
      const thrustX = -cp * sy;
      const thrustY = cp * cy;
      const thrustZ = sp;

      // ── Apply thrust + gravity ──
      b.vel.x += thrustX * effectiveThrust * dt;
      b.vel.y += thrustY * effectiveThrust * dt - 9.81 * dt;
      b.vel.z += thrustZ * effectiveThrust * dt;

      // ── Atmosphere-scaled drag (zero in space) ─────────
      const density = airDensityRatio(b.pos.y);
      if (density > 0) {
        // Horizontal linear drag
        const k = 1 - AIR_DRAG * dt * density;
        b.vel.x *= k;
        b.vel.z *= k;
        // Vertical quadratic drag
        if (b.vel.y !== 0) {
          const vyAbs = Math.abs(b.vel.y);
          const dragAccel = DRAG_COEF_VERTICAL * vyAbs * vyAbs * density;
          const dragDelta = Math.sign(b.vel.y) * dragAccel * dt;
          if (Math.abs(dragDelta) > vyAbs) b.vel.y = 0;
          else b.vel.y -= dragDelta;
        }
      }

      // Integrate position
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
      b.pos.z += b.vel.z * dt;

      // Legacy rotation field (used elsewhere) = yaw
      b.rotation = b.rotYaw;

      if (b.pos.y > player.apogee) player.apogee = b.pos.y;
      b.status = "ascending";
    }
    // ── End-of-ascent conditions ──
    //   (a) all live players already past peak (vy < threshold) — natural transition
    //   (b) earliest manual-return window passed AND any player triggered return
    //   (c) safety: hour-long timeout (effectively unlimited)
    const allRequested =
      this.state.players.size > 0 &&
      this.returnRequested.size >= this.state.players.size;
    const anyRequested = this.returnRequested.size > 0;
    const canManual = this.phaseTime >= PHASE_ASCEND_MIN;

    // Natural transition: if EVERY active booster is past peak (vy < threshold), move to returning
    let allPastPeak = this.state.boosters.size > 0;
    for (const b of this.state.boosters.values()) {
      if (b.vel.y >= ASCEND_AUTO_RETURN_VY) {
        allPastPeak = false;
        break;
      }
    }

    if (
      this.phaseTime >= PHASE_ASCEND_MAX ||
      allRequested ||
      (canManual && anyRequested) ||
      (canManual && allPastPeak)
    ) {
      // No teleport — booster begins descent from wherever it currently is.
      // Reset pilot inputs so they don't keep tilting the descent.
      for (const [sid, b] of this.state.boosters) {
        const player = this.state.players.get(sid);
        if (player) {
          player.pitch = 0;
          player.yaw = 0;
          player.roll = 0;
        }
        b.rotPitch = 0;
        b.rotYaw = 0;
        // keep rotRoll for visual continuity
        b.status = "falling";
      }
      this.returnRequested.clear();
      this.setPhase("returning");
    }
  }

  private handleReturning(dt: number): void {
    const windX = this.wind.forceX();
    const windZ = this.wind.forceZ();

    // Step physics for every booster (guidance target = OLM, not tower)
    for (const [sid, b] of this.state.boosters) {
      if (this.boosterFinalized.has(sid)) continue;
      const player = this.state.players.get(sid);
      if (!player) continue;
      const olm = this.olmPos(player);
      stepBooster(b, dt, windX, windZ, olm.x, olm.z, true);

      // Player-commanded retrograde thrust during descent (manual mode only).
      // Physically modeled: 3 inner Raptors (~6.8 MN) on ~250t dry mass = ~27 m/s²
      // raw thrust at max throttle. Game uses RETROGRADE_THRUST_MAX (30) as ceiling.
      if (player.autoFlag === 0 && player.throttle > 0.05) {
        const playerThrust = player.throttle * RETROGRADE_THRUST_MAX;
        b.vel.y += playerThrust * dt;
        if (b.status !== "burning") b.status = "burning";
      }

      // ── Arm collision detection (per-tick auto-catch + RUD) ──
      // Real Mechazilla: if booster enters the arm volume with wrong attitude
      // or velocity, it crashes — Rapid Unscheduled Disassembly (RUD).
      // We detect collision using the booster body cylinder vs. arm tip point:
      //   lateral distance < BOOSTER_RADIUS + 2m (arm thickness)
      //   vertical distance from catch pin (upper ~25% of booster) < 8m
      const armRotation = player.armRotation;
      const armHeight = player.armHeight;
      const armOpenness = player.armOpenness;
      const armTipX = player.towerX + Math.cos(armRotation) * ARM_REACH;
      const armTipZ = player.towerZ + Math.sin(armRotation) * ARM_REACH;
      const armTipY =
        ARM_HEIGHT_MIN + armHeight * (ARM_HEIGHT_MAX - ARM_HEIGHT_MIN);
      // Catch pin is at the upper third of the booster (where Mechazilla grips)
      const catchPinY = b.pos.y + BOOSTER_HEIGHT * 0.25;
      const lateralDist = Math.hypot(b.pos.x - armTipX, b.pos.z - armTipZ);
      const verticalDist = Math.abs(catchPinY - armTipY);

      const COLLISION_LATERAL = BOOSTER_RADIUS + 2; // ~6.5m
      const COLLISION_VERTICAL = 8;                  // m

      if (
        lateralDist < COLLISION_LATERAL &&
        verticalDist < COLLISION_VERTICAL
      ) {
        // Booster is in the arm volume. Evaluate catch first.
        const res = evaluateCatch(
          b,
          armRotation,
          armHeight,
          armOpenness,
          player.towerX,
          player.towerZ,
        );
        if (res.caught) {
          this.finalizeBooster(
            sid,
            res.perfect ? "perfect" : "good",
            res.perfect,
          );
        } else if (armOpenness < 0.5) {
          // Arms are closing on the booster but not catchable — RUD
          // (open arms harmlessly allow the booster to pass through)
          console.log(
            `[RUD] sid=${sid.slice(0, 4)} reason=${res.reason} ` +
              `lat=${lateralDist.toFixed(1)} vert=${verticalDist.toFixed(1)} ` +
              `vel=${Math.hypot(b.vel.x, b.vel.y, b.vel.z).toFixed(1)} ` +
              `armOpen=${armOpenness.toFixed(2)}`,
          );
          this.finalizeBooster(sid, "explosion", false);
        }
      }

      // ── Tower body collision (Mechazilla central pillar) ──
      // Tower base is ~25m square (12.5m radius equivalent), 145m tall.
      // If booster body intersects the tower volume, it's a structural strike.
      // Arms reach 25m out, so legitimate catch position (25m from tower center)
      // is well outside the collision radius (~17m).
      const towerLateralDist = Math.hypot(
        b.pos.x - player.towerX,
        b.pos.z - player.towerZ,
      );
      const TOWER_COLLISION_RADIUS = TOWER_BASE / 2 + BOOSTER_RADIUS; // ~17m
      if (
        !this.boosterFinalized.has(sid) &&
        towerLateralDist < TOWER_COLLISION_RADIUS &&
        b.pos.y > 5 &&
        b.pos.y < TOWER_HEIGHT
      ) {
        console.log(
          `[RUD] tower strike — sid=${sid.slice(0, 4)} ` +
            `latDist=${towerLateralDist.toFixed(1)} y=${b.pos.y.toFixed(0)}`,
        );
        this.finalizeBooster(sid, "explosion", false);
      }

      // ── OLM (launch pad) collision ──
      // OLM is a hexagonal table 12m radius, 12m tall, offset 25m from tower.
      // If booster crashes onto OLM during return, it's a hard impact.
      const olmX = player.towerX + Math.cos(player.towerAngle) * OLM_OFFSET;
      const olmZ = player.towerZ + Math.sin(player.towerAngle) * OLM_OFFSET;
      const olmLateralDist = Math.hypot(b.pos.x - olmX, b.pos.z - olmZ);
      if (
        !this.boosterFinalized.has(sid) &&
        olmLateralDist < OLM_RADIUS + BOOSTER_RADIUS &&
        b.pos.y > 5 &&
        b.pos.y < 18 // OLM_HEIGHT + a bit
      ) {
        console.log(
          `[RUD] OLM strike — sid=${sid.slice(0, 4)} ` +
            `latDist=${olmLateralDist.toFixed(1)} y=${b.pos.y.toFixed(0)}`,
        );
        this.finalizeBooster(sid, "explosion", false);
      }

      // Ground crash
      if (b.pos.y < 1 && !this.boosterFinalized.has(sid)) {
        this.finalizeBooster(sid, "explosion", false);
      }
    }

    // Process catch attempts
    for (const attempt of this.pendingCatchAttempts) {
      const b = this.state.boosters.get(attempt.sessionId);
      const player = this.state.players.get(attempt.sessionId);
      if (!b || !player) continue;
      if (this.boosterFinalized.has(attempt.sessionId)) continue;
      const res = evaluateCatch(
        b,
        attempt.armRotation,
        attempt.armHeight,
        attempt.armOpenness,
        player.towerX,
        player.towerZ,
      );
      console.log(
        `[catch] sid=${attempt.sessionId.slice(0, 4)} bY=${b.pos.y.toFixed(1)} ` +
          `armY=${(20 + attempt.armHeight * 110).toFixed(1)} ` +
          `armRot=${(attempt.armRotation * 180 / Math.PI).toFixed(0)}° ` +
          `armOpen=${attempt.armOpenness.toFixed(2)} → ${res.reason} ${res.caught ? "✓" : "✗"}`,
      );
      if (res.caught) {
        this.finalizeBooster(
          attempt.sessionId,
          res.perfect ? "perfect" : "good",
          res.perfect,
        );
      }
    }

    // All boosters resolved? End round early.
    if (this.allBoostersResolved()) {
      this.setPhase("result");
      return;
    }

    // Timeout: anything left explodes
    if (this.phaseTime >= PHASE_RETURN_TIMEOUT) {
      for (const sid of this.state.boosters.keys()) {
        if (!this.boosterFinalized.has(sid)) {
          this.finalizeBooster(sid, "timeout", false);
        }
      }
      this.setPhase("result");
    }
  }

  private handleResult(): void {
    if (this.phaseTime >= PHASE_RESULT) {
      if (this.state.players.size > 0) {
        this.startRound();
      } else {
        this.setPhase("waiting");
      }
    }
  }

  private allBoostersResolved(): boolean {
    return this.boosterFinalized.size >= this.state.boosters.size;
  }

  private finalizeBooster(
    sid: string,
    outcome: "perfect" | "good" | "explosion" | "timeout",
    perfect: boolean,
  ): void {
    if (this.boosterFinalized.has(sid)) return;
    this.boosterFinalized.add(sid);
    const b = this.state.boosters.get(sid);
    const player = this.state.players.get(sid);
    if (!b || !player) return;

    b.status = outcome;
    b.lastResult = outcome;

    if (outcome === "perfect" || outcome === "good") {
      const base = perfect ? SCORE_PERFECT_CATCH : SCORE_GOOD_CATCH;
      player.streak += 1;
      const streakBonus = (player.streak - 1) * SCORE_STREAK_BONUS;
      const gained = base + streakBonus;
      player.score += gained;
      player.lastScoreGained = gained;
      player.totalCatches += 1;
      if (perfect) player.totalPerfect += 1;
    } else {
      player.streak = 0;
      player.lastScoreGained = 0;
    }
  }
}
