import * as THREE from "three";

/** World-wide dirt plane (placed at origin once). */
export function createGround(): THREE.Group {
  const group = new THREE.Group();

  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e34,
    roughness: 0.98,
  });
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(3000, 48), dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0;
  dirt.receiveShadow = true;
  group.add(dirt);

  return group;
}

/**
 * Per-tower launch pad (concrete + painted markings).
 * Added as a child of each tower group so it follows the tower.
 */
export function createLaunchPad(): THREE.Group {
  const group = new THREE.Group();

  const padMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e45,
    roughness: 0.92,
    metalness: 0.05,
  });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(90, 48), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.01;
  pad.receiveShadow = true;
  group.add(pad);

  const markMat = new THREE.MeshBasicMaterial({ color: 0xf0c040 });

  // Cross markings
  const longMark = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.5), markMat);
  longMark.rotation.x = -Math.PI / 2;
  longMark.position.y = 0.02;
  group.add(longMark);

  const longMark2 = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 60), markMat);
  longMark2.rotation.x = -Math.PI / 2;
  longMark2.position.y = 0.02;
  group.add(longMark2);

  // Outer ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(40, 42, 48),
    markMat,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  // Catch zone ring (inner, brighter — shows arm reach)
  const catchRing = new THREE.Mesh(
    new THREE.RingGeometry(15, 16, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff5040,
      transparent: true,
      opacity: 0.7,
    }),
  );
  catchRing.rotation.x = -Math.PI / 2;
  catchRing.position.y = 0.03;
  group.add(catchRing);

  return group;
}
