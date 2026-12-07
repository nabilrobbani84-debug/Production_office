"""
Virtual AI Production Office — Blender 4.x Procedural Scene Generator
Compatible with BOTH:
  1. Blender MCP (`ahujasid/mcp-for-blender` via `execute_blender_code`)
  2. Headless Blender CLI:
       blender --background --python tools/blender/generate_virtual_office.py

Coordinate mapping note (Blender Z-up -> glTF/Three.js Y-up):
  Three.js (x, y, z) == Blender (x, -z, y)
  When exported with `export_yup=True`, every room, desk, pool, lamp, and `QA_Computer`
  aligns 1:1 with the backend agent coordinates in `apps/api/app/core/seed.py`!
"""
from __future__ import annotations

import math
from pathlib import Path

import bpy


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def hex_to_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    # Convert sRGB to linear for Principled BSDF
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def make_mat(
    name: str,
    color_hex: str,
    roughness: float = 0.8,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(color_hex, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def three_to_blender(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Convert Three.js (X, Y-up, Z) coordinates to Blender (X, Y-back, Z-up)."""
    return (x, -z, y)


def add_box(
    name: str,
    pos_three: tuple[float, float, float],
    size_three: tuple[float, float, float],
    mat: bpy.types.Material,
    bevel: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=three_to_blender(*pos_three))
    obj = bpy.context.active_object
    obj.name = name
    # Size mapping: Three (sx, sy, sz) -> Blender (sx, sz, sy)
    obj.scale = (size_three[0], size_three[2], size_three[1])
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_cone(
    name: str,
    pos_three: tuple[float, float, float],
    radius: float,
    height: float,
    vertices: int,
    mat: bpy.types.Material,
    flip_down: bool = False,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices,
        radius1=radius,
        radius2=0.0,
        depth=height,
        location=three_to_blender(*pos_three),
    )
    obj = bpy.context.active_object
    obj.name = name
    if flip_down:
        obj.rotation_euler = (math.pi, 0.0, 0.0)
    obj.data.materials.append(mat)
    return obj


def add_cylinder(
    name: str,
    pos_three: tuple[float, float, float],
    radius: float,
    height: float,
    vertices: int,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=height,
        location=three_to_blender(*pos_three),
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def add_desk(
    prefix: str,
    pos: tuple[float, float, float],
    screen_mat: bpy.types.Material,
    wood_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    chair_mat: bpy.types.Material,
    width: float = 1.45,
    dual: bool = False,
    parent: bpy.types.Object | None = None,
) -> None:
    x, y, z = pos
    add_box(f"{prefix}_Top", (x, y + 0.54, z), (width, 0.07, 0.72), wood_mat, bevel=0.015, parent=parent)
    for dx in (-width / 2 + 0.08, width / 2 - 0.08):
        for dz in (-0.28, 0.28):
            add_box(f"{prefix}_Leg", (x + dx, y + 0.27, z + dz), (0.06, 0.54, 0.06), dark_mat, parent=parent)
    offsets = (-0.3, 0.3) if dual else (0.0,)
    for idx, mx in enumerate(offsets):
        add_box(f"{prefix}_Mon{idx}", (x + mx, y + 0.78, z - 0.18), (0.52, 0.32, 0.05), dark_mat, bevel=0.01, parent=parent)
        add_box(f"{prefix}_Scr{idx}", (x + mx, y + 0.78, z - 0.15), (0.46, 0.26, 0.01), screen_mat, parent=parent)
    # Keyboard & Chair
    add_box(f"{prefix}_Kbd", (x - 0.05, y + 0.59, z + 0.14), (0.42, 0.025, 0.15), dark_mat, parent=parent)
    add_box(f"{prefix}_ChairSeat", (x, y + 0.28, z + 0.56), (0.42, 0.07, 0.42), chair_mat, bevel=0.02, parent=parent)
    add_box(f"{prefix}_ChairBack", (x, y + 0.52, z + 0.74), (0.4, 0.44, 0.07), chair_mat, bevel=0.02, parent=parent)


def build_virtual_office() -> None:
    clear_scene()

    # Materials
    m_grass = make_mat("GrassTop", "#1f5132", roughness=0.92)
    m_lawn = make_mat("GrassInner", "#245d3a", roughness=0.94)
    m_dirt = make_mat("SoilRim", "#4b3a2f", roughness=0.95)
    m_rock1 = make_mat("BedrockUpper", "#312b38", roughness=0.96)
    m_rock2 = make_mat("BedrockLower", "#1f1b2b", roughness=0.98)
    m_stone = make_mat("WalkwayStone", "#64748b", roughness=0.88)
    m_found = make_mat("Foundation", "#334155", roughness=0.85)
    m_wall_ext = make_mat("WallExterior", "#2a364d", roughness=0.82)
    m_wall_int = make_mat("WallInterior", "#3c4a63", roughness=0.84)
    m_cornice = make_mat("RoofCornice", "#182235", roughness=0.72)
    m_window = make_mat("WindowGlow", "#7dd3fc", roughness=0.18, emission_hex="#38bdf8", emission_strength=1.4)
    m_wood = make_mat("DeskWood", "#7c5c43", roughness=0.72)
    m_dark = make_mat("DarkMetal", "#0f172a", roughness=0.45, metallic=0.35)
    m_chair = make_mat("ChairFabric", "#334155", roughness=0.82)
    m_trunk = make_mat("TreeTrunk", "#5c3d2e", roughness=0.9)
    m_leaf1 = make_mat("PineDark", "#194d33", roughness=0.85)
    m_leaf2 = make_mat("PineLight", "#226643", roughness=0.82)
    m_pool_coping = make_mat("PoolCoping", "#cbd5e1", roughness=0.68)
    m_water = make_mat("PoolWater", "#0ea5e9", roughness=0.14, metallic=0.15, emission_hex="#0369a1", emission_strength=0.65, alpha=0.88)
    m_lamp_glow = make_mat("LampAmber", "#fef3c7", roughness=0.2, emission_hex="#fbbf24", emission_strength=3.5)

    # Floating Island Base
    add_box("Island_Grass", (0, -0.18, 0), (21.4, 0.36, 17.4), m_grass, bevel=0.08)
    add_box("Island_Lawn", (0.4, 0.005, 0.2), (18.8, 0.02, 14.8), m_lawn)
    add_box("Island_Soil", (0, -0.62, 0), (21.0, 0.56, 17.0), m_dirt, bevel=0.06)
    add_box("Island_Rock1", (0, -1.32, 0), (18.6, 0.88, 14.8), m_rock1, bevel=0.1)
    add_box("Island_Rock2", (0.3, -2.15, -0.2), (14.8, 0.9, 11.4), m_rock2, bevel=0.12)
    add_box("Island_Rock3", (-0.4, -2.92, 0.2), (9.8, 0.82, 7.6), m_rock2, bevel=0.12)
    for i, (cx, cy, cz, cs) in enumerate([(-5.2, -2.5, 3.1, 2.2), (4.8, -2.4, -2.8, 2.0), (1.2, -3.55, 0.6, 2.4)]):
        add_cone(f"Island_Stalactite_{i}", (cx, cy, cz), cs, cs * 1.15, 5, m_rock2, flip_down=True)

    # Walkways
    for i, (wx, wz, w, d) in enumerate([
        (0.2, 4.75, 1.9, 0.65), (0.2, 5.55, 1.9, 0.65), (0.2, 6.35, 1.9, 0.65), (0.2, 7.15, 1.9, 0.65),
        (-1.2, 5.95, 0.85, 0.6), (-2.15, 5.95, 0.85, 0.6),
        (1.7, 5.2, 0.85, 0.55), (2.7, 5.2, 0.85, 0.55), (3.7, 5.2, 0.85, 0.55), (4.7, 5.2, 0.85, 0.55),
        (5.7, 5.2, 0.85, 0.55), (6.7, 5.2, 0.85, 0.55),
    ]):
        add_box(f"Walkway_{i}", (wx, 0.022, wz), (w, 0.04, d), m_stone, bevel=0.01)

    # Trees along perimeter
    trees = [
        (-9.2, -7.2, 1.15), (-7.4, -7.6, 0.95), (-5.2, -7.3, 1.1), (-2.6, -7.4, 0.9),
        (0.8, -7.5, 1.15), (3.6, -7.4, 0.95), (6.6, -7.2, 1.1), (8.9, -6.5, 1.0),
        (-9.5, -4.6, 1.05), (-9.3, -1.6, 1.2), (-9.4, 1.4, 0.95), (-9.1, 4.1, 1.05),
        (9.2, -3.8, 0.92), (9.4, -0.6, 0.85), (9.1, 5.2, 0.88),
    ]
    for i, (tx, tz, s) in enumerate(trees):
        add_cylinder(f"TreeTrunk_{i}", (tx, 0.45 * s, tz), 0.15 * s, 0.9 * s, 6, m_trunk)
        add_cone(f"TreeLeafLow_{i}", (tx, 1.18 * s, tz), 0.78 * s, 1.35 * s, 6, m_leaf1)
        add_cone(f"TreeLeafTop_{i}", (tx, 1.78 * s, tz), 0.56 * s, 1.05 * s, 6, m_leaf2)

    # Outdoor Swimming Pool
    px, pz = -5.4, 6.1
    add_box("Pool_Deck", (px, 0.04, pz), (5.6, 0.08, 3.4), m_stone, bevel=0.02)
    add_box("Pool_Coping_N", (px, 0.09, pz - 1.32), (4.95, 0.09, 0.22), m_pool_coping, bevel=0.015)
    add_box("Pool_Coping_S", (px, 0.09, pz + 1.32), (4.95, 0.09, 0.22), m_pool_coping, bevel=0.015)
    add_box("Pool_Coping_W", (px - 2.37, 0.09, pz), (0.22, 0.09, 2.86), m_pool_coping, bevel=0.015)
    add_box("Pool_Coping_E", (px + 2.37, 0.09, pz), (0.22, 0.09, 2.86), m_pool_coping, bevel=0.015)
    add_box("Pool_Water", (px, 0.095, pz), (4.5, 0.04, 2.4), m_water)

    # Street Lamps
    for i, (lx, lz) in enumerate([(-7.6, 4.3), (-1.6, 5.4), (2.2, 5.4), (8.1, 3.6), (8.1, -2.8)]):
        add_cylinder(f"LampBase_{i}", (lx, 0.08, lz), 0.16, 0.16, 6, m_dark)
        add_cylinder(f"LampPole_{i}", (lx, 1.05, lz), 0.05, 1.9, 6, m_dark)
        add_box(f"LampLantern_{i}", (lx, 2.14, lz), (0.22, 0.3, 0.22), m_lamp_glow, bevel=0.02)
        add_cone(f"LampCap_{i}", (lx, 2.36, lz), 0.22, 0.16, 4, m_dark)

    # Office Foundation & Cutaway Shell
    add_box("Office_Foundation", (0.5, 0.11, -0.1), (12.4, 0.22, 8.8), m_found, bevel=0.03)
    add_box("Wall_North", (0.5, 1.4, -4.4), (12.4, 2.38, 0.2), m_wall_ext, bevel=0.02)
    add_box("Wall_West", (-5.6, 1.4, -0.1), (0.2, 2.38, 8.8), m_wall_ext, bevel=0.02)
    add_box("Roof_Cornice_N", (0.5, 2.63, -4.4), (12.6, 0.12, 0.34), m_cornice, bevel=0.02)
    add_box("Roof_Cornice_W", (-5.6, 2.63, -0.1), (0.34, 0.12, 8.95), m_cornice, bevel=0.02)
    add_box("Wall_South_L", (-3.15, 0.56, 4.2), (4.9, 0.7, 0.18), m_wall_ext, bevel=0.02)
    add_box("Wall_South_R", (4.05, 0.56, 4.2), (5.3, 0.7, 0.18), m_wall_ext, bevel=0.02)
    add_box("Wall_East", (6.6, 0.56, -0.1), (0.18, 0.7, 8.8), m_wall_ext, bevel=0.02)
    # Windows
    for i, wx in enumerate([-3.4, -0.8, 1.4, 4.8]):
        add_box(f"Window_N_{i}", (wx, 1.62, -4.28), (1.35, 0.76, 0.06), m_window)
    for i, wz in enumerate([-2.2, 2.1]):
        add_box(f"Window_W_{i}", (-5.48, 1.62, wz), (0.06, 0.76, 1.5), m_window)

    # Interior Partitions
    for i, (pxp, pzp, sx, sz) in enumerate([
        (-1.15, -2.3, 0.12, 3.8), (-1.15, 2.2, 0.12, 3.8),
        (3.2, -2.3, 0.12, 3.8), (3.2, 2.2, 0.12, 3.8),
        (-3.35, -0.15, 3.1, 0.1), (1.05, -0.15, 3.1, 0.1), (4.95, -0.15, 2.3, 0.1),
    ]):
        add_box(f"Partition_{i}", (pxp, 0.82, pzp), (sx, 1.2, sz), m_wall_int, bevel=0.015)

    # Interactive Named Rooms (raycast targets in Three.js)
    rooms = [
        ("Room_Planning", (-3.35, 0.24, -2.25), (4.25, 0.05, 4.0), "#5b493c"),
        ("Room_Video", (1.02, 0.24, -2.25), (4.2, 0.05, 4.0), "#343f54"),
        ("Room_Audio", (4.9, 0.24, -2.25), (3.2, 0.05, 4.0), "#273e45"),
        ("Room_Subtitles", (-3.35, 0.24, 2.05), (4.25, 0.05, 4.1), "#3d4454"),
        ("Room_QA", (1.02, 0.24, 2.05), (4.2, 0.05, 4.1), "#424e62"),
        ("Room_Distribution", (4.9, 0.24, 2.05), (3.2, 0.05, 4.1), "#2e344b"),
    ]
    for rname, rpos, rsize, rcol in rooms:
        add_box(rname, rpos, rsize, make_mat(f"Floor_{rname}", rcol, roughness=0.85))

    # Workstations aligned with backend agent seats
    m_scr_plan = make_mat("ScreenPlan", "#818cf8", emission_hex="#818cf8", emission_strength=1.5)
    m_scr_vid = make_mat("ScreenVideo", "#38bdf8", emission_hex="#38bdf8", emission_strength=1.5)
    m_scr_aud = make_mat("ScreenAudio", "#2dd4bf", emission_hex="#2dd4bf", emission_strength=1.5)
    m_scr_sub = make_mat("ScreenSub", "#c084fc", emission_hex="#c084fc", emission_strength=1.5)
    m_scr_qa = make_mat("ScreenQA", "#22d3ee", emission_hex="#22d3ee", emission_strength=2.2)
    m_scr_bot = make_mat("ScreenBot", "#4ade80", emission_hex="#4ade80", emission_strength=1.5)

    add_desk("Desk_Director", (-4.2, 0.22, -3.4), m_scr_plan, m_wood, m_dark, m_chair)
    add_desk("Desk_Script", (-2.2, 0.22, -3.4), m_scr_plan, m_wood, m_dark, m_chair)
    add_desk("Desk_MuseAI", (0.1, 0.22, -3.4), m_scr_vid, m_wood, m_dark, m_chair, dual=True)
    add_desk("Desk_VideoTeam", (2.0, 0.22, -3.4), m_scr_vid, m_wood, m_dark, m_chair, dual=True)
    add_desk("Desk_Voice", (4.7, 0.22, -3.2), m_scr_aud, m_wood, m_dark, m_chair, width=1.65)
    add_desk("Desk_Subtitle", (-3.2, 0.22, 1.6), m_scr_sub, m_wood, m_dark, m_chair, width=1.8, dual=True)
    add_desk("Desk_BotStatus", (2.1, 0.22, 1.6), m_scr_bot, m_wood, m_dark, m_chair, width=1.3)

    # Distribution Pods
    for name, dx, dz, col in [
        ("Desk_TikTok", 4.0, 0.8, "#2dd4bf"),
        ("Desk_YouTube", 5.5, 0.8, "#ef4444"),
        ("Desk_Instagram", 4.0, 2.5, "#f472b6"),
        ("Desk_Facebook", 5.5, 2.5, "#3b82f6"),
    ]:
        add_desk(name, (dx, 0.22, dz), make_mat(f"Scr_{name}", col, emission_hex=col, emission_strength=1.5), m_wood, m_dark, m_chair, width=1.15)

    # CRITICAL INTERACTIVE OBJECT: QA_Computer in Room E
    qa_root = add_box("QA_Computer_Desk", (0.1, 0.76, 1.6), (1.65, 0.08, 0.82), m_wood, bevel=0.02)
    qa_root.name = "QA_Computer"
    add_box("QA_Computer_Monitor", (0.1, 1.07, 1.46), (0.88, 0.54, 0.14), m_dark, bevel=0.015)
    add_box("QA_Computer_Screen", (0.1, 1.07, 1.54), (0.78, 0.44, 0.02), m_scr_qa)
    add_box("QA_Computer_WallReview", (1.07, 1.54, 0.03), (2.1, 0.92, 0.08), m_dark, bevel=0.015)
    add_box("QA_Computer_WallScreen", (1.07, 1.54, 0.08), (1.92, 0.76, 0.02), make_mat("QAWallAmber", "#f59e0b", emission_hex="#f59e0b", emission_strength=1.8))

    # Save .blend and export GLB straight to apps/web/public/models/virtual_office.glb
    script_dir = Path(__file__).resolve().parent if "__file__" in globals() else Path.cwd() / "tools" / "blender"
    repo_root = script_dir.parents[1] if (script_dir.parents[1] / "apps").exists() else Path(
        r"C:\Users\ASUS\.gemini\antigravity\scratch\virtual-ai-production-office"
    )
    blend_out = repo_root / "tools" / "blender" / "virtual_office.blend"
    glb_out = repo_root / "apps" / "web" / "public" / "models" / "virtual_office.glb"
    glb_out.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))
    bpy.ops.export_scene.gltf(
        filepath=str(glb_out),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"[OK] Saved Blender project: {blend_out}")
    print(f"[OK] Exported interactive GLB for Three.js: {glb_out}")


if __name__ == "__main__":
    build_virtual_office()
