# Photorealistic 3D Upgrade Report — Virtual AI Production Office

**Date**: 2026-12-08  
**Scope**: Transformation from low-poly untextured primitives to high-fidelity cinematic isometric 3D architectural diorama while preserving 100% of FastAPI backend, SQLite/Alembic DB, WebSocket sync, media pipeline, QA approval gate, and studio operations.

---

## 1. Summary of 3D Engine & Visual Upgrades

| Area | Before (`docs/screenshots/before_lowpoly.png`) | After (Photorealistic Architectural Upgrade) |
| --- | --- | --- |
| **Rendering Pipeline** | Default Three.js tone mapping, no HDRI, no AO, no post-processing | `THREE.ACESFilmicToneMapping` (`exposure: 1.12`), `SRGBColorSpace`, real CC0 Night HDRI IBL (`dikhololo_night`), baked `ContactShadows` (`frames={1}`), selective `@react-three/postprocessing` `<Bloom>` (`luminanceThreshold: 1.15`) + `<Vignette>` |
| **Quality Profiles** | Fixed DPR `[1, 2]`, fixed 2048 shadow map | Adaptive **`AUTO` / `LOW` / `MEDIUM` / `HIGH` / `ULTRA`** profiles (`qualityConfig.ts`) detecting GPU capability (`SwiftShader` -> `LOW`, integrated -> `MEDIUM`, GTX/RTX -> `HIGH`, RTX 30/40/M3 -> `ULTRA`), live switchable in HUD & Settings |
| **Architecture** | Dark untextured box walls & floors | Double-skin layered walls (**CC0 poured concrete** exterior + bright warm-sand **CC0 painted plaster** interior + oak baseboards + brushed aluminum structural H-columns & roof fascia + warm cove LED strips), `MeshPhysicalMaterial` reflective glass windows, glazed interior partitions, double glass entrance doors, architectural steps with under-step LED strip |
| **6 Room Interiors** | Identical bare desks on flat colors | 6 distinct PBR floor materials (`herringbone_parquet`, `brushed_concrete`, acoustic `fabric`, `laminate`, `stone_tiles`) + GLB executive desks, GLB ergonomic chairs, GLB 2-seater lounge sofa + glass coffee table, GLB GPU render server rack, GLB cinema camera on tripod, softbox key light, slatted oak acoustic diffuser wall, studio speakers + boom mic, backlit storyboard wall, upgraded walnut QA Computer |
| **Floating Island & Vegetation** | Stacked flat rectangular boxes + simple stacked cone trees | Sculpted organic displaced crag cliff underside with **CC0 `rock_face`** PBR + **CC0 `leafy_grass`** plateau + **CC0 `patterned_paving_02`** arrival plaza + low warm LED garden bollards + **realistic multi-branch GLB oak & cypress trees** (`oak_tree.glb`, `cypress_tree.glb`) with subtle wind sway (0 cones!) |
| **Swimming Pool** | Flat oscillating cyan box | Custom **GLSL Fresnel + dual-wave normal animated Water Shader** with moonlight specular sparkles & caustics + **CC0 `blue_floor_tiles_01`** mosaic basin + **CC0 `stone_tiles_02`** deck + recessed underwater cyan LED niche lights + stainless steel ladder + teak/cream poolside loungers & lantern |
| **Characters & Agents** | Boxy static cube mannequins | Real CC0 **rigged skeletal GLB character** (`robot_agent.glb`, cloned independently per agent via `SkeletonUtils.clone`) tinted per department with live WebSocket-driven skeletal clips (`Wave` processing, `Idle` active, `Sitting` idle, `No` error, paused offline) |
| **Floating Labels** | Oversized blinding white pills overlapping in Room E & Room F | Sleek dark-glass HUD pills with **`Smart` (priority + compact pin with hover expand)**, **`All (Staggered)`**, and **`Hidden`** modes — zero clutter, zero overlap |
| **Camera & Navigation** | Fixed overview + single reset | Preserved default isometric orthographic angle `[18, 18, 18]` + top **Department Quick-Focus Bar (`Overview`, Rooms `A`–`F`)** with smooth target + orthographic zoom glide |

---

## 2. Organized 3D Asset Library (`apps/web/public/assets/`)
- `assets/hdri/night_1k.hdr` — Poly Haven `dikhololo_night` (CC0)
- `assets/textures/{grass,rock,concrete,concrete-floor,plaster,parquet,laminate,wood,paving,stone-tiles,pool-tiles,fabric}/` — 12 Poly Haven 1K PBR sets (CC0)
- `assets/models/characters/robot_agent.glb` — `RobotExpressive` rigged character with 14 skeletal animations by Tomás Laulhé / Quaternius via Three.js examples (CC0)
- `assets/models/vegetation/{oak_tree.glb,cypress_tree.glb}` — Generated via `apps/web/scripts/build-assets.mjs`
- `assets/models/furniture/{executive_desk.glb,ergonomic_chair.glb,lounge_sofa.glb}` — Generated via `apps/web/scripts/build-assets.mjs`
- `assets/models/equipment/{cinema_camera.glb,server_rack.glb}` — Generated via `apps/web/scripts/build-assets.mjs`
- `assets/models/environment/street_lamp.glb` — Generated via `apps/web/scripts/build-assets.mjs`
- Full attribution stored in `apps/web/public/assets/CREDITS.md`.

---

## 3. Verification & Test Report
- **TypeScript (`npx tsc -b`)**: Passed (0 errors)
- **Frontend Unit Tests (`npm run test`)**: **6/6 passed** (`office.test.tsx`)
- **Production Bundle (`npm run build`)**: Built cleanly
- **Live Asset Delivery**: Verified **21/21** PBR textures, Night HDRI, and GLB models return `200 OK` on `http://127.0.0.1:5173/`
- **Backend Preservation (`pytest -v`)**: **9/9 passed** (FastAPI, SQLite, auth, FFmpeg, FFprobe QA, approval gate, WebSocket untouched)
- **Visual Reference**: Baseline screenshot saved at `docs/screenshots/before_lowpoly.png`. *(Automated Chrome AFTER screenshot paused on Chrome's "Allow remote debugging?" dialog; open `http://127.0.0.1:5173/` directly or click Allow in Chrome to capture the live AFTER screenshot.)*
