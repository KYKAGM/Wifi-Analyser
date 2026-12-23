import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec2 uRouterPos;
  uniform float uAtten;
  varying vec3 vWorldPos;

  float estimateSignal(vec2 p) {
    float dist = length(p - uRouterPos);
    float wallPenalty = (p.y > 2.2) ? 14.0 : ((p.x < 1.5) ? 6.0 : 2.0);
    float sig = 98.0 - dist * uAtten - wallPenalty;
    return clamp((sig - 22.0) / 76.0, 0.0, 1.0);
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float t = estimateSignal(p);
    float dist = length(p - uRouterPos);

    vec3 colLow = vec3(0.94, 0.27, 0.27);
    vec3 colMid = vec3(0.96, 0.62, 0.04);
    vec3 colGood = vec3(0.06, 0.73, 0.51);
    vec3 colMax = vec3(0.22, 0.74, 0.97);

    vec3 color;
    if (t < 0.35) {
      color = mix(colLow, colMid, t / 0.35);
    } else if (t < 0.72) {
      color = mix(colMid, colGood, (t - 0.35) / 0.37);
    } else {
      color = mix(colGood, colMax, (t - 0.72) / 0.28);
    }

    float wave = sin(dist * 3.8 - uTime * 3.2);
    float waveHighlight = smoothstep(0.78, 0.98, wave) * 0.25 * (0.3 + 0.7 * t);

    float contour = abs(fract(t * 7.0) - 0.5);
    float contourLine = (1.0 - smoothstep(0.0, 0.06, contour)) * 0.14;

    float alpha = (0.14 + t * 0.28) + waveHighlight + contourLine;
    gl_FragColor = vec4(color + vec3(waveHighlight * 0.45), alpha);
  }
`;

export function WifiCoverage({ routerPos, band }) {
  const ringsRef = useRef([]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRouterPos: { value: new THREE.Vector2(routerPos[0], routerPos[2]) },
      uAtten: { value: band === '5 GHz' ? 5.6 : 3.9 },
    }),
    []
  );

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    uniforms.uTime.value = elapsed;
    uniforms.uAtten.value = band === '5 GHz' ? 5.6 : 3.9;

    ringsRef.current.forEach((ring, i) => {
      if (!ring) return;
      const p = (elapsed * 0.42 + i * 0.25) % 1;
      const scale = 1 + p * 15;
      ring.scale.set(scale, scale, 1);
      ring.material.opacity = (1 - p) * 0.6;
    });
  });

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.8, 0.025, 1.0]}>
        <planeGeometry args={[13.0, 18.0]} />
        <shaderMaterial
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => (ringsRef.current[i] = el)}
          rotation={[-Math.PI / 2, 0, 0]}
          position={routerPos}
        >
          <ringGeometry args={[0.3, 0.38, 64]} />
          <meshBasicMaterial
            color="#38bdf8"
            side={THREE.DoubleSide}
            transparent
            opacity={0.6}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
