/**
 * Generates high-detail architectural, furniture, vegetation, equipment & environment
 * glTF 2.0 (.glb) assets into apps/web/public/assets/models/.
 *
 * Uses Three.js procedural geometry + smooth organic displacement + bevel-style detail
 * and exports spec-compliant binary GLB files loadable by GLTFLoader / useGLTF.
 *
 * Usage: node scripts/build-assets.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

// Minimal Node FileReader polyfill for Three.js GLTFExporter binary mode
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (typeof this.onloadend === "function") this.onloadend({ target: this });
          if (typeof this.onload === "function") this.onload({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === "function") this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString("base64");
          this.result = `data:${blob.type || "application/octet-stream"};base64,${b64}`;
          if (typeof this.onloadend === "function") this.onloadend({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === "function") this.onerror(err);
        });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODELS_ROOT = path.resolve(__dirname, "..", "public", "assets", "models");

function displaceOrganic(geo, amp = 0.14, freq = 2.6, seed = 1.0) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed * 1.7) *
        Math.cos(y * freq * 1.15 - seed) *
        Math.sin(z * freq * 0.9 + seed * 2.3) +
      0.45 * Math.sin((x + z) * freq * 1.9 + seed);
    const scale = 1 + n * amp;
    pos.setXYZ(i, x * scale, y * scale, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

async function exportGLB(root, relPath) {
  const exporter = new GLTFExporter();
  const arrayBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true }
    );
  });
  const outPath = path.join(MODELS_ROOT, relPath);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, Buffer.from(arrayBuffer));
  console.log("built", relPath, `(${(arrayBuffer.byteLength / 1024).toFixed(1)} KB)`);
}

// 1. Realistic multi-branch deciduous oak tree (ZERO cones)
function buildOakTree() {
  const group = new THREE.Group();
  group.name = "OakTree";
  const barkMat = new THREE.MeshStandardMaterial({ color: "#523b2c", roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: "#1d4d32", roughness: 0.8 });
  const leafMid = new THREE.MeshStandardMaterial({ color: "#286643", roughness: 0.76 });
  const leafLight = new THREE.MeshStandardMaterial({ color: "#347d54", roughness: 0.72 });

  // Flared root base + slightly curved organic trunk
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.45, 8), barkMat);
  base.position.y = 0.22;
  group.add(base);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.95, 8), barkMat);
  trunk.position.set(0.02, 0.85, 0);
  trunk.rotation.z = -0.05;
  group.add(trunk);

  // 4 forked organic branches
  const branches = [
    { pos: [0.22, 1.32, 0.1], rot: [0.28, 0.2, -0.58], len: 0.65 },
    { pos: [-0.2, 1.28, -0.12], rot: [-0.32, -0.1, 0.56], len: 0.62 },
    { pos: [0.05, 1.38, -0.22], rot: [-0.52, 0.3, -0.12], len: 0.58 },
    { pos: [-0.08, 1.36, 0.22], rot: [0.5, -0.2, 0.18], len: 0.55 },
  ];
  branches.forEach((b) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.058, b.len, 6), barkMat);
    mesh.position.set(...b.pos);
    mesh.rotation.set(...b.rot);
    group.add(mesh);
  });

  // Layered multi-cluster sculpted foliage puffs
  const clusters = [
    { pos: [0.0, 2.08, 0.0], r: 0.56, mat: leafLight, seed: 1.1 },
    { pos: [0.42, 1.78, 0.18], r: 0.48, mat: leafMid, seed: 2.4 },
    { pos: [-0.42, 1.74, -0.16], r: 0.5, mat: leafDark, seed: 3.7 },
    { pos: [0.12, 1.76, -0.42], r: 0.45, mat: leafMid, seed: 4.9 },
    { pos: [-0.14, 1.72, 0.42], r: 0.46, mat: leafLight, seed: 6.2 },
    { pos: [0.28, 1.98, -0.22], r: 0.42, mat: leafLight, seed: 7.5 },
    { pos: [-0.28, 1.95, 0.24], r: 0.44, mat: leafMid, seed: 8.8 },
    { pos: [0.0, 1.56, 0.0], r: 0.46, mat: leafDark, seed: 9.3 },
  ];
  clusters.forEach((c) => {
    const geo = displaceOrganic(new THREE.IcosahedronGeometry(c.r, 2), 0.18, 3.4, c.seed);
    const mesh = new THREE.Mesh(geo, c.mat);
    mesh.position.set(...c.pos);
    mesh.scale.set(1.12, 0.86, 1.08);
    group.add(mesh);
  });
  return group;
}

// 2. Sculpted architectural cypress / olive ornamental tree
function buildCypressTree() {
  const group = new THREE.Group();
  group.name = "CypressTree";
  const barkMat = new THREE.MeshStandardMaterial({ color: "#4d382b", roughness: 0.9 });
  const leafA = new THREE.MeshStandardMaterial({ color: "#1a4a38", roughness: 0.82 });
  const leafB = new THREE.MeshStandardMaterial({ color: "#25644c", roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.72, 7), barkMat);
  trunk.position.y = 0.36;
  group.add(trunk);

  const puffs = [
    { y: 0.85, r: 0.38, sx: 1.08, sy: 1.0, mat: leafA, s: 1.2 },
    { y: 1.25, r: 0.36, sx: 1.0, sy: 1.12, mat: leafB, s: 2.5 },
    { y: 1.66, r: 0.3, sx: 0.92, sy: 1.18, mat: leafA, s: 3.9 },
    { y: 2.02, r: 0.22, sx: 0.84, sy: 1.22, mat: leafB, s: 5.1 },
    { y: 2.28, r: 0.14, sx: 0.76, sy: 1.25, mat: leafB, s: 6.4 },
  ];
  puffs.forEach((p, idx) => {
    const geo = displaceOrganic(new THREE.IcosahedronGeometry(p.r, 2), 0.16, 4.1, p.s);
    const m = new THREE.Mesh(geo, p.mat);
    m.position.set(Math.sin(idx * 1.9) * 0.05, p.y, Math.cos(idx * 1.7) * 0.05);
    m.scale.set(p.sx, p.sy, p.sx);
    group.add(m);
  });
  return group;
}

// 3. Ergonomic modern office chair
function buildErgonomicChair() {
  const group = new THREE.Group();
  group.name = "ErgonomicChair";
  const chrome = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.22 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.45 });
  const fabric = new THREE.MeshStandardMaterial({ color: "#2b3547", roughness: 0.85 });

  // 5-star caster base
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.025, 0.25), chrome);
    arm.position.set(Math.sin(a) * 0.11, 0.055, Math.cos(a) * 0.11);
    arm.rotation.y = a;
    group.add(arm);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 8), darkMetal);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(a) * 0.22, 0.024, Math.cos(a) * 0.22);
    group.add(wheel);
  }

  // Pneumatic stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.28, 10), chrome);
  stem.position.y = 0.19;
  group.add(stem);

  // Contoured seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.44), fabric);
  seat.position.set(0, 0.34, 0);
  group.add(seat);

  // Curved backrest spine + lumbar mesh frame + headrest
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.04), darkMetal);
  spine.position.set(0, 0.54, 0.22);
  spine.rotation.x = -0.14;
  group.add(spine);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.05), fabric);
  backrest.position.set(0, 0.62, 0.19);
  backrest.rotation.x = -0.12;
  group.add(backrest);

  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), fabric);
  headrest.position.set(0, 0.92, 0.22);
  headrest.rotation.x = 0.1;
  group.add(headrest);

  // T-armrests
  [-0.24, 0.24].forEach((ax) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.036), darkMetal);
    post.position.set(ax, 0.43, 0.02);
    group.add(post);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 0.22), darkMetal);
    pad.position.set(ax, 0.52, -0.01);
    group.add(pad);
  });
  return group;
}

// 4. Architectural executive studio desk
function buildExecutiveDesk() {
  const group = new THREE.Group();
  group.name = "ExecutiveDesk";
  const walnut = new THREE.MeshStandardMaterial({ color: "#6e4e37", roughness: 0.55, metalness: 0.05 });
  const frame = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.65, roughness: 0.35 });
  const accent = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.8, roughness: 0.25 });

  // Thick architectural tabletop with chamfered front trim
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.78), walnut);
  top.position.set(0, 0.56, 0);
  group.add(top);

  const modesty = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.26, 0.03), frame);
  modesty.position.set(0, 0.4, -0.32);
  group.add(modesty);

  // Sleek A-frame aluminum sled legs
  [-0.7, 0.7].forEach((lx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.68), frame);
    foot.position.set(lx, 0.018, 0);
    group.add(foot);
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.53, 0.045), frame);
    frontLeg.position.set(lx, 0.28, 0.28);
    group.add(frontLeg);
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.53, 0.045), frame);
    backLeg.position.set(lx, 0.28, -0.28);
    group.add(backLeg);
  });

  // Under-desk drawer pedestal on right
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.56), frame);
  ped.position.set(0.48, 0.3, -0.02);
  group.add(ped);
  [0.18, 0.32, 0.45].forEach((hy) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.02), accent);
    handle.position.set(0.48, hy, 0.27);
    group.add(handle);
  });
  return group;
}

// 5. Modern 2-seater architectural lounge sofa
function buildLoungeSofa() {
  const group = new THREE.Group();
  group.name = "LoungeSofa";
  const fabric = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.9 });
  const cushion = new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.86 });
  const accentPillow = new THREE.MeshStandardMaterial({ color: "#d97706", roughness: 0.82 });
  const legMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7, roughness: 0.3 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.72), fabric);
  base.position.set(0, 0.18, 0);
  group.add(base);

  [-0.36, 0.36].forEach((cx) => {
    const seatC = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.62), cushion);
    seatC.position.set(cx, 0.31, 0.02);
    group.add(seatC);
    const backC = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.16), cushion);
    backC.position.set(cx, 0.52, -0.22);
    backC.rotation.x = -0.12;
    group.add(backC);
  });

  // Back frame + armrests
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 0.12), fabric);
  backFrame.position.set(0, 0.46, -0.32);
  group.add(backFrame);

  [-0.73, 0.73].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.72), fabric);
    arm.position.set(ax, 0.38, 0);
    group.add(arm);
  });

  // Throw pillow
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.09), accentPillow);
  pillow.position.set(-0.5, 0.48, -0.06);
  pillow.rotation.set(-0.2, 0.35, 0.14);
  group.add(pillow);

  // Tapered steel legs
  [
    [-0.68, -0.28],
    [0.68, -0.28],
    [-0.68, 0.28],
    [0.68, 0.28],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.12, 6), legMat);
    leg.position.set(lx, 0.06, lz);
    group.add(leg);
  });
  return group;
}

// 6. Cinema camera on aluminum tripod
function buildCinemaCamera() {
  const group = new THREE.Group();
  group.name = "CinemaCamera";
  const metal = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.75, roughness: 0.3 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: "#111827", metalness: 0.45, roughness: 0.45 });
  const lensGlass = new THREE.MeshStandardMaterial({ color: "#0ea5e9", metalness: 0.9, roughness: 0.08 });
  const redRec = new THREE.MeshStandardMaterial({
    color: "#ef4444",
    emissive: "#ef4444",
    emissiveIntensity: 2.0,
  });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.96, 6), metal);
    leg.position.set(Math.sin(a) * 0.18, 0.44, Math.cos(a) * 0.18);
    leg.rotation.set(Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32);
    group.add(leg);
  }
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10), metal);
  head.position.y = 0.88;
  group.add(head);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.3), bodyMat);
  body.position.set(0, 1.0, 0);
  group.add(body);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.22, 12), metal);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.0, 0.24);
  group.add(lens);

  const matteBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.06), bodyMat);
  matteBox.position.set(0, 1.0, 0.36);
  group.add(matteBox);

  const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), lensGlass);
  frontLens.position.set(0, 1.0, 0.395);
  group.add(frontLens);

  const rec = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), redRec);
  rec.position.set(0.09, 1.08, 0.12);
  group.add(rec);
  return group;
}

// 7. GPU Render Server Rack
function buildServerRack() {
  const group = new THREE.Group();
  group.name = "ServerRack";
  const chassis = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.38 });
  const trim = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.7, roughness: 0.3 });
  const ledBlue = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 2.2 });
  const ledGreen = new THREE.MeshStandardMaterial({ color: "#22c55e", emissive: "#22c55e", emissiveIntensity: 2.2 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.76, 0.58), chassis);
  cabinet.position.y = 0.88;
  group.add(cabinet);

  // Side vertical anodized rails
  [-0.35, 0.35].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.72, 0.04), trim);
    rail.position.set(rx, 0.88, 0.29);
    group.add(rail);
  });

  for (let i = 0; i < 7; i++) {
    const y = 0.28 + i * 0.2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.03), trim);
    blade.position.set(0, y, 0.285);
    group.add(blade);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.015), i % 2 === 0 ? ledGreen : ledBlue);
    strip.position.set(-0.06, y, 0.305);
    group.add(strip);
  }
  return group;
}

// 8. Architectural Street Lamp
function buildStreetLamp() {
  const group = new THREE.Group();
  group.name = "StreetLamp";
  const iron = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.72, roughness: 0.36 });
  const bulb = new THREE.MeshStandardMaterial({
    color: "#fffbeb",
    emissive: "#fbbf24",
    emissiveIntensity: 3.0,
    roughness: 0.15,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.19, 0.22, 8), iron);
  plinth.position.y = 0.11;
  group.add(plinth);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.14, 8), iron);
  collar.position.y = 0.28;
  group.add(collar);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.062, 1.72, 10), iron);
  pole.position.y = 1.18;
  group.add(pole);

  const headBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.1, 6), iron);
  headBase.position.y = 2.06;
  group.add(headBase);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.32, 6), bulb);
  glass.position.y = 2.26;
  group.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.15, 6), iron);
  cap.position.y = 2.49;
  group.add(cap);
  return group;
}

await exportGLB(buildOakTree(), "vegetation/oak_tree.glb");
await exportGLB(buildCypressTree(), "vegetation/cypress_tree.glb");
await exportGLB(buildErgonomicChair(), "furniture/ergonomic_chair.glb");
await exportGLB(buildExecutiveDesk(), "furniture/executive_desk.glb");
await exportGLB(buildLoungeSofa(), "furniture/lounge_sofa.glb");
await exportGLB(buildCinemaCamera(), "equipment/cinema_camera.glb");
await exportGLB(buildServerRack(), "equipment/server_rack.glb");
await exportGLB(buildStreetLamp(), "environment/street_lamp.glb");
console.log("All reusable GLB assets generated successfully.");
