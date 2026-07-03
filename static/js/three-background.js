/* =====================================================
   WildTrack — 3D Realistic Animal Background
   Animals walk horizontally across the foreground
   ===================================================== */

(function () {
  'use strict';

  const container = document.getElementById('three-bg');
  if (!container) return;

  /* ── Scene ───────────────────────────────── */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a1a0a, 0.006);

  /* ── Camera (low, documentary angle) ─────── */
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 2.0, 14);
  camera.lookAt(0, 0.5, 4);

  /* ── Renderer ────────────────────────────── */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  /* ── Lights ──────────────────────────────── */
  const ambient = new THREE.AmbientLight(0x2a4a2a, 0.25);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffddbb, 0.9);
  sun.position.set(-12, 20, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 50;
  sun.shadow.camera.left = -25;
  sun.shadow.camera.right = 25;
  sun.shadow.camera.top = 25;
  sun.shadow.camera.bottom = -25;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x88bbff, 0.25);
  fill.position.set(8, 12, -12);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x4ade80, 0.15);
  rim.position.set(0, -3, -18);
  scene.add(rim);

  /* ── Ground ──────────────────────────────── */
  const groundGeo = new THREE.PlaneGeometry(120, 60);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1a2a0a,
    roughness: 0.95,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.3, 5);
  ground.receiveShadow = true;
  scene.add(ground);

  /* ── Distant trees ────────────────────────── */
  function makeTree(x, z, s) {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x0d2d0d, roughness: 0.8 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.5 * s, 1.8 * s, 6), trunkMat);
    trunk.position.y = 0.9 * s;
    trunk.castShadow = true; g.add(trunk);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.0 * s, 1.6 * s, 6), leafMat);
    c1.position.y = 2.2 * s; c1.castShadow = true; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.7 * s, 1.2 * s, 6), leafMat);
    c2.position.y = 3.0 * s; c2.castShadow = true; g.add(c2);
    g.position.set(x, -0.3, z);
    return g;
  }
  for (let i = 0; i < 35; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 22;
    scene.add(makeTree(Math.cos(a) * r, Math.sin(a) * r + 2, 0.7 + Math.random() * 0.6));
  }

  /* ── Ground grass ────────────────────────── */
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x2a4a1a, roughness: 0.9 });
  for (let i = 0; i < 400; i++) {
    const g = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.15 + Math.random() * 0.25, 3), grassMat);
    g.position.set((Math.random() - 0.5) * 80, -0.2, (Math.random() - 0.5) * 40 + 5);
    g.rotation.set(Math.random() * 0.2, Math.random() * Math.PI * 2, 0);
    scene.add(g);
  }

  /* ── Body profile curves per species ─────── */
  /* Returns a set of [radius, yOffset] at each x position */
  function getBodyProfile(species, t) {
    /* t goes from 0 (rear) to 1 (front) */
    const r = species === 'bear' ? 1.2 : species === 'deer' ? 0.9 : species === 'rabbit' ? 0.55 : 0.85;
    const h = species === 'bear' ? 0.65 : species === 'deer' ? 0.55 : species === 'rabbit' ? 0.35 : 0.5;
    const neck = species === 'deer' ? 0.15 : species === 'wolf' ? 0.1 : species === 'fox' ? 0.1 : 0.05;

    /* width along body: narrow at neck and rear, wide in middle */
    let width = Math.sin(t * Math.PI) * r;
    if (t > 0.85) {
      const n = (t - 0.85) / 0.15;
      width *= (1 - n * 0.4);
    }
    if (t < 0.15) {
      width *= 0.6 + t / 0.15 * 0.4;
    }

    /* height along body: lower at neck and rear */
    let height = Math.sin(t * Math.PI) * h * 0.7 + h * 0.3;
    if (t > 0.85) {
      const n = (t - 0.85) / 0.15;
      height *= (1 - n * 0.3);
    }

    return { width, height };
  }

  /* ── Build organic body mesh ─────────────── */
  function buildOrganicBody(species, segments) {
    segments = segments || 20;
    const rings = 14;
    const verts = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const { width, height } = getBodyProfile(species, t);
      const xPos = (t - 0.5) * 2; /* -1 to 1 */

      for (let j = 0; j <= rings; j++) {
        const theta = (j / rings) * Math.PI * 2;
        const px = xPos;
        const py = Math.sin(theta) * height;
        const pz = Math.cos(theta) * width;
        verts.push(px, py, pz);
        uvs.push(t, j / rings);
      }
    }

    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < rings; j++) {
        const a = i * (rings + 1) + j;
        const b = a + rings + 1;
        indices.push(a, b, a + 1);
        indices.push(b, b + 1, a + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /* ── Animal Colors ───────────────────────── */
  const COLORS = {
    wolf:     { fur: 0x7a7a7a, dark: 0x4a4a4a, belly: 0x9a9a9a, nose: 0x1a1a1a },
    deer:     { fur: 0x8a6a3a, dark: 0x5a3a1a, belly: 0xba9a6a, nose: 0x3a2a1a },
    bear:     { fur: 0x4a3a2a, dark: 0x2a1a0a, belly: 0x6a4a3a, nose: 0x1a0a00 },
    leopard:  { fur: 0xcc8833, dark: 0x8a5522, belly: 0xddbb77, nose: 0x3a1a0a },
    fox:      { fur: 0xcc6622, dark: 0x883311, belly: 0xeecc99, nose: 0x2a0a00 },
    rabbit:   { fur: 0xaaaaaa, dark: 0x777777, belly: 0xdddddd, nose: 0x555555 },
  };

  /* ── Build Animal ─────────────────────────── */
  function createAnimal(species) {
    const C = COLORS[species] || COLORS.wolf;
    const s = species === 'bear' ? 1.5 : species === 'deer' ? 1.2 : species === 'rabbit' ? 0.55 : 1.0;

    const group = new THREE.Group();

    function makeMat(color, opts) {
      return new THREE.MeshStandardMaterial({
        color, roughness: 0.55, metalness: 0.02, flatShading: false, ...opts,
      });
    }

    /* ── Body (organic curve-based) ──────────── */
    const bodyGeo = buildOrganicBody(species);
    const body = new THREE.Mesh(bodyGeo, makeMat(C.fur));
    body.scale.set(s, s, s);
    body.position.y = s * 0.35;
    body.castShadow = true;
    group.add(body);

    /* ── Belly patch ──────────────────────────── */
    const bellyGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.5);
    const bp = bellyGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      x *= s * 0.65; y *= s * 0.1; z *= s * 0.35;
      bp.setXYZ(i, x, y, z);
    }
    bellyGeo.computeVertexNormals();
    const belly = new THREE.Mesh(bellyGeo, makeMat(C.belly));
    belly.position.set(0, s * 0.05, 0);
    group.add(belly);

    /* ── Neck ────────────────────────────────── */
    const neckLen = species === 'deer' ? s * 0.5 : species === 'wolf' ? s * 0.35 : s * 0.25;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(s * 0.2, s * 0.3, neckLen, 10),
      makeMat(C.fur)
    );
    neck.position.set(s * 0.55, s * 0.55, 0);
    neck.rotation.z = species === 'deer' ? -0.4 : -0.25;
    neck.castShadow = true;
    group.add(neck);

    /* ── Head (elongated sphere) ─────────────── */
    const headGeo = new THREE.SphereGeometry(1, 18, 16);
    const hp = headGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
      const stretch = species === 'wolf' ? 1.5 : species === 'deer' ? 1.6 : species === 'fox' ? 1.4 : 1.2;
      x *= s * 0.22 * stretch;
      y *= s * 0.18;
      z *= s * 0.18;
      hp.setXYZ(i, x, y, z);
    }
    headGeo.computeVertexNormals();
    const head = new THREE.Mesh(headGeo, makeMat(C.fur));
    head.position.set(s * 0.8 + s * 0.05 * (species === 'deer' ? 0.1 : 0), s * 0.7, 0);
    head.castShadow = true;
    group.add(head);

    /* ── Snout ───────────────────────────────── */
    const snoutGeo = new THREE.SphereGeometry(1, 12, 10);
    const sp = snoutGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
      const st = 0.5 + (x + 1) * 0.3;
      x *= s * 0.12 * st;
      y *= s * 0.08;
      z *= s * 0.1;
      sp.setXYZ(i, x, y, z);
    }
    snoutGeo.computeVertexNormals();
    const snout = new THREE.Mesh(snoutGeo, makeMat(C.nose, { roughness: 0.8 }));
    snout.position.set(s * 0.98 + s * 0.05 * (species === 'deer' ? 0.1 : 0), s * 0.62, 0);
    group.add(snout);

    /* ── Ears ───────────────────────────────── */
    const earMat = makeMat(C.dark);
    [-1, 1].forEach(side => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(s * 0.07, s * 0.22, 6), earMat);
      ear.position.set(s * 0.72, s * 0.92, side * s * 0.12);
      ear.rotation.z = side * 0.35;
      ear.rotation.x = -0.3;
      group.add(ear);
    });

    /* ── Eyes (glowing green) ──────────────── */
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x22cc55, emissive: 0x22cc55, emissiveIntensity: 0.2,
    });
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(s * 0.03, 8, 8), eyeMat);
      eye.position.set(s * 0.88, s * 0.74, side * s * 0.12);
      group.add(eye);
    });

    /* ── Legs ────────────────────────────────── */
    const legMat = makeMat(C.dark);
    const legLen = species === 'deer' ? s * 0.75 : species === 'bear' ? s * 0.45 : s * 0.55;
    const legOff = species === 'deer' ? s * 0.25 : species === 'bear' ? s * 0.35 : s * 0.3;
    const legs = [];
    const legPos = [
      [-s * 0.28, s * 0.15, s * 0.16],
      [-s * 0.28, s * 0.15, -s * 0.16],
      [s * 0.28, s * 0.15, s * 0.16],
      [s * 0.28, s * 0.15, -s * 0.16],
    ];
    legPos.forEach(pos => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(s * 0.05, s * 0.06, legLen, 6),
        legMat
      );
      leg.position.set(pos[0], pos[1] - legLen / 2, pos[2]);
      leg.castShadow = true;
      group.add(leg);
      legs.push(leg);
    });

    /* ── Tail ────────────────────────────────── */
    const tailMat = makeMat(species === 'fox' ? 0xeecc99 : C.dark);
    const tailL = species === 'fox' ? s * 0.55 : species === 'wolf' ? s * 0.4 : species === 'rabbit' ? s * 0.08 : s * 0.25;
    const tailThick = species === 'fox' ? s * 0.06 : s * 0.04;
    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(tailThick * 0.5, tailThick, tailL, 6),
      tailMat
    );
    tail.position.set(-s * 0.5, s * 0.3, 0);
    tail.rotation.x = species === 'rabbit' ? 0.1 : 0.7;
    group.add(tail);

    /* ── Antlers (deer only) ────────────────── */
    if (species === 'deer') {
      const antlerMat = makeMat(0x6a5a3a, { roughness: 0.9 });
      [-1, 1].forEach(side => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, s * 0.3, 4), antlerMat);
        base.position.set(s * 0.68, s * 0.95, side * s * 0.1);
        base.rotation.z = side * 0.45;
        base.rotation.x = -0.15; group.add(base);
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, s * 0.18, 4), antlerMat);
        b1.position.set(s * 0.72, s * 1.08, side * s * 0.17);
        b1.rotation.z = side * 0.7; b1.rotation.x = -0.5; group.add(b1);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, s * 0.14, 4), antlerMat);
        b2.position.set(s * 0.65, s * 1.12, side * s * 0.08);
        b2.rotation.z = side * 0.3; b2.rotation.x = -0.8; group.add(b2);
      });
    }

    /* ── Spots (leopard only) ──────────────── */
    if (species === 'leopard') {
      const spotMat = makeMat(0x2a1a0a);
      for (let i = 0; i < 18; i++) {
        const spot = new THREE.Mesh(new THREE.CircleGeometry(s * 0.03 + Math.random() * 0.03, 5), spotMat);
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.1 + Math.random() * 0.5;
        spot.position.set(Math.cos(ang) * rad * s, s * 0.2 + Math.random() * s * 0.35, Math.sin(ang) * rad * s * 0.4);
        spot.lookAt(spot.position.x * 2, 0, spot.position.z * 2);
        group.add(spot);
      }
    }

    group.userData = { legs, body, head, species, s, tailRef: tail, legLen };
    return group;
  }

  const SPECIES = ['wolf', 'leopard', 'deer', 'bear', 'fox', 'rabbit'];

  /* ── Spawn ────────────────────────────────── */
  const animals = [];

  function spawnAnimal() {
    const species = SPECIES[Math.floor(Math.random() * SPECIES.length)];
    const dir = Math.random() > 0.5 ? 1 : -1;
    const zPos = 3 + Math.random() * 5;
    const xStart = dir === 1 ? -22 : 22;
    const speed = species === 'rabbit' ? 3.8 : species === 'leopard' ? 3.0 : species === 'fox' ? 2.6 : species === 'deer' ? 2.4 : species === 'wolf' ? 2.0 : 1.3;

    const animal = createAnimal(species);
    animal.position.set(xStart, -0.3, zPos);
    animal.rotation.y = dir === 1 ? 0 : Math.PI;
    animal.userData.dir = dir;
    animal.userData.speed = speed * (0.7 + Math.random() * 0.6);
    animal.userData.phase = Math.random() * 100;

    animal.traverse(child => { if (child.isMesh) child.castShadow = true; });
    scene.add(animal);
    animals.push(animal);
  }

  for (let i = 0; i < 6; i++) {
    setTimeout(() => spawnAnimal(), i * 2000);
  }

  /* ── Resize ──────────────────────────────── */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ── Animation ───────────────────────────── */
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    animals.forEach((animal, idx) => {
      const u = animal.userData;
      u.phase += dt * u.speed;

      /* Leg cycle */
      const cyc = u.phase * 3;
      u.legs[0].rotation.x = Math.sin(cyc) * 0.4;
      u.legs[1].rotation.x = -Math.sin(cyc) * 0.4;
      u.legs[2].rotation.x = -Math.sin(cyc + Math.PI) * 0.4;
      u.legs[3].rotation.x = Math.sin(cyc + Math.PI) * 0.4;

      /* Body bob */
      u.body.position.y = u.s * 0.35 + Math.abs(Math.sin(cyc)) * 0.03 * u.s;

      /* Head sway */
      u.head.rotation.z = Math.sin(t * 0.6 + idx) * 0.04;
      u.head.rotation.x = Math.sin(t * 0.3 + idx) * 0.015;

      /* Tail */
      if (u.tailRef) {
        u.tailRef.rotation.z = Math.sin(t * 2.5 + idx) * 0.08;
      }

      /* Move */
      animal.position.x += u.dir * u.speed * dt;

      /* Respawn when off-screen */
      const limit = 26;
      if ((u.dir === 1 && animal.position.x > limit) ||
          (u.dir === -1 && animal.position.x < -limit)) {
        scene.remove(animal);
        const i = animals.indexOf(animal);
        if (i > -1) animals.splice(i, 1);
      }
    });

    while (animals.length < 5) spawnAnimal();

    renderer.render(scene, camera);
  }

  animate();
})();
