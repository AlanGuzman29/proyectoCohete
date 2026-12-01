"""
Generador procedural de modelos 3D glTF 2.0 para el Proyecto de Cohete Orbital Reutilizable (Equipo 9)
Cumple estrictamente con RNF-06 (exclusivamente formato .gltf / .glb, prohibido .obj).
"""

import json
import math
import struct
import base64
import os

class GLTFBuilder:
    def __init__(self):
        self.bin_data = bytearray()
        self.buffer_views = []
        self.accessors = []
        self.meshes = []
        self.materials = []
        self.nodes = []
        self.scenes = [{"nodes": []}]
        self.scene = 0

    def add_material(self, name, base_color=(0.9, 0.9, 0.9, 1.0), metallic=0.2, roughness=0.5, emissive=(0.0, 0.0, 0.0)):
        mat = {
            "name": name,
            "pbrMetallicRoughness": {
                "baseColorFactor": list(base_color),
                "metallicFactor": metallic,
                "roughnessFactor": roughness
            }
        }
        if any(e > 0 for e in emissive):
            mat["emissiveFactor"] = list(emissive)
        self.materials.append(mat)
        return len(self.materials) - 1

    def _pad_buffer(self):
        while len(self.bin_data) % 4 != 0:
            self.bin_data.append(0)

    def add_buffer_view(self, data, target=None):
        self._pad_buffer()
        offset = len(self.bin_data)
        self.bin_data.extend(data)
        bv = {
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(data)
        }
        if target:
            bv["target"] = target
        self.buffer_views.append(bv)
        return len(self.buffer_views) - 1

    def add_accessor(self, buffer_view_idx, component_type, count, acc_type, min_val=None, max_val=None):
        acc = {
            "bufferView": buffer_view_idx,
            "byteOffset": 0,
            "componentType": component_type,
            "count": count,
            "type": acc_type
        }
        if min_val is not None:
            acc["min"] = min_val
        if max_val is not None:
            acc["max"] = max_val
        self.accessors.append(acc)
        return len(self.accessors) - 1

    def create_mesh_primitive(self, vertices, normals, uvs, indices, material_idx):
        # Vertex positions (VEC3, FLOAT=5126)
        pos_data = bytearray()
        min_pos = [float('inf')]*3
        max_pos = [float('-inf')]*3
        for v in vertices:
            pos_data.extend(struct.pack('<fff', v[0], v[1], v[2]))
            for i in range(3):
                min_pos[i] = min(min_pos[i], v[i])
                max_pos[i] = max(max_pos[i], v[i])

        pos_bv = self.add_buffer_view(pos_data, target=34962) # ARRAY_BUFFER
        pos_acc = self.add_accessor(pos_bv, 5126, len(vertices), "VEC3", min_pos, max_pos)

        # Normals (VEC3, FLOAT=5126)
        norm_data = bytearray()
        for n in normals:
            norm_data.extend(struct.pack('<fff', n[0], n[1], n[2]))
        norm_bv = self.add_buffer_view(norm_data, target=34962)
        norm_acc = self.add_accessor(norm_bv, 5126, len(normals), "VEC3")

        # UVs (VEC2, FLOAT=5126)
        uv_data = bytearray()
        for uv in uvs:
            uv_data.extend(struct.pack('<ff', uv[0], uv[1]))
        uv_bv = self.add_buffer_view(uv_data, target=34962)
        uv_acc = self.add_accessor(uv_bv, 5126, len(uvs), "VEC2")

        # Indices (SCALAR, UNSIGNED_SHORT=5123)
        idx_data = bytearray()
        for idx in indices:
            idx_data.extend(struct.pack('<H', idx))
        idx_bv = self.add_buffer_view(idx_data, target=34963) # ELEMENT_ARRAY_BUFFER
        idx_acc = self.add_accessor(idx_bv, 5123, len(indices), "SCALAR", [min(indices)], [max(indices)])

        return {
            "attributes": {
                "POSITION": pos_acc,
                "NORMAL": norm_acc,
                "TEXCOORD_0": uv_acc
            },
            "indices": idx_acc,
            "material": material_idx
        }

    def build_cylinder(self, r_bottom, r_top, height, y_offset, segments=24):
        vertices = []
        normals = []
        uvs = []
        indices = []

        half_h = height / 2.0
        y_bot = y_offset - half_h
        y_top = y_offset + half_h

        # Body vertices
        for i in range(segments + 1):
            theta = 2.0 * math.pi * i / segments
            cos_t = math.cos(theta)
            sin_t = math.sin(theta)

            # Normal calculation for cone / cylinder
            dr = r_bottom - r_top
            slope = dr / height if height > 0 else 0
            n_len = math.sqrt(1 + slope*slope)
            ny = slope / n_len
            nx = cos_t / n_len
            nz = sin_t / n_len

            # Bottom vertex
            vertices.append((cos_t * r_bottom, y_bot, sin_t * r_bottom))
            normals.append((nx, ny, nz))
            uvs.append((i / segments, 0.0))

            # Top vertex
            vertices.append((cos_t * r_top, y_top, sin_t * r_top))
            normals.append((nx, ny, nz))
            uvs.append((i / segments, 1.0))

        for i in range(segments):
            b0 = i * 2
            t0 = b0 + 1
            b1 = (i + 1) * 2
            t1 = b1 + 1
            indices.extend([b0, b1, t0, b1, t1, t0])

        return vertices, normals, uvs, indices

    def build_box(self, width, height, depth, center=(0, 0, 0)):
        cx, cy, cz = center
        hw, hh, hd = width/2, height/2, depth/2

        vertices = [
            # Front
            (cx-hw, cy-hh, cz+hd), (cx+hw, cy-hh, cz+hd), (cx+hw, cy+hh, cz+hd), (cx-hw, cy+hh, cz+hd),
            # Back
            (cx+hw, cy-hh, cz-hd), (cx-hw, cy-hh, cz-hd), (cx-hw, cy+hh, cz-hd), (cx+hw, cy+hh, cz-hd),
            # Top
            (cx-hw, cy+hh, cz+hd), (cx+hw, cy+hh, cz+hd), (cx+hw, cy+hh, cz-hd), (cx-hw, cy+hh, cz-hd),
            # Bottom
            (cx-hw, cy-hh, cz-hd), (cx+hw, cy-hh, cz-hd), (cx+hw, cy-hh, cz+hd), (cx-hw, cy-hh, cz+hd),
            # Right
            (cx+hw, cy-hh, cz+hd), (cx+hw, cy-hh, cz-hd), (cx+hw, cy+hh, cz-hd), (cx+hw, cy+hh, cz+hd),
            # Left
            (cx-hw, cy-hh, cz-hd), (cx-hw, cy-hh, cz+hd), (cx-hw, cy+hh, cz+hd), (cx-hw, cy+hh, cz-hd),
        ]
        normals = [
            (0, 0, 1)]*4 + [(0, 0, -1)]*4 + [(0, 1, 0)]*4 + [(0, -1, 0)]*4 + [(1, 0, 0)]*4 + [(-1, 0, 0)]*4
        uvs = [
            (0,0), (1,0), (1,1), (0,1),
            (0,0), (1,0), (1,1), (0,1),
            (0,0), (1,0), (1,1), (0,1),
            (0,0), (1,0), (1,1), (0,1),
            (0,0), (1,0), (1,1), (0,1),
            (0,0), (1,0), (1,1), (0,1),
        ]
        indices = []
        for f in range(6):
            base = f * 4
            indices.extend([base, base+1, base+2, base, base+2, base+3])
        return vertices, normals, uvs, indices

    def build_landing_leg(self, angle, base_radius, hinge_y, length=4.5):
        cx = math.cos(angle)
        cz = math.sin(angle)
        # Main strut angled outward and down
        w = 0.15
        h = length
        d = 0.15
        center = (cx * (base_radius + 0.5), hinge_y - h*0.4, cz * (base_radius + 0.5))
        return self.build_box(w, h, d, center)

    def to_gltf_dict(self):
        self._pad_buffer()
        b64_data = base64.b64encode(self.bin_data).decode('ascii')
        uri = f"data:application/octet-stream;base64,{b64_data}"

        gltf = {
            "asset": {
                "version": "2.0",
                "generator": "Equipo9-OrbitalRocketSimulator"
            },
            "scene": 0,
            "scenes": [{"nodes": list(range(len(self.nodes)))}],
            "nodes": self.nodes,
            "meshes": self.meshes,
            "materials": self.materials,
            "accessors": self.accessors,
            "bufferViews": self.bufferViews if hasattr(self, 'bufferViews') else self.buffer_views,
            "buffers": [{
                "byteLength": len(self.bin_data),
                "uri": uri
            }]
        }
        return gltf

def create_stage1_booster():
    builder = GLTFBuilder()
    
    # Materials
    mat_white = builder.add_material("BoosterWhite", base_color=(0.95, 0.95, 0.97, 1.0), metallic=0.1, roughness=0.3)
    mat_dark = builder.add_material("InterstageCarbon", base_color=(0.15, 0.15, 0.17, 1.0), metallic=0.6, roughness=0.4)
    mat_metal = builder.add_material("TitaniumFin", base_color=(0.35, 0.38, 0.42, 1.0), metallic=0.9, roughness=0.2)
    mat_engine = builder.add_material("EngineNozzle", base_color=(0.2, 0.2, 0.22, 1.0), metallic=0.85, roughness=0.25, emissive=(0.1, 0.05, 0.02))
    mat_glow = builder.add_material("EngineCoreGlow", base_color=(1.0, 0.6, 0.1, 1.0), metallic=0.1, roughness=0.9, emissive=(1.0, 0.7, 0.2))

    primitives = []

    # 1. Main Booster Fuselage: height=28, radius=1.85, y from -14 to +14 (centered at 0)
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 26.0, 0.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # 2. Interstage section (dark carbon ring at top)
    v, n, u, idx = builder.build_cylinder(1.86, 1.86, 4.0, 15.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_dark))

    # 3. Base skirt (aft section)
    v, n, u, idx = builder.build_cylinder(1.95, 1.85, 2.0, -14.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_dark))

    # 4. Grid fins (4 steerable grid fins near top, y=14.5)
    for i in range(4):
        theta = i * (math.pi / 2.0)
        fx = math.cos(theta) * 2.3
        fz = math.sin(theta) * 2.3
        v, n, u, idx = builder.build_box(0.15, 1.4, 1.2 if (i % 2 == 0) else 0.15, center=(fx, 14.5, fz))
        primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_metal))

    # 5. Landing legs (4 foldable legs at bottom)
    for i in range(4):
        theta = i * (math.pi / 2.0) + (math.pi / 4.0)
        v, n, u, idx = builder.build_landing_leg(theta, 1.85, -12.0, length=5.5)
        primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # 6. Rocket engines (9 engines octaweb + center at y=-15.5)
    # Center engine
    v, n, u, idx = builder.build_cylinder(0.55, 0.25, 1.8, -15.8)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_engine))
    # 8 outer engines in ring
    for i in range(8):
        theta = i * (2.0 * math.pi / 8.0)
        ex = math.cos(theta) * 1.15
        ez = math.sin(theta) * 1.15
        v, n, u, idx = builder.build_cylinder(0.42, 0.20, 1.6, -15.8)
        # Shift vertices to engine position
        v_shifted = [(vx + ex, vy, vz + ez) for vx, vy, vz in v]
        primitives.append(builder.create_mesh_primitive(v_shifted, n, u, idx, mat_engine))

    # Glow chamber interior
    v, n, u, idx = builder.build_cylinder(0.3, 0.05, 0.5, -16.5)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_glow))

    mesh_idx = len(builder.meshes)
    builder.meshes.append({
        "name": "Stage1_Booster_Mesh",
        "primitives": primitives
    })
    builder.nodes.append({
        "name": "Stage1_Booster",
        "mesh": mesh_idx
    })
    return builder.to_gltf_dict()

def create_stage2_orbital():
    builder = GLTFBuilder()

    mat_white = builder.add_material("OrbitalWhite", base_color=(0.96, 0.96, 0.98, 1.0), metallic=0.1, roughness=0.25)
    mat_black = builder.add_material("HeatShieldDark", base_color=(0.12, 0.12, 0.14, 1.0), metallic=0.7, roughness=0.3)
    mat_gold = builder.add_material("SatelliteGoldFoil", base_color=(0.95, 0.78, 0.25, 1.0), metallic=0.95, roughness=0.15)
    mat_engine = builder.add_material("VacEngineBell", base_color=(0.28, 0.28, 0.3, 1.0), metallic=0.9, roughness=0.2, emissive=(0.15, 0.06, 0.02))
    mat_glow = builder.add_material("VacEngineGlow", base_color=(0.3, 0.7, 1.0, 1.0), metallic=0.1, roughness=0.8, emissive=(0.4, 0.8, 1.0))

    primitives = []

    # 1. Vacuum engine bell at bottom (large expansion ratio): y=-4 to -1
    v, n, u, idx = builder.build_cylinder(1.2, 0.35, 3.2, -2.5)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_engine))

    # Vac engine glow interior
    v, n, u, idx = builder.build_cylinder(0.5, 0.1, 0.8, -3.8)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_glow))

    # 2. Stage 2 Propellant Tank: height=8, radius=1.85, y=0 to 8
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 8.0, 3.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # 3. Payload Fairing / Nosecone:
    # Cylindrical fairing base: height=4, y=9.0
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 4.0, 9.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Conical / ogive nosecone tip: height=6, y=14.0
    v, n, u, idx = builder.build_cylinder(1.85, 0.1, 6.0, 14.0)
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Nosecone cap
    v, n, u, idx = builder.build_box(0.3, 0.6, 0.3, center=(0, 17.2, 0))
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_black))

    # 4. Internal satellite / payload (visible during inspection or fairing jettison)
    v, n, u, idx = builder.build_box(1.2, 1.8, 1.2, center=(0, 9.5, 0))
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_gold))
    # Solar panel wings
    v, n, u, idx = builder.build_box(3.2, 0.08, 0.8, center=(0, 9.5, 0))
    primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_black))

    # 5. RCS thruster quads (4 quads around stage 2)
    for i in range(4):
        theta = i * (math.pi / 2.0)
        rx = math.cos(theta) * 1.88
        rz = math.sin(theta) * 1.88
        v, n, u, idx = builder.build_box(0.2, 0.25, 0.2, center=(rx, 6.5, rz))
        primitives.append(builder.create_mesh_primitive(v, n, u, idx, mat_black))

    mesh_idx = len(builder.meshes)
    builder.meshes.append({
        "name": "Stage2_Orbital_Mesh",
        "primitives": primitives
    })
    builder.nodes.append({
        "name": "Stage2_Orbital",
        "mesh": mesh_idx
    })
    return builder.to_gltf_dict()

def create_rocket_assembled():
    builder = GLTFBuilder()

    mat_white = builder.add_material("RocketWhite", base_color=(0.95, 0.95, 0.97, 1.0), metallic=0.1, roughness=0.3)
    mat_dark = builder.add_material("CarbonInterstage", base_color=(0.14, 0.14, 0.16, 1.0), metallic=0.65, roughness=0.35)
    mat_metal = builder.add_material("TitaniumHardware", base_color=(0.35, 0.38, 0.42, 1.0), metallic=0.9, roughness=0.2)
    mat_engine = builder.add_material("EngineMetals", base_color=(0.2, 0.2, 0.22, 1.0), metallic=0.85, roughness=0.25, emissive=(0.1, 0.05, 0.02))
    mat_glow = builder.add_material("PlumeCore", base_color=(1.0, 0.6, 0.1, 1.0), metallic=0.1, roughness=0.9, emissive=(1.0, 0.7, 0.2))

    primitives_s1 = []
    primitives_s2 = []

    # --- ETAPA 1 (BOOSTER) ---
    # Fuselage (y from 0 to 28, centered at 14)
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 26.0, 14.0)
    primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Interstage (y from 27 to 31)
    v, n, u, idx = builder.build_cylinder(1.86, 1.86, 4.0, 29.0)
    primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_dark))

    # Aft skirt (y from -1 to +1)
    v, n, u, idx = builder.build_cylinder(1.95, 1.85, 2.0, 0.0)
    primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_dark))

    # 4 Grid fins
    for i in range(4):
        theta = i * (math.pi / 2.0)
        fx = math.cos(theta) * 2.3
        fz = math.sin(theta) * 2.3
        v, n, u, idx = builder.build_box(0.15, 1.4, 1.2 if (i % 2 == 0) else 0.15, center=(fx, 28.5, fz))
        primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_metal))

    # 4 Landing legs
    for i in range(4):
        theta = i * (math.pi / 2.0) + (math.pi / 4.0)
        v, n, u, idx = builder.build_landing_leg(theta, 1.85, 2.0, length=5.5)
        primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # 9 Engines at base (y = -1.8)
    v, n, u, idx = builder.build_cylinder(0.55, 0.25, 1.8, -1.8)
    primitives_s1.append(builder.create_mesh_primitive(v, n, u, idx, mat_engine))
    for i in range(8):
        theta = i * (2.0 * math.pi / 8.0)
        ex = math.cos(theta) * 1.15
        ez = math.sin(theta) * 1.15
        v, n, u, idx = builder.build_cylinder(0.42, 0.20, 1.6, -1.8)
        v_shifted = [(vx + ex, vy, vz + ez) for vx, vy, vz in v]
        primitives_s1.append(builder.create_mesh_primitive(v_shifted, n, u, idx, mat_engine))

    # --- ETAPA 2 (ORBITAL & FAIRING) ---
    # Vacuum engine (hidden inside interstage during ascent, y=28 to 31)
    v, n, u, idx = builder.build_cylinder(1.2, 0.35, 3.2, 29.5)
    primitives_s2.append(builder.create_mesh_primitive(v, n, u, idx, mat_engine))

    # Stage 2 Tank (y from 31 to 39)
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 8.0, 35.0)
    primitives_s2.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Fairing cylindrical section (y from 39 to 43)
    v, n, u, idx = builder.build_cylinder(1.85, 1.85, 4.0, 41.0)
    primitives_s2.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Fairing ogive nosecone (y from 43 to 49)
    v, n, u, idx = builder.build_cylinder(1.85, 0.1, 6.0, 46.0)
    primitives_s2.append(builder.create_mesh_primitive(v, n, u, idx, mat_white))

    # Nosecone cap
    v, n, u, idx = builder.build_box(0.3, 0.6, 0.3, center=(0, 49.2, 0))
    primitives_s2.append(builder.create_mesh_primitive(v, n, u, idx, mat_dark))

    # Mesh 1: Stage 1
    m1_idx = len(builder.meshes)
    builder.meshes.append({
        "name": "Etapa1_Booster_Mesh",
        "primitives": primitives_s1
    })
    node1_idx = len(builder.nodes)
    builder.nodes.append({
        "name": "Node_Etapa1_Booster",
        "mesh": m1_idx
    })

    # Mesh 2: Stage 2
    m2_idx = len(builder.meshes)
    builder.meshes.append({
        "name": "Etapa2_Orbital_Mesh",
        "primitives": primitives_s2
    })
    node2_idx = len(builder.nodes)
    builder.nodes.append({
        "name": "Node_Etapa2_Orbital",
        "mesh": m2_idx
    })

    return builder.to_gltf_dict()

def main():
    out_dir = r"C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital\src\assets\models"
    os.makedirs(out_dir, exist_ok=True)

    print("Generando modelos glTF 2.0...")

    s1_data = create_stage1_booster()
    with open(os.path.join(out_dir, "etapa1_booster.gltf"), "w", encoding="utf-8") as f:
        json.dump(s1_data, f)
    print("✓ etapa1_booster.gltf generado.")

    s2_data = create_stage2_orbital()
    with open(os.path.join(out_dir, "etapa2_orbital.gltf"), "w", encoding="utf-8") as f:
        json.dump(s2_data, f)
    print("✓ etapa2_orbital.gltf generado.")

    full_data = create_rocket_assembled()
    with open(os.path.join(out_dir, "cohete_completo.gltf"), "w", encoding="utf-8") as f:
        json.dump(full_data, f)
    print("✓ cohete_completo.gltf generado.")

if __name__ == "__main__":
    main()
