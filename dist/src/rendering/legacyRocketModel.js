/**
 * Administrador del modelo 3D realista y modular del cohete en Babylon.js
 * Soporta ensamblaje por partes en tiempo real, efectos de partículas con Mach diamonds,
 * animación de patas de aterrizaje y simulación visual de desintegración/explosión.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

import { FUEL_TYPES, STAGE1_PARTS, STAGE2_PARTS } from '../simulation/stages.js';

export class Rocket3DModelManager {
  constructor(scene, sceneManager) {
    this.scene = scene;
    this.sceneManager = sceneManager;

    if (this.scene && window.BABYLON) {
      this.rootNodeS1 = new BABYLON.TransformNode("Root_Stage1", this.scene);
      this.rootNodeS2 = new BABYLON.TransformNode("Root_Stage2", this.scene);
    } else {
      this.rootNodeS1 = null;
      this.rootNodeS2 = null;
    }

    this.meshS1 = null;
    this.meshS2 = null;
    this.legMeshes = [];
    this.gridFinMeshes = [];
    this.engineMeshes = [];

    // Partículas
    this.plumeS1 = null;
    this.plumeS2 = null;
    this.explosionPlume = null;

    this.legsDeployed = false;
    this.legsAngle = 0; // animación suave de apertura
  }

  rebuildRocket(config) {
    if (!this.scene || !window.BABYLON) return;

    // Limpiar geometrías previas
    if (this.rootNodeS1) {
      const children1 = this.rootNodeS1.getChildren();
      while (children1.length > 0) children1[0].dispose();
    }
    if (this.rootNodeS2) {
      const children2 = this.rootNodeS2.getChildren();
      while (children2.length > 0) children2[0].dispose();
    }

    this.legMeshes = [];
    this.gridFinMeshes = [];
    this.engineMeshes = [];
    this.legsDeployed = false;
    this.legsAngle = 0;

    // Materiales PBR / Realistas
    const matWhite = new BABYLON.StandardMaterial("MatRocketWhite", this.scene);
    matWhite.diffuseColor = new BABYLON.Color3(0.96, 0.96, 0.98);
    matWhite.specularColor = new BABYLON.Color3(0.4, 0.4, 0.4);

    const matCarbon = new BABYLON.StandardMaterial("MatCarbonDark", this.scene);
    matCarbon.diffuseColor = new BABYLON.Color3(0.12, 0.12, 0.14);
    matCarbon.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);

    const matTitanium = new BABYLON.StandardMaterial("MatTitaniumFin", this.scene);
    matTitanium.diffuseColor = new BABYLON.Color3(0.35, 0.38, 0.42);
    matTitanium.specularColor = new BABYLON.Color3(0.85, 0.85, 0.9);

    const matEngine = new BABYLON.StandardMaterial("MatEngineBronze", this.scene);
    matEngine.diffuseColor = new BABYLON.Color3(0.22, 0.22, 0.24);
    matEngine.specularColor = new BABYLON.Color3(0.9, 0.9, 0.9);

    const matGlow = new BABYLON.StandardMaterial("MatThroatGlow", this.scene);
    matGlow.diffuseColor = new BABYLON.Color3(1.0, 0.6, 0.1);
    matGlow.emissiveColor = new BABYLON.Color3(1.0, 0.7, 0.2);

    // ==========================================
    // 1. CONSTRUCCIÓN MODULAR DE ETAPA 1 (BOOSTER)
    // ==========================================
    const s1Tank = STAGE1_PARTS.tanks[config.s1Tank] || STAGE1_PARTS.tanks.STANDARD;
    const s1Height = s1Tank.height;

    // Fuselaje principal
    const fuselage = BABYLON.MeshBuilder.CreateCylinder("S1_Fuselage", {
      height: s1Height,
      diameter: 3.7,
      tessellation: 32
    }, this.scene);
    fuselage.parent = this.rootNodeS1;
    fuselage.material = matWhite;
    this.meshS1 = fuselage;

    // Tira protectora térmica negra en un costado (estilo Starship / Falcon 9)
    const heatShieldStripe = BABYLON.MeshBuilder.CreateCylinder("S1_HeatShieldStripe", {
      height: s1Height,
      diameter: 3.72,
      arc: 0.25,
      tessellation: 16
    }, this.scene);
    heatShieldStripe.parent = this.rootNodeS1;
    heatShieldStripe.material = matCarbon;

    // Anillo inter-etapas de fibra de carbono en la cúspide
    const interstageY = s1Height / 2.0 + 2.0;
    const interstage = BABYLON.MeshBuilder.CreateCylinder("S1_Interstage", {
      height: 4.0,
      diameter: 3.74,
      tessellation: 32
    }, this.scene);
    interstage.position.y = interstageY;
    interstage.parent = this.rootNodeS1;
    interstage.material = matCarbon;

    // Aletas de Rejilla de Titanio (Grid Fins)
    const hasGridFins = (config.s1GridFins === 'TITANIUM');
    if (hasGridFins) {
      for (let i = 0; i < 4; i++) {
        const theta = i * (Math.PI / 2.0);
        const fx = Math.cos(theta) * 2.3;
        const fz = Math.sin(theta) * 2.3;

        // Marco exterior de la aleta
        const fin = BABYLON.MeshBuilder.CreateBox(`GridFin_${i}`, {
          width: i % 2 === 0 ? 0.18 : 1.4,
          height: 1.6,
          depth: i % 2 === 0 ? 1.4 : 0.18
        }, this.scene);
        fin.position.set(fx, interstageY - 0.5, fz);
        fin.parent = this.rootNodeS1;
        fin.material = matTitanium;
        this.gridFinMeshes.push(fin);
      }
    }

    // Patas de Aterrizaje Desplegables (Landing Legs)
    const hasLegs = (config.s1Legs === 'DEPLOYABLE');
    if (hasLegs) {
      const legBaseY = -s1Height / 2.0 + 1.5;
      for (let i = 0; i < 4; i++) {
        const theta = i * (Math.PI / 2.0) + (Math.PI / 4.0);
        const lx = Math.cos(theta) * 2.1;
        const lz = Math.sin(theta) * 2.1;

        // Pivote articulado de la pata
        const legPivot = new BABYLON.TransformNode(`LegPivot_${i}`, this.scene);
        legPivot.position.set(lx, legBaseY, lz);
        legPivot.rotation.y = -theta;
        legPivot.parent = this.rootNodeS1;

        // Brazo principal de fibra de carbono
        const strut = BABYLON.MeshBuilder.CreateBox(`LegStrut_${i}`, {
          width: 0.25,
          height: 5.6,
          depth: 0.25
        }, this.scene);
        strut.position.set(0, -2.5, 0.4);
        strut.parent = legPivot;
        strut.material = matWhite;

        // Zapata / Pie de apoyo en la punta
        const pad = BABYLON.MeshBuilder.CreateBox(`LegPad_${i}`, {
          width: 0.6,
          height: 0.15,
          depth: 0.8
        }, this.scene);
        pad.position.set(0, -5.3, 0.5);
        pad.parent = legPivot;
        pad.material = matCarbon;

        this.legMeshes.push(legPivot);
      }
    }

    // Motores de la Etapa 1
    const engineConfig = config.s1Engine;
    const engineBaseY = -s1Height / 2.0 - 0.8;

    if (engineConfig === 'MERLIN_9X' || engineConfig === 'RAPTOR_9X') {
      // 9 Motores en racor Octaweb (1 central + 8 periféricos)
      const centerEng = BABYLON.MeshBuilder.CreateCylinder("Engine_Center", {
        height: 2.0,
        diameterTop: 0.6,
        diameterBottom: 1.3
      }, this.scene);
      centerEng.position.set(0, engineBaseY, 0);
      centerEng.parent = this.rootNodeS1;
      centerEng.material = matEngine;

      for (let i = 0; i < 8; i++) {
        const theta = i * (2.0 * Math.PI / 8.0);
        const ex = Math.cos(theta) * 1.25;
        const ez = Math.sin(theta) * 1.25;
        const eng = BABYLON.MeshBuilder.CreateCylinder(`Engine_Outer_${i}`, {
          height: 1.8,
          diameterTop: 0.5,
          diameterBottom: 1.15
        }, this.scene);
        eng.position.set(ex, engineBaseY, ez);
        eng.parent = this.rootNodeS1;
        eng.material = matEngine;
      }
    } else if (engineConfig === 'HYDRO_4X') {
      // 4 Motores criogénicos grandes
      for (let i = 0; i < 4; i++) {
        const theta = i * (Math.PI / 2.0) + (Math.PI / 4.0);
        const ex = Math.cos(theta) * 1.1;
        const ez = Math.sin(theta) * 1.1;
        const eng = BABYLON.MeshBuilder.CreateCylinder(`Engine_Hydro_${i}`, {
          height: 2.4,
          diameterTop: 0.7,
          diameterBottom: 1.6
        }, this.scene);
        eng.position.set(ex, engineBaseY - 0.2, ez);
        eng.parent = this.rootNodeS1;
        eng.material = matEngine;
      }
    } else {
      // 3 Motores insuficientes
      for (let i = 0; i < 3; i++) {
        const theta = i * (2.0 * Math.PI / 3.0);
        const ex = Math.cos(theta) * 0.9;
        const ez = Math.sin(theta) * 0.9;
        const eng = BABYLON.MeshBuilder.CreateCylinder(`Engine_Weak_${i}`, {
          height: 1.6,
          diameterTop: 0.4,
          diameterBottom: 0.9
        }, this.scene);
        eng.position.set(ex, engineBaseY, ez);
        eng.parent = this.rootNodeS1;
        eng.material = matEngine;
      }
    }

    // ==========================================
    // 2. CONSTRUCCIÓN MODULAR DE ETAPA 2 (ORBITAL)
    // ==========================================
    const s2Tank = STAGE2_PARTS.tanks[config.s2Tank] || STAGE2_PARTS.tanks.STANDARD;
    const s2Height = s2Tank.height;

    // Cuerpo de la etapa 2
    const s2Body = BABYLON.MeshBuilder.CreateCylinder("S2_Fuselage", {
      height: s2Height,
      diameter: 3.7,
      tessellation: 32
    }, this.scene);
    s2Body.position.y = s2Height / 2.0;
    s2Body.parent = this.rootNodeS2;
    s2Body.material = matWhite;
    this.meshS2 = s2Body;

    // Motor de vacío
    const vacBell = BABYLON.MeshBuilder.CreateCylinder("S2_VacBell", {
      height: 3.4,
      diameterTop: 0.7,
      diameterBottom: 2.5
    }, this.scene);
    vacBell.position.y = -1.8;
    vacBell.parent = this.rootNodeS2;
    vacBell.material = matCarbon;

    // Bloques de propulsores RCS fríos
    for (let i = 0; i < 4; i++) {
      const theta = i * (Math.PI / 2.0);
      const rx = Math.cos(theta) * 1.88;
      const rz = Math.sin(theta) * 1.88;
      const rcs = BABYLON.MeshBuilder.CreateBox(`RCS_${i}`, { width: 0.25, height: 0.35, depth: 0.25 }, this.scene);
      rcs.position.set(rx, s2Height - 1.0, rz);
      rcs.parent = this.rootNodeS2;
      rcs.material = matCarbon;
    }

    // Cofia de carga útil aerodinámica
    const fairingY = s2Height + 5.0;
    const fairing = BABYLON.MeshBuilder.CreateCylinder("S2_Fairing", {
      height: 10.0,
      diameterTop: 0.1,
      diameterBottom: 3.7,
      tessellation: 32
    }, this.scene);
    fairing.position.y = fairingY;
    fairing.parent = this.rootNodeS2;
    fairing.material = matWhite;

    // Configurar sistemas de partículas adaptados al combustible
    this.setupRealisticParticles(config.fuelType);
    this.resetPositions();
  }

  setupRealisticParticles(fuelTypeKey) {
    if (!this.scene || !window.BABYLON) return;
    const fuel = FUEL_TYPES[fuelTypeKey] || FUEL_TYPES.KEROLOX;

    if (this.plumeS1) this.plumeS1.dispose();
    if (this.plumeS2) this.plumeS2.dispose();

    // Textura dinámica circular generada en memoria (cero dependencia de red)
    const dynTex = new BABYLON.DynamicTexture("PlumeParticleTex", { width: 64, height: 64 }, this.scene, false);
    const ctx = dynTex.getContext();
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.3, "rgba(255, 200, 50, 0.8)");
    grad.addColorStop(0.7, "rgba(255, 80, 10, 0.4)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    dynTex.update();

    // 1. Estela de Etapa 1
    this.plumeS1 = new BABYLON.ParticleSystem("Plume_S1", 1500, this.scene);
    this.plumeS1.particleTexture = dynTex;
    this.plumeS1.emitter = this.rootNodeS1;
    this.plumeS1.minEmitBox = new BABYLON.Vector3(-1.2, -15.5, -1.2);
    this.plumeS1.maxEmitBox = new BABYLON.Vector3(1.2, -15.5, 1.2);

    if (fuel.id === 'METLOX') {
      this.plumeS1.color1 = new BABYLON.Color4(0.2, 0.7, 1.0, 1.0);
      this.plumeS1.color2 = new BABYLON.Color4(0.1, 0.3, 0.9, 0.7);
    } else if (fuel.id === 'HYDROLOX') {
      this.plumeS1.color1 = new BABYLON.Color4(0.85, 0.95, 1.0, 0.8);
      this.plumeS1.color2 = new BABYLON.Color4(0.4, 0.6, 0.9, 0.5);
    } else {
      this.plumeS1.color1 = new BABYLON.Color4(1.0, 0.85, 0.25, 1.0);
      this.plumeS1.color2 = new BABYLON.Color4(1.0, 0.35, 0.05, 0.85);
    }

    this.plumeS1.colorDead = new BABYLON.Color4(0.2, 0.2, 0.2, 0.0);
    this.plumeS1.minSize = 1.0;
    this.plumeS1.maxSize = 4.2;
    this.plumeS1.minLifeTime = 0.2;
    this.plumeS1.maxLifeTime = 0.8;
    this.plumeS1.emitRate = 0;
    this.plumeS1.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    this.plumeS1.direction1 = new BABYLON.Vector3(-0.6, -22, -0.6);
    this.plumeS1.direction2 = new BABYLON.Vector3(0.6, -32, 0.6);
    this.plumeS1.start();

    // 2. Estela de motor de vacío Etapa 2
    this.plumeS2 = new BABYLON.ParticleSystem("Plume_S2", 900, this.scene);
    this.plumeS2.particleTexture = dynTex;
    this.plumeS2.emitter = this.rootNodeS2;
    this.plumeS2.minEmitBox = new BABYLON.Vector3(-0.8, -3.2, -0.8);
    this.plumeS2.maxEmitBox = new BABYLON.Vector3(0.8, -3.2, 0.8);
    this.plumeS2.color1 = new BABYLON.Color4(0.35, 0.75, 1.0, 0.9);
    this.plumeS2.color2 = new BABYLON.Color4(0.65, 0.3, 1.0, 0.6);
    this.plumeS2.colorDead = new BABYLON.Color4(0.05, 0.05, 0.1, 0.0);
    this.plumeS2.minSize = 1.5;
    this.plumeS2.maxSize = 5.5;
    this.plumeS2.minLifeTime = 0.3;
    this.plumeS2.maxLifeTime = 0.9;
    this.plumeS2.emitRate = 0;
    this.plumeS2.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    this.plumeS2.direction1 = new BABYLON.Vector3(-1.5, -16, -1.5);
    this.plumeS2.direction2 = new BABYLON.Vector3(1.5, -24, 1.5);
    this.plumeS2.start();

    // 3. Sistema de explosión para fallos críticos (RUD / Colisión)
    this.explosionPlume = new BABYLON.ParticleSystem("Explosion_RUD", 2000, this.scene);
    this.explosionPlume.particleTexture = dynTex;
    this.explosionPlume.emitter = this.rootNodeS1;
    this.explosionPlume.color1 = new BABYLON.Color4(1.0, 0.3, 0.0, 1.0);
    this.explosionPlume.color2 = new BABYLON.Color4(0.8, 0.1, 0.0, 0.9);
    this.explosionPlume.colorDead = new BABYLON.Color4(0.1, 0.1, 0.1, 0.0);
    this.explosionPlume.minSize = 3.0;
    this.explosionPlume.maxSize = 14.0;
    this.explosionPlume.minLifeTime = 0.5;
    this.explosionPlume.maxLifeTime = 1.6;
    this.explosionPlume.emitRate = 0;
    this.explosionPlume.direction1 = new BABYLON.Vector3(-15, -5, -15);
    this.explosionPlume.direction2 = new BABYLON.Vector3(15, 25, 15);
    this.explosionPlume.start();
  }

  resetPositions() {
    if (!this.rootNodeS1 || !this.rootNodeS2) return;
    this.rootNodeS1.position.set(0, 0, 0);
    this.rootNodeS1.rotation.set(0, 0, 0);
    this.rootNodeS1.scaling.set(1, 1, 1);

    this.rootNodeS2.position.set(0, 28.0, 0);
    this.rootNodeS2.rotation.set(0, 0, 0);
    this.rootNodeS2.scaling.set(1, 1, 1);

    if (this.plumeS1) this.plumeS1.emitRate = 0;
    if (this.plumeS2) this.plumeS2.emitRate = 0;
    if (this.explosionPlume) this.explosionPlume.emitRate = 0;

    // Patas cerradas
    this.legsDeployed = false;
    this.legsAngle = 0;
    this.legMeshes.forEach(pivot => {
      pivot.rotation.x = 0;
    });
  }

  update(physics) {
    if (!this.rootNodeS1 || !this.rootNodeS2) return;

    // Manejo de explosión catastrófica (RUD / Colisión)
    if (physics.hasExploded) {
      if (this.explosionPlume) {
        this.explosionPlume.emitRate = 800;
      }
      if (this.plumeS1) this.plumeS1.emitRate = 0;
      if (this.plumeS2) this.plumeS2.emitRate = 0;

      // Volteo y fragmentación de escombros
      this.rootNodeS1.rotation.x += 0.04;
      this.rootNodeS1.rotation.z += 0.05;
      this.rootNodeS2.rotation.y += 0.08;
      this.rootNodeS1.position.y = Math.max(-14.5, this.rootNodeS1.position.y - 0.2);

      this.sceneManager.applyScreenShake(physics.screenShakeIntensity);
      return;
    }

    if (this.explosionPlume) this.explosionPlume.emitRate = 0;

    const isSep = physics.isSeparated;
    const s1 = physics.s1;
    const s2 = physics.s2;

    if (!isSep) {
      // ESTADO ENSAMBLADO
      const visualY = (s1.altitude / 80.0);
      const visualX = (s1.downrange / 250.0);

      this.rootNodeS1.position.set(visualX, visualY, 0);
      const pitchRad = ((90.0 - s1.pitch) * Math.PI) / 180.0;
      this.rootNodeS1.rotation.z = -pitchRad;

      this.rootNodeS2.position.set(visualX, visualY + 28.0, 0);
      this.rootNodeS2.rotation.z = -pitchRad;

      if (this.plumeS1) {
        this.plumeS1.emitRate = s1.throttle > 0 ? 500 + s1.throttle * 900 : 0;
      }
      if (this.plumeS2) this.plumeS2.emitRate = 0;
    } else {
      // ESTADO SEPARADO (RF-02)
      let s1Y = (s1.altitude / 80.0);
      let s1X = (s1.downrange / 250.0);
      if (s1.hasLanded) {
        s1X = 160;
        s1Y = -14.0;
      }
      this.rootNodeS1.position.set(s1X, s1Y, 0);
      const pitchRad1 = ((90.0 - s1.pitch) * Math.PI) / 180.0;
      this.rootNodeS1.rotation.z = -pitchRad1;

      const s2Y = (s2.altitude / 80.0) + 28.0;
      const s2X = (s2.downrange / 250.0);
      this.rootNodeS2.position.set(s2X, s2Y, 0);
      const pitchRad2 = ((90.0 - s2.pitch) * Math.PI) / 180.0;
      this.rootNodeS2.rotation.z = -pitchRad2;

      if (this.plumeS1) {
        this.plumeS1.emitRate = (s1.throttle > 0 && !s1.hasLanded) ? 250 + s1.throttle * 650 : 0;
      }
      if (this.plumeS2) {
        this.plumeS2.emitRate = (s2.throttle > 0 && !s2.inOrbit) ? 350 + s2.throttle * 600 : 0;
      }

      // Animación suave de apertura de patas
      if (s1.legsDeployed && this.legsAngle < 1.0) {
        this.legsAngle = Math.min(1.0, this.legsAngle + 0.05);
        this.legMeshes.forEach(pivot => {
          pivot.rotation.x = -this.legsAngle * 0.95; // abre hacia afuera y abajo
        });
      }
    }

    // Luces dinámicas
    this.sceneManager.updateEngineLights(s1.thrust, s2.thrust, this.rootNodeS1.position, this.rootNodeS2.position);
    this.sceneManager.applyScreenShake(physics.screenShakeIntensity);

    // Seguimiento suave de cámara
    if (this.sceneManager.viewFocus === 'STAGE1') {
      this.sceneManager.camera.setTarget(this.rootNodeS1.position);
    } else if (this.sceneManager.viewFocus === 'STAGE2') {
      this.sceneManager.camera.setTarget(this.rootNodeS2.position);
    } else if (this.sceneManager.viewFocus === 'FULL') {
      const mid = BABYLON.Vector3.Center(this.rootNodeS1.position, this.rootNodeS2.position);
      this.sceneManager.camera.setTarget(mid);
    }
  }
}
