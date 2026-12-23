import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Html } from '@react-three/drei';
import { WifiCoverage } from './WifiCoverage.jsx';

// Cleanly mounted on corridor-facing side of R1 south wall (z = -2.6)
export const ROUTER_POS = [2.35, 1.55, -2.42];

export const POINTS_3D = {
  R1: {
    A: [3.65, 0.03, -3.15],
    B: [2.85, 0.03, -4.35],
    C: [4.15, 0.03, -5.65],
  },
  R2: {
    A: [0.55, 0.03, -2.15],
    B: [-0.65, 0.03, -4.35],
    C: [-0.75, 0.03, -6.55],
  },
  R3: {
    A: [0.45, 0.03, 3.35],
    B: [-0.55, 0.03, 6.0],
    C: [-0.35, 0.03, 8.65],
  },
};

export const CAMERA_PRESETS = {
  overview: { pos: [12.5, 14.0, 12.0], target: [0.8, 0.4, 1.0] },
  R1: { pos: [7.5, 6.0, -0.8], target: [3.75, 0.4, -4.5] },
  R2: { pos: [3.2, 6.8, -0.4], target: [-0.75, 0.4, -4.5] },
  R3: { pos: [4.5, 7.8, 11.2], target: [-1.35, 0.4, 6.0] },
  entrance: { pos: [11.0, 5.2, 2.2], target: [5.5, 0.5, -1.5] },
};

function getTimeLighting(hour) {
  if (hour >= 7 && hour < 17) {
    return {
      bg: '#c8d2de',
      hemiSky: '#ffffff',
      hemiGround: '#7a756c',
      hemiInt: 0.95,
      dirColor: '#fff8ec',
      dirInt: 1.35,
      lampInt: 0.0,
      lampEmissive: 0.05,
      windowColor: '#e6f2ff',
    };
  }
  if ((hour >= 17 && hour < 20) || (hour >= 5 && hour < 7)) {
    return {
      bg: '#2b2836',
      hemiSky: '#ffb88c',
      hemiGround: '#322f3a',
      hemiInt: 0.65,
      dirColor: '#ffbe8a',
      dirInt: 0.85,
      lampInt: 0.75,
      lampEmissive: 0.95,
      windowColor: '#fbbf80',
    };
  }
  return {
    bg: '#0c0e14',
    hemiSky: '#3b4a6b',
    hemiGround: '#141720',
    hemiInt: 0.38,
    dirColor: '#8ba4d6',
    dirInt: 0.42,
    lampInt: 1.55,
    lampEmissive: 1.45,
    windowColor: '#1e293b',
  };
}

function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b48f69';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  for (let y = 0; y < 256; y += plankH) {
    const shade = (Math.random() - 0.5) * 14;
    ctx.fillStyle = `rgb(${180 + shade}, ${143 + shade * 0.8}, ${105 + shade * 0.6})`;
    ctx.fillRect(0, y, 256, plankH - 1);
    ctx.fillStyle = 'rgba(70, 48, 30, 0.22)';
    ctx.fillRect(0, y + plankH - 1, 256, 1);
    const joint = ((y / plankH) % 2) * 128 + 64;
    ctx.fillRect(joint, y, 1, plankH);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTileTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfd5dc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#aeb6c0';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function useSharedMaterials() {
  return useMemo(() => {
    const woodTex = createWoodTexture();
    const bathTex = createTileTexture();
    return {
      woodFloor: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7, metalness: 0.04 }),
      bathFloor: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.38, metalness: 0.08 }),
      plinth: new THREE.MeshStandardMaterial({ color: '#1f2229', roughness: 0.85, metalness: 0.08 }),
      wall: new THREE.MeshStandardMaterial({ color: '#e2ddd4', roughness: 0.82 }),
      wallCap: new THREE.MeshStandardMaterial({ color: '#2b2f37', roughness: 0.55 }),
      baseboard: new THREE.MeshStandardMaterial({ color: '#3b404a', roughness: 0.58 }),
      woodDark: new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.62 }),
      woodLight: new THREE.MeshStandardMaterial({ color: '#a07b58', roughness: 0.58 }),
      metalDark: new THREE.MeshStandardMaterial({ color: '#22262d', roughness: 0.32, metalness: 0.78 }),
      metalTitanium: new THREE.MeshStandardMaterial({ color: '#3a414c', roughness: 0.28, metalness: 0.85 }),
      metalChrome: new THREE.MeshStandardMaterial({ color: '#bac2cb', roughness: 0.22, metalness: 0.88 }),
      sheetWhite: new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.88 }),
      pillow: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }),
      blanketSlate: new THREE.MeshStandardMaterial({ color: '#4d5c6b', roughness: 0.9 }),
      blanketSage: new THREE.MeshStandardMaterial({ color: '#556e62', roughness: 0.9 }),
      blanketTerracotta: new THREE.MeshStandardMaterial({ color: '#945a4e', roughness: 0.9 }),
      rugNeutral: new THREE.MeshStandardMaterial({ color: '#6e6961', roughness: 0.95 }),
      doorLeaf: new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.55 }),
      doorFrame: new THREE.MeshStandardMaterial({ color: '#363b44', roughness: 0.55 }),
      ceramic: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.2 }),
      mirror: new THREE.MeshStandardMaterial({ color: '#dce6ef', roughness: 0.08, metalness: 0.9 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#b8d8e8', transparent: true, opacity: 0.32, roughness: 0.1 }),
      chairFabric: new THREE.MeshStandardMaterial({ color: '#363b45', roughness: 0.85 }),
      screenGlow: new THREE.MeshStandardMaterial({ color: '#93c5fd', emissive: '#3b82f6', emissiveIntensity: 0.5 }),
      lampShade: new THREE.MeshStandardMaterial({ color: '#f5e6c8', emissive: '#f59e0b', emissiveIntensity: 0.05 }),
      potTerracotta: new THREE.MeshStandardMaterial({ color: '#9c6248', roughness: 0.78 }),
      foliageDark: new THREE.MeshStandardMaterial({ color: '#3f624d', roughness: 0.82 }),
      foliageLight: new THREE.MeshStandardMaterial({ color: '#4d7c5f', roughness: 0.8 }),
      bookBlue: new THREE.MeshStandardMaterial({ color: '#4a6b8a', roughness: 0.7 }),
      bookCream: new THREE.MeshStandardMaterial({ color: '#dfd6c7', roughness: 0.75 }),
      bookRust: new THREE.MeshStandardMaterial({ color: '#8f4d43', roughness: 0.72 }),
    };
  }, []);
}

function FoundationSlab({ mats }) {
  const m = 0.16;
  const blocks = [
    [1.5 - m, -6.5 - m, 6.0 + m, -2.6 + m],   // R1
    [-3.0 - m, -7.5 - m, 1.5 + m, -1.5 + m],  // R2
    [-4.2 - m, -1.5 - m, 1.5 + m, 2.5 + m],   // Bath + Corridor
    [1.5 - m, -2.6 - m, 9.2 + m, -0.1 + m],   // Entrance
    [-4.2 - m, 2.5 - m, 1.5 + m, 9.5 + m],    // R3
  ];
  return (
    <group>
      {blocks.map(([x1, z1, x2, z2], i) => (
        <mesh
          key={i}
          position={[(x1 + x2) / 2, -0.22, (z1 + z2) / 2]}
          receiveShadow
          material={mats.plinth}
        >
          <boxGeometry args={[x2 - x1, 0.24, z2 - z1]} />
        </mesh>
      ))}
    </group>
  );
}

function Floor({ x1, z1, x2, z2, roomName, mat, onFloorClick }) {
  const w = Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1);
  return (
    <mesh
      position={[(x1 + x2) / 2, -0.05, (z1 + z2) / 2]}
      receiveShadow
      material={mat}
      onClick={(e) => {
        if (roomName) {
          e.stopPropagation();
          onFloorClick(roomName, e.point.x, e.point.z);
        }
      }}
    >
      <boxGeometry args={[w, 0.1, d]} />
    </mesh>
  );
}

function Wall({ x1, z1, x2, z2, mats, h = 2.15, t = 0.14 }) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = -Math.atan2(dz, dx);
  return (
    <group position={[(x1 + x2) / 2, 0, (z1 + z2) / 2]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow material={mats.wall}>
        <boxGeometry args={[len, h, t]} />
      </mesh>
      <mesh position={[0, h + 0.02, 0]} material={mats.wallCap}>
        <boxGeometry args={[len + 0.01, 0.04, t + 0.02]} />
      </mesh>
      <mesh position={[0, 0.05, 0]} material={mats.baseboard}>
        <boxGeometry args={[len + 0.01, 0.1, t + 0.015]} />
      </mesh>
    </group>
  );
}

function WindowUnit({ x, z, rotY = 0, w = 1.6, mats, windowMat }) {
  return (
    <group position={[x, 1.32, z]} rotation={[0, rotY, 0]}>
      <mesh material={mats.doorFrame}>
        <boxGeometry args={[w, 0.95, 0.17]} />
      </mesh>
      <mesh material={windowMat}>
        <boxGeometry args={[w - 0.12, 0.82, 0.18]} />
      </mesh>
    </group>
  );
}

function Door({ x1, z1, x2, z2, mats, h = 1.95 }) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = -Math.atan2(dz, dx);
  return (
    <group>
      <mesh position={[x1, h / 2, z1]} material={mats.doorFrame}>
        <boxGeometry args={[0.16, h, 0.16]} />
      </mesh>
      <mesh position={[x2, h / 2, z2]} material={mats.doorFrame}>
        <boxGeometry args={[0.16, h, 0.16]} />
      </mesh>
      <group position={[x1, 0, z1]} rotation={[0, rotY + 0.42, 0]}>
        <mesh position={[len * 0.48, h / 2, 0]} castShadow material={mats.doorLeaf}>
          <boxGeometry args={[len * 0.9, h, 0.045]} />
        </mesh>
        <mesh position={[len * 0.82, 0.95, 0]} material={mats.metalChrome}>
          <boxGeometry args={[0.08, 0.025, 0.09]} />
        </mesh>
      </group>
    </group>
  );
}

function Wardrobe({ x, z, w, d, mats, h = 1.8 }) {
  const rotY = w < d ? Math.PI / 2 : 0;
  const width = Math.max(w, d);
  const depth = Math.min(w, d);
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <RoundedBox args={[width, h, depth]} radius={0.02} smoothness={2} position={[0, h / 2, 0]} castShadow receiveShadow material={mats.woodDark} />
      <mesh position={[0, h / 2, depth / 2 + 0.005]} material={mats.metalDark}>
        <boxGeometry args={[0.012, h - 0.12, 0.01]} />
      </mesh>
      {[-0.08, 0.08].map((hx, i) => (
        <mesh key={i} position={[hx, h * 0.52, depth / 2 + 0.018]} material={mats.metalChrome}>
          <boxGeometry args={[0.015, 0.14, 0.02]} />
        </mesh>
      ))}
    </group>
  );
}

function SixCellWardrobe({ x, z, mats }) {
  const totalW = 2.1;
  const totalH = 1.85;
  const depth = 0.58;
  const cols = 3;
  const rows = 2;
  const cellW = (totalW - 0.12) / cols;
  const cellH = (totalH - 0.14) / rows;

  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[totalW, totalH, depth]} radius={0.02} smoothness={2} position={[0, totalH / 2, 0]} castShadow receiveShadow material={mats.woodDark} />
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((__, c) => {
          const cx = -totalW / 2 + 0.06 + cellW * (c + 0.5);
          const cy = 0.08 + cellH * (r + 0.5);
          return (
            <group key={`${r}-${c}`} position={[cx, cy, depth / 2]}>
              <RoundedBox args={[cellW - 0.03, cellH - 0.03, 0.025]} radius={0.01} smoothness={1} position={[0, 0, 0.012]} material={mats.woodLight} />
              <mesh position={[cellW * 0.32, 0, 0.032]} material={mats.metalChrome}>
                <boxGeometry args={[0.018, 0.09, 0.018]} />
              </mesh>
            </group>
          );
        })
      )}
    </group>
  );
}

function Desk({ x, z, w, d, mats, h = 0.75, hasLamp = false, flip = false }) {
  const horizontal = w >= d;
  const deskW = horizontal ? w : d;
  const deskD = horizontal ? d : w;
  const rotY = (horizontal ? 0 : Math.PI / 2) + (flip ? Math.PI : 0);

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <RoundedBox args={[deskW, 0.045, deskD]} radius={0.012} smoothness={2} position={[0, h, 0]} castShadow receiveShadow material={mats.woodLight} />
      {[
        [-deskW / 2 + 0.05, -deskD / 2 + 0.05],
        [deskW / 2 - 0.05, -deskD / 2 + 0.05],
        [-deskW / 2 + 0.05, deskD / 2 - 0.05],
        [deskW / 2 - 0.05, deskD / 2 - 0.05],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, h / 2, lz]} castShadow material={mats.metalDark}>
          <boxGeometry args={[0.04, h, 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.03, 0]} material={mats.metalDark}>
        <boxGeometry args={[0.34, 0.015, 0.23]} />
      </mesh>
      <mesh position={[0, h + 0.13, -0.1]} rotation={[-0.22, 0, 0]} material={mats.screenGlow}>
        <boxGeometry args={[0.32, 0.19, 0.012]} />
      </mesh>
      {hasLamp && (
        <group position={[deskW * 0.34, h + 0.025, -deskD * 0.24]}>
          <mesh material={mats.metalDark}>
            <cylinderGeometry args={[0.06, 0.07, 0.02, 12]} />
          </mesh>
          <mesh position={[0, 0.16, 0]} material={mats.metalDark}>
            <cylinderGeometry args={[0.012, 0.012, 0.3, 8]} />
          </mesh>
          <mesh position={[0, 0.31, 0.03]} material={mats.lampShade}>
            <coneGeometry args={[0.08, 0.1, 14]} />
          </mesh>
        </group>
      )}
      <group position={[0, 0, deskD / 2 + 0.22]}>
        <RoundedBox args={[0.42, 0.05, 0.4]} radius={0.02} smoothness={2} position={[0, 0.45, 0]} material={mats.chairFabric} castShadow />
        <RoundedBox args={[0.4, 0.36, 0.04]} radius={0.02} smoothness={2} position={[0, 0.68, 0.18]} material={mats.chairFabric} castShadow />
        <mesh position={[0, 0.22, 0]} material={mats.metalDark}>
          <cylinderGeometry args={[0.025, 0.025, 0.44, 8]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} material={mats.metalDark}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 12]} />
        </mesh>
      </group>
    </group>
  );
}

function Bed({ x, z, w, d, mats, blanketMat }) {
  const horizontal = w > d;
  const bedLen = Math.max(w, d);
  const bedWid = Math.min(w, d);
  const rotY = horizontal ? 0 : -Math.PI / 2;

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <RoundedBox args={[bedLen, 0.2, bedWid]} radius={0.02} smoothness={2} position={[0, 0.14, 0]} castShadow receiveShadow material={mats.woodDark} />
      <RoundedBox args={[0.06, 0.72, bedWid]} radius={0.02} smoothness={2} position={[-bedLen / 2 + 0.03, 0.38, 0]} castShadow material={mats.woodDark} />
      <RoundedBox args={[bedLen - 0.1, 0.15, bedWid - 0.06]} radius={0.03} smoothness={2} position={[0.03, 0.3, 0]} castShadow material={mats.sheetWhite} />
      <RoundedBox args={[bedLen * 0.62, 0.045, bedWid - 0.02]} radius={0.02} smoothness={2} position={[bedLen * 0.16, 0.38, 0]} material={blanketMat} />
      <RoundedBox args={[0.34, 0.09, bedWid * 0.66]} radius={0.03} smoothness={2} position={[-bedLen / 2 + 0.28, 0.41, 0]} material={mats.pillow} />
    </group>
  );
}

function PottedPlant({ x, z, mats }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow material={mats.potTerracotta}>
        <cylinderGeometry args={[0.13, 0.1, 0.28, 12]} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow material={mats.foliageDark}>
        <dodecahedronGeometry args={[0.16, 0]} />
      </mesh>
      <mesh position={[0.09, 0.44, 0.05]} castShadow material={mats.foliageLight}>
        <dodecahedronGeometry args={[0.12, 0]} />
      </mesh>
      <mesh position={[-0.08, 0.42, -0.05]} castShadow material={mats.foliageDark}>
        <dodecahedronGeometry args={[0.11, 0]} />
      </mesh>
    </group>
  );
}

function WallShelf({ x, y, z, rotY = 0, mats }) {
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]}>
      <mesh castShadow receiveShadow material={mats.woodDark}>
        <boxGeometry args={[0.2, 0.04, 1.05]} />
      </mesh>
      {/* Tiny stylized books */}
      <mesh position={[0.01, 0.11, -0.3]} material={mats.bookBlue}>
        <boxGeometry args={[0.13, 0.18, 0.045]} />
      </mesh>
      <mesh position={[0.01, 0.1, -0.24]} material={mats.bookCream}>
        <boxGeometry args={[0.13, 0.16, 0.04]} />
      </mesh>
      <mesh position={[0.01, 0.12, -0.18]} material={mats.bookRust}>
        <boxGeometry args={[0.13, 0.2, 0.05]} />
      </mesh>
      <mesh position={[0.01, 0.1, 0.2]} material={mats.bookCream}>
        <boxGeometry args={[0.13, 0.16, 0.045]} />
      </mesh>
      <mesh position={[0.01, 0.11, 0.26]} material={mats.bookBlue}>
        <boxGeometry args={[0.13, 0.18, 0.05]} />
      </mesh>
    </group>
  );
}

function RouterUnit({ position, band, mats }) {
  const activityRef = useRef();
  const led5Ref = useRef();
  const led24Ref = useRef();
  const bandHex = band === '5 GHz' ? '#38bdf8' : '#f59e0b';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (activityRef.current) {
      const pulse = Math.sin(t * 9.0) > 0.2 ? 1.0 : 0.2;
      activityRef.current.opacity = pulse;
    }
    if (led5Ref.current) {
      led5Ref.current.opacity = band === '5 GHz' ? 0.95 : 0.22;
    }
    if (led24Ref.current) {
      led24Ref.current.opacity = band === '2.4 GHz' ? 0.95 : 0.22;
    }
  });

  const antennaXs = [-0.18, -0.07, 0.07, 0.18];
  const antennaTilts = [-0.22, -0.08, 0.08, 0.22];

  return (
    <group position={position}>
      {/* Wall-mount bracket connecting to R1 south wall (z = -2.6 -> -2.53 surface) */}
      <mesh position={[0, 0, -0.14]} castShadow material={mats.metalDark}>
        <boxGeometry args={[0.26, 0.11, 0.06]} />
      </mesh>
      {/* Chamfered titanium chassis */}
      <RoundedBox args={[0.48, 0.085, 0.26]} radius={0.022} smoothness={2} castShadow material={mats.metalTitanium} />
      {/* Subtle metallic top vent strip */}
      <mesh position={[0, 0.044, -0.02]} material={mats.metalDark}>
        <boxGeometry args={[0.36, 0.006, 0.08]} />
      </mesh>
      {/* 4 angled dual-band antennas with glowing ring collars */}
      {antennaXs.map((ax, i) => (
        <group key={i} position={[ax, 0.03, -0.1]} rotation={[-0.14, 0, antennaTilts[i]]}>
          <mesh position={[0, 0.145, 0]} castShadow material={mats.metalDark}>
            <cylinderGeometry args={[0.011, 0.016, 0.29, 10]} />
          </mesh>
          <mesh position={[0, 0.245, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.018, 10]} />
            <meshBasicMaterial color={bandHex} />
          </mesh>
        </group>
      ))}
      {/* Front status LEDs: Power, 2.4G, 5G, Activity */}
      <mesh position={[-0.13, 0.005, 0.132]}>
        <boxGeometry args={[0.032, 0.014, 0.008]} />
        <meshBasicMaterial color="#34d399" />
      </mesh>
      <mesh position={[-0.045, 0.005, 0.132]}>
        <boxGeometry args={[0.032, 0.014, 0.008]} />
        <meshBasicMaterial ref={led24Ref} color="#f59e0b" transparent opacity={0.22} />
      </mesh>
      <mesh position={[0.045, 0.005, 0.132]}>
        <boxGeometry args={[0.032, 0.014, 0.008]} />
        <meshBasicMaterial ref={led5Ref} color="#38bdf8" transparent opacity={0.95} />
      </mesh>
      <mesh position={[0.13, 0.005, 0.132]}>
        <boxGeometry args={[0.032, 0.014, 0.008]} />
        <meshBasicMaterial ref={activityRef} color="#e0f2fe" transparent opacity={1.0} />
      </mesh>
    </group>
  );
}

function RoomLabel({ text, position }) {
  return (
    <Html position={position} center distanceFactor={15} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          background: 'rgba(18, 20, 24, 0.82)',
          border: '1px solid rgba(255,255,255,0.14)',
          color: '#f3f4f6',
          padding: '3px 9px',
          borderRadius: '6px',
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.02em',
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </Html>
  );
}

function SpeedCallout({ label, speed, signal, band, timeLabel }) {
  const quality = speed >= 50 ? ['Отличный', '#34d399'] : speed >= 25 ? ['Средний', '#fbbf24'] : ['Слабый', '#f87171'];
  return (
    <Html position={[0, 0.96, 0]} center distanceFactor={12} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="marker-callout">
        <div className="marker-callout-top">
          <span>{label}</span>
          <span style={{ color: quality[1], fontWeight: 600 }}>● {quality[0]}</span>
        </div>
        <div className="marker-callout-speed">{speed.toFixed(1)} Мбит/с</div>
        <div className="marker-callout-meta">
          <span>{signal}% · {band}</span>
          <span>{timeLabel}</span>
        </div>
      </div>
    </Html>
  );
}

function ActiveLocationPin({ position, label, speed, signal, band, timeLabel }) {
  const ringRef = useRef();
  const rippleRef = useRef();
  const pinGroupRef = useRef();
  const dropOffsetRef = useRef(0.35);

  useEffect(() => {
    dropOffsetRef.current = 0.35;
  }, [position[0], position[2], label]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 3.5) * 0.1;
      ringRef.current.scale.set(s, s, 1);
    }
    if (rippleRef.current) {
      const p = (t * 0.65) % 1;
      rippleRef.current.scale.set(0.8 + p * 2.2, 0.8 + p * 2.2, 1);
      rippleRef.current.material.opacity = (1 - p) * 0.65;
    }
    if (pinGroupRef.current) {
      dropOffsetRef.current = THREE.MathUtils.lerp(dropOffsetRef.current, 0, Math.min(1, delta * 9.0));
      pinGroupRef.current.position.y = dropOffsetRef.current;
    }
  });

  const accent = speed >= 50 ? '#34d399' : speed >= 25 ? '#fbbf24' : '#f87171';

  return (
    <group position={[position[0], 0.03, position[2]]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[0.2, 0.27, 32]} />
        <meshBasicMaterial color={accent} side={THREE.DoubleSide} transparent opacity={0.95} />
      </mesh>
      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 0]}>
        <ringGeometry args={[0.22, 0.26, 32]} />
        <meshBasicMaterial color={accent} side={THREE.DoubleSide} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <circleGeometry args={[0.15, 24]} />
        <meshBasicMaterial color={accent} transparent opacity={0.32} />
      </mesh>
      <group ref={pinGroupRef}>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.72, 10]} />
          <meshBasicMaterial color={accent} />
        </mesh>
        <mesh position={[0, 0.74, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <SpeedCallout label={label} speed={speed} signal={signal} band={band} timeLabel={timeLabel} />
      </group>
    </group>
  );
}

function EnvironmentLighting({ hour, lampShadeMat }) {
  const { scene } = useThree();
  const hemiRef = useRef();
  const dirRef = useRef();
  const r1LampRef = useRef();
  const r2LampRef = useRef();
  const r3LampRef = useRef();

  const target = useMemo(() => getTimeLighting(hour), [hour]);
  const bgTarget = useMemo(() => new THREE.Color(), []);
  const skyTarget = useMemo(() => new THREE.Color(), []);
  const dirTarget = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 4.0);
    bgTarget.set(target.bg);
    if (scene.background) scene.background.lerp(bgTarget, k);

    if (hemiRef.current) {
      skyTarget.set(target.hemiSky);
      hemiRef.current.color.lerp(skyTarget, k);
      hemiRef.current.intensity = THREE.MathUtils.lerp(hemiRef.current.intensity, target.hemiInt, k);
    }
    if (dirRef.current) {
      dirTarget.set(target.dirColor);
      dirRef.current.color.lerp(dirTarget, k);
      dirRef.current.intensity = THREE.MathUtils.lerp(dirRef.current.intensity, target.dirInt, k);
    }
    [r1LampRef, r2LampRef, r3LampRef].forEach((ref) => {
      if (ref.current) {
        ref.current.intensity = THREE.MathUtils.lerp(ref.current.intensity, target.lampInt, k);
      }
    });
    if (lampShadeMat) {
      lampShadeMat.emissiveIntensity = THREE.MathUtils.lerp(
        lampShadeMat.emissiveIntensity,
        target.lampEmissive,
        k
      );
    }
  });

  return (
    <>
      <color attach="background" args={[target.bg]} />
      <hemisphereLight ref={hemiRef} args={[target.hemiSky, target.hemiGround, target.hemiInt]} />
      <directionalLight
        ref={dirRef}
        position={[12, 18, 10]}
        intensity={target.dirInt}
        color={target.dirColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
      />
      <pointLight position={ROUTER_POS} intensity={1.35} distance={8} color="#38bdf8" />
      <pointLight ref={r1LampRef} position={[2.2, 1.4, -4.3]} intensity={target.lampInt} distance={5.8} color="#fbbf24" />
      <pointLight ref={r2LampRef} position={[-2.2, 1.4, -4.3]} intensity={target.lampInt} distance={6.8} color="#fbbf24" />
      <pointLight ref={r3LampRef} position={[-1.4, 1.5, 5.8]} intensity={target.lampInt} distance={8.2} color="#fbbf24" />
    </>
  );
}

function CameraController({ cameraPreset, onClearPreset }) {
  const controlsRef = useRef();
  const { camera } = useThree();
  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const posVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    if (!cameraPreset || !CAMERA_PRESETS[cameraPreset]) return;
    const preset = CAMERA_PRESETS[cameraPreset];
    posVec.set(...preset.pos);
    targetVec.set(...preset.target);
    camera.position.lerp(posVec, 0.08);
    controlsRef.current.target.lerp(targetVec, 0.08);
    controlsRef.current.update();
    if (camera.position.distanceTo(posVec) < 0.08) {
      onClearPreset();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minDistance={3}
      maxDistance={28}
      onStart={onClearPreset}
    />
  );
}

export function DormScene({
  room,
  point,
  band,
  signal,
  hour,
  timeLabel,
  prediction,
  customSpot,
  showHeatmap,
  cameraPreset,
  onClearPreset,
  onSelectPoint3D,
  onFloorClick,
}) {
  const mats = useSharedMaterials();
  const lighting = useMemo(() => getTimeLighting(hour), [hour]);
  const windowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: lighting.windowColor,
        emissive: lighting.windowColor,
        emissiveIntensity: hour >= 7 && hour < 17 ? 0.35 : 0.15,
        roughness: 0.15,
      }),
    [lighting.windowColor, hour]
  );

  useEffect(() => {
    return () => {
      windowMat.dispose();
    };
  }, [windowMat]);

  const activePinPos = customSpot ? [customSpot.x, 0.03, customSpot.z] : POINTS_3D[room][point];
  const activePinLabel = customSpot ? `${customSpot.room} · Точка` : `${room}-${point}`;

  return (
    <>
      <EnvironmentLighting hour={hour} lampShadeMat={mats.lampShade} />

      <gridHelper
        args={[34, 34, hour >= 7 && hour < 17 ? '#aeb8c4' : '#24272d', hour >= 7 && hour < 17 ? '#bac3ce' : '#1b1d22']}
        position={[0, -0.35, 0]}
      />

      {/* ARCHITECTURAL DIORAMA FOUNDATION PLINTH */}
      <FoundationSlab mats={mats} />

      {/* FLOORS */}
      <Floor x1={1.5} z1={-6.5} x2={6.0} z2={-2.6} roomName="R1" mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-3.0} z1={-7.5} x2={1.5} z2={-1.5} roomName="R2" mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={-1.5} x2={-1.0} z2={2.5} mat={mats.bathFloor} onFloorClick={onFloorClick} />
      <Floor x1={-1.0} z1={-1.5} x2={1.5} z2={2.5} mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={1.5} z1={-2.6} x2={9.2} z2={-0.1} mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={2.5} x2={1.5} z2={9.5} roomName="R3" mat={mats.woodFloor} onFloorClick={onFloorClick} />

      {/* COZY ROOM RUGS */}
      <mesh position={[3.8, 0.005, -4.4]} receiveShadow material={mats.rugNeutral}>
        <boxGeometry args={[1.6, 0.01, 1.8]} />
      </mesh>
      <mesh position={[-0.7, 0.005, -4.4]} receiveShadow material={mats.rugNeutral}>
        <boxGeometry args={[1.9, 0.01, 2.4]} />
      </mesh>
      <mesh position={[-0.5, 0.005, 6.2]} receiveShadow material={mats.rugNeutral}>
        <boxGeometry args={[1.8, 0.01, 3.6]} />
      </mesh>

      {/* WALLS & DOORS */}
      <Wall x1={1.5} z1={-6.5} x2={6.0} z2={-6.5} mats={mats} />
      <Wall x1={6.0} z1={-6.5} x2={6.0} z2={-2.6} mats={mats} />
      <Wall x1={1.5} z1={-2.6} x2={3.2} z2={-2.6} mats={mats} />
      <Door x1={3.2} z1={-2.6} x2={4.3} z2={-2.6} mats={mats} />
      <Wall x1={4.3} z1={-2.6} x2={6.0} z2={-2.6} mats={mats} />

      <Wall x1={-3.0} z1={-7.5} x2={1.5} z2={-7.5} mats={mats} />
      <Wall x1={-3.0} z1={-7.5} x2={-3.0} z2={-1.5} mats={mats} />
      <Wall x1={1.5} z1={-7.5} x2={1.5} z2={-2.6} mats={mats} />
      <Door x1={1.5} z1={-2.6} x2={1.5} z2={-1.5} mats={mats} />
      <Wall x1={-3.0} z1={-1.5} x2={1.5} z2={-1.5} mats={mats} />

      <Wall x1={-4.2} z1={-1.5} x2={-3.0} z2={-1.5} mats={mats} />
      <Wall x1={-4.2} z1={-1.5} x2={-4.2} z2={2.5} mats={mats} />
      <Wall x1={-1.0} z1={-1.5} x2={-1.0} z2={0.5} mats={mats} />
      <Door x1={-1.0} z1={0.5} x2={-1.0} z2={1.5} mats={mats} />
      <Wall x1={-1.0} z1={1.5} x2={-1.0} z2={2.5} mats={mats} />

      <Wall x1={6.0} z1={-2.6} x2={9.2} z2={-2.6} mats={mats} />
      <Wall x1={1.5} z1={-0.1} x2={9.2} z2={-0.1} mats={mats} />
      <Wall x1={1.5} z1={-0.1} x2={1.5} z2={2.5} mats={mats} />

      <Wall x1={-4.2} z1={2.5} x2={-0.1} z2={2.5} mats={mats} />
      <Door x1={-0.1} z1={2.5} x2={1.1} z2={2.5} mats={mats} />
      <Wall x1={1.1} z1={2.5} x2={1.5} z2={2.5} mats={mats} />
      <Wall x1={-4.2} z1={2.5} x2={-4.2} z2={9.5} mats={mats} />
      <Wall x1={1.5} z1={2.5} x2={1.5} z2={9.5} mats={mats} />
      <Wall x1={-4.2} z1={9.5} x2={1.5} z2={9.5} mats={mats} />

      {/* WINDOWS ON OUTER WALLS */}
      <WindowUnit x={4.3} z={-6.5} w={1.5} mats={mats} windowMat={windowMat} />
      <WindowUnit x={-0.75} z={-7.5} w={1.7} mats={mats} windowMat={windowMat} />
      <WindowUnit x={-1.35} z={9.5} w={2.2} mats={mats} windowMat={windowMat} />

      {/* FURNITURE */}
      <Wardrobe x={2.55} z={-6.12} w={1.45} d={0.58} mats={mats} />
      <Desk x={1.95} z={-4.2} w={0.68} d={1.45} mats={mats} hasLamp />
      <WallShelf x={1.62} y={1.35} z={-4.2} mats={mats} />
      <Bed x={5.38} z={-5.05} w={0.98} d={2.0} mats={mats} blanketMat={mats.blanketSlate} />
      <PottedPlant x={5.55} z={-6.18} mats={mats} />

      <Bed x={-2.32} z={-6.38} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketSage} />
      <Bed x={0.82} z={-6.38} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketSlate} />
      <Desk x={-2.55} z={-4.25} w={0.68} d={1.45} mats={mats} hasLamp />
      <WallShelf x={-2.88} y={1.35} z={-4.25} mats={mats} />
      <Wardrobe x={1.12} z={-4.0} w={0.58} d={1.6} mats={mats} />
      <Bed x={-2.32} z={-2.62} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketTerracotta} />
      <PottedPlant x={0.95} z={-1.95} mats={mats} />

      <SixCellWardrobe x={7.65} z={-2.22} mats={mats} />

      {/* Bathroom + mirror */}
      <RoundedBox args={[0.88, 0.48, 1.75]} radius={0.06} smoothness={2} position={[-3.65, 0.24, -0.45]} castShadow material={mats.ceramic} />
      <mesh position={[-3.2, 0.9, -0.45]} material={mats.glass}>
        <boxGeometry args={[0.03, 1.4, 1.1]} />
      </mesh>
      <RoundedBox args={[0.56, 0.78, 0.85]} radius={0.02} smoothness={2} position={[-3.78, 0.39, 1.45]} castShadow material={mats.woodDark} />
      <RoundedBox args={[0.42, 0.08, 0.56]} radius={0.02} smoothness={2} position={[-3.78, 0.8, 1.45]} material={mats.ceramic} />
      <mesh position={[-4.11, 1.42, 1.45]} material={mats.mirror}>
        <boxGeometry args={[0.03, 0.75, 0.68]} />
      </mesh>

      {/* R3 */}
      <Wardrobe x={-3.4} z={2.88} w={1.25} d={0.58} mats={mats} />
      <Desk x={-1.8} z={2.88} w={1.35} d={0.64} mats={mats} hasLamp />
      <Bed x={-2.9} z={4.1} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSlate} />
      <Wardrobe x={-3.82} z={4.9} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={5.65} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSage} />
      <Wardrobe x={-3.82} z={6.45} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={7.2} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketTerracotta} />
      <Wardrobe x={-3.82} z={8.0} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={8.75} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSlate} />
      <Desk x={1.06} z={7.55} w={0.68} d={1.8} mats={mats} flip />
      <PottedPlant x={-3.7} z={9.15} mats={mats} />

      {/* HERO WALL-MOUNTED WI-FI ROUTER */}
      <RouterUnit position={ROUTER_POS} band={band} mats={mats} />

      {/* WALL-AWARE RF COVERAGE, 3D WAVE PULSES & SIGNAL LINK BEAM */}
      <WifiCoverage
        routerPos={ROUTER_POS}
        targetPos={activePinPos}
        band={band}
        speed={prediction}
        showHeatmap={showHeatmap}
      />

      {/* STATIC PRESET PINS A, B, C */}
      {Object.entries(POINTS_3D).map(([rName, pts]) =>
        Object.entries(pts).map(([pName, pos]) => {
          const isPresetSelected = !customSpot && rName === room && pName === point;
          return (
            <group
              key={`${rName}-${pName}`}
              position={pos}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPoint3D(rName, pName);
              }}
            >
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
                <ringGeometry args={[0.16, 0.22, 24]} />
                <meshBasicMaterial color="#e5e7eb" side={THREE.DoubleSide} transparent opacity={isPresetSelected ? 0 : 0.45} />
              </mesh>
              {!isPresetSelected && (
                <Html position={[0, 0.22, 0]} center distanceFactor={14} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                  <div
                    style={{
                      background: 'rgba(20, 22, 26, 0.8)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: '#e5e7eb',
                      width: '20px',
                      height: '20px',
                      borderRadius: '999px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '10.5px',
                      fontWeight: 600,
                    }}
                  >
                    {pName}
                  </div>
                </Html>
              )}
            </group>
          );
        })
      )}

      {/* ACTIVE MARKER + LIVE CALLOUT */}
      <ActiveLocationPin
        position={activePinPos}
        label={activePinLabel}
        speed={prediction}
        signal={signal}
        band={band}
        timeLabel={timeLabel}
      />

      {/* ROOM LABELS */}
      <RoomLabel text="Комната 1 (R1)" position={[3.75, 2.5, -4.5]} />
      <RoomLabel text="Комната 2 (R2)" position={[-0.75, 2.5, -4.5]} />
      <RoomLabel text="Ванная" position={[-2.6, 2.5, 0.5]} />
      <RoomLabel text="Роутер" position={[2.35, 2.15, -2.42]} />
      <RoomLabel text="Прихожая (6 ячеек)" position={[7.4, 2.4, -1.35]} />
      <RoomLabel text="Комната 3 (R3)" position={[-1.35, 2.5, 6.0]} />

      <CameraController cameraPreset={cameraPreset} onClearPreset={onClearPreset} />
    </>
  );
}
