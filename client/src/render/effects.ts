import * as THREE from "three";
import { BOOSTER_RADIUS } from "@hoverslam/shared";

// ─── Engine flame: stretched cone + flicker + point light ─────────
export type EngineFlame = {
  group: THREE.Group;
  setIntensity(i: number): void; // 0..1 (0 = off)
  update(dt: number): void;
};

export function createEngineFlame(): EngineFlame {
  const group = new THREE.Group();
  group.position.y = -1.5; // attaches below booster base

  // ── Outer plume (orange — methalox combustion products) ──
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xff7a18,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(BOOSTER_RADIUS * 1.3, 28, 24, 1, true),
    coneMat,
  );
  flame.rotation.x = Math.PI;
  flame.position.y = -14;
  group.add(flame);

  // ── Mid plume (yellow-orange transition) ──
  const midMat = new THREE.MeshBasicMaterial({
    color: 0xffc848,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mid = new THREE.Mesh(
    new THREE.ConeGeometry(BOOSTER_RADIUS * 0.85, 20, 16, 1, true),
    midMat,
  );
  mid.rotation.x = Math.PI;
  mid.position.y = -10;
  group.add(mid);

  // ── Inner core (blue-white — high-temp Raptor reflected light) ──
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xddf0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(BOOSTER_RADIUS * 0.5, 14, 12, 1, true),
    innerMat,
  );
  inner.rotation.x = Math.PI;
  inner.position.y = -7;
  group.add(inner);

  // ── Shock diamonds (Mach disks) — bright points along plume centerline ──
  const diamondGeo = new THREE.BufferGeometry();
  const DIAMOND_COUNT = 5;
  const diamondPositions = new Float32Array(DIAMOND_COUNT * 3);
  for (let i = 0; i < DIAMOND_COUNT; i++) {
    diamondPositions[i * 3] = 0;
    diamondPositions[i * 3 + 1] = -3 - i * 3.5; // spaced along plume
    diamondPositions[i * 3 + 2] = 0;
  }
  diamondGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(diamondPositions, 3),
  );
  const diamondMat = new THREE.PointsMaterial({
    color: 0xfff8e0,
    size: 4,
    transparent: true,
    opacity: 0,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const diamonds = new THREE.Points(diamondGeo, diamondMat);
  group.add(diamonds);

  // ── Spark particles streaming from engine ──
  const SPARK_COUNT = 50;
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkVel = new Float32Array(SPARK_COUNT * 3);
  const sparkLife = new Float32Array(SPARK_COUNT);
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkPositions[i * 3] = 99999;
    sparkLife[i] = 0;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(sparkPositions, 3),
  );
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffcc60,
    size: 1.5,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparks);
  let sparkIdx = 0;

  // ── Point lights for ground illumination ──
  const light = new THREE.PointLight(0xff8030, 0, 100, 2);
  light.position.y = -8;
  group.add(light);

  const innerLight = new THREE.PointLight(0xfff0c0, 0, 40, 2);
  innerLight.position.y = -3;
  group.add(innerLight);

  let intensity = 0;
  let time = 0;

  return {
    group,
    setIntensity(i) {
      intensity = THREE.MathUtils.clamp(i, 0, 1);
    },
    update(dt) {
      time += dt;
      // Flicker layered with subtle sine for that "live combustion" look
      const flick =
        0.85 +
        Math.sin(time * 47) * 0.05 +
        Math.sin(time * 23) * 0.03 +
        Math.random() * 0.07;
      const finalI = intensity * flick;

      coneMat.opacity = finalI * 0.75;
      midMat.opacity = finalI * 0.85;
      innerMat.opacity = finalI * 0.95;
      diamondMat.opacity = finalI * 0.9;
      light.intensity = finalI * 6;
      innerLight.intensity = finalI * 3;

      const stretch = 0.7 + intensity * 0.7;
      flame.scale.y = stretch;
      mid.scale.y = stretch * 0.85;
      inner.scale.y = stretch * 0.75;

      // Spawn sparks while burning
      if (intensity > 0.3) {
        const count = Math.round(intensity * 2);
        for (let n = 0; n < count; n++) {
          const i = sparkIdx;
          sparkIdx = (sparkIdx + 1) % SPARK_COUNT;
          sparkPositions[i * 3] = (Math.random() - 0.5) * BOOSTER_RADIUS;
          sparkPositions[i * 3 + 1] = -2;
          sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * BOOSTER_RADIUS;
          sparkVel[i * 3] = (Math.random() - 0.5) * 4;
          sparkVel[i * 3 + 1] = -15 - Math.random() * 20;
          sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 4;
          sparkLife[i] = 0.4 + Math.random() * 0.4;
        }
      }
      // Step sparks
      let anyAlive = false;
      for (let i = 0; i < SPARK_COUNT; i++) {
        if (sparkLife[i]! <= 0) continue;
        anyAlive = true;
        sparkLife[i] = Math.max(0, sparkLife[i]! - dt);
        sparkPositions[i * 3] = sparkPositions[i * 3]! + sparkVel[i * 3]! * dt;
        sparkPositions[i * 3 + 1] = sparkPositions[i * 3 + 1]! + sparkVel[i * 3 + 1]! * dt;
        sparkPositions[i * 3 + 2] = sparkPositions[i * 3 + 2]! + sparkVel[i * 3 + 2]! * dt;
        if (sparkLife[i]! <= 0) {
          sparkPositions[i * 3] = 99999;
        }
      }
      if (anyAlive) sparkGeo.attributes.position!.needsUpdate = true;
    },
  };
}

// ─── Smoke trail particle system ──────────────────────────────────
const MAX_SMOKE = 200;

export type SmokeTrail = {
  group: THREE.Group;
  emit(pos: THREE.Vector3, count?: number): void;
  update(dt: number): void;
};

export function createSmokeTrail(): SmokeTrail {
  const positions = new Float32Array(MAX_SMOKE * 3);
  const ages = new Float32Array(MAX_SMOKE);
  const sizes = new Float32Array(MAX_SMOKE);
  const velocities = new Float32Array(MAX_SMOKE * 3);

  for (let i = 0; i < MAX_SMOKE; i++) ages[i] = -1; // inactive

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.PointsMaterial({
    color: 0xcccccc,
    size: 8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  const group = new THREE.Group();
  group.add(points);

  let nextIdx = 0;

  return {
    group,
    emit(pos, count = 3) {
      for (let n = 0; n < count; n++) {
        const i = nextIdx;
        nextIdx = (nextIdx + 1) % MAX_SMOKE;
        positions[i * 3] = pos.x + (Math.random() - 0.5) * 2;
        positions[i * 3 + 1] = pos.y;
        positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 2;
        velocities[i * 3] = (Math.random() - 0.5) * 4;
        velocities[i * 3 + 1] = 2 + Math.random() * 3;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 4;
        ages[i] = 0;
        sizes[i] = 4 + Math.random() * 6;
      }
    },
    update(dt) {
      const maxAge = 2.5;
      for (let i = 0; i < MAX_SMOKE; i++) {
        if (ages[i] < 0) continue;
        ages[i] += dt;
        if (ages[i] > maxAge) {
          ages[i] = -1;
          positions[i * 3 + 1] = -1000; // hide
          continue;
        }
        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
        // expand
        sizes[i] += dt * 3;
      }
      geo.attributes.position!.needsUpdate = true;
      geo.attributes.size!.needsUpdate = true;
    },
  };
}

// ─── Explosion ────────────────────────────────────────────────────
const MAX_EXPLOSION = 300;

export type ExplosionFX = {
  group: THREE.Group;
  trigger(pos: THREE.Vector3): void;
  update(dt: number): void;
};

export function createExplosion(): ExplosionFX {
  const positions = new Float32Array(MAX_EXPLOSION * 3);
  const velocities = new Float32Array(MAX_EXPLOSION * 3);
  const ages = new Float32Array(MAX_EXPLOSION);
  for (let i = 0; i < MAX_EXPLOSION; i++) ages[i] = -1;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xffaa20,
    size: 4,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  const group = new THREE.Group();
  group.add(points);

  // Flash light
  const flash = new THREE.PointLight(0xffaa44, 0, 200, 2);
  group.add(flash);
  let flashTime = -1;

  return {
    group,
    trigger(pos) {
      for (let i = 0; i < MAX_EXPLOSION; i++) {
        positions[i * 3] = pos.x;
        positions[i * 3 + 1] = pos.y;
        positions[i * 3 + 2] = pos.z;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 15 + Math.random() * 35;
        velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        velocities[i * 3 + 1] = Math.cos(phi) * speed;
        velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
        ages[i] = 0;
      }
      flash.position.copy(pos);
      flash.intensity = 30;
      flashTime = 0;
    },
    update(dt) {
      const maxAge = 2;
      for (let i = 0; i < MAX_EXPLOSION; i++) {
        if (ages[i] < 0) continue;
        ages[i] += dt;
        if (ages[i] > maxAge) {
          ages[i] = -1;
          positions[i * 3 + 1] = -1000;
          continue;
        }
        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt - 30 * dt * ages[i];
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
      }
      geo.attributes.position!.needsUpdate = true;
      mat.opacity = 0.95;

      if (flashTime >= 0) {
        flashTime += dt;
        flash.intensity = Math.max(0, 30 * (1 - flashTime / 0.3));
        if (flashTime > 0.3) flashTime = -1;
      }
    },
  };
}

// ─── Catch success sparks ─────────────────────────────────────────
export function createCatchSparks(): ExplosionFX {
  const fx = createExplosion();
  // Reuse explosion but with greenish-white color
  const points = fx.group.children[0] as THREE.Points;
  (points.material as THREE.PointsMaterial).color.setHex(0x80ffaa);
  (points.material as THREE.PointsMaterial).size = 3;
  return fx;
}
