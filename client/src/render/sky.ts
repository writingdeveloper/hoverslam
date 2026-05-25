import * as THREE from "three";

export function createSky(): THREE.Mesh {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(2000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0a1228) },
        midColor: { value: new THREE.Color(0x4a6b9a) },
        horizonColor: { value: new THREE.Color(0xe89868) },
        sunDir: { value: new THREE.Vector3(0.4, 0.35, 0.6).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 base = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          base = mix(base, topColor, smoothstep(0.25, 0.85, h));
          float sun = pow(max(dot(dir, sunDir), 0.0), 64.0);
          base += vec3(1.0, 0.85, 0.7) * sun * 0.5;
          gl_FragColor = vec4(base, 1.0);
        }
      `,
    }),
  );
  sky.name = "sky";
  return sky;
}

export function createClouds(): THREE.Group {
  const group = new THREE.Group();

  // Two layers of clouds at different altitudes for depth
  for (const [count, layerAlt, alpha, sizeRange] of [
    [50, 160, 0.35, [40, 70]],
    [30, 320, 0.22, [80, 140]],
  ] as const) {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xfff5e8,
      transparent: true,
      opacity: alpha,
      depthWrite: false,
    });
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 500 + Math.random() * 1200;
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(
          sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
          8,
          6,
        ),
        cloudMat,
      );
      cloud.position.set(
        Math.cos(angle) * dist,
        layerAlt + Math.random() * 80,
        Math.sin(angle) * dist,
      );
      cloud.scale.y = 0.25;
      group.add(cloud);
    }
  }
  return group;
}

export function createStars(): THREE.Points {
  // Star field across upper hemisphere — visible at high altitude
  const N = 1500;
  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const sizes = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // Distributed across upper hemisphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random()); // 0..π/2 (upper)
    const r = 1800;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) + 50;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    // Slight color variation: white to slightly blue/yellow
    const tint = Math.random();
    if (tint < 0.7) {
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 1;
      colors[i * 3 + 2] = 1;
    } else if (tint < 0.85) {
      colors[i * 3] = 0.8;
      colors[i * 3 + 1] = 0.85;
      colors[i * 3 + 2] = 1;
    } else {
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 0.9;
      colors[i * 3 + 2] = 0.75;
    }
    sizes[i] = 0.5 + Math.random() * 1.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.PointsMaterial({
    size: 2.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = "stars";
  return points;
}

export function createDistantMountains(): THREE.Mesh {
  // Low-poly silhouette of distant mountains around the horizon
  const segments = 64;
  const radius = 1600;
  const positions: number[] = [];
  const indices: number[] = [];
  const rng = (i: number) =>
    Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const h = 40 + rng(i) * 80;
    // base vertex (y=0)
    positions.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    // peak vertex
    positions.push(Math.cos(angle) * radius, h, Math.sin(angle) * radius);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x1a2030,
    fog: true,
  });
  return new THREE.Mesh(geo, mat);
}
