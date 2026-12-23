import * as THREE from 'three';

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

    // Smooth RF color gradient: red -> amber -> emerald -> cyan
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

    // Animated concentric RF wave fronts + subtle iso-contour lines
    float wave = sin(dist * 3.8 - uTime * 3.2);
    float waveHighlight = smoothstep(0.78, 0.98, wave) * 0.25 * (0.3 + 0.7 * t);

    float contour = abs(fract(t * 7.0) - 0.5);
    float contourLine = (1.0 - smoothstep(0.0, 0.06, contour)) * 0.14;

    float alpha = (0.14 + t * 0.28) + waveHighlight + contourLine;
    gl_FragColor = vec4(color + vec3(waveHighlight * 0.45), alpha);
  }
`;

export function createWifiCoverageSystem(routerPos) {
  const group = new THREE.Group();

  const uniforms = {
    uTime: { value: 0 },
    uRouterPos: { value: new THREE.Vector2(routerPos.x, routerPos.z) },
    uAtten: { value: 5.6 }, // 5 GHz default
  };

  const heatMat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    transparent: true,
    depthWrite: false,
  });

  const heatPlane = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 18.0), heatMat);
  heatPlane.rotation.x = -Math.PI / 2;
  heatPlane.position.set(1.8, 0.02, 1.0);
  group.add(heatPlane);

  // 3D expanding pulse rings around router
  const waveRings = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.38, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(routerPos);
    ring.userData.phase = i * 0.25;
    group.add(ring);
    waveRings.push(ring);
  }

  return {
    group,
    setBand(band) {
      uniforms.uAtten.value = band === '5 GHz' ? 5.6 : 3.9;
    },
    update(elapsed) {
      uniforms.uTime.value = elapsed;
      waveRings.forEach((ring) => {
        const p = (elapsed * 0.42 + ring.userData.phase) % 1;
        const scale = 1 + p * 15;
        ring.scale.set(scale, scale, 1);
        ring.material.opacity = (1 - p) * 0.6;
      });
    },
  };
}
