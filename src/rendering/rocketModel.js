/**
 * Vista de vuelo 3D alimentada por los archivos .gltf locales (etapa1_booster.gltf,
 * etapa2_orbital.gltf y cohete_completo.gltf) con materiales PBR multicapa,
 * alineación rígida entre etapas antes de la separación, patas y aletas de rejilla animadas,
 * plumas de fuego con diamantes de choque Mach, humo de diluvio, plasma de reentrada y RUD.
 */

export class Rocket3DModelManager {
  constructor(scene, sceneManager) {
    this.scene = scene;
    this.sceneManager = sceneManager;
    this.rootNodeS1 = new BABYLON.TransformNode('Flight_S1', scene);
    this.rootNodeS2 = new BABYLON.TransformNode('Flight_Upper', scene);
    this.stage2Anchor = new BABYLON.TransformNode('Flight_S2_Anchor', scene);
    this.stage2Anchor.parent = this.rootNodeS1;
    this.modularS1Root = new BABYLON.TransformNode('Flight_Modular_S1', scene);
    this.modularS1Root.parent = this.rootNodeS1;
    this.modularS2Root = new BABYLON.TransformNode('Flight_Modular_S2', scene);
    this.modularS2Root.parent = this.rootNodeS2;
    this.modularS2Root.position.set(0, -31.75, 0);
    this.modularMode = false;
    this._attachedSaturn = null;
    this._modularBlast = [];

    this.legMeshes = [];
    this.strutMeshes = [];
    this.gridFinMeshes = [];
    this.particles = [];
    this.plumeIntensity = 1;
    this.active = false;
    this.exploded = false;
    this.lastTime = 0;
    this.baseColor = BABYLON.Color3.FromHexString('#eef3f8');
    this.sootFactor = 0;
    this._camTarget = new BABYLON.Vector3(0, 18, 0);
    this._s1Quat = BABYLON.Quaternion.Identity();
    this._s2Quat = BABYLON.Quaternion.Identity();
    this._collapseAngle = 0;
    this._lunarTrailPts = [];
    this._lunarTrailMesh = null;
    this._flickerPhase = 0;
    this._explosionAge = 0;
    this.stage1StackHeight = 30.8;
    this.stage1Height = 34.0;
    this.stage2Height = 23.0;
    this.s1HullMaterials = [];
    this.s2HullMaterials = [];
    this.finishMaterials = [];
  }

  async load(progress = () => { }) {
    const files = ['etapa1_booster.gltf', 'etapa2_orbital.gltf'];
    this.loadedMeshes = [];
    this.stageMeshes = [[], []];

    for (let i = 0; i < files.length; i++) {
      const result = await BABYLON.SceneLoader.ImportMeshAsync('', './src/assets/models/', files[i], this.scene);
      const root = i === 0 ? this.rootNodeS1 : this.rootNodeS2;
      const holder = new BABYLON.TransformNode(`GLTF_${i}`, this.scene);
      result.meshes.filter((m) => !m.parent).forEach((m) => (m.parent = holder));
      holder.parent = root;

      const meshes = result.meshes.filter((m) => m.getTotalVertices() > 0);
      let bottom = Infinity;
      let top = -Infinity;
      meshes.forEach((mesh) => {
        mesh.computeWorldMatrix(true);
        const bb = mesh.getBoundingInfo().boundingBox;
        bottom = Math.min(bottom, bb.minimumWorld.y);
        top = Math.max(top, bb.maximumWorld.y);
        mesh.receiveShadows = true;
        this.sceneManager?.addShadowCaster?.(mesh);
      });
      holder.position.y = -bottom;
      const height = Math.max(10, top - bottom);
      if (i === 0) {
        this.stage1Height = height;
        // Encastrar la campana de vacío de la etapa 2 dentro de la inter-etapa de carbono
        this.stage1StackHeight = height - 3.35;
      } else {
        this.stage2Height = height;
      }
      this.stageMeshes[i] = meshes;
      this.loadedMeshes.push(...meshes);
      progress((i + 1) / 3);
    }

    // Posicionar ancla exacta de Etapa 2 sobre Etapa 1 (evita quiebres o desalineaciones)
    this.stage2Anchor.position.set(0, this.stage1StackHeight, 0);

    // Tercera fuente glTF cargada como referencia completa
    this.reference = await BABYLON.SceneLoader.LoadAssetContainerAsync('./src/assets/models/', 'cohete_completo.gltf', this.scene);
    this.createMaterials();
    this.createHardware();
    this.createPlumeMeshes();
    this.createFlightEffects();
    this.setupRealisticParticles('KEROLOX');
    this.resetPositions();
    progress(1);
  }

  createMaterials() {
    const texture = new BABYLON.DynamicTexture('ThermalPanels', { width: 1024, height: 1024 }, this.scene, true);
    const ctx = texture.getContext();

    ctx.fillStyle = '#edf2f7';
    ctx.fillRect(0, 0, 1024, 1024);

    for (let y = 0; y < 1024; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(178,194,212,0.2)';
      ctx.fillRect(0, y, 1024, 64);
    }

    // Bandas aeroespaciales de orientación (roll markings)
    ctx.fillStyle = '#141a24';
    for (let x = 0; x < 1024; x += 256) {
      ctx.fillRect(x, 0, 128, 36);
      ctx.fillRect(x + 128, 960, 128, 64);
    }

    // Costuras y remaches
    ctx.strokeStyle = '#92a1b3';
    ctx.lineWidth = 1.6;
    for (let y = 0; y < 1024; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }
    for (let x = 0; x < 1024; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke();
    }
    ctx.fillStyle = '#738396';
    for (let y = 8; y < 1024; y += 64) {
      for (let x = 12; x < 1024; x += 28) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    texture.update();

    const bump = new BABYLON.DynamicTexture('FlightPanelsBump', { width: 512, height: 512 }, this.scene, true);
    const bctx = bump.getContext();
    bctx.fillStyle = 'rgb(128,128,255)';
    bctx.fillRect(0, 0, 512, 512);
    bctx.strokeStyle = 'rgb(96,96,220)';
    bctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 32) {
      bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(512, y); bctx.stroke();
    }
    for (let x = 0; x < 512; x += 64) {
      bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, 512); bctx.stroke();
    }
    bump.update();

    this.surfaceTexture = texture;
    this.surfaceBump = bump;
    this.finishMaterials = [];
    this.s1HullMaterials = [];
    this.s2HullMaterials = [];

    // Respetar materiales diferenciados de cada primitiva glTF (blanco fuselaje, carbono, titanio, toberas, dorado)
    this.loadedMeshes.forEach((mesh, i) => {
      const origName = (mesh.material?.name || '').toLowerCase();
      const isStage2 = this.stageMeshes[1]?.includes(mesh);

      if (origName.includes('glow')) {
        const glowMat = new BABYLON.StandardMaterial(`FlightGlowMat_${i}`, this.scene);
        glowMat.emissiveColor = isStage2 ? new BABYLON.Color3(0.35, 0.75, 1.0) : new BABYLON.Color3(1.0, 0.55, 0.14);
        glowMat.disableLighting = true;
        mesh.material = glowMat;
        return;
      }

      const mat = new BABYLON.PBRMaterial(`FlightMaterial_${i}`, this.scene);
      if (origName.includes('carbon') || origName.includes('dark') || origName.includes('interstage')) {
        mat.albedoColor = new BABYLON.Color3(0.12, 0.14, 0.17);
        mat.metallic = 0.35;
        mat.roughness = 0.45;
        mat.bumpTexture = bump;
      } else if (origName.includes('engine') || origName.includes('nozzle') || origName.includes('bell')) {
        mat.albedoColor = new BABYLON.Color3(0.24, 0.26, 0.30);
        mat.metallic = 0.92;
        mat.roughness = 0.24;
      } else if (origName.includes('titanium') || origName.includes('metal')) {
        mat.albedoColor = new BABYLON.Color3(0.48, 0.52, 0.58);
        mat.metallic = 0.88;
        mat.roughness = 0.22;
      } else if (origName.includes('gold')) {
        mat.albedoColor = new BABYLON.Color3(0.95, 0.76, 0.22);
        mat.metallic = 0.96;
        mat.roughness = 0.16;
      } else {
        mat.albedoTexture = texture;
        mat.bumpTexture = bump;
        mat.bumpTexture.level = 0.28;
        mat.albedoColor = this.baseColor.clone();
        mat.metallic = 0.28;
        mat.roughness = 0.32;
        this.finishMaterials.push(mat);
        if (isStage2) this.s2HullMaterials.push(mat);
        else this.s1HullMaterials.push(mat);
      }
      mesh.material = mat;
    });
  }

  createHardware() {
    const carbonMat = new BABYLON.PBRMaterial('FlightCarbonHardware', this.scene);
    carbonMat.albedoColor = new BABYLON.Color3(0.14, 0.16, 0.20);
    carbonMat.metallic = 0.45;
    carbonMat.roughness = 0.38;

    const titaniumMat = new BABYLON.PBRMaterial('FlightTitaniumHardware', this.scene);
    titaniumMat.albedoColor = new BABYLON.Color3(0.50, 0.54, 0.60);
    titaniumMat.metallic = 0.90;
    titaniumMat.roughness = 0.22;

    const legHingeY = 3.2;
    const finY = this.stage1Height - 2.6;

    for (let i = 0; i < 4; i++) {
      // Patas desplegables montadas a 45° respecto a las aletas
      const legAngle = (i * Math.PI) / 2 + Math.PI / 4;
      const pivot = new BABYLON.TransformNode(`LandingLeg_${i}`, this.scene);
      pivot.parent = this.rootNodeS1;
      pivot.position.set(Math.cos(legAngle) * 1.92, legHingeY, Math.sin(legAngle) * 1.92);
      pivot.rotation.y = -legAngle;

      // Brazo principal en posición plegada hacia arriba a lo largo del fuselaje (+Y);
      // al abrir (rotation.z = -1.95 rad) gira hacia afuera y abajo tocando el suelo en y ≈ 0!
      const leg = BABYLON.MeshBuilder.CreateCylinder(`Leg_${i}`, {
        height: 5.8, diameterTop: 0.24, diameterBottom: 0.44, tessellation: 10
      }, this.scene);
      leg.parent = pivot;
      leg.position.y = 2.9;
      leg.material = carbonMat;
      this.legMeshes.push(pivot);

      const foot = BABYLON.MeshBuilder.CreateCylinder(`Foot_${i}`, {
        height: 0.22, diameter: 1.25, tessellation: 14
      }, this.scene);
      foot.parent = pivot;
      foot.position.y = 5.85;
      foot.material = titaniumMat;

      const strut = BABYLON.MeshBuilder.CreateCylinder(`Strut_${i}`, {
        height: 3.4, diameter: 0.14, tessellation: 8
      }, this.scene);
      strut.parent = pivot;
      strut.position.set(-0.35, 2.2, 0);
      strut.rotation.z = 0.22;
      strut.material = titaniumMat;
      this.strutMeshes.push(strut);

      // Aleta de rejilla (Grid Fin) de titanio con marco y retícula interna
      const finAngle = (i * Math.PI) / 2;
      const finRoot = new BABYLON.TransformNode(`GridFin_${i}`, this.scene);
      finRoot.parent = this.rootNodeS1;
      finRoot.position.set(Math.cos(finAngle) * 2.02, finY, Math.sin(finAngle) * 2.02);
      finRoot.rotation.y = -finAngle;

      const finFrame = BABYLON.MeshBuilder.CreateBox(`GridFinFrame_${i}`, {
        width: 1.8, height: 0.16, depth: 1.55
      }, this.scene);
      finFrame.position.x = 0.9;
      finFrame.parent = finRoot;
      finFrame.material = titaniumMat;

      for (let b = -1; b <= 1; b++) {
        const barZ = BABYLON.MeshBuilder.CreateBox(`GridFinBarZ_${i}_${b}`, {
          width: 1.65, height: 0.22, depth: 0.07
        }, this.scene);
        barZ.position.set(0.9, 0, b * 0.42);
        barZ.parent = finRoot;
        barZ.material = carbonMat;

        const barX = BABYLON.MeshBuilder.CreateBox(`GridFinBarX_${i}_${b}`, {
          width: 0.07, height: 0.22, depth: 1.45
        }, this.scene);
        barX.position.set(0.9 + b * 0.42, 0, 0);
        barX.parent = finRoot;
        barX.material = carbonMat;
      }

      this.gridFinMeshes.push(finRoot);
    }
  }

  createPlumeMeshes() {
    const buildPlumeGroup = (name, parent, diamondCount) => {
      const root = new BABYLON.TransformNode(name, this.scene);
      root.parent = parent;
      root.position.y = 0.15;

      const outerMat = new BABYLON.StandardMaterial(`${name}_OuterMat`, this.scene);
      outerMat.emissiveColor = new BABYLON.Color3(1.0, 0.45, 0.1);
      outerMat.alpha = 0.65;
      outerMat.disableLighting = true;
      outerMat.backFaceCulling = false;

      const outerCone = BABYLON.MeshBuilder.CreateCylinder(`${name}_Outer`, {
        height: 13.5, diameterTop: 2.3, diameterBottom: 0.32, tessellation: 20
      }, this.scene);
      outerCone.parent = root;
      outerCone.position.y = -6.75;
      outerCone.material = outerMat;

      const coreMat = new BABYLON.StandardMaterial(`${name}_CoreMat`, this.scene);
      coreMat.emissiveColor = new BABYLON.Color3(1.0, 0.95, 0.84);
      coreMat.alpha = 0.92;
      coreMat.disableLighting = true;

      const coreCone = BABYLON.MeshBuilder.CreateCylinder(`${name}_Core`, {
        height: 7.2, diameterTop: 1.25, diameterBottom: 0.12, tessellation: 16
      }, this.scene);
      coreCone.parent = root;
      coreCone.position.y = -3.6;
      coreCone.material = coreMat;

      const diamonds = [];
      for (let d = 0; d < diamondCount; d++) {
        const dm = BABYLON.MeshBuilder.CreateSphere(`${name}_Diamond_${d}`, { diameter: 1.0, segments: 12 }, this.scene);
        dm.parent = root;
        dm.position.y = -1.7 - d * 2.15;
        dm.scaling.set(0.72 - d * 0.11, 1.35 - d * 0.15, 0.72 - d * 0.11);
        dm.material = coreMat;
        diamonds.push(dm);
      }

      root.setEnabled(false);
      return { root, outerMat, coreMat, diamonds };
    };

    this.plumeMeshS1 = buildPlumeGroup('Plume3D_S1', this.rootNodeS1, 4);
    this.plumeMeshS2 = buildPlumeGroup('Plume3D_S2', this.rootNodeS2, 2);
  }

  createFlightEffects() {
    this.vaporCone = BABYLON.MeshBuilder.CreateCylinder('TransonicVaporCone', {
      height: 7.5, diameterTop: 1.6, diameterBottom: 15.0, tessellation: 32, openEnded: true
    }, this.scene);
    this.vaporCone.parent = this.rootNodeS1;
    this.vaporCone.position.y = this.stage1Height - 4;
    const vaporMat = new BABYLON.StandardMaterial('VaporConeMat', this.scene);
    vaporMat.emissiveColor = new BABYLON.Color3(0.86, 0.93, 1.0);
    vaporMat.alpha = 0;
    vaporMat.disableLighting = true;
    vaporMat.backFaceCulling = false;
    this.vaporCone.material = vaporMat;
    this.vaporCone.setEnabled(false);

    this.reentryShell = BABYLON.MeshBuilder.CreateCylinder('ReentryPlasmaShell', {
      height: 11, diameterTop: 6.0, diameterBottom: 4.3, tessellation: 28, openEnded: true
    }, this.scene);
    this.reentryShell.parent = this.rootNodeS1;
    this.reentryShell.position.y = 4.2;
    const plasmaMat = new BABYLON.StandardMaterial('ReentryPlasmaMat', this.scene);
    plasmaMat.emissiveColor = new BABYLON.Color3(1.0, 0.36, 0.08);
    plasmaMat.alpha = 0;
    plasmaMat.disableLighting = true;
    plasmaMat.backFaceCulling = false;
    this.reentryShell.material = plasmaMat;
    this.reentryShell.setEnabled(false);

    // Escudo de plasma de reentrada lunar para Etapa 2 / Cápsula (material propio independiente de S1)
    this.reentryShellS2 = BABYLON.MeshBuilder.CreateCylinder('ReentryPlasmaShellS2', {
      height: 11, diameterTop: 5.2, diameterBottom: 4.0, tessellation: 24, openEnded: true
    }, this.scene);
    this.reentryShellS2.parent = this.rootNodeS2;
    this.reentryShellS2.position.y = 4.2;
    this.reentryShellS2.material = plasmaMat.clone('ReentryPlasmaMatS2');
    this.reentryShellS2.setEnabled(false);

    this.fireballMesh = BABYLON.MeshBuilder.CreateSphere('ExplosionFireball', { diameter: 5, segments: 20 }, this.scene);
    this.fireballMesh.parent = this.rootNodeS1;
    this.fireballMesh.position.y = 14;
    const fbMat = new BABYLON.StandardMaterial('FireballMat', this.scene);
    fbMat.emissiveColor = new BABYLON.Color3(1.0, 0.56, 0.14);
    fbMat.alpha = 0.92;
    fbMat.disableLighting = true;
    this.fireballMesh.material = fbMat;
    this.fireballMesh.setEnabled(false);

    this.shockRing = BABYLON.MeshBuilder.CreateTorus('ExplosionShockRing', { diameter: 7, thickness: 0.55, tessellation: 36 }, this.scene);
    this.shockRing.parent = this.rootNodeS1;
    this.shockRing.position.y = 14;
    const ringMat = new BABYLON.StandardMaterial('ShockRingMat', this.scene);
    ringMat.emissiveColor = new BABYLON.Color3(1.0, 0.86, 0.56);
    ringMat.alpha = 0.85;
    ringMat.disableLighting = true;
    this.shockRing.material = ringMat;
    this.shockRing.setEnabled(false);
  }

  applyFuelColors(fuelS1, fuelS2 = fuelS1) {
    const byFuel = (fuel) => ({
      METLOX: {
        outer: new BABYLON.Color3(0.24, 0.56, 1.0),
        core: new BABYLON.Color3(0.84, 0.96, 1.0),
        p1: new BABYLON.Color4(0.25, 0.65, 1.0, 1.0),
        p2: new BABYLON.Color4(0.62, 0.88, 1.0, 0.85)
      },
      HYDROLOX: {
        outer: new BABYLON.Color3(0.48, 0.8, 1.0),
        core: new BABYLON.Color3(0.95, 0.98, 1.0),
        p1: new BABYLON.Color4(0.68, 0.9, 1.0, 0.88),
        p2: new BABYLON.Color4(0.85, 0.95, 1.0, 0.65)
      },
      KEROLOX: {
        outer: new BABYLON.Color3(1.0, 0.46, 0.08),
        core: new BABYLON.Color3(1.0, 0.95, 0.8),
        p1: new BABYLON.Color4(1.0, 0.58, 0.14, 1.0),
        p2: new BABYLON.Color4(1.0, 0.85, 0.45, 0.85)
      }
    }[fuel] || {
      outer: new BABYLON.Color3(1.0, 0.46, 0.08),
      core: new BABYLON.Color3(1.0, 0.95, 0.8),
      p1: new BABYLON.Color4(1.0, 0.58, 0.14, 1.0),
      p2: new BABYLON.Color4(1.0, 0.85, 0.45, 0.85)
    });

    const p1 = byFuel(fuelS1);
    const p2 = byFuel(fuelS2);
    if (this.plumeMeshS1) {
      this.plumeMeshS1.outerMat.emissiveColor.copyFrom(p1.outer);
      this.plumeMeshS1.coreMat.emissiveColor.copyFrom(p1.core);
    }
    if (this.plumeMeshS2) {
      this.plumeMeshS2.outerMat.emissiveColor.copyFrom(p2.outer);
      this.plumeMeshS2.coreMat.emissiveColor.copyFrom(p2.core);
    }
    return { p1, p2 };
  }

  setupRealisticParticles(fuelS1, fuelS2 = 'HYDROLOX') {
    this.particles.forEach((p) => p.dispose());
    this.particles = [];
    this.particleTexture?.dispose();

    const texture = new BABYLON.DynamicTexture('FlightPlume', { width: 64, height: 64 }, this.scene, false);
    const ctx = texture.getContext();
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,225,140,0.9)');
    g.addColorStop(0.65, 'rgba(255,120,30,0.35)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    texture.update();
    this.particleTexture = texture;

    const { p1, p2 } = this.applyFuelColors(fuelS1, fuelS2);

    const make = (name, root, smoke = false, pal = p1) => {
      const p = new BABYLON.ParticleSystem(name, smoke ? 900 : 1000, this.scene);
      p.particleTexture = texture;
      p.emitter = root;
      p.minEmitBox = new BABYLON.Vector3(-0.85, 0, -0.85);
      p.maxEmitBox = new BABYLON.Vector3(0.85, 0.35, 0.85);
      p.minLifeTime = smoke ? 0.8 : 0.16;
      p.maxLifeTime = smoke ? 2.6 : 0.55;
      p.minSize = smoke ? 2.4 : 0.55;
      p.maxSize = smoke ? 7.8 : 2.6;
      p.direction1 = smoke ? new BABYLON.Vector3(-4.5, -12, -4.5) : new BABYLON.Vector3(-1.4, -24, -1.4);
      p.direction2 = smoke ? new BABYLON.Vector3(4.5, -22, 4.5) : new BABYLON.Vector3(1.4, -36, 1.4);
      p.emitRate = 0;
      p.blendMode = smoke ? BABYLON.ParticleSystem.BLENDMODE_STANDARD : BABYLON.ParticleSystem.BLENDMODE_ADD;
      p.color1 = smoke ? new BABYLON.Color4(0.82, 0.85, 0.90, 0.4) : pal.p1;
      p.color2 = smoke ? new BABYLON.Color4(0.62, 0.66, 0.72, 0.24) : pal.p2;
      p.colorDead = new BABYLON.Color4(0.15, 0.15, 0.18, 0);
      p.start();
      this.particles.push(p);
      return p;
    };

    this.plumeS1 = make('Fire_S1', this.rootNodeS1, false, p1);
    this.plumeS2 = make('Fire_Upper', this.rootNodeS2, false, p2);
    this.smoke = make('Smoke', this.rootNodeS1, true, p1);

    this.reentrySparks = make('ReentrySparks', this.rootNodeS1, false, p1);
    this.reentrySparks.minEmitBox = new BABYLON.Vector3(-2.0, 0, -2.0);
    this.reentrySparks.maxEmitBox = new BABYLON.Vector3(2.0, 5, 2.0);
    this.reentrySparks.direction1 = new BABYLON.Vector3(-3, 8, -3);
    this.reentrySparks.direction2 = new BABYLON.Vector3(3, 18, 3);
    this.reentrySparks.color1 = new BABYLON.Color4(1.0, 0.45, 0.1, 0.9);
    this.reentrySparks.color2 = new BABYLON.Color4(1.0, 0.22, 0.05, 0.6);

    this.rcsPuffs = make('RCS_Puffs', this.rootNodeS1, true, p1);
    this.rcsPuffs.minEmitBox = new BABYLON.Vector3(-1.8, this.stage1Height - 4, -1.8);
    this.rcsPuffs.maxEmitBox = new BABYLON.Vector3(1.8, this.stage1Height - 2, 1.8);
    this.rcsPuffs.direction1 = new BABYLON.Vector3(-7, 1, -7);
    this.rcsPuffs.direction2 = new BABYLON.Vector3(7, 3, 7);
    this.rcsPuffs.minSize = 0.6;
    this.rcsPuffs.maxSize = 1.8;
    this.rcsPuffs.minLifeTime = 0.15;
    this.rcsPuffs.maxLifeTime = 0.45;
    this.rcsPuffs.color1 = new BABYLON.Color4(0.92, 0.96, 1.0, 0.48);

    this.explosionPlume = make('Explosion', this.rootNodeS1, false, p1);
    this.explosionPlume.direction1 = new BABYLON.Vector3(-24, -10, -24);
    this.explosionPlume.direction2 = new BABYLON.Vector3(24, 28, 24);
    this.explosionPlume.maxSize = 16;
  }

  setFinish(color, intensity = 1) {
    this.baseColor = BABYLON.Color3.FromHexString(color);
    this.finishMaterials?.forEach((m) => (m.albedoColor = this.baseColor.clone()));
    this.plumeIntensity = intensity;
  }

  detachModularParts() {
    if (!this._attachedSaturn) return;
    const saturn = this._attachedSaturn;
    saturn.parts.forEach((part) => {
      part.node.parent = saturn.rocketRoot;
      part.node.position.set(0, part.targetY, 0);
      part.node.rotation.set(0, 0, 0);
      part.node.rotationQuaternion = null;
      part.currentY = part.targetY;
    });
    this._attachedSaturn = null;
    this.modularMode = false;
    this._modularBlast = [];
  }

  _configureHardwarePlacement(isModular, s1BaseScale = 1, s1TankScale = 1, assembled = null) {
    const legR = isModular ? 3.45 * s1BaseScale : 1.92;
    const legY = isModular ? 3.8 : 3.2;
    const finR = isModular ? 3.30 * s1TankScale : 2.02;
    const finY = isModular ? 26.2 : (this.stage1Height - 2.6);
    const hasBase = !assembled || assembled[0] !== false;
    const hasTank = !assembled || assembled[1] !== false;

    for (let i = 0; i < 4; i++) {
      const legAngle = (i * Math.PI) / 2 + Math.PI / 4;
      const legPivot = this.legMeshes[i];
      if (legPivot) {
        legPivot.position.set(Math.cos(legAngle) * legR, legY, Math.sin(legAngle) * legR);
        legPivot.setEnabled(hasBase);
      }
      const finAngle = (i * Math.PI) / 2;
      const finRoot = this.gridFinMeshes[i];
      if (finRoot) {
        finRoot.position.set(Math.cos(finAngle) * finR, finY, Math.sin(finAngle) * finR);
        finRoot.setEnabled(hasTank);
      }
    }
  }

  configure(config, saturnModel = null, options = {}) {
    this.detachModularParts();
    const scales = { A: 1, B: 0.84, C: 1.18 };
    const variants = config.variants || Array(9).fill('A');
    const assembled = Array.isArray(config.assembled) ? config.assembled : Array(9).fill(true);
    const isModular = Boolean(saturnModel && (
      options.forceModular ||
      assembled.some((a) => !a) ||
      variants.some((v) => v !== 'A') ||
      options.looseParts?.size > 0
    ));

    this.modularMode = isModular;

    if (isModular) {
      this._attachedSaturn = saturnModel;
      saturnModel.rocketRoot.setEnabled(true);
      saturnModel.rocketRoot.position.set(0, 0, 0);
      this.stage2Anchor.position.set(0, 31.75, 0);
      this.rootNodeS1.scaling.set(1, 1, 1);
      this.rootNodeS2.scaling.set(1, 1, 1);
      if (this.plumeMeshS1?.root) this.plumeMeshS1.root.position.y = -0.3;
      if (this.plumeMeshS2?.root) this.plumeMeshS2.root.position.y = -2.2;
      this.stageMeshes?.flat().forEach((m) => m.setEnabled(false));

      saturnModel.parts.forEach((part, idx) => {
        part.node.parent = idx <= 2 ? this.modularS1Root : this.modularS2Root;
        const loose = options.looseParts?.get?.(idx);
        const visible = Boolean(assembled[idx] || loose);
        part.node.setEnabled(visible);
        part.node.rotation.set(0, 0, loose ? (idx % 2 === 0 ? 0.08 : -0.08) : 0);
        part.node.rotationQuaternion = null;
        if (loose) {
          part.node.position.set(Math.max(-2.6, Math.min(2.6, loose.x * 0.2)), loose.y, 0);
        } else {
          part.node.position.set(0, part.targetY, 0);
        }
      });

      const s1BaseScale = scales[variants[0] || 'A'] || 1;
      const s1TankScale = scales[variants[1] || 'A'] || 1;
      this._configureHardwarePlacement(true, s1BaseScale, s1TankScale, assembled);
      if (this.reentryShell) {
        this.reentryShell.scaling.set(1.55 * s1TankScale, 1, 1.55 * s1TankScale);
      }
    } else {
      const s1Scale = scales[variants[0] || 'A'] || 1;
      const s2Scale = scales[variants[3] || 'A'] || 1;
      this.stage2Anchor.position.set(0, this.stage1StackHeight, 0);
      this.rootNodeS1.scaling.set(s1Scale, 1, s1Scale);
      this.rootNodeS2.scaling.set(s2Scale, 1, s2Scale);
      if (this.plumeMeshS1?.root) this.plumeMeshS1.root.position.y = 0.15;
      if (this.plumeMeshS2?.root) this.plumeMeshS2.root.position.y = 0.15;
      if (this.reentryShell) this.reentryShell.scaling.set(1, 1, 1);

      const hasS1 = assembled[0] || assembled[1];
      const hasS2 = assembled[3] || assembled[5] || assembled[7] || assembled[8];
      this.stageMeshes?.[0]?.forEach((m) => m.setEnabled(Boolean(hasS1)));
      this.stageMeshes?.[1]?.forEach((m) => m.setEnabled(Boolean(hasS2)));
      this._configureHardwarePlacement(false, 1, 1, assembled);
    }

    const fuelS1 = config.fuels?.[0] || 'KEROLOX';
    const fuelS2 = config.fuels?.[3] || 'HYDROLOX';
    this.setupRealisticParticles(fuelS1, fuelS2);
  }

  resetPositions() {
    this.detachModularParts();
    this._configureHardwarePlacement(false, 1, 1, null);
    this.active = false;
    this.exploded = false;
    this.lastTime = 0;
    this.sootFactor = 0;
    this._explosionAge = 0;
    this.stage2Anchor.position.set(0, this.stage1StackHeight, 0);
    if (this.plumeMeshS1?.root) this.plumeMeshS1.root.position.y = 0.15;
    if (this.plumeMeshS2?.root) this.plumeMeshS2.root.position.y = 0.15;
    if (this.reentryShell) this.reentryShell.scaling.set(1, 1, 1);
    this.rootNodeS1.setEnabled(false);
    this.rootNodeS2.setEnabled(false);
    this.rootNodeS1.scaling.set(1, 1, 1);
    this.rootNodeS2.scaling.set(1, 1, 1);
    this.rootNodeS1.position.set(0, 0, 0);
    this.rootNodeS1.rotation.set(0, 0, 0);
    this.rootNodeS1.rotationQuaternion = BABYLON.Quaternion.Identity();
    this.rootNodeS2.position.set(0, this.stage1StackHeight, 0);
    this.rootNodeS2.rotation.set(0, 0, 0);
    this.rootNodeS2.rotationQuaternion = BABYLON.Quaternion.Identity();
    this.stageMeshes?.flat().forEach((m) => m.setEnabled(true));

    this.plumeMeshS1?.root.setEnabled(false);
    this.plumeMeshS2?.root.setEnabled(false);
    this.vaporCone?.setEnabled(false);
    this.reentryShell?.setEnabled(false);
    this.reentryShellS2?.setEnabled(false);
    this.fireballMesh?.setEnabled(false);
    this._s1Quat = BABYLON.Quaternion.Identity();
    this._s2Quat = BABYLON.Quaternion.Identity();
    this._collapseAngle = 0;
    this._lunarTrailPts = [];
    if (this._lunarTrailMesh) {
      this._lunarTrailMesh.dispose();
      this._lunarTrailMesh = null;
    }
    this.shockRing?.setEnabled(false);
    this.finishMaterials?.forEach((m) => (m.albedoColor = this.baseColor.clone()));
    this.particles.forEach((p) => {
      p.emitRate = 0;
      p.reset();
      p.start();
    });
    // Patas plegadas hacia arriba (+Y) contra el fuselaje (z=0), aletas plegadas (z=1.48)
    this.legMeshes.forEach((p) => (p.rotation.z = 0));
    this.gridFinMeshes.forEach((fin) => {
      fin.rotation.z = 1.48;
      fin.rotation.x = 0;
    });
  }

  updatePlumeVisual(pg, throttle, altitudeMeters) {
    if (!pg) return;
    if (throttle <= 0.01) {
      pg.root.setEnabled(false);
      return;
    }
    pg.root.setEnabled(true);
    const flicker = 0.92 + Math.sin(this._flickerPhase * 1.7) * 0.05 + Math.random() * 0.08;
    const vacuumExpand = 1 + Math.min(2.2, Math.max(0, altitudeMeters / 35000));
    const lenScale = (0.45 + 0.85 * throttle) * this.plumeIntensity * flicker;
    const radScale = (0.7 + 0.45 * throttle) * vacuumExpand;
    pg.root.scaling.set(radScale, lenScale, radScale);
    pg.outerMat.alpha = Math.max(0.22, 0.66 - (vacuumExpand - 1) * 0.16);

    pg.diamonds.forEach((dm, idx) => {
      const pulse = 0.85 + 0.25 * Math.sin(this._flickerPhase * 2.4 + idx * 1.1);
      dm.setEnabled(vacuumExpand < 2.1);
      dm.scaling.set(0.75 * pulse, 1.35 * pulse, 0.75 * pulse);
    });
  }

  update(physics) {
    if (!physics.started) return;
    this.active = true;
    this.rootNodeS1.setEnabled(true);
    this.rootNodeS2.setEnabled(true);

    const toScene = (b) => new BABYLON.Vector3(b.downrange / 250, Math.max(0, b.altitude / 250), b.crossrange / 250);
    const renderDt = Math.min(0.05, Math.max(0.005, (this.scene?.getEngine()?.getDeltaTime() || 16) / 1000));
    const dt = Math.max(0, physics.time - this.lastTime);
    this.lastTime = physics.time;
    this._flickerPhase += renderDt * 28;

    const s1 = physics.s1;
    const s2 = physics.s2;
    const isLunar = physics.params?.missionMode === 'lunar' || physics.missionMode === 'lunar';

    // Quaternion de arco más corto desde eje local del cohete +Y hacia dirección 3D (cero bloqueo de cardán o saltos a 0°)
    const quatFromUpDir = (dirVec) => {
      const len = dirVec.length();
      if (len < 1e-5) return BABYLON.Quaternion.Identity();
      const d = dirVec.scale(1 / len);
      const up = new BABYLON.Vector3(0, 1, 0);
      const dot = Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(up, d)));
      if (dot > 0.9999) return BABYLON.Quaternion.Identity();
      if (dot < -0.9999) return BABYLON.Quaternion.RotationAxis(new BABYLON.Vector3(0, 0, 1), Math.PI);
      const axis = BABYLON.Vector3.Cross(up, d);
      if (axis.lengthSquared() < 1e-8) return BABYLON.Quaternion.Identity();
      axis.normalize();
      return BABYLON.Quaternion.RotationAxis(axis, Math.acos(dot));
    };

    const slerpAlpha = Math.min(1, renderDt * 7.5);
    if (!this.rootNodeS1.rotationQuaternion) this.rootNodeS1.rotationQuaternion = BABYLON.Quaternion.Identity();
    if (!this.rootNodeS2.rotationQuaternion) this.rootNodeS2.rotationQuaternion = BABYLON.Quaternion.Identity();

    // 1. Orientación y posición suavizada de Etapa 1
    this.rootNodeS1.position.copyFrom(toScene(s1));
    let s1Up;
    if (physics.collapsed) {
      this._collapseAngle = Math.min(1.45, this._collapseAngle + renderDt * 1.4);
      s1Up = new BABYLON.Vector3(-Math.sin(this._collapseAngle), Math.cos(this._collapseAngle), 0);
    } else if (!physics.isSeparated) {
      const pRad = ((s1.pitch ?? 90) * Math.PI) / 180;
      const yRad = ((s1.yaw ?? 0) * Math.PI) / 180;
      s1Up = new BABYLON.Vector3(Math.cos(pRad) * Math.cos(yRad), Math.sin(pRad), Math.cos(pRad) * Math.sin(yRad));
    } else if (s1.hasLanded) {
      s1Up = new BABYLON.Vector3(0, 1, 0);
    } else if (s1.phase === 'BOOSTER_FLIP') {
      const vxSign = s1.vx >= 0 ? 1 : -1;
      s1Up = new BABYLON.Vector3(-vxSign * 0.28, 0.96, 0);
    } else if (s1.thrust > 10 && s1.forceDir) {
      s1Up = new BABYLON.Vector3(s1.forceDir.x, Math.max(0.55, s1.forceDir.y), s1.forceDir.z);
    } else if (s1.vy < -40 && s1.altitude < 60000) {
      // Planeo aerodinámico cola-primero alineado contra la corriente de aire
      const spd = Math.max(1, s1.velocity);
      s1Up = new BABYLON.Vector3((-s1.vx / spd) * 0.45, Math.max(0.65, -s1.vy / spd), (-s1.vz / spd) * 0.45);
    } else {
      s1Up = new BABYLON.Vector3(
        Math.max(-0.22, Math.min(0.22, -(s1.vx || 0) * 0.0005)),
        1,
        Math.max(-0.22, Math.min(0.22, -(s1.vz || 0) * 0.0005))
      );
    }
    const s1TargetQuat = quatFromUpDir(s1Up);
    if (dt === 0 && physics.time < 0.1) {
      this._s1Quat.copyFrom(s1TargetQuat);
    } else {
      BABYLON.Quaternion.SlerpToRef(this._s1Quat, s1TargetQuat, slerpAlpha, this._s1Quat);
    }
    this.rootNodeS1.rotationQuaternion.copyFrom(this._s1Quat);
    this.rootNodeS1.computeWorldMatrix(true);

    // 2. Antes de separar, Etapa 2 sigue exactamente el marco rígido superior de Etapa 1 (cero quiebre)
    if (!physics.isSeparated) {
      this.stage2Anchor.computeWorldMatrix(true);
      this.rootNodeS2.position.copyFrom(this.stage2Anchor.getAbsolutePosition());
      this.rootNodeS2.rotationQuaternion.copyFrom(this.rootNodeS1.rotationQuaternion);
      this._s2Quat.copyFrom(this._s1Quat);
    } else {
      this.rootNodeS2.position.copyFrom(toScene(s2));
      let s2Up;
      if (physics.collapsed) {
        s2Up = new BABYLON.Vector3(Math.sin(this._collapseAngle), Math.cos(this._collapseAngle), 0);
      } else if (s2.hasLanded) {
        s2Up = new BABYLON.Vector3(0, 1, 0);
      } else if (s2.phase === 'BASE_LANDING') {
        const fd = s2.forceDir || { x: 0, y: 1, z: 0 };
        const verticalBlend = Math.max(0, Math.min(1, 1 - s2.altitude / 3200));
        s2Up = new BABYLON.Vector3(
          fd.x * (0.65 - 0.45 * verticalBlend),
          Math.max(0.55 + 0.4 * verticalBlend, fd.y),
          fd.z * (0.65 - 0.45 * verticalBlend)
        );
      } else if (s2.phase === 'EARTH_RETURN') {
        const spd = Math.max(1, s2.velocity);
        if (s2.altitude > 92000) {
          // En espacio profundo (regreso lunar exo-atmosférico): nariz siempre progrado siguiendo suavemente la trayectoria orbital
          s2Up = spd > 15
            ? new BABYLON.Vector3(s2.vx / spd, s2.vy / spd, s2.vz / spd)
            : new BABYLON.Vector3(0, 1, 0);
        } else if (s2.thrust > 10 && s2.forceDir) {
          s2Up = new BABYLON.Vector3(s2.forceDir.x, Math.max(0.22, s2.forceDir.y), s2.forceDir.z);
        } else if (s2.velocity > 35 && s2.vy < -10) {
          // Interfaz atmosférica (< 92 km): maniobra RCS para presentar escudo térmico/motores contra el flujo (-v)
          s2Up = new BABYLON.Vector3(-s2.vx / spd, Math.max(0.28, -s2.vy / spd), -s2.vz / spd);
        } else {
          s2Up = new BABYLON.Vector3(0, 1, 0);
        }
      } else if (s2.thrust > 10 && s2.forceDir) {
        s2Up = new BABYLON.Vector3(s2.forceDir.x, s2.forceDir.y, s2.forceDir.z);
      } else if (s2.velocity > 15) {
        s2Up = new BABYLON.Vector3(s2.vx || 0, s2.vy || 0, s2.vz || 0);
      } else {
        s2Up = new BABYLON.Vector3(0, 1, 0);
      }
      const s2TargetQuat = quatFromUpDir(s2Up);
      BABYLON.Quaternion.SlerpToRef(this._s2Quat, s2TargetQuat, slerpAlpha, this._s2Quat);
      this.rootNodeS2.rotationQuaternion.copyFrom(this._s2Quat);
    }

    // Estela orbital luminosa durante misión lunar para visualizar el trayecto completo de ida y vuelta
    if (isLunar && physics.isSeparated && physics.isRunning && !s2.hasLanded) {
      const pScene = this.rootNodeS2.position.clone();
      const lastPt = this._lunarTrailPts[this._lunarTrailPts.length - 1];
      if (!lastPt || BABYLON.Vector3.DistanceSquared(lastPt, pScene) > 144) {
        this._lunarTrailPts.push(pScene);
        if (this._lunarTrailPts.length > 320) this._lunarTrailPts.shift();
        if (this._lunarTrailPts.length >= 2) {
          if (!this._lunarTrailMesh) {
            this._lunarTrailMesh = BABYLON.MeshBuilder.CreateLines('LunarTrajectoryPath', {
              points: this._lunarTrailPts,
              updatable: false
            }, this.scene);
            this._lunarTrailMesh.color = new BABYLON.Color3(0.22, 0.85, 1.0);
            this._lunarTrailMesh.isPickable = false;
          } else {
            this._lunarTrailMesh.dispose();
            this._lunarTrailMesh = BABYLON.MeshBuilder.CreateLines('LunarTrajectoryPath', {
              points: this._lunarTrailPts,
              updatable: false
            }, this.scene);
            this._lunarTrailMesh.color = new BABYLON.Color3(0.22, 0.85, 1.0);
            this._lunarTrailMesh.isPickable = false;
          }
        }
      }
    }

    const speedFactor = physics.isRunning ? 0.012 : 0;
    this.particles.forEach((p) => (p.updateSpeed = speedFactor));

    const s1Burning = !physics.hasExploded && !s1.hasLanded && s1.throttle > 0.01;
    const s2Burning = !physics.hasExploded && physics.isSeparated && !s2.inOrbit && !s2.hasLanded && s2.throttle > 0.01;

    this.plumeS1.emitRate = s1Burning ? s1.throttle * 760 * this.plumeIntensity : 0;
    this.plumeS2.emitRate = s2Burning ? s2.throttle * 580 * this.plumeIntensity : 0;
    this.smoke.emitRate = s1Burning ? s1.throttle * 170 * Math.exp(-Math.max(0, s1.altitude) / 5500) : 0;

    // Diluvio de plataforma solo mientras el cohete despega cerca de y=0
    this.sceneManager?.towerRef?.setDelugeActive?.(s1Burning && s1.altitude < 450);

    this.updatePlumeVisual(this.plumeMeshS1, s1Burning ? s1.throttle : 0, s1.altitude);
    this.updatePlumeVisual(this.plumeMeshS2, s2Burning ? s2.throttle : 0, s2.altitude);

    // Cono de vapor transónico (Mach ~ 0.85 - 1.25 bajo 25 km)
    const mach = physics.telemetry?.mach || 0;
    if (this.vaporCone) {
      const transonic = mach >= 0.85 && mach <= 1.25 && s1.altitude < 25000 && !physics.hasExploded;
      this.vaporCone.setEnabled(transonic);
      if (transonic) {
        const bell = 1 - Math.abs(mach - 1.05) / 0.22;
        this.vaporCone.material.alpha = Math.max(0, Math.min(0.42, bell * 0.45));
        this.vaporCone.scaling.set(1 + Math.sin(this._flickerPhase) * 0.03, 1, 1 + Math.cos(this._flickerPhase) * 0.03);
      }
    }

    // Plasma y chispas de reentrada + hollín progresivo en Etapa 1
    const inReentry =
      physics.isSeparated &&
      !s1.hasLanded &&
      !physics.hasExploded &&
      (s1.phase === 'ENTRY_BURN' || (s1.wallK > 430 && s1.vy < -50));

    if (this.reentryShell) {
      this.reentryShell.setEnabled(inReentry);
      if (inReentry) {
        const heat = Math.min(1, Math.max(0.2, (s1.wallK - 350) / 450));
        this.reentryShell.material.alpha = 0.22 + heat * 0.45 + Math.random() * 0.08;
        this.reentrySparks.emitRate = 180 * heat;
        this.sootFactor = Math.min(0.32, this.sootFactor + dt * 0.015);
        this.s1HullMaterials?.forEach((m) => {
          m.albedoColor.set(
            this.baseColor.r * (1 - this.sootFactor),
            this.baseColor.g * (1 - this.sootFactor * 1.05),
            this.baseColor.b * (1 - this.sootFactor * 1.1)
          );
        });
      } else {
        this.reentrySparks.emitRate = 0;
      }
    }

    // RCS Cold-gas puffs durante maniobras de retorno
    if (this.rcsPuffs) {
      const maneuvering =
        physics.isSeparated &&
        !s1.hasLanded &&
        !physics.hasExploded &&
        (s1.phase === 'BOOSTBACK_BURN' || s1.phase === 'BOOSTER_FLIP' || s1.gridFinsActive);
      this.rcsPuffs.emitRate = maneuvering ? 30 : 0;
    }

    if (this.reentryShellS2) {
      const s2Reentry =
        physics.isSeparated &&
        !s2.hasLanded &&
        !physics.hasExploded &&
        s2.phase === 'EARTH_RETURN' &&
        s2.altitude < 76000 &&
        s2.velocity > 320 &&
        (s2.wallK > 340 || (s2.dynamicPressureQ || 0) > 1200);
      this.reentryShellS2.setEnabled(s2Reentry);
      if (s2Reentry) {
        const heat2 = Math.min(1, Math.max(0.24, (s2.wallK - 310) / 420));
        this.reentryShellS2.material.alpha = 0.28 + heat2 * 0.48 + Math.random() * 0.08;
      }
    }

    // Patas de aterrizaje (-1.92 rad abre desde +Y hacia afuera y abajo hasta el suelo) y aletas de rejilla animadas
    this.legMeshes.forEach((p) => {
      const target = s1.legsDeployed ? -1.92 : 0;
      p.rotation.z += (target - p.rotation.z) * Math.min(1, renderDt * 4.5);
    });
    this.gridFinMeshes.forEach((fin, i) => {
      const deployTarget = s1.gridFinsActive ? 0 : 1.48;
      fin.rotation.z += (deployTarget - fin.rotation.z) * Math.min(1, renderDt * 5.0);
      fin.rotation.x = (i % 2 ? 1 : -1) * (s1.finDeflection || 0);
    });

    // Explosión RUD con bola de fuego + onda expansiva + desintegración real del cohete armado
    if (physics.hasExploded && !this.exploded) {
      this.exploded = true;
      this._explosionAge = 0;
      this.explosionPlume.manualEmitCount = 900;
      this.plumeS1.emitRate = this.plumeS2.emitRate = this.smoke.emitRate = 0;
      this.plumeMeshS1?.root.setEnabled(false);
      this.plumeMeshS2?.root.setEnabled(false);
      this.fireballMesh?.setEnabled(true);
      this.shockRing?.setEnabled(true);

      if (this.modularMode && this._attachedSaturn) {
        this.legMeshes.forEach((p) => p.setEnabled(false));
        this.gridFinMeshes.forEach((p) => p.setEnabled(false));
        this._modularBlast = this._attachedSaturn.parts.map((part, idx) => {
          const angle = idx * 1.15 + Math.random() * 0.6;
          const speed = 10 + Math.random() * 16;
          return {
            part,
            vx: Math.cos(angle) * speed,
            vy: 8 + Math.random() * 18 + idx * 1.6,
            vz: Math.sin(angle) * speed,
            rx: (Math.random() - 0.5) * 3.8,
            ry: (Math.random() - 0.5) * 3.8,
            rz: (Math.random() - 0.5) * 3.8
          };
        });
      }
    }
    if (this.exploded) {
      this.explosionPlume.updateSpeed = 0.012;
      this._explosionAge += renderDt;
      const t = Math.min(1, this._explosionAge / 2.2);
      if (this.fireballMesh) {
        const s = 1 + t * 9.5;
        this.fireballMesh.scaling.set(s, s, s);
        this.fireballMesh.material.alpha = Math.max(0, 0.92 * (1 - t));
        if (t >= 1) this.fireballMesh.setEnabled(false);
      }
      if (this.shockRing) {
        const rs = 1 + t * 18;
        this.shockRing.scaling.set(rs, rs, 1);
        this.shockRing.material.alpha = Math.max(0, 0.8 * (1 - t));
        if (t >= 1) this.shockRing.setEnabled(false);
      }
      if (this._modularBlast?.length) {
        for (const item of this._modularBlast) {
          const n = item.part.node;
          if (!n.isEnabled()) continue;
          item.vy -= 22 * renderDt;
          n.position.x += item.vx * renderDt;
          n.position.y += item.vy * renderDt;
          n.position.z += item.vz * renderDt;
          n.rotation.x += item.rx * renderDt;
          n.rotation.y += item.ry * renderDt;
          n.rotation.z += item.rz * renderDt;
          const minY = item.part.id === 'part_base_s1' ? 1.5 : 0.8;
          const groundY = item.part.targetY >= 35 ? 32.5 : minY;
          if (n.position.y < groundY && this.rootNodeS1.position.y < 5) {
            n.position.y = groundY;
            item.vy = Math.abs(item.vy) * 0.25;
            item.vx *= 0.65;
            item.vz *= 0.65;
            item.rx *= 0.5;
            item.ry *= 0.5;
            item.rz *= 0.5;
          }
        }
      }
    }

    this.sceneManager.updateEngineLights(
      s1Burning ? s1.thrust : 0,
      s2Burning ? s2.thrust : 0,
      this.rootNodeS1.position,
      this.rootNodeS2.position
    );

    const mode = this.sceneManager.viewFocus;
    const followS2 = mode === 'STAGE2' || (mode === 'FULL' && isLunar && physics.isSeparated && (s1.hasLanded || s2.altitude > 130000 || s2.phase === 'LUNAR_TRANSFER' || s2.phase === 'LUNAR_FLYBY' || s2.phase === 'EARTH_RETURN' || s2.phase === 'BASE_LANDING' || s2.hasLanded));
    this.sceneManager.updateAtmosphere?.(followS2 ? s2.altitude : s1.altitude);

    if (mode !== 'PAD' && mode !== 'SHIP' && mode !== 'MOON' && this.sceneManager.camera) {
      const target = followS2 ? this.rootNodeS2.position : this.rootNodeS1.position;
      const yOff = followS2 ? 8 : (s1.hasLanded ? 12 : 16);
      const desired = target.add(new BABYLON.Vector3(0, yOff, 0));
      if (!this.active || dt <= 0) {
        this._camTarget.copyFrom(desired);
      } else {
        BABYLON.Vector3.LerpToRef(this._camTarget, desired, Math.min(1, renderDt * 12), this._camTarget);
      }
      this.sceneManager.camera.setTarget(this._camTarget);

      // En sobrevuelo lunar en modo Completo, ampliar suavemente el radio visual para enmarcar la nave y la Luna
      if (followS2 && isLunar && mode === 'FULL') {
        const wantRadius = s2.phase === 'LUNAR_FLYBY' ? 240 : (s2.phase === 'BASE_LANDING' || s2.hasLanded ? 92 : 155);
        this.sceneManager.camera.radius += (wantRadius - this.sceneManager.camera.radius) * Math.min(1, renderDt * 1.5);
      }
    }
    this.sceneManager.applyScreenShake(physics.isRunning && (s1Burning || s2Burning) ? physics.screenShakeIntensity : 0);
  }
}
