import * as THREE from "three";

/**
 * Per-player launch site environment. Two variants:
 *  - "ground": concrete pad on dirt (Boca Chica / KSC style)
 *  - "sea":    floating drone ship deck on animated ocean surface
 *
 * The site is positioned by the caller at the tower's world XZ.
 * Includes its own ground/water mesh that overrides the global dirt
 * within a local radius.
 */
export type SiteHandle = {
  group: THREE.Group;
  update(dt: number): void;
};

// ─── Procedural concrete texture ──────────────────────────────────
function makeConcreteTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Base concrete gray
  ctx.fillStyle = "#5a5e64";
  ctx.fillRect(0, 0, size, size);

  // Noise speckles
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 38;
    img.data[i] = Math.max(0, Math.min(255, img.data[i]! + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + n));
  }
  ctx.putImageData(img, 0, 0);

  // Subtle cracks
  ctx.strokeStyle = "rgba(20, 20, 24, 0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += (Math.random() - 0.5) * 40;
      y += (Math.random() - 0.5) * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Scorch marks (darker patches near center)
  for (let i = 0; i < 5; i++) {
    const cx = size / 2 + (Math.random() - 0.5) * 60;
    const cy = size / 2 + (Math.random() - 0.5) * 60;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
    grad.addColorStop(0, "rgba(15, 12, 10, 0.6)");
    grad.addColorStop(1, "rgba(15, 12, 10, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 35, cy - 35, 70, 70);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ─── Procedural rough dirt/gravel texture ─────────────────────────
function makeDirtTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#3a342c";
  ctx.fillRect(0, 0, size, size);

  // Mottled noise
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 3 + 0.5;
    const shade = 36 + Math.random() * 50;
    ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Larger rocks
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 5;
    ctx.fillStyle = `rgb(${68 + Math.random() * 30},${60},${52})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGroundSite(): SiteHandle {
  const group = new THREE.Group();

  // Concrete launch pad (single, large) — replaces the previous
  // dirt + concrete + markings stack that read as "two pads".
  const concreteTex = makeConcreteTexture();
  concreteTex.repeat.set(4, 4);
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(120, 64),
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.08,
      color: 0xa0a4ac,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  group.add(pad);

  // Single catch-zone indicator ring (under the arm tip)
  const catchRing = new THREE.Mesh(
    new THREE.RingGeometry(15, 16, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff5040,
      transparent: true,
      opacity: 0.75,
    }),
  );
  catchRing.rotation.x = -Math.PI / 2;
  catchRing.position.y = 0.08;
  group.add(catchRing);

  // ── Cryogenic tank farm (LOX + LCH4 storage, like Boca Chica) ──
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    metalness: 0.55,
    roughness: 0.4,
  });
  const tankRingMat = new THREE.MeshStandardMaterial({
    color: 0x9aa0a8,
    metalness: 0.6,
    roughness: 0.3,
  });
  const insulationMat = new THREE.MeshStandardMaterial({
    color: 0xddd8c8,
    metalness: 0.2,
    roughness: 0.85,
  });
  // 8 large cylindrical tanks arranged in two rows on the south side
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const tankH = 22 + (i % 2 === 0 ? 0 : 4);
      const tankR = 4.5;
      const tx = -90 - row * 14;
      const tz = -45 + i * 18;
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(tankR, tankR, tankH, 16),
        i % 2 === 0 ? tankMat : insulationMat,
      );
      tank.position.set(tx, tankH / 2, tz);
      tank.castShadow = true;
      group.add(tank);
      // Top dome
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(tankR, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        tankMat,
      );
      dome.position.set(tx, tankH, tz);
      group.add(dome);
      // Pressure ring near the top
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(tankR + 0.15, 0.18, 6, 24),
          tankRingMat,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(tx, tankH * 0.3 + r * tankH * 0.25, tz);
        group.add(ring);
      }
    }
  }

  // ── Lightning towers (4 around the pad) ──
  // Real Mechazilla site has tall lightning towers for ESD protection
  const lightningTowerMat = new THREE.MeshStandardMaterial({
    color: 0x6a7078,
    metalness: 0.6,
    roughness: 0.4,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff4040 });
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tx = Math.cos(ang) * 75;
    const tz = Math.sin(ang) * 75;
    // Lattice tower base
    const lt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.8, 100, 6),
      lightningTowerMat,
    );
    lt.position.set(tx, 50, tz);
    lt.castShadow = true;
    group.add(lt);
    // Cross-braces (visual lattice)
    for (let h = 0; h < 4; h++) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.3, 0.3),
        lightningTowerMat,
      );
      brace.position.set(tx, 20 + h * 22, tz);
      brace.rotation.y = ang;
      group.add(brace);
    }
    // Lightning rod tip
    const rod = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 6, 6),
      lightningTowerMat,
    );
    rod.position.set(tx, 103, tz);
    group.add(rod);
    // Red beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 8, 6),
      beaconMat,
    );
    beacon.position.set(tx, 99, tz);
    group.add(beacon);
  }

  // ── Pipe runs from tank farm to OLM (cryogenic transfer lines) ──
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0xb0b6bc,
    metalness: 0.6,
    roughness: 0.4,
  });
  for (let i = 0; i < 3; i++) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 110, 8),
      pipeMat,
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-35, 1.5 + i * 1.2, -10 + i * 8);
    group.add(pipe);
  }

  // ── Flame trench / deflector edge ──
  // (real OLM has a deflector below it; we just show the trench rim)
  const trenchMat = new THREE.MeshStandardMaterial({
    color: 0x202428,
    metalness: 0.7,
    roughness: 0.5,
  });
  const trench = new THREE.Mesh(
    new THREE.RingGeometry(14, 18, 32),
    trenchMat,
  );
  trench.rotation.x = -Math.PI / 2;
  trench.position.y = 0.06;
  group.add(trench);

  // ── Security perimeter fence (sparse posts) ──
  const fencePostMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e44,
    metalness: 0.5,
  });
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 3, 0.3),
      fencePostMat,
    );
    post.position.set(Math.cos(ang) * 115, 1.5, Math.sin(ang) * 115);
    group.add(post);
  }

  // Beacon animation
  let beaconTime = 0;

  return {
    group,
    update(dt) {
      beaconTime += dt;
      // Blink beacons in sync (1 Hz)
      const on = (beaconTime % 1.0) < 0.5;
      beaconMat.color.setHex(on ? 0xff4040 : 0x401015);
    },
  };
}

export function createSeaSite(): SiteHandle {
  const group = new THREE.Group();

  // ── Ocean surface (with animated vertex displacement) ─────────
  const oceanGeo = new THREE.PlaneGeometry(400, 400, 60, 60);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x18324a,
    metalness: 0.4,
    roughness: 0.4,
    flatShading: true,
  });
  // Custom shader injection for waves
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
       uniform float uTime;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `vec3 transformed = vec3(position);
       float w1 = sin(position.x * 0.06 + uTime * 1.4) * 0.6;
       float w2 = cos(position.y * 0.07 + uTime * 1.1) * 0.6;
       float w3 = sin((position.x + position.y) * 0.04 + uTime * 0.8) * 0.4;
       transformed.z += w1 + w2 + w3;`,
    );
    (oceanMat as THREE.MeshStandardMaterial & { userData: { shader?: THREE.WebGLProgramParametersWithUniforms } }).userData.shader = shader;
  };
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0.05;
  group.add(ocean);

  // Wave foam (subtle white ring around platform)
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(55, 65, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
    }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = 0.4;
  group.add(foam);

  // ── Drone ship platform (large rectangular deck) ─────────────
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x202428,
    metalness: 0.5,
    roughness: 0.7,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(110, 3, 60), deckMat);
  deck.position.y = 1.5;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Deck pad center marking (single "X" like real drone ships)
  const xMat = new THREE.MeshBasicMaterial({ color: 0xf0c040 });
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(70, 3), xMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.rotation.z = angle;
    stripe.position.y = 3.05;
    group.add(stripe);
  }

  // ── Deck containers / support structures (perimeter) ─────────
  const containerMat = new THREE.MeshStandardMaterial({
    color: 0xa83820,
    metalness: 0.3,
    roughness: 0.7,
  });
  const containerPositions: Array<[number, number]> = [
    [-48, -26],
    [-48, 0],
    [-48, 26],
    [48, -26],
    [48, 0],
    [48, 26],
  ];
  for (const [x, z] of containerPositions) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 4), containerMat);
    c.position.set(x, 5, z);
    c.castShadow = true;
    group.add(c);
  }

  // Crane / antenna mast on side
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.8, 14, 8),
    new THREE.MeshStandardMaterial({ color: 0x404850, metalness: 0.7 }),
  );
  mast.position.set(-50, 10, -28);
  group.add(mast);

  const lightOn = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3040 }),
  );
  lightOn.position.set(-50, 17, -28);
  group.add(lightOn);

  // Catch zone marker on deck
  const catchRing = new THREE.Mesh(
    new THREE.RingGeometry(15, 16, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff5040,
      transparent: true,
      opacity: 0.7,
    }),
  );
  catchRing.rotation.x = -Math.PI / 2;
  catchRing.position.y = 3.08;
  group.add(catchRing);

  let time = 0;

  return {
    group,
    update(dt) {
      time += dt;
      const shader = (oceanMat as THREE.MeshStandardMaterial & {
        userData: { shader?: THREE.WebGLProgramParametersWithUniforms };
      }).userData.shader;
      if (shader?.uniforms?.uTime) {
        shader.uniforms.uTime.value = time;
      }
      // Bob the entire platform gently
      group.position.y = Math.sin(time * 0.4) * 0.4;
    },
  };
}
