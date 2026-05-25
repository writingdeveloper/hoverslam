import * as THREE from "three";

/**
 * Launch-site surrounding environment. Adds the visual context that makes the
 * pad feel like real infrastructure rather than a single tower in a field:
 *   - LOX + CH4 tank farm (two large vertical tanks, insulated white)
 *   - Perimeter floodlight masts (4×, with flat-shaded lamp heads)
 *   - Service trucks and a tanker rig
 *   - Chain-link perimeter fence (low-poly approximation)
 *   - Comms/lightning mast
 *   - Service road approaching the pad
 *
 * Everything is positioned RELATIVE to the group origin. The caller places the
 * group at the pad's world XZ. No per-frame animation beyond a slow blink on
 * the tank-farm beacons (lightning rods).
 */
export type LaunchpadEnvironmentHandle = {
  group: THREE.Group;
  update(dt: number): void;
};

const matInsulated = new THREE.MeshStandardMaterial({
  color: 0xe0e3e8,
  metalness: 0.15,
  roughness: 0.55,
});
const matSteel = new THREE.MeshStandardMaterial({
  color: 0x5a6068,
  metalness: 0.75,
  roughness: 0.4,
});
const matDarkSteel = new THREE.MeshStandardMaterial({
  color: 0x3a3e44,
  metalness: 0.85,
  roughness: 0.3,
});
const matSafetyYellow = new THREE.MeshStandardMaterial({
  color: 0xf0b020,
  roughness: 0.6,
});
const matConcrete = new THREE.MeshStandardMaterial({
  color: 0x70747a,
  roughness: 0.9,
  metalness: 0.05,
});
const matAsphalt = new THREE.MeshStandardMaterial({
  color: 0x2a2c30,
  roughness: 0.95,
});
const matTruckBody = new THREE.MeshStandardMaterial({
  color: 0xb84030,
  metalness: 0.4,
  roughness: 0.5,
});
const matTruckBodyWhite = new THREE.MeshStandardMaterial({
  color: 0xdadce0,
  metalness: 0.4,
  roughness: 0.5,
});
const matTire = new THREE.MeshStandardMaterial({
  color: 0x0e0e10,
  roughness: 0.95,
});
const matGlassDark = new THREE.MeshStandardMaterial({
  color: 0x152030,
  metalness: 0.4,
  roughness: 0.3,
});

// Reusable geometry instances
const geoTankShell = new THREE.CylinderGeometry(8, 8, 22, 16);
const geoTankCap = new THREE.SphereGeometry(8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const geoMast = new THREE.CylinderGeometry(0.35, 0.5, 24, 6);
const geoLampHead = new THREE.BoxGeometry(2.2, 0.6, 1.2);

function makeTank(label: "LOX" | "CH4"): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(geoTankShell, matInsulated);
  shell.position.y = 11;
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  const top = new THREE.Mesh(geoTankCap, matInsulated);
  top.position.y = 22;
  g.add(top);

  // Color stripe at the base — cyan for LOX, orange for CH4
  const stripeColor = label === "LOX" ? 0x70c8ff : 0xff9966;
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(8.05, 8.05, 1.6, 16),
    new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.6 }),
  );
  stripe.position.y = 2;
  g.add(stripe);

  // Vertical ladder
  const ladder = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 20, 0.4),
    matDarkSteel,
  );
  ladder.position.set(8.2, 11, 0);
  g.add(ladder);

  // Lightning rod
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 8, 6),
    matDarkSteel,
  );
  rod.position.y = 26;
  g.add(rod);

  // Beacon at top — animated by update()
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3030 }),
  );
  beacon.position.y = 30.5;
  beacon.name = "beacon";
  g.add(beacon);

  // Pipe descending to the OLM direction
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 14, 8),
    matSteel,
  );
  pipe.position.set(-5, 7, 0);
  pipe.rotation.z = Math.PI / 2.4;
  g.add(pipe);

  return g;
}

function makeFloodlightMast(): THREE.Group {
  const g = new THREE.Group();
  const mast = new THREE.Mesh(geoMast, matDarkSteel);
  mast.position.y = 12;
  mast.castShadow = true;
  g.add(mast);

  // Lamp head with 3 lamps
  const head = new THREE.Group();
  head.position.y = 24;
  for (let i = -1; i <= 1; i++) {
    const lamp = new THREE.Mesh(geoLampHead, matDarkSteel);
    lamp.position.set(i * 2.6, 0, 0);
    head.add(lamp);
    const bulb = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xfff0c0 }),
    );
    bulb.position.set(i * 2.6, -0.4, 0.65);
    bulb.rotation.x = Math.PI / 8;
    head.add(bulb);
  }
  g.add(head);

  // Small safety-yellow ring near base
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.15, 4, 8),
    matSafetyYellow,
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 1;
  g.add(baseRing);

  return g;
}

function makeServiceTruck(white = false): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(5, 1.8, 2.4),
    white ? matTruckBodyWhite : matTruckBody,
  );
  body.position.y = 1.2;
  body.castShadow = true;
  g.add(body);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.3, 2.2),
    white ? matTruckBodyWhite : matTruckBody,
  );
  cab.position.set(-1.4, 2.65, 0);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1, 1.9),
    matGlassDark,
  );
  windshield.position.set(-2.2, 2.7, 0);
  g.add(windshield);

  for (const side of [-1, 1]) {
    for (const ax of [-1.5, 1.5]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10),
        matTire,
      );
      wheel.position.set(ax, 0.55, side * 1.1);
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
    }
  }
  return g;
}

function makeTanker(): THREE.Group {
  const g = new THREE.Group();
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 6, 12),
    matTruckBodyWhite,
  );
  tank.rotation.z = Math.PI / 2;
  tank.position.set(0.8, 1.6, 0);
  tank.castShadow = true;
  g.add(tank);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2.4),
    matTruckBodyWhite,
  );
  cab.position.set(-3, 1.8, 0);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.2, 2.1),
    matGlassDark,
  );
  windshield.position.set(-4, 2.1, 0);
  g.add(windshield);

  for (const side of [-1, 1]) {
    for (const ax of [-3, 0, 2.5]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 0.4, 10),
        matTire,
      );
      wheel.position.set(ax, 0.6, side * 1.2);
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
    }
  }
  return g;
}

function makeFence(length: number): THREE.Group {
  // Low-poly chain-link approximation: posts + horizontal wires + vertical mesh plane
  const g = new THREE.Group();
  const postSpacing = 8;
  const posts = Math.floor(length / postSpacing) + 1;
  for (let i = 0; i < posts; i++) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 2.4, 6),
      matDarkSteel,
    );
    post.position.set(-length / 2 + i * postSpacing, 1.2, 0);
    g.add(post);
  }
  // Translucent mesh panel
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(length, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0x808890,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.7,
    }),
  );
  mesh.position.y = 1.2;
  g.add(mesh);
  // Top and bottom horizontal wires
  for (const y of [0.2, 2.2]) {
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.08, 0.08),
      matDarkSteel,
    );
    wire.position.y = y;
    g.add(wire);
  }
  return g;
}

function makeCommsMast(): THREE.Group {
  const g = new THREE.Group();
  // Trussed tower — 3 vertical poles + cross bracing
  const poleHeight = 36;
  const polePositions: Array<[number, number]> = [
    [0, 1.2],
    [-1.04, -0.6],
    [1.04, -0.6],
  ];
  for (const [x, z] of polePositions) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, poleHeight, 6),
      matDarkSteel,
    );
    pole.position.set(x, poleHeight / 2, z);
    pole.castShadow = true;
    g.add(pole);
  }
  // Cross braces every 4m
  for (let h = 4; h < poleHeight; h += 4) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.07, 4, 12),
      matDarkSteel,
    );
    ring.position.y = h;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  // Dish at top
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 0.2, 12),
    matInsulated,
  );
  dish.position.y = poleHeight + 0.5;
  dish.rotation.x = Math.PI / 3;
  g.add(dish);
  // Lightning rod
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 6, 6),
    matDarkSteel,
  );
  rod.position.y = poleHeight + 3;
  g.add(rod);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3030 }),
  );
  beacon.position.y = poleHeight + 6;
  beacon.name = "beacon";
  g.add(beacon);
  return g;
}

function makeServiceRoad(length: number): THREE.Mesh {
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(6, length),
    matAsphalt,
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  return road;
}

export function createLaunchpadEnvironment(): LaunchpadEnvironmentHandle {
  const group = new THREE.Group();
  const beacons: THREE.Mesh[] = [];

  // ─── Tank farm: LOX + CH4 to the WEST of the pad (~85m away) ──
  const lox = makeTank("LOX");
  lox.position.set(-85, 0, -20);
  group.add(lox);
  beacons.push(lox.getObjectByName("beacon") as THREE.Mesh);

  const ch4 = makeTank("CH4");
  ch4.position.set(-85, 0, 20);
  group.add(ch4);
  beacons.push(ch4.getObjectByName("beacon") as THREE.Mesh);

  // Tank farm concrete pad
  const tankPad = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.4, 60),
    matConcrete,
  );
  tankPad.position.set(-85, 0.2, 0);
  tankPad.receiveShadow = true;
  group.add(tankPad);

  // Containment berm (low yellow wall around tanks)
  for (const side of [-1, 1]) {
    for (const dz of [-30, 30]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(side === 0 ? 0 : 1, 1.2, side === 0 ? 60 : 60),
        matSafetyYellow,
      );
      wall.position.set(-85 + side * 20, 0.9, 0);
      wall.scale.x = 1;
      group.add(wall);
      void dz;
      break; // keep just side walls
    }
  }
  for (const dz of [-30, 30]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(40, 1.2, 1),
      matSafetyYellow,
    );
    wall.position.set(-85, 0.9, dz);
    group.add(wall);
  }

  // ─── 4 perimeter floodlight masts at the corners ──────────────
  const lightCorners: Array<[number, number]> = [
    [55, 55],
    [-55, 55],
    [-55, -55],
    [55, -55],
  ];
  for (const [x, z] of lightCorners) {
    const mast = makeFloodlightMast();
    mast.position.set(x, 0, z);
    // Aim head roughly toward the OLM (group origin)
    const head = mast.children[1]!;
    head.rotation.y = Math.atan2(-z, -x) + Math.PI / 2;
    group.add(mast);
  }

  // ─── Comms mast to the NE ─────────────────────────────────────
  const comms = makeCommsMast();
  comms.position.set(70, 0, -45);
  group.add(comms);
  beacons.push(comms.getObjectByName("beacon") as THREE.Mesh);

  // ─── Service vehicles parked S of the pad ─────────────────────
  const tanker = makeTanker();
  tanker.position.set(35, 0, 65);
  tanker.rotation.y = Math.PI * 0.7;
  group.add(tanker);

  const truck1 = makeServiceTruck(false);
  truck1.position.set(15, 0, 70);
  truck1.rotation.y = Math.PI * 0.4;
  group.add(truck1);

  const truck2 = makeServiceTruck(true);
  truck2.position.set(-5, 0, 72);
  truck2.rotation.y = Math.PI * 0.55;
  group.add(truck2);

  // Crew transport van further out
  const van = makeServiceTruck(true);
  van.position.set(-55, 0, 50);
  van.rotation.y = Math.PI * 0.9;
  group.add(van);

  // ─── Service road south from the pad ──────────────────────────
  const road = makeServiceRoad(160);
  road.position.set(20, 0, 80);
  group.add(road);

  // ─── Perimeter fence — four sides, ~140m square ───────────────
  const fenceLen = 140;
  const fenceOffset = 70;
  for (let i = 0; i < 4; i++) {
    const fence = makeFence(fenceLen);
    if (i === 0) fence.position.set(0, 0, fenceOffset);
    else if (i === 1) fence.position.set(0, 0, -fenceOffset);
    else if (i === 2) {
      fence.position.set(fenceOffset, 0, 0);
      fence.rotation.y = Math.PI / 2;
    } else {
      fence.position.set(-fenceOffset, 0, 0);
      fence.rotation.y = Math.PI / 2;
    }
    group.add(fence);
  }

  // ─── Small concrete blast trench between OLM and tank farm ────
  const trench = new THREE.Mesh(
    new THREE.BoxGeometry(50, 0.6, 14),
    matConcrete,
  );
  trench.position.set(-40, 0.3, 0);
  trench.receiveShadow = true;
  group.add(trench);

  let beaconTime = 0;

  return {
    group,
    update(dt) {
      beaconTime += dt;
      const on = (beaconTime % 1.4) < 0.15;
      const col = on ? 0xff5050 : 0x300808;
      for (const b of beacons) {
        if (!b) continue;
        (b.material as THREE.MeshBasicMaterial).color.setHex(col);
      }
    },
  };
}
