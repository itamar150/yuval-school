// 3D world map: seven floating islands built from simple shapes, a plank path between them,
// and the character standing on the current island. The station badges are ordinary HTML
// buttons (owned by map.js) that this module keeps glued to the islands.
import * as THREE from 'three';

const SPACING = 9;
const GREY = 0x9aa3b8;

const islandPos = (i) => new THREE.Vector3(i * SPACING, Math.sin(i * 1.7) * 0.9, Math.sin(i * 1.15 + 0.6) * 4.2);

export function createMap3D(container, { stations, current, characterImage, characterModel, markers }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfeafc, 30, 75);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7e8, 1.9));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
  sun.position.set(-6, 12, 8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  const disposables = [];
  const spinners = [];
  const glowers = [];
  const mat = (color, opts = {}) => {
    const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
    disposables.push(m);
    return m;
  };
  const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    disposables.push(geo);
    return mesh;
  };

  // ---------- island decorations, one small scene per station ----------
  const tree = (g, c, x, z, s = 1, crown = 0x3f9d4f) => {
    add(g, new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.6 * s, 6), mat(c(0x8a5a2b)), x, 0.6 + 0.3 * s, z);
    add(g, new THREE.ConeGeometry(0.5 * s, 1.1 * s, 7), mat(c(crown)), x, 0.6 + 1.0 * s, z);
  };
  const house = (g, c, x, z, s = 1, wall = 0xfff1d6, roof = 0xd9534f) => {
    add(g, new THREE.BoxGeometry(0.9 * s, 0.7 * s, 0.8 * s), mat(c(wall)), x, 0.3 + 0.35 * s + 0.3, z);
    const r = add(g, new THREE.ConeGeometry(0.8 * s, 0.6 * s, 4), mat(c(roof)), x, 0.6 + 0.7 * s + 0.3 * s, z);
    r.rotation.y = Math.PI / 4;
  };
  const tower = (g, c, x, z, h, wall, roof) => {
    add(g, new THREE.CylinderGeometry(0.34, 0.38, h, 10), mat(c(wall)), x, 0.6 + h / 2, z);
    add(g, new THREE.ConeGeometry(0.48, 0.8, 10), mat(c(roof)), x, 0.6 + h + 0.4, z);
  };
  const DECOR = {
    1(g, c) {
      house(g, c, -0.9, 0.3, 1); house(g, c, 0.6, -0.5, 0.8, 0xfff1d6, 0xe98b2a); house(g, c, 0.9, 0.9, 0.7, 0xfde9c9, 0xc94f7c);
      tree(g, c, -1.6, -0.8, 0.9); tree(g, c, 1.8, -0.2, 0.8); tree(g, c, -0.2, -1.5, 1);
    },
    2(g, c, glow) {
      add(g, new THREE.ConeGeometry(1.7, 2.8, 6), mat(c(0x6b5bd6)), -0.2, 2.0, -0.5);
      add(g, new THREE.ConeGeometry(1.0, 1.8, 5), mat(c(0x8a79e8)), 1.3, 1.5, -0.2);
      add(g, new THREE.CylinderGeometry(0.55, 0.6, 0.9, 10, 1, false, 0, Math.PI), mat(c(0x241b5e)), -0.1, 1.05, 0.72).rotation.y = -Math.PI / 2;
      [[-1.3, 0.9, 0.7], [0.8, 1.2, 0.9], [0.2, 0.6, 0.55], [1.7, 0.8, 0.5]].forEach(([x, z, s]) => {
        const m = add(g, new THREE.OctahedronGeometry(0.42 * s), mat(c(0x5fd6ff), glow ? { emissive: 0x1d8fd0, emissiveIntensity: 0.9 } : {}), x, 0.6 + 0.5 * s, z);
        m.scale.y = 1.7;
        if (glow) glowers.push(m);
      });
    },
    3(g, c) {
      add(g, new THREE.BoxGeometry(1.7, 1.1, 1.3), mat(c(0xc98a3a)), -0.3, 1.15, -0.3);
      add(g, new THREE.ConeGeometry(1.45, 0.8, 4), mat(c(0x8a4b14)), -0.3, 2.1, -0.3).rotation.y = Math.PI / 4;
      [[1.3, 1.5, 0.4, 0.75], [0.4, 2.0, 0.75, 0.5], [-1.5, 1.2, 0.6, 0.55]].forEach(([x, y, z, r], i) => {
        const gear = add(g, new THREE.TorusGeometry(r, r * 0.3, 6, 10), mat(c(0xffc233)), x, y, z);
        add(gear, new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.2, 8), mat(c(0xe09a2b))).rotation.x = Math.PI / 2;
        spinners.push({ mesh: gear, speed: i % 2 ? -0.7 : 0.7 });
      });
    },
    4(g, c) {
      add(g, new THREE.CylinderGeometry(1.5, 1.5, 0.08, 20), mat(c(0x56c7f2)), 0, 0.64, 0.2);
      const arch = add(g, new THREE.TorusGeometry(1.25, 0.26, 6, 14, Math.PI), mat(c(0xcfd6e6)), 0, 0.62, 0.2);
      arch.scale.z = 2.6;
      add(g, new THREE.BoxGeometry(0.5, 2.6, 0.1), mat(c(0xbfeaff), { transparent: true, opacity: 0.75 }), 0.4, -0.6, 2.35);
      add(g, new THREE.ConeGeometry(1.1, 2.2, 5), mat(c(0xe8f1fb)), -1.2, 1.7, -1.3);
      tree(g, c, 1.7, -1.0, 0.8);
    },
    5(g, c) {
      [[-1.6, -0.6, 1.1], [-0.9, -1.4, 0.9], [1.5, -1.0, 1.2], [1.9, 0.5, 0.8], [-1.9, 0.9, 0.9], [0.4, -1.7, 1]].forEach(([x, z, s]) => tree(g, c, x, z, s));
      [[-0.9, 1.3], [-0.3, 0.6], [0.3, 0.0], [0.9, 0.7], [0.2, 1.5]].forEach(([x, z]) => add(g, new THREE.CylinderGeometry(0.26, 0.28, 0.1, 9), mat(c(0xd9dde8)), x, 0.65, z));
    },
    6(g, c, glow) {
      [[-1.4, -0.5, 1.2], [1.2, -0.9, 1.4], [0.1, 0.9, 1], [-0.6, -1.5, 0.9], [1.8, 0.7, 0.8]].forEach(([x, z, s]) => {
        add(g, new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 0.9 * s, 6), mat(c(0x5a3a7a)), x, 0.6 + 0.45 * s, z);
        add(g, new THREE.IcosahedronGeometry(0.62 * s, 0), mat(c(0xa45be0)), x, 0.6 + 1.2 * s, z);
      });
      [[-0.4, 0.2], [0.9, 0.2], [-1.6, 0.8], [0.4, -0.6]].forEach(([x, z], i) => {
        const m = add(g, new THREE.SphereGeometry(0.13, 8, 6), mat(c(0xff9df5), glow ? { emissive: 0xff5fe0, emissiveIntensity: 1.2 } : {}), x, 1.3 + (i % 2) * 0.7, z);
        if (glow) glowers.push(m);
      });
    },
    7(g, c, glow) {
      add(g, new THREE.BoxGeometry(2.6, 1.0, 1.2), mat(c(0xf3d9a4)), 0, 1.1, -0.2);
      tower(g, c, -1.3, -0.2, 1.9, 0xf8e4b8, 0x8a5be0); tower(g, c, 1.3, -0.2, 1.9, 0xf8e4b8, 0x8a5be0);
      tower(g, c, 0, -0.6, 2.9, 0xfdeccb, 0xd6557f);
      const gate = add(g, new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12, 1, false, 0, Math.PI), mat(c(0xff8fd0), glow ? { emissive: 0xff4fb0, emissiveIntensity: 1 } : {}), 0, 0.62, 0.42);
      gate.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      if (glow) glowers.push(gate);
    },
  };

  // ---------- islands ----------
  const islands = stations.map((st, i) => {
    const locked = st.status === 'locked';
    const tone = (hex) => (locked ? new THREE.Color(hex).lerp(new THREE.Color(GREY), 0.82).getHex() : hex);
    const g = new THREE.Group();
    const base = islandPos(i);
    g.position.copy(base);
    add(g, new THREE.CylinderGeometry(2.7, 2.45, 0.6, 9), mat(tone(0x77cf5b)), 0, 0.3, 0);
    add(g, new THREE.CylinderGeometry(2.45, 2.0, 0.6, 9), mat(tone(0xa9793f)), 0, -0.3, 0);
    add(g, new THREE.ConeGeometry(2.0, 3.4, 7), mat(tone(0x8a6235)), 0, -2.3, 0).rotation.x = Math.PI;
    DECOR[st.id](g, tone, !locked);
    scene.add(g);
    return { id: st.id, group: g, base, phase: i * 1.3, marker: markers.querySelector(`.marker[data-id="${st.id}"]`) };
  });

  // ---------- plank path ----------
  const curvePts = [];
  islands.forEach((isl, i) => {
    curvePts.push(isl.base.clone().add(new THREE.Vector3(0, 0.62, 1.9)));
    if (i < islands.length - 1) {
      const mid = isl.base.clone().lerp(islands[i + 1].base, 0.5).add(new THREE.Vector3(0, -0.35, 2.3));
      curvePts.push(mid);
    }
  });
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const plankCount = 150;
  const plankGeo = new THREE.BoxGeometry(0.22, 0.07, 0.95);
  const plankMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  disposables.push(plankGeo, plankMat);
  const planks = new THREE.InstancedMesh(plankGeo, plankMat, plankCount);
  const reachedUntil = (stations.filter((s) => s.status !== 'locked').length - 1) / (stations.length - 1);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    dummy.position.copy(curve.getPointAt(t));
    dummy.lookAt(dummy.position.clone().add(curve.getTangentAt(t)));
    dummy.rotateY(Math.PI / 2);
    dummy.updateMatrix();
    planks.setMatrixAt(i, dummy.matrix);
    planks.setColorAt(i, new THREE.Color(t <= reachedUntil + 0.001 ? (i % 2 ? 0xf6dfa6 : 0xe9c57c) : 0xb9c0d0));
  }
  scene.add(planks);

  // ---------- clouds and far rocks, for depth ----------
  const cloudMat = mat(0xffffff, { transparent: true, opacity: 0.9, flatShading: false });
  const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
  disposables.push(cloudGeo);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      puff.position.set(k * 1.1 - 1.6, Math.sin(k * 2.1) * 0.25, Math.cos(k * 1.7) * 0.4);
      puff.scale.setScalar(0.7 + ((i + k) % 3) * 0.28);
      g.add(puff);
    }
    g.position.set(-10 + i * 5.2, -5 + (i % 4) * 2.6 + (i % 3 === 0 ? 9 : 0), -9 - (i % 5) * 3.5);
    g.scale.setScalar(1 + (i % 3) * 0.5);
    scene.add(g);
    clouds.push(g);
  }
  for (let i = 0; i < 9; i++) {
    const rock = new THREE.Group();
    add(rock, new THREE.CylinderGeometry(0.9, 0.7, 0.3, 7), mat(0x86d06a), 0, 0.15, 0);
    add(rock, new THREE.ConeGeometry(0.7, 1.3, 6), mat(0x9a7445), 0, -0.65, 0).rotation.x = Math.PI;
    rock.position.set(-6 + i * 8, 3 + Math.sin(i * 2.3) * 3.5, -12 - (i % 3) * 5);
    scene.add(rock);
  }

  // ---------- character ----------
  const hero = new THREE.Group();
  const heroIsland = islands.find((isl) => isl.id === current) || islands[0];
  scene.add(hero);
  const loader = new THREE.TextureLoader();
  let heroTexture = null;
  function standPicture() {
    heroTexture = loader.load(characterImage, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      disposables.push(m);
      const sprite = new THREE.Sprite(m);
      sprite.scale.set(2.5, 2.5, 1);
      sprite.position.y = 1.25;
      hero.add(sprite);
    });
  }
  if (characterModel) {
    import('three/addons/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(characterModel))
      .then((gltf) => {
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());
        gltf.scene.scale.setScalar(2.3 / size.y);
        gltf.scene.position.y = -box.min.y * (2.3 / size.y);
        hero.add(gltf.scene);
        hero.userData.spin = true;
      })
      .catch(standPicture);
  } else standPicture();

  // ---------- camera: glides along the path; drag, wheel or arrow keys to look around ----------
  const minX = islands[0].base.x;
  const maxX = islands[islands.length - 1].base.x;
  let targetX = heroIsland.base.x;
  let camX = Math.max(minX, targetX - SPACING * 0.8);
  const zAt = (x) => {
    const f = THREE.MathUtils.clamp(x / SPACING, 0, islands.length - 1);
    const a = islands[Math.floor(f)].base.z;
    const b = islands[Math.min(islands.length - 1, Math.floor(f) + 1)].base.z;
    return a + (b - a) * (f - Math.floor(f));
  };
  let width = 1;
  let height = 1;
  function resize() {
    width = container.clientWidth || 1;
    height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const canvas = renderer.domElement;
  let drag = null;
  const worldPerPixel = () => 16 / Math.max(width, 320);
  const onDown = (e) => { drag = { x: e.clientX, start: targetX }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
  const onMove = (e) => { if (drag) targetX = THREE.MathUtils.clamp(drag.start - (e.clientX - drag.x) * worldPerPixel(), minX, maxX); };
  const onUp = () => { drag = null; canvas.style.cursor = 'grab'; };
  const onWheel = (e) => { e.preventDefault(); targetX = THREE.MathUtils.clamp(targetX + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.02, minX, maxX); };
  const onFocus = (e) => { const m = e.target.closest('.marker'); if (m) focus(Number(m.dataset.id)); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  markers.addEventListener('focusin', onFocus);

  function focus(id) {
    const isl = islands.find((x) => x.id === id);
    if (isl) targetX = isl.base.x;
  }
  function step(dir) {
    const i = THREE.MathUtils.clamp(Math.round(targetX / SPACING) + dir, 0, islands.length - 1);
    targetX = islands[i].base.x;
  }

  // ---------- loop ----------
  const anchor = new THREE.Vector3();
  const clock = new THREE.Clock();
  let raf = 0;
  let alive = true;
  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    camX += (targetX - camX) * Math.min(1, dt * 4);
    const portrait = camera.aspect < 1;
    const dist = portrait ? 17.5 : 14.5;
    const cz = zAt(camX);
    camera.position.set(camX, portrait ? 6.5 : 5.5, cz + dist);
    camera.lookAt(camX, portrait ? -0.6 : 0.6, cz);

    islands.forEach((isl) => { isl.group.position.y = isl.base.y + Math.sin(t * 0.8 + isl.phase) * 0.14; });
    spinners.forEach((s) => { s.mesh.rotation.z += s.speed * dt; });
    glowers.forEach((m, i) => { m.material.emissiveIntensity = 0.8 + Math.sin(t * 2 + i) * 0.45; });
    clouds.forEach((c, i) => { c.position.x += dt * (0.15 + (i % 3) * 0.08); if (c.position.x > maxX + 22) c.position.x = minX - 22; });
    hero.position.set(heroIsland.base.x - 0.4, heroIsland.group.position.y + 0.62 + Math.abs(Math.sin(t * 2.2)) * 0.22, heroIsland.base.z + 1.9);
    if (hero.userData.spin) hero.rotation.y = Math.sin(t * 0.9) * 0.6;

    renderer.render(scene, camera);

    islands.forEach((isl) => {
      if (!isl.marker) return;
      anchor.set(isl.base.x, isl.group.position.y + 4.3, isl.base.z).project(camera);
      const visible = anchor.z < 1 && Math.abs(anchor.x) < 1.25;
      isl.marker.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) {
        isl.marker.style.left = ((anchor.x + 1) / 2) * width + 'px';
        isl.marker.style.top = ((1 - anchor.y) / 2) * height + 'px';
      }
    });
  }
  frame();

  return {
    focus,
    step,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      markers.removeEventListener('focusin', onFocus);
      disposables.forEach((d) => d.dispose());
      if (heroTexture) heroTexture.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
