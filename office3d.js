/* ================= APGiaming office — real 3D (three.js) =================
   A room with a floor and walls, one desk per department, the department
   name on a plate above its desk, a status light on every desk.
   The camera orbits; dragging rotates, pinch or the buttons zoom.
   Tapping a desk calls onSelect(id), same as the old CSS view did.

   Kept cheap on purpose: shared unit geometries, no downloaded textures
   (the name plates are drawn on a small canvas), one light rig without
   shadows, pixel ratio capped, and nothing is redrawn while the camera
   is still.
   ======================================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const D = window.APG_DATA;
const canvas = document.getElementById('officeCanvas');
const stageEl = document.getElementById('stage');

/* one colour per status, same meanings as the chips in the rest of the app */
const STATUS_COLOR = {
  'شغال': 0x34d399,
  'مستني قرار': 0xfbbf24,
  'مخطط': 0x60a5fa
};
const STATUS_CSS = {
  'شغال': '#34d399',
  'مستني قرار': '#fbbf24',
  'مخطط': '#60a5fa'
};

/* ---------------- shared geometry (one copy of each) ---------------- */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);
const BALL = new THREE.SphereGeometry(1, 12, 8);

/* ---------------- small canvas textures, made in the page ---------------- */
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function plateTexture(name, status) {
  const W = 512, H = 168;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  roundRect(g, 8, 8, W - 16, H - 16, 34);
  g.fillStyle = 'rgba(11,23,40,0.97)';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(56,189,248,0.5)';
  g.stroke();

  g.beginPath();
  g.arc(54, H / 2, 15, 0, Math.PI * 2);
  g.fillStyle = STATUS_CSS[status] || '#60a5fa';
  g.fill();

  g.font = 'bold 62px "Segoe UI", "Noto Sans Arabic", Tahoma, Arial, sans-serif';
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillStyle = '#eaf1ff';
  g.fillText(name, W - 46, H / 2 + 3);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function floorTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#16283f';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,175,230,0.20)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, S - 2, S - 2);
  g.strokeStyle = 'rgba(120,175,230,0.08)';
  g.beginPath();
  g.moveTo(S / 2, 0); g.lineTo(S / 2, S);
  g.moveTo(0, S / 2); g.lineTo(S, S / 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function glowTexture() {
  const S = 96;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- scene ---------------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070d16);
scene.fog = new THREE.Fog(0x070d16, 30, 70);

const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 200);
camera.position.set(0, 12, 20);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
} catch (e) {
  if (window.ApgOfficeFail) window.ApgOfficeFail('المتصفح مش مشغّل WebGL.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.enablePan = false;
controls.rotateSpeed = 0.85;
controls.zoomSpeed = 0.8;
controls.minPolarAngle = 0.25;           // never straight down
controls.maxPolarAngle = Math.PI / 2.4;  // never under the floor
/* the room stays a room: you can walk round the front half, not behind it */
const AZIMUTH = 0.62;
controls.minAzimuthAngle = -AZIMUTH;
controls.maxAzimuthAngle = AZIMUTH;
controls.target.set(0, 1.0, 0);

/* lights: one hemisphere + one key + one cool fill, no shadow maps */
scene.add(new THREE.HemisphereLight(0xb4cff5, 0x101d30, 1.15));
const key = new THREE.DirectionalLight(0xdcebff, 1.25);
key.position.set(6, 13, 10);
scene.add(key);
const fill = new THREE.DirectionalLight(0x6fa8e8, 0.5);
fill.position.set(-8, 7, -9);
scene.add(fill);

/* ---------------- materials ---------------- */
const M = {
  floor: new THREE.MeshLambertMaterial({ map: floorTexture() }),
  wall: new THREE.MeshLambertMaterial({ color: 0x2a4a69 }),
  wallBack: new THREE.MeshLambertMaterial({ color: 0x2e5074 }),
  base: new THREE.MeshLambertMaterial({ color: 0x2b4a6d }),
  rug: new THREE.MeshLambertMaterial({ color: 0x1a3554 }),
  top: new THREE.MeshLambertMaterial({ color: 0x2d4c6d }),
  metal: new THREE.MeshLambertMaterial({ color: 0x1b3550 }),
  dark: new THREE.MeshLambertMaterial({ color: 0x122132 }),
  screen: new THREE.MeshBasicMaterial({ color: 0x1e648f }),
  screenLine: new THREE.MeshBasicMaterial({ color: 0x7fd4ff }),
  glass: new THREE.MeshBasicMaterial({ color: 0x4a8fbd }),
  fabric: new THREE.MeshLambertMaterial({ color: 0x22405f })
};

const root = new THREE.Group();
scene.add(root);

/* ---------------- room shell ----------------
   Floor is a slab (a box) so the room has an edge from every angle.
   Walls are single planes with their normal pointing into the room: from
   outside, the near wall is culled by its own winding, so the camera can
   orbit all the way round and still look in. That is the dollhouse view. */
const roomGroup = new THREE.Group();
root.add(roomGroup);

const floorMesh = new THREE.Mesh(BOX, M.floor);
roomGroup.add(floorMesh);

const walls = [];
const wallCaps = [];
const baseboards = [];
for (let i = 0; i < 4; i++) {
  const w = new THREE.Mesh(PLANE, i === 0 ? M.wallBack : M.wall);
  walls.push(w); roomGroup.add(w);
  const cap = new THREE.Mesh(BOX, M.base);
  wallCaps.push(cap); roomGroup.add(cap);
  const b = new THREE.Mesh(BOX, M.base);
  baseboards.push(b); roomGroup.add(b);
}

const rug = new THREE.Mesh(PLANE, M.rug);
rug.rotation.x = -Math.PI / 2;
roomGroup.add(rug);

/* window on the back wall: a pane, four frame bars and two mullions */
const windowGroup = new THREE.Group();
const pane = new THREE.Mesh(PLANE, M.glass);
windowGroup.add(pane);
const windowBars = [];
for (let i = 0; i < 6; i++) {
  const bar = new THREE.Mesh(BOX, M.base);
  windowBars.push(bar);
  windowGroup.add(bar);
}
roomGroup.add(windowGroup);

/* ---------------- desks ---------------- */
const deskGroups = [];
const pickables = [];
const plates = [];

function box(parent, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function buildDesk(dep) {
  const g = new THREE.Group();
  g.userData.depId = dep.id;

  const topMat = M.top.clone();
  const top = box(g, topMat, 1.78, 0.1, 0.94, 0, 0.76, 0);   // desk top
  box(g, M.metal, 0.09, 0.72, 0.84, -0.78, 0.36, 0);          // side panels
  box(g, M.metal, 0.09, 0.72, 0.84, 0.78, 0.36, 0);
  box(g, M.metal, 1.5, 0.05, 0.08, 0, 0.44, -0.34);           // back rail

  /* monitor */
  const mon = new THREE.Group();
  mon.position.set(0, 1.02, -0.2);
  mon.rotation.x = -0.06;
  box(mon, M.dark, 0.66, 0.42, 0.05, 0, 0, 0);
  const scr = new THREE.Mesh(PLANE, M.screen);
  scr.scale.set(0.6, 0.35, 1);
  scr.position.z = 0.031;
  mon.add(scr);
  for (let i = 0; i < 3; i++) {
    const line = new THREE.Mesh(PLANE, M.screenLine);
    line.scale.set(0.3 - i * 0.07, 0.016, 1);
    line.position.set(0.13 - i * 0.02, 0.1 - i * 0.07, 0.033);
    mon.add(line);
  }
  box(mon, M.metal, 0.07, 0.2, 0.07, 0, -0.3, -0.02);
  box(mon, M.metal, 0.3, 0.03, 0.18, 0, -0.4, -0.02);
  g.add(mon);

  box(g, M.metal, 0.5, 0.03, 0.17, 0, 0.83, 0.2);             // keyboard
  box(g, M.metal, 0.13, 0.02, 0.1, 0.42, 0.83, 0.2);          // mouse pad

  /* chair */
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.95);
  box(chair, M.fabric, 0.52, 0.09, 0.5, 0, 0.45, 0);
  box(chair, M.fabric, 0.52, 0.52, 0.09, 0, 0.72, -0.22);
  box(chair, M.metal, 0.06, 0.4, 0.06, 0, 0.22, 0);
  box(chair, M.metal, 0.42, 0.05, 0.42, 0, 0.04, 0);
  g.add(chair);

  /* status light: a small post with a lamp on top */
  const color = STATUS_COLOR[dep.status] || STATUS_COLOR['مخطط'];
  box(g, M.metal, 0.04, 0.34, 0.04, 0.74, 0.95, 0.3);
  const lamp = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: color }));
  lamp.scale.setScalar(0.075);
  lamp.position.set(0.74, 1.14, 0.3);
  g.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color: color,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  glow.scale.set(0.44, 0.44, 1);
  glow.position.copy(lamp.position);
  g.add(glow);

  /* name plate on a stand, above the desk; it turns to face the camera */
  box(g, M.metal, 0.05, 0.44, 0.05, 0, 1.0, -0.4);
  const plate = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({
    map: plateTexture(dep.name, dep.status),
    transparent: true,
    depthWrite: false
  }));
  plate.scale.set(1.5, 0.49, 1);
  plate.position.set(0, 1.36, -0.38);
  g.add(plate);
  plates.push(plate);

  /* soft ground shadow so the desk sits on the floor */
  const shadow = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color: 0x000000,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(2.1, 1.6, 1);
  shadow.position.y = 0.014;
  g.add(shadow);

  /* highlight ring shown when this department is open */
  const halo = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  halo.rotation.x = -Math.PI / 2;
  halo.scale.set(3.0, 2.5, 1);
  halo.position.y = 0.02;
  g.add(halo);

  g.traverse(function (o) { if (o.isMesh) { o.userData.depId = dep.id; pickables.push(o); } });

  g.userData.topMat = topMat;
  g.userData.halo = halo;
  g.userData.top = top;
  return g;
}

D.departments.forEach(function (dep) {
  const g = buildDesk(dep);
  deskGroups.push(g);
  root.add(g);
});

/* ---------------- layout: 4x2 on a wide screen, 2x4 on a phone ---------------- */
const LAYOUT = {
  wide: { cols: 4, rows: 2, dx: 3.15, dz: 3.9, phi: 0.92 },
  tall: { cols: 3, rows: 3, dx: 3.15, dz: 3.4, phi: 0.78 }
};
let currentLayout = null;
let roomW = 12, roomD = 8, roomH = 3.3;

function applyLayout(cfg) {
  const cols = cfg.cols, rows = cfg.rows;

  /* room is sized from the desks, plus a walkway around them */
  roomW = (cols - 1) * cfg.dx + 2.9;
  roomD = (rows - 1) * cfg.dz + 3.2;
  roomH = 3.3;

  const hw = roomW / 2, hd = roomD / 2;

  floorMesh.scale.set(roomW, 0.36, roomD);
  floorMesh.position.set(0, -0.18, 0);
  M.floor.map.repeat.set(roomW / 2.4, roomD / 2.4);

  walls[0].position.set(0, roomH / 2, -hd); walls[0].rotation.set(0, 0, 0); walls[0].scale.set(roomW, roomH, 1);
  walls[1].position.set(0, roomH / 2, hd); walls[1].rotation.set(0, Math.PI, 0); walls[1].scale.set(roomW, roomH, 1);
  walls[2].position.set(-hw, roomH / 2, 0); walls[2].rotation.set(0, Math.PI / 2, 0); walls[2].scale.set(roomD, roomH, 1);
  walls[3].position.set(hw, roomH / 2, 0); walls[3].rotation.set(0, -Math.PI / 2, 0); walls[3].scale.set(roomD, roomH, 1);

  /* a cap along the top of each wall gives it a visible thickness */
  wallCaps[0].position.set(0, roomH + 0.07, -hd); wallCaps[0].scale.set(roomW, 0.14, 0.22);
  wallCaps[1].position.set(0, roomH + 0.07, hd); wallCaps[1].scale.set(roomW, 0.14, 0.22);
  wallCaps[2].position.set(-hw, roomH + 0.07, 0); wallCaps[2].scale.set(0.22, 0.14, roomD);
  wallCaps[3].position.set(hw, roomH + 0.07, 0); wallCaps[3].scale.set(0.22, 0.14, roomD);

  baseboards[0].position.set(0, 0.1, -hd + 0.07); baseboards[0].scale.set(roomW, 0.2, 0.14);
  baseboards[1].position.set(0, 0.1, hd - 0.07); baseboards[1].scale.set(roomW, 0.2, 0.14);
  baseboards[2].position.set(-hw + 0.07, 0.1, 0); baseboards[2].scale.set(0.14, 0.2, roomD);
  baseboards[3].position.set(hw - 0.07, 0.1, 0); baseboards[3].scale.set(0.14, 0.2, roomD);

  rug.position.set(0, 0.016, 0);
  rug.scale.set(Math.min(roomW - 3.0, 6.2), Math.min(roomD - 3.0, 4.4), 1);

  /* window on the back wall */
  const ww = Math.min(roomW * 0.42, 4.2), wh = 1.3, wy = 1.95;
  pane.position.set(0, wy, -hd + 0.07);
  pane.scale.set(ww, wh, 1);
  windowBars[0].position.set(0, wy + wh / 2, -hd + 0.11); windowBars[0].scale.set(ww + 0.18, 0.1, 0.14);
  windowBars[1].position.set(0, wy - wh / 2, -hd + 0.11); windowBars[1].scale.set(ww + 0.18, 0.1, 0.14);
  windowBars[2].position.set(-ww / 2, wy, -hd + 0.11); windowBars[2].scale.set(0.1, wh + 0.18, 0.14);
  windowBars[3].position.set(ww / 2, wy, -hd + 0.11); windowBars[3].scale.set(0.1, wh + 0.18, 0.14);
  windowBars[4].position.set(0, wy, -hd + 0.11); windowBars[4].scale.set(0.05, wh, 0.1);
  windowBars[5].position.set(0, wy, -hd + 0.11); windowBars[5].scale.set(ww, 0.05, 0.1);

  /* desks, filled right to left so the first department sits top right */
  deskGroups.forEach(function (g, i) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = ((cols - 1) / 2 - col) * cfg.dx;
    const z = (row - (rows - 1) / 2) * cfg.dz;
    g.position.set(x, g.position.y, z);
  });

  currentLayout = cfg;
  dirty = true;
}

/* ---------------- camera framing ---------------- */
const _v = new THREE.Vector3();

/* frame the desks, not the whole room: the near floor can run off the
   bottom of the stage, which reads better than a tiny room in the middle */
function fitCorners() {
  const cfg = currentLayout || LAYOUT.wide;
  const hw = ((cfg.cols - 1) / 2) * cfg.dx + 1.15;
  const hd = ((cfg.rows - 1) / 2) * cfg.dz + 1.15;
  const pts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [0, 1]) {
    pts.push(new THREE.Vector3(sx * hw, sy * 1.95, sz * hd));
  }
  return pts;
}

let fitPts = [];

function fitsAt(dist, dir) {
  camera.position.copy(controls.target).addScaledVector(dir, dist);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();
  for (const p of fitPts) {
    _v.copy(p).project(camera);
    if (Math.abs(_v.x) > 0.97 || Math.abs(_v.y) > 0.97) return false;
  }
  return true;
}

/* binary search the closest distance that still shows every desk */
function fitDistance(phi, theta) {
  const dir = new THREE.Vector3(
    Math.sin(phi) * Math.sin(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.cos(theta)
  ).normalize();
  let lo = 4, hi = 90;
  if (!fitsAt(hi, dir)) return hi;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (fitsAt(mid, dir)) hi = mid; else lo = mid;
  }
  return hi;
}

/* camera position for a given phi/theta/radius */
function placeCamera(phi, theta, radius) {
  camera.position.set(
    controls.target.x + Math.sin(phi) * Math.sin(theta) * radius,
    controls.target.y + Math.cos(phi) * radius,
    controls.target.z + Math.sin(phi) * Math.cos(theta) * radius
  );
}

function spherical() {
  const off = camera.position.clone().sub(controls.target);
  const r = off.length() || 1;
  return {
    r: r,
    phi: Math.acos(THREE.MathUtils.clamp(off.y / r, -1, 1)),
    theta: Math.atan2(off.x, off.z)
  };
}

let homeRadius = 20;
let lastPhi = 0, lastTheta = 0;

function goHome() {
  const phi = (currentLayout || LAYOUT.wide).phi;
  fitPts = fitCorners();
  homeRadius = fitDistance(phi, 0);
  placeCamera(phi, 0, homeRadius);
  controls.minDistance = homeRadius * 0.45;
  controls.maxDistance = homeRadius * 1.8;
  controls.update();
  lastPhi = phi; lastTheta = 0;
  dirty = true;
}

/* Turning the room re-frames it: the camera backs off just enough that no
   desk ever leaves the screen, and comes back in when you turn to the front.
   Zooming is left alone, so a pinch still gets you close to a desk. */
function keepFramed() {
  const s = spherical();
  if (Math.abs(s.theta - lastTheta) < 1e-4 && Math.abs(s.phi - lastPhi) < 1e-4) return;
  lastPhi = s.phi; lastTheta = s.theta;
  const need = fitDistance(s.phi, s.theta);
  if (Math.abs(need - s.r) > 0.06) {
    placeCamera(s.phi, s.theta, need);
    dirty = true;
  }
}

/* ---------------- sizing ---------------- */
function sizeToStage() {
  const w = Math.max(280, stageEl.clientWidth);
  const h = Math.max(300, stageEl.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function relayoutIfNeeded(force) {
  const aspect = (stageEl.clientWidth || 1) / (stageEl.clientHeight || 1);
  const want = aspect < 1.05 ? LAYOUT.tall : LAYOUT.wide;
  if (force || want !== currentLayout) {
    applyLayout(want);
    return true;
  }
  return false;
}

/* ---------------- picking ---------------- */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downX = 0, downY = 0, dragged = false;

function pickAt(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  if (hits.length) return hits[0].object.userData.depId || null;
  return null;
}

canvas.addEventListener('pointerdown', function (e) {
  downX = e.clientX; downY = e.clientY; dragged = false;
});
canvas.addEventListener('pointermove', function (e) {
  if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 10) dragged = true;
  if (e.pointerType === 'mouse') {
    canvas.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
  }
});
canvas.addEventListener('pointerup', function (e) {
  if (dragged) return;
  const id = pickAt(e.clientX, e.clientY);
  if (id && onSelect) onSelect(id);
});
canvas.addEventListener('pointercancel', function () { dragged = true; });

/* ---------------- render loop, only when something moved ---------------- */
let dirty = true;
let visible = true;
let activeId = null;
let onSelect = null;

const INWARD = [
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0)
];
const _cam = new THREE.Vector3();

function updateWalls() {
  for (let i = 0; i < 4; i++) {
    _cam.copy(camera.position).sub(walls[i].position);
    const facing = INWARD[i].dot(_cam) > 0;
    walls[i].visible = facing;
    wallCaps[i].visible = facing;
    baseboards[i].visible = facing;
  }
}

function renderFrame() {
  if (!visible) return;
  updateWalls();
  for (const p of plates) p.quaternion.copy(camera.quaternion);
  renderer.render(scene, camera);
  dirty = false;
}

function tick() {
  requestAnimationFrame(tick);
  if (!visible || document.hidden) return;
  if (controls.update()) { dirty = true; keepFramed(); }
  if (dirty) renderFrame();
}

/* ---------------- public API ---------------- */
const api = {
  setActive: function (id) {
    activeId = id;
    deskGroups.forEach(function (g) {
      const on = g.userData.depId === id;
      g.userData.halo.material.opacity = on ? 0.45 : 0;
      g.userData.topMat.emissive.setHex(on ? 0x1d5588 : 0x000000);
      g.position.y = on ? 0.04 : 0;
    });
    dirty = true;
  },
  setVisible: function (v) {
    visible = !!v;
    if (visible) { sizeToStage(); dirty = true; }
  },
  zoom: function (factor) {
    const off = camera.position.clone().sub(controls.target);
    let len = off.length() * factor;
    len = Math.max(controls.minDistance, Math.min(controls.maxDistance, len));
    off.setLength(len);
    camera.position.copy(controls.target).add(off);
    controls.update();
    dirty = true;
  },
  home: goHome,
  /* where a desk lands on screen — the test uses this to tap it for real */
  hitPoint: function (id) {
    const g = deskGroups.filter(function (x) { return x.userData.depId === id; })[0];
    if (!g) return null;
    const v = new THREE.Vector3();
    g.userData.top.getWorldPosition(v);
    v.project(camera);
    const r = canvas.getBoundingClientRect();
    return {
      x: r.left + (v.x * 0.5 + 0.5) * r.width,
      y: r.top + (-v.y * 0.5 + 0.5) * r.height
    };
  },
  /* average frame time in this browser — a real measurement, not a guess */
  perf: function (n) {
    n = n || 60;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      for (const p of plates) p.quaternion.copy(camera.quaternion);
      renderer.render(scene, camera);
    }
    return (performance.now() - t0) / n;
  },
  /* مكان الديسك على الشاشة — بنستخدمه في الاختبار بنفسه */
  hitPoint: function (id) {
    const g = deskGroups.filter(function (x) { return x.userData.depId === id; })[0];
    if (!g) return null;
    const v = new THREE.Vector3();
    g.userData.top.getWorldPosition(v);
    v.project(camera);
    const r = canvas.getBoundingClientRect();
    return {
      x: r.left + (v.x * 0.5 + 0.5) * r.width,
      y: r.top + (-v.y * 0.5 + 0.5) * r.height
    };
  },
  /* متوسط زمن الإطار — قياس حقيقي في نفس المتصفح */
  perf: function (n) {
    n = n || 60;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      for (const p of plates) p.quaternion.copy(camera.quaternion);
      renderer.render(scene, camera);
    }
    return (performance.now() - t0) / n;
  },
  stats: function () {
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      pixelRatio: renderer.getPixelRatio(),
      size: [renderer.domElement.width, renderer.domElement.height]
    };
  }
};

/* ---------------- boot ---------------- */
sizeToStage();
relayoutIfNeeded(true);
goHome();
tick();

const ro = new ResizeObserver(function () {
  sizeToStage();
  const changed = relayoutIfNeeded(false);
  if (changed) goHome();
  else dirty = true;
});
ro.observe(stageEl);

const zin = document.getElementById('zoomIn');
const zout = document.getElementById('zoomOut');
const zreset = document.getElementById('resetView');
if (zin) zin.addEventListener('click', function () { api.zoom(0.82); });
if (zout) zout.addEventListener('click', function () { api.zoom(1.22); });
if (zreset) zreset.addEventListener('click', function () { goHome(); });

if (window.ApgOfficeMount) {
  window.ApgOfficeMount({
    setActive: api.setActive,
    setVisible: api.setVisible,
    zoom: api.zoom,
    home: api.home,
    stats: api.stats,
    hitPoint: api.hitPoint,
    perf: api.perf
  });
  onSelect = window.ApgOpenDept || null;
}

window.ApgOffice = api;
