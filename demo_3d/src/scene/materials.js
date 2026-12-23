import * as THREE from 'three';

function createTileTexture(bgColor, lineColor, tiles = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete noise
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},0.025)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.5;
  const step = size / tiles;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArchitecturalMaterials() {
  const floorTex = createTileTexture('#272b33', '#323741', 6);
  const bathTex = createTileTexture('#2e333d', '#434a57', 10);

  return {
    floor: new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.08,
    }),
    bathFloor: new THREE.MeshStandardMaterial({
      map: bathTex,
      roughness: 0.55,
      metalness: 0.15,
    }),
    wall: new THREE.MeshPhysicalMaterial({
      color: 0x6b7280,
      roughness: 0.72,
      metalness: 0.05,
      clearcoat: 0.08,
    }),
    wallTrim: new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.5,
      metalness: 0.2,
    }),
    wardrobe: new THREE.MeshStandardMaterial({
      color: 0x49505c,
      roughness: 0.6,
      metalness: 0.1,
    }),
    wardrobeAccent: new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.45,
      metalness: 0.3,
    }),
    bedFrame: new THREE.MeshStandardMaterial({
      color: 0x3f4551,
      roughness: 0.65,
      metalness: 0.15,
    }),
    mattress: new THREE.MeshStandardMaterial({
      color: 0x717885,
      roughness: 0.88,
    }),
    blanket: new THREE.MeshStandardMaterial({
      color: 0x525866,
      roughness: 0.9,
    }),
    pillow: new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.85,
    }),
    deskTop: new THREE.MeshStandardMaterial({
      color: 0x646c7a,
      roughness: 0.45,
      metalness: 0.15,
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: 0x2b303a,
      roughness: 0.35,
      metalness: 0.7,
    }),
    doorFrame: new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.5,
    }),
    doorLeaf: new THREE.MeshPhysicalMaterial({
      color: 0x565e6b,
      roughness: 0.55,
      clearcoat: 0.15,
    }),
    doorIndicator: new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0x9ca3af,
      roughness: 0.2,
      clearcoat: 0.8,
    }),
  };
}
