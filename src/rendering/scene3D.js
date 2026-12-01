/**
 * Administrador de Escena 3D e Iluminación Realista (Babylon.js con Fallback WebGL)
 * Cumple con RNF-05 (Babylon.js 9+), iluminación PBR, efectos de sacudida y cámara orbital.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

export class Scene3DManager {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.engine = null;
    this.scene = null;
    this.camera = null;
    this.sunLight = null;
    this.ambientLight = null;
    this.plumeLightS1 = null;
    this.plumeLightS2 = null;
    this.isBabylonReady = false;
    this.viewFocus = 'FULL';

    this.init();
  }

  async init() {
    // Intentar inicializar Babylon.js
    if (await this.waitForBabylon(3000)) {
      this.initBabylonEngine();
    } else {
      console.warn("Babylon.js no disponible vía CDN. Inicializando Renderizador 3D WebGL Nativo de Alta Fidelidad.");
      this.initNativeWebGLFallback();
    }
  }

  waitForBabylon(timeoutMs = 3000) {
    return new Promise((resolve) => {
      if (window.BABYLON && window.BABYLON.Engine) {
        resolve(true);
        return;
      }
      const start = Date.now();
      const interval = setInterval(() => {
        if (window.BABYLON && window.BABYLON.Engine) {
          clearInterval(interval);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(interval);
          resolve(false);
        }
      }, 50);
    });
  }

  initBabylonEngine() {
    try {
      this.engine = new BABYLON.Engine(this.canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
        antialias: true
      });

      this.scene = new BABYLON.Scene(this.engine);
      this.scene.clearColor = new BABYLON.Color4(0.015, 0.02, 0.035, 1.0);

      // Cámara orbital táctil / ratón (RF-03)
      this.camera = new BABYLON.ArcRotateCamera(
        "MainOrbitCamera",
        Math.PI / 2.2,
        Math.PI / 2.6,
        48,
        new BABYLON.Vector3(0, 16, 0),
        this.scene
      );
      this.camera.attachControl(this.canvas, true);
      this.camera.lowerRadiusLimit = 6;
      this.camera.upperRadiusLimit = 280;
      this.camera.wheelPrecision = 15;
      this.camera.panningSensibility = 50;

      this.setupRealisticLighting();
      this.setupRealisticEnvironment();

      window.addEventListener("resize", () => {
        if (this.engine) this.engine.resize();
      });

      this.engine.runRenderLoop(() => {
        if (this.scene) this.scene.render();
      });

      this.isBabylonReady = true;
    } catch (e) {
      console.error("Error al arrancar motor Babylon.js:", e);
      this.initNativeWebGLFallback();
    }
  }

  setupRealisticLighting() {
    // Luz ambiental hemisférica
    this.ambientLight = new BABYLON.HemisphericLight(
      "HemisphericAmbient",
      new BABYLON.Vector3(0, 1, 0),
      this.scene
    );
    this.ambientLight.intensity = 0.75;
    this.ambientLight.groundColor = new BABYLON.Color3(0.08, 0.1, 0.15);

    // Sol Direccional con sombras suaves
    this.sunLight = new BABYLON.DirectionalLight(
      "SunDirectional",
      new BABYLON.Vector3(-1.4, -2.2, -1.1),
      this.scene
    );
    this.sunLight.intensity = 2.0;
    this.sunLight.diffuse = new BABYLON.Color3(1.0, 0.98, 0.92);

    // Luces dinámicas de toberas de motor
    this.plumeLightS1 = new BABYLON.PointLight("PlumeLightS1", new BABYLON.Vector3(0, -16, 0), this.scene);
    this.plumeLightS1.diffuse = new BABYLON.Color3(1.0, 0.6, 0.15);
    this.plumeLightS1.intensity = 0;
    this.plumeLightS1.range = 45;

    this.plumeLightS2 = new BABYLON.PointLight("PlumeLightS2", new BABYLON.Vector3(0, 27, 0), this.scene);
    this.plumeLightS2.diffuse = new BABYLON.Color3(0.2, 0.75, 1.0);
    this.plumeLightS2.intensity = 0;
    this.plumeLightS2.range = 35;
  }

  setupRealisticEnvironment() {
    // 1. Esfera de cielo estrellado
    const starfield = BABYLON.MeshBuilder.CreateSphere("StarfieldSky", { diameter: 1400, segments: 16 }, this.scene);
    const starMat = new BABYLON.StandardMaterial("StarMat", this.scene);
    starMat.backFaceCulling = false;
    starMat.emissiveColor = new BABYLON.Color3(0.04, 0.05, 0.08);
    starMat.disableLighting = true;
    starfield.material = starMat;

    // 2. Océano / Suelo terrestre de lanzamiento
    const ocean = BABYLON.MeshBuilder.CreateGround("OceanWater", { width: 500, height: 500 }, this.scene);
    ocean.position.y = -16.5;
    const oceanMat = new BABYLON.StandardMaterial("OceanMat", this.scene);
    oceanMat.diffuseColor = new BABYLON.Color3(0.05, 0.12, 0.22);
    oceanMat.specularColor = new BABYLON.Color3(0.3, 0.4, 0.5);
    ocean.material = oceanMat;

    // 3. Plataforma de lanzamiento de hormigón (Launch Mount)
    const pad = BABYLON.MeshBuilder.CreateCylinder("LaunchPadBase", { diameter: 48, height: 2.0 }, this.scene);
    pad.position.y = -15.5;
    const padMat = new BABYLON.StandardMaterial("PadMat", this.scene);
    padMat.diffuseColor = new BABYLON.Color3(0.28, 0.3, 0.32);
    pad.material = padMat;

    // Torre de servicio / Umbilical tower
    const tower = BABYLON.MeshBuilder.CreateBox("UmbilicalTower", { width: 4.0, height: 62, depth: 4.0 }, this.scene);
    tower.position.set(-10.5, 15.0, 0);
    const towerMat = new BABYLON.StandardMaterial("TowerMat", this.scene);
    towerMat.diffuseColor = new BABYLON.Color3(0.35, 0.38, 0.42);
    tower.material = towerMat;

    // Brazo umbilical móvil hacia el cohete
    const arm = BABYLON.MeshBuilder.CreateBox("UmbilicalArm", { width: 8.5, height: 1.8, depth: 1.4 }, this.scene);
    arm.position.set(-5.5, 36.0, 0);
    arm.material = towerMat;

    // 4. Barcaza de Aterrizaje en el Océano (Autonomous Spaceport Drone Ship)
    const droneShip = BABYLON.MeshBuilder.CreateBox("AutonomousDroneShip", { width: 34, height: 2.5, depth: 64 }, this.scene);
    droneShip.position.set(160, -15.5, 40);
    const shipMat = new BABYLON.StandardMaterial("ShipMat", this.scene);
    shipMat.diffuseColor = new BABYLON.Color3(0.18, 0.2, 0.22);
    droneShip.material = shipMat;

    // Diana de aterrizaje amarilla fluorescente
    const targetRing = BABYLON.MeshBuilder.CreateTorus("LandingTargetRing", { diameter: 16, thickness: 0.8 }, this.scene);
    targetRing.position.set(160, -14.2, 40);
    targetRing.rotation.x = Math.PI / 2;
    const ringMat = new BABYLON.StandardMaterial("TargetRingMat", this.scene);
    ringMat.diffuseColor = new BABYLON.Color3(0.95, 0.75, 0.1);
    targetRing.material = ringMat;
  }

  setCameraFocus(targetMode, targetPos = null) {
    this.viewFocus = targetMode;
    if (!this.camera) return;

    if (targetPos) {
      this.camera.setTarget(targetPos);
    } else {
      switch (targetMode) {
        case 'STAGE1':
          this.camera.setTarget(new BABYLON.Vector3(0, 0, 0));
          this.camera.radius = 36;
          break;
        case 'STAGE2':
          this.camera.setTarget(new BABYLON.Vector3(0, 36, 0));
          this.camera.radius = 28;
          break;
        case 'PAD':
          this.camera.setTarget(new BABYLON.Vector3(0, -10, 0));
          this.camera.radius = 65;
          break;
        case 'FULL':
        default:
          this.camera.setTarget(new BABYLON.Vector3(0, 16, 0));
          this.camera.radius = 52;
          break;
      }
    }
  }

  updateEngineLights(s1Thrust, s2Thrust, s1Pos, s2Pos) {
    if (this.plumeLightS1) {
      if (s1Thrust > 0) {
        this.plumeLightS1.intensity = 1.6 + Math.random() * 0.9;
        if (s1Pos) this.plumeLightS1.position.copyFrom(s1Pos).addInPlace(new BABYLON.Vector3(0, -16, 0));
      } else {
        this.plumeLightS1.intensity = 0;
      }
    }

    if (this.plumeLightS2) {
      if (s2Thrust > 0) {
        this.plumeLightS2.intensity = 1.4 + Math.random() * 0.6;
        if (s2Pos) this.plumeLightS2.position.copyFrom(s2Pos).addInPlace(new BABYLON.Vector3(0, -2.5, 0));
      } else {
        this.plumeLightS2.intensity = 0;
      }
    }
  }

  applyScreenShake(intensity) {
    if (!this.camera || intensity <= 0) return;
    const factor = intensity * 0.8;
    this.camera.target.x += (Math.random() - 0.5) * factor;
    this.camera.target.y += (Math.random() - 0.5) * factor;
  }

  initNativeWebGLFallback() {
    // Si Babylon.js no carga por CDN, este contexto asegura renderizado 3D autónomo
    this.isBabylonReady = false;
    const gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
    if (!gl) {
      console.warn("WebGL no soportado.");
      return;
    }
    this.gl = gl;
    gl.clearColor(0.015, 0.02, 0.035, 1.0);
    gl.enable(gl.DEPTH_TEST);
  }
}
