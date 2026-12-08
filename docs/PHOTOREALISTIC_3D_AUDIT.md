# Phase 1 — Repository 3D Architecture & Visual Readiness Audit

**Repository**: `virtual-ai-production-office`  
**Audit Date**: 2026-12-08  

## 1. Existing Technology Stack & Versions
- **Three.js**: `0.170.0`
- **React Three Fiber**: `8.18.0` (`^8.17.10`)
- **@react-three/drei**: `9.122.0` (`^9.120.4`)
- **Frontend Framework**: React `18.3.1`, TypeScript `5.6.3`, Vite `6.4.6`, Tailwind CSS `3.4.17`, Zustand `5.0.2`, TanStack Query `5.62.7`, Framer Motion `11.15.0`
- **Backend**: FastAPI (`apps/api`, port `8000`), SQLAlchemy 2.0 + SQLite + Alembic, JWT auth, WebSocket `/ws/office`, local FFmpeg/FFprobe/SAPI5/Whisper pipeline, n8n workflow JSON.

## 2. Existing 3D Scene Components (`apps/web/src/components/office/`)
- `VirtualOffice.tsx`: Orthographic isometric `<Canvas>` (`[18, 18, 18]`, `zoom: 35`), `ResponsiveCameraRig`, `OrbitControls`, `Stars`, `SceneErrorBoundary`, optional `BlenderOfficeModel` fallback.
- `OfficeLighting.tsx`: Flat color background (`#071022`), basic `ambientLight`, `hemisphereLight`, single directional moonlight, 6 untoned interior `pointLight`s. No HDRI IBL, no ACES/AgX tuning, no contact shadows, no post-processing bloom.
- `FloatingIsland.tsx`: Stacked untextured `boxGeometry` slabs for grass/soil/bedrock, simple 2-cone pine trees, dodecahedron bushes/rocks, untextured flat walkway boxes.
- `OfficeBuilding.tsx` & `OfficeRoom.tsx` & `OfficeFurniture.tsx`: Flat solid-color boxes for walls, floors, partitions, desks, monitors, chairs, and server racks; zero PBR textures (no albedo, normal, or roughness maps); no glass transmission/reflection, no baseboards, columns, mullions, ceiling fixtures, or interior variety (no sofas, meeting tables, acoustic slats, or detailed equipment).
- `SwimmingPool.tsx`: Simple semi-transparent blue `boxGeometry` oscillating vertically with a flat plane ripple. No Fresnel reflection, no normal animation, no mosaic tiles, no underwater lighting.
- `OfficeAgent.tsx`: Primitive box mannequins (cube head + cube torso + rectangular arms) with simple sin-wave bobbing. No rigged skeletal GLB characters.
- `FloatingTag.tsx`: Fixed HTML tags mounted above each agent; no screen-space collision avoidance or zoom/priority filtering (causes slight tag overlap in dense Room F on shorter viewports).
- `QAComputer.tsx`: Interactive Room E desk & terminal posting `POST /api/v1/production/jobs/{job_id}/qa/request`.

## 3. Identified Visual Weaknesses & Performance Bottlenecks
1. **Low-Poly Boxy Silhouette**: All architecture, terrain underside, trees (cones), furniture, and characters rely on un-beveled untextured primitives.
2. **Flat Un-textured Materials**: Absence of PBR texture maps (diffuse/albedo, normal, roughness) and environment reflections makes surfaces look plastic/matte.
3. **Basic Night Lighting**: Lacks HDRI image-based lighting, architectural glass reflections, recessed ceiling/under-cabinet accents, contact shadows, and selective bloom on emissive monitors/lamps.
4. **Water & Vegetation**: Pool lacks Fresnel night reflections and animated normals; trees are simple stacked cones.
5. **Label Crowding**: Room F's 4 distribution bots cluster tightly on short viewports without collision avoidance or smart priority decluttering.
6. **Missing Quality Profiles**: Fixed shadow map (`2048`) and DPR (`[1, 2]`) with no adaptive `LOW / MEDIUM / HIGH / ULTRA` presets.

## 4. Preservation vs. Upgrade Matrix
- **Preserved 100% Untouched**: FastAPI backend (`apps/api`), SQLite/Alembic DB, JWT authentication, WebSocket `/ws/office` (`useOfficeSync.ts`), production pipeline, FFmpeg/FFprobe QA, Human Approval Gate, Personal Studio Hub, BottomControlPanel, DepartmentPanel, JobDetailsPanel, QAComputer API contract (`POST /api/v1/production/jobs/{job_id}/qa/request`), 6-room layout and 12 agent identities/coordinates.
- **Upgraded to Cinematic High-Fidelity 3D**:
  - Rendering pipeline: ACES Filmic tone mapping, CC0 Night HDRI (`dikhololo_night`), `<ContactShadows>`, selective `<Bloom>` & `<Vignette>`, adaptive quality profiles (`LOW/MEDIUM/HIGH/ULTRA`).
  - PBR texture & asset pipeline: 12 CC0 Poly Haven PBR texture sets + organized `public/assets/` library + GLB generator pipeline (`scripts/build-assets.mjs` + upgraded `tools/blender/generate_virtual_office.py`).
  - Realistic architecture, 6 distinct high-detail modern interiors, sculpted rocky floating island with realistic multi-cluster trees & stone paving, custom GLSL Fresnel water shader pool, rigged animated CC0 GLB characters (`robot_agent.glb`), smart collision-avoiding floating labels, and smooth room-focus camera navigation.
