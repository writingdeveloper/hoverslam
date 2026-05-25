/**
 * Optional asset loaders for HDRI environments + GLTF/GLB models.
 *
 * Drop files into `client/public/` and reference like `/assets/yourfile.hdr`.
 * If the file is missing, the game continues with procedural fallbacks.
 *
 * Recommended sources (CC0 / public domain):
 *  - HDRI: https://polyhaven.com/hdris/sunrise-sunset (Pure Sky variants are best for skybox)
 *  - 3D:   https://nasa3d.arc.nasa.gov/models (real spacecraft, public domain)
 *  - 3D:   https://www.opensource3dassets.com (curated CC0 GLB collection)
 *  - SFX:  https://pixabay.com/sound-effects/search/rocket/ (royalty-free, no attribution)
 *  - SFX:  https://freesound.org (filter by CC0 license)
 *
 * See ASSETS.md for a curated download list.
 */
import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export async function tryLoadHDRI(
  url: string,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options: { asBackground?: boolean; intensity?: number } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    new RGBELoader().load(
      url,
      (texture) => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envMap = pmrem.fromEquirectangular(texture).texture;
        scene.environment = envMap;
        scene.environmentIntensity = options.intensity ?? 0.8;
        if (options.asBackground) {
          scene.background = envMap;
        }
        texture.dispose();
        pmrem.dispose();
        console.log(`[assets] HDRI loaded: ${url}`);
        resolve(true);
      },
      undefined,
      (err) => {
        console.warn(`[assets] HDRI load failed (${url}) — using procedural sky.`, err);
        resolve(false);
      },
    );
  });
}

export async function tryLoadGLB(url: string): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    new GLTFLoader().load(
      url,
      (gltf) => {
        console.log(`[assets] GLB loaded: ${url}`);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        console.warn(`[assets] GLB load failed (${url}).`, err);
        resolve(null);
      },
    );
  });
}
