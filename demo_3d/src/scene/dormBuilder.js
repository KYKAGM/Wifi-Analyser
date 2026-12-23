import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const ROUTER_POS = new THREE.Vector3(2.2, 1.55, -2.15);

export const POINTS_3D = {
  R1: {
    A: new THREE.Vector3(3.4, 0.16, -3.2),
    B: new THREE.Vector3(3.8, 0.16, -4.5),
    C: new THREE.Vector3(5.1, 0.16, -5.6),
  },
  R2: {
    A: new THREE.Vector3(0.6, 0.16, -2.4),
    B: new THREE.Vector3(-0.7, 0.16, -4.5),
    C: new THREE.Vector3(-2.1, 0.16, -6.5),
  },
  R3: {
    A: new THREE.Vector3(0.4, 0.16, 3.5),
    B: new THREE.Vector3(-1.2, 0.16, 6.0),
    C: new THREE.Vector3(-2.8, 0.16, 8.6),
  },
};

export function buildDormScene(scene, mats) {
  const floorMeshes = [];

  function addFloor(x1, z1, x2, z2, roomName, isBath = false) {
    const w = Math.abs(x2 - x1);
    const d = Math.abs(z2 - z1);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.1, d),
      isBath ? mats.bathFloor : mats.floor
    );
    mesh.position.set((x1 + x2) / 2, -0.05, (z1 + z2) / 2);
    mesh.receiveShadow = true;
    mesh.userData.room = roomName;
    scene.add(mesh);
    if (roomName) floorMeshes.push(mesh);
  }

  function addWall(x1, z1, x2, z2, h = 2.1, t = 0.14) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const rotY = -Math.atan2(dz, dx);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, h, t), mats.wall);
    wall.position.set(cx, h / 2, cz);
    wall.rotation.y = rotY;
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Architectural top cap & baseboard trim
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.05, t + 0.03), mats.wallTrim);
    cap.position.set(cx, h + 0.025, cz);
    cap.rotation.y = rotY;
    scene.add(cap);
  }

  function addDoor(x1, z1, x2, z2, h = 1.92) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const rotY = -Math.atan2(dz, dx);

    // Threshold glowing indicator strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.12), mats.doorIndicator);
    strip.position.set(cx, 0.01, cz);
    strip.rotation.y = rotY;
    scene.add(strip);

    // Door leaf slightly ajar
    const leafGroup = new THREE.Group();
    leafGroup.position.set(x1, 0, z1);
    leafGroup.rotation.y = rotY + 0.35;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(len * 0.92, h, 0.05), mats.doorLeaf);
    leaf.position.set(len * 0.46, h / 2, 0);
    leaf.castShadow = true;
    leafGroup.add(leaf);
    scene.add(leafGroup);
  }

  function addWardrobe(x, z, w, d, h = 1.75) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.02), mats.wardrobe);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.06, d - 0.04), mats.wardrobeAccent);
    plinth.position.y = 0.03;
    g.add(plinth);

    // Vertical seam on front
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.015, h - 0.14, d + 0.01), mats.metalDark);
    seam.position.y = h / 2 + 0.02;
    g.add(seam);

    scene.add(g);
  }

  function addDesk(x, z, w, d, h = 0.74) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.05, d, 2, 0.015), mats.deskTop);
    top.position.y = h;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const legGeo = new THREE.CylinderGeometry(0.022, 0.022, h, 10);
    [
      [-w / 2 + 0.06, -d / 2 + 0.06],
      [w / 2 - 0.06, -d / 2 + 0.06],
      [-w / 2 + 0.06, d / 2 - 0.06],
      [w / 2 - 0.06, d / 2 - 0.06],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.metalDark);
      leg.position.set(lx, h / 2, lz);
      leg.castShadow = true;
      g.add(leg);
    });

    // Minimalist laptop on desk
    const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.22), mats.metalDark);
    laptopBase.position.set(0, h + 0.032, 0);
    g.add(laptopBase);

    const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.012), mats.metalDark);
    laptopScreen.position.set(0, h + 0.13, -0.1);
    laptopScreen.rotation.x = -0.22;
    g.add(laptopScreen);

    scene.add(g);
  }

  function addBed(x, z, w, d) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const frame = new THREE.Mesh(new RoundedBoxGeometry(w, 0.24, d, 2, 0.02), mats.bedFrame);
    frame.position.y = 0.15;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);

    const mattress = new THREE.Mesh(new RoundedBoxGeometry(w - 0.06, 0.16, d - 0.06, 3, 0.03), mats.mattress);
    mattress.position.y = 0.32;
    mattress.castShadow = true;
    g.add(mattress);

    // Folded blanket
    const horizontal = w > d;
    const blW = horizontal ? w * 0.62 : w - 0.04;
    const blD = horizontal ? d - 0.04 : d * 0.62;
    const blanket = new THREE.Mesh(new RoundedBoxGeometry(blW, 0.05, blD, 2, 0.02), mats.blanket);
    blanket.position.set(horizontal ? w * 0.16 : 0, 0.4, horizontal ? 0 : d * 0.16);
    g.add(blanket);

    // Pillow
    const pilW = horizontal ? 0.36 : w * 0.68;
    const pilD = horizontal ? d * 0.68 : 0.36;
    const pillow = new THREE.Mesh(new RoundedBoxGeometry(pilW, 0.09, pilD, 3, 0.03), mats.pillow);
    pillow.position.set(horizontal ? -w / 2 + 0.26 : 0, 0.43, horizontal ? 0 : -d / 2 + 0.26);
    g.add(pillow);

    scene.add(g);
  }

  function addBathroomFixtures() {
    // Bathtub along left wall
    const tub = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.5, 1.7, 3, 0.06), mats.ceramic);
    tub.position.set(-3.65, 0.25, -0.5);
    tub.castShadow = true;
    scene.add(tub);

    // Vanity sink
    const vanity = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.78, 0.8, 2, 0.02), mats.wardrobe);
    vanity.position.set(-3.75, 0.39, 1.45);
    vanity.castShadow = true;
    scene.add(vanity);

    const basin = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.08, 0.56, 2, 0.02), mats.ceramic);
    basin.position.set(-3.75, 0.8, 1.45);
    scene.add(basin);
  }

  function addRouter() {
    const g = new THREE.Group();
    g.position.copy(ROUTER_POS);

    const body = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.08, 0.26, 2, 0.02), mats.metalDark);
    body.castShadow = true;
    g.add(body);

    const antGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.26, 10);
    [-0.14, 0.14].forEach((ax) => {
      const ant = new THREE.Mesh(antGeo, mats.metalDark);
      ant.position.set(ax, 0.14, -0.08);
      ant.rotation.x = -0.15;
      g.add(ant);
    });

    // Glowing cyan LED strip
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    led.position.set(0, 0.02, 0.13);
    g.add(led);

    scene.add(g);
  }

  function addRoomLabel(text, x, z) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 72;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 22, 27, 0.72)';
    ctx.beginPath();
    ctx.roundRect(16, 10, 288, 52, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f3f4f6';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 160, 36);

    const tex = new THREE.CanvasTexture(c);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.position.set(x, 2.55, z);
    sprite.scale.set(2.9, 0.65, 1);
    scene.add(sprite);
  }

  // === FLOORS ===
  addFloor(1.5, -6.5, 6.0, -2.5, 'R1');
  addFloor(-3.0, -7.5, 1.5, -1.5, 'R2');
  addFloor(-4.2, -1.5, -1.0, 2.5, null, true);
  addFloor(-1.0, -1.5, 1.5, 2.5, null);
  addFloor(1.5, -2.5, 8.0, -0.3, null);
  addFloor(-4.2, 2.5, 1.5, 9.5, 'R3');

  // === WALLS & DOORS ===
  // R1
  addWall(1.5, -6.5, 6.0, -6.5);
  addWall(6.0, -6.5, 6.0, -2.5);
  addWall(1.5, -2.5, 3.2, -2.5);
  addDoor(3.2, -2.5, 4.4, -2.5);
  addWall(4.4, -2.5, 6.0, -2.5);

  // R2
  addWall(-3.0, -7.5, 1.5, -7.5);
  addWall(-3.0, -7.5, -3.0, -1.5);
  addWall(1.5, -7.5, 1.5, -2.5);
  addDoor(1.5, -2.5, 1.5, -1.5);
  addWall(-3.0, -1.5, 1.5, -1.5);

  // Bathroom + Hallway
  addWall(-4.2, -1.5, -3.0, -1.5);
  addWall(-4.2, -1.5, -4.2, 2.5);
  addWall(-1.0, -1.5, -1.0, 0.5);
  addDoor(-1.0, 0.5, -1.0, 1.6);
  addWall(-1.0, 1.6, -1.0, 2.5);

  // Entrance corridor
  addWall(5.6, -2.5, 5.6, -1.7);
  addWall(5.6, -1.7, 8.0, -1.7);
  addWall(1.5, -0.3, 8.0, -0.3);
  addWall(1.5, -0.3, 1.5, 2.5);

  // R3
  addWall(-4.2, 2.5, -0.2, 2.5);
  addDoor(-0.2, 2.5, 1.1, 2.5);
  addWall(1.1, 2.5, 1.5, 2.5);
  addWall(-4.2, 2.5, -4.2, 9.5);
  addWall(1.5, 2.5, 1.5, 9.5);
  addWall(-4.2, 9.5, 1.5, 9.5);

  // === FURNITURE ===
  // R1
  addWardrobe(2.5, -6.12, 1.45, 0.58);
  addDesk(1.9, -4.2, 0.68, 1.45);
  addBed(5.42, -5.0, 0.98, 2.0);

  // R2
  addBed(-2.35, -6.4, 0.98, 1.9);
  addBed(0.85, -6.4, 0.98, 1.9);
  addDesk(-2.58, -4.2, 0.68, 1.5);
  addWardrobe(1.12, -4.0, 0.58, 1.6);
  addBed(-2.35, -2.6, 0.98, 1.9);

  // Corridor wardrobe
  addWardrobe(6.9, -1.32, 1.85, 0.58);

  // Bathroom
  addBathroomFixtures();

  // R3
  addWardrobe(-3.4, 2.88, 1.25, 0.58);
  addDesk(-1.8, 2.88, 1.35, 0.64);
  addBed(-2.9, 4.1, 1.9, 0.92);
  addWardrobe(-3.82, 4.9, 0.58, 0.65);
  addBed(-2.9, 5.65, 1.9, 0.92);
  addWardrobe(-3.82, 6.45, 0.58, 0.65);
  addBed(-2.9, 7.2, 1.9, 0.92);
  addWardrobe(-3.82, 8.0, 0.58, 0.65);
  addBed(-2.9, 8.75, 1.9, 0.92);
  addDesk(1.08, 7.6, 0.68, 1.85);

  addRouter();

  addRoomLabel('КОМНАТА-1 (R1)', 3.75, -4.5);
  addRoomLabel('КОМНАТА-2 (R2)', -0.75, -4.5);
  addRoomLabel('ВАННАЯ', -2.6, 0.5);
  addRoomLabel('РОУТЕР', 2.2, -2.15);
  addRoomLabel('КОМНАТА-3 (R3)', -1.35, 6.0);

  return { floorMeshes };
}
