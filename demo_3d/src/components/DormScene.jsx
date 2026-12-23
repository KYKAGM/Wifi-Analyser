import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Html } from '@react-three/drei';
import { WifiCoverage } from './WifiCoverage.jsx';

export const ROUTER_POS = [2.25, 1.55, -2.15];

// All 9 points placed strictly in open floor/desk areas (zero overlap with beds/wardrobes)
export const POINTS_3D = {
  R1: {
    A: [3.65, 0.03, -3.15], // near doorway
    B: [2.85, 0.03, -4.35], // beside desk
    C: [4.15, 0.03, -5.65], // far open area clear of bed
  },
  R2: {
    A: [0.55, 0.03, -2.15], // near doorway
    B: [-0.65, 0.03, -4.35], // room center
    C: [-0.75, 0.03, -6.55], // top aisle between top beds
  },
  R3: {
    A: [0.45, 0.03, 3.35], // near doorway
    B: [-0.55, 0.03, 6.0], // center open aisle right of beds
    C: [-0.35, 0.03, 8.65], // bottom open zone clear of beds & desk
  },
};

export const CAMERA_PRESETS = {
  overview: { pos: [12.5, 14.0, 12.0], target: [0.8, 0.4, 1.0] },
  R1: { pos: [7.5, 6.0, -0.8], target: [3.75, 0.4, -4.5] },
  R2: { pos: [3.2, 6.8, -0.4], target: [-0.75, 0.4, -4.5] },
  R3: { pos: [4.5, 7.8, 11.2], target: [-1.35, 0.4, 6.0] },
  entrance: { pos: [11.0, 5.2, 2.2], target: [5.5, 0.5, -1.5] },
};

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
      woodFloor: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.04 }),
      bathFloor: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.4, metalness: 0.08 }),
      wall: new THREE.MeshStandardMaterial({ color: '#ddd8cf', roughness: 0.85 }),
      wallCap: new THREE.MeshStandardMaterial({ color: '#31353d', roughness: 0.6 }),
      baseboard: new THREE.MeshStandardMaterial({ color: '#40454f', roughness: 0.6 }),
      woodDark: new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.65 }),
      woodLight: new THREE.MeshStandardMaterial({ color: '#9c7856', roughness: 0.6 }),
      metalDark: new THREE.MeshStandardMaterial({ color: '#262930', roughness: 0.35, metalness: 0.75 }),
      metalChrome: new THREE.MeshStandardMaterial({ color: '#b4bcc4', roughness: 0.25, metalness: 0.85 }),
      sheetWhite: new THREE.MeshStandardMaterial({ color: '#f1f2f4', roughness: 0.9 }),
      pillow: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
      blanketSlate: new THREE.MeshStandardMaterial({ color: '#4f5d6b', roughness: 0.9 }),
      blanketSage: new THREE.MeshStandardMaterial({ color: '#586f64', roughness: 0.9 }),
      blanketTerracotta: new THREE.MeshStandardMaterial({ color: '#8f584c', roughness: 0.9 }),
      doorLeaf: new THREE.MeshStandardMaterial({ color: '#e6e2da', roughness: 0.55 }),
      doorFrame: new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.55 }),
      ceramic: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.2 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#b8d8e8', transparent: true, opacity: 0.32, roughness: 0.1 }),
      chairFabric: new THREE.MeshStandardMaterial({ color: '#363b45', roughness: 0.85 }),
    };
  }, []);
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

function Door({ x1, z1, x2, z2, mats, h = 1.95 }) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = -Math.atan2(dz, dx);
  return (
    <group>
      {/* Jamb pillars */}
      <mesh position={[x1, h / 2, z1]} material={mats.doorFrame}>
        <boxGeometry args={[0.16, h, 0.16]} />
      </mesh>
      <mesh position={[x2, h / 2, z2]} material={mats.doorFrame}>
        <boxGeometry args={[0.16, h, 0.16]} />
      </mesh>
      {/* Slightly open door leaf */}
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

// 6-cell entrance locker wardrobe (2 rows x 3 columns = 6 compartments)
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
      {/* Main wooden frame */}
      <RoundedBox args={[totalW, totalH, depth]} radius={0.02} smoothness={2} position={[0, totalH / 2, 0]} castShadow receiveShadow material={mats.woodDark} />
      {/* 6 individual cell doors */}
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

function Desk({ x, z, w, d, mats, h = 0.75 }) {
  const horizontal = w >= d;
  const deskW = horizontal ? w : d;
  const deskD = horizontal ? d : w;
  const rotY = horizontal ? 0 : Math.PI / 2;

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
      {/* Laptop */}
      <mesh position={[0, h + 0.03, 0]} material={mats.metalDark}>
        <boxGeometry args={[0.34, 0.015, 0.23]} />
      </mesh>
      <mesh position={[0, h + 0.13, -0.1]} rotation={[-0.22, 0, 0]} material={mats.metalDark}>
        <boxGeometry args={[0.34, 0.21, 0.012]} />
      </mesh>
      {/* Tucked chair */}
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
      {/* Wooden frame & headboard */}
      <RoundedBox args={[bedLen, 0.2, bedWid]} radius={0.02} smoothness={2} position={[0, 0.14, 0]} castShadow receiveShadow material={mats.woodDark} />
      <RoundedBox args={[0.06, 0.72, bedWid]} radius={0.02} smoothness={2} position={[-bedLen / 2 + 0.03, 0.38, 0]} castShadow material={mats.woodDark} />
      {/* Mattress */}
      <RoundedBox args={[bedLen - 0.1, 0.15, bedWid - 0.06]} radius={0.03} smoothness={2} position={[0.03, 0.3, 0]} castShadow material={mats.sheetWhite} />
      {/* Blanket */}
      <RoundedBox args={[bedLen * 0.62, 0.045, bedWid - 0.02]} radius={0.02} smoothness={2} position={[bedLen * 0.16, 0.38, 0]} material={blanketMat} />
      {/* Pillow */}
      <RoundedBox args={[0.34, 0.09, bedWid * 0.66]} radius={0.03} smoothness={2} position={[-bedLen / 2 + 0.28, 0.41, 0]} material={mats.pillow} />
    </group>
  );
}

function RoomLabel({ text, position }) {
  return (
    <Html position={position} center distanceFactor={15} style={{ pointerEvents: 'none' }}>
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
  showHeatmap,
  cameraPreset,
  onClearPreset,
  onSelectPoint3D,
  onFloorClick,
}) {
  const mats = useSharedMaterials();

  return (
    <>
      <color attach="background" args={['#141518']} />
      <hemisphereLight args={['#eef2ff', '#272a30', 0.65]} />
      <directionalLight
        position={[12, 18, 10]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
      />
      <pointLight position={ROUTER_POS} intensity={1.4} distance={9} color="#38bdf8" />

      <gridHelper args={[34, 34, '#24272d', '#1b1d22']} position={[0, -0.06, 0]} />

      {/* FLOORS (with wider entrance hallway x: 1.5..9.2, z: -2.6..-0.1) */}
      <Floor x1={1.5} z1={-6.5} x2={6.0} z2={-2.6} roomName="R1" mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-3.0} z1={-7.5} x2={1.5} z2={-1.5} roomName="R2" mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={-1.5} x2={-1.0} z2={2.5} mat={mats.bathFloor} onFloorClick={onFloorClick} />
      <Floor x1={-1.0} z1={-1.5} x2={1.5} z2={2.5} mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={1.5} z1={-2.6} x2={9.2} z2={-0.1} mat={mats.woodFloor} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={2.5} x2={1.5} z2={9.5} roomName="R3" mat={mats.woodFloor} onFloorClick={onFloorClick} />

      {/* WALLS & DOORS */}
      {/* R1 */}
      <Wall x1={1.5} z1={-6.5} x2={6.0} z2={-6.5} mats={mats} />
      <Wall x1={6.0} z1={-6.5} x2={6.0} z2={-2.6} mats={mats} />
      <Wall x1={1.5} z1={-2.6} x2={3.2} z2={-2.6} mats={mats} />
      <Door x1={3.2} z1={-2.6} x2={4.3} z2={-2.6} mats={mats} />
      <Wall x1={4.3} z1={-2.6} x2={6.0} z2={-2.6} mats={mats} />

      {/* R2 */}
      <Wall x1={-3.0} z1={-7.5} x2={1.5} z2={-7.5} mats={mats} />
      <Wall x1={-3.0} z1={-7.5} x2={-3.0} z2={-1.5} mats={mats} />
      <Wall x1={1.5} z1={-7.5} x2={1.5} z2={-2.6} mats={mats} />
      <Door x1={1.5} z1={-2.6} x2={1.5} z2={-1.5} mats={mats} />
      <Wall x1={-3.0} z1={-1.5} x2={1.5} z2={-1.5} mats={mats} />

      {/* Bathroom + Hallway */}
      <Wall x1={-4.2} z1={-1.5} x2={-3.0} z2={-1.5} mats={mats} />
      <Wall x1={-4.2} z1={-1.5} x2={-4.2} z2={2.5} mats={mats} />
      <Wall x1={-1.0} z1={-1.5} x2={-1.0} z2={0.5} mats={mats} />
      <Door x1={-1.0} z1={0.5} x2={-1.0} z2={1.5} mats={mats} />
      <Wall x1={-1.0} z1={1.5} x2={-1.0} z2={2.5} mats={mats} />

      {/* Wider Entrance Hallway */}
      <Wall x1={6.0} z1={-2.6} x2={9.2} z2={-2.6} mats={mats} />
      <Wall x1={1.5} z1={-0.1} x2={9.2} z2={-0.1} mats={mats} />
      <Wall x1={1.5} z1={-0.1} x2={1.5} z2={2.5} mats={mats} />

      {/* R3 */}
      <Wall x1={-4.2} z1={2.5} x2={-0.1} z2={2.5} mats={mats} />
      <Door x1={-0.1} z1={2.5} x2={1.1} z2={2.5} mats={mats} />
      <Wall x1={1.1} z1={2.5} x2={1.5} z2={2.5} mats={mats} />
      <Wall x1={-4.2} z1={2.5} x2={-4.2} z2={9.5} mats={mats} />
      <Wall x1={1.5} z1={2.5} x2={1.5} z2={9.5} mats={mats} />
      <Wall x1={-4.2} z1={9.5} x2={1.5} z2={9.5} mats={mats} />

      {/* FURNITURE */}
      {/* R1 */}
      <Wardrobe x={2.55} z={-6.12} w={1.45} d={0.58} mats={mats} />
      <Desk x={1.95} z={-4.2} w={0.68} d={1.45} mats={mats} />
      <Bed x={5.38} z={-5.05} w={0.98} d={2.0} mats={mats} blanketMat={mats.blanketSlate} />

      {/* R2 */}
      <Bed x={-2.32} z={-6.38} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketSage} />
      <Bed x={0.82} z={-6.38} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketSlate} />
      <Desk x={-2.55} z={-4.25} w={0.68} d={1.45} mats={mats} />
      <Wardrobe x={1.12} z={-4.0} w={0.58} d={1.6} mats={mats} />
      <Bed x={-2.32} z={-2.62} w={0.98} d={1.9} mats={mats} blanketMat={mats.blanketTerracotta} />

      {/* Wider Entrance 6-Cell Wardrobe */}
      <SixCellWardrobe x={7.65} z={-2.22} mats={mats} />

      {/* Bathroom Fixtures */}
      <RoundedBox args={[0.88, 0.48, 1.75]} radius={0.06} smoothness={2} position={[-3.65, 0.24, -0.45]} castShadow material={mats.ceramic} />
      <mesh position={[-3.2, 0.9, -0.45]} material={mats.glass}>
        <boxGeometry args={[0.03, 1.4, 1.1]} />
      </mesh>
      <RoundedBox args={[0.56, 0.78, 0.85]} radius={0.02} smoothness={2} position={[-3.78, 0.39, 1.45]} castShadow material={mats.woodDark} />
      <RoundedBox args={[0.42, 0.08, 0.56]} radius={0.02} smoothness={2} position={[-3.78, 0.8, 1.45]} material={mats.ceramic} />

      {/* R3 */}
      <Wardrobe x={-3.4} z={2.88} w={1.25} d={0.58} mats={mats} />
      <Desk x={-1.8} z={2.88} w={1.35} d={0.64} mats={mats} />
      <Bed x={-2.9} z={4.1} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSlate} />
      <Wardrobe x={-3.82} z={4.9} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={5.65} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSage} />
      <Wardrobe x={-3.82} z={6.45} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={7.2} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketTerracotta} />
      <Wardrobe x={-3.82} z={8.0} w={0.58} d={0.65} mats={mats} />
      <Bed x={-2.9} z={8.75} w={1.9} d={0.92} mats={mats} blanketMat={mats.blanketSlate} />
      <Desk x={1.06} z={7.55} w={0.68} d={1.8} mats={mats} />

      {/* ROUTER */}
      <group position={ROUTER_POS}>
        <RoundedBox args={[0.42, 0.08, 0.26]} radius={0.02} smoothness={2} castShadow material={mats.metalDark} />
        {[-0.14, 0.14].map((ax, i) => (
          <mesh key={i} position={[ax, 0.14, -0.08]} rotation={[-0.15, 0, 0]} material={mats.metalDark}>
            <cylinderGeometry args={[0.012, 0.016, 0.26, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 0.02, 0.13]}>
          <boxGeometry args={[0.24, 0.02, 0.02]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>

      {/* WI-FI WAVES & OPTIONAL HEATMAP */}
      <WifiCoverage routerPos={ROUTER_POS} band={band} showHeatmap={showHeatmap} />

      {/* SLEEK ARCHITECTURAL MEASUREMENT PINS (A, B, C) */}
      {Object.entries(POINTS_3D).map(([rName, pts]) =>
        Object.entries(pts).map(([pName, pos]) => {
          const isActive = rName === room && pName === point;
          const color = isActive ? '#38bdf8' : '#e5e7eb';
          return (
            <group
              key={`${rName}-${pName}`}
              position={pos}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPoint3D(rName, pName);
              }}
            >
              {/* Flat floor target ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
                <ringGeometry args={[0.18, 0.25, 28]} />
                <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={isActive ? 0.95 : 0.45} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <circleGeometry args={[0.14, 24]} />
                <meshBasicMaterial color={color} transparent opacity={isActive ? 0.35 : 0.15} />
              </mesh>
              {/* Thin vertical pin stem */}
              <mesh position={[0, isActive ? 0.32 : 0.2, 0]}>
                <cylinderGeometry args={[0.015, 0.015, isActive ? 0.64 : 0.4, 8]} />
                <meshBasicMaterial color={color} transparent opacity={isActive ? 0.9 : 0.5} />
              </mesh>
              {/* Clean badge pill */}
              <Html position={[0, isActive ? 0.72 : 0.46, 0]} center distanceFactor={13} style={{ pointerEvents: 'none' }}>
                <div
                  style={{
                    background: isActive ? '#0284c7' : 'rgba(20, 22, 26, 0.85)',
                    border: `1px solid ${isActive ? '#7dd3fc' : 'rgba(255,255,255,0.2)'}`,
                    color: '#fff',
                    width: '22px',
                    height: '22px',
                    borderRadius: '999px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                    boxShadow: isActive ? '0 0 10px rgba(56,189,248,0.6)' : 'none',
                  }}
                >
                  {pName}
                </div>
              </Html>
            </group>
          );
        })
      )}

      {/* ROOM LABELS */}
      <RoomLabel text="Комната 1 (R1)" position={[3.75, 2.5, -4.5]} />
      <RoomLabel text="Комната 2 (R2)" position={[-0.75, 2.5, -4.5]} />
      <RoomLabel text="Ванная" position={[-2.6, 2.5, 0.5]} />
      <RoomLabel text="Роутер" position={[2.25, 2.15, -2.15]} />
      <RoomLabel text="Прихожая (6 ячеек)" position={[7.4, 2.4, -1.35]} />
      <RoomLabel text="Комната 3 (R3)" position={[-1.35, 2.5, 6.0]} />

      <CameraController cameraPreset={cameraPreset} onClearPreset={onClearPreset} />
    </>
  );
}
