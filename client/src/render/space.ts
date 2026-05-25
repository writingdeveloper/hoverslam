import * as THREE from "three";

/**
 * Celestial bodies + orbiting objects visible from high altitudes.
 * Sun (bright glow), Moon, ISS-style station, satellite swarm.
 */
export type SpaceHandle = {
  group: THREE.Group;
  update(dt: number, viewerY: number): void;
};

export function createSpace(): SpaceHandle {
  const group = new THREE.Group();
  group.name = "space";

  // ── Sun (bright disc + glow) ──────────────────────────────────
  const sunPos = new THREE.Vector3(1500, 1200, -800);
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(80, 32, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfff8d8,
      fog: false,
      transparent: true,
      opacity: 0.95,
    }),
  );
  sun.position.copy(sunPos);
  sun.renderOrder = -1;
  group.add(sun);

  // Sun corona (larger transparent halo)
  const corona = new THREE.Mesh(
    new THREE.SphereGeometry(140, 32, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffe88a,
      fog: false,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
    }),
  );
  corona.position.copy(sunPos);
  corona.renderOrder = -2;
  group.add(corona);

  // ── Moon ──────────────────────────────────────────────────────
  const moonPos = new THREE.Vector3(-1200, 900, 1000);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(55, 24, 12),
    new THREE.MeshStandardMaterial({
      color: 0xeae8e0,
      roughness: 0.95,
      metalness: 0,
      fog: false,
    }),
  );
  moon.position.copy(moonPos);
  group.add(moon);

  // Crater marks (small dark dots)
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * 40;
    const crater = new THREE.Mesh(
      new THREE.SphereGeometry(3 + Math.random() * 4, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x808080, fog: false }),
    );
    crater.position.set(
      moonPos.x + Math.cos(angle) * r,
      moonPos.y + (Math.random() - 0.5) * 30,
      moonPos.z + Math.sin(angle) * r + 50,
    );
    group.add(crater);
  }

  // ── ISS-style station (visible at ~600m+ altitude) ────────────
  const iss = createISS();
  const issOrbitData = {
    radius: 900,
    altitude: 700,
    angle: 0,
    speed: 0.04, // rad/s
  };
  group.add(iss);

  // ── Satellite swarm (random points around scene) ──────────────
  type Satellite = { mesh: THREE.Group; orbit: { radius: number; alt: number; angle: number; speed: number; phase: number } };
  const sats: Satellite[] = [];
  for (let i = 0; i < 6; i++) {
    const s = createSatellite();
    const orbit = {
      radius: 400 + Math.random() * 1200,
      alt: 200 + Math.random() * 600,
      angle: Math.random() * Math.PI * 2,
      speed: 0.05 + Math.random() * 0.1,
      phase: Math.random() * Math.PI * 2,
    };
    group.add(s);
    sats.push({ mesh: s, orbit });
  }

  // ── Distant nebula/galaxy plane (only visible at high altitude) ─
  const nebulaMat = new THREE.MeshBasicMaterial({
    color: 0x6040a0,
    transparent: true,
    opacity: 0,
    fog: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nebula = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 600),
    nebulaMat,
  );
  nebula.position.set(0, 1500, -1900);
  nebula.lookAt(0, 0, 0);
  group.add(nebula);

  // ── Space debris (slow rotating cubes far away) ──────────────
  const debrisGroup = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const r = 1400 + Math.random() * 600;
    const alt = 500 + Math.random() * 800;
    const d = new THREE.Mesh(
      new THREE.BoxGeometry(
        4 + Math.random() * 4,
        4 + Math.random() * 4,
        2 + Math.random() * 2,
      ),
      new THREE.MeshStandardMaterial({
        color: 0x707880,
        metalness: 0.5,
        roughness: 0.6,
        fog: false,
      }),
    );
    d.position.set(Math.cos(angle) * r, alt, Math.sin(angle) * r);
    d.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI,
    );
    d.userData.rotSpeed = (Math.random() - 0.5) * 0.3;
    debrisGroup.add(d);
  }
  group.add(debrisGroup);

  let time = 0;

  return {
    group,
    update(dt, viewerY) {
      time += dt;

      // ISS orbits slowly
      issOrbitData.angle += issOrbitData.speed * dt;
      iss.position.set(
        Math.cos(issOrbitData.angle) * issOrbitData.radius,
        issOrbitData.altitude + Math.sin(time * 0.3) * 20,
        Math.sin(issOrbitData.angle) * issOrbitData.radius,
      );
      iss.rotation.y = -issOrbitData.angle;

      // Satellites
      for (const s of sats) {
        s.orbit.angle += s.orbit.speed * dt;
        s.mesh.position.set(
          Math.cos(s.orbit.angle + s.orbit.phase) * s.orbit.radius,
          s.orbit.alt,
          Math.sin(s.orbit.angle + s.orbit.phase) * s.orbit.radius,
        );
        s.mesh.rotation.y += 0.5 * dt;
      }

      // Debris rotation
      for (const child of debrisGroup.children) {
        child.rotation.y += (child.userData.rotSpeed as number) * dt;
        child.rotation.x += (child.userData.rotSpeed as number) * 0.5 * dt;
      }

      // Nebula visibility based on viewer altitude
      const nebulaOpacity = Math.max(0, Math.min(0.35, (viewerY - 300) / 600));
      nebulaMat.opacity = nebulaOpacity;
    },
  };
}

/** ISS-style space station with solar panels, modules, truss. */
function createISS(): THREE.Group {
  const group = new THREE.Group();

  const moduleMat = new THREE.MeshStandardMaterial({
    color: 0xd0d0d6,
    metalness: 0.6,
    roughness: 0.45,
    fog: false,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1830a0,
    metalness: 0.2,
    roughness: 0.3,
    emissive: 0x081030,
    fog: false,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x505860,
    metalness: 0.8,
    roughness: 0.4,
    fog: false,
  });

  // Central truss
  const truss = new THREE.Mesh(
    new THREE.BoxGeometry(60, 1.5, 1.5),
    trussMat,
  );
  group.add(truss);

  // Modules along truss
  for (const x of [-8, 0, 8, 16]) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 8, 16),
      moduleMat,
    );
    m.position.set(x, 0, 0);
    m.rotation.z = Math.PI / 2;
    group.add(m);
  }

  // Solar panels (4 large)
  for (const [x, z] of [
    [-22, 0],
    [22, 0],
    [-22, 0],
    [22, 0],
  ] as Array<[number, number]>) {
    for (const sign of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(12, 0.2, 4),
        panelMat,
      );
      panel.position.set(x, 0, sign * 6 + z);
      group.add(panel);
    }
  }

  // Radiators
  const radiator = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 8),
    new THREE.MeshStandardMaterial({
      color: 0xe0e0e0,
      metalness: 0.3,
      roughness: 0.8,
      fog: false,
    }),
  );
  radiator.position.set(0, -5, 0);
  group.add(radiator);

  return group;
}

/** Small satellite (cubesat / commsat). */
function createSatellite(): THREE.Group {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3, 3, 6),
    new THREE.MeshStandardMaterial({
      color: 0xc8c8d0,
      metalness: 0.5,
      roughness: 0.5,
      fog: false,
    }),
  );
  group.add(body);

  // 2 solar panels
  for (const sign of [-1, 1]) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.15, 3),
      new THREE.MeshStandardMaterial({
        color: 0x1830a0,
        metalness: 0.3,
        roughness: 0.4,
        emissive: 0x040820,
        fog: false,
      }),
    );
    panel.position.x = sign * 6;
    group.add(panel);
  }

  // Antenna dish
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xe0e0e0,
      metalness: 0.3,
      roughness: 0.4,
      fog: false,
    }),
  );
  dish.position.set(0, 1.5, 0);
  group.add(dish);

  return group;
}
