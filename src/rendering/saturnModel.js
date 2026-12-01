/**
 * Modelo 3D PBR de alta fidelidad del cohete multietapa para ensamblaje modular en 9 piezas x 3 familias.
 * - Familia A (Clásica · Saturn V): fuselaje blanco/negro con rótulo USA, 5 F-1, aletas delta y torre LES de celosía.
 * - Familia B (Compacta · Metano Explorador): azul/acero oscuro futurista, 3 motores Raptor, hot-staging calado,
 *   tanques COPV, cofia bivalva, 2 alas solares extendidas y cápsula Crew Dragon sin torre de aguja.
 * - Familia C (Pesada · Criogénica SLS/Ares): espuma criogénica ámbar/naranja, 4 RS-68 + 2 propulsores auxiliares SRB
 *   laterales gemelos, cofia Hammerhead, 4 paneles solares en X y torre de escape ojival encapsulada.
 */

export class SaturnRocketModel {
  constructor(scene) {
    this.scene = scene;
    this.parts = [];
    this.rocketRoot = new BABYLON.TransformNode('Root_SaturnRocket', this.scene);

    this.initMaterials();
    this.buildParts();
  }

  createHullTextures() {
    const hullTex = new BABYLON.DynamicTexture('SaturnHullPBRTex', { width: 1024, height: 1024 }, this.scene, true);
    const ctx = hullTex.getContext();
    ctx.fillStyle = '#f2f5f9';
    ctx.fillRect(0, 0, 1024, 1024);

    for (let y = 0; y < 1024; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(182,196,214,0.22)';
      ctx.fillRect(0, y, 1024, 64);
    }
    ctx.strokeStyle = 'rgba(110, 126, 145, 0.52)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 1024; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }
    for (let x = 0; x < 1024; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(92, 108, 128, 0.55)';
    for (let y = 8; y < 1024; y += 64) {
      for (let x = 12; x < 1024; x += 24) {
        ctx.fillRect(x, y, 2, 2);
        ctx.fillRect(x, y + 48, 2, 2);
      }
    }
    hullTex.update();

    // Textura Clásica Etapa 1 (Roll Pattern + USA)
    const stage1Tex = new BABYLON.DynamicTexture('SaturnS1RollTex', { width: 1024, height: 1024 }, this.scene, true);
    const sctx = stage1Tex.getContext();
    sctx.drawImage(hullTex.getContext().canvas, 0, 0);
    sctx.fillStyle = '#141922';
    for (let q = 0; q < 4; q++) {
      const x = q * 256;
      if (q % 2 === 0) {
        sctx.fillRect(x, 0, 256, 290);
        sctx.fillRect(x + 128, 734, 128, 290);
      } else {
        sctx.fillRect(x, 734, 256, 290);
        sctx.fillRect(x, 0, 128, 290);
      }
    }
    for (const cx of [192, 704]) {
      sctx.fillStyle = '#c81e1e';
      sctx.fillRect(cx - 18, 330, 36, 360);
      sctx.save();
      sctx.translate(cx, 510);
      sctx.rotate(-Math.PI / 2);
      sctx.fillStyle = '#ffffff';
      sctx.font = 'bold 34px Consolas, sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText('USA · STEAM-9', 0, 0);
      sctx.restore();
    }
    stage1Tex.update();

    // Textura Familia B: Acero azul metálico + panel térmico de grafito + franjas cian
    const hullTexB = new BABYLON.DynamicTexture('FamilyBHullTex', { width: 1024, height: 1024 }, this.scene, true);
    const b2 = hullTexB.getContext();
    b2.fillStyle = '#38b6df';
    b2.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 64) {
      b2.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,42,74,0.18)';
      b2.fillRect(0, y, 1024, 64);
    }
    b2.fillStyle = '#132033';
    b2.fillRect(380, 0, 260, 1024);
    b2.fillStyle = '#7dd3fc';
    b2.fillRect(0, 96, 1024, 28);
    b2.fillRect(0, 900, 1024, 28);
    b2.strokeStyle = 'rgba(224,242,254,0.38)';
    b2.lineWidth = 2;
    for (let y = 0; y < 1024; y += 64) {
      b2.beginPath(); b2.moveTo(0, y); b2.lineTo(1024, y); b2.stroke();
    }
    hullTexB.update();

    const stage1TexB = new BABYLON.DynamicTexture('FamilyBS1Tex', { width: 1024, height: 1024 }, this.scene, true);
    const bs = stage1TexB.getContext();
    bs.drawImage(hullTexB.getContext().canvas, 0, 0);
    bs.fillStyle = '#0c1626';
    bs.fillRect(0, 0, 1024, 150);
    bs.fillRect(0, 874, 1024, 150);
    bs.save();
    bs.translate(180, 512);
    bs.rotate(-Math.PI / 2);
    bs.fillStyle = '#e0f2fe';
    bs.font = 'bold 34px Consolas, sans-serif';
    bs.textAlign = 'center';
    bs.textBaseline = 'middle';
    bs.fillText('METANO · EXPLORER-B', 0, 0);
    bs.restore();
    stage1TexB.update();

    // Textura Familia C: Espuma criogénica ámbar-naranja (SLS) con nervaduras blancas
    const hullTexC = new BABYLON.DynamicTexture('FamilyCHullTex', { width: 1024, height: 1024 }, this.scene, true);
    const c2 = hullTexC.getContext();
    c2.fillStyle = '#de8535';
    c2.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 48) {
      c2.fillStyle = (y / 48) % 2 === 0 ? 'rgba(255,215,155,0.22)' : 'rgba(138,62,12,0.22)';
      c2.fillRect(0, y, 1024, 48);
    }
    c2.fillStyle = '#f8fafc';
    c2.fillRect(0, 0, 1024, 70);
    c2.fillRect(0, 954, 1024, 70);
    c2.strokeStyle = 'rgba(92,42,8,0.45)';
    c2.lineWidth = 2;
    for (let y = 0; y < 1024; y += 96) {
      c2.beginPath(); c2.moveTo(0, y); c2.lineTo(1024, y); c2.stroke();
    }
    hullTexC.update();

    const stage1TexC = new BABYLON.DynamicTexture('FamilyCS1Tex', { width: 1024, height: 1024 }, this.scene, true);
    const cs = stage1TexC.getContext();
    cs.drawImage(hullTexC.getContext().canvas, 0, 0);
    cs.fillStyle = '#1f2937';
    cs.fillRect(0, 740, 1024, 110);
    cs.save();
    cs.translate(256, 460);
    cs.rotate(-Math.PI / 2);
    cs.fillStyle = '#fff7ed';
    cs.font = 'bold 34px Consolas, sans-serif';
    cs.textAlign = 'center';
    cs.textBaseline = 'middle';
    cs.fillText('HEAVY CRYOGENIC · C', 0, 0);
    cs.restore();
    stage1TexC.update();

    // Textura Solar para paneles B y C
    const solarTex = new BABYLON.DynamicTexture('SolarWingTex', { width: 256, height: 256 }, this.scene, true);
    const st = solarTex.getContext();
    st.fillStyle = '#0b2247';
    st.fillRect(0, 0, 256, 256);
    st.strokeStyle = '#38bdf8';
    st.lineWidth = 2;
    for (let x = 0; x < 256; x += 32) {
      st.beginPath(); st.moveTo(x, 0); st.lineTo(x, 256); st.stroke();
    }
    for (let y = 0; y < 256; y += 16) {
      st.beginPath(); st.moveTo(0, y); st.lineTo(256, y); st.stroke();
    }
    solarTex.update();

    // Mapa normal (bump) para relieves de remaches y costuras
    const bumpTex = new BABYLON.DynamicTexture('SaturnHullBumpTex', { width: 512, height: 512 }, this.scene, true);
    const bctx = bumpTex.getContext();
    bctx.fillStyle = 'rgb(128,128,255)';
    bctx.fillRect(0, 0, 512, 512);
    bctx.strokeStyle = 'rgb(90,90,220)';
    bctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 32) {
      bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(512, y); bctx.stroke();
    }
    for (let x = 0; x < 512; x += 64) {
      bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, 512); bctx.stroke();
    }
    bumpTex.update();

    return { hullTex, stage1Tex, hullTexB, stage1TexB, hullTexC, stage1TexC, solarTex, bumpTex };
  }

  makePBR(name, hex, metallic, roughness, tex = null, bump = null, emissive = null) {
    const mat = new BABYLON.PBRMaterial(name, this.scene);
    mat.albedoColor = BABYLON.Color3.FromHexString(hex);
    if (tex) mat.albedoTexture = tex;
    if (bump) {
      mat.bumpTexture = bump;
      mat.bumpTexture.level = 0.32;
    }
    mat.metallic = metallic;
    mat.roughness = roughness;
    if (emissive) mat.emissiveColor = BABYLON.Color3.FromHexString(emissive);
    Object.defineProperty(mat, 'diffuseColor', {
      get() { return this.albedoColor; },
      set(v) { this.albedoColor = v; },
      configurable: true
    });
    Object.defineProperty(mat, 'diffuseTexture', {
      get() { return this.albedoTexture; },
      set(v) { this.albedoTexture = v; },
      configurable: true
    });
    return mat;
  }

  initMaterials() {
    const tex = this.createHullTextures();
    Object.assign(this, tex);

    this.matWhite = this.makePBR('MatRocketWhite', '#f3f6fa', 0.24, 0.34, tex.hullTex, tex.bumpTex);
    this.matStage1 = this.makePBR('MatRocketS1Hull', '#f3f6fa', 0.24, 0.34, tex.stage1Tex, tex.bumpTex);
    this.matBlack = this.makePBR('MatRocketBlack', '#151a22', 0.35, 0.44, tex.hullTex, tex.bumpTex);
    this.matEngine = this.makePBR('MatEngineNozzles', '#2d333d', 0.90, 0.24, null, tex.bumpTex);
    this.matSilver = this.makePBR('MatSilverModule', '#d6e0ec', 0.88, 0.18, tex.hullTex, tex.bumpTex);
    this.matRedUSA = this.makePBR('MatRedUSA', '#c92a2a', 0.20, 0.38);

    // Materiales exclusivos Familia B (Metano Futurista)
    this.matBPrimary = this.makePBR('MatFamilyBHull', '#67d4f2', 0.52, 0.28, tex.hullTexB, tex.bumpTex);
    this.matBS1 = this.makePBR('MatFamilyBS1', '#67d4f2', 0.52, 0.28, tex.stage1TexB, tex.bumpTex);
    this.matBSlate = this.makePBR('MatFamilyBSlate', '#172234', 0.55, 0.36, null, tex.bumpTex);
    this.matBCyanGlow = new BABYLON.StandardMaterial('MatFamilyBGlow', this.scene);
    this.matBCyanGlow.diffuseColor = new BABYLON.Color3(0.22, 0.85, 1.0);
    this.matBCyanGlow.emissiveColor = new BABYLON.Color3(0.18, 0.82, 1.0);

    // Materiales exclusivos Familia C (Criogénica Pesada)
    this.matCPrimary = this.makePBR('MatFamilyCHull', '#f5b062', 0.16, 0.62, tex.hullTexC, tex.bumpTex);
    this.matCS1 = this.makePBR('MatFamilyCS1', '#f5b062', 0.16, 0.62, tex.stage1TexC, tex.bumpTex);
    this.matCGold = this.makePBR('MatFamilyCGold', '#f5b52e', 0.94, 0.18, null, tex.bumpTex);
    this.matSolar = this.makePBR('MatSolarArrays', '#1e40af', 0.62, 0.22, tex.solarTex, null);

    this.matGlow = new BABYLON.StandardMaterial('MatEngineCore', this.scene);
    this.matGlow.diffuseColor = new BABYLON.Color3(1.0, 0.58, 0.12);
    this.matGlow.emissiveColor = new BABYLON.Color3(1.0, 0.52, 0.08);
  }

  tagFamily(mesh, familyGroup) {
    mesh.metadata = { ...(mesh.metadata || {}), familyGroup };
    mesh.setEnabled(familyGroup === 'A');
    return mesh;
  }

  createBellNozzle(name, throatR, exitR, height, tessellation = 28) {
    const shape = [];
    const steps = 8;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const y = height / 2 - t * height;
      const r = throatR + (exitR - throatR) * (1 - Math.pow(1 - t, 1.65));
      shape.push(new BABYLON.Vector3(r, y, 0));
    }
    return BABYLON.MeshBuilder.CreateLathe(name, {
      shape,
      tessellation,
      sideOrientation: BABYLON.Mesh.DOUBLESIDE
    }, this.scene);
  }

  buildParts() {
    this.buildPart1_BaseAndEngines();
    this.buildPart2_Stage1Tank();
    this.buildPart3_Interstage12();
    this.buildPart4_Stage2();
    this.buildPart5_ConicalAdapter();
    this.buildPart6_Stage3AndIU();
    this.buildPart7_SLAAdapter();
    this.buildPart8_ServiceModule();
    this.buildPart9_CommandModuleAndLES();
  }

  registerPart(id, name, targetY, explodedY, rootNode) {
    rootNode.parent = this.rocketRoot;
    rootNode.position.y = targetY;

    this.parts.push({
      id,
      name,
      targetY,
      explodedY,
      currentY: targetY,
      node: rootNode,
      isSnapped: true,
      origPosition: new BABYLON.Vector3(0, targetY, 0)
    });
  }

  buildPart1_BaseAndEngines() {
    const node = new BABYLON.TransformNode('Part_1_BaseEngines', this.scene);
    const targetY = 2.8;
    const explodedY = 2.8;

    // --- FAMILIA A: Saturn V Clásico (5 F-1 + aletas delta rojas) ---
    const skirt = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1_Skirt', {
      height: 4.5, diameterTop: 6.5, diameterBottom: 7.2, tessellation: 40
    }, this.scene), 'A');
    skirt.parent = node;
    skirt.material = this.matWhite;

    const baseShield = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1_HeatShield', {
      height: 0.45, diameter: 7.1, tessellation: 40
    }, this.scene), 'A');
    baseShield.position.y = -2.15;
    baseShield.parent = node;
    baseShield.material = this.matBlack;

    [[0, 0], [2.15, 0], [-2.15, 0], [0, 2.15], [0, -2.15]].forEach(([ex, ez], idx) => {
      const nozzle = this.tagFamily(this.createBellNozzle(`P1_F1_Nozzle_${idx}`, 0.36, 1.04, 3.2, 24), 'A');
      nozzle.position.set(ex, -2.55, ez);
      nozzle.parent = node;
      nozzle.material = this.matEngine;

      const core = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1_F1_Glow_${idx}`, {
        height: 0.4, diameterTop: 0.55, diameterBottom: 0.85, tessellation: 16
      }, this.scene), 'A');
      core.position.set(ex, -3.7, ez);
      core.parent = node;
      core.material = this.matGlow;
    });

    for (let i = 0; i < 4; i++) {
      const theta = i * (Math.PI / 2.0);
      const cowlHolder = new BABYLON.TransformNode(`P1_FinGroup_${i}`, this.scene);
      cowlHolder.rotation.y = theta;
      cowlHolder.parent = node;

      const cowl = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1_Cowling_${i}`, {
        height: 4.0, diameterTop: 0.9, diameterBottom: 1.9, tessellation: 16
      }, this.scene), 'A');
      cowl.position.set(3.45, -0.3, 0);
      cowl.parent = cowlHolder;
      cowl.material = (i % 2 === 0) ? this.matBlack : this.matWhite;

      const fin = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1_Fin_${i}`, {
        height: 3.4, diameterTop: 0.16, diameterBottom: 2.9, tessellation: 4
      }, this.scene), 'A');
      fin.scaling.z = 0.14;
      fin.position.set(4.55, -0.9, 0);
      fin.parent = cowlHolder;
      fin.material = this.matWhite;

      const finTip = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P1_USA_${i}`, {
        width: 0.65, height: 1.5, depth: 0.24
      }, this.scene), 'A');
      finTip.position.set(5.2, -1.5, 0);
      finTip.parent = cowlHolder;
      finTip.material = this.matRedUSA;
    }

    // --- FAMILIA B: Propulsión Metano (3 motores Raptor + carenado grafito + flaps aerodinámicos inclinados) ---
    const bSkirt = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1B_Skirt', {
      height: 4.5, diameterTop: 6.5, diameterBottom: 6.6, tessellation: 36
    }, this.scene), 'B');
    bSkirt.parent = node;
    bSkirt.material = this.matBSlate;

    const bBand = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1B_Band', {
      height: 1.2, diameter: 6.65, tessellation: 36
    }, this.scene), 'B');
    bBand.position.y = 1.65;
    bBand.parent = node;
    bBand.material = this.matBPrimary;

    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI * 2) / 3;
      const rx = Math.cos(ang) * 1.45;
      const rz = Math.sin(ang) * 1.45;
      const rNoz = this.tagFamily(this.createBellNozzle(`P1B_Raptor_${k}`, 0.34, 0.96, 3.1, 24), 'B');
      rNoz.position.set(rx, -2.55, rz);
      rNoz.parent = node;
      rNoz.material = this.matEngine;

      const rGlow = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1B_Glow_${k}`, {
        height: 0.35, diameterTop: 0.5, diameterBottom: 0.85, tessellation: 16
      }, this.scene), 'B');
      rGlow.position.set(rx, -3.7, rz);
      rGlow.parent = node;
      rGlow.material = this.matBCyanGlow;
    }

    for (let f = 0; f < 4; f++) {
      const ang = f * (Math.PI / 2) + Math.PI / 4;
      const holder = new BABYLON.TransformNode(`P1B_FlapGroup_${f}`, this.scene);
      holder.rotation.y = ang;
      holder.parent = node;

      const flap = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P1B_Flap_${f}`, {
        width: 2.3, height: 4.8, depth: 0.34
      }, this.scene), 'B');
      flap.position.set(4.1, -0.2, 0);
      flap.rotation.z = -0.24;
      flap.parent = holder;
      flap.material = this.matBPrimary;

      const trim = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P1B_FlapEdge_${f}`, {
        width: 0.45, height: 4.8, depth: 0.38
      }, this.scene), 'B');
      trim.position.set(5.1, -0.45, 0);
      trim.rotation.z = -0.24;
      trim.parent = holder;
      trim.material = this.matBSlate;
    }

    // --- FAMILIA C: Base Pesada SLS (4 motores RS-68 + 2 Propulsores Laterales SRB gemelos) ---
    const cSkirt = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1C_Skirt', {
      height: 4.8, diameterTop: 6.5, diameterBottom: 7.4, tessellation: 40
    }, this.scene), 'C');
    cSkirt.parent = node;
    cSkirt.material = this.matWhite;

    const cShield = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P1C_CoreBand', {
      height: 1.4, diameter: 7.25, tessellation: 40
    }, this.scene), 'C');
    cShield.position.y = 1.4;
    cShield.parent = node;
    cShield.material = this.matCPrimary;

    [[1.65, 1.65], [-1.65, 1.65], [1.65, -1.65], [-1.65, -1.65]].forEach(([cx, cz], k) => {
      const cNoz = this.tagFamily(this.createBellNozzle(`P1C_RS68_${k}`, 0.42, 1.15, 3.3, 24), 'C');
      cNoz.position.set(cx, -2.6, cz);
      cNoz.parent = node;
      cNoz.material = this.matEngine;

      const cGlow = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1C_Glow_${k}`, {
        height: 0.4, diameterTop: 0.65, diameterBottom: 0.98, tessellation: 16
      }, this.scene), 'C');
      cGlow.position.set(cx, -3.85, cz);
      cGlow.parent = node;
      cGlow.material = this.matGlow;
    });

    // 2 grandes propulsores laterales auxiliares (SRBs) pegados al bloque base C
    for (const side of [-1, 1]) {
      const xPos = side * 4.7;
      const srbBody = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1C_SRB_${side}`, {
        height: 8.6, diameter: 2.35, tessellation: 28
      }, this.scene), 'C');
      srbBody.position.set(xPos, 2.0, 0);
      srbBody.parent = node;
      srbBody.material = this.matWhite;

      const srbBand = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1C_SRB_Band_${side}`, {
        height: 0.85, diameter: 2.42, tessellation: 28
      }, this.scene), 'C');
      srbBand.position.set(xPos, -0.6, 0);
      srbBand.parent = node;
      srbBand.material = this.matRedUSA;

      const srbNose = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P1C_SRB_Cone_${side}`, {
        height: 2.6, diameterBottom: 2.35, diameterTop: 0.15, tessellation: 28
      }, this.scene), 'C');
      srbNose.position.set(xPos, 7.6, 0);
      srbNose.parent = node;
      srbNose.material = this.matCPrimary;

      const srbNoz = this.tagFamily(this.createBellNozzle(`P1C_SRB_Noz_${side}`, 0.4, 1.05, 1.9, 20), 'C');
      srbNoz.position.set(xPos, -3.1, 0);
      srbNoz.parent = node;
      srbNoz.material = this.matEngine;

      const strut = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P1C_SRB_Strut_${side}`, {
        width: 2.1, height: 1.0, depth: 0.7
      }, this.scene), 'C');
      strut.position.set(side * 3.55, 0.2, 0);
      strut.parent = node;
      strut.material = this.matSilver;
    }

    this.registerPart('part_base_s1', 'Base de Propulsión S-IC', targetY, explodedY, node);
  }

  buildPart2_Stage1Tank() {
    const node = new BABYLON.TransformNode('Part_2_Stage1Tank', this.scene);
    const targetY = 16.3;
    const explodedY = 24.5;
    const height = 22.5;

    // --- FAMILIA A ---
    const tankA = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P2_Cylinder', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'A');
    tankA.parent = node;
    tankA.material = this.matStage1;

    for (const ry of [-10.8, 0.2, 10.8]) {
      const stiffener = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P2_Ring_${ry}`, {
        height: 0.35, diameter: 6.58, tessellation: 44
      }, this.scene), 'A');
      stiffener.position.y = ry;
      stiffener.parent = node;
      stiffener.material = this.matSilver;
    }
    for (let r = 0; r < 2; r++) {
      const tunnel = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P2_CableTunnel_${r}`, {
        width: 0.32, height: height - 0.8, depth: 0.42
      }, this.scene), 'A');
      tunnel.position.set(r === 0 ? 3.26 : -3.26, 0, 0);
      tunnel.parent = node;
      tunnel.material = this.matWhite;
    }

    // --- FAMILIA B: Cilindro Metano azul + lomo escudo térmico oscuro + canards superiores ---
    const tankB = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P2B_Body', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'B');
    tankB.parent = node;
    tankB.material = this.matBS1;

    const spineB = this.tagFamily(BABYLON.MeshBuilder.CreateBox('P2B_ThermalSpine', {
      width: 0.55, height: height - 1.2, depth: 1.5
    }, this.scene), 'B');
    spineB.position.set(0, 0, 3.15);
    spineB.parent = node;
    spineB.material = this.matBSlate;

    for (const side of [-1, 1]) {
      const canard = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P2B_Canard_${side}`, {
        width: 1.7, height: 2.2, depth: 0.26
      }, this.scene), 'B');
      canard.position.set(side * 3.85, 8.8, 0);
      canard.rotation.z = side * 0.28;
      canard.parent = node;
      canard.material = this.matBSlate;
    }

    // --- FAMILIA C: Tanque naranja criogénico pesado con tuberías externas LOX ---
    const tankC = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P2C_Body', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'C');
    tankC.parent = node;
    tankC.material = this.matCS1;

    for (const ry of [-10.6, -3.5, 3.5, 10.6]) {
      const truss = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P2C_WhiteRing_${ry}`, {
        height: 0.72, diameter: 6.68, tessellation: 44
      }, this.scene), 'C');
      truss.position.y = ry;
      truss.parent = node;
      truss.material = this.matWhite;
    }
    for (const side of [-1, 1]) {
      const pipe = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P2C_Feedline_${side}`, {
        height: height - 1.0, diameter: 0.55, tessellation: 16
      }, this.scene), 'C');
      pipe.position.set(side * 3.45, 0, 0);
      pipe.parent = node;
      pipe.material = this.matCGold;
    }

    this.registerPart('part_tank_s1', 'Fuselaje Principal S-IC', targetY, explodedY, node);
  }

  buildPart3_Interstage12() {
    const node = new BABYLON.TransformNode('Part_3_Interstage12', this.scene);
    const targetY = 29.65;
    const explodedY = 46.0;
    const height = 4.2;

    // --- FAMILIA A ---
    const ring = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P3_Ring', {
      height, diameter: 6.56, tessellation: 44
    }, this.scene), 'A');
    ring.parent = node;
    ring.material = this.matBlack;

    const whiteRim = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P3_WhiteRim', {
      height: 1.15, diameter: 6.58, tessellation: 44
    }, this.scene), 'A');
    whiteRim.position.y = 1.45;
    whiteRim.parent = node;
    whiteRim.material = this.matWhite;

    for (let u = 0; u < 4; u++) {
      const theta = u * (Math.PI / 2.0) + (Math.PI / 4.0);
      const ullage = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P3_Ullage_${u}`, {
        height: 1.5, diameterTop: 0.34, diameterBottom: 0.46, tessellation: 12
      }, this.scene), 'A');
      ullage.position.set(Math.cos(theta) * 3.36, 0, Math.sin(theta) * 3.36);
      ullage.rotation.y = -theta;
      ullage.parent = node;
      ullage.material = this.matSilver;
    }

    // --- FAMILIA B: Celosía Hot-Staging abierta con puntales de titanio ---
    const bBot = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P3B_BotRing', {
      height: 0.75, diameter: 6.55, tessellation: 40
    }, this.scene), 'B');
    bBot.position.y = -1.72;
    bBot.parent = node;
    bBot.material = this.matBSlate;

    const bTop = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P3B_TopRing', {
      height: 0.75, diameter: 6.55, tessellation: 40
    }, this.scene), 'B');
    bTop.position.y = 1.72;
    bTop.parent = node;
    bTop.material = this.matBPrimary;

    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI * 2) / 8;
      const strut = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P3B_Strut_${k}`, {
        height: 3.1, diameter: 0.28, tessellation: 10
      }, this.scene), 'B');
      strut.position.set(Math.cos(ang) * 3.1, 0, Math.sin(ang) * 3.1);
      strut.parent = node;
      strut.material = this.matSilver;
    }

    // --- FAMILIA C: Anillo pesado reforzado con 6 nervaduras y motores de separación gruesos ---
    const cCore = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P3C_Body', {
      height, diameter: 6.62, tessellation: 40
    }, this.scene), 'C');
    cCore.parent = node;
    cCore.material = this.matCPrimary;

    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI * 2) / 6;
      const rib = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P3C_Rib_${k}`, {
        width: 0.55, height: 4.1, depth: 0.55
      }, this.scene), 'C');
      rib.position.set(Math.cos(ang) * 3.45, 0, Math.sin(ang) * 3.45);
      rib.rotation.y = -ang;
      rib.parent = node;
      rib.material = this.matWhite;
    }

    this.registerPart('part_interstage_12', 'Anillo Inter-etapas 1-2', targetY, explodedY, node);
  }

  buildPart4_Stage2() {
    const node = new BABYLON.TransformNode('Part_4_Stage2', this.scene);
    const targetY = 39.25;
    const explodedY = 64.0;
    const height = 15.0;

    // --- FAMILIA A ---
    const s2Body = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P4_Body', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'A');
    s2Body.parent = node;
    s2Body.material = this.matWhite;

    [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].forEach(([jx, jz], idx) => {
      const j2 = this.tagFamily(this.createBellNozzle(`P4_J2_${idx}`, 0.24, 0.72, 2.3, 20), 'A');
      j2.position.set(jx, -height / 2.0 - 0.65, jz);
      j2.parent = node;
      j2.material = this.matEngine;
    });

    const band = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P4_TopBand', {
      height: 1.9, diameter: 6.54, tessellation: 44
    }, this.scene), 'A');
    band.position.y = height / 2.0 - 1.6;
    band.parent = node;
    band.material = this.matBlack;

    // --- FAMILIA B: Etapa Metano azul con esferas COPV visibles y 3 motores ---
    const s2B = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P4B_Body', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'B');
    s2B.parent = node;
    s2B.material = this.matBPrimary;

    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI * 2) / 3;
      const bVac = this.tagFamily(this.createBellNozzle(`P4B_RaptorVac_${k}`, 0.28, 0.85, 2.5, 22), 'B');
      bVac.position.set(Math.cos(ang) * 1.45, -height / 2.0 - 0.75, Math.sin(ang) * 1.45);
      bVac.parent = node;
      bVac.material = this.matEngine;
    }
    for (let c = 0; c < 4; c++) {
      const ang = c * (Math.PI / 2) + Math.PI / 4;
      const copv = this.tagFamily(BABYLON.MeshBuilder.CreateSphere(`P4B_COPV_${c}`, {
        diameter: 1.25, segments: 14
      }, this.scene), 'B');
      copv.position.set(Math.cos(ang) * 3.3, -height / 2.0 + 1.5, Math.sin(ang) * 3.3);
      copv.parent = node;
      copv.material = this.matSilver;
    }

    // --- FAMILIA C: Etapa Pesada naranja con 4 grandes J-2X y nervaduras blancas ---
    const s2C = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P4C_Body', {
      height, diameter: 6.5, tessellation: 44
    }, this.scene), 'C');
    s2C.parent = node;
    s2C.material = this.matCPrimary;

    [[1.35, 1.35], [-1.35, 1.35], [1.35, -1.35], [-1.35, -1.35]].forEach(([cx, cz], k) => {
      const cNoz = this.tagFamily(this.createBellNozzle(`P4C_J2X_${k}`, 0.28, 0.88, 2.6, 22), 'C');
      cNoz.position.set(cx, -height / 2.0 - 0.8, cz);
      cNoz.parent = node;
      cNoz.material = this.matEngine;
    });
    for (let r = 0; r < 4; r++) {
      const ang = r * (Math.PI / 2);
      const stringer = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P4C_Longeron_${r}`, {
        width: 0.42, height: height - 0.6, depth: 0.42
      }, this.scene), 'C');
      stringer.position.set(Math.cos(ang) * 3.32, 0, Math.sin(ang) * 3.32);
      stringer.parent = node;
      stringer.material = this.matWhite;
    }

    this.registerPart('part_stage_2', 'Etapa 2 (S-II)', targetY, explodedY, node);
  }

  buildPart5_ConicalAdapter() {
    const node = new BABYLON.TransformNode('Part_5_ConicalAdapter', this.scene);
    const targetY = 49.15;
    const explodedY = 82.0;
    const height = 4.8;

    // --- FAMILIA A ---
    const cone = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5_Cone', {
      height, diameterBottom: 6.5, diameterTop: 4.2, tessellation: 44
    }, this.scene), 'A');
    cone.parent = node;
    cone.material = this.matWhite;

    const ventRing = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5_VentRing', {
      height: 0.75, diameterBottom: 6.46, diameterTop: 6.1, tessellation: 44
    }, this.scene), 'A');
    ventRing.position.y = -height / 2.0 + 0.5;
    ventRing.parent = node;
    ventRing.material = this.matBlack;

    // --- FAMILIA B: Hombro ojival curvado cian/grafito ---
    const bLower = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5B_Base', {
      height: 2.4, diameterBottom: 6.5, diameterTop: 5.7, tessellation: 44
    }, this.scene), 'B');
    bLower.position.y = -1.2;
    bLower.parent = node;
    bLower.material = this.matBSlate;

    const bUpper = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5B_Upper', {
      height: 2.4, diameterBottom: 5.7, diameterTop: 4.2, tessellation: 44
    }, this.scene), 'B');
    bUpper.position.y = 1.2;
    bUpper.parent = node;
    bUpper.material = this.matBPrimary;

    const bNeon = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5B_Ring', {
      height: 0.3, diameter: 5.8, tessellation: 40
    }, this.scene), 'B');
    bNeon.position.y = 0;
    bNeon.parent = node;
    bNeon.material = this.matBCyanGlow;

    // --- FAMILIA C: Adaptador escalonado industrial pesado ---
    const cFlange = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5C_Flange', {
      height: 1.5, diameter: 6.6, tessellation: 40
    }, this.scene), 'C');
    cFlange.position.y = -1.65;
    cFlange.parent = node;
    cFlange.material = this.matWhite;

    const cCone = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P5C_Cone', {
      height: 3.3, diameterBottom: 6.1, diameterTop: 4.3, tessellation: 40
    }, this.scene), 'C');
    cCone.position.y = 0.75;
    cCone.parent = node;
    cCone.material = this.matCPrimary;

    this.registerPart('part_conical_adapter', 'Adaptador de Transición 2-3', targetY, explodedY, node);
  }

  buildPart6_Stage3AndIU() {
    const node = new BABYLON.TransformNode('Part_6_Stage3AndIU', this.scene);
    const targetY = 56.45;
    const explodedY = 98.0;
    const height = 9.8;

    // --- FAMILIA A ---
    const s4b = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P6_S4B_Body', {
      height, diameter: 4.2, tessellation: 40
    }, this.scene), 'A');
    s4b.parent = node;
    s4b.material = this.matWhite;

    const j2Vac = this.tagFamily(this.createBellNozzle('P6_J2_Vac', 0.28, 0.92, 2.5, 24), 'A');
    j2Vac.position.y = -height / 2.0 - 0.7;
    j2Vac.parent = node;
    j2Vac.material = this.matEngine;

    const iuRing = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P6_IU_Ring', {
      height: 1.05, diameter: 4.24, tessellation: 40
    }, this.scene), 'A');
    iuRing.position.y = height / 2.0 - 0.52;
    iuRing.parent = node;
    iuRing.material = this.matBlack;

    // --- FAMILIA B ---
    const bBody = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P6B_Body', {
      height, diameter: 4.2, tessellation: 40
    }, this.scene), 'B');
    bBody.parent = node;
    bBody.material = this.matBPrimary;

    const bBell = this.tagFamily(this.createBellNozzle('P6B_Nozzle', 0.25, 0.85, 2.4, 24), 'B');
    bBell.position.y = -height / 2.0 - 0.7;
    bBell.parent = node;
    bBell.material = this.matEngine;

    for (let p = 0; p < 4; p++) {
      const ang = p * (Math.PI / 2);
      const pod = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P6B_Pod_${p}`, {
        width: 0.45, height: 1.6, depth: 0.55
      }, this.scene), 'B');
      pod.position.set(Math.cos(ang) * 2.2, 2.5, Math.sin(ang) * 2.2);
      pod.rotation.y = -ang;
      pod.parent = node;
      pod.material = this.matBSlate;
    }

    // --- FAMILIA C: Tanques auxiliares de helio externos sobre etapa EDS naranja ---
    const cBody = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P6C_Body', {
      height, diameter: 4.25, tessellation: 40
    }, this.scene), 'C');
    cBody.parent = node;
    cBody.material = this.matCPrimary;

    const cBell = this.tagFamily(this.createBellNozzle('P6C_Nozzle', 0.34, 1.08, 2.7, 24), 'C');
    cBell.position.y = -height / 2.0 - 0.8;
    cBell.parent = node;
    cBell.material = this.matEngine;

    for (const side of [-1, 1]) {
      const aux = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P6C_Aux_${side}`, {
        height: 7.4, diameter: 0.88, tessellation: 18
      }, this.scene), 'C');
      aux.position.set(side * 2.42, 0, 0);
      aux.parent = node;
      aux.material = this.matWhite;
    }

    this.registerPart('part_stage_3', 'Etapa 3 Orbital', targetY, explodedY, node);
  }

  buildPart7_SLAAdapter() {
    const node = new BABYLON.TransformNode('Part_7_SLAAdapter', this.scene);
    const targetY = 64.55;
    const explodedY = 114.0;
    const height = 6.4;

    // --- FAMILIA A ---
    const sla = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7_SLA_Cone', {
      height, diameterBottom: 4.2, diameterTop: 3.9, tessellation: 40
    }, this.scene), 'A');
    sla.parent = node;
    sla.material = this.matWhite;

    const slaRim = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7_SLA_Rim', {
      height: 0.35, diameter: 3.94, tessellation: 40
    }, this.scene), 'A');
    slaRim.position.y = height / 2.0 - 0.2;
    slaRim.parent = node;
    slaRim.material = this.matBlack;

    // --- FAMILIA B: Cofia bivalva abombada con costura vertical ---
    const bLower = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7B_Lower', {
      height: 3.2, diameterBottom: 4.2, diameterTop: 4.9, tessellation: 36
    }, this.scene), 'B');
    bLower.position.y = -1.6;
    bLower.parent = node;
    bLower.material = this.matBPrimary;

    const bUpper = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7B_Upper', {
      height: 3.2, diameterBottom: 4.9, diameterTop: 3.9, tessellation: 36
    }, this.scene), 'B');
    bUpper.position.y = 1.6;
    bUpper.parent = node;
    bUpper.material = this.matBPrimary;

    const seam = this.tagFamily(BABYLON.MeshBuilder.CreateBox('P7B_ClamSeam', {
      width: 0.22, height: height - 0.2, depth: 5.0
    }, this.scene), 'B');
    seam.parent = node;
    seam.material = this.matBSlate;

    // --- FAMILIA C: Cofia Hammerhead extra-ancha ---
    const cFlared = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7C_Flare', {
      height: 2.2, diameterBottom: 4.25, diameterTop: 5.3, tessellation: 40
    }, this.scene), 'C');
    cFlared.position.y = -2.1;
    cFlared.parent = node;
    cFlared.material = this.matWhite;

    const cBody = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P7C_Hammer', {
      height: 4.2, diameterBottom: 5.3, diameterTop: 4.1, tessellation: 40
    }, this.scene), 'C');
    cBody.position.y = 1.1;
    cBody.parent = node;
    cBody.material = this.matCPrimary;

    this.registerPart('part_sla_adapter', 'Cofia / Adaptador de Carga', targetY, explodedY, node);
  }

  buildPart8_ServiceModule() {
    const node = new BABYLON.TransformNode('Part_8_ServiceModule', this.scene);
    const targetY = 70.05;
    const explodedY = 128.0;
    const height = 4.6;

    // --- FAMILIA A ---
    const smBody = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8_SM_Body', {
      height, diameter: 3.9, tessellation: 40
    }, this.scene), 'A');
    smBody.parent = node;
    smBody.material = this.matSilver;

    const radBand = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8_RadBand', {
      height: 1.1, diameter: 3.94, tessellation: 40
    }, this.scene), 'A');
    radBand.position.y = 0.8;
    radBand.parent = node;
    radBand.material = this.matWhite;

    const spsNozzle = this.tagFamily(this.createBellNozzle('P8_SPS_Nozzle', 0.24, 0.78, 2.2, 24), 'A');
    spsNozzle.position.y = -height / 2.0 - 0.7;
    spsNozzle.parent = node;
    spsNozzle.material = this.matEngine;

    for (let q = 0; q < 4; q++) {
      const theta = q * (Math.PI / 2.0);
      const rcs = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P8_RCS_${q}`, {
        width: 0.34, height: 0.42, depth: 0.34
      }, this.scene), 'A');
      rcs.position.set(Math.cos(theta) * 2.02, 0.6, Math.sin(theta) * 2.02);
      rcs.rotation.y = -theta;
      rcs.parent = node;
      rcs.material = this.matEngine;
    }

    // --- FAMILIA B: Bus compacto con 2 ALAS SOLARES horizontales gigantes + antena dorada ---
    const smB = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8B_Body', {
      height, diameter: 3.85, tessellation: 36
    }, this.scene), 'B');
    smB.parent = node;
    smB.material = this.matBPrimary;

    for (const side of [-1, 1]) {
      const wing = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P8B_Wing_${side}`, {
        width: 4.8, height: 0.14, depth: 1.85
      }, this.scene), 'B');
      wing.position.set(side * 4.3, 0.3, 0);
      wing.parent = node;
      wing.material = this.matSolar;

      const arm = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P8B_Arm_${side}`, {
        height: 1.4, diameter: 0.25, tessellation: 10
      }, this.scene), 'B');
      arm.rotation.z = Math.PI / 2;
      arm.position.set(side * 2.1, 0.3, 0);
      arm.parent = node;
      arm.material = this.matSilver;
    }

    const dishB = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8B_Dish', {
      height: 0.35, diameterTop: 1.5, diameterBottom: 0.3, tessellation: 20
    }, this.scene), 'B');
    dishB.rotation.x = Math.PI / 2;
    dishB.position.set(0, 0.4, 2.25);
    dishB.parent = node;
    dishB.material = this.matCGold;

    // --- FAMILIA C: Módulo Orion Pesado con 4 paneles solares en X ---
    const smC = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8C_Body', {
      height, diameter: 4.1, tessellation: 36
    }, this.scene), 'C');
    smC.parent = node;
    smC.material = this.matCGold;

    const cBand = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P8C_Band', {
      height: 1.6, diameter: 4.16, tessellation: 36
    }, this.scene), 'C');
    cBand.position.y = 1.2;
    cBand.parent = node;
    cBand.material = this.matWhite;

    for (let k = 0; k < 4; k++) {
      const ang = k * (Math.PI / 2) + Math.PI / 4;
      const wHolder = new BABYLON.TransformNode(`P8C_WingGrp_${k}`, this.scene);
      wHolder.rotation.y = ang;
      wHolder.parent = node;

      const solar = this.tagFamily(BABYLON.MeshBuilder.CreateBox(`P8C_XWing_${k}`, {
        width: 4.6, height: 0.14, depth: 1.5
      }, this.scene), 'C');
      solar.position.set(4.3, 0.2, 0);
      solar.rotation.z = 0.22;
      solar.parent = wHolder;
      solar.material = this.matSolar;
    }

    const spsC = this.tagFamily(this.createBellNozzle('P8C_SPS', 0.28, 0.92, 2.4, 24), 'C');
    spsC.position.y = -height / 2.0 - 0.75;
    spsC.parent = node;
    spsC.material = this.matEngine;

    this.registerPart('part_service_module', 'Módulo de Servicio (SM)', targetY, explodedY, node);
  }

  buildPart9_CommandModuleAndLES() {
    const node = new BABYLON.TransformNode('Part_9_CommandModuleAndLES', this.scene);
    const targetY = 77.05;
    const explodedY = 144.0;

    // --- FAMILIA A: Cápsula Apolo + Torre LES de celosía abierta y aguja ---
    const cm = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9_CommandModule', {
      height: 3.2, diameterBottom: 3.9, diameterTop: 1.15, tessellation: 40
    }, this.scene), 'A');
    cm.position.y = -3.2;
    cm.parent = node;
    cm.material = this.matSilver;

    const heatShield = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9_HeatShield', {
      height: 0.32, diameter: 3.94, tessellation: 40
    }, this.scene), 'A');
    heatShield.position.y = -4.7;
    heatShield.parent = node;
    heatShield.material = this.matBlack;

    const bpcCover = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9_BPC_Cover', {
      height: 1.8, diameterBottom: 1.25, diameterTop: 0.85, tessellation: 32
    }, this.scene), 'A');
    bpcCover.position.y = -0.9;
    bpcCover.parent = node;
    bpcCover.material = this.matWhite;

    for (let l = 0; l < 4; l++) {
      const theta = l * (Math.PI / 2.0);
      const leg = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P9_LES_Leg_${l}`, {
        height: 6.4, diameter: 0.13, tessellation: 12
      }, this.scene), 'A');
      leg.position.set(Math.cos(theta) * 0.44, 2.8, Math.sin(theta) * 0.44);
      leg.parent = node;
      leg.material = this.matWhite;
    }

    const lesMotor = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9_LES_Motor', {
      height: 3.4, diameter: 0.75, tessellation: 24
    }, this.scene), 'A');
    lesMotor.position.y = 6.7;
    lesMotor.parent = node;
    lesMotor.material = this.matWhite;

    for (let t = 0; t < 4; t++) {
      const theta = t * (Math.PI / 2.0);
      const noz = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P9_LES_Noz_${t}`, {
        height: 0.8, diameterTop: 0.15, diameterBottom: 0.35, tessellation: 14
      }, this.scene), 'A');
      noz.position.set(Math.cos(theta) * 0.46, 5.3, Math.sin(theta) * 0.46);
      noz.rotation.y = -theta;
      noz.rotation.z = Math.PI / 5;
      noz.parent = node;
      noz.material = this.matEngine;
    }

    const needle = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9_LES_Needle', {
      height: 3.8, diameterBottom: 0.45, diameterTop: 0.05, tessellation: 20
    }, this.scene), 'A');
    needle.position.y = 9.7;
    needle.parent = node;
    needle.material = this.matWhite;

    // --- FAMILIA B: Cápsula moderna estilo Crew Dragon con vainas SuperDraco (SIN aguja alta) ---
    const dragonBase = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9B_Dragon', {
      height: 4.5, diameterBottom: 3.9, diameterTop: 2.3, tessellation: 40
    }, this.scene), 'B');
    dragonBase.position.y = -2.5;
    dragonBase.parent = node;
    dragonBase.material = this.matBPrimary;

    const dragonCap = this.tagFamily(BABYLON.MeshBuilder.CreateSphere('P9B_NoseCap', {
      diameter: 2.35, segments: 24
    }, this.scene), 'B');
    dragonCap.position.y = -0.3;
    dragonCap.scaling.y = 0.8;
    dragonCap.parent = node;
    dragonCap.material = this.matBSlate;

    const dragonShield = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9B_Shield', {
      height: 0.4, diameter: 4.0, tessellation: 40
    }, this.scene), 'B');
    dragonShield.position.y = -4.65;
    dragonShield.parent = node;
    dragonShield.material = this.matBSlate;

    for (let k = 0; k < 4; k++) {
      const ang = k * (Math.PI / 2);
      const pod = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder(`P9B_SuperDraco_${k}`, {
        height: 2.3, diameterTop: 0.42, diameterBottom: 0.85, tessellation: 14
      }, this.scene), 'B');
      pod.position.set(Math.cos(ang) * 1.95, -3.4, Math.sin(ang) * 1.95);
      pod.rotation.z = -Math.cos(ang) * 0.22;
      pod.rotation.x = Math.sin(ang) * 0.22;
      pod.parent = node;
      pod.material = this.matWhite;
    }

    // --- FAMILIA C: Cápsula Orion ancha + Torre de Escape aerodinámica ENCAPSULADA (cono blanco ojival) ---
    const orionCM = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9C_Orion', {
      height: 3.4, diameterBottom: 4.15, diameterTop: 1.9, tessellation: 40
    }, this.scene), 'C');
    orionCM.position.y = -3.1;
    orionCM.parent = node;
    orionCM.material = this.matCPrimary;

    const orionShield = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9C_Shield', {
      height: 0.45, diameter: 4.2, tessellation: 40
    }, this.scene), 'C');
    orionShield.position.y = -4.65;
    orionShield.parent = node;
    orionShield.material = this.matBlack;

    const lasShroud = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9C_LAS_Shroud', {
      height: 7.4, diameterBottom: 2.2, diameterTop: 0.25, tessellation: 32
    }, this.scene), 'C');
    lasShroud.position.y = 2.2;
    lasShroud.parent = node;
    lasShroud.material = this.matWhite;

    const lasTip = this.tagFamily(BABYLON.MeshBuilder.CreateCylinder('P9C_LAS_Tip', {
      height: 2.2, diameterBottom: 0.45, diameterTop: 0.08, tessellation: 20
    }, this.scene), 'C');
    lasTip.position.y = 6.9;
    lasTip.parent = node;
    lasTip.material = this.matCPrimary;

    this.registerPart('part_command_les', 'Cápsula y Escape', targetY, explodedY, node);
  }

  applyVariant(index, variant) {
    const part = this.parts[index];
    part.variant = variant.family;
    part.node.scaling.x = variant.scale;
    part.node.scaling.z = variant.scale;
    part.node.getChildMeshes().forEach((mesh) => {
      if (mesh.metadata?.familyGroup) {
        mesh.setEnabled(mesh.metadata.familyGroup === variant.family);
        return;
      }
      if (!mesh.metadata?.originalMaterial) {
        mesh.metadata = { ...mesh.metadata, originalMaterial: mesh.material };
      }
      const original = mesh.metadata.originalMaterial;
      mesh.material = original;
      if ((original === this.matWhite || original === this.matStage1) && variant.family !== 'A') {
        this.variantMaterials ??= {};
        const key = `${variant.family}_${original === this.matStage1 ? 'S1' : 'W'}`;
        if (!this.variantMaterials[key]) {
          const material = original.clone(`Family_${key}`);
          if (original.albedoTexture && material.albedoTexture !== original.albedoTexture) {
            material.albedoTexture?.dispose?.();
            material.albedoTexture = original.albedoTexture;
          }
          if (original.bumpTexture && material.bumpTexture !== original.bumpTexture) {
            material.bumpTexture?.dispose?.();
            material.bumpTexture = original.bumpTexture;
          }
          if (material.albedoColor && typeof BABYLON !== 'undefined') {
            material.albedoColor = BABYLON.Color3.FromHexString(variant.color);
          }
          if (material.diffuseColor && typeof BABYLON !== 'undefined') {
            material.diffuseColor = BABYLON.Color3.FromHexString(variant.color);
          }
          if (material.albedoColor && !Object.getOwnPropertyDescriptor(material, 'diffuseColor')) {
            Object.defineProperty(material, 'diffuseColor', {
              get() { return this.albedoColor; },
              set(v) { this.albedoColor = v; },
              configurable: true
            });
          }
          this.variantMaterials[key] = material;
        }
        mesh.material = this.variantMaterials[key];
      }
      const engine = mesh.name.match(/^P1_F1_(?:Nozzle|Glow)_(\d+)$/) || mesh.name.match(/^P4_J2_(\d+)$/);
      if (engine && variant.engines) {
        const number = Number(engine[1]);
        mesh.setEnabled(variant.engines === 4 ? number > 0 : number < variant.engines);
      }
    });
  }

  setExplosionProgress(progress01) {
    this.parts.forEach((part) => {
      const newY = part.targetY + (part.explodedY - part.targetY) * progress01;
      part.node.position.y = newY;
      part.currentY = newY;
      part.isSnapped = Math.abs(newY - part.targetY) < 0.01;
    });
  }

  disassembleForManualAssembly() {
    this.parts.forEach((part, idx) => {
      if (idx === 0) {
        part.node.position.y = part.targetY;
        part.currentY = part.targetY;
        part.isSnapped = true;
      } else {
        const offset = (part.explodedY - part.targetY) * 1.1 + (idx * 3.5);
        part.node.position.y = part.targetY + offset;
        part.currentY = part.node.position.y;
        part.isSnapped = false;
      }
    });
  }

  assembleAllInstantly() {
    this.parts.forEach((part) => {
      part.node.position.set(0, part.targetY, 0);
      part.currentY = part.targetY;
      part.isSnapped = true;
    });
  }

  getAssembledCount() {
    return this.parts.filter((p) => p.isSnapped).length;
  }
}
