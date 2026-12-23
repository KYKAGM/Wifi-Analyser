import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Environment, Html } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { WifiCoverage } from './WifiCoverage.jsx';

export const ROUTER_POS = [2.2, 1.55, -2.15];

export const POINTS_3D = {
  R1: {
    A: [3.4, 0.16, -3.2],
    B: [3.8, 0.16, -4.5],
    C: [5.1, 0.16, -5.6],
  },
  R2: {
    A: [0.6, 0.16, -2.4],
    B: [-0.7, 0.16, -4.5],
    C: [-2.1, 0.16, -6.5],
  },
  R3: {
    A: [0.4, 0.16, 3.5],
    B: [-1.2, 0.16, 6.0],
    C: [-2.8, 0.16, 8.6],
  },
};

export const CAMERA_PRESETS = {
  overview: { pos: [11.5, 13.5, 12.5], target: [0.5, 0.4, 1.0] },
  R1: { pos: [7.5, 6.2, -0.8], target: [3.75, 0.4, -4.5] },
  R2: { pos: [3.5, 7.2, -0.2], target: [-0.75, 0.4, -4.5] },
  R3: { pos: [4.5, 8.2, 11.5], target: [-1.35, 0.4, 6.0] },
  router: { pos: [4.8, 3.8, 0.5], target: [2.2, 1.2, -2.15] },
};

function createTileTexture(bgColor, lineColor, tiles = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1600; i++) {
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
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Floor({ x1, z1, x2, z2, roomName, isBath, texture, onFloorClick }) {
  const w = Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1);
  return (
    <mesh
      position={[(x1 + x2) / 2, -0.05, (z1 + z2) / 2]}
      receiveShadow
      onClick={(e) => {
        if (roomName) {
          e.stopPropagation();
          onFloorClick(roomName, e.point.x, e.point.z);
        }
      }}
    >
      <boxGeometry args={[w, 0.1, d]} />
      <meshStandardMaterial
        map={texture}
        roughness={isBath ? 0.55 : 0.85}
        metalness={isBath ? 0.15 : 0.08}
      />
    </mesh>
  );
}

function Wall({ x1, z1, x2, z2, h = 2.1, t = 0.14 }) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  return (
    <group position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, h, t]} />
        <meshPhysicalMaterial color="#6b7280" roughness={0.72} metalness={0.05} clearcoat={0.08} />
      </mesh>
      <mesh position={[0, h + 0.025, 0]}>
        <boxGeometry args={[len + 0.02, 0.05, t + 0.03]} />
        <meshStandardMaterial color="#4b5563" roughness={0.5} metalness={0.2} />
      </mesh>
    </group>
  );
}

function Door({ x1, z1, x2, z2, h = 1.92 }) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = -Math.atan2(dz, dx);
  return (
    <group>
      <mesh position={[(x1 + x2) / 2, 0.01, (z1 + z2) / 2]} rotation={[0, rotY, 0]}>
        <boxGeometry args={[len, 0.02, 0.12]} />
        <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.75} />
      </mesh>
      <group position={[x1, 0, z1]} rotation={[0, rotY + 0.35, 0]}>
        <mesh position={[len * 0.46, h / 2, 0]} castShadow>
          <boxGeometry args={[len * 0.92, h, 0.05]} />
          <meshPhysicalMaterial color="#565e6b" roughness={0.55} clearcoat={0.15} />
        </mesh>
      </group>
    </group>
  );
}

function Wardrobe({ x, z, w, d, h = 1.75 }) {
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[w, h, d]} radius={0.02} smoothness={2} position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#49505c" roughness={0.6} metalness={0.1} />
      </RoundedBox>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[w - 0.04, 0.06, d - 0.04]} />
        <meshStandardMaterial color="#374151" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[0, h / 2 + 0.02, 0]}>
        <boxGeometry args={[0.015, h - 0.14, d + 0.01]} />
        <meshStandardMaterial color="#2b303a" roughness={0.35} metalness={0.7} />
      </mesh>
    </group>
  );
}

function Desk({ x, z, w, d, h = 0.74 }) {
  const legs = [
    [-w / 2 + 0.06, -d / 2 + 0.06],
    [w / 2 - 0.06, -d / 2 + 0.06],
    [-w / 2 + 0.06, d / 2 - 0.06],
    [w / 2 - 0.06, d / 2 - 0.06],
  ];
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[w, 0.05, d]} radius={0.015} smoothness={2} position={[0, h, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#646c7a" roughness={0.45} metalness={0.15} />
      </RoundedBox>
      {legs.map(([lx, lz], i) => (
        <mesh key={i} position={[lx, h / 2, lz]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, h, 10]} />
          <meshStandardMaterial color="#2b303a" roughness={0.35} metalness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.032, 0]}>
        <boxGeometry args={[0.32, 0.015, 0.22]} />
        <meshStandardMaterial color="#2b303a" roughness={0.35} metalness={0.7} />
      </mesh>
      <mesh position={[0, h + 0.13, -0.1]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[0.32, 0.2, 0.012]} />
        <meshStandardMaterial color="#2b303a" roughness={0.35} metalness={0.7} />
      </mesh>
    </group>
  );
}

function Bed({ x, z, w, d }) {
  const horizontal = w > d;
  const blW = horizontal ? w * 0.62 : w - 0.04;
  const blD = horizontal ? d - 0.04 : d * 0.62;
  const pilW = horizontal ? 0.36 : w * 0.68;
  const pilD = horizontal ? d * 0.68 : 0.36;
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[w, 0.24, d]} radius={0.02} smoothness={2} position={[0, 0.15, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#3f4551" roughness={0.65} metalness={0.15} />
      </RoundedBox>
      <RoundedBox args={[w - 0.06, 0.16, d - 0.06]} radius={0.03} smoothness={3} position={[0, 0.32, 0]} castShadow>
        <meshStandardMaterial color="#717885" roughness={0.88} />
      </RoundedBox>
      <RoundedBox
        args={[blW, 0.05, blD]}
        radius={0.02}
        smoothness={2}
        position={[horizontal ? w * 0.16 : 0, 0.4, horizontal ? 0 : d * 0.16]}
      >
        <meshStandardMaterial color="#525866" roughness={0.9} />
      </RoundedBox>
      <RoundedBox
        args={[pilW, 0.09, pilD]}
        radius={0.03}
        smoothness={3}
        position={[horizontal ? -w / 2 + 0.26 : 0, 0.43, horizontal ? 0 : -d / 2 + 0.26]}
      >
        <meshStandardMaterial color="#9ca3af" roughness={0.85} />
      </RoundedBox>
    </group>
  );
}

function RoomLabel({ text, position }) {
  return (
    <Html position={position} center distanceFactor={14} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          background: 'rgba(18, 20, 25, 0.78)',
          border: '1px solid rgba(255,255,255,0.16)',
          color: '#f3f4f6',
          padding: '4px 10px',
          borderRadius: '8px',
          fontSize: '12px',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          backdropFilter: 'blur(6px)',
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
    camera.position.lerp(posVec, 0.07);
    controlsRef.current.target.lerp(targetVec, 0.07);
    controlsRef.current.update();
    if (camera.position.distanceTo(posVec) < 0.08) {
      onClearPreset();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={3}
      maxDistance={30}
      onStart={onClearPreset}
    />
  );
}

export function DormScene({
  room,
  point,
  band,
  cameraPreset,
  onClearPreset,
  onSelectPoint3D,
  onFloorClick,
}) {
  const floorTex = useMemo(() => createTileTexture('#272b33', '#323741', 6), []);
  const bathTex = useMemo(() => createTileTexture('#2e333d', '#434a57', 10), []);

  return (
    <>
      <color attach="background" args={['#121418']} />
      <fogExp2 attach="fog" args={['#121418', 0.018]} />
      <Environment preset="city" environmentIntensity={0.35} />

      <ambientLight intensity={0.35} color="#d1d5db" />
      <directionalLight
        position={[11, 19, 9]}
        intensity={1.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      <pointLight position={ROUTER_POS} intensity={2.0} distance={11} color="#38bdf8" />

      <gridHelper args={[32, 32, '#2b303a', '#1d2027']} position={[0, -0.06, 0]} />

      {/* FLOORS */}
      <Floor x1={1.5} z1={-6.5} x2={6.0} z2={-2.5} roomName="R1" texture={floorTex} onFloorClick={onFloorClick} />
      <Floor x1={-3.0} z1={-7.5} x2={1.5} z2={-1.5} roomName="R2" texture={floorTex} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={-1.5} x2={-1.0} z2={2.5} isBath texture={bathTex} onFloorClick={onFloorClick} />
      <Floor x1={-1.0} z1={-1.5} x2={1.5} z2={2.5} texture={floorTex} onFloorClick={onFloorClick} />
      <Floor x1={1.5} z1={-2.5} x2={8.0} z2={-0.3} texture={floorTex} onFloorClick={onFloorClick} />
      <Floor x1={-4.2} z1={2.5} x2={1.5} z2={9.5} roomName="R3" texture={floorTex} onFloorClick={onFloorClick} />

      {/* WALLS & DOORS */}
      {/* R1 */}
      <Wall x1={1.5} z1={-6.5} x2={6.0} z2={-6.5} />
      <Wall x1={6.0} z1={-6.5} x2={6.0} z2={-2.5} />
      <Wall x1={1.5} z1={-2.5} x2={3.2} z2={-2.5} />
      <Door x1={3.2} z1={-2.5} x2={4.4} z2={-2.5} />
      <Wall x1={4.4} z1={-2.5} x2={6.0} z2={-2.5} />

      {/* R2 */}
      <Wall x1={-3.0} z1={-7.5} x2={1.5} z2={-7.5} />
      <Wall x1={-3.0} z1={-7.5} x2={-3.0} z2={-1.5} />
      <Wall x1={1.5} z1={-7.5} x2={1.5} z2={-2.5} />
      <Door x1={1.5} z1={-2.5} x2={1.5} z2={-1.5} />
      <Wall x1={-3.0} z1={-1.5} x2={1.5} z2={-1.5} />

      {/* Bathroom + Hallway */}
      <Wall x1={-4.2} z1={-1.5} x2={-3.0} z2={-1.5} />
      <Wall x1={-4.2} z1={-1.5} x2={-4.2} z2={2.5} />
      <Wall x1={-1.0} z1={-1.5} x2={-1.0} z2={0.5} />
      <Door x1={-1.0} z1={0.5} x2={-1.0} z2={1.6} />
      <Wall x1={-1.0} z1={1.6} x2={-1.0} z2={2.5} />

      {/* Entrance corridor */}
      <Wall x1={5.6} z1={-2.5} x2={5.6} z2={-1.7} />
      <Wall x1={5.6} z1={-1.7} x2={8.0} z2={-1.7} />
      <Wall x1={1.5} z1={-0.3} x2={8.0} z2={-0.3} />
      <Wall x1={1.5} z1={-0.3} x2={1.5} z2={2.5} />

      {/* R3 */}
      <Wall x1={-4.2} z1={2.5} x2={-0.2} z2={2.5} />
      <Door x1={-0.2} z1={2.5} x2={1.1} z2={2.5} />
      <Wall x1={1.1} z1={2.5} x2={1.5} z2={2.5} />
      <Wall x1={-4.2} z1={2.5} x2={-4.2} z2={9.5} />
      <Wall x1={1.5} z1={2.5} x2={1.5} z2={9.5} />
      <Wall x1={-4.2} z1={9.5} x2={1.5} z2={9.5} />

      {/* FURNITURE */}
      {/* R1 */}
      <Wardrobe x={2.5} z={-6.12} w={1.45} d={0.58} />
      <Desk x={1.9} z={-4.2} w={0.68} d={1.45} />
      <Bed x={5.42} z={-5.0} w={0.98} d={2.0} />

      {/* R2 */}
      <Bed x={-2.35} z={-6.4} w={0.98} d={1.9} />
      <Bed x={0.85} z={-6.4} w={0.98} d={1.9} />
      <Desk x={-2.58} z={-4.2} w={0.68} d={1.5} />
      <Wardrobe x={1.12} z={-4.0} w={0.58} d={1.6} />
      <Bed x={-2.35} z={-2.6} w={0.98} d={1.9} />

      {/* Corridor Wardrobe */}
      <Wardrobe x={6.9} z={-1.32} w={1.85} d={0.58} />

      {/* Bathroom */}
      <RoundedBox args={[0.85, 0.5, 1.7]} radius={0.06} smoothness={3} position={[-3.65, 0.25, -0.5]} castShadow>
        <meshPhysicalMaterial color="#9ca3af" roughness={0.2} clearcoat={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.55, 0.78, 0.8]} radius={0.02} smoothness={2} position={[-3.75, 0.39, 1.45]} castShadow>
        <meshStandardMaterial color="#49505c" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.08, 0.56]} radius={0.02} smoothness={2} position={[-3.75, 0.8, 1.45]}>
        <meshPhysicalMaterial color="#9ca3af" roughness={0.2} clearcoat={0.8} />
      </RoundedBox>

      {/* R3 */}
      <Wardrobe x={-3.4} z={2.88} w={1.25} d={0.58} />
      <Desk x={-1.8} z={2.88} w={1.35} d={0.64} />
      <Bed x={-2.9} z={4.1} w={1.9} d={0.92} />
      <Wardrobe x={-3.82} z={4.9} w={0.58} d={0.65} />
      <Bed x={-2.9} z={5.65} w={1.9} d={0.92} />
      <Wardrobe x={-3.82} z={6.45} w={0.58} d={0.65} />
      <Bed x={-2.9} z={7.2} w={1.9} d={0.92} />
      <Wardrobe x={-3.82} z={8.0} w={0.58} d={0.65} />
      <Bed x={-2.9} z={8.75} w={1.9} d={0.92} />
      <Desk x={1.08} z={7.6} w={0.68} d={1.85} />

      {/* ROUTER */}
      <group position={ROUTER_POS}>
        <RoundedBox args={[0.42, 0.08, 0.26]} radius={0.02} smoothness={2} castShadow>
          <meshStandardMaterial color="#1f242d" roughness={0.35} metalness={0.7} />
        </RoundedBox>
        {[-0.14, 0.14].map((ax, i) => (
          <mesh key={i} position={[ax, 0.14, -0.08]} rotation={[-0.15, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.016, 0.26, 10]} />
            <meshStandardMaterial color="#1f242d" roughness={0.35} metalness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 0.02, 0.13]}>
          <boxGeometry args={[0.24, 0.02, 0.02]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
      </group>

      {/* WI-FI COVERAGE SHADER */}
      <WifiCoverage routerPos={ROUTER_POS} band={band} />

      {/* MEASUREMENT POINTS */}
      {Object.entries(POINTS_3D).map(([rName, pts]) =>
        Object.entries(pts).map(([pName, pos]) => {
          const isActive = rName === room && pName === point;
          return (
            <group key={`${rName}-${pName}`} position={pos}>
              <mesh
                scale={isActive ? 1.3 : 1.0}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPoint3D(rName, pName);
                }}
              >
                <sphereGeometry args={[0.21, 24, 24]} />
                <meshStandardMaterial
                  color={isActive ? '#38bdf8' : '#facc15'}
                  emissive={isActive ? '#0ea5e9' : '#ca8a04'}
                  emissiveIntensity={isActive ? 1.4 : 0.4}
                  toneMapped={false}
                />
              </mesh>
              {isActive && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]}>
                  <ringGeometry args={[0.28, 0.37, 32]} />
                  <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          );
        })
      )}

      {/* LABELS */}
      <RoomLabel text="КОМНАТА-1 (R1)" position={[3.75, 2.45, -4.5]} />
      <RoomLabel text="КОМНАТА-2 (R2)" position={[-0.75, 2.45, -4.5]} />
      <RoomLabel text="ВАННАЯ" position={[-2.6, 2.45, 0.5]} />
      <RoomLabel text="РОУТЕР" position={[2.2, 2.15, -2.15]} />
      <RoomLabel text="КОМНАТА-3 (R3)" position={[-1.35, 2.45, 6.0]} />

      <CameraController cameraPreset={cameraPreset} onClearPreset={onClearPreset} />

      <EffectComposer>
        <Bloom intensity={0.35} luminanceThreshold={0.85} luminanceSmoothing={0.4} mipmapBlur />
      </EffectComposer>
    </>
  );
}
