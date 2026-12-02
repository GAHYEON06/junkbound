import * as THREE from 'three';
import { terrainHeight } from './simulation.js';

// All scenery is original geometry and generated paint. The playable lane is
// intentionally unobstructed; movement and checkpoint collisions belong to sim.
export function createEnvironment(scene) {
  let seed = 90713;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const root = new THREE.Group(); root.name = 'JunkboundSalvageWorks'; scene.add(root);
  const previous = { background: scene.background, fog: scene.fog, environment: scene.environment };
  scene.background = new THREE.Color('#081620'); scene.fog = new THREE.FogExp2('#152a33', .012);
  const textures = [], materials = [], geometries = [], batches = new Map();
  const track = texture => { textures.push(texture); return texture; };

  function canvasTexture(kind, color, size = 512) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const g = canvas.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 16000; i++) {
      const n = Math.floor(55 + random() * 130);
      g.fillStyle = `rgba(${n},${n},${n},${kind === 'ground' ? .13 : .075})`;
      g.fillRect(random() * size, random() * size, .4 + random() * 3.5, .4 + random() * 2);
    }
    for (let i = 0; i < 42; i++) {
      const x = random() * size, y = random() * size, r = 4 + random() * 60;
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, kind === 'ground' ? 'rgba(2,15,20,.4)' : 'rgba(60,27,10,.22)'); stain.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = stain; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (kind === 'metal') {
      for (let i = 0; i < 110; i++) { const y = random() * size; g.strokeStyle = i % 3 ? '#e6d9b111' : '#101b212b'; g.lineWidth = random() + .3; g.beginPath(); g.moveTo(0, y); g.lineTo(size, y + (random() - .5) * 4); g.stroke(); }
      for (let i = 0; i < 120; i++) { const x = random() * size, y = random() * size; g.fillStyle = '#1c282b70'; g.fillRect(x, y, random() * 14 + 2, random() * 3 + .3); g.fillStyle = '#caa97435'; g.fillRect(x, y + 1, 1 + random() * 8, .7); }
    } else {
      g.strokeStyle = '#09141865'; g.lineWidth = 1.1;
      for (let i = 0; i < 9; i++) { let x = random() * size, y = random() * size; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 12; j++) { x += (random() - .5) * 20; y += random() * 14; g.lineTo(x, y); } g.stroke(); }
    }
    const texture = track(new THREE.CanvasTexture(canvas)); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4; return texture;
  }

  const floorMap = canvasTexture('ground', '#344247'), metalMap = canvasTexture('metal', '#b9bdaf'), wallMap = canvasTexture('wall', '#727a77');
  floorMap.repeat.set(9, 21);
  const material = (color, metalness = .15, roughness = .75, map = null, emissive = null) => {
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, map, ...(emissive ? { emissive, emissiveIntensity: 2.1 } : {}) }); materials.push(m); return m;
  };
  const m = {
    ground: material('#8d9e9f', .5, .37, floorMap), concrete: material('#94a3a0', .12, .85, wallMap),
    dark: material('#162a32', .72, .49, metalMap), steel: material('#71878a', .78, .4, metalMap),
    rust: material('#927258', .55, .72, metalMap), teal: material('#457e7d', .5, .54, metalMap),
    orange: material('#b27646', .45, .59, metalMap), blue: material('#43697c', .5, .58, metalMap),
    yellow: material('#d6b56b', .25, .67), black: material('#0e1b20', .1, .82),
    rubber: material('#172024', .08, .9), wood: material('#786d50', .06, .96, wallMap),
    warm: material('#ffcf86', .15, .28, null, '#ff9b3e'), cold: material('#b9f3f4', .15, .23, null, '#40b8cb'),
  };
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1), cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 12), sphereGeometry = new THREE.SphereGeometry(1, 8, 5);
  geometries.push(boxGeometry, cylinderGeometry, sphereGeometry);
  function add(kind, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const key = `${kind}:${mat.uuid}`; if (!batches.has(key)) batches.set(key, { geometry: kind === 'cylinder' ? cylinderGeometry : kind === 'sphere' ? sphereGeometry : boxGeometry, material: mat, items: [] });
    batches.get(key).items.push({ x, y, z, sx, sy, sz, rx, ry, rz });
  }
  const box = (mat, x, y, z, sx, sy, sz, ry = 0, rz = 0) => add('box', mat, x, y, z, sx, sy, sz, 0, ry, rz);
  const cylinder = (mat, x, y, z, r, h, rx = 0, rz = 0) => add('cylinder', mat, x, y, z, r, h, r, rx, 0, rz);
  const beam = (a, b, width, mat) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), center = start.clone().add(end).multiplyScalar(.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize()), e = new THREE.Euler().setFromQuaternion(q);
    add('box', mat, center.x, center.y, center.z, width, start.distanceTo(end), width, e.x, e.y, e.z);
  };

  // Broad wet paving with narrow inset drainage channels and worn lane paint.
  box(m.ground, 0, -.13, -23, 46, .24, 106);
  // The rendered road samples the exact simulation terrain. A duplicated row
  // immediately beyond the launch edge preserves its abrupt three-meter drop.
  const rows = [...new Set([...Array.from({ length: 213 }, (_, i) => 30 - i * .5), -46.001])].sort((a, b) => b - a);
  const columns = 53, roadPositions = [], roadUV = [], roadIndices = [];
  rows.forEach((z, row) => {
    for (let column = 0; column < columns; column++) {
      const x = -13 + column * .5;
      roadPositions.push(x, terrainHeight(x, z) + .004, z); roadUV.push((x + 23) / 46, (z + 76) / 106);
      if (row < rows.length - 1 && column < columns - 1) { const a = row * columns + column, b = a + columns; roadIndices.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  });
  const roadGeometry = new THREE.BufferGeometry(); roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3)); roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(roadUV, 2)); roadGeometry.setIndex(roadIndices); roadGeometry.computeVertexNormals(); geometries.push(roadGeometry);
  const road = new THREE.Mesh(roadGeometry, m.ground); road.name = 'PhysicsMatchedRampRoad'; road.receiveShadow = true; road.castShadow = true; root.add(road);
  for (const x of [-22.5, 22.5]) box(m.concrete, x, .12, -23, .9, .38, 106);
  for (const x of [-7.2, 7.2]) {
    box(m.black, x, -.002, -23, .24, .018, 105);
    for (let z = 26; z > -76; z -= .65) box(m.steel, x, .012, z, .27, .025, .07);
  }
  for (let z = 25; z > -73; z -= 4.4) for (const x of [-5.5, 5.5]) { const pitch = -Math.atan2(terrainHeight(x, z + .1) - terrainHeight(x, z - .1), .2); add('box', m.yellow, x, terrainHeight(x, z) + .012, z, .1, .013, 2.3, pitch); }
  for (const z of [-1, -25, -49]) for (let i = 0; i < 7; i++) { const x = -3.6 + i * 1.2; box(m.yellow, x, terrainHeight(x, z) + .012, z, .65, .015, .16); }
  for (let i = 0; i < 16; i++) { const x = (i % 2 ? -1 : 1) * (8.2 + random() * 12), z = 27 - random() * 101; box(m.dark, x, .012, z, 1.2 + random() * 2.8, .018, .55 + random() * 2, random() * .4); }

  function sign(text, x, y, z, width = 5, color = '#e5d7b3', angle = 0, background = '#172a30') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = background; g.fillRect(0, 0, 1024, 256); g.strokeStyle = color; g.lineWidth = 5; g.strokeRect(12, 12, 1000, 232);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${text.length > 20 ? 48 : text.length > 13 ? 62 : 86}px monospace`; g.fillText(text, 512, 133);
    const texture = track(new THREE.CanvasTexture(c)); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture }); materials.push(material);
    const geometry = new THREE.PlaneGeometry(width, width / 4); geometries.push(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.rotation.y = angle; root.add(mesh); return mesh;
  }

  function hazard(x, y, z, width, angle = 0) {
    box(m.yellow, x, y, z, width, .22, .16, angle);
    for (let n = 0; n < width / .52; n++) { const dx = -width / 2 + n * .52 + .18; box(m.black, x + Math.cos(angle) * dx, y, z - Math.sin(angle) * dx - .09, .23, .24, .02, angle, -.35); }
  }

  function container(x, z, color, index, stacked = false) {
    const y = stacked ? 4.7 : 1.65, w = 5.2, length = 9.5;
    box(color, x, y, z, w, 3.1, length); box(m.dark, x, y - 1.58, z, w + .16, .2, length + .2);
    for (let j = 0; j < 22; j++) { const zz = z - length / 2 + .24 + j * .43; for (const side of [-1, 1]) box(color, x + side * (w / 2 + .035), y, zz, .085, 2.86, .11); }
    for (let j = 0; j < 12; j++) { const xx = x - w / 2 + .25 + j * .43; box(color, xx, y + 1.58, z, .12, .08, length - .3); }
    for (const side of [-1, 1]) {
      box(m.steel, x + side * 2.43, y, z + length / 2 + .05, .14, 3, .12);
      box(m.dark, x + side * 1.2, y, z + length / 2 + .07, 2.22, 2.9, .08);
      box(color, x + side * 1.2, y, z + length / 2 + .13, 2.13, 2.78, .065);
      cylinder(m.steel, x + side * 1.2, y, z + length / 2 + .21, .035, 2.5);
      for (const dy of [-1, 1]) for (const dx of [-2.45, 2.45]) box(m.rust, x + dx, y + dy * 1.38, z + side * 4.7, .23, .26, .23);
      for (let j = 0; j < 7; j++) add('sphere', m.steel, x + side * 2.42, y - 1.2 + j * .4, z + length / 2 + .15, .028, .028, .028);
    }
    sign(`JB / ${String(2800 + index)}`, x, y + .6, z + length / 2 + .22, 2.4, '#d6d3b8');
    hazard(x, y - 1.12, z + length / 2 + .23, 3.8);
  }
  const colors = [m.teal, m.orange, m.blue];
  for (let i = 0; i < 6; i++) { const z = 18 - i * 16, x = i % 2 ? 15 : -15; container(x, z, colors[i % 3], i); if (i === 1 || i === 4) container(x + .25, z - .2, colors[(i + 1) % 3], i + 8, true); }

  // Factory bays frame the route, without closing off the center passage.
  for (const side of [-1, 1]) {
    const x = side * 22;
    box(m.concrete, x, 4.9, -36, 2.1, 10, 39); box(m.dark, x - side * 1.1, 7.2, -36, .15, 2.1, 37);
    box(m.steel, x, 10.1, -36, 2.8, .35, 40);
    for (let z = -18; z > -55; z -= 5.8) {
      box(m.rust, x - side * 1.24, 4.5, z, .24, 9.1, .3);
      box(m.cold, x - side * 1.21, 7.3, z - 2.5, .05, .9, 1.8);
      box(m.black, x - side * 1.2, 2.5, z - 2.8, .06, 4.5, 4.7);
      for (let dy = .6; dy < 4.8; dy += .28) box(m.steel, x - side * 1.27, dy, z - 2.8, .1, .035, 4.4);
    }
    cylinder(m.rust, side * 19, 3.7, -42, .4, 7.4);
    cylinder(m.steel, side * 19, 7.5, -42, .59, .18);
    cylinder(m.steel, side * 19, 1.2, -42, .6, .18);
    for (const y of [6.3, 6.9]) { cylinder(m.steel, side * 19, y, -31, .17, 28, Math.PI / 2); for (const z of [-21, -31, -41]) cylinder(m.rust, side * 19, y, z, .25, .15, Math.PI / 2); }
  }
  sign('SALVAGE / RECLAMATION', -20.85, 9.1, -31, 8.7, '#d3c6a1', Math.PI / 2);
  sign('AUTHORIZED CREW ONLY', 20.85, 5.5, -29, 6.2, '#91ced0', -Math.PI / 2);

  // Checkpoint gantries: high crossbars and lateral piers leave all physics gates
  // and the full six-meter player corridor to the simulation module.
  const checkpointZ = [-4, -28, -52];
  checkpointZ.forEach((z, i) => {
    for (const x of [-8.3, 8.3]) {
      box(m.concrete, x, .65, z, 1.05, 1.3, 1.1); box(m.dark, x, 4.2, z, .38, 7.2, .4);
      box(m.yellow, x, 1.4, z + .24, .45, .3, .03); box(m.cold, x, 4.8, z + .24, .08, 1.7, .035);
      box(m.warm, x, 7.4, z, .65, .12, .7);
    }
    box(m.steel, 0, 7.9, z, 17.1, .48, .55); box(m.dark, 0, 8.25, z, 17.3, .12, .7);
    for (let x = -7; x < 8; x += 1.7) beam([x, 7.7, z], [x + 1.2, 8.3, z], .07, m.rust);
    sign(`SECTOR ${String(i + 1).padStart(2, '0')} / ${['SORTING', 'ASSEMBLY', 'OUTBOUND'][i]}`, 0, 7.85, z + .31, 6.2, '#d5d7bd');
  });
  // Exit is visibly distinct from the three utilitarian inspection gantries.
  for (const x of [-7.7, 7.7]) { box(m.concrete, x, 4.7, -67, 1.2, 9.4, 2); box(m.cold, x, 4.8, -65.97, .13, 7.3, .035); }
  box(m.dark, 0, 9.35, -67, 16.3, 1, 2); sign('FREEDOM IS BUILT', 0, 9.4, -65.97, 10, '#c1f4e5');
  sign('EXIT', 0, 6.7, -68, 4.8, '#b0f4d5', 0, '#18332f');

  // Gantry crane, cross bracing and suspended hook: a strong distant silhouette.
  for (const z of [-42, -51]) for (const x of [-18.5, -13.5]) { box(m.orange, x, 10.5, z, .52, 21, .52); box(m.dark, x, .3, z, 1.2, .6, 1.7); }
  for (const z of [-42, -51]) for (let y = 2; y < 20; y += 3) { beam([-18.5, y, z], [-13.5, y + 3, z], .1, m.rust); beam([-13.5, y, z], [-18.5, y + 3, z], .1, m.rust); }
  for (const x of [-18.5, -13.5]) box(m.orange, x, 21, -36, .5, .7, 32);
  for (let z = -50; z < -20; z += 3) { beam([-18.5, 21, z], [-13.5, 21, z + 3], .1, m.dark); beam([-13.5, 21, z], [-18.5, 21, z + 3], .1, m.dark); }
  box(m.orange, -16, 20.1, -23.5, 4.1, 1.1, 3); box(m.black, -15.1, 20, -21.95, 1.7, .55, .06);
  for (const x of [-16.3, -15.7]) cylinder(m.dark, x, 15.1, -23.5, .028, 9);
  cylinder(m.yellow, -16, 10.35, -23.5, .4, .55); const hookGeo = new THREE.TorusGeometry(.36, .085, 6, 14, Math.PI * 1.5); geometries.push(hookGeo); const hook = new THREE.Mesh(hookGeo, m.steel); hook.position.set(-15.8, 9.86, -23.5); root.add(hook);

  function reel(x, z, angle = 0) {
    const centerY = 1.1;
    cylinder(m.rust, x, centerY, z, .85, 1.3, 0, Math.PI / 2); for (const dx of [-.69, .69]) cylinder(m.wood, x + dx, centerY, z, 1.1, .14, 0, Math.PI / 2);
    for (let i = 0; i < 9; i++) { const geometry = new THREE.TorusGeometry(.81, .055, 5, 20); geometries.push(geometry); const mesh = new THREE.Mesh(geometry, m.black); mesh.rotation.y = Math.PI / 2; mesh.position.set(x - .52 + i * .13, centerY, z); root.add(mesh); }
    for (const dx of [-.55, .55]) box(m.wood, x + dx, .12, z, .27, .24, 1.6, angle);
  }
  reel(10.4, 12); reel(-10.8, -13); reel(12, -58);
  for (let i = 0; i < 17; i++) {
    const x = (i % 2 ? -1 : 1) * (9 + random() * 10), z = 23 - random() * 90;
    if (i % 3 === 0) { cylinder(m.blue, x, .6, z, .4, 1.15); for (const y of [.15, 1]) cylinder(m.steel, x, y, z, .42, .065); cylinder(m.black, x, 1.19, z, .08, .025); }
    else { const w = .6 + random() * .7; box(i % 2 ? m.rust : m.dark, x, .25, z, w, .42, 1.1, random()); box(m.steel, x + .2, .55, z, .08, .8, 1, random(), .7); }
  }
  for (let i = 0; i < 25; i++) { const x = (i % 2 ? -1 : 1) * (8.5 + random() * 12), z = 27 - random() * 100; add('sphere', i % 3 ? m.dark : m.rust, x, .1, z, .07 + random() * .18, .04 + random() * .1, .12 + random() * .25); }

  // Warm pools and cold inspection lights establish a readable depth rhythm.
  const practicalLights = [];
  for (const [x, z, warm] of [[-8.4, 16, true], [8.4, -7, false], [-9, -22, true], [9, -42, false], [-8.4, -58, true], [8.3, -67, false]]) {
    box(m.dark, x, 3.2, z, .15, 6.4, .15); box(m.steel, x, 6.5, z, 1.25, .3, .55); box(warm ? m.warm : m.cold, x, 6.32, z, 1.05, .055, .42);
    const light = new THREE.PointLight(warm ? '#ffb56e' : '#74dfe7', warm ? 38 : 46, 15, 2); light.position.set(x, 5.8, z); root.add(light); practicalLights.push(light);
  }
  // Far factory masses: subdued enough that the playable yard stays prominent.
  for (let i = 0; i < 16; i++) {
    const x = -48 + i * 6.5, h = 8 + random() * 16, z = -84 - random() * 13;
    box(m.dark, x, h / 2 - 1, z, 5 + random() * 4, h, 9);
    for (let y = 3; y < h; y += 3) for (const xx of [-1.6, 0, 1.6]) if (random() > .45) box(random() > .7 ? m.warm : m.blue, x + xx, y, z + 4.55, .7, .65, .035);
    if (i % 4 === 0) { cylinder(m.dark, x, h + 3, z, .7, 8); cylinder(m.rust, x, h + 7, z, .88, .25); }
  }

  // One instance per material/primitive, rather than one draw call per rivet.
  const dummy = new THREE.Object3D(); let instanceCount = 0;
  for (const batch of batches.values()) {
    const inst = new THREE.InstancedMesh(batch.geometry, batch.material, batch.items.length); inst.name = 'SalvageDetailBatch';
    batch.items.forEach((p, i) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx, p.sy, p.sz); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); });
    inst.castShadow = inst.receiveShadow = true; inst.computeBoundingSphere(); root.add(inst); instanceCount += batch.items.length;
  }

  // The application owns its key/fill lights and reflection environment. Only
  // local inspection lamps are authored here, avoiding doubled exposure.
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 1024; skyCanvas.height = 512; const skyBrush = skyCanvas.getContext('2d'), skyGradient = skyBrush.createLinearGradient(0, 0, 0, 512);
  skyGradient.addColorStop(0, '#0c1a2a'); skyGradient.addColorStop(.4, '#476170'); skyGradient.addColorStop(.52, '#bc8a64'); skyGradient.addColorStop(.6, '#263d46'); skyGradient.addColorStop(1, '#101f28'); skyBrush.fillStyle = skyGradient; skyBrush.fillRect(0, 0, 1024, 512);
  const skyMap = track(new THREE.CanvasTexture(skyCanvas)); skyMap.mapping = THREE.EquirectangularReflectionMapping; skyMap.colorSpace = THREE.SRGBColorSpace; scene.background = skyMap;

  const puffCanvas = document.createElement('canvas'); puffCanvas.width = puffCanvas.height = 128; const pg = puffCanvas.getContext('2d'), puff = pg.createRadialGradient(64, 64, 1, 64, 64, 64); puff.addColorStop(0, 'rgba(159,203,209,.28)'); puff.addColorStop(.5, 'rgba(139,179,189,.09)'); puff.addColorStop(1, 'rgba(140,180,190,0)'); pg.fillStyle = puff; pg.fillRect(0, 0, 128, 128); const puffMap = track(new THREE.CanvasTexture(puffCanvas));
  const steam = [];
  for (const [x, z] of [[-10, 3], [11, -20], [-10, -46], [12, -62]]) {
    const mat = new THREE.SpriteMaterial({ map: puffMap, transparent: true, opacity: .3, depthWrite: false }); materials.push(mat);
    const s = new THREE.Sprite(mat); s.position.set(x, 2, z); s.scale.set(3, 6, 1); root.add(s); steam.push({ sprite: s, x, z, phase: random() * 6 });
  }
  // Four vent mouths are separate meshes because particles were created after
  // the main geometry batches were finalized.
  for (const p of steam) { const vent = new THREE.Mesh(cylinderGeometry, m.steel); vent.position.set(p.x, .4, p.z); vent.scale.set(.3, .8, .3); root.add(vent); }
  const particleCount = 300, particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) particlePositions.set([(random() - .5) * 41, .5 + random() * 12, 28 - random() * 105], i * 3);
  const particlesGeo = new THREE.BufferGeometry(); particlesGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3)); geometries.push(particlesGeo);
  const particleMaterial = new THREE.PointsMaterial({ color: '#acced7', size: .026, transparent: true, opacity: .42, depthWrite: false }); materials.push(particleMaterial); const particles = new THREE.Points(particlesGeo, particleMaterial); root.add(particles);

  // Thin drooping power lines, kept well clear of the walking lane.
  const wirePoints = [];
  for (const side of [-1, 1]) for (let z = 20; z > -63; z -= 18) {
    for (let i = 0; i < 16; i++) for (const t of [i / 16, (i + 1) / 16]) wirePoints.push(new THREE.Vector3(side * 9.3, 7.1 - Math.sin(t * Math.PI) * .85, z - t * 18));
  }
  const wiresGeo = new THREE.BufferGeometry().setFromPoints(wirePoints); geometries.push(wiresGeo); const wireMaterial = new THREE.LineBasicMaterial({ color: '#14232a' }); materials.push(wireMaterial); root.add(new THREE.LineSegments(wiresGeo, wireMaterial));
  root.updateMatrixWorld(true);

  return {
    root, checkpointZ, groundBounds: { minX: -23, maxX: 23, minZ: -76, maxZ: 30 }, instanceCount,
    terrainHeight,
    update(dt, time) {
      particles.position.x = Math.sin(time * .08) * .25;
      for (const p of steam) { p.sprite.position.set(p.x + Math.sin(time * .35 + p.phase) * .4, 2.5 + Math.sin(time * .3 + p.phase) * .7, p.z); p.sprite.material.rotation = Math.sin(time * .15 + p.phase) * .11; p.sprite.material.opacity = .21 + Math.sin(time * .4 + p.phase) * .06; }
      hook.rotation.z = Math.sin(time * .6) * .065;
      // Small, restrained electrical fluctuation at one workshop, not a full
      // scene strobe. Other inspection lights remain steady for readability.
      practicalLights[0].intensity = 38 + Math.sin(time * 17) * Math.sin(time * 31) * 2;
    },
    dispose() {
      scene.remove(root); for (const g of new Set(geometries)) g.dispose(); for (const mat of new Set(materials)) mat.dispose(); for (const tex of new Set(textures)) tex.dispose();
      scene.background = previous.background; scene.fog = previous.fog; scene.environment = previous.environment;
    },
  };
}
