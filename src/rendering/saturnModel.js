/**
 * Modelo 3D de alta fidelidad del cohete multietapa (Saturn V / Apolo)
 * Construcción modular en 9 piezas desacoplables para ensamble interactivo por arrastre.
 * Réplica visual exacta de la imagen de referencia: pintura blanca/negra, marcas USA,
 * toberas F-1, aletas, adaptador cónico, módulo de mando y torre de escape (LES).
 * Proyecto: Simulación y Ensamblaje 3D de Cohete Orbital (Equipo 9)
 */

export class SaturnRocketModel {
  constructor(scene) {
    this.scene = scene;
    this.parts = [];
    this.rocketRoot = new BABYLON.TransformNode("Root_SaturnRocket", this.scene);

    this.initMaterials();
    this.buildParts();
  }

  initMaterials() {
    // 1. Blanco puro aeroespacial con reflejo suave
    this.matWhite = new BABYLON.StandardMaterial("MatRocketWhite", this.scene);
    this.matWhite.diffuseColor = new BABYLON.Color3(0.96, 0.96, 0.98);
    this.matWhite.specularColor = new BABYLON.Color3(0.35, 0.35, 0.35);

    // 2. Negro mate para patrones de giro (Roll patterns y anillos)
    this.matBlack = new BABYLON.StandardMaterial("MatRocketBlack", this.scene);
    this.matBlack.diffuseColor = new BABYLON.Color3(0.1, 0.1, 0.12);
    this.matBlack.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);

    // 3. Metal titanio / niobio para toberas de motor F-1 y J-2
    this.matEngine = new BABYLON.StandardMaterial("MatEngineNozzles", this.scene);
    this.matEngine.diffuseColor = new BABYLON.Color3(0.25, 0.26, 0.28);
    this.matEngine.specularColor = new BABYLON.Color3(0.8, 0.8, 0.85);

    // 4. Metal pulido brillante (Módulo de Servicio y escudo térmico)
    this.matSilver = new BABYLON.StandardMaterial("MatSilverModule", this.scene);
    this.matSilver.diffuseColor = new BABYLON.Color3(0.85, 0.88, 0.92);
    this.matSilver.specularColor = new BABYLON.Color3(0.9, 0.95, 1.0);

    // 5. Rojo insignia para rótulos y marcas
    this.matRedUSA = new BABYLON.StandardMaterial("MatRedUSA", this.scene);
    this.matRedUSA.diffuseColor = new BABYLON.Color3(0.85, 0.1, 0.1);

    // 6. Resplandor interior de toberas
    this.matGlow = new BABYLON.StandardMaterial("MatEngineCore", this.scene);
    this.matGlow.diffuseColor = new BABYLON.Color3(1.0, 0.6, 0.1);
    this.matGlow.emissiveColor = new BABYLON.Color3(1.0, 0.6, 0.1);
  }

  buildParts() {
    // Definición de las 9 piezas en orden de abajo hacia arriba (como en la imagen):
    // 1. Base S-IC (5 toberas F-1, 4 aletas y carenados)
    // 2. Fuselaje Etapa 1 (S-IC) con marcas USA y roll patterns
    // 3. Anillo Inter-etapas 1-2 (corrugado negro/blanco)
    // 4. Etapa 2 (S-II) con toberas J-2 y tanque
    // 5. Adaptador Cónico de Transición 2-3
    // 6. Etapa 3 (S-IVB) y Anillo de Instrumentación (IU)
    // 7. Adaptador de Carga / Paneles SLA
    // 8. Módulo de Servicio (SM) con tobera SPS
    // 9. Módulo de Mando (CM) y Torre de Escape (LES)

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
      id: id,
      name: name,
      targetY: targetY,
      explodedY: explodedY,
      currentY: targetY,
      node: rootNode,
      isSnapped: true,
      origPosition: new BABYLON.Vector3(0, targetY, 0)
    });
  }

  // --- PIEZA 1: BASE DE ETAPA 1 (5 TOBERAS F-1, 4 ALETAS Y CARENADOS) ---
  buildPart1_BaseAndEngines() {
    const node = new BABYLON.TransformNode("Part_1_BaseEngines", this.scene);
    const targetY = 2.5;
    const explodedY = 2.5;

    // Faldón base cónico
    const skirt = BABYLON.MeshBuilder.CreateCylinder("P1_Skirt", {
      height: 4.5,
      diameterTop: 6.5,
      diameterBottom: 7.2,
      tessellation: 32
    }, this.scene);
    skirt.parent = node;
    skirt.material = this.matWhite;

    // 5 Motores F-1 gigantescos (1 central + 4 en cruz)
    const engineCoords = [
      [0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]
    ];

    engineCoords.forEach(([ex, ez], idx) => {
      const nozzle = BABYLON.MeshBuilder.CreateCylinder(`P1_F1_Nozzle_${idx}`, {
        height: 3.2,
        diameterTop: 0.8,
        diameterBottom: 2.1,
        tessellation: 24
      }, this.scene);
      nozzle.position.set(ex, -2.5, ez);
      nozzle.parent = node;
      nozzle.material = this.matEngine;

      // Brillo térmico interior
      const core = BABYLON.MeshBuilder.CreateCylinder(`P1_F1_Glow_${idx}`, {
        height: 0.6,
        diameterTop: 0.7,
        diameterBottom: 0.9
      }, this.scene);
      core.position.set(ex, -3.2, ez);
      core.parent = node;
      core.material = this.matGlow;
    });

    // 4 Carenados aerodinámicos y aletas grandes en cruz (como en la foto)
    for (let i = 0; i < 4; i++) {
      const theta = i * (Math.PI / 2.0);
      const fx = Math.cos(theta) * 3.8;
      const fz = Math.sin(theta) * 3.8;

      // Carenado aerodinámico semicilíndrico
      const cowl = BABYLON.MeshBuilder.CreateBox(`P1_Cowling_${i}`, {
        width: i % 2 === 0 ? 0.8 : 2.4,
        height: 4.0,
        depth: i % 2 === 0 ? 2.4 : 0.8
      }, this.scene);
      cowl.position.set(fx * 0.9, -0.2, fz * 0.9);
      cowl.parent = node;
      cowl.material = (i % 2 === 0) ? this.matBlack : this.matWhite;

      // Aleta aerodinámica trapezoidal exterior
      const fin = BABYLON.MeshBuilder.CreateBox(`P1_Fin_${i}`, {
        width: i % 2 === 0 ? 0.2 : 3.2,
        height: 3.6,
        depth: i % 2 === 0 ? 3.2 : 0.2
      }, this.scene);
      fin.position.set(fx * 1.35, -1.2, fz * 1.35);
      fin.parent = node;
      fin.material = this.matWhite;

      // Franja roja vertical decorativa con texto "USA"
      const usaBadge = BABYLON.MeshBuilder.CreateBox(`P1_USA_${i}`, {
        width: i % 2 === 0 ? 0.22 : 0.6,
        height: 2.2,
        depth: i % 2 === 0 ? 0.6 : 0.22
      }, this.scene);
      usaBadge.position.set(fx * 1.37, -1.2, fz * 1.37);
      usaBadge.parent = node;
      usaBadge.material = this.matRedUSA;
    }

    this.registerPart("part_base_s1", "Base de Propulsión S-IC (5 Motores F-1)", targetY, explodedY, node);
  }

  // --- PIEZA 2: FUSELAJE DE ETAPA 1 (TANQUES RP-1 Y LOX CON ROLL PATTERN Y RÓTULOS) ---
  buildPart2_Stage1Tank() {
    const node = new BABYLON.TransformNode("Part_2_Stage1Tank", this.scene);
    const targetY = 16.0;
    const explodedY = 24.0;
    const height = 22.5;

    // Cuerpo cilíndrico principal blanco
    const tank = BABYLON.MeshBuilder.CreateCylinder("P2_Cylinder", {
      height: height,
      diameter: 6.5,
      tessellation: 36
    }, this.scene);
    tank.parent = node;
    tank.material = this.matWhite;

    // Patrón de giro alternado en blanco y negro (Roll Pattern idéntico al Saturn V de la foto)
    for (let b = 0; b < 4; b++) {
      const band = BABYLON.MeshBuilder.CreateCylinder(`P2_BlackBand_${b}`, {
        height: height * 0.38,
        diameter: 6.52,
        arc: 0.25,
        tessellation: 16
      }, this.scene);
      band.rotation.y = b * (Math.PI / 2.0);
      band.position.y = (b % 2 === 0) ? -height * 0.25 : height * 0.25;
      band.parent = node;
      band.material = this.matBlack;
    }

    // Franja roja vertical central con las palabras UNITED STATES
    const redStripe = BABYLON.MeshBuilder.CreateBox("P2_UnitedStates_Red", {
      width: 0.15,
      height: 12.0,
      depth: 6.54
    }, this.scene);
    redStripe.parent = node;
    redStripe.material = this.matRedUSA;

    // Canales aerodinámicos exteriores de cableado (Race-tracks)
    for (let r = 0; r < 2; r++) {
      const tunnel = BABYLON.MeshBuilder.CreateBox(`P2_CableTunnel_${r}`, {
        width: 0.35,
        height: height - 1.0,
        depth: 0.45
      }, this.scene);
      tunnel.position.set(r === 0 ? 3.3 : -3.3, 0, 0);
      tunnel.parent = node;
      tunnel.material = this.matWhite;
    }

    this.registerPart("part_tank_s1", "Fuselaje Principal S-IC (Tanques y Rótulos USA)", targetY, explodedY, node);
  }

  // --- PIEZA 3: ANILLO INTER-ETAPAS CORRUGADO 1-2 ---
  buildPart3_Interstage12() {
    const node = new BABYLON.TransformNode("Part_3_Interstage12", this.scene);
    const targetY = 29.5;
    const explodedY = 46.0;
    const height = 4.2;

    // Anillo corrugado de separación
    const ring = BABYLON.MeshBuilder.CreateCylinder("P3_Ring", {
      height: height,
      diameter: 6.55,
      tessellation: 36
    }, this.scene);
    ring.parent = node;
    ring.material = this.matBlack;

    // Franja blanca perimetral superior
    const whiteRim = BABYLON.MeshBuilder.CreateCylinder("P3_WhiteRim", {
      height: 1.2,
      diameter: 6.58,
      tessellation: 36
    }, this.scene);
    whiteRim.position.y = 1.4;
    whiteRim.parent = node;
    whiteRim.material = this.matWhite;

    // 4 Motores de frenado por retro-cohete (Ullage rockets)
    for (let u = 0; u < 4; u++) {
      const theta = u * (Math.PI / 2.0) + (Math.PI / 4.0);
      const ullage = BABYLON.MeshBuilder.CreateBox(`P3_Ullage_${u}`, {
        width: 0.4, height: 1.6, depth: 0.5
      }, this.scene);
      ullage.position.set(Math.cos(theta) * 3.35, 0, Math.sin(theta) * 3.35);
      ullage.rotation.y = -theta;
      ullage.parent = node;
      ullage.material = this.matWhite;
    }

    this.registerPart("part_interstage_12", "Anillo Inter-etapas 1-2 (Corrugado de Separación)", targetY, explodedY, node);
  }

  // --- PIEZA 4: ETAPA 2 (S-II) CON MOTORES J-2 ---
  buildPart4_Stage2() {
    const node = new BABYLON.TransformNode("Part_4_Stage2", this.scene);
    const targetY = 39.5;
    const explodedY = 64.0;
    const height = 15.0;

    // Cuerpo cilíndrico de la etapa 2 blanco
    const s2Body = BABYLON.MeshBuilder.CreateCylinder("P4_Body", {
      height: height,
      diameter: 6.5,
      tessellation: 36
    }, this.scene);
    s2Body.parent = node;
    s2Body.material = this.matWhite;

    // 5 Motores J-2 criogénicos en su base
    const j2Coords = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]];
    j2Coords.forEach(([jx, jz], idx) => {
      const j2 = BABYLON.MeshBuilder.CreateCylinder(`P4_J2_${idx}`, {
        height: 2.4,
        diameterTop: 0.5,
        diameterBottom: 1.4
      }, this.scene);
      j2.position.set(jx, -height / 2.0 - 0.6, jz);
      j2.parent = node;
      j2.material = this.matEngine;
    });

    // Franja negra horizontal decorativa superior
    const band = BABYLON.MeshBuilder.CreateCylinder("P4_TopBand", {
      height: 2.2,
      diameter: 6.52,
      arc: 0.5,
      tessellation: 16
    }, this.scene);
    band.position.y = height / 2.0 - 1.8;
    band.parent = node;
    band.material = this.matBlack;

    this.registerPart("part_stage_2", "Etapa 2 (S-II Criogénica con 5 Motores J-2)", targetY, explodedY, node);
  }

  // --- PIEZA 5: ADAPTADOR CÓNICO DE TRANSICIÓN 2-3 ---
  buildPart5_ConicalAdapter() {
    const node = new BABYLON.TransformNode("Part_5_ConicalAdapter", this.scene);
    const targetY = 49.5;
    const explodedY = 82.0;
    const height = 4.8;

    // Cono truncado de transición de 6.5m a 4.2m
    const cone = BABYLON.MeshBuilder.CreateCylinder("P5_Cone", {
      height: height,
      diameterBottom: 6.5,
      diameterTop: 4.2,
      tessellation: 36
    }, this.scene);
    cone.parent = node;
    cone.material = this.matWhite;

    // Rejilla de descompresión perimetral
    const ventRing = BABYLON.MeshBuilder.CreateCylinder("P5_VentRing", {
      height: 0.8,
      diameterBottom: 6.45,
      diameterTop: 6.0,
      tessellation: 36
    }, this.scene);
    ventRing.position.y = -height / 2.0 + 0.6;
    ventRing.parent = node;
    ventRing.material = this.matBlack;

    this.registerPart("part_conical_adapter", "Adaptador Cónico de Transición 2-3", targetY, explodedY, node);
  }

  // --- PIEZA 6: ETAPA 3 (S-IVB) Y ANILLO DE INSTRUMENTACIÓN (IU) ---
  buildPart6_Stage3AndIU() {
    const node = new BABYLON.TransformNode("Part_6_Stage3AndIU", this.scene);
    const targetY = 57.0;
    const explodedY = 98.0;
    const height = 9.8;

    // Cuerpo cilíndrico de etapa 3 (diámetro 4.2m)
    const s4b = BABYLON.MeshBuilder.CreateCylinder("P6_S4B_Body", {
      height: height,
      diameter: 4.2,
      tessellation: 32
    }, this.scene);
    s4b.parent = node;
    s4b.material = this.matWhite;

    // Motor J-2 de vacío en la base
    const j2Vac = BABYLON.MeshBuilder.CreateCylinder("P6_J2_Vac", {
      height: 2.8,
      diameterTop: 0.6,
      diameterBottom: 1.8
    }, this.scene);
    j2Vac.position.y = -height / 2.0 - 0.8;
    j2Vac.parent = node;
    j2Vac.material = this.matEngine;

    // Anillo negro de Instrumentación (Instrument Unit - IU) en la parte superior
    const iuRing = BABYLON.MeshBuilder.CreateCylinder("P6_IU_Ring", {
      height: 1.0,
      diameter: 4.24,
      tessellation: 32
    }, this.scene);
    iuRing.position.y = height / 2.0 - 0.5;
    iuRing.parent = node;
    iuRing.material = this.matBlack;

    this.registerPart("part_stage_3", "Etapa 3 S-IVB & Anillo de Instrumentación (IU)", targetY, explodedY, node);
  }

  // --- PIEZA 7: ADAPTADOR CÓNICO SLA (PANELES DEL MÓDULO LUNAR) ---
  buildPart7_SLAAdapter() {
    const node = new BABYLON.TransformNode("Part_7_SLAAdapter", this.scene);
    const targetY = 65.2;
    const explodedY = 114.0;
    const height = 6.4;

    // Cono truncado de 4.2m a 3.9m con juntas de apertura en 4 pétalos
    const sla = BABYLON.MeshBuilder.CreateCylinder("P7_SLA_Cone", {
      height: height,
      diameterBottom: 4.2,
      diameterTop: 3.9,
      tessellation: 32
    }, this.scene);
    sla.parent = node;
    sla.material = this.matWhite;

    // Costuras de división de los 4 pétalos
    for (let i = 0; i < 4; i++) {
      const seam = BABYLON.MeshBuilder.CreateBox(`P7_Seam_${i}`, {
        width: 0.08, height: height, depth: 4.25
      }, this.scene);
      seam.rotation.y = i * (Math.PI / 4.0);
      seam.parent = node;
      seam.material = this.matBlack;
    }

    this.registerPart("part_sla_adapter", "Adaptador Cónico SLA (Cofia de Carga Apolo)", targetY, explodedY, node);
  }

  // --- PIEZA 8: MÓDULO DE SERVICIO (SM) APOLO CON TOBERA SPS ---
  buildPart8_ServiceModule() {
    const node = new BABYLON.TransformNode("Part_8_ServiceModule", this.scene);
    const targetY = 70.8;
    const explodedY = 128.0;
    const height = 4.6;

    // Cilindro plateado metálico pulido
    const smBody = BABYLON.MeshBuilder.CreateCylinder("P8_SM_Body", {
      height: height,
      diameter: 3.9,
      tessellation: 32
    }, this.scene);
    smBody.parent = node;
    smBody.material = this.matSilver;

    // Radiadores térmicos y paneles exteriores
    const radPanel = BABYLON.MeshBuilder.CreateCylinder("P8_RadPanel", {
      height: height * 0.7,
      diameter: 3.92,
      arc: 0.4
    }, this.scene);
    radPanel.parent = node;
    radPanel.material = this.matWhite;

    // Tobera de motor de maniobra orbital SPS en la base
    const spsNozzle = BABYLON.MeshBuilder.CreateCylinder("P8_SPS_Nozzle", {
      height: 2.2,
      diameterTop: 0.5,
      diameterBottom: 1.5
    }, this.scene);
    spsNozzle.position.y = -height / 2.0 - 0.7;
    spsNozzle.parent = node;
    spsNozzle.material = this.matEngine;

    // 4 Bloques de propulsores de control de actitud cuádruples (RCS Quads)
    for (let q = 0; q < 4; q++) {
      const theta = q * (Math.PI / 2.0);
      const rcs = BABYLON.MeshBuilder.CreateBox(`P8_RCS_${q}`, {
        width: 0.35, height: 0.35, depth: 0.35
      }, this.scene);
      rcs.position.set(Math.cos(theta) * 2.05, 0.5, Math.sin(theta) * 2.05);
      rcs.parent = node;
      rcs.material = this.matEngine;
    }

    this.registerPart("part_service_module", "Módulo de Servicio (SM) con Motor SPS y RCS", targetY, explodedY, node);
  }

  // --- PIEZA 9: MÓDULO DE MANDO (CM) Y TORRE DE ESCAPE (LES) ---
  buildPart9_CommandModuleAndLES() {
    const node = new BABYLON.TransformNode("Part_9_CommandModuleAndLES", this.scene);
    const targetY = 77.8;
    const explodedY = 144.0;

    // 1. Cápsula cónica del Módulo de Mando (CM)
    const cm = BABYLON.MeshBuilder.CreateCylinder("P9_CommandModule", {
      height: 3.2,
      diameterBottom: 3.9,
      diameterTop: 1.1,
      tessellation: 32
    }, this.scene);
    cm.position.y = -3.2;
    cm.parent = node;
    cm.material = this.matWhite;

    // Escudo térmico oscuro en la base del CM
    const heatShield = BABYLON.MeshBuilder.CreateCylinder("P9_HeatShield", {
      height: 0.3,
      diameter: 3.92
    }, this.scene);
    heatShield.position.y = -4.7;
    heatShield.parent = node;
    heatShield.material = this.matBlack;

    // Ventanas de los astronautas
    const windowMesh = BABYLON.MeshBuilder.CreateBox("P9_Window", {
      width: 0.4, height: 0.4, depth: 3.92
    }, this.scene);
    windowMesh.position.y = -3.0;
    windowMesh.parent = node;
    windowMesh.material = this.matBlack;

    // Cubierta protectora cónica Boost Protective Cover (BPC)
    const bpcCover = BABYLON.MeshBuilder.CreateCylinder("P9_BPC_Cover", {
      height: 1.8,
      diameterBottom: 1.2,
      diameterTop: 0.8
    }, this.scene);
    bpcCover.position.y = -0.9;
    bpcCover.parent = node;
    bpcCover.material = this.matWhite;

    // 2. Torre de Celosía de Escape (Launch Escape Tower - LES)
    for (let l = 0; l < 4; l++) {
      const theta = l * (Math.PI / 2.0);
      const leg = BABYLON.MeshBuilder.CreateCylinder(`P9_LES_Leg_${l}`, {
        height: 6.5,
        diameter: 0.12
      }, this.scene);
      leg.position.set(Math.cos(theta) * 0.45, 2.8, Math.sin(theta) * 0.45);
      leg.parent = node;
      leg.material = this.matWhite;
    }

    // Motor sólido de escape principal (4 toberas anguladas)
    const lesMotor = BABYLON.MeshBuilder.CreateCylinder("P9_LES_Motor", {
      height: 3.5,
      diameter: 0.75
    }, this.scene);
    lesMotor.position.y = 6.8;
    lesMotor.parent = node;
    lesMotor.material = this.matWhite;

    // 4 Toberas de escape
    for (let t = 0; t < 4; t++) {
      const theta = t * (Math.PI / 2.0);
      const noz = BABYLON.MeshBuilder.CreateCylinder(`P9_LES_Noz_${t}`, {
        height: 0.8,
        diameterTop: 0.15,
        diameterBottom: 0.35
      }, this.scene);
      noz.position.set(Math.cos(theta) * 0.45, 5.4, Math.sin(theta) * 0.45);
      noz.rotation.z = Math.PI / 5;
      noz.parent = node;
      noz.material = this.matEngine;
    }

    // Aguja aerodinámica / Puntero de punta cónico (Canard needle)
    const needle = BABYLON.MeshBuilder.CreateCylinder("P9_LES_Needle", {
      height: 3.8,
      diameterBottom: 0.45,
      diameterTop: 0.05
    }, this.scene);
    needle.position.y = 9.8;
    needle.parent = node;
    needle.material = this.matWhite;

    this.registerPart("part_command_les", "Módulo de Mando (CM) & Torre de Escape (LES)", targetY, explodedY, node);
  }

  applyVariant(index, variant) {
    const part = this.parts[index];
    part.variant = variant.family;
    part.node.scaling.x = variant.scale;
    part.node.scaling.z = variant.scale;
    // Se conservan las alturas para mantener los puntos de unión del montaje.
    part.node.getChildMeshes().forEach(mesh => {
      if (!mesh.metadata?.originalMaterial) {
        mesh.metadata = { ...mesh.metadata, originalMaterial: mesh.material };
      }
      const original = mesh.metadata.originalMaterial;
      mesh.material = original;
      if (original === this.matWhite && variant.family !== 'A') {
        this.variantMaterials ??= {};
        if (!this.variantMaterials[variant.family]) {
          const material = this.matWhite.clone(`Family_${variant.family}`);
          material.diffuseColor = BABYLON.Color3.FromHexString(variant.color);
          this.variantMaterials[variant.family] = material;
        }
        mesh.material = this.variantMaterials[variant.family];
      }
      const engine = mesh.name.match(/^P1_F1_(?:Nozzle|Glow)_(\d+)$/) || mesh.name.match(/^P4_J2_(\d+)$/);
      if (engine && variant.engines) {
        const number = Number(engine[1]);
        mesh.setEnabled(variant.engines === 4 ? number > 0 : number < variant.engines);
      }
    });
  }

  // --- CONTROL DE EXPLOSIÓN / ENSAMBLAJE PROGRESIVO ---
  setExplosionProgress(progress01) {
    // 0.0 = Totalmente Ensamblado en la plataforma
    // 1.0 = Vista Explosionada Completa (como en la esquina superior derecha)
    this.parts.forEach((part) => {
      const newY = part.targetY + (part.explodedY - part.targetY) * progress01;
      part.node.position.y = newY;
      part.currentY = newY;
      part.isSnapped = Math.abs(newY - part.targetY) < 0.01;
    });
  }

  disassembleForManualAssembly() {
    // Desplaza y desordena las piezas en altura para que el usuario las arrastre y las monte una por una
    this.parts.forEach((part, idx) => {
      if (idx === 0) {
        // La base se queda fija en la plataforma
        part.node.position.y = part.targetY;
        part.currentY = part.targetY;
        part.isSnapped = true;
      } else {
        // Las demás piezas se elevan y se desalinean ligeramente
        const offset = (part.explodedY - part.targetY) * 1.1 + (idx * 3.5);
        part.node.position.y = part.targetY + offset;
        part.currentY = part.node.position.y;
        part.isSnapped = false;
      }
    });
  }

  assembleAllInstantly() {
    this.parts.forEach((part) => {
      part.node.position.y = part.targetY;
      part.currentY = part.targetY;
      part.isSnapped = true;
    });
  }

  getAssembledCount() {
    return this.parts.filter(p => p.isSnapped).length;
  }
}
