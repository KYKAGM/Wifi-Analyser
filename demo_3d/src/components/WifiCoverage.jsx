import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const WAVE_VERTEX = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Footprint-masked, wall-attenuated RF heatmap + wavefront shader
const FIELD_FRAGMENT = `
  uniform float uTime;
  uniform vec2 uRouterPos;
  uniform float uAtten;
  uniform float uWallLoss;
  uniform float uHeatMix;
  uniform vec3 uBandColor;
  varying vec3 vWorldPos;

  bool insideDorm(vec2 p) {
    // R1
    if (p.x >= 1.5 && p.x <= 6.0 && p.y >= -6.5 && p.y <= -2.6) return true;
    // R2
    if (p.x >= -3.0 && p.x <= 1.5 && p.y >= -7.5 && p.y <= -1.5) return true;
    // Bath + Corridor
    if (p.x >= -4.2 && p.x <= 1.5 && p.y >= -1.5 && p.y <= 2.5) return true;
    // Entrance
    if (p.x >= 1.5 && p.x <= 9.2 && p.y >= -2.6 && p.y <= -0.1) return true;
    // R3
    if (p.x >= -4.2 && p.x <= 1.5 && p.y >= 2.5 && p.y <= 9.5) return true;
    return false;
  }

  float cross2(vec2 a, vec2 b) {
    return a.x * b.y - a.y * b.x;
  }

  float segIntersect(vec2 a, vec2 b, vec2 c, vec2 d) {
    vec2 r = b - a;
    vec2 s = d - c;
    float denom = cross2(r, s);
    if (abs(denom) < 0.00001) return 0.0;
    vec2 ca = c - a;
    float t = cross2(ca, s) / denom;
    float u = cross2(ca, r) / denom;
    if (t > 0.01 && t < 0.99 && u >= 0.0 && u <= 1.0) return 1.0;
    return 0.0;
  }

  float countWalls(vec2 from, vec2 to) {
    float w = 0.0;
    // R1 south wall segments (doorway 3.2..4.3 left open)
    w += segIntersect(from, to, vec2(1.5, -2.6), vec2(3.2, -2.6));
    w += segIntersect(from, to, vec2(4.3, -2.6), vec2(6.0, -2.6));
    // R2 east wall (doorway -2.6..-1.5 left open)
    w += segIntersect(from, to, vec2(1.5, -7.5), vec2(1.5, -2.6));
    // R2 south wall
    w += segIntersect(from, to, vec2(-3.0, -1.5), vec2(1.5, -1.5));
    // Bathroom east wall segments (doorway 0.5..1.5 left open)
    w += segIntersect(from, to, vec2(-1.0, -1.5), vec2(-1.0, 0.5));
    w += segIntersect(from, to, vec2(-1.0, 1.5), vec2(-1.0, 2.5));
    // R3 north wall segments (doorway -0.1..1.1 left open)
    w += segIntersect(from, to, vec2(-4.2, 2.5), vec2(-0.1, 2.5));
    w += segIntersect(from, to, vec2(1.1, 2.5), vec2(1.5, 2.5));
    return w;
  }

  vec3 heatPalette(float t) {
    vec3 cWeak = vec3(0.863, 0.149, 0.149); // #dc2626
    vec3 cFair = vec3(0.961, 0.620, 0.043); // #f59e0b
    vec3 cGood = vec3(0.063, 0.725, 0.506); // #10b981
    vec3 cPeak = vec3(0.024, 0.714, 0.831); // #06b6d4
    if (t < 0.36) return mix(cWeak, cFair, t / 0.36);
    if (t < 0.72) return mix(cFair, cGood, (t - 0.36) / 0.36);
    return mix(cGood, cPeak, (t - 0.72) / 0.28);
  }

  void main() {
    vec2 p = vWorldPos.xz;
    if (!insideDorm(p)) discard;

    float dist = length(p - uRouterPos);
    float walls = countWalls(uRouterPos, p);
    float rawSig = 98.0 - dist * uAtten - walls * uWallLoss;
    float sig = clamp((rawSig - 20.0) / 78.0, 0.0, 1.0);

    // Wavefront pulse attenuated by walls and distance
    float wavePhase = fract(dist * 0.28 - uTime * 0.42);
    float pulse = smoothstep(0.0, 0.05, wavePhase) * (1.0 - smoothstep(0.05, 0.22, wavePhase));
    float wallFade = exp(-walls * 0.55);
    float distFade = exp(-dist * 0.12);
    float waveAlpha = pulse * wallFade * distFade * (0.28 + 0.14 * sig);

    // Heatmap with crisp scientific isolines
    float contour = abs(fract(sig * 5.0) - 0.5);
    float isoLine = (1.0 - smoothstep(0.0, 0.045, contour)) * 0.26;
    vec3 hCol = heatPalette(sig) + vec3(isoLine * 0.35);
    float hAlpha = (0.38 + 0.20 * sig) * uHeatMix;

    vec3 waveCol = mix(uBandColor * 0.85, uBandColor * 1.15, sig);
    float totalAlpha = max(waveAlpha, hAlpha);
    if (totalAlpha < 0.01) discard;

    vec3 outCol = mix(waveCol, hCol, smoothstep(0.0, 0.6, uHeatMix));
    if (uHeatMix > 0.02) {
      // Subtle pulse rides on top of the heatmap
      outCol += uBandColor * pulse * wallFade * 0.14 * uHeatMix;
    }

    gl_FragColor = vec4(outCol, totalAlpha);
  }
`;

function getSpeedColor(speed) {
  if (speed >= 50) return '#34d399';
  if (speed >= 25) return '#fbbf24';
  return '#f87171';
}

function SignalBeam({ routerPos, targetPos, speed }) {
  const packetsRef = useRef([]);
  const color = getSpeedColor(speed);

  const { curve, tubeGeo } = useMemo(() => {
    const start = new THREE.Vector3(routerPos[0], routerPos[1], routerPos[2]);
    const end = new THREE.Vector3(targetPos[0], 0.72, targetPos[2]);
    const mid = new THREE.Vector3(
      (start.x + end.x) * 0.5,
      Math.max(2.35, Math.max(start.y, end.y) + 0.9),
      (start.z + end.z) * 0.5
    );
    const c = new THREE.QuadraticBezierCurve3(start, mid, end);
    const geo = new THREE.TubeGeometry(c, 40, 0.018, 8, false);
    return { curve: c, tubeGeo: geo };
  }, [routerPos[0], routerPos[1], routerPos[2], targetPos[0], targetPos[2]]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame(({ clock }) => {
    const tBase = clock.getElapsedTime() * 0.45;
    packetsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const u = (tBase + idx * 0.25) % 1;
      const pt = curve.getPoint(u);
      mesh.position.copy(pt);
      const edgeFade = Math.sin(u * Math.PI);
      mesh.scale.setScalar(0.75 + 0.4 * edgeFade);
    });
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(el) => (packetsRef.current[i] = el)}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

export function WifiCoverage({ routerPos, targetPos, band, speed, showHeatmap }) {
  const torusRef = useRef([]);
  const bandColor = band === '5 GHz' ? '#38bdf8' : '#f59e0b';
  const bandColorObj = useMemo(() => new THREE.Color('#38bdf8'), []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRouterPos: { value: new THREE.Vector2(routerPos[0], routerPos[2]) },
      uAtten: { value: band === '5 GHz' ? 5.4 : 3.6 },
      uWallLoss: { value: band === '5 GHz' ? 11.0 : 7.5 },
      uHeatMix: { value: showHeatmap ? 1.0 : 0.0 },
      uBandColor: { value: new THREE.Color(bandColor) },
    }),
    []
  );

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const k = Math.min(1, delta * 5.0);
    uniforms.uTime.value = t;
    uniforms.uRouterPos.value.set(routerPos[0], routerPos[2]);
    uniforms.uAtten.value = THREE.MathUtils.lerp(
      uniforms.uAtten.value,
      band === '5 GHz' ? 5.4 : 3.6,
      k
    );
    uniforms.uWallLoss.value = THREE.MathUtils.lerp(
      uniforms.uWallLoss.value,
      band === '5 GHz' ? 11.0 : 7.5,
      k
    );
    uniforms.uHeatMix.value = THREE.MathUtils.lerp(
      uniforms.uHeatMix.value,
      showHeatmap ? 1.0 : 0.0,
      k
    );
    bandColorObj.set(bandColor);
    uniforms.uBandColor.value.lerp(bandColorObj, k);

    // 3D volumetric torus wave pulses radiating horizontally from router
    torusRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const p = (t * 0.36 + idx * 0.333) % 1;
      const scale = 0.5 + p * 5.6;
      mesh.scale.set(scale, scale, 1);
      mesh.position.y = routerPos[1] - 0.06 + Math.sin(p * Math.PI) * 0.22;
      mesh.material.opacity = (1 - p) * (1 - p) * 0.55;
      mesh.material.color.lerp(bandColorObj, k);
    });
  });

  return (
    <group>
      {/* Wall-aware & footprint-masked RF floor overlay */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.5, 0.018, 1.0]}>
        <planeGeometry args={[14.5, 19.0]} />
        <shaderMaterial
          vertexShader={WAVE_VERTEX}
          fragmentShader={FIELD_FRAGMENT}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 3D volumetric curved torus wave rings around router */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => (torusRef.current[i] = el)}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[routerPos[0], routerPos[1] - 0.06, routerPos[2]]}
        >
          <torusGeometry args={[0.45, 0.014, 10, 48]} />
          <meshBasicMaterial
            color={bandColor}
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Live animated data-link arc from router to selected point */}
      <SignalBeam routerPos={routerPos} targetPos={targetPos} speed={speed} />
    </group>
  );
}
