/**
 * Generador de la Torre de Lanzamiento Roja (Launch Umbilical Tower - LUT),
 * Grúa martillo superior, tuberías verticales, brazos móviles y plataforma MLP.
 * Réplica visual exacta de la imagen de referencia del Saturn V / Apolo.
 * Proyecto: Simulación y Ensamblaje 3D de Cohete Orbital (Equipo 9)
 */

export class LaunchTowerManager {
  constructor(scene) {
    this.scene = scene;
    this.towerRoot = new BABYLON.TransformNode("Root_LaunchTower", this.scene);
    this.swingArms = [];
    this.armsRetracted = false;

    this.buildMobileLauncherPlatform();
    this.buildRedTower();
    this.buildHammerheadCrane();
    this.buildVerticalPipes();
    this.buildSwingArms();
  }

  buildMobileLauncherPlatform() {
    // Material metálico gris oscuro de la plataforma base
    const matPlatform = new BABYLON.StandardMaterial("MatMLP", this.scene);
    matPlatform.diffuseColor = new BABYLON.Color3(0.22, 0.24, 0.26);
    matPlatform.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);

    // Plataforma rectangular principal (MLP)
    const baseBox = BABYLON.MeshBuilder.CreateBox("MLP_Base", {
      width: 32,
      height: 4.5,
      depth: 38
    }, this.scene);
    baseBox.position.set(-6, -2.25, 0);
    baseBox.parent = this.towerRoot;
    baseBox.material = matPlatform;

    // Foso de escape de llamas central debajo del cohete
    const holeCutter = BABYLON.MeshBuilder.CreateCylinder("MLP_ExhaustHole", {
      height: 5.0,
      diameter: 12.0
    }, this.scene);
    holeCutter.position.set(0, -2.25, 0);
    holeCutter.parent = this.towerRoot;
    const matHole = new BABYLON.StandardMaterial("MatHole", this.scene);
    matHole.diffuseColor = new BABYLON.Color3(0.08, 0.08, 0.1);
    holeCutter.material = matHole;

    // 6 Columnas de apoyo elevadas (pedestales de acero con zapatas)
    const matPillar = new BABYLON.StandardMaterial("MatPillar", this.scene);
    matPillar.diffuseColor = new BABYLON.Color3(0.18, 0.2, 0.22);

    const pillarCoords = [
      [-20, -6.5, -16], [-20, -6.5, 16],
      [-6, -6.5, -16], [-6, -6.5, 16],
      [8, -6.5, -16], [8, -6.5, 16]
    ];

    pillarCoords.forEach(([px, py, pz], idx) => {
      const pillar = BABYLON.MeshBuilder.CreateCylinder(`MLP_Pillar_${idx}`, {
        height: 4.0,
        diameter: 1.2
      }, this.scene);
      pillar.position.set(px, py, pz);
      pillar.parent = this.towerRoot;
      pillar.material = matPillar;

      // Zapata base
      const foot = BABYLON.MeshBuilder.CreateBox(`MLP_Foot_${idx}`, {
        width: 2.2, height: 0.6, depth: 2.2
      }, this.scene);
      foot.position.set(px, py - 2.0, pz);
      foot.parent = this.towerRoot;
      foot.material = matPillar;
    });

    // Anillo de montaje del cohete (Hold-down arms ring)
    const mountRing = BABYLON.MeshBuilder.CreateTorus("RocketMountRing", {
      diameter: 9.5,
      thickness: 0.6
    }, this.scene);
    mountRing.position.set(0, 0.3, 0);
    mountRing.rotation.x = Math.PI / 2;
    mountRing.parent = this.towerRoot;
    mountRing.material = matPlatform;
  }

  buildRedTower() {
    // Material rojo intenso industrial idéntico a la imagen de referencia (LUT)
    const matRedTower = new BABYLON.StandardMaterial("MatRedLUT", this.scene);
    matRedTower.diffuseColor = new BABYLON.Color3(0.78, 0.12, 0.12); // Rojo Saturn V LUT
    matRedTower.specularColor = new BABYLON.Color3(0.4, 0.2, 0.2);

    const towerX = -13.5;
    const towerZ = 0;
    const towerWidth = 7.5;
    const towerDepth = 7.5;
    const towerHeight = 76.0;
    const levels = 18;

    // 4 Columnas principales verticales de celosía
    const colOffsets = [
      [-towerWidth / 2, -towerDepth / 2],
      [towerWidth / 2, -towerDepth / 2],
      [-towerWidth / 2, towerDepth / 2],
      [towerWidth / 2, towerDepth / 2]
    ];

    colOffsets.forEach(([cx, cz], idx) => {
      const col = BABYLON.MeshBuilder.CreateBox(`LUT_Col_${idx}`, {
        width: 0.8,
        height: towerHeight,
        depth: 0.8
      }, this.scene);
      col.position.set(towerX + cx, towerHeight / 2.0, towerZ + cz);
      col.parent = this.towerRoot;
      col.material = matRedTower;
    });

    // Pisos horizontales y celosía en X en cada nivel
    const levelHeight = towerHeight / levels;
    for (let l = 1; l <= levels; l++) {
      const ly = l * levelHeight;

      // Vigas perimetrales horizontales del piso
      const beamFront = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_F_${l}`, { width: towerWidth, height: 0.45, depth: 0.45 }, this.scene);
      beamFront.position.set(towerX, ly, towerZ + towerDepth / 2);
      beamFront.parent = this.towerRoot;
      beamFront.material = matRedTower;

      const beamBack = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_B_${l}`, { width: towerWidth, height: 0.45, depth: 0.45 }, this.scene);
      beamBack.position.set(towerX, ly, towerZ - towerDepth / 2);
      beamBack.parent = this.towerRoot;
      beamBack.material = matRedTower;

      const beamLeft = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_L_${l}`, { width: 0.45, height: 0.45, depth: towerDepth }, this.scene);
      beamLeft.position.set(towerX - towerWidth / 2, ly, towerZ);
      beamLeft.parent = this.towerRoot;
      beamLeft.material = matRedTower;

      const beamRight = BABYLON.MeshBuilder.CreateBox(`LUT_Beam_R_${l}`, { width: 0.45, height: 0.45, depth: towerDepth }, this.scene);
      beamRight.position.set(towerX + towerWidth / 2, ly, towerZ);
      beamRight.parent = this.towerRoot;
      beamRight.material = matRedTower;

      // Plataforma peatonal rejilla interior
      const floorPlatform = BABYLON.MeshBuilder.CreateBox(`LUT_Floor_${l}`, {
        width: towerWidth - 0.8,
        height: 0.1,
        depth: towerDepth - 0.8
      }, this.scene);
      floorPlatform.position.set(towerX, ly - 0.2, towerZ);
      floorPlatform.parent = this.towerRoot;
      const matFloor = new BABYLON.StandardMaterial(`MatFloor_${l}`, this.scene);
      matFloor.diffuseColor = new BABYLON.Color3(0.3, 0.32, 0.35);
      floorPlatform.material = matFloor;

      // Cruces diagonales de celosía (X-bracing) en las caras laterales
      if (l % 2 === 0) {
        const diag1 = BABYLON.MeshBuilder.CreateCylinder(`LUT_Diag_A_${l}`, { height: levelHeight * 1.8, diameter: 0.25 }, this.scene);
        diag1.position.set(towerX, ly - levelHeight / 2, towerZ + towerDepth / 2);
        diag1.rotation.z = Math.PI / 4;
        diag1.parent = this.towerRoot;
        diag1.material = matRedTower;

        const diag2 = BABYLON.MeshBuilder.CreateCylinder(`LUT_Diag_B_${l}`, { height: levelHeight * 1.8, diameter: 0.25 }, this.scene);
        diag2.position.set(towerX, ly - levelHeight / 2, towerZ + towerDepth / 2);
        diag2.rotation.z = -Math.PI / 4;
        diag2.parent = this.towerRoot;
        diag2.material = matRedTower;
      }
    }
  }

  buildHammerheadCrane() {
    // Material verde oliva industrial idéntico a la grúa superior de la foto
    const matGreenCrane = new BABYLON.StandardMaterial("MatHammerheadCrane", this.scene);
    matGreenCrane.diffuseColor = new BABYLON.Color3(0.28, 0.35, 0.22); // Verde oliva Saturn V
    matGreenCrane.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);

    const craneTopY = 77.5;
    const towerX = -13.5;

    // Caseta de maquinaria de la grúa sobre la torre
    const machineHouse = BABYLON.MeshBuilder.CreateBox("Crane_MachineryHouse", {
      width: 7.0,
      height: 4.0,
      depth: 6.5
    }, this.scene);
    machineHouse.position.set(towerX - 1.0, craneTopY + 2.0, 0);
    machineHouse.parent = this.towerRoot;
    machineHouse.material = matGreenCrane;

    // Pluma / Brazo largo de celosía (Jib) que se extiende sobre la cima del cohete
    const jibArm = BABYLON.MeshBuilder.CreateBox("Crane_JibArm", {
      width: 26.0,
      height: 2.8,
      depth: 2.5
    }, this.scene);
    jibArm.position.set(towerX + 7.5, craneTopY + 3.8, 0);
    jibArm.parent = this.towerRoot;
    jibArm.material = matGreenCrane;

    // Tirantes superiores de la grúa
    const tie1 = BABYLON.MeshBuilder.CreateCylinder("Crane_Tie_1", { height: 9.0, diameter: 0.2 }, this.scene);
    tie1.position.set(towerX + 2.0, craneTopY + 6.0, 0);
    tie1.rotation.z = Math.PI / 4;
    tie1.parent = this.towerRoot;
    tie1.material = matGreenCrane;
  }

  buildVerticalPipes() {
    // Tuberías de alimentación criogénica verticales grises que recorren la torre (como en la foto)
    const matPipes = new BABYLON.StandardMaterial("MatVerticalPipes", this.scene);
    matPipes.diffuseColor = new BABYLON.Color3(0.85, 0.88, 0.9); // Aluminio claro
    matPipes.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);

    const towerX = -13.5;
    const pipeCount = 6;
    for (let p = 0; p < pipeCount; p++) {
      const pz = -2.5 + p * 1.0;
      const pipe = BABYLON.MeshBuilder.CreateCylinder(`LUT_CryoPipe_${p}`, {
        height: 72.0,
        diameter: 0.45
      }, this.scene);
      pipe.position.set(towerX + 4.2, 38.0, pz);
      pipe.parent = this.towerRoot;
      pipe.material = matPipes;
    }
  }

  buildSwingArms() {
    // 4 Brazos de acceso / umbilicales móviles que conectan la torre con las etapas del cohete
    const matRed = this.scene.getMaterialByName("MatRedLUT");
    const matAccessRoom = new BABYLON.StandardMaterial("MatAccessWhite", this.scene);
    matAccessRoom.diffuseColor = new BABYLON.Color3(0.9, 0.9, 0.92);

    const armHeights = [
      { y: 18.0, len: 10.5, name: "Arm_Stage1" },
      { y: 38.0, len: 10.5, name: "Arm_Stage2" },
      { y: 52.0, len: 11.2, name: "Arm_Stage3" },
      { y: 64.5, len: 11.5, name: "Arm_ApolloCrew" } // Brazo de acceso de astronautas
    ];

    armHeights.forEach((armInfo, idx) => {
      // Pivote giratorio del brazo en el lateral de la torre
      const pivot = new BABYLON.TransformNode(`Pivot_${armInfo.name}`, this.scene);
      pivot.position.set(-9.5, armInfo.y, 0);
      pivot.parent = this.towerRoot;

      // Estructura del brazo de celosía rojo
      const armMesh = BABYLON.MeshBuilder.CreateBox(`Mesh_${armInfo.name}`, {
        width: armInfo.len,
        height: 1.6,
        depth: 1.4
      }, this.scene);
      armMesh.position.set(armInfo.len / 2.0, 0, 0);
      armMesh.parent = pivot;
      armMesh.material = matRed;

      // Si es el brazo superior de tripulación, añadir la cabina blanca de acceso ("White Room")
      if (idx === 3) {
        const whiteRoom = BABYLON.MeshBuilder.CreateBox("Apollo_WhiteRoom", {
          width: 3.2,
          height: 2.4,
          depth: 2.2
        }, this.scene);
        whiteRoom.position.set(armInfo.len - 0.5, 0.3, 0);
        whiteRoom.parent = pivot;
        whiteRoom.material = matAccessRoom;
      }

      this.swingArms.push(pivot);
    });
  }

  retractSwingArms() {
    if (this.armsRetracted) return;
    this.armsRetracted = true;

    // Animación suave de apertura de los 4 brazos hacia atrás antes del despegue
    this.swingArms.forEach((armPivot) => {
      BABYLON.Animation.CreateAndStartAnimation(
        "ArmRetractAnim",
        armPivot,
        "rotation.y",
        30,
        45,
        armPivot.rotation.y,
        -Math.PI / 2.2, // Gira 80 grados hacia afuera
        BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT
      );
    });
  }

  resetSwingArms() {
    this.armsRetracted = false;
    this.swingArms.forEach((armPivot) => {
      armPivot.rotation.y = 0;
    });
  }
}
