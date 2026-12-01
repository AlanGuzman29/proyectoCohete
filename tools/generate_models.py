"""
Generador procedural de modelos 3D glTF 2.0 de alta fidelidad para Cohete Orbital Reutilizable (Equipo 9)
Cumple estrictamente con RNF-06 (exclusivamente formato .gltf / .glb con buffers embebidos base64).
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
        pos_data = bytearray()
        min_pos = [float('inf')] * 3
        max_pos = [float('-inf')] * 3
        for v in vertices:
            pos_data.extend(struct.pack('<fff', v[0], v[1], v[2]))
            for i in range(3):
                min_pos[i] = min(min_pos[i], v[i])
                max_pos[i] = max(max_pos[i], v[i])

        pos_bv = self.add_buffer_view(pos_data, target=34962)
        pos_acc = self.add_accessor(pos_bv, 5126, len(vertices), "VEC3", min_pos, max_pos)

        norm_data = bytearray()
        for n in normals:
            norm_data.extend(struct.pack('<fff', n[0], n[1], n[2]))
        norm_bv = self.add_buffer_view(norm_data, target=34962)
        norm_acc = self.add_accessor(norm_bv, 5126, len(normals), "VEC3")

        uv_data = bytearray()
        for uv in uvs:
            uv_data.extend(struct.pack('<ff', uv[0], uv[1]))
        uv_bv = self.add_buffer_view(uv_data, target=34962)
        uv_acc = self.add_accessor(uv_bv, 5126, len(uvs), "VEC2")

        idx_data = bytearray()
        for idx in indices:
            idx_data.extend(struct.pack('<H', idx))
        idx_bv = self.add_buffer_view(idx_data, target=34963)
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

    def build_lathe(self, profile, segments=48, cap_bottom=True, cap_top=True, x_offset=0.0, z_offset=0.0):
        """
        profile: lista de tuplas (r, y) de abajo hacia arriba.
        Genera malla de revolución suave con normales interpoladas, UVs cilíndricas y tapas opcionales.
        """
        vertices = []
        normals = []
        uvs = []
        indices = []

        y_min = profile[0][1]
        y_max = profile[-1][1]
        y_span = max(1e-5, y_max - y_min)

        ring_normals = []
        for k in range(len(profile)):
            r0, y0 = profile[max(0, k - 1)]
            r1, y1 = profile[min(len(profile) - 1, k + 1)]
            dr = r1 - r0
            dy = y1 - y0
            length = math.hypot(dr, dy) or 1.0
            # Normal exterior perpendicular al segmento (dr, dy) -> (dy, -dr)
            nr = dy / length
            ny = -dr / length
            ring_normals.append((nr, ny))

        stride = segments + 1
        for k, (r, y) in enumerate(profile):
            nr, ny = ring_normals[k]
            v_coord = (y - y_min) / y_span
            for i in range(segments + 1):
                theta = 2.0 * math.pi * i / segments
                cos_t = math.cos(theta)
                sin_t = math.sin(theta)
                vertices.append((x_offset + cos_t * r, y, z_offset + sin_t * r))
                normals.append((cos_t * nr, ny, sin_t * nr))
                uvs.append((i / segments, v_coord))

        for k in range(len(profile) - 1):
            row0 = k * stride
            row1 = (k + 1) * stride
            for i in range(segments):
                a = row0 + i
                b = row0 + i + 1
                c = row1 + i
                d = row1 + i + 1
                indices.extend([a, b, c, b, d, c])

        if cap_bottom and profile[0][0] > 1e-4:
            r_b, y_b = profile[0]
            center_idx = len(vertices)
            vertices.append((x_offset, y_b, z_offset))
            normals.append((0.0, -1.0, 0.0))
            uvs.append((0.5, 0.5))
            ring_start = len(vertices)
            for i in range(segments + 1):
                theta = 2.0 * math.pi * i / segments
                vertices.append((x_offset + math.cos(theta) * r_b, y_b, z_offset + math.sin(theta) * r_b))
                normals.append((0.0, -1.0, 0.0))
                uvs.append((0.5 + 0.5 * math.cos(theta), 0.5 + 0.5 * math.sin(theta)))
            for i in range(segments):
                indices.extend([center_idx, ring_start + i + 1, ring_start + i])

        if cap_top and profile[-1][0] > 1e-4:
            r_t, y_t = profile[-1]
            center_idx = len(vertices)
            vertices.append((x_offset, y_t, z_offset))
            normals.append((0.0, 1.0, 0.0))
            uvs.append((0.5, 0.5))
            ring_start = len(vertices)
            for i in range(segments + 1):
                theta = 2.0 * math.pi * i / segments
                vertices.append((x_offset + math.cos(theta) * r_t, y_t, z_offset + math.sin(theta) * r_t))
                normals.append((0.0, 1.0, 0.0))
                uvs.append((0.5 + 0.5 * math.cos(theta), 0.5 + 0.5 * math.sin(theta)))
            for i in range(segments):
                indices.extend([center_idx, ring_start + i, ring_start + i + 1])

        return vertices, normals, uvs, indices

    def build_cylinder(self, r_bottom, r_top, height, y_offset, segments=48, cap_bottom=True, cap_top=True, x_offset=0.0, z_offset=0.0):
        half_h = height / 2.0
        return self.build_lathe(
            [(r_bottom, y_offset - half_h), (r_top, y_offset + half_h)],
            segments=segments, cap_bottom=cap_bottom, cap_top=cap_top,
            x_offset=x_offset, z_offset=z_offset
        )

    def build_bell_nozzle(self, throat_r, exit_r, height, top_y, segments=28, x_offset=0.0, z_offset=0.0):
        """Campana parabólica de motor cohete con cuello y anillos de refuerzo."""
        profile = []
        steps = 8
        for s in range(steps + 1):
            t = s / steps
            y = top_y - t * height
            # Curva parabólica de campana Rao
            r = throat_r + (exit_r - throat_r) * (1.0 - (1.0 - t) ** 1.65)
            profile.append((r, y))
        profile.reverse()
        return self.build_lathe(profile, segments=segments, cap_bottom=False, cap_top=True, x_offset=x_offset, z_offset=z_offset)

    def build_box(self, width, height, depth, center=(0, 0, 0)):
        cx, cy, cz = center
        hw, hh, hd = width / 2, height / 2, depth / 2

        vertices = [
            (cx - hw, cy - hh, cz + hd), (cx + hw, cy - hh, cz + hd), (cx + hw, cy + hh, cz + hd), (cx - hw, cy + hh, cz + hd),
            (cx + hw, cy - hh, cz - hd), (cx - hw, cy - hh, cz - hd), (cx - hw, cy + hh, cz - hd), (cx + hw, cy + hh, cz - hd),
            (cx - hw, cy + hh, cz + hd), (cx + hw, cy + hh, cz + hd), (cx + hw, cy + hh, cz - hd), (cx - hw, cy + hh, cz - hd),
            (cx - hw, cy - hh, cz - hd), (cx + hw, cy - hh, cz - hd), (cx + hw, cy - hh, cz + hd), (cx - hw, cy - hh, cz + hd),
            (cx + hw, cy - hh, cz + hd), (cx + hw, cy - hh, cz - hd), (cx + hw, cy + hh, cz - hd), (cx + hw, cy + hh, cz + hd),
            (cx - hw, cy - hh, cz - hd), (cx - hw, cy - hh, cz + hd), (cx - hw, cy + hh, cz + hd), (cx - hw, cy + hh, cz - hd),
        ]
        normals = (
            [(0, 0, 1)] * 4 + [(0, 0, -1)] * 4 + [(0, 1, 0)] * 4 +
            [(0, -1, 0)] * 4 + [(1, 0, 0)] * 4 + [(-1, 0, 0)] * 4
        )
        uvs = [(0, 0), (1, 0), (1, 1), (0, 1)] * 6
        indices = []
        for f in range(6):
            base = f * 4
            indices.extend([base, base + 1, base + 2, base, base + 2, base + 3])
        return vertices, normals, uvs, indices

    def to_gltf_dict(self):
        self._pad_buffer()
        b64_data = base64.b64encode(self.bin_data).decode('ascii')
        uri = f"data:application/octet-stream;base64,{b64_data}"

        return {
            "asset": {
                "version": "2.0",
                "generator": "Equipo9-OrbitalRocketSimulator-HiFi"
            },
            "scene": 0,
            "scenes": [{"nodes": list(range(len(self.nodes)))}],
            "nodes": self.nodes,
            "meshes": self.meshes,
            "materials": self.materials,
            "accessors": self.accessors,
            "bufferViews": self.buffer_views,
            "buffers": [{
                "byteLength": len(self.bin_data),
                "uri": uri
            }]
        }


def append_stage1_primitives(builder, y_shift=0.0, mats=None):
    if mats is None:
        mats = {
            "white": builder.add_material("BoosterWhite", base_color=(0.95, 0.96, 0.98, 1.0), metallic=0.22, roughness=0.32),
            "dark": builder.add_material("InterstageCarbon", base_color=(0.11, 0.13, 0.16, 1.0), metallic=0.45, roughness=0.42),
            "metal": builder.add_material("TitaniumHardware", base_color=(0.45, 0.49, 0.55, 1.0), metallic=0.88, roughness=0.22),
            "engine": builder.add_material("EngineNozzle", base_color=(0.24, 0.25, 0.28, 1.0), metallic=0.90, roughness=0.24),
            "glow": builder.add_material("EngineCoreGlow", base_color=(1.0, 0.58, 0.12, 1.0), metallic=0.1, roughness=0.8, emissive=(0.9, 0.45, 0.08))
        }

    prims = []

    # 1. Fuselaje principal: y = -13 a +13, radio 1.88
    v, n, u, idx = builder.build_cylinder(1.88, 1.88, 26.0, 0.0 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["white"]))

    # Anillos de refuerzo y separación de tanques LOX / RP-1
    for ring_y in (-12.6, -2.5, 4.0, 12.6):
        v, n, u, idx = builder.build_cylinder(1.92, 1.92, 0.36, ring_y + y_shift, segments=48)
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["metal"]))

    # 2. Sección inter-etapas de fibra de carbono: y = 13 a 17.2
    v, n, u, idx = builder.build_cylinder(1.90, 1.90, 4.2, 15.1 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["dark"]))

    # Collar superior metálico de acoplamiento
    v, n, u, idx = builder.build_cylinder(1.93, 1.93, 0.28, 17.1 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["metal"]))

    # 3. Faldón inferior de protección térmica (Octaweb skirt): y = -15.0 a -13.0
    v, n, u, idx = builder.build_cylinder(2.02, 1.88, 2.0, -14.0 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["dark"]))

    # 4. Conductos aerodinámicos de cableado y propelente (Raceways laterales)
    for side in (-1, 1):
        v, n, u, idx = builder.build_box(0.24, 24.5, 0.34, center=(side * 1.95, 0.0 + y_shift, 0.0))
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["white"]))

    # 5. Alojamientos (knuckles) para las 4 aletas de rejilla y 4 bisagras de patas (las partes móviles se crean en Babylon.js)
    for i in range(4):
        theta = i * (math.pi / 2.0)
        kx = math.cos(theta) * 1.95
        kz = math.sin(theta) * 1.95
        v, n, u, idx = builder.build_box(0.42, 0.72, 0.42, center=(kx, 14.3 + y_shift, kz))
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["metal"]))

        ltheta = theta + (math.pi / 4.0)
        lx = math.cos(ltheta) * 1.98
        lz = math.sin(ltheta) * 1.98
        v, n, u, idx = builder.build_box(0.44, 1.1, 0.44, center=(lx, -13.8 + y_shift, lz))
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["dark"]))

    # 6. Racor de 9 motores con campanas parabólicas reales (1 central + 8 perimetrales)
    v, n, u, idx = builder.build_bell_nozzle(0.24, 0.56, 2.05, -14.7 + y_shift, segments=28)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["engine"]))

    v, n, u, idx = builder.build_cylinder(0.26, 0.14, 0.35, -16.6 + y_shift, segments=20)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["glow"]))

    for i in range(8):
        theta = i * (2.0 * math.pi / 8.0)
        ex = math.cos(theta) * 1.18
        ez = math.sin(theta) * 1.18
        v, n, u, idx = builder.build_bell_nozzle(0.20, 0.46, 1.92, -14.75 + y_shift, segments=24, x_offset=ex, z_offset=ez)
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["engine"]))

    return prims


def append_stage2_primitives(builder, y_shift=0.0, mats=None):
    if mats is None:
        mats = {
            "white": builder.add_material("OrbitalWhite", base_color=(0.96, 0.97, 0.99, 1.0), metallic=0.22, roughness=0.28),
            "black": builder.add_material("HeatShieldDark", base_color=(0.12, 0.14, 0.17, 1.0), metallic=0.55, roughness=0.35),
            "gold": builder.add_material("SatelliteGoldFoil", base_color=(0.95, 0.76, 0.22, 1.0), metallic=0.95, roughness=0.16),
            "engine": builder.add_material("VacEngineBell", base_color=(0.28, 0.30, 0.34, 1.0), metallic=0.92, roughness=0.22),
            "glow": builder.add_material("VacEngineGlow", base_color=(0.35, 0.75, 1.0, 1.0), metallic=0.1, roughness=0.8, emissive=(0.35, 0.75, 1.0))
        }

    prims = []

    # 1. Campana de motor de vacío parabólica de gran expansión: y = -3.7 a -0.4
    v, n, u, idx = builder.build_bell_nozzle(0.32, 1.28, 3.3, -0.4 + y_shift, segments=36)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["engine"]))

    # Anillos de enfriamiento regenerativo alrededor de la campana de vacío
    for ry, rr in ((-1.1, 0.78), (-2.0, 1.05), (-2.9, 1.22)):
        v, n, u, idx = builder.build_cylinder(rr + 0.03, rr + 0.03, 0.12, ry + y_shift, segments=32)
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["black"]))

    # Resplandor de garganta de vacío
    v, n, u, idx = builder.build_cylinder(0.45, 0.16, 0.55, -3.55 + y_shift, segments=24)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["glow"]))

    # 2. Tanque de propelente Etapa 2: y = -0.4 a 7.8
    v, n, u, idx = builder.build_cylinder(1.88, 1.88, 8.2, 3.7 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["white"]))

    # Anillo de separación de cofia y módulo de aviónica
    v, n, u, idx = builder.build_cylinder(1.91, 1.91, 0.42, 7.8 + y_shift, segments=48)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["black"]))

    # 3. Cofia ojival suave (Fairing) de tangente curva: y = 8.0 a 19.6
    ogive = [(1.88, 8.0 + y_shift), (1.88, 12.2 + y_shift)]
    steps = 12
    for s in range(1, steps + 1):
        t = s / steps
        y = 12.2 + t * 7.2 + y_shift
        # Ojiva tangente suave hasta punta redondeada
        r = 1.88 * math.cos(t * math.pi * 0.46) ** 0.85
        ogive.append((max(0.14, r), y))
    v, n, u, idx = builder.build_lathe(ogive, segments=48, cap_bottom=True, cap_top=True)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["white"]))

    # Punta térmica de carbono en la ojiva
    v, n, u, idx = builder.build_cylinder(0.26, 0.08, 0.75, 19.65 + y_shift, segments=24)
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["black"]))

    # 4. Carga útil interna (Satélite DInSAR con lámina dorada y paneles)
    v, n, u, idx = builder.build_box(1.15, 1.75, 1.15, center=(0, 10.2 + y_shift, 0))
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["gold"]))
    v, n, u, idx = builder.build_box(2.9, 0.08, 0.75, center=(0, 10.2 + y_shift, 0))
    prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["black"]))

    # 5. Propulsores RCS en Etapa 2
    for i in range(4):
        theta = i * (math.pi / 2.0)
        rx = math.cos(theta) * 1.91
        rz = math.sin(theta) * 1.91
        v, n, u, idx = builder.build_box(0.22, 0.28, 0.22, center=(rx, 6.8 + y_shift, rz))
        prims.append(builder.create_mesh_primitive(v, n, u, idx, mats["black"]))

    return prims


def create_stage1_booster():
    builder = GLTFBuilder()
    prims = append_stage1_primitives(builder, y_shift=0.0)
    mesh_idx = len(builder.meshes)
    builder.meshes.append({"name": "Stage1_Booster_Mesh", "primitives": prims})
    builder.nodes.append({"name": "Stage1_Booster", "mesh": mesh_idx})
    return builder.to_gltf_dict()


def create_stage2_orbital():
    builder = GLTFBuilder()
    prims = append_stage2_primitives(builder, y_shift=0.0)
    mesh_idx = len(builder.meshes)
    builder.meshes.append({"name": "Stage2_Orbital_Mesh", "primitives": prims})
    builder.nodes.append({"name": "Stage2_Orbital", "mesh": mesh_idx})
    return builder.to_gltf_dict()


def create_rocket_assembled():
    builder = GLTFBuilder()
    mats = {
        "white": builder.add_material("RocketWhite", base_color=(0.95, 0.96, 0.98, 1.0), metallic=0.22, roughness=0.30),
        "dark": builder.add_material("CarbonInterstage", base_color=(0.12, 0.14, 0.17, 1.0), metallic=0.5, roughness=0.38),
        "black": builder.add_material("HeatShieldDark", base_color=(0.12, 0.14, 0.17, 1.0), metallic=0.55, roughness=0.35),
        "metal": builder.add_material("TitaniumHardware", base_color=(0.45, 0.49, 0.55, 1.0), metallic=0.88, roughness=0.22),
        "gold": builder.add_material("SatelliteGoldFoil", base_color=(0.95, 0.76, 0.22, 1.0), metallic=0.95, roughness=0.16),
        "engine": builder.add_material("EngineMetals", base_color=(0.24, 0.26, 0.29, 1.0), metallic=0.9, roughness=0.24),
        "glow": builder.add_material("PlumeCore", base_color=(1.0, 0.6, 0.12, 1.0), metallic=0.1, roughness=0.8, emissive=(0.9, 0.45, 0.08))
    }

    prims_s1 = append_stage1_primitives(builder, y_shift=16.8, mats=mats)
    prims_s2 = append_stage2_primitives(builder, y_shift=34.3, mats=mats)

    m1_idx = len(builder.meshes)
    builder.meshes.append({"name": "Etapa1_Booster_Mesh", "primitives": prims_s1})
    builder.nodes.append({"name": "Node_Etapa1_Booster", "mesh": m1_idx})

    m2_idx = len(builder.meshes)
    builder.meshes.append({"name": "Etapa2_Orbital_Mesh", "primitives": prims_s2})
    builder.nodes.append({"name": "Node_Etapa2_Orbital", "mesh": m2_idx})

    return builder.to_gltf_dict()


def main():
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(repo_root, "src", "assets", "models")
    os.makedirs(out_dir, exist_ok=True)

    print("Generando modelos glTF 2.0 de alta fidelidad...")

    with open(os.path.join(out_dir, "etapa1_booster.gltf"), "w", encoding="utf-8") as f:
        json.dump(create_stage1_booster(), f)
    print("✓ etapa1_booster.gltf generado.")

    with open(os.path.join(out_dir, "etapa2_orbital.gltf"), "w", encoding="utf-8") as f:
        json.dump(create_stage2_orbital(), f)
    print("✓ etapa2_orbital.gltf generado.")

    with open(os.path.join(out_dir, "cohete_completo.gltf"), "w", encoding="utf-8") as f:
        json.dump(create_rocket_assembled(), f)
    print("✓ cohete_completo.gltf generado.")


if __name__ == "__main__":
    main()
