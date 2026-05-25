import * as THREE from "three";
import { OLM_OFFSET, type LaunchSiteType } from "@hoverslam/shared";
import { createTower, type TowerHandle } from "./render/tower.js";
import { createBooster, type BoosterHandle } from "./render/booster.js";
import {
  createSky,
  createClouds,
  createStars,
  createDistantMountains,
} from "./render/sky.js";
import { createGround } from "./render/ground.js";
import { createOLM, type LaunchPadHandle } from "./render/launchpad.js";
import {
  createLaunchpadEnvironment,
  type LaunchpadEnvironmentHandle,
} from "./render/launchpad-environment.js";
import {
  createGroundSite,
  createSeaSite,
  type SiteHandle,
} from "./render/sites.js";
import {
  createEngineFlame,
  createSmokeTrail,
  createExplosion,
  createCatchSparks,
} from "./render/effects.js";
import {
  createCameraRig,
  type CameraMode,
  type CameraRig,
} from "./render/camera.js";
import { createSpace, type SpaceHandle } from "./render/space.js";

export type BoosterPose = {
  x: number;
  y: number;
  z: number;
  rotation: number; // legacy yaw used by remote rigs
  rotPitch?: number;
  rotYaw?: number;
  rotRoll?: number;
  enginesOn: boolean;
  starshipStacked: boolean;
  rcsX?: number;
  rcsZ?: number;
};

export type ArmPose = {
  rotation: number;
  height: number;
  openness: number;
};

export type SceneHandle = {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  cameraRig: CameraRig;
  tower: TowerHandle;
  olm: LaunchPadHandle;
  booster: BoosterHandle;
  space: SpaceHandle;
  start(): void;
  stop(): void;
  setTowerPosition(
    x: number,
    z: number,
    angle: number,
    site: LaunchSiteType,
  ): void;
  setArmPose(p: ArmPose): void;
  setBoosterPose(p: BoosterPose | null): void;
  setOLMVenting(on: boolean): void;
  triggerExplosion(pos: THREE.Vector3): void;
  triggerCatchSuccess(pos: THREE.Vector3): void;
  setCameraMode(mode: CameraMode): void;
  getCameraMode(): CameraMode;
  setPhase(phase: string): void;
  getBoosterWorldPos(target: THREE.Vector3): THREE.Vector3;
};

export function initScene(container: HTMLElement): SceneHandle {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x5a7090, 0.00055);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const cameraRig = createCameraRig(
    container.clientWidth / container.clientHeight,
    renderer.domElement,
  );

  const sun = new THREE.DirectionalLight(0xfff2e0, 1.15);
  sun.position.set(200, 320, 160);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 50;
  sun.shadow.camera.far = 800;
  sun.shadow.camera.left = -250;
  sun.shadow.camera.right = 250;
  sun.shadow.camera.top = 300;
  sun.shadow.camera.bottom = -50;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(0xc8d8ff, 0x404048, 0.55);
  scene.add(hemi);

  scene.add(createSky());
  scene.add(createStars());
  scene.add(createDistantMountains());
  const clouds = createClouds();
  scene.add(clouds);

  scene.add(createGround());

  // Local tower + OLM + site (site swapped on join)
  const tower = createTower();
  scene.add(tower.group);

  const olm = createOLM();
  scene.add(olm.group);

  const padEnv: LaunchpadEnvironmentHandle = createLaunchpadEnvironment();
  scene.add(padEnv.group);

  let currentSite: SiteHandle = createGroundSite();
  scene.add(currentSite.group);

  const booster = createBooster();
  booster.group.visible = false;
  scene.add(booster.group);

  const engineFlame = createEngineFlame();
  booster.group.add(engineFlame.group);

  const smoke = createSmokeTrail();
  scene.add(smoke.group);
  const explosion = createExplosion();
  scene.add(explosion.group);
  const catchSparks = createCatchSparks();
  scene.add(catchSparks.group);

  // ── Space objects (sun, moon, ISS, satellites, debris, nebula) ─
  const space = createSpace();
  scene.add(space.group);

  const warningLight = tower.group.getObjectByName("warningLight") as
    | THREE.Mesh
    | undefined;
  const warningMat = warningLight?.material as
    | THREE.MeshBasicMaterial
    | undefined;

  window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    cameraRig.camera.aspect = w / h;
    cameraRig.camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  let raf = 0;
  let lastT = performance.now();
  const boosterWorldPos = new THREE.Vector3();
  const lastSmokePos = new THREE.Vector3();
  let boosterVisible = false;
  let timeAcc = 0;
  let currentPhase = "waiting";
  let towerSite: LaunchSiteType = "ground";

  const loop = () => {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    timeAcc += dt;

    booster.group.getWorldPosition(boosterWorldPos);

    cameraRig.update(
      dt,
      tower.group.position,
      boosterVisible ? boosterWorldPos : undefined,
      currentPhase,
      boosterVisible ? booster.group : undefined,
    );

    engineFlame.update(dt);
    smoke.update(dt);
    explosion.update(dt);
    catchSparks.update(dt);
    booster.update(dt); // animate RCS puffs + surface effects
    olm.update(dt);
    padEnv.update(dt);
    currentSite.update(dt);
    space.update(dt, cameraRig.camera.position.y);

    if (boosterVisible && booster.group.position.y > 1) {
      const movedDist = boosterWorldPos.distanceTo(lastSmokePos);
      if (movedDist > 3) {
        smoke.emit(boosterWorldPos, 2);
        lastSmokePos.copy(boosterWorldPos);
      }
    }

    clouds.rotation.y += dt * 0.004;

    if (warningMat) {
      const phase = (timeAcc % 1.5) / 1.5;
      const on = phase < 0.15;
      warningMat.color.setHex(on ? 0xff3050 : 0x401520);
    }

    renderer.render(scene, cameraRig.camera);
  };

  return {
    scene,
    renderer,
    cameraRig,
    tower,
    olm,
    booster,
    space,
    start: () => {
      if (!raf) {
        lastT = performance.now();
        loop();
      }
    },
    stop: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    setTowerPosition(x, z, angle, site) {
      tower.group.position.set(x, 0, z);
      tower.group.rotation.y = angle;
      const olmX = x + Math.cos(angle) * OLM_OFFSET;
      const olmZ = z + Math.sin(angle) * OLM_OFFSET;
      olm.group.position.set(olmX, 0, olmZ);
      // Surrounding environment (tank farm, lights, vehicles) sits at OLM
      // and orients with the tower so the tank farm always faces the same
      // side of the pad regardless of tower index.
      padEnv.group.position.set(olmX, 0, olmZ);
      padEnv.group.rotation.y = angle;

      // Swap site if changed
      if (site !== towerSite) {
        scene.remove(currentSite.group);
        currentSite = site === "sea" ? createSeaSite() : createGroundSite();
        scene.add(currentSite.group);
        towerSite = site;
      }
      // Site is centered at OLM position (where rocket sits)
      currentSite.group.position.set(olmX, 0, olmZ);
    },
    setArmPose(p) {
      tower.setArmRotation(p.rotation);
      tower.setArmHeight(p.height);
      tower.setArmOpenness(p.openness);
    },
    setBoosterPose(p) {
      if (!p) {
        booster.group.visible = false;
        boosterVisible = false;
        return;
      }
      booster.group.position.set(p.x, p.y, p.z);
      // Full 3-axis rotation when provided, else fall back to legacy yaw
      const px = p.rotPitch ?? 0;
      const py = p.rotRoll ?? 0; // mesh Y = axial spin
      const pz = p.rotYaw ?? p.rotation;
      booster.group.rotation.set(px, py, pz);
      booster.group.visible = true;
      boosterVisible = true;
      booster.setEnginesOn(p.enginesOn);
      booster.setStarshipStacked(p.starshipStacked);
      booster.setRcsFiring(p.rcsX ?? 0, p.rcsZ ?? 0);
      engineFlame.setIntensity(p.enginesOn ? 1 : 0);
    },
    setOLMVenting(on) {
      olm.setVenting(on);
    },
    triggerExplosion(pos) {
      explosion.trigger(pos);
      booster.group.visible = false;
      boosterVisible = false;
      cameraRig.shake(8, 0.6); // big shake on crash
    },
    triggerCatchSuccess(pos) {
      catchSparks.trigger(pos);
      cameraRig.shake(2.5, 0.25); // subtle "thump" on successful catch
    },
    setCameraMode(mode) {
      cameraRig.setMode(mode);
    },
    getCameraMode() {
      return cameraRig.getMode();
    },
    setPhase(phase) {
      currentPhase = phase;
    },
    getBoosterWorldPos(target) {
      booster.group.getWorldPosition(target);
      return target;
    },
  };
}
