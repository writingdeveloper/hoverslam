import * as THREE from "three";
import { OLM_OFFSET, type LaunchSiteType } from "@hoverslam/shared";
import { createTower, type TowerHandle } from "./tower.js";
import { createOLM, type LaunchPadHandle } from "./launchpad.js";
import { createBooster, type BoosterHandle } from "./booster.js";
import {
  createGroundSite,
  createSeaSite,
  type SiteHandle,
} from "./sites.js";

/**
 * Visual rig for a remote player — tower + OLM + booster.
 * The rig manages its own scene attachment via attach()/detach().
 *
 * Tower/OLM positions are world-fixed (set on creation).
 * Booster position comes in world coordinates per state update.
 */
export type RemotePlayerRig = {
  attach(scene: THREE.Scene): void;
  detach(scene: THREE.Scene): void;
  setArmPose(rotation: number, height: number, openness: number): void;
  setBoosterPose(
    pose:
      | {
          x: number;
          y: number;
          z: number;
          rotation: number;
          enginesOn: boolean;
          starshipStacked: boolean;
        }
      | null,
  ): void;
  update(dt: number): void;
  readonly tower: TowerHandle;
  readonly olm: LaunchPadHandle;
  readonly booster: BoosterHandle;
};

export function createRemotePlayerRig(
  towerX: number,
  towerZ: number,
  towerAngle: number,
  site: LaunchSiteType,
): RemotePlayerRig {
  const tower = createTower();
  tower.group.position.set(towerX, 0, towerZ);
  tower.group.rotation.y = towerAngle;

  const olm = createOLM();
  const olmX = towerX + Math.cos(towerAngle) * OLM_OFFSET;
  const olmZ = towerZ + Math.sin(towerAngle) * OLM_OFFSET;
  olm.group.position.set(olmX, 0, olmZ);

  const siteHandle: SiteHandle =
    site === "sea" ? createSeaSite() : createGroundSite();
  siteHandle.group.position.set(olmX, 0, olmZ);

  const booster = createBooster();
  booster.group.visible = false;

  return {
    tower,
    olm,
    booster,
    attach(scene) {
      scene.add(siteHandle.group);
      scene.add(tower.group);
      scene.add(olm.group);
      scene.add(booster.group);
    },
    detach(scene) {
      scene.remove(siteHandle.group);
      scene.remove(tower.group);
      scene.remove(olm.group);
      scene.remove(booster.group);
      for (const root of [
        siteHandle.group,
        tower.group,
        olm.group,
        booster.group,
      ]) {
        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            if (Array.isArray(child.material))
              child.material.forEach((m) => m.dispose());
            else child.material.dispose();
          }
        });
      }
    },
    setArmPose(rotation, height, openness) {
      tower.setArmRotation(rotation);
      tower.setArmHeight(height);
      tower.setArmOpenness(openness);
    },
    setBoosterPose(pose) {
      if (!pose) {
        booster.group.visible = false;
        return;
      }
      booster.group.position.set(pose.x, pose.y, pose.z);
      booster.group.rotation.y = pose.rotation;
      booster.group.visible = true;
      booster.setEnginesOn(pose.enginesOn);
      booster.setStarshipStacked(pose.starshipStacked);
    },
    update(dt) {
      olm.update(dt);
      siteHandle.update(dt);
    },
  };
}
