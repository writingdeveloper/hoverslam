import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type CameraMode =
  | "tower"
  | "orbit"
  | "chase"
  | "cinematic"
  | "free"
  | "wide"
  | "world"
  | "rocket"
  | "external";

export type CameraRig = {
  camera: THREE.PerspectiveCamera;
  setMode(mode: CameraMode): void;
  getMode(): CameraMode;
  update(
    dt: number,
    towerPos: THREE.Vector3,
    boosterPos: THREE.Vector3 | undefined,
    phase: string,
  ): void;
  /** Enable/disable free-orbit mouse controls (only active in "free" mode). */
  setFreeEnabled(on: boolean): void;
  /** Trigger a screen-shake effect (amount in world units, duration in seconds). */
  shake(amount: number, duration: number): void;
};

export function createCameraRig(
  aspect: number,
  domElement: HTMLElement,
): CameraRig {
  const camera = new THREE.PerspectiveCamera(55, aspect, 0.5, 5000);
  camera.position.set(150, 110, 200);
  camera.lookAt(0, 70, 0);

  const orbit = new OrbitControls(camera, domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.minDistance = 30;
  orbit.maxDistance = 1500;
  orbit.maxPolarAngle = Math.PI * 0.49; // can't go below ground
  orbit.minPolarAngle = 0.05;
  orbit.target.set(0, 70, 0);
  orbit.enabled = false; // off by default

  let mode: CameraMode = "tower";
  let orbitAngle = 0;
  const tmpVec = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let lastBoosterY = 0;

  // Smoothed camera distance (used by "wide" auto-zoom)
  let wideDistance = 220;

  // ── Camera shake (additive offset after positioning) ──
  let shakeAmount = 0;
  let shakeDuration = 0;
  let shakeElapsed = 0;
  const shakeOffset = new THREE.Vector3();

  return {
    camera,
    setMode(m) {
      mode = m;
      orbit.enabled = m === "free";
    },
    getMode() {
      return mode;
    },
    setFreeEnabled(on) {
      orbit.enabled = on;
    },
    shake(amount, duration) {
      // Use max to prevent a small shake from cutting off a bigger one mid-burst
      if (amount > shakeAmount * (1 - shakeElapsed / Math.max(0.01, shakeDuration))) {
        shakeAmount = amount;
        shakeDuration = duration;
        shakeElapsed = 0;
      }
    },
    update(dt, towerPos, boosterPos, phase) {
      switch (mode) {
        case "free": {
          // OrbitControls handles everything; just update damping
          orbit.update();
          return;
        }
        case "orbit": {
          orbitAngle += dt * 0.15;
          const r = 220;
          camera.position.set(
            towerPos.x + Math.cos(orbitAngle) * r,
            120,
            towerPos.z + Math.sin(orbitAngle) * r,
          );
          lookAt.set(towerPos.x, 75, towerPos.z);
          camera.lookAt(lookAt);
          break;
        }
        case "tower": {
          const desired = tmpVec.set(
            towerPos.x + 140,
            105,
            towerPos.z + 180,
          );
          camera.position.lerp(desired, Math.min(1, dt * 3));
          lookAt.set(towerPos.x, 75, towerPos.z);
          camera.lookAt(lookAt);
          break;
        }
        case "chase": {
          if (boosterPos) {
            const desired = tmpVec.set(
              boosterPos.x + 60,
              boosterPos.y + 20,
              boosterPos.z + 90,
            );
            camera.position.lerp(desired, Math.min(1, dt * 2));
            lookAt.copy(boosterPos);
            camera.lookAt(lookAt);
          }
          break;
        }
        case "rocket": {
          // Mid-distance rocket cam — entire booster + immediate trail visible.
          // Distance scales slightly with altitude so the rocket stays framed.
          if (boosterPos) {
            const altFactor = 1 + Math.min(2, boosterPos.y / 1000);
            const dist = 90 * altFactor;
            const desired = tmpVec.set(
              boosterPos.x - dist * 0.5,
              boosterPos.y + 30,
              boosterPos.z - dist,
            );
            camera.position.lerp(desired, Math.min(1, dt * 5));
            // Aim at booster's mid-body so the full ~70m rocket is in frame
            lookAt.set(boosterPos.x, boosterPos.y + 30, boosterPos.z);
            camera.lookAt(lookAt);
          } else {
            const desired = tmpVec.set(towerPos.x + 140, 105, towerPos.z + 180);
            camera.position.lerp(desired, Math.min(1, dt * 3));
            camera.lookAt(towerPos.x, 75, towerPos.z);
          }
          break;
        }
        case "external": {
          // Slow cinematic orbit around the booster — always sees the whole rocket
          // from far enough to frame engines, body, AND nose at once.
          orbitAngle += dt * 0.12;
          const target = boosterPos ?? tmpVec.set(towerPos.x, 80, towerPos.z);
          const dist = 180;
          camera.position.set(
            target.x + Math.cos(orbitAngle) * dist,
            target.y + 40,
            target.z + Math.sin(orbitAngle) * dist,
          );
          lookAt.set(target.x, target.y + 30, target.z);
          camera.lookAt(lookAt);
          break;
        }
        case "cinematic": {
          orbitAngle += dt * 0.08;
          const mid = boosterPos
            ? tmpVec.set(
                (towerPos.x + boosterPos.x) / 2,
                (towerPos.y + boosterPos.y) / 2 + 40,
                (towerPos.z + boosterPos.z) / 2,
              )
            : tmpVec.set(towerPos.x, towerPos.y + 70, towerPos.z);
          const r = 230;
          camera.position.set(
            mid.x + Math.cos(orbitAngle) * r,
            mid.y + 30,
            mid.z + Math.sin(orbitAngle) * r,
          );
          camera.lookAt(mid);
          break;
        }
        case "world": {
          // High overview centered on world origin — shows all player slots
          orbitAngle += dt * 0.05;
          const r = 700;
          camera.position.set(
            Math.cos(orbitAngle) * r,
            450,
            Math.sin(orbitAngle) * r,
          );
          lookAt.set(0, 50, 0);
          camera.lookAt(lookAt);
          break;
        }
        case "wide": {
          // Auto-zoom: distance follows booster altitude
          let targetDist = 220;
          let targetHeight = 100;
          if (boosterPos) {
            const altFactor = Math.min(1.5, Math.max(0, boosterPos.y / 400));
            targetDist = 240 + altFactor * 600;
            targetHeight = boosterPos.y * 0.55 + 60;
            lastBoosterY = boosterPos.y;
          } else if (phase === "ascending" || phase === "launching") {
            targetDist = 350;
            targetHeight = 200;
          }
          wideDistance += (targetDist - wideDistance) * Math.min(1, dt * 1.5);
          camera.position.set(
            towerPos.x + wideDistance * 0.7,
            targetHeight,
            towerPos.z + wideDistance,
          );
          const focusY = boosterPos
            ? (boosterPos.y + 70) / 2
            : 100;
          lookAt.set(towerPos.x, focusY, towerPos.z);
          camera.lookAt(lookAt);
          break;
        }
      }
      void lastBoosterY;

      // ── Apply camera shake (additive) — easing out ──
      if (shakeAmount > 0 && shakeElapsed < shakeDuration) {
        shakeElapsed += dt;
        const t = Math.min(1, shakeElapsed / shakeDuration);
        const decay = (1 - t) * (1 - t); // ease-out quad
        const mag = shakeAmount * decay;
        // Random offset in screen space (X/Y of camera)
        shakeOffset.set(
          (Math.random() - 0.5) * 2 * mag,
          (Math.random() - 0.5) * 2 * mag,
          (Math.random() - 0.5) * 2 * mag * 0.4,
        );
        camera.position.add(shakeOffset);
        if (t >= 1) {
          shakeAmount = 0;
          shakeDuration = 0;
          shakeElapsed = 0;
        }
      }
    },
  };
}
