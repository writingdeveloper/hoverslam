import * as THREE from "three";
import { BOOSTER_HEIGHT, BOOSTER_RADIUS } from "@hoverslam/shared";

export type BoosterHandle = {
  group: THREE.Group;
  setEnginesOn(on: boolean): void;
  setGridFinDeploy(t: number): void;
  /** Show/hide the Starship stacked on top (true during launch/ascend). */
  setStarshipStacked(stacked: boolean): void;
  /** Cold-gas RCS thruster firing — accel components in world frame. */
  setRcsFiring(accelX: number, accelZ: number): void;
  /** Per-frame update (for particle animation). */
  update(dt: number): void;
};

const STARSHIP_HEIGHT = 50;

export function createBooster(): BoosterHandle {
  const group = new THREE.Group();

  // ── Materials ─────────────────────────────────────────────────
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xcacfd6,
    metalness: 0.55,
    roughness: 0.38,
  });
  const bodyDark = new THREE.MeshStandardMaterial({
    color: 0xa8aeb5,
    metalness: 0.55,
    roughness: 0.42,
  });
  const sootMat = new THREE.MeshStandardMaterial({
    color: 0x18181c,
    roughness: 0.96,
    metalness: 0.1,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x707880,
    metalness: 0.7,
    roughness: 0.35,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e44,
    metalness: 0.6,
    roughness: 0.5,
  });

  // ── Super Heavy Booster ──────────────────────────────────────
  const sootHeight = BOOSTER_HEIGHT * 0.28;
  const silverHeight = BOOSTER_HEIGHT - sootHeight;

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(
      BOOSTER_RADIUS,
      BOOSTER_RADIUS,
      silverHeight,
      32,
      1,
    ),
    bodyMat,
  );
  upper.position.y = sootHeight + silverHeight / 2;
  upper.castShadow = true;
  group.add(upper);

  // Body panels (alternating darker bands for visual texture)
  for (let i = 0; i < 5; i++) {
    const y = sootHeight + (i / 5) * silverHeight + silverHeight * 0.05;
    const panel = new THREE.Mesh(
      new THREE.CylinderGeometry(
        BOOSTER_RADIUS + 0.02,
        BOOSTER_RADIUS + 0.02,
        silverHeight / 12,
        32,
        1,
        true,
      ),
      bodyDark,
    );
    panel.position.y = y;
    group.add(panel);
  }

  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(
      BOOSTER_RADIUS,
      BOOSTER_RADIUS,
      sootHeight,
      32,
      1,
    ),
    sootMat,
  );
  lower.position.y = sootHeight / 2;
  lower.castShadow = true;
  group.add(lower);

  // Ring bands at 3 heights (visual welding lines)
  for (const ringY of [
    sootHeight - 0.1,
    BOOSTER_HEIGHT * 0.5,
    BOOSTER_HEIGHT * 0.75,
  ]) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(
        BOOSTER_RADIUS + 0.05,
        BOOSTER_RADIUS + 0.05,
        0.5,
        32,
      ),
      accentMat,
    );
    ring.position.y = ringY;
    group.add(ring);
  }

  // ── Cable trays (2 vertical bundles running down booster) ────
  for (const angle of [Math.PI / 6, -Math.PI / 6 + Math.PI]) {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, BOOSTER_HEIGHT * 0.85, 0.5),
      cableMat,
    );
    tray.position.set(
      Math.cos(angle) * (BOOSTER_RADIUS + 0.05),
      BOOSTER_HEIGHT * 0.45,
      Math.sin(angle) * (BOOSTER_RADIUS + 0.05),
    );
    group.add(tray);

    // Bracket marks every ~6m
    for (let h = 5; h < BOOSTER_HEIGHT - 5; h += 6) {
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.5, 0.9),
        accentMat,
      );
      bracket.position.set(
        Math.cos(angle) * (BOOSTER_RADIUS + 0.08),
        h,
        Math.sin(angle) * (BOOSTER_RADIUS + 0.08),
      );
      group.add(bracket);
    }
  }

  // ── Quick disconnect port (visible plate on side) ────────────
  const qdPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 4, 5),
    accentMat,
  );
  qdPlate.position.set(BOOSTER_RADIUS + 0.15, BOOSTER_HEIGHT * 0.55, 0);
  group.add(qdPlate);

  // SpaceX-style "X" marking (simple white box)
  const logoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), logoMat);
  logo.position.set(BOOSTER_RADIUS + 0.06, BOOSTER_HEIGHT * 0.4, 0);
  logo.rotation.y = Math.PI / 2;
  group.add(logo);

  const logoText = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.6), logoMat);
  logoText.position.set(BOOSTER_RADIUS + 0.06, BOOSTER_HEIGHT * 0.4 - 2.5, 0);
  logoText.rotation.y = Math.PI / 2;
  group.add(logoText);

  // ── Hot stage ring at top ─────────────────────────────────────
  const hotStage = new THREE.Mesh(
    new THREE.CylinderGeometry(
      BOOSTER_RADIUS,
      BOOSTER_RADIUS - 0.3,
      2.5,
      32,
      1,
      true,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x808a92,
      metalness: 0.6,
      roughness: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  hotStage.position.y = BOOSTER_HEIGHT - 1.25;
  group.add(hotStage);

  // ── 33 Raptor engines at base ────────────────────────────────
  const engineMat = new THREE.MeshStandardMaterial({
    color: 0x202028,
    metalness: 0.7,
    roughness: 0.5,
  });
  const enginePlateMat = new THREE.MeshStandardMaterial({
    color: 0x303038,
    metalness: 0.8,
    roughness: 0.3,
  });

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(BOOSTER_RADIUS - 0.1, BOOSTER_RADIUS - 0.1, 0.3, 32),
    enginePlateMat,
  );
  plate.position.y = -0.2;
  group.add(plate);

  const engineGeo = new THREE.ConeGeometry(0.55, 1.4, 12, 1, true);

  const addEngineRing = (count: number, radius: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const engine = new THREE.Mesh(engineGeo, engineMat);
      engine.position.set(
        Math.cos(angle) * radius,
        -1.0,
        Math.sin(angle) * radius,
      );
      engine.rotation.x = Math.PI;
      group.add(engine);
    }
  };

  addEngineRing(20, BOOSTER_RADIUS - 0.6);
  addEngineRing(10, BOOSTER_RADIUS - 2.0);
  addEngineRing(3, 0.75);

  const engineGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(BOOSTER_RADIUS - 0.2, BOOSTER_RADIUS + 1.0, 6, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffaa44,
      transparent: true,
      opacity: 0,
    }),
  );
  engineGlow.position.y = -4;
  group.add(engineGlow);

  // ── 4 grid fins (deployable) ─────────────────────────────────
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x60686f,
    metalness: 0.6,
    roughness: 0.45,
    flatShading: true,
  });
  const finFrameMat = new THREE.MeshStandardMaterial({
    color: 0x303840,
    metalness: 0.8,
    roughness: 0.3,
  });

  type FinAssembly = {
    pivot: THREE.Group;
    deployedRotZ: number;
    retractedRotZ: number;
  };
  const fins: FinAssembly[] = [];

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pivot = new THREE.Group();
    pivot.position.set(
      Math.cos(angle) * BOOSTER_RADIUS,
      BOOSTER_HEIGHT - 6,
      Math.sin(angle) * BOOSTER_RADIUS,
    );
    pivot.rotation.y = angle + Math.PI / 2;
    group.add(pivot);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 3.5), finMat);
    fin.position.x = 2.2;
    pivot.add(fin);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.5, 0.4),
      finFrameMat,
    );
    frame.position.set(2.2, 0, 1.75);
    pivot.add(frame);

    const frame2 = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.5, 0.4),
      finFrameMat,
    );
    frame2.position.set(2.2, 0, -1.75);
    pivot.add(frame2);

    fins.push({ pivot, deployedRotZ: 0, retractedRotZ: -Math.PI / 2 });
  }

  // ── Starship (stacked on top, hidden during return) ──────────
  const starship = createStarship();
  starship.position.y = BOOSTER_HEIGHT + 0.5;
  group.add(starship);

  // ── Ice/condensation flake particles (real SpaceX visual) ──────────────
  // Super Heavy's cryogenic tanks (LOX -183°C, LCH4 -162°C) freeze ambient
  // moisture into ice on the outside, which flakes off due to vibration and
  // aerodynamic forces during ascent.
  const ICE_FLAKE_COUNT = 80;
  const iceGeo = new THREE.BufferGeometry();
  const icePositions = new Float32Array(ICE_FLAKE_COUNT * 3);
  const iceLife = new Float32Array(ICE_FLAKE_COUNT);
  const iceVel = new Float32Array(ICE_FLAKE_COUNT * 3);
  // Initialize all flakes far away (dead)
  for (let i = 0; i < ICE_FLAKE_COUNT; i++) {
    icePositions[i * 3] = 99999;
    icePositions[i * 3 + 1] = 99999;
    icePositions[i * 3 + 2] = 99999;
  }
  iceGeo.setAttribute("position", new THREE.BufferAttribute(icePositions, 3));
  const iceMat = new THREE.PointsMaterial({
    color: 0xf0f8ff,
    size: 0.6,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const icePoints = new THREE.Points(iceGeo, iceMat);
  group.add(icePoints);
  let iceNextIdx = 0;
  let iceEmitAccum = 0;

  function spawnIceFlakes(count: number) {
    for (let n = 0; n < count; n++) {
      const i = iceNextIdx;
      iceNextIdx = (iceNextIdx + 1) % ICE_FLAKE_COUNT;
      // Random point on the booster cylinder surface
      const theta = Math.random() * Math.PI * 2;
      const y = Math.random() * BOOSTER_HEIGHT * 0.85;
      icePositions[i * 3] = Math.cos(theta) * (BOOSTER_RADIUS + 0.1);
      icePositions[i * 3 + 1] = y;
      icePositions[i * 3 + 2] = Math.sin(theta) * (BOOSTER_RADIUS + 0.1);
      // Velocity: outward + slight downward (relative wind)
      iceVel[i * 3] = Math.cos(theta) * (0.5 + Math.random());
      iceVel[i * 3 + 1] = -2 - Math.random() * 3; // streaming backward
      iceVel[i * 3 + 2] = Math.sin(theta) * (0.5 + Math.random());
      iceLife[i] = 0.8 + Math.random() * 0.6;
    }
  }

  // ── Cold-gas RCS thruster particle system ──────────────────
  // Real Super Heavy has small thrusters mid-body & near top for attitude
  // control. We model 4 cardinal-direction puffs that fire when guidance
  // applies lateral correction. Cloud appears on the side OPPOSITE to the
  // applied acceleration (Newton's 3rd law: thrust mass goes one way to
  // push booster the other).
  const RCS_PUFF_COUNT = 60;
  const rcsGeo = new THREE.BufferGeometry();
  const rcsPositions = new Float32Array(RCS_PUFF_COUNT * 3);
  const rcsLife = new Float32Array(RCS_PUFF_COUNT); // 0..1, fades out
  const rcsVel = new Float32Array(RCS_PUFF_COUNT * 3);
  rcsGeo.setAttribute("position", new THREE.BufferAttribute(rcsPositions, 3));
  const rcsMat = new THREE.PointsMaterial({
    color: 0xeef4ff,
    size: 1.6,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rcsPoints = new THREE.Points(rcsGeo, rcsMat);
  group.add(rcsPoints);
  let rcsNextIdx = 0;
  let pendingRcsAx = 0;
  let pendingRcsAz = 0;

  // Helper to spawn puffs at the OPPOSITE side of acceleration
  function spawnRcsPuff(accelX: number, accelZ: number, count: number) {
    const mag = Math.hypot(accelX, accelZ);
    if (mag < 0.01) return;
    // Direction OPPOSITE to acceleration (puff vents the other way)
    const dirX = -accelX / mag;
    const dirZ = -accelZ / mag;
    // Emit point on the booster surface in that direction, near top (RCS mid-body)
    const emitY = BOOSTER_HEIGHT * 0.78;
    const emitR = BOOSTER_RADIUS * 1.05;
    for (let n = 0; n < count; n++) {
      const i = rcsNextIdx;
      rcsNextIdx = (rcsNextIdx + 1) % RCS_PUFF_COUNT;
      // Slight spread around the emission direction
      const spread = (Math.random() - 0.5) * 0.4;
      const cs = Math.cos(spread);
      const sn = Math.sin(spread);
      const ex = dirX * cs - dirZ * sn;
      const ez = dirX * sn + dirZ * cs;
      rcsPositions[i * 3] = ex * emitR;
      rcsPositions[i * 3 + 1] = emitY + (Math.random() - 0.5) * 4;
      rcsPositions[i * 3 + 2] = ez * emitR;
      // Velocity outward + tiny vertical jitter
      const v = 4 + Math.random() * 6;
      rcsVel[i * 3] = ex * v;
      rcsVel[i * 3 + 1] = (Math.random() - 0.5) * 0.8;
      rcsVel[i * 3 + 2] = ez * v;
      rcsLife[i] = 1.0;
    }
  }

  let enginesOn = false;
  let finDeploy = 1;
  let stacked = true;

  return {
    group,
    setEnginesOn(on) {
      if (on === enginesOn) return;
      enginesOn = on;
      (engineGlow.material as THREE.MeshBasicMaterial).opacity = on ? 0.6 : 0;
    },
    setGridFinDeploy(t) {
      finDeploy = THREE.MathUtils.clamp(t, 0, 1);
      for (const f of fins) {
        f.pivot.rotation.z = THREE.MathUtils.lerp(
          f.retractedRotZ,
          f.deployedRotZ,
          finDeploy,
        );
      }
    },
    setStarshipStacked(s) {
      stacked = s;
      starship.visible = s;
    },
    setRcsFiring(accelX, accelZ) {
      pendingRcsAx = accelX;
      pendingRcsAz = accelZ;
    },
    update(dt) {
      // ── RCS puffs ──
      const accelMag = Math.hypot(pendingRcsAx, pendingRcsAz);
      if (accelMag > 0.5) {
        const count = Math.min(6, Math.max(1, Math.round(accelMag * 0.4)));
        spawnRcsPuff(pendingRcsAx, pendingRcsAz, count);
      }
      let rcsAnyAlive = false;
      for (let i = 0; i < RCS_PUFF_COUNT; i++) {
        if (rcsLife[i]! <= 0) continue;
        rcsAnyAlive = true;
        rcsLife[i] = Math.max(0, rcsLife[i]! - dt * 1.6);
        rcsPositions[i * 3] = rcsPositions[i * 3]! + rcsVel[i * 3]! * dt;
        rcsPositions[i * 3 + 1] = rcsPositions[i * 3 + 1]! + rcsVel[i * 3 + 1]! * dt;
        rcsPositions[i * 3 + 2] = rcsPositions[i * 3 + 2]! + rcsVel[i * 3 + 2]! * dt;
        rcsVel[i * 3] = rcsVel[i * 3]! * (1 - 1.5 * dt);
        rcsVel[i * 3 + 2] = rcsVel[i * 3 + 2]! * (1 - 1.5 * dt);
        if (rcsLife[i]! <= 0) {
          rcsPositions[i * 3] = 99999;
          rcsPositions[i * 3 + 1] = 99999;
          rcsPositions[i * 3 + 2] = 99999;
        }
      }
      if (rcsAnyAlive) {
        rcsGeo.attributes.position!.needsUpdate = true;
      }

      // ── Ice flakes (continuous emission while ascending or burning) ──
      if (enginesOn) {
        iceEmitAccum += dt * 50; // ~50 flakes/sec when engines firing
        const toEmit = Math.floor(iceEmitAccum);
        iceEmitAccum -= toEmit;
        if (toEmit > 0) spawnIceFlakes(Math.min(toEmit, 8));
      }
      let iceAnyAlive = false;
      for (let i = 0; i < ICE_FLAKE_COUNT; i++) {
        if (iceLife[i]! <= 0) continue;
        iceAnyAlive = true;
        iceLife[i] = Math.max(0, iceLife[i]! - dt * 0.7);
        icePositions[i * 3] = icePositions[i * 3]! + iceVel[i * 3]! * dt;
        icePositions[i * 3 + 1] = icePositions[i * 3 + 1]! + iceVel[i * 3 + 1]! * dt;
        icePositions[i * 3 + 2] = icePositions[i * 3 + 2]! + iceVel[i * 3 + 2]! * dt;
        // Gravity on flakes (they fall away)
        iceVel[i * 3 + 1] = iceVel[i * 3 + 1]! - 5 * dt;
        if (iceLife[i]! <= 0) {
          icePositions[i * 3] = 99999;
          icePositions[i * 3 + 1] = 99999;
          icePositions[i * 3 + 2] = 99999;
        }
      }
      if (iceAnyAlive) {
        iceGeo.attributes.position!.needsUpdate = true;
      }

      pendingRcsAx = 0;
      pendingRcsAz = 0;
    },
  };
}

/**
 * Starship upper stage — visible during launch + ascent, hidden when
 * Super Heavy returns alone.
 */
function createStarship(): THREE.Group {
  const group = new THREE.Group();
  const radius = BOOSTER_RADIUS;
  const bodyHeight = STARSHIP_HEIGHT * 0.62;
  const noseHeight = STARSHIP_HEIGHT * 0.38;

  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    metalness: 0.7,
    roughness: 0.28,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1e,
    metalness: 0.2,
    roughness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x70787e,
    metalness: 0.6,
    roughness: 0.4,
  });

  // Main body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, bodyHeight, 32, 1),
    stainlessMat,
  );
  body.position.y = bodyHeight / 2;
  body.castShadow = true;
  group.add(body);

  // Nose cone
  const nose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, radius, noseHeight, 32, 1),
    stainlessMat,
  );
  nose.position.y = bodyHeight + noseHeight / 2;
  group.add(nose);

  // Belly tiles (dark side facing one direction)
  const tilesShell = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius + 0.05,
      radius + 0.05,
      bodyHeight * 0.95,
      32,
      1,
      true,
      Math.PI * 0.25,
      Math.PI,
    ),
    tileMat,
  );
  tilesShell.position.y = bodyHeight / 2;
  group.add(tilesShell);

  // 4 flaps (2 forward + 2 aft)
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0x303336,
    metalness: 0.4,
    roughness: 0.7,
    flatShading: true,
  });
  const positions = [
    { y: bodyHeight * 0.85, len: 3.2, angle: Math.PI * 0.65 }, // fwd port
    { y: bodyHeight * 0.85, len: 3.2, angle: Math.PI * 0.85 }, // fwd starboard
    { y: bodyHeight * 0.15, len: 4.5, angle: Math.PI * 0.55 }, // aft port
    { y: bodyHeight * 0.15, len: 4.5, angle: Math.PI * 0.95 }, // aft starboard
  ];
  for (const p of positions) {
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(p.len, 0.4, 2.5),
      flapMat,
    );
    flap.position.set(
      Math.cos(p.angle) * (radius + p.len / 2 - 0.5),
      p.y,
      Math.sin(p.angle) * (radius + p.len / 2 - 0.5),
    );
    flap.rotation.y = p.angle + Math.PI / 2;
    group.add(flap);
  }

  // 6 engines at base (3 Raptor Sea Level + 3 RVac)
  const engineMat = new THREE.MeshStandardMaterial({
    color: 0x202028,
    metalness: 0.7,
    roughness: 0.5,
  });
  // 3 outer (RVac - larger bells)
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const e = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 2, 12, 1, true),
      engineMat,
    );
    e.position.set(
      Math.cos(angle) * (radius - 1.2),
      -1.5,
      Math.sin(angle) * (radius - 1.2),
    );
    e.rotation.x = Math.PI;
    group.add(e);
  }
  // 3 inner (Raptor Sea Level - smaller bells)
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const e = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.4, 10, 1, true),
      engineMat,
    );
    e.position.set(
      Math.cos(angle) * 1.1,
      -1.2,
      Math.sin(angle) * 1.1,
    );
    e.rotation.x = Math.PI;
    group.add(e);
  }

  // Side accent stripe
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.06, radius + 0.06, 0.5, 32),
    accentMat,
  );
  stripe.position.y = bodyHeight * 0.5;
  group.add(stripe);

  return group;
}
