import * as THREE from "three";
import { OLM_HEIGHT, OLM_RADIUS } from "@hoverslam/shared";

/**
 * OLM (Orbital Launch Mount) — the steel table where the Super Heavy
 * booster sits during launch. Hexagonal, ~12m tall, separate from the tower.
 *
 * Returns a group that should be positioned at the launch pad location
 * (next to the tower, NOT under it).
 */
export type LaunchPadHandle = {
  group: THREE.Group;
  setVenting(on: boolean): void; // steam/water deluge during launch
  update(dt: number): void;
};

export function createOLM(): LaunchPadHandle {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x5a6068,
    metalness: 0.75,
    roughness: 0.35,
    flatShading: true,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x3a3e44,
    metalness: 0.85,
    roughness: 0.3,
    flatShading: true,
  });
  const safetyYellow = new THREE.MeshStandardMaterial({
    color: 0xf0b020,
    metalness: 0.2,
    roughness: 0.6,
    flatShading: true,
  });
  const heatShield = new THREE.MeshStandardMaterial({
    color: 0x2a2a30,
    roughness: 0.9,
    metalness: 0.3,
  });

  // ─── 6 columns supporting the table ──────────────────────────
  const colHeight = OLM_HEIGHT - 1.5;
  const colWidth = 2.5;
  const colRadius = OLM_RADIUS * 0.85;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(colWidth, colHeight, colWidth),
      steelMat,
    );
    col.position.set(
      Math.cos(angle) * colRadius,
      colHeight / 2,
      Math.sin(angle) * colRadius,
    );
    col.castShadow = true;
    group.add(col);

    // Cross-bracing between columns
    if (i < 6) {
      const nextAngle = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
      const x1 = Math.cos(angle) * colRadius;
      const z1 = Math.sin(angle) * colRadius;
      const x2 = Math.cos(nextAngle) * colRadius;
      const z2 = Math.sin(nextAngle) * colRadius;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.6, 0.6),
        darkSteel,
      );
      brace.position.set((x1 + x2) / 2, colHeight * 0.45, (z1 + z2) / 2);
      brace.rotation.y = Math.atan2(-dz, dx);
      group.add(brace);

      // Diagonal brace
      const diag = new THREE.Mesh(
        new THREE.BoxGeometry(Math.hypot(len, colHeight * 0.4), 0.4, 0.4),
        darkSteel,
      );
      diag.position.set((x1 + x2) / 2, colHeight * 0.25, (z1 + z2) / 2);
      diag.rotation.y = Math.atan2(-dz, dx);
      diag.rotation.z = Math.atan2(colHeight * 0.4, len);
      group.add(diag);
    }
  }

  // ─── Main hexagonal table (steel deck) ──────────────────────
  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(OLM_RADIUS, OLM_RADIUS * 1.05, 2, 6),
    steelMat,
  );
  table.position.y = OLM_HEIGHT - 0.5;
  table.receiveShadow = true;
  table.castShadow = true;
  group.add(table);

  // Top heat shield (water-cooled steel plate, dark from burns)
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(OLM_RADIUS - 0.5, OLM_RADIUS - 0.5, 0.4, 6),
    heatShield,
  );
  shield.position.y = OLM_HEIGHT + 0.7;
  group.add(shield);

  // Center exhaust hole (visual)
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 5, 0.6, 24),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 }),
  );
  hole.position.y = OLM_HEIGHT + 0.95;
  group.add(hole);

  // ─── 20 hold-down clamps around perimeter ────────────────────
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const clamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.6, 1.2),
      darkSteel,
    );
    clamp.position.set(
      Math.cos(angle) * (OLM_RADIUS - 1.2),
      OLM_HEIGHT + 1.7,
      Math.sin(angle) * (OLM_RADIUS - 1.2),
    );
    clamp.rotation.y = -angle;
    group.add(clamp);
  }

  // ─── Safety yellow stripes around table edge ────────────────
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(OLM_RADIUS - 0.2, 0.25, 6, 6, Math.PI * 2),
    safetyYellow,
  );
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = OLM_HEIGHT + 0.5;
  group.add(stripe);

  // ─── Deluge / steam vents (animated) ─────────────────────────
  const ventMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const steamVents: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const vent = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 0.8, 10, 8, 1, true),
      ventMat,
    );
    vent.position.set(
      Math.cos(angle) * (OLM_RADIUS - 2),
      OLM_HEIGHT + 6,
      Math.sin(angle) * (OLM_RADIUS - 2),
    );
    group.add(vent);
    steamVents.push(vent);
  }

  // ─── Service piping (fuel lines, decorative) ────────────────
  const pipeGeo = new THREE.CylinderGeometry(0.3, 0.3, OLM_HEIGHT, 8);
  const pipeColors = [0xd0d0d0, 0x808080, 0x202020, 0xffaa00];
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 8;
    const pipe = new THREE.Mesh(
      pipeGeo,
      new THREE.MeshStandardMaterial({
        color: pipeColors[i],
        metalness: 0.7,
        roughness: 0.4,
      }),
    );
    pipe.position.set(
      Math.cos(angle) * (OLM_RADIUS * 0.6),
      OLM_HEIGHT / 2,
      Math.sin(angle) * (OLM_RADIUS * 0.6),
    );
    group.add(pipe);
  }

  // ─── Flame diverter (steel pipe bucket, Pad-2 style) ────────
  const diverterMat = new THREE.MeshStandardMaterial({
    color: 0x2a2a2e,
    metalness: 0.5,
    roughness: 0.7,
  });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 10, 8),
      diverterMat,
    );
    pipe.position.set(
      Math.cos(angle) * (OLM_RADIUS - 3.5),
      -3,
      Math.sin(angle) * (OLM_RADIUS - 3.5),
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.rotation.z = -angle;
    group.add(pipe);
  }
  const trench = new THREE.Mesh(
    new THREE.CylinderGeometry(OLM_RADIUS - 2, OLM_RADIUS - 2, 0.5, 24),
    diverterMat,
  );
  trench.position.y = -1.5;
  group.add(trench);

  // ─── Two BQDs (LOX + CH4 quick-disconnects) ────────────────
  const bqdColors: Array<[number, number]> = [[-1, 0xb0e0ff], [1, 0xff9966]];
  for (const [side, color] of bqdColors) {
    const bqd = new THREE.Mesh(
      new THREE.BoxGeometry(5, 1.5, 1.5),
      new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.4 }),
    );
    bqd.position.set(side * (OLM_RADIUS - 1), OLM_HEIGHT + 3, 0);
    group.add(bqd);
    const hose = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 7, 6),
      diverterMat,
    );
    hose.position.set(side * (OLM_RADIUS - 2), OLM_HEIGHT + 4.5, 0);
    hose.rotation.z = Math.PI / 2;
    group.add(hose);
  }

  // ─── Launch fire halo (massive bright glow at OLM base) ────
  const fireHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffb040,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fireHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(OLM_RADIUS + 2, OLM_RADIUS * 3.5, 14, 24, 1, true),
    fireHaloMat,
  );
  fireHalo.position.y = -3;
  group.add(fireHalo);

  const fireLight = new THREE.PointLight(0xff7020, 0, 200, 2);
  fireLight.position.y = 0;
  group.add(fireLight);

  let venting = false;
  let ventTime = 0;
  let fireIntensity = 0;

  return {
    group,
    setVenting(on) {
      venting = on;
    },
    update(dt) {
      ventTime += dt;
      // Steam (smoke billow) intensity
      const target = venting ? 0.7 : 0;
      ventMat.opacity = ventMat.opacity + (target - ventMat.opacity) * Math.min(1, dt * 4);
      const pulse = 0.8 + Math.sin(ventTime * 4) * 0.15;
      for (const v of steamVents) v.scale.set(pulse * 1.4, 1.3, pulse * 1.4);

      // Fire halo intensity (huge launch fire)
      const fireTarget = venting ? 0.9 : 0;
      fireIntensity += (fireTarget - fireIntensity) * Math.min(1, dt * 3);
      const flicker = 0.85 + Math.sin(ventTime * 30) * 0.08 + Math.random() * 0.07;
      fireHaloMat.opacity = fireIntensity * flicker;
      fireLight.intensity = fireIntensity * 50 * flicker;
      const haloScale = 1 + fireIntensity * 0.3 * Math.sin(ventTime * 12);
      fireHalo.scale.set(haloScale, 1, haloScale);
    },
  };
}
