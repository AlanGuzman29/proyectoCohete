$source = @'
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections.Generic;

public class RocketGltfGenerator
{
    public class Primitive
    {
        public List<float[]> vertices = new List<float[]>();
        public List<float[]> normals = new List<float[]>();
        public List<float[]> uvs = new List<float[]>();
        public List<ushort> indices = new List<ushort>();
        public int materialIndex = 0;
    }

    public class MaterialDef
    {
        public string name;
        public float[] baseColor;
        public float metallic;
        public float roughness;
        public float[] emissive;
    }

    public class Model
    {
        public List<MaterialDef> materials = new List<MaterialDef>();
        public List<List<Primitive>> nodePrimitives = new List<List<Primitive>>();
        public List<string> nodeNames = new List<string>();

        public int AddMaterial(string name, float[] baseColor, float metallic, float roughness, float[] emissive = null)
        {
            materials.Add(new MaterialDef {
                name = name,
                baseColor = baseColor,
                metallic = metallic,
                roughness = roughness,
                emissive = emissive ?? new float[] { 0, 0, 0 }
            });
            return materials.Count - 1;
        }

        public void AddNode(string name, List<Primitive> prims)
        {
            nodeNames.Add(name);
            nodePrimitives.Add(prims);
        }
    }

    public static Primitive CreateCylinder(float rBottom, float rTop, float height, float yOffset, int segments, int matIdx)
    {
        var prim = new Primitive();
        prim.materialIndex = matIdx;

        float halfH = height / 2.0f;
        float yBot = yOffset - halfH;
        float yTop = yOffset + halfH;
        float dr = rBottom - rTop;
        float slope = height > 0 ? dr / height : 0;
        float nLen = (float)Math.Sqrt(1.0f + slope * slope);
        float ny = slope / nLen;

        for (int i = 0; i <= segments; i++)
        {
            float theta = (float)(2.0 * Math.PI * i / segments);
            float cosT = (float)Math.Cos(theta);
            float sinT = (float)Math.Sin(theta);
            float nx = cosT / nLen;
            float nz = sinT / nLen;

            prim.vertices.Add(new float[] { cosT * rBottom, yBot, sinT * rBottom });
            prim.normals.Add(new float[] { nx, ny, nz });
            prim.uvs.Add(new float[] { (float)i / segments, 0.0f });

            prim.vertices.Add(new float[] { cosT * rTop, yTop, sinT * rTop });
            prim.normals.Add(new float[] { nx, ny, nz });
            prim.uvs.Add(new float[] { (float)i / segments, 1.0f });
        }

        for (int i = 0; i < segments; i++)
        {
            ushort b0 = (ushort)(i * 2);
            ushort t0 = (ushort)(b0 + 1);
            ushort b1 = (ushort)((i + 1) * 2);
            ushort t1 = (ushort)(b1 + 1);

            prim.indices.Add(b0); prim.indices.Add(b1); prim.indices.Add(t0);
            prim.indices.Add(b1); prim.indices.Add(t1); prim.indices.Add(t0);
        }
        return prim;
    }

    public static Primitive CreateBox(float w, float h, float d, float cx, float cy, float cz, int matIdx)
    {
        var prim = new Primitive();
        prim.materialIndex = matIdx;

        float hw = w / 2.0f, hh = h / 2.0f, hd = d / 2.0f;

        float[][] faceNormals = new float[][] {
            new float[] { 0, 0, 1 },
            new float[] { 0, 0, -1 },
            new float[] { 0, 1, 0 },
            new float[] { 0, -1, 0 },
            new float[] { 1, 0, 0 },
            new float[] { -1, 0, 0 }
        };

        float[][][] faceVerts = new float[][][] {
            new float[][] { new float[] {cx-hw, cy-hh, cz+hd}, new float[] {cx+hw, cy-hh, cz+hd}, new float[] {cx+hw, cy+hh, cz+hd}, new float[] {cx-hw, cy+hh, cz+hd} },
            new float[][] { new float[] {cx+hw, cy-hh, cz-hd}, new float[] {cx-hw, cy-hh, cz-hd}, new float[] {cx-hw, cy+hh, cz-hd}, new float[] {cx+hw, cy+hh, cz-hd} },
            new float[][] { new float[] {cx-hw, cy+hh, cz+hd}, new float[] {cx+hw, cy+hh, cz+hd}, new float[] {cx+hw, cy+hh, cz-hd}, new float[] {cx-hw, cy+hh, cz-hd} },
            new float[][] { new float[] {cx-hw, cy-hh, cz-hd}, new float[] {cx+hw, cy-hh, cz-hd}, new float[] {cx+hw, cy-hh, cz+hd}, new float[] {cx-hw, cy-hh, cz+hd} },
            new float[][] { new float[] {cx+hw, cy-hh, cz+hd}, new float[] {cx+hw, cy-hh, cz-hd}, new float[] {cx+hw, cy+hh, cz-hd}, new float[] {cx+hw, cy+hh, cz+hd} },
            new float[][] { new float[] {cx-hw, cy-hh, cz-hd}, new float[] {cx-hw, cy-hh, cz+hd}, new float[] {cx-hw, cy+hh, cz+hd}, new float[] {cx-hw, cy+hh, cz-hd} }
        };

        for (int f = 0; f < 6; f++)
        {
            ushort baseIdx = (ushort)prim.vertices.Count;
            for (int v = 0; v < 4; v++)
            {
                prim.vertices.Add(faceVerts[f][v]);
                prim.normals.Add(faceNormals[f]);
                prim.uvs.Add(new float[] { (v == 1 || v == 2) ? 1.0f : 0.0f, (v >= 2) ? 1.0f : 0.0f });
            }
            prim.indices.Add(baseIdx);
            prim.indices.Add((ushort)(baseIdx + 1));
            prim.indices.Add((ushort)(baseIdx + 2));
            prim.indices.Add(baseIdx);
            prim.indices.Add((ushort)(baseIdx + 2));
            prim.indices.Add((ushort)(baseIdx + 3));
        }
        return prim;
    }

    public static void ExportGltf(Model model, string outPath)
    {
        var inv = CultureInfo.InvariantCulture;
        using (MemoryStream ms = new MemoryStream())
        using (BinaryWriter bw = new BinaryWriter(ms))
        {
            var bufferViews = new List<string>();
            var accessors = new List<string>();
            var meshes = new List<string>();
            var nodes = new List<string>();

            Action pad = () => {
                while (ms.Length % 4 != 0) ms.WriteByte(0);
            };

            for (int n = 0; n < model.nodeNames.Count; n++)
            {
                var primDefs = new List<string>();
                foreach (var prim in model.nodePrimitives[n])
                {
                    // Positions
                    pad();
                    int posOffset = (int)ms.Length;
                    float minX = float.MaxValue, minY = float.MaxValue, minZ = float.MaxValue;
                    float maxX = float.MinValue, maxY = float.MinValue, maxZ = float.MinValue;
                    foreach (var v in prim.vertices)
                    {
                        bw.Write(v[0]); bw.Write(v[1]); bw.Write(v[2]);
                        if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0];
                        if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1];
                        if (v[2] < minZ) minZ = v[2]; if (v[2] > maxZ) maxZ = v[2];
                    }
                    int posLength = (int)ms.Length - posOffset;
                    int posBv = bufferViews.Count;
                    bufferViews.Add("{\"buffer\":0,\"byteOffset\":" + posOffset + ",\"byteLength\":" + posLength + ",\"target\":34962}");
                    int posAcc = accessors.Count;
                    accessors.Add("{\"bufferView\":" + posBv + ",\"byteOffset\":0,\"componentType\":5126,\"count\":" + prim.vertices.Count +
                        ",\"type\":\"VEC3\",\"min\":[" + minX.ToString("F4", inv) + "," + minY.ToString("F4", inv) + "," + minZ.ToString("F4", inv) +
                        "],\"max\":[" + maxX.ToString("F4", inv) + "," + maxY.ToString("F4", inv) + "," + maxZ.ToString("F4", inv) + "]}");

                    // Normals
                    pad();
                    int normOffset = (int)ms.Length;
                    foreach (var norm in prim.normals)
                    {
                        bw.Write(norm[0]); bw.Write(norm[1]); bw.Write(norm[2]);
                    }
                    int normLength = (int)ms.Length - normOffset;
                    int normBv = bufferViews.Count;
                    bufferViews.Add("{\"buffer\":0,\"byteOffset\":" + normOffset + ",\"byteLength\":" + normLength + ",\"target\":34962}");
                    int normAcc = accessors.Count;
                    accessors.Add("{\"bufferView\":" + normBv + ",\"byteOffset\":0,\"componentType\":5126,\"count\":" + prim.normals.Count + ",\"type\":\"VEC3\"}");

                    // UVs
                    pad();
                    int uvOffset = (int)ms.Length;
                    foreach (var uv in prim.uvs)
                    {
                        bw.Write(uv[0]); bw.Write(uv[1]);
                    }
                    int uvLength = (int)ms.Length - uvOffset;
                    int uvBv = bufferViews.Count;
                    bufferViews.Add("{\"buffer\":0,\"byteOffset\":" + uvOffset + ",\"byteLength\":" + uvLength + ",\"target\":34962}");
                    int uvAcc = accessors.Count;
                    accessors.Add("{\"bufferView\":" + uvBv + ",\"byteOffset\":0,\"componentType\":5126,\"count\":" + prim.uvs.Count + ",\"type\":\"VEC2\"}");

                    // Indices
                    pad();
                    int idxOffset = (int)ms.Length;
                    ushort minIdx = ushort.MaxValue, maxIdx = 0;
                    foreach (var idx in prim.indices)
                    {
                        bw.Write(idx);
                        if (idx < minIdx) minIdx = idx;
                        if (idx > maxIdx) maxIdx = idx;
                    }
                    int idxLength = (int)ms.Length - idxOffset;
                    int idxBv = bufferViews.Count;
                    bufferViews.Add("{\"buffer\":0,\"byteOffset\":" + idxOffset + ",\"byteLength\":" + idxLength + ",\"target\":34963}");
                    int idxAcc = accessors.Count;
                    accessors.Add("{\"bufferView\":" + idxBv + ",\"byteOffset\":0,\"componentType\":5123,\"count\":" + prim.indices.Count +
                        ",\"type\":\"SCALAR\",\"min\":[" + minIdx + "],\"max\":[" + maxIdx + "]}");

                    primDefs.Add("{\"attributes\":{\"POSITION\":" + posAcc + ",\"NORMAL\":" + normAcc + ",\"TEXCOORD_0\":" + uvAcc + "},\"indices\":" + idxAcc + ",\"material\":" + prim.materialIndex + "}");
                }

                int meshIdx = meshes.Count;
                meshes.Add("{\"name\":\"Mesh_" + model.nodeNames[n] + "\",\"primitives\":[" + string.Join(",", primDefs) + "]}");
                nodes.Add("{\"name\":\"" + model.nodeNames[n] + "\",\"mesh\":" + meshIdx + "}");
            }

            pad();
            string b64 = Convert.ToBase64String(ms.ToArray());
            string uri = "data:application/octet-stream;base64," + b64;

            // Materials JSON
            var matDefs = new List<string>();
            foreach (var m in model.materials)
            {
                string emissiveStr = (m.emissive[0] > 0 || m.emissive[1] > 0 || m.emissive[2] > 0)
                    ? ",\"emissiveFactor\":[" + m.emissive[0].ToString("F2", inv) + "," + m.emissive[1].ToString("F2", inv) + "," + m.emissive[2].ToString("F2", inv) + "]"
                    : "";
                matDefs.Add("{\"name\":\"" + m.name + "\",\"pbrMetallicRoughness\":{\"baseColorFactor\":[" +
                    m.baseColor[0].ToString("F2", inv) + "," + m.baseColor[1].ToString("F2", inv) + "," +
                    m.baseColor[2].ToString("F2", inv) + "," + m.baseColor[3].ToString("F2", inv) + "],\"metallicFactor\":" +
                    m.metallic.ToString("F2", inv) + ",\"roughnessFactor\":" + m.roughness.ToString("F2", inv) + "}" + emissiveStr + "}");
            }

            var nodeIdxList = new List<string>();
            for (int i = 0; i < nodes.Count; i++) nodeIdxList.Add(i.ToString());

            var sb = new StringBuilder();
            sb.Append("{");
            sb.Append("\"asset\":{\"version\":\"2.0\",\"generator\":\"Equipo9-OrbitalRocketSimulator\"},");
            sb.Append("\"scene\":0,");
            sb.Append("\"scenes\":[{\"nodes\":[" + string.Join(",", nodeIdxList) + "]}],");
            sb.Append("\"nodes\":[" + string.Join(",", nodes) + "],");
            sb.Append("\"meshes\":[" + string.Join(",", meshes) + "],");
            sb.Append("\"materials\":[" + string.Join(",", matDefs) + "],");
            sb.Append("\"accessors\":[" + string.Join(",", accessors) + "],");
            sb.Append("\"bufferViews\":[" + string.Join(",", bufferViews) + "],");
            sb.Append("\"buffers\":[{\"byteLength\":" + ms.Length + ",\"uri\":\"" + uri + "\"}]");
            sb.Append("}");

            File.WriteAllText(outPath, sb.ToString(), Encoding.UTF8);
        }
    }

    public static void GenerateAll(string outDir)
    {
        Directory.CreateDirectory(outDir);

        // --- STAGE 1 BOOSTER ---
        {
            var m = new Model();
            int mWhite = m.AddMaterial("BoosterWhite", new float[] { 0.95f, 0.95f, 0.97f, 1f }, 0.1f, 0.3f);
            int mDark  = m.AddMaterial("CarbonDark", new float[] { 0.15f, 0.15f, 0.18f, 1f }, 0.6f, 0.4f);
            int mMetal = m.AddMaterial("TitaniumGridFin", new float[] { 0.35f, 0.38f, 0.42f, 1f }, 0.9f, 0.2f);
            int mEng   = m.AddMaterial("EngineNozzle", new float[] { 0.22f, 0.22f, 0.24f, 1f }, 0.85f, 0.25f, new float[] { 0.1f, 0.05f, 0.02f });
            int mGlow  = m.AddMaterial("EngineGlow", new float[] { 1f, 0.6f, 0.1f, 1f }, 0.1f, 0.9f, new float[] { 1f, 0.7f, 0.2f });

            var prims = new List<Primitive>();
            // Fuselage
            prims.Add(CreateCylinder(1.85f, 1.85f, 26f, 0f, 24, mWhite));
            // Interstage top
            prims.Add(CreateCylinder(1.86f, 1.86f, 4f, 15f, 24, mDark));
            // Aft skirt
            prims.Add(CreateCylinder(1.95f, 1.85f, 2f, -14f, 24, mDark));

            // 4 Grid fins
            for (int i = 0; i < 4; i++)
            {
                float theta = i * ((float)Math.PI / 2f);
                float fx = (float)Math.Cos(theta) * 2.3f;
                float fz = (float)Math.Sin(theta) * 2.3f;
                prims.Add(CreateBox(i % 2 == 0 ? 0.15f : 1.2f, 1.4f, i % 2 == 0 ? 1.2f : 0.15f, fx, 14.5f, fz, mMetal));
            }

            // 4 Landing legs
            for (int i = 0; i < 4; i++)
            {
                float theta = i * ((float)Math.PI / 2f) + ((float)Math.PI / 4f);
                float lx = (float)Math.Cos(theta) * 2.35f;
                float lz = (float)Math.Sin(theta) * 2.35f;
                prims.Add(CreateBox(0.2f, 5f, 0.2f, lx, -13.5f, lz, mWhite));
            }

            // Engines
            prims.Add(CreateCylinder(0.55f, 0.25f, 1.8f, -15.8f, 16, mEng));
            for (int i = 0; i < 8; i++)
            {
                float theta = i * (2f * (float)Math.PI / 8f);
                float ex = (float)Math.Cos(theta) * 1.15f;
                float ez = (float)Math.Sin(theta) * 1.15f;
                var eng = CreateCylinder(0.42f, 0.20f, 1.6f, -15.8f, 12, mEng);
                for (int v = 0; v < eng.vertices.Count; v++) {
                    eng.vertices[v][0] += ex; eng.vertices[v][2] += ez;
                }
                prims.Add(eng);
            }
            prims.Add(CreateCylinder(0.35f, 0.05f, 0.5f, -16.6f, 12, mGlow));

            m.AddNode("Node_Stage1_Booster", prims);
            ExportGltf(m, Path.Combine(outDir, "etapa1_booster.gltf"));
        }

        // --- STAGE 2 ORBITAL ---
        {
            var m = new Model();
            int mWhite = m.AddMaterial("OrbitalWhite", new float[] { 0.96f, 0.96f, 0.98f, 1f }, 0.1f, 0.25f);
            int mBlack = m.AddMaterial("HeatShieldDark", new float[] { 0.12f, 0.12f, 0.14f, 1f }, 0.7f, 0.3f);
            int mGold  = m.AddMaterial("SatelliteGold", new float[] { 0.95f, 0.78f, 0.25f, 1f }, 0.95f, 0.15f);
            int mEng   = m.AddMaterial("VacEngineBell", new float[] { 0.28f, 0.28f, 0.30f, 1f }, 0.9f, 0.2f, new float[] { 0.15f, 0.06f, 0.02f });
            int mGlow  = m.AddMaterial("VacPlumeGlow", new float[] { 0.3f, 0.7f, 1f, 1f }, 0.1f, 0.8f, new float[] { 0.4f, 0.8f, 1.0f });

            var prims = new List<Primitive>();
            // Vac engine
            prims.Add(CreateCylinder(1.2f, 0.35f, 3.2f, -2.5f, 20, mEng));
            prims.Add(CreateCylinder(0.5f, 0.1f, 0.8f, -3.8f, 12, mGlow));
            // Stage 2 tank
            prims.Add(CreateCylinder(1.85f, 1.85f, 8f, 3f, 24, mWhite));
            // Fairing cylindrical base
            prims.Add(CreateCylinder(1.85f, 1.85f, 4f, 9f, 24, mWhite));
            // Fairing nosecone ogive
            prims.Add(CreateCylinder(1.85f, 0.1f, 6f, 14f, 24, mWhite));
            // Fairing nosecone tip
            prims.Add(CreateBox(0.3f, 0.6f, 0.3f, 0f, 17.2f, 0f, mBlack));
            // Internal satellite
            prims.Add(CreateBox(1.2f, 1.8f, 1.2f, 0f, 9.5f, 0f, mGold));
            prims.Add(CreateBox(3.2f, 0.08f, 0.8f, 0f, 9.5f, 0f, mBlack));
            // RCS Quads
            for (int i = 0; i < 4; i++) {
                float theta = i * ((float)Math.PI / 2f);
                float rx = (float)Math.Cos(theta) * 1.88f;
                float rz = (float)Math.Sin(theta) * 1.88f;
                prims.Add(CreateBox(0.2f, 0.25f, 0.2f, rx, 6.5f, rz, mBlack));
            }

            m.AddNode("Node_Stage2_Orbital", prims);
            ExportGltf(m, Path.Combine(outDir, "etapa2_orbital.gltf"));
        }

        // --- ASSEMBLED ROCKET ---
        {
            var m = new Model();
            int mWhite = m.AddMaterial("RocketWhite", new float[] { 0.95f, 0.95f, 0.97f, 1f }, 0.1f, 0.3f);
            int mDark  = m.AddMaterial("CarbonDark", new float[] { 0.14f, 0.14f, 0.16f, 1f }, 0.65f, 0.35f);
            int mMetal = m.AddMaterial("TitaniumGridFin", new float[] { 0.35f, 0.38f, 0.42f, 1f }, 0.9f, 0.2f);
            int mEng   = m.AddMaterial("EngineMetals", new float[] { 0.20f, 0.20f, 0.22f, 1f }, 0.85f, 0.25f, new float[] { 0.1f, 0.05f, 0.02f });

            // Node 1: Stage 1
            var p1 = new List<Primitive>();
            p1.Add(CreateCylinder(1.85f, 1.85f, 26f, 14f, 24, mWhite));
            p1.Add(CreateCylinder(1.86f, 1.86f, 4f, 29f, 24, mDark));
            p1.Add(CreateCylinder(1.95f, 1.85f, 2f, 0f, 24, mDark));
            for (int i = 0; i < 4; i++) {
                float theta = i * ((float)Math.PI / 2f);
                float fx = (float)Math.Cos(theta) * 2.3f;
                float fz = (float)Math.Sin(theta) * 2.3f;
                p1.Add(CreateBox(i % 2 == 0 ? 0.15f : 1.2f, 1.4f, i % 2 == 0 ? 1.2f : 0.15f, fx, 28.5f, fz, mMetal));
            }
            for (int i = 0; i < 4; i++) {
                float theta = i * ((float)Math.PI / 2f) + ((float)Math.PI / 4f);
                float lx = (float)Math.Cos(theta) * 2.35f;
                float lz = (float)Math.Sin(theta) * 2.35f;
                p1.Add(CreateBox(0.2f, 5f, 0.2f, lx, 0.5f, lz, mWhite));
            }
            p1.Add(CreateCylinder(0.55f, 0.25f, 1.8f, -1.8f, 16, mEng));
            for (int i = 0; i < 8; i++) {
                float theta = i * (2f * (float)Math.PI / 8f);
                float ex = (float)Math.Cos(theta) * 1.15f;
                float ez = (float)Math.Sin(theta) * 1.15f;
                var eng = CreateCylinder(0.42f, 0.20f, 1.6f, -1.8f, 12, mEng);
                for (int v = 0; v < eng.vertices.Count; v++) {
                    eng.vertices[v][0] += ex; eng.vertices[v][2] += ez;
                }
                p1.Add(eng);
            }
            m.AddNode("Node_Etapa1_Booster", p1);

            // Node 2: Stage 2
            var p2 = new List<Primitive>();
            p2.Add(CreateCylinder(1.2f, 0.35f, 3.2f, 29.5f, 20, mEng));
            p2.Add(CreateCylinder(1.85f, 1.85f, 8f, 35f, 24, mWhite));
            p2.Add(CreateCylinder(1.85f, 1.85f, 4f, 41f, 24, mWhite));
            p2.Add(CreateCylinder(1.85f, 0.1f, 6f, 46f, 24, mWhite));
            p2.Add(CreateBox(0.3f, 0.6f, 0.3f, 0f, 49.2f, 0f, mDark));
            m.AddNode("Node_Etapa2_Orbital", p2);

            ExportGltf(m, Path.Combine(outDir, "cohete_completo.gltf"));
        }
    }
}
'@

Add-Type -TypeDefinition $source -Language CSharp
$targetDir = "C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital\src\assets\models"
[RocketGltfGenerator]::GenerateAll($targetDir)
Write-Host "Modelos generados exitosamente en $targetDir"
