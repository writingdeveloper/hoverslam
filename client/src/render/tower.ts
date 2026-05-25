import * as THREE from "three";
import {
  TOWER_HEIGHT,
  TOWER_BASE,
  ARM_HEIGHT_MIN,
  ARM_HEIGHT_MAX,
  ARM_REACH,
  OLM_OFFSET,
} from "@hoverslam/shared";

const STEEL_COLOR = 0x6e7888;
const DARK_STEEL = 0x404a58;
const ARM_COLOR = 0xff7028;
const ARM_DARK = 0xa84818;
const SAFETY_YELLOW = 0xf0b020;

export type TowerHandle = {
  group: THREE.Group;
  setArmHeight(normalized: number): void;
  setArmRotation(thetaRadians: number): void;
  setArmOpenness(open: number): void;
  getArmTipWorldPos(target: THREE.Vector3): THREE.Vector3;
  /** Lock the arms toward the OLM direction (radial). */
  pointArmsTowardOLM(): void;
};

export function createTower(): TowerHandle {
  const group = new THREE.Group();

  const tubeMat = new THREE.MeshStandardMaterial({
    color: STEEL_COLOR,
    metalness: 0.55,
    roughness: 0.45,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: DARK_STEEL,
    metalness: 0.75,
    roughness: 0.3,
    flatShading: true,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: ARM_COLOR,
    metalness: 0.4,
    roughness: 0.55,
    flatShading: true,
  });
  const armDarkMat = new THREE.MeshStandardMaterial({
    color: ARM_DARK,
    metalness: 0.4,
    roughness: 0.65,
    flatShading: true,
  });
  const safetyMat = new THREE.MeshStandardMaterial({
    color: SAFETY_YELLOW,
    metalness: 0.2,
    roughness: 0.7,
    flatShading: true,
  });

  // ── 4 corner posts (square lattice) ─────────────────────────────
  const postWidth = 2.2;
  const halfBase = TOWER_BASE / 2;
  const corners: Array<[number, number]> = [
    [-halfBase, -halfBase],
    [halfBase, -halfBase],
    [-halfBase, halfBase],
    [halfBase, halfBase],
  ];

  const postGeo = new THREE.BoxGeometry(postWidth, TOWER_HEIGHT, postWidth);
  for (const [x, z] of corners) {
    const post = new THREE.Mesh(postGeo, tubeMat);
    post.position.set(x, TOWER_HEIGHT / 2, z);
    post.castShadow = true;
    group.add(post);
  }

  // ── Horizontal ring bracing every 10m ───────────────────────────
  const ringSpacing = 10;
  const ringCount = Math.floor(TOWER_HEIGHT / ringSpacing);
  const horizontalGeo = new THREE.BoxGeometry(
    TOWER_BASE - postWidth,
    0.7,
    0.7,
  );
  for (let i = 0; i <= ringCount; i++) {
    const y = i * ringSpacing;
    if (y > TOWER_HEIGHT - 3) continue;

    for (const side of [-halfBase, halfBase]) {
      const beamA = new THREE.Mesh(horizontalGeo, accentMat);
      beamA.position.set(0, y, side);
      group.add(beamA);

      const beamB = new THREE.Mesh(horizontalGeo, accentMat);
      beamB.position.set(side, y, 0);
      beamB.rotation.y = Math.PI / 2;
      group.add(beamB);
    }
  }

  // ── Diagonal cross bracing (X-pattern between rings) ────────────
  const diagLen = Math.hypot(TOWER_BASE - postWidth, ringSpacing);
  const diagAngle = Math.atan2(ringSpacing, TOWER_BASE - postWidth);
  const diagGeo = new THREE.BoxGeometry(diagLen, 0.35, 0.35);

  for (let i = 0; i < ringCount; i++) {
    const yMid = i * ringSpacing + ringSpacing / 2;
    if (yMid > TOWER_HEIGHT - 6) continue;

    for (const side of [-halfBase, halfBase]) {
      for (const sign of [1, -1]) {
        // X on Z faces
        const xface = new THREE.Mesh(diagGeo, accentMat);
        xface.position.set(0, yMid, side);
        xface.rotation.z = diagAngle * sign;
        group.add(xface);

        // X on X faces
        const zface = new THREE.Mesh(diagGeo, accentMat);
        zface.position.set(side, yMid, 0);
        zface.rotation.y = Math.PI / 2;
        zface.rotation.x = diagAngle * sign;
        group.add(zface);
      }
    }
  }

  // ── Catwalks (visible platforms at 3 heights) ───────────────────
  for (const y of [40, 80, 120]) {
    const catwalk = new THREE.Mesh(
      new THREE.BoxGeometry(TOWER_BASE + 3, 0.4, TOWER_BASE + 3),
      safetyMat,
    );
    catwalk.position.y = y;
    group.add(catwalk);

    // Railings (4 thin lines)
    const railMat = accentMat;
    const railSpans: Array<[number, number, number, number]> = [
      [-halfBase - 1.5, halfBase + 1.5, -halfBase - 1.5, -halfBase - 1.5],
      [-halfBase - 1.5, halfBase + 1.5, halfBase + 1.5, halfBase + 1.5],
      [-halfBase - 1.5, -halfBase - 1.5, -halfBase - 1.5, halfBase + 1.5],
      [halfBase + 1.5, halfBase + 1.5, -halfBase - 1.5, halfBase + 1.5],
    ];
    for (const [a, b, c, d] of railSpans) {
      const len = Math.hypot(b - a, d - c);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.15, 0.15),
        railMat,
      );
      rail.position.set((a + b) / 2, y + 1.2, (c + d) / 2);
      rail.rotation.y = Math.atan2(d - c, b - a);
      group.add(rail);
    }
  }

  // ── Quick disconnect arm (extends toward OLM) ───────────────────
  const qdArmLength = OLM_OFFSET - halfBase - 1;
  const qdArm = new THREE.Mesh(
    new THREE.BoxGeometry(qdArmLength, 2.4, 3.2),
    accentMat,
  );
  qdArm.position.set(halfBase + qdArmLength / 2, TOWER_HEIGHT * 0.78, 0);
  group.add(qdArm);

  // QD arm support truss (diagonal beneath)
  const qdSupport = new THREE.Mesh(
    new THREE.BoxGeometry(qdArmLength * 0.6, 0.6, 0.6),
    accentMat,
  );
  qdSupport.position.set(halfBase + qdArmLength * 0.5, TOWER_HEIGHT * 0.75, 0);
  qdSupport.rotation.z = -0.25;
  group.add(qdSupport);

  // QD arm hose bundle (yellow accent)
  const hose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, qdArmLength * 0.9, 8),
    safetyMat,
  );
  hose.position.set(halfBase + qdArmLength / 2, TOWER_HEIGHT * 0.78 + 1.3, 1.2);
  hose.rotation.z = Math.PI / 2;
  group.add(hose);

  // ── Lightning tower spire ───────────────────────────────────────
  const spireBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 5, 3.5),
    tubeMat,
  );
  spireBase.position.y = TOWER_HEIGHT + 2.5;
  group.add(spireBase);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 22, 6),
    tubeMat,
  );
  spire.position.y = TOWER_HEIGHT + 16;
  group.add(spire);

  // Aviation warning light (blinker)
  const warningLight = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xff0033 }),
  );
  warningLight.position.y = TOWER_HEIGHT + 6;
  warningLight.name = "warningLight";
  group.add(warningLight);

  // ── Catch arm carriage (slides vertically on tower) ─────────────
  const carriagePivot = new THREE.Group();
  carriagePivot.position.y = (ARM_HEIGHT_MIN + ARM_HEIGHT_MAX) / 2;
  group.add(carriagePivot);

  // Carriage hub (rotates around Y)
  const armPivot = new THREE.Group();
  carriagePivot.add(armPivot);

  // Vertical track on the tower (visual track lines)
  for (const xSide of [-halfBase - 0.5, halfBase + 0.5]) {
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, ARM_HEIGHT_MAX - ARM_HEIGHT_MIN, 0.4),
      safetyMat,
    );
    track.position.set(xSide, (ARM_HEIGHT_MIN + ARM_HEIGHT_MAX) / 2, 0);
    group.add(track);
  }

  // Hub (cylindrical block where arms attach)
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 5.5, 6, 16),
    accentMat,
  );
  hub.position.y = 0;
  armPivot.add(hub);

  // Hub rim (yellow safety band)
  const hubRim = new THREE.Mesh(
    new THREE.TorusGeometry(5.8, 0.4, 6, 16),
    safetyMat,
  );
  hubRim.rotation.x = Math.PI / 2;
  hubRim.position.y = 0;
  armPivot.add(hubRim);

  // ── Chopstick arms (2 large beams) ──────────────────────────────
  const armLength = ARM_REACH;
  const armThickness = 3.0;
  const armHeight = 3.8;
  const armOffsetX = halfBase + 1.5;

  const armGeo = new THREE.BoxGeometry(armLength, armHeight, armThickness);
  const armCapGeo = new THREE.BoxGeometry(2.5, armHeight + 1.5, armThickness + 2);

  // Build each arm as its own group so it can move along Z
  const armGroups: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const armG = new THREE.Group();
    armG.position.z = side * 4;

    const armBeam = new THREE.Mesh(armGeo, armMat);
    armBeam.position.x = armOffsetX + armLength / 2;
    armBeam.castShadow = true;
    armG.add(armBeam);

    // Stripe (lighter colored band along the arm)
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(armLength * 0.85, 0.3, armThickness + 0.1),
      armDarkMat,
    );
    stripe.position.x = armOffsetX + armLength / 2;
    stripe.position.y = armHeight / 2 - 0.4;
    armG.add(stripe);

    // Cap at tip (where booster contacts)
    const cap = new THREE.Mesh(armCapGeo, armDarkMat);
    cap.position.x = armOffsetX + armLength;
    armG.add(cap);

    // Hinge cylinder at base
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, armThickness + 2, 12),
      accentMat,
    );
    hinge.rotation.x = Math.PI / 2;
    hinge.position.x = armOffsetX;
    armG.add(hinge);

    armPivot.add(armG);
    armGroups.push(armG);
  }

  // ── Openness setter (spreads arms along Z) ──────────────────────
  let openness = 1; // 1 = wide open, 0 = closed
  const setOpenness = (o: number) => {
    openness = THREE.MathUtils.clamp(o, 0, 1);
    const spread = 2 + openness * 6;
    armGroups[0]!.position.z = -spread;
    armGroups[1]!.position.z = spread;
  };

  return {
    group,
    setArmHeight(normalized) {
      const t = THREE.MathUtils.clamp(normalized, 0, 1);
      carriagePivot.position.y = THREE.MathUtils.lerp(
        ARM_HEIGHT_MIN,
        ARM_HEIGHT_MAX,
        t,
      );
    },
    setArmRotation(theta) {
      armPivot.rotation.y = theta;
    },
    setArmOpenness: setOpenness,
    getArmTipWorldPos(target) {
      const local = new THREE.Vector3(armOffsetX + armLength, 0, 0);
      armPivot.localToWorld(local);
      target.copy(local);
      return target;
    },
    pointArmsTowardOLM() {
      armPivot.rotation.y = 0; // OLM is at +X in tower local space
    },
  };
}
