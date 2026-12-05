/**
 * Administrador de Escena 3D e Iluminación Realista (Babylon.js con Fallback WebGL)
 * Incluye entorno de reflexión PBR offline, tono ACES, estrellas puntuales 3D,
 * curvatura terrestre, océano con normales animadas, complejo costero y barcaza ASDS.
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
    this.glowLayer = null;
    this.shadowGenerator = null;
    this.oceanTexture = null;
    this.oceanBumpTexture = null;
    this.starMaterial = null;
    this.starfield = null;
    this.starPointsMesh = null;
    this.horizonGlow = null;
    this.earthGlobe = null;
    this.moonGlobe = null;
    this.cloudMeshes = [];
    this.droneLights = [];
    this.padBeacons = [];
    this.isBabylonReady = false;
    this.viewFocus = 'FULL';
    this._animTime = 0;
    this._shakeOffset = new BABYLON.Vector3(0, 0, 0);

    this.init();
  }

  async init() {
    if (await this.waitForBabylon(3000)) {
      this.initBabylonEngine();
    } else {
      console.warn('Babylon.js no disponible. Inicializando Renderizador 3D WebGL Nativo.');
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
      // 4o parámetro true = adaptToDeviceRatio para nitidez total en pantallas HiDPI/Windows scaling
      this.engine = new BABYLON.Engine(this.canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
        antialias: true,
        powerPreference: 'high-performance'
      }, true);

      if (this.engine.setHardwareScalingLevel) {
        this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
      }

      this.scene = new BABYLON.Scene(this.engine);
      this.scene.clearColor = new BABYLON.Color4(0.055, 0.11, 0.21, 1.0);
      this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
      this.scene.fogColor = new BABYLON.Color3(0.09, 0.16, 0.28);
      this.scene.fogDensity = 0.00032;

      // Cámara orbital táctil / ratón (RF-03)
      this.camera = new BABYLON.ArcRotateCamera(
        'MainOrbitCamera',
        Math.PI / 2.25,
        Math.PI / 2.55,
        120,
        new BABYLON.Vector3(0, 38, 0),
        this.scene
      );
      this.camera.attachControl(this.canvas, true);
      this.camera.lowerRadiusLimit = 12;
      this.camera.upperRadiusLimit = 720;
      this.camera.maxZ = 150000;
      this.camera.wheelPrecision = 24;
      this.camera.panningSensibility = 0;
      this.camera.inertia = 0.85;

      this.setupProceduralEnvironmentMap();
      this.setupRealisticLighting();
      this.setupPostProcessing();
      this.setupRealisticEnvironment();

      window.addEventListener('resize', () => {
        if (this.engine) this.engine.resize();
      });

      this.engine.runRenderLoop(() => {
        if (this.scene) {
          this.animateEnvironment();
          this.scene.render();
        }
      });

      this.isBabylonReady = true;
    } catch (e) {
      console.error('Error al arrancar motor Babylon.js:', e);
      this.initNativeWebGLFallback();
    }
  }

  /**
   * Genera un mapa cúbico de reflexión ambiental 100% offline para que los materiales PBR
   * metálicos (titanio, acero inoxidable, aluminio aeroespacial) reflejen cielo, sol y océano.
   */
  setupProceduralEnvironmentMap() {
    if (!BABYLON.RawCubeTexture) return;
    const size = 64;
    const sunDir = new BABYLON.Vector3(0.55, 0.62, 0.56).normalize();

    const makeFace = (dirFn) => {
      const buf = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = (x + 0.5) / size * 2 - 1;
          const v = (y + 0.5) / size * 2 - 1;
          const dir = dirFn(u, v).normalize();
          const up = dir.y;
          let r, g, b;
          if (up >= 0) {
            const t = Math.pow(up, 0.6);
            r = 28 * (1 - t) + 12 * t + 75 * Math.pow(1 - up, 4);
            g = 58 * (1 - t) + 34 * t + 115 * Math.pow(1 - up, 4);
            b = 110 * (1 - t) + 78 * t + 145 * Math.pow(1 - up, 4);
          } else {
            const t = Math.min(1, -up * 2.5);
            r = 22 * (1 - t) + 8 * t;
            g = 42 * (1 - t) + 22 * t;
            b = 72 * (1 - t) + 46 * t;
          }
          const sunDot = Math.max(0, BABYLON.Vector3.Dot(dir, sunDir));
          const sunGlow = Math.pow(sunDot, 28) * 240 + Math.pow(sunDot, 4) * 55;
          const idx = (y * size + x) * 4;
          buf[idx] = Math.min(255, Math.round(r + sunGlow));
          buf[idx + 1] = Math.min(255, Math.round(g + sunGlow * 0.94));
          buf[idx + 2] = Math.min(255, Math.round(b + sunGlow * 0.82));
          buf[idx + 3] = 255;
        }
      }
      return buf;
    };

    const faces = [
      makeFace((u, v) => new BABYLON.Vector3(1, -v, -u)),   // +X
      makeFace((u, v) => new BABYLON.Vector3(-1, -v, u)),   // -X
      makeFace((u, v) => new BABYLON.Vector3(u, 1, v)),     // +Y
      makeFace((u, v) => new BABYLON.Vector3(u, -1, -v)),   // -Y
      makeFace((u, v) => new BABYLON.Vector3(u, -v, 1)),    // +Z
      makeFace((u, v) => new BABYLON.Vector3(-u, -v, -1))   // -Z
    ];

    const cubeTex = new BABYLON.RawCubeTexture(
      this.scene,
      faces,
      size,
      BABYLON.Engine.TEXTUREFORMAT_RGBA,
      BABYLON.Engine.TEXTURETYPE_UNSIGNED_BYTE,
      false,
      false,
      BABYLON.Texture.TRILINEAR_SAMPLINGMODE
    );
    this.scene.environmentTexture = cubeTex;
    this.scene.environmentIntensity = 0.92;
  }

  setupRealisticLighting() {
    this.ambientLight = new BABYLON.HemisphericLight(
      'HemisphericAmbient',
      new BABYLON.Vector3(0, 1, 0),
      this.scene
    );
    this.ambientLight.intensity = 0.65;
    this.ambientLight.diffuse = new BABYLON.Color3(0.78, 0.88, 1.0);
    this.ambientLight.groundColor = new BABYLON.Color3(0.08, 0.12, 0.18);

    // Sol direccional cálido con sombras suaves de alta resolución
    this.sunLight = new BABYLON.DirectionalLight(
      'SunDirectional',
      new BABYLON.Vector3(-0.58, -0.76, -0.52).normalize(),
      this.scene
    );
    this.sunLight.position = new BABYLON.Vector3(110, 170, 95);
    this.sunLight.intensity = 2.6;
    this.sunLight.diffuse = new BABYLON.Color3(1.0, 0.96, 0.89);
    this.sunLight.specular = new BABYLON.Color3(1.0, 0.97, 0.9);

    if (BABYLON.ShadowGenerator) {
      this.shadowGenerator = new BABYLON.ShadowGenerator(2048, this.sunLight);
      this.shadowGenerator.usePercentageCloserFiltering = true;
      this.shadowGenerator.filteringQuality = BABYLON.ShadowGenerator.QUALITY_MEDIUM;
      this.shadowGenerator.bias = 0.0005;
    }

    // Luz de relleno azulada de horizonte marino
    const rimLight = new BABYLON.DirectionalLight(
      'RimFillLight',
      new BABYLON.Vector3(0.75, 0.25, 0.62).normalize(),
      this.scene
    );
    rimLight.intensity = 0.45;
    rimLight.diffuse = new BABYLON.Color3(0.45, 0.72, 1.0);

    // Luces dinámicas de toberas de motor
    this.plumeLightS1 = new BABYLON.PointLight('PlumeLightS1', new BABYLON.Vector3(0, 2, 0), this.scene);
    this.plumeLightS1.diffuse = new BABYLON.Color3(1.0, 0.6, 0.22);
    this.plumeLightS1.intensity = 0;
    this.plumeLightS1.range = 140;

    this.plumeLightS2 = new BABYLON.PointLight('PlumeLightS2', new BABYLON.Vector3(0, 34, 0), this.scene);
    this.plumeLightS2.diffuse = new BABYLON.Color3(0.35, 0.78, 1.0);
    this.plumeLightS2.intensity = 0;
    this.plumeLightS2.range = 90;
  }

  setupPostProcessing() {
    if (this.scene.imageProcessingConfiguration) {
      const ipc = this.scene.imageProcessingConfiguration;
      ipc.toneMappingEnabled = true;
      ipc.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
      ipc.exposure = 1.12;
      ipc.contrast = 1.16;
    }
    if (BABYLON.GlowLayer) {
      this.glowLayer = new BABYLON.GlowLayer('EngineGlowLayer', this.scene, {
        mainTextureFixedSize: 512,
        blurKernelSize: 48
      });
      this.glowLayer.intensity = 0.78;
    }
  }

  addShadowCaster(mesh) {
    if (this.shadowGenerator && mesh) {
      this.shadowGenerator.addShadowCaster(mesh, true);
    }
  }

  createSkyDomeTexture() {
    const tex = new BABYLON.DynamicTexture('SkyDomeGradientTex', { width: 1024, height: 1024 }, this.scene, false);
    const ctx = tex.getContext();

    // Gradiente limpio de cielo espacial superior -> azul profundo -> horizonte costero luminoso
    const bg = ctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0.0, '#02050d');
    bg.addColorStop(0.28, '#061126');
    bg.addColorStop(0.47, '#102a52');
    bg.addColorStop(0.55, '#25558d');
    bg.addColorStop(0.62, '#4e84b8');
    bg.addColorStop(0.75, '#1b3556');
    bg.addColorStop(1.0, '#07101f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 1024);

    // Banda sutil de Vía Láctea en el hemisferio superior
    const mw = ctx.createLinearGradient(0, 80, 1024, 380);
    mw.addColorStop(0, 'rgba(70,115,190,0)');
    mw.addColorStop(0.5, 'rgba(95,140,215,0.10)');
    mw.addColorStop(1, 'rgba(70,115,190,0)');
    ctx.fillStyle = mw;
    ctx.beginPath();
    ctx.ellipse(512, 210, 480, 70, -0.16, 0, Math.PI * 2);
    ctx.fill();

    tex.update();
    return tex;
  }

  createCrispStarPoints() {
    if (!BABYLON.PointsCloudSystem) return;
    const count = 2400;
    const pcs = new BABYLON.PointsCloudSystem('CrispStarfieldPCS', 2.1, this.scene);
    let seed = 7919;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const palette = [
      new BABYLON.Color4(1.0, 1.0, 1.0, 0.95),
      new BABYLON.Color4(0.82, 0.91, 1.0, 0.9),
      new BABYLON.Color4(1.0, 0.94, 0.82, 0.85),
      new BABYLON.Color4(0.72, 0.84, 1.0, 0.78)
    ];

    pcs.addPoints(count, (particle) => {
      const u = rand();
      const v = rand();
      const theta = 2 * Math.PI * u;
      // Hemisferio superior y lateral (por encima de horizonte)
      const phi = Math.acos(Math.max(-0.15, 1 - 1.15 * v));
      const r = 12000;
      particle.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
      particle.color = palette[Math.floor(rand() * palette.length)];
    });

    pcs.buildMeshAsync().then((mesh) => {
      if (!mesh) return;
      mesh.infiniteDistance = true;
      mesh.isPickable = false;
      this.starPointsMesh = mesh;
    });
  }

  createOceanTextures() {
    // 1. Difuso marino profundo con sutiles crestas de oleaje
    const diffTex = new BABYLON.DynamicTexture('OceanRippleTex', { width: 512, height: 512 }, this.scene, true);
    const ctx = diffTex.getContext();
    ctx.fillStyle = '#08203c';
    ctx.fillRect(0, 0, 512, 512);

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 800; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const w = 14 + rand() * 44;
      const h = 2 + rand() * 4;
      ctx.fillStyle = rand() > 0.55 ? 'rgba(32, 96, 158, 0.24)' : 'rgba(4, 16, 34, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0.12 * (rand() - 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    diffTex.update();
    diffTex.uScale = 52;
    diffTex.vScale = 52;

    // 2. Mapa normal procedural para reflejos solares realistas en el agua
    const bumpTex = new BABYLON.DynamicTexture('OceanBumpTex', { width: 256, height: 256 }, this.scene, true);
    const bctx = bumpTex.getContext();
    const img = bctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const u = (x / 256) * Math.PI * 2;
        const v = (y / 256) * Math.PI * 2;
        const dx = Math.cos(u * 4 + Math.sin(v * 3)) * 0.4 + Math.cos(u * 9 - v * 5) * 0.25;
        const dy = Math.sin(v * 5 + Math.cos(u * 2)) * 0.4 + Math.sin(v * 11 + u * 4) * 0.25;
        const idx = (y * 256 + x) * 4;
        img.data[idx] = Math.round(128 + dx * 55);
        img.data[idx + 1] = Math.round(128 + dy * 55);
        img.data[idx + 2] = 240;
        img.data[idx + 3] = 255;
      }
    }
    bctx.putImageData(img, 0, 0);
    bumpTex.update();
    bumpTex.uScale = 70;
    bumpTex.vScale = 70;

    return { diffTex, bumpTex };
  }

  createConcreteTexture() {
    const tex = new BABYLON.DynamicTexture('ConcretePadTex', { width: 512, height: 512 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = '#474c54';
    ctx.fillRect(0, 0, 512, 512);

    let seed = 9182;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 4200; i++) {
      const shade = 52 + Math.floor(rand() * 42);
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.35)`;
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }

    // Juntas de losas de concreto industrial
    ctx.strokeStyle = 'rgba(26, 30, 35, 0.55)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 64) {
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.stroke();
    }
    tex.update();
    tex.uScale = 4;
    tex.vScale = 4;
    return tex;
  }

  createDroneShipDeckTexture() {
    const tex = new BABYLON.DynamicTexture('DroneDeckTex', { width: 1024, height: 2048 }, this.scene, true);
    const ctx = tex.getContext();

    // Cubierta naval oscura con desgaste salino y marcas de hollín en el centro
    ctx.fillStyle = '#20262e';
    ctx.fillRect(0, 0, 1024, 2048);

    // Placas metálicas de cubierta
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 2048; y += 128) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }
    for (let x = 0; x < 1024; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 2048); ctx.stroke();
    }

    // Sombras de hollín por aterrizajes previos
    const soot = ctx.createRadialGradient(512, 1024, 30, 512, 1024, 380);
    soot.addColorStop(0, 'rgba(10, 12, 16, 0.72)');
    soot.addColorStop(0.55, 'rgba(18, 22, 28, 0.35)');
    soot.addColorStop(1, 'rgba(32, 38, 46, 0)');
    ctx.fillStyle = soot;
    ctx.fillRect(100, 620, 824, 808);

    // Franja perimetral amarilla de seguridad
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 22;
    ctx.strokeRect(36, 36, 952, 1976);

    // Guías de alineación
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.setLineDash([28, 20]);
    ctx.beginPath();
    ctx.moveTo(512, 90);
    ctx.lineTo(512, 1958);
    ctx.moveTo(90, 1024);
    ctx.lineTo(934, 1024);
    ctx.stroke();
    ctx.setLineDash([]);

    // Círculos de aterrizaje concéntricos
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(512, 1024, 350, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(512, 1024, 220, 0, Math.PI * 2);
    ctx.stroke();

    // Cruz "X" central de precisión
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(392, 904);
    ctx.lineTo(632, 1144);
    ctx.moveTo(632, 904);
    ctx.lineTo(392, 1144);
    ctx.stroke();

    // Rotulación naval ASDS
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.font = 'bold 54px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ASDS · STEAM-9', 512, 280);
    ctx.fillText('LANDING ZONE', 512, 1810);

    tex.update();
    return tex;
  }

  setupRealisticEnvironment() {
    // 1. Cúpula celeste con gradiente atmosférico realista + Estrellas 3D nítidas
    this.starfield = BABYLON.MeshBuilder.CreateSphere('StarfieldSky', { diameter: 26000, segments: 32 }, this.scene);
    this.starMaterial = new BABYLON.StandardMaterial('StarMat', this.scene);
    this.starMaterial.backFaceCulling = false;
    this.starMaterial.emissiveTexture = this.createSkyDomeTexture();
    this.starMaterial.disableLighting = true;
    this.starfield.material = this.starMaterial;
    this.starfield.infiniteDistance = true;
    this.starfield.isPickable = false;

    this.createCrispStarPoints();

    // Halo atmosférico en el horizonte
    this.horizonGlow = BABYLON.MeshBuilder.CreateCylinder('HorizonGlow', {
      diameter: 9500,
      height: 550,
      tessellation: 64,
      sideOrientation: BABYLON.Mesh.BACKSIDE
    }, this.scene);
    this.horizonGlow.position.y = 85;
    this.horizonGlow.isPickable = false;
    const hMat = new BABYLON.StandardMaterial('HorizonGlowMat', this.scene);
    hMat.emissiveColor = new BABYLON.Color3(0.22, 0.45, 0.78);
    hMat.alpha = 0.24;
    hMat.disableLighting = true;
    this.horizonGlow.material = hMat;

    // Curvatura terrestre lejana visible desde órbita/subórbita
    this.earthGlobe = BABYLON.MeshBuilder.CreateSphere('EarthCurvatureGlobe', {
      diameter: 50968,
      segments: 48
    }, this.scene);
    this.earthGlobe.position.set(0, -25490, 0);
    this.earthGlobe.isPickable = false;
    const earthMat = new BABYLON.StandardMaterial('EarthCurvatureMat', this.scene);
    earthMat.diffuseColor = new BABYLON.Color3(0.06, 0.22, 0.44);
    earthMat.emissiveColor = new BABYLON.Color3(0.03, 0.11, 0.25);
    earthMat.specularColor = new BABYLON.Color3(0.25, 0.35, 0.5);
    this.earthGlobe.material = earthMat;

    // Luna 3D realista con mares basálticos y cráteres procedurales para misión lunar (ida y vuelta)
    this.createRealisticMoon();

    // 2. Océano PBR animado con oleaje y normales solares
    const ocean = BABYLON.MeshBuilder.CreateGround('OceanWater', { width: 8000, height: 8000 }, this.scene);
    ocean.position.y = -4.0;
    ocean.isPickable = false;
    const { diffTex, bumpTex } = this.createOceanTextures();
    this.oceanTexture = diffTex;
    this.oceanBumpTexture = bumpTex;
    const oceanMat = new BABYLON.PBRMaterial('OceanMat', this.scene);
    oceanMat.albedoTexture = diffTex;
    oceanMat.bumpTexture = bumpTex;
    oceanMat.bumpTexture.level = 0.45;
    oceanMat.metallic = 0.15;
    oceanMat.roughness = 0.22;
    ocean.material = oceanMat;
    ocean.receiveShadows = true;

    // 3. Complejo costero de lanzamiento LC-39 (asentado sobre el nivel del mar y=-4 a y=-0.35)
    const concreteTex = this.createConcreteTexture();
    const concreteMat = new BABYLON.PBRMaterial('ConcreteComplexMat', this.scene);
    concreteMat.albedoTexture = concreteTex;
    concreteMat.metallic = 0.05;
    concreteMat.roughness = 0.88;

    const coastIsland = BABYLON.MeshBuilder.CreateCylinder('LaunchComplexIsland', {
      diameterTop: 118,
      diameterBottom: 155,
      height: 5.5,
      tessellation: 48
    }, this.scene);
    coastIsland.position.set(-8, -5.8, 0);
    coastIsland.material = concreteMat;
    coastIsland.receiveShadows = true;
    coastIsland.isPickable = false;

    const pad = BABYLON.MeshBuilder.CreateCylinder('LaunchPadBase', {
      diameter: 74,
      height: 2.2,
      tessellation: 48
    }, this.scene);
    pad.position.set(-4, -2.1, 0);
    pad.material = concreteMat;
    pad.receiveShadows = true;
    pad.isPickable = false;

    // Rampa de acceso Crawlerway
    const crawlerway = BABYLON.MeshBuilder.CreateBox('LaunchCrawlerway', {
      width: 56,
      height: 1.8,
      depth: 20
    }, this.scene);
    crawlerway.position.set(-48, -2.5, 0);
    crawlerway.material = concreteMat;
    crawlerway.receiveShadows = true;
    crawlerway.isPickable = false;

    // Foso deflector de llamas (Flame Trench) bajo la plataforma móvil
    const trenchMat = new BABYLON.PBRMaterial('FlameTrenchMat', this.scene);
    trenchMat.albedoColor = new BABYLON.Color3(0.11, 0.12, 0.14);
    trenchMat.metallic = 0.2;
    trenchMat.roughness = 0.78;
    const trench = BABYLON.MeshBuilder.CreateBox('FlameTrenchWall', {
      width: 36,
      height: 3.4,
      depth: 13
    }, this.scene);
    trench.position.set(0, -2.1, 0);
    trench.material = trenchMat;
    trench.receiveShadows = true;
    trench.isPickable = false;

    // Anillo perimetral de seguridad PLANO sobre la plataforma (rotation.x = 0)
    const padRing = BABYLON.MeshBuilder.CreateTorus('LaunchPadPerimeter', {
      diameter: 68,
      thickness: 0.55,
      tessellation: 64
    }, this.scene);
    padRing.position.set(-4, -0.95, 0);
    padRing.rotation.x = 0;
    const padRingMat = new BABYLON.PBRMaterial('PadRingMat', this.scene);
    padRingMat.albedoColor = new BABYLON.Color3(0.92, 0.68, 0.14);
    padRingMat.metallic = 0.2;
    padRingMat.roughness = 0.45;
    padRing.material = padRingMat;
    padRing.isPickable = false;

    // 4 Torres pararrayos metálicas ancladas sobre la plataforma de hormigón
    const beaconMat = new BABYLON.StandardMaterial('PadBeaconMat', this.scene);
    beaconMat.emissiveColor = new BABYLON.Color3(1.0, 0.22, 0.12);
    beaconMat.disableLighting = true;

    const mastMat = new BABYLON.PBRMaterial('PadMastMat', this.scene);
    mastMat.albedoColor = new BABYLON.Color3(0.55, 0.59, 0.65);
    mastMat.metallic = 0.82;
    mastMat.roughness = 0.34;

    const mastAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    mastAngles.forEach((ang, idx) => {
      const mx = -4 + Math.cos(ang) * 34;
      const mz = Math.sin(ang) * 34;
      const mast = BABYLON.MeshBuilder.CreateCylinder(`LightningMast_${idx}`, {
        height: 58,
        diameterTop: 0.38,
        diameterBottom: 1.5,
        tessellation: 12
      }, this.scene);
      mast.position.set(mx, 28, mz);
      mast.material = mastMat;
      mast.isPickable = false;
      this.addShadowCaster(mast);

      const footing = BABYLON.MeshBuilder.CreateBox(`MastFooting_${idx}`, {
        width: 3.0, height: 1.4, depth: 3.0
      }, this.scene);
      footing.position.set(mx, -0.5, mz);
      footing.material = concreteMat;
      footing.isPickable = false;

      const beacon = BABYLON.MeshBuilder.CreateSphere(`MastBeacon_${idx}`, { diameter: 0.9 }, this.scene);
      beacon.position.set(mx, 57.5, mz);
      beacon.material = beaconMat;
      beacon.isPickable = false;
      this.padBeacons.push(beacon);
    });

    // 4. Nubes estratificadas realistas en altitud media
    const cloudMat = new BABYLON.StandardMaterial('CloudLayerMat', this.scene);
    cloudMat.diffuseColor = new BABYLON.Color3(0.92, 0.95, 1.0);
    cloudMat.emissiveColor = new BABYLON.Color3(0.25, 0.33, 0.45);
    cloudMat.alpha = 0.24;
    cloudMat.disableLighting = true;

    for (let c = 0; c < 24; c++) {
      const angle = (c / 24) * Math.PI * 2 + (c % 3) * 0.25;
      const dist = 120 + (c % 5) * 65;
      const cy = 42 + (c % 5) * 18;
      const cloud = BABYLON.MeshBuilder.CreateSphere(`CloudPuff_${c}`, { diameter: 1, segments: 10 }, this.scene);
      cloud.position.set(Math.cos(angle) * dist, cy, Math.sin(angle) * dist);
      cloud.scaling.set(34 + (c % 3) * 14, 5.5 + (c % 2) * 3.0, 22 + (c % 4) * 9);
      cloud.material = cloudMat;
      cloud.isPickable = false;
      this.cloudMeshes.push(cloud);
    }

    // 5. Barcaza Autónoma de Aterrizaje en el Océano (ASDS) en (160, -2.0, 32)
    const droneShip = BABYLON.MeshBuilder.CreateBox('AutonomousDroneShip', {
      width: 38,
      height: 3.6,
      depth: 68
    }, this.scene);
    droneShip.position.set(160, -1.8, 32);
    const shipMat = new BABYLON.PBRMaterial('ShipMat', this.scene);
    shipMat.albedoTexture = this.createDroneShipDeckTexture();
    shipMat.metallic = 0.42;
    shipMat.roughness = 0.56;
    droneShip.material = shipMat;
    droneShip.receiveShadows = true;
    droneShip.isPickable = false;

    const hullMat = new BABYLON.PBRMaterial('ShipHullMat', this.scene);
    hullMat.albedoColor = new BABYLON.Color3(0.14, 0.16, 0.19);
    hullMat.metallic = 0.65;
    hullMat.roughness = 0.48;

    // Borda perimetral, contenedores técnicos, radar y muro deflector de llamas en la barcaza
    const blastWall = BABYLON.MeshBuilder.CreateBox('DroneBlastWall', { width: 34, height: 4.0, depth: 1.4 }, this.scene);
    blastWall.position.set(0, 3.6, -28);
    blastWall.parent = droneShip;
    blastWall.material = hullMat;

    const eqContainer = BABYLON.MeshBuilder.CreateBox('DroneContainer', { width: 6.5, height: 3.0, depth: 12.0 }, this.scene);
    eqContainer.position.set(-12, 3.2, -25);
    eqContainer.parent = droneShip;
    eqContainer.material = hullMat;

    const radarMast = BABYLON.MeshBuilder.CreateCylinder('DroneRadarMast', { height: 4.5, diameter: 0.7 }, this.scene);
    radarMast.position.set(13, 3.9, -26);
    radarMast.parent = droneShip;
    radarMast.material = hullMat;

    const radarDome = BABYLON.MeshBuilder.CreateSphere('DroneRadarDome', { diameter: 2.2 }, this.scene);
    radarDome.position.set(13, 6.2, -26);
    radarDome.parent = droneShip;
    const domeMat = new BABYLON.PBRMaterial('RadarDomeMat', this.scene);
    domeMat.albedoColor = new BABYLON.Color3(0.92, 0.94, 0.96);
    domeMat.metallic = 0.15;
    domeMat.roughness = 0.3;
    radarDome.material = domeMat;

    // Diana de aterrizaje PLANO sobre la cubierta (rotation.x = 0)
    const targetRing = BABYLON.MeshBuilder.CreateTorus('LandingTargetRing', {
      diameter: 18,
      thickness: 0.7,
      tessellation: 48
    }, this.scene);
    targetRing.position.set(160, 0.05, 32);
    targetRing.rotation.x = 0;
    const ringMat = new BABYLON.StandardMaterial('TargetRingMat', this.scene);
    ringMat.diffuseColor = new BABYLON.Color3(0.98, 0.8, 0.12);
    ringMat.emissiveColor = new BABYLON.Color3(0.55, 0.42, 0.04);
    targetRing.material = ringMat;
    targetRing.isPickable = false;

    // Balizas guía luminosas en cubierta
    const guideMat = new BABYLON.StandardMaterial('DroneGuideLightMat', this.scene);
    guideMat.emissiveColor = new BABYLON.Color3(0.15, 0.95, 0.55);
    guideMat.disableLighting = true;
    const deckOffsets = [[-16, -30], [16, -30], [-16, 0], [16, 0], [-16, 30], [16, 30]];
    deckOffsets.forEach(([ox, oz], idx) => {
      const lightMesh = BABYLON.MeshBuilder.CreateSphere(`DroneLight_${idx}`, { diameter: 1.0 }, this.scene);
      lightMesh.position.set(ox, 2.0, oz);
      lightMesh.parent = droneShip;
      lightMesh.material = guideMat;
      this.droneLights.push(lightMesh);
    });
  }

  createRealisticMoon() {
    const tex = new BABYLON.DynamicTexture('MoonSurfaceTex', { width: 1024, height: 512 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(0, 0, 1024, 512);

    let seed = 8821;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Mares lunares oscuros
    for (let i = 0; i < 18; i++) {
      const mx = rand() * 1024;
      const my = 70 + rand() * 372;
      const mr = 35 + rand() * 85;
      const g = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      g.addColorStop(0, 'rgba(68, 72, 80, 0.65)');
      g.addColorStop(0.7, 'rgba(84, 89, 98, 0.35)');
      g.addColorStop(1, 'rgba(130, 136, 144, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cráteres de impacto con borde iluminado
    for (let i = 0; i < 240; i++) {
      const cx = rand() * 1024;
      const cy = 20 + rand() * 472;
      const cr = 3 + Math.pow(rand(), 2.2) * 28;
      ctx.fillStyle = 'rgba(74, 78, 86, 0.45)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 222, 228, 0.42)';
      ctx.lineWidth = Math.max(1, cr * 0.14);
      ctx.beginPath();
      ctx.arc(cx, cy, cr, -Math.PI * 0.8, Math.PI * 0.25);
      ctx.stroke();
    }
    tex.update();

    const bump = new BABYLON.DynamicTexture('MoonBumpTex', { width: 512, height: 256 }, this.scene, true);
    const bctx = bump.getContext();
    bctx.drawImage(ctx.canvas, 0, 0, 512, 256);
    bump.update();

    this.moonGlobe = BABYLON.MeshBuilder.CreateSphere('MoonGlobe', { diameter: 260, segments: 48 }, this.scene);
    this.moonGlobe.position.set(1950, 880, 180);
    this.moonGlobe.isPickable = false;

    const moonMat = new BABYLON.PBRMaterial('MoonPBRMat', this.scene);
    moonMat.albedoTexture = tex;
    moonMat.bumpTexture = bump;
    moonMat.bumpTexture.level = 0.6;
    moonMat.metallic = 0.04;
    moonMat.roughness = 0.92;
    moonMat.emissiveColor = new BABYLON.Color3(0.08, 0.085, 0.095);
    this.moonGlobe.material = moonMat;
  }

  animateEnvironment() {
    this._animTime += 0.016;
    if (this.oceanTexture) {
      this.oceanTexture.uOffset = (this._animTime * 0.015) % 1;
      this.oceanTexture.vOffset = (this._animTime * 0.01) % 1;
    }
    if (this.oceanBumpTexture) {
      this.oceanBumpTexture.uOffset = (this._animTime * -0.022) % 1;
      this.oceanBumpTexture.vOffset = (this._animTime * 0.018) % 1;
    }
    const pulse = 0.55 + 0.45 * Math.sin(this._animTime * 3.5);
    this.padBeacons.forEach((b) => {
      if (b.material) b.material.emissiveColor.set(pulse, 0.16 * pulse, 0.08 * pulse);
    });
    const deckPulse = 0.65 + 0.35 * Math.sin(this._animTime * 2.4);
    this.droneLights.forEach((l) => {
      if (l.material) l.material.emissiveColor.set(0.1 * deckPulse, 0.95 * deckPulse, 0.55 * deckPulse);
    });
  }

  updateAtmosphere(altitudeMeters = 0) {
    if (!this.scene) return;
    const t = Math.min(1, Math.max(0, altitudeMeters / 70000));
    const r = 0.055 * (1 - t) + 0.004 * t;
    const g = 0.11 * (1 - t) + 0.007 * t;
    const b = 0.21 * (1 - t) + 0.015 * t;
    this.scene.clearColor.set(r, g, b, 1.0);
    this.scene.fogDensity = 0.00032 * (1 - t);

    if (this.horizonGlow?.material) {
      this.horizonGlow.material.alpha = 0.24 * (1 - t * 0.85);
    }
    if (this.ambientLight) {
      this.ambientLight.intensity = 0.65 - t * 0.24;
    }
    if (this.starPointsMesh) {
      this.starPointsMesh.visibility = Math.min(1, 0.2 + t * 0.9);
    }
    // Desvanecer nubes por encima de 20 km para no mostrar óvalos oscuros en el espacio
    const cloudFade = Math.max(0, 1 - Math.max(0, altitudeMeters - 6000) / 14000);
    const cloudMat = this.cloudMeshes[0]?.material;
    if (cloudMat) {
      cloudMat.alpha = 0.22 * cloudFade;
    }
    this.cloudMeshes.forEach((c) => c.setEnabled(cloudFade > 0.02));
  }

  setCameraFocus(targetMode, targetPos = null) {
    this.viewFocus = targetMode;
    if (!this.camera) return;

    if (targetPos) {
      this.camera.setTarget(targetPos);
      return;
    }

    switch (targetMode) {
      case 'STAGE1':
        this.camera.setTarget(targetPos || new BABYLON.Vector3(0, 14, 0));
        this.camera.radius = 68;
        this.camera.alpha = Math.PI / 2.25;
        this.camera.beta = Math.PI / 2.55;
        break;
      case 'STAGE2':
        this.camera.setTarget(targetPos || new BABYLON.Vector3(0, 44, 0));
        this.camera.radius = 52;
        this.camera.alpha = Math.PI / 2.25;
        this.camera.beta = Math.PI / 2.55;
        break;
      case 'PAD':
        this.camera.setTarget(new BABYLON.Vector3(-8, 34, 0));
        this.camera.radius = 128;
        break;
      case 'SHIP':
        this.camera.setTarget(new BABYLON.Vector3(160, 4, 32));
        this.camera.radius = 85;
        this.camera.alpha = Math.PI / 3;
        this.camera.beta = Math.PI / 2.9;
        break;
      case 'MOON':
        this.camera.setTarget(new BABYLON.Vector3(1950, 880, 180));
        this.camera.radius = 480;
        break;
      case 'FULL':
      default:
        this.camera.setTarget(targetPos || new BABYLON.Vector3(0, 38, 0));
        this.camera.radius = 125;
        this.camera.alpha = Math.PI / 2.25;
        this.camera.beta = Math.PI / 2.55;
        break;
    }
  }

  updateEngineLights(s1Thrust, s2Thrust, s1Pos, s2Pos) {
    if (this.plumeLightS1) {
      if (s1Thrust > 0) {
        this.plumeLightS1.intensity = 2.6 + Math.random() * 1.2;
        if (s1Pos) this.plumeLightS1.position.copyFrom(s1Pos).addInPlace(new BABYLON.Vector3(0, -3, 0));
      } else {
        this.plumeLightS1.intensity = 0;
      }
    }

    if (this.plumeLightS2) {
      if (s2Thrust > 0) {
        this.plumeLightS2.intensity = 1.9 + Math.random() * 0.8;
        if (s2Pos) this.plumeLightS2.position.copyFrom(s2Pos).addInPlace(new BABYLON.Vector3(0, -2, 0));
      } else {
        this.plumeLightS2.intensity = 0;
      }
    }
  }

  applyScreenShake(intensity) {
    if (!this.camera) return;
    this.camera.target.subtractInPlace(this._shakeOffset);
    this._shakeOffset.set(0, 0, 0);
    if (intensity <= 0.005) return;

    const factor = Math.min(0.18, intensity * 0.35);
    this._shakeOffset.set(
      (Math.random() - 0.5) * factor,
      (Math.random() - 0.5) * factor,
      (Math.random() - 0.5) * factor * 0.4
    );
    this.camera.target.addInPlace(this._shakeOffset);
  }

  initNativeWebGLFallback() {
    this.isBabylonReady = false;
    const gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
    if (!gl) {
      console.warn('WebGL no soportado.');
      return;
    }
    this.gl = gl;
    gl.clearColor(0.015, 0.02, 0.035, 1.0);
    gl.enable(gl.DEPTH_TEST);
  }
}
