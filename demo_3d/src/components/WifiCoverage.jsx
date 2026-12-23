import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const WAVE_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Clean, subtle RF contour + pulse ring shader (no muddy solid rainbow on the floor)
const FIELD_FRAGMENT = `
  uniform float uTime;
  uniform vec2 uRouterPos;
  uniform float uAtten;
  uniform float uShowHeat;
  varying vec2 vUv;

  void main() {
    // Map plane UV (14 x 19) to world XZ centered at (2.2, 1.0)
    vec2 worldXZ = vec2(2.2 - 7.0 + vUv.x * 14.0, 1.0 - 9.5 + (1.0 - vUv.y) * 19.0);
    float dist = length(worldXZ - uRouterPos);
    float wallPenalty = (worldXZ.y > 2.2) ? 14.0 : ((worldXZ.x < 1.5) ? 6.0 : 2.0);
    float sig = clamp((98.0 - dist * uAtten - wallPenalty - 22.0) / 76.0, 0.0, 1.0);

    // Traveling clean RF pulse wavefront
    float wavePhase = fract(dist * 0.22 - uTime * 0.35);
    float pulse = smoothstep(0.0, 0.06, wavePhase) * (1.0 - smoothstep(0.06, 0.24, wavePhase));
    float fade = exp(-dist * 0.14);

    vec3 waveColor = mix(vec3(0.22, 0.74, 0.97), vec3(0.38, 0.90, 0.72), sig);

    // Optional soft isoline heatmap
    float contour = abs(fract(sig * 6.0) - 0.5);
    float isoLine = (1.0 - smoothstep(0.0, 0.045, contour)) * 0.18 * uShowHeat;
    vec3 heatCol = mix(vec3(0.92, 0.32, 0.32), mix(vec3(0.95, 0.65, 0.18), vec3(0.20, 0.78, 0.65), sig), sig);

    float heatAlpha = (0.04 + 0.14 * sig) * uShowHeat + isoLine;
    float pulseAlpha = pulse * fade * 0.32;

    vec3 finalColor = mix(waveColor, heatCol, uShowHeat * 0.65);
    float finalAlpha = max(pulseAlpha, heatAlpha);

    if (finalAlpha < 0.01) discard;
    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

export function WifiCoverage({ routerPos, band, showHeatmap }) {
  const arcsRef = useRef([]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRouterPos: { value: new THREE.Vector2(routerPos[0], routerPos[2]) },
      uAtten: { value: band === '5 GHz' ? 5.6 : 3.9 },
      uShowHeat: { value: showHeatmap ? 1.0 : 0.0 },
    }),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uAtten.value = band === '5 GHz' ? 5.6 : 3.9;
    uniforms.uShowHeat.value = showHeatmap ? 1.0 : 0.0;

    // Lightweight 3D expanding wave rings around router height
    arcsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const p = (t * 0.38 + idx * 0.333) % 1;
      const scale = 0.4 + p * 6.5;
      mesh.scale.set(scale, scale, 1);
      mesh.material.opacity = (1 - p) * (1 - p) * 0.45;
    });
  });

  return (
    <group>
      {/* Clean RF field just above floor (non-intrusive) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.018, 1.0]}>
        <planeGeometry args={[14.0, 19.0]} />
        <shaderMaterial
          vertexShader={WAVE_VERTEX}
          fragmentShader={FIELD_FRAGMENT}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 3D elevated wave rings radiating from router */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => (arcsRef.current[i] = el)}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[routerPos[0], routerPos[1] - 0.05, routerPos[2]]}
        >
          <ringGeometry args={[0.35, 0.41, 48]} />
          <meshBasicMaterial
            color="#38bdf8"
            side={THREE.DoubleSide}
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
