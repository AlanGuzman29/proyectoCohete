/**
 * Generador PBR de la Torre de Lanzamiento Roja (Launch Umbilical Tower - LUT),
 * Grúa martillo superior, tuberías criogénicas, brazos móviles, deflector de llamas,
 * sistema de diluvio de agua y plataforma MLP.
 * Proyecto: Simulación y Ensamblaje 3D de Cohete Orbital (Equipo 9)
 */

export class LaunchTowerManager {
  constructor(scene) {
    this.scene = scene;
    this.towerRoot = new BABYLON.TransformNode('Root_LaunchTower', this.scene);
    this.swingArms = [];
    this.holdClamps = [];
    this.beacons = [];
    this.armsRetracted = false;
    this.cryoVent = null;
    this.delugeSteam = null;
    this._beaconPhase = 0;

    this.buildMobileLauncherPlatform();
    this.buildRedTower();
    this.buildHammerheadCrane();
    this.buildVerticalPipes();
    this.buildSwingArms();
    this.buildCryoVentParticles();

    this.scene.onBeforeRenderObservable.add(() => {
      this._beaconPhase += 0.05;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(this._beaconPhase));
      this.beacons.forEach((b) => {
        if (b.material) b.material.emissiveColor.set(glow, 0.08 * glow, 0.06 * glow);
      });
    });
  }

  buildMobileLauncherPlatform() {
    const matPlatform = new BABYLON.PBRMaterial('MatMLP', this.scene);
    matPlatform.albedoColor = new BABYLON.Color3(0.24, 0.27, 0.31);
    matPlatform.metallic = 0.68;
    matPlatform.roughness = 0.48;

    const baseBox = BABYLON.MeshBuilder.CreateBox('MLP_Base', {
      width: 34,
      height: 3.4,
      depth: 38
    }, this.scene);
    baseBox.position.set(-6, -1.7, 0);
    baseBox.parent = this.towerRoot;
    baseBox.material = matPlatform;
    baseBox.receiveShadows = true;
    baseBox.isPickable = false;

    const holeCutter = BABYLON.MeshBuilder.CreateCylinder('MLP_ExhaustHole', {
      height: 3.7,
      diameter: 11.5,
      tessellation: 32
    }, this.scene);
    holeCutter.position.set(0, -1.7, 0);
    holeCutter.parent = this.towerRoot;
    const matHole = new BABYLON.PBRMaterial('MatHole', this.scene);
    matHole.albedoColor = new BABYLON.Color3(0.04, 0.05, 0.06);
    matHole.metallic = 0.2;
    matHole.roughness = 0.85;
    holeCutter.material = matHole;
    holeCutter.isPickable = false;

    const matPillar = new BABYLON.PBRMaterial('MatPillar', this.scene);
    matPillar.albedoColor = new BABYLON.Color3(0.18, 0.21, 0.25);
    matPillar.metallic = 0.78;
    matPillar.roughness = 0.42;

    const pillarCoords = [
      [-20, -2.5, -16], [-20, -2.5, 16],
      [-6, -2.5, -16], [-6, -2.5, 16],
      [8, -2.5, -16], [8, -2.5, 16]
    ];

    pillarCoords.forEach(([px, py, pz], idx) => {
      const pillar = BABYLON.MeshBuilder.CreateCylinder(`MLP_Pillar_${idx}`, {
        height: 2.2,
        diameter: 1.3
      }, this.scene);
      pillar.position.set(px, py, pz);
      pillar.parent = this.towerRoot;
      pillar.material = matPillar;
      pillar.isPickable = false;

      const foot = BABYLON.MeshBuilder.CreateBox(`MLP_Foot_${idx}`, {
        width: 2.4, height: 0.6, depth: 2.4
      }, this.scene);
      foot.position.set(px, py - 1.1, pz);
      foot.parent = this.towerRoot;
      foot.material = matPillar;
      foot.isPickable = false;
    });

    // Anillo de soporte PLANO en y = 0.15 (rotation.x = 0, sin pararse verticalmente)
    const mountRing = BABYLON.MeshBuilder.CreateTorus('RocketMountRing', {
      diameter: 9.2,
      thickness: 0.55,
      tessellation: 48
    }, this.scene);
    mountRing.position.set(0, 0.18, 0);
    mountRing.rotation.x = 0;
    mountRing.parent = this.towerRoot;
    mountRing.material = matPillar;
    mountRing.isPickable = false;

    // 4 Mordazas de sujeción (Hold-down clamps) en torno al anillo
    for (let i = 0; i < 4; i++) {
      const theta = i * (Math.PI / 2) + Math.PI / 4;
      const clampPivot = new BABYLON.TransformNode(`HoldClampPivot_${i}`, this.scene);
      clampPivot.position.set(Math.cos(theta) * 4.5, 0.45, Math.sin(theta) * 4.5);
      clampPivot.rotation.y = -theta;
      clampPivot.parent = this.towerRoot;

      const clampArm = BABYLON.MeshBuilder.CreateBox(`HoldClampArm_${i}`, {
        width: 1.6, height: 0.9, depth: 0.7
      }, this.scene);
      clampArm.position.set(-0.6, 0.35, 0);
      clampArm.parent = clampPivot;
      clampArm.material = matPillar;
      clampArm.isPickable = false;
      this.holdClamps.push(clampPivot);
    }
  }

  buildRedTower() {
    const matRedTower = new BABYLON.PBRMaterial('MatRedLUT', this.scene);
    matRedTower.albedoColor = new BABYLON.Color3(0.78, 0.15, 0.13);
    matRedTower.metallic = 0.45;
    matRedTower.roughness = 0.42;

    const towerX = -14.5;
    const towerZ = 0;
    const towerWidth = 7.6;
    const towerDepth = 7.6;
    const towerHeight = 78.0;
    const levels = 18;

    const colOffsets = [
      [-towerWidth / 2, -towerDepth / 2],
      [towerWidth / 2, -towerDepth / 2],
      [-towerWidth / 2, towerDepth / 2],
      [towerWidth / 2, towerDepth / 2]
    ];

    colOffsets.forEach(([cx, cz], idx) => {
      const col = BABYLON.MeshBuilder.CreateBox(`LUT_Col_${idx}`, {
        width: 0.85,
        height: towerHeight,
        depth: 0.85
      }, this.scene);
      col.position.set(towerX + cx, towerHeight / 2.0, towerZ + cz);
      col.parent = this.towerRoot;
      col.material = matRedTower;
      col.isPickable = false;
    });

    const matFloor = new BABYLON.PBRMaterial('MatFloorShared', this.scene);
    matFloor.albedoColor = new BABYLON.Color3(0.28, 0.31, 0.35);
    matFloor.metallic = 0.6;
    matFloor.roughness = 0.52;

    const levelHeight = towerHeight / levels;
    for (let l = 1; l <= levels; l++) {
      const ly = l * levelHeight;

      const beamFront = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_F_${l}`, { width: towerWidth, height: 0.45, depth: 0.45 }, this.scene);
      beamFront.position.set(towerX, ly, towerZ + towerDepth / 2);
      beamFront.parent = this.towerRoot;
      beamFront.material = matRedTower;
      beamFront.isPickable = false;

      const beamBack = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_B_${l}`, { width: towerWidth, height: 0.45, depth: 0.45 }, this.scene);
      beamBack.position.set(towerX, ly, towerZ - towerDepth / 2);
      beamBack.parent = this.towerRoot;
      beamBack.material = matRedTower;
      beamBack.isPickable = false;

      const beamLeft = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_L_${l}`, { width: 0.45, height: 0.45, depth: towerDepth }, this.scene);
      beamLeft.position.set(towerX - towerWidth / 2, ly, towerZ);
      beamLeft.parent = this.towerRoot;
      beamLeft.material = matRedTower;
      beamLeft.isPickable = false;

      const beamRight = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_R_${l}`, { width: 0.45, height: 0.45, depth: towerDepth }, this.scene);
      beamRight.position.set(towerX + towerWidth / 2, ly, towerZ);
      beamRight.parent = this.towerRoot;
      beamRight.material = matRedTower;
      beamRight.isPickable = false;

      const floorPlatform = BABYLON.MeshBuilder.CreateBox(`LUT_Floor_${l}`, {
        width: towerWidth - 0.8,
        height: 0.12,
        depth: towerDepth - 0.8
      }, this.scene);
      floorPlatform.position.set(towerX, ly - 0.2, towerZ);
      floorPlatform.parent = this.towerRoot;
      floorPlatform.material = matFloor;
      floorPlatform.isPickable = false;

      if (l % 2 === 0) {
        const diag1 = BABYLON.MeshBuilder.CreateCylinder(`LUT_Diag_A_${l}`, { height: levelHeight * 1.8, diameter: 0.24 }, this.scene);
        diag1.position.set(towerX, ly - levelHeight / 2, towerZ + towerDepth / 2);
        diag1.rotation.z = Math.PI / 4;
        diag1.parent = this.towerRoot;
        diag1.material = matRedTower;
        diag1.isPickable = false;

        const diag2 = BABYLON.MeshBuilder.CreateCylinder(`LUT_Diag_B_${l}`, { height: levelHeight * 1.8, diameter: 0.24 }, this.scene);
        diag2.position.set(towerX, ly - levelHeight / 2, towerZ + towerDepth / 2);
        diag2.rotation.z = -Math.PI / 4;
        diag2.parent = this.towerRoot;
        diag2.material = matRedTower;
        diag2.isPickable = false;
      }
    }
  }

  buildHammerheadCrane() {
    const matGreenCrane = new BABYLON.PBRMaterial('MatHammerheadCrane', this.scene);
    matGreenCrane.albedoColor = new BABYLON.Color3(0.32, 0.4, 0.26);
    matGreenCrane.metallic = 0.55;
    matGreenCrane.roughness = 0.42;

    const craneTopY = 79.5;
    const towerX = -14.5;

    const machineHouse = BABYLON.MeshBuilder.CreateBox('Crane_MachineryHouse', {
      width: 7.2, height: 4.0, depth: 6.5
    }, this.scene);
    machineHouse.position.set(towerX - 1.0, craneTopY + 2.0, 0);
    machineHouse.parent = this.towerRoot;
    machineHouse.material = matGreenCrane;
    machineHouse.isPickable = false;

    const jibArm = BABYLON.MeshBuilder.CreateBox('Crane_JibArm', {
      width: 27.0, height: 2.8, depth: 2.5
    }, this.scene);
    jibArm.position.set(towerX + 7.5, craneTopY + 3.8, 0);
    jibArm.parent = this.towerRoot;
    jibArm.material = matGreenCrane;
    jibArm.isPickable = false;

    const tie1 = BABYLON.MeshBuilder.CreateCylinder('Crane_Tie_1', { height: 9.0, diameter: 0.22 }, this.scene);
    tie1.position.set(towerX + 2.0, craneTopY + 6.0, 0);
    tie1.rotation.z = Math.PI / 4;
    tie1.parent = this.towerRoot;
    tie1.material = matGreenCrane;
    tie1.isPickable = false;

    const beaconMat = new BABYLON.StandardMaterial('CraneBeaconMat', this.scene);
    beaconMat.emissiveColor = new BABYLON.Color3(1.0, 0.15, 0.1);
    beaconMat.disableLighting = true;

    const beaconCoords = [
      [towerX - 1.0, craneTopY + 4.5, 0],
      [towerX + 20.5, craneTopY + 5.6, 0]
    ];
    beaconCoords.forEach(([bx, by, bz], idx) => {
      const beacon = BABYLON.MeshBuilder.CreateSphere(`CraneBeacon_${idx}`, { diameter: 0.9 }, this.scene);
      beacon.position.set(bx, by, bz);
      beacon.parent = this.towerRoot;
      beacon.material = beaconMat;
      beacon.isPickable = false;
      this.beacons.push(beacon);
    });
  }

  buildVerticalPipes() {
    const matPipes = new BABYLON.PBRMaterial('MatVerticalPipes', this.scene);
    matPipes.albedoColor = new BABYLON.Color3(0.84, 0.88, 0.92);
    matPipes.metallic = 0.85;
    matPipes.roughness = 0.25;

    const towerX = -14.5;
    for (let p = 0; p < 6; p++) {
      const pz = -2.5 + p * 1.0;
      const pipe = BABYLON.MeshBuilder.CreateCylinder(`LUT_CryoPipe_${p}`, {
        height: 74.0,
        diameter: 0.45
      }, this.scene);
      pipe.position.set(towerX + 4.2, 39.0, pz);
      pipe.parent = this.towerRoot;
      pipe.material = matPipes;
      pipe.isPickable = false;
    }
  }

  buildSwingArms() {
    const matRed = this.scene.getMaterialByName('MatRedLUT');
    const matAccessRoom = new BABYLON.PBRMaterial('MatAccessWhite', this.scene);
    matAccessRoom.albedoColor = new BABYLON.Color3(0.92, 0.94, 0.96);
    matAccessRoom.metallic = 0.15;
    matAccessRoom.roughness = 0.35;

    const armHeights = [
      { y: 18.0, len: 10.5, name: 'Arm_Stage1' },
      { y: 38.0, len: 10.5, name: 'Arm_Stage2' },
      { y: 52.0, len: 11.2, name: 'Arm_Stage3' },
      { y: 64.5, len: 11.5, name: 'Arm_ApolloCrew' }
    ];

    armHeights.forEach((armInfo, idx) => {
      const pivot = new BABYLON.TransformNode(`Pivot_${armInfo.name}`, this.scene);
      pivot.position.set(-10.5, armInfo.y, 0);
      pivot.parent = this.towerRoot;

      const armMesh = BABYLON.MeshBuilder.CreateBox(`Mesh_${armInfo.name}`, {
        width: armInfo.len,
        height: 1.5,
        depth: 1.35
      }, this.scene);
      armMesh.position.set(armInfo.len / 2.0, 0, 0);
      armMesh.parent = pivot;
      armMesh.material = matRed;
      armMesh.isPickable = false;

      if (idx === 3) {
        const whiteRoom = BABYLON.MeshBuilder.CreateBox('Apollo_WhiteRoom', {
          width: 3.2, height: 2.4, depth: 2.2
        }, this.scene);
        whiteRoom.position.set(armInfo.len - 0.4, 0.3, 0);
        whiteRoom.parent = pivot;
        whiteRoom.material = matAccessRoom;
        whiteRoom.isPickable = false;
      }

      this.swingArms.push(pivot);
    });
  }

  buildCryoVentParticles() {
    const tex = new BABYLON.DynamicTexture('CryoVentTex', { width: 64, height: 64 }, this.scene, false);
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(235, 246, 255, 0.72)');
    g.addColorStop(0.5, 'rgba(200, 225, 250, 0.28)');
    g.addColorStop(1, 'rgba(180, 210, 240, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex.update();

    const vent = new BABYLON.ParticleSystem('CryoVentSteam', 140, this.scene);
    vent.particleTexture = tex;
    vent.emitter = new BABYLON.Vector3(-4.2, 36, 0);
    vent.minEmitBox = new BABYLON.Vector3(-0.3, -0.3, -0.3);
    vent.maxEmitBox = new BABYLON.Vector3(0.3, 0.3, 0.3);
    vent.minLifeTime = 0.9;
    vent.maxLifeTime = 2.0;
    vent.minSize = 0.8;
    vent.maxSize = 3.2;
    vent.direction1 = new BABYLON.Vector3(2.5, 1.0, -1.5);
    vent.direction2 = new BABYLON.Vector3(5.0, 3.2, 1.5);
    vent.emitRate = 24;
    vent.color1 = new BABYLON.Color4(0.9, 0.96, 1.0, 0.35);
    vent.color2 = new BABYLON.Color4(0.8, 0.9, 1.0, 0.15);
    vent.colorDead = new BABYLON.Color4(0.8, 0.9, 1.0, 0);
    vent.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    vent.start();
    this.cryoVent = vent;

    // Sistema de diluvio de agua / vapor blanco durante ignición sobre la plataforma
    const deluge = new BABYLON.ParticleSystem('PadDelugeSteam', 420, this.scene);
    deluge.particleTexture = tex;
    deluge.emitter = new BABYLON.Vector3(0, 0.2, 0);
    deluge.minEmitBox = new BABYLON.Vector3(-4.5, -0.4, -4.5);
    deluge.maxEmitBox = new BABYLON.Vector3(4.5, 0.4, 4.5);
    deluge.minLifeTime = 0.8;
    deluge.maxLifeTime = 2.2;
    deluge.minSize = 2.6;
    deluge.maxSize = 8.5;
    deluge.direction1 = new BABYLON.Vector3(-14, 1.5, -14);
    deluge.direction2 = new BABYLON.Vector3(14, 7.5, 14);
    deluge.emitRate = 0;
    deluge.color1 = new BABYLON.Color4(0.95, 0.97, 1.0, 0.55);
    deluge.color2 = new BABYLON.Color4(0.85, 0.90, 0.96, 0.28);
    deluge.colorDead = new BABYLON.Color4(0.8, 0.85, 0.92, 0);
    deluge.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    deluge.start();
    this.delugeSteam = deluge;
  }

  setDelugeActive(active) {
    if (this.delugeSteam) {
      this.delugeSteam.emitRate = active ? 220 : 0;
    }
  }

  retractSwingArms() {
    if (this.armsRetracted) return;
    this.armsRetracted = true;
    if (this.cryoVent) this.cryoVent.emitRate = 0;
    this.setDelugeActive(true);

    const ease = new BABYLON.CubicEase();
    ease.setEasingMode(BABYLON.EasingFunction.EASINGMODE_EASEINOUT);

    this.swingArms.forEach((armPivot, idx) => {
      const anim = new BABYLON.Animation(
        `ArmRetractAnim_${idx}`,
        'rotation.y',
        30,
        BABYLON.Animation.ANIMATIONTYPE_FLOAT,
        BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT
      );
      anim.setKeys([
        { frame: 0, value: armPivot.rotation.y },
        { frame: 48, value: -Math.PI / 2.15 }
      ]);
      anim.setEasingFunction(ease);
      armPivot.animations = [anim];
      this.scene.beginAnimation(armPivot, 0, 48, false);
    });

    this.holdClamps.forEach((clampPivot, idx) => {
      const anim = new BABYLON.Animation(
        `ClampReleaseAnim_${idx}`,
        'rotation.z',
        30,
        BABYLON.Animation.ANIMATIONTYPE_FLOAT,
        BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT
      );
      anim.setKeys([
        { frame: 0, value: 0 },
        { frame: 24, value: -0.65 }
      ]);
      anim.setEasingFunction(ease);
      clampPivot.animations = [anim];
      this.scene.beginAnimation(clampPivot, 0, 24, false);
    });
  }

  resetSwingArms() {
    this.armsRetracted = false;
    if (this.cryoVent) this.cryoVent.emitRate = 24;
    this.setDelugeActive(false);
    this.swingArms.forEach((armPivot) => {
      this.scene.stopAnimation(armPivot);
      armPivot.rotation.y = 0;
    });
    this.holdClamps.forEach((clampPivot) => {
      this.scene.stopAnimation(clampPivot);
      clampPivot.rotation.z = 0;
    });
  }
}
