// Puente unificado NAUTILUS <-> AETHER 3D (Babylon.js, física, ensamblaje, HUD, aprendizaje).
import { Scene3DManager } from '../rendering/scene3D.js';
import { LaunchTowerManager } from '../rendering/launchTower.js';
import { SaturnRocketModel } from '../rendering/saturnModel.js';
import { Rocket3DModelManager } from '../rendering/rocketModel.js';
import { SandboxEffectsManager } from '../sandbox/sandboxEffects.js';
import { SandboxAudioEngine } from '../sandbox/sandboxAudio.js';
import { SandboxPhysicsEngine, SANDBOX_PRESETS } from '../sandbox/sandboxPhysics.js';
import { SandboxAssembly3D } from '../sandbox/sandboxAssembly3D.js';
import { variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';
import { LearningProgress } from '../learning/progress.js';
import { initI18n, t, setLanguage, language } from '../ui/i18n.js';
import { RocketHudCanvas } from './RocketHudCanvas.js';
import { colorPorRazon } from './StressSvgTrace.js';
import { cargarHudConfig, guardarHudConfig } from './HudConfig.js';
import { cargarTeclas, guardarTeclas } from './KeyBindings.js';
import { cargarExpediciones, registrarExpedicion, borrarExpediciones } from './ExpedicionLog.js';
import {
  cargarBitacora, agregarEntradaBitacora, actualizarNotaBitacora, borrarBitacora
} from './BitacoraAprendizaje.js';

const CLAVE_AJUSTES = 'aether.settings';
const CLAVE_CONFIG = 'aether.config';
const almacen = () => { try { return localStorage; } catch { return null; } };
const cargarJson = async (ruta) => {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (${r.status})`);
  return r.json();
};

export function createDefaultSettings() {
  return {
    gravity: 9.81,
    atmosphereDensity: 1.0,
    windSpeed: 6,
    ambientTempK: 293,
    clima: 'despejado',
    mostrarDatos: true,
    hullAlpha: 1,
    calidadGrafica: 'alta'
  };
}

export class AetherAppBridge {
  constructor() {
    this.ready = false;
    this.panel = document.getElementById('panel');
    this.stage = document.getElementById('stage');
    this.canvas = document.getElementById('render');
    this.hudCanvas = document.getElementById('hud');
    this.hud = new RocketHudCanvas(this.hudCanvas);
    this.hud.setInstrumentos(cargarHudConfig(almacen()));

    this.settings = this._cargarAjustes();
    this.teclas = cargarTeclas(almacen());
    this.activeRoute = 'inicio';
    this.activeScene = false;
    this.sceneMode = 'taller';
    this.activeScenarioId = 'nominal';
    this.demoMode = (() => { try { return almacen()?.getItem('cohete_demo_mode') === '1'; } catch { return false; } })();

    this.physics = new SandboxPhysicsEngine();
    this.physics.setParams({
      gravity: this.settings.gravity,
      atmosphereDensity: this.settings.atmosphereDensity,
      windSpeed: this.settings.windSpeed,
      ambientTempK: this.settings.ambientTempK
    });
    this._restaurarConfiguracion();

    this.history = [this._clonarEstadoEnsamblaje()];
    this.historyIdx = 0;

    this.samples = [];
    this.chartPoints = [];
    this._lastSampleTime = -1;
    this.resultado = null;
    this.prediccionPrueba = null;
    this.manualMode = false;
    this.manualThrottle = 1;
    this.hullAlpha = 1;
    this.colorAcabado = '#e5edf4';
    this.plumaIntensidad = 1;

    this._onUIUpdate = null;
    this._resizeObserver = null;
    this._libroPendiente = null;
    this.t = (clave, fallback) => {
      const tr = t(clave);
      return tr && tr !== clave ? tr : (fallback ?? clave);
    };
  }

  async init(onProgress = () => {}) {
    onProgress(8, 'Cargando textos e idiomas…');
    await initI18n();

    onProgress(22, 'Cargando libros, currículo STEAM y tareas…');
    const [
      manifest, lessons, rubrics, objectives, tasks, scenariosData,
      libroPiezas, libroMateriales, libroCiencia
    ] = await Promise.all([
      cargarJson('./manifest.json'),
      cargarJson('./data/lecciones.json'),
      cargarJson('./data/rubrics.json'),
      cargarJson('./data/objectives.json'),
      cargarJson('./data/tasks.json'),
      cargarJson('./data/scenarios.json'),
      cargarJson('./data/books/libro-piezas.json'),
      cargarJson('./data/books/libro-materiales.json'),
      cargarJson('./data/books/libro-ciencia.json')
    ]);

    this.datos = {
      manifest,
      lessons,
      rubrics,
      objectives,
      tasks,
      scenarios: scenariosData.scenarios || [],
      libros: {
        piezas: libroPiezas,
        materiales: libroMateriales,
        ciencia: libroCiencia
      }
    };
    this.proyecto_id = manifest.proyecto_id || 'cohete-steam';
    this.progress = new LearningProgress(almacen() || { getItem: () => null, setItem: () => {} }, lessons, rubrics);

    onProgress(42, 'Inicializando motor 3D Babylon.js 9.35…');
    this.sceneManager = new Scene3DManager(this.canvas);
    await new Promise((resolve) => {
      const start = performance.now();
      const timer = setInterval(() => {
        if (this.sceneManager.isBabylonReady || performance.now() - start > 5000) {
          clearInterval(timer);
          resolve();
        }
      }, 40);
    });

    const scene = this.sceneManager.scene;
    if (scene && this.sceneManager.isBabylonReady) {
      this.tower = new LaunchTowerManager(scene);
      this.sceneManager.towerRef = this.tower;
      this.saturn = new SaturnRocketModel(scene);
      this.effects = new SandboxEffectsManager(scene);
      this.audio = new SandboxAudioEngine();

      this.flightModel = new Rocket3DModelManager(scene, this.sceneManager);
      await this.flightModel.load((p) => onProgress(48 + p * 38, 'Cargando modelos glTF y plataformas…'));

      // Puente compatible con SandboxAssembly3D para armado magnético 3D nativo
      this.controller = {
        findPartByMesh: (mesh) => {
          let cur = mesh;
          while (cur) {
            const found = this.saturn?.parts?.find((p) => p.node === cur);
            if (found) return found;
            cur = cur.parent;
          }
          return null;
        },
        highlightPart: (part, enabled) => {
          part?.node?.getChildMeshes().forEach((m) => {
            m.renderOutline = Boolean(enabled);
            if (enabled) {
              m.outlineColor = new BABYLON.Color3(0.26, 0.79, 0.91);
              m.outlineWidth = 0.08;
            }
          });
        }
      };

      const self = this;
      this.sandboxCtrlProxy = {
        get active() { return self.activeScene && (self.activeRoute === 'ensamblaje' || self.activeRoute === 'pruebas'); },
        app: { sceneManager: this.sceneManager, saturn: this.saturn, controller: this.controller },
        physics: this.physics,
        effects: this.effects,
        audio: this.audio,
        ui: {
          renderPartsPalette: () => this._onUIUpdate?.('parts'),
          renderFuelsEditor: () => this._onUIUpdate?.('fuels'),
          updateHUD: () => this._onUIUpdate?.('hud'),
          showToast: (msg, level = 'info') => this.aviso(msg, level === 'crit' ? 'error' : level)
        },
        applyConfigTo3D: () => this.applyConfigTo3D(),
        stopAndReset: () => this.stopAndReset()
      };

      this.assembly3D = new SandboxAssembly3D(this.sandboxCtrlProxy);
      this.sandboxCtrlProxy.assembly3D = this.assembly3D;

      this._setupGpuRecovery(scene);
      scene.onBeforeRenderObservable.add(() => this._frame(Math.min(0.05, this.sceneManager.engine.getDeltaTime() / 1000)));
    } else {
      this.audio = { ensureContext() {}, playSnap() {}, playSparks() {}, playAlarm() {}, updateContinuous() {}, stopAll() {}, setMuted() {}, muted: false };
    }

    this._setupResize();
    this._setupKeyboard();
    this.aplicarClima(this.settings.clima);
    this.applyConfigTo3D();

    onProgress(100, 'Laboratorio AETHER listo.');
    this.ready = true;
  }

  _setupGpuRecovery(scene) {
    scene.getEngine().onContextLostObservable?.add(() => {
      this.aviso('Se perdió el contexto WebGL. Recarga la vista si el 3D no responde.', 'error');
    });
  }

  _setupResize() {
    const sync = () => {
      this.sceneManager?.engine?.resize();
      if (this.sceneManager?.camera && window.BABYLON) {
        this.sceneManager.camera.viewport = new BABYLON.Viewport(0, 0, 1, 1);
      }
      this.hud.resize();
      this._actualizarReservasHud();
    };
    window.addEventListener('resize', sync);
    if (typeof ResizeObserver === 'function' && this.stage) {
      this._resizeObserver = new ResizeObserver(sync);
      this._resizeObserver.observe(this.stage);
    }
  }

  _actualizarReservasHud() {
    if (!this.stage) return;
    const base = this.stage.getBoundingClientRect();
    const ids = ['btn-hud', 'btn-ajustes-piloto', 'btn-pausa', 'controles-inmersivos', 'stage-cam-bar', 'estado-mision'];
    this.hud.reservas = ids
      .map((id) => document.getElementById(id))
      .filter((el) => el && !el.hidden && !el.classList.contains('oculto') && el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
      });
  }

  _setupKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.code === this.teclas.cascoX && this.activeScene) {
        e.preventDefault();
        this.toggleHullXRay();
      } else if (e.code === this.teclas.camara && this.activeScene) {
        e.preventDefault();
        this.siguienteCamara();
      } else if (e.code === this.teclas.separar && this.activeRoute === 'pruebas' && this.physics.started) {
        e.preventDefault();
        this.separateStage();
      } else if (e.code === this.teclas.reiniciar && this.activeScene) {
        e.preventDefault();
        this.stopAndReset();
      } else if (e.code === this.teclas.despegar && this.activeRoute === 'pruebas' && this.manualMode) {
        e.preventDefault();
        this.manualThrottle = Math.min(1, Number((this.manualThrottle + 0.1).toFixed(2)));
        if (!this.physics.started || !this.physics.isRunning) this.startFlight();
      } else if (e.code === this.teclas.frenar && this.activeRoute === 'pruebas' && this.manualMode) {
        e.preventDefault();
        this.manualThrottle = Math.max(0, Number((this.manualThrottle - 0.1).toFixed(2)));
      } else if (e.code === this.teclas.patas && this.activeRoute === 'pruebas') {
        e.preventDefault();
        this.deployLegsManual();
      } else if (e.code === this.teclas.aletas && this.activeRoute === 'pruebas') {
        e.preventDefault();
        this.physics.params.hasGridFins = !this.physics.params.hasGridFins;
        this.aviso(`Aletas de rejilla: ${this.physics.params.hasGridFins ? 'Activas' : 'Desactivadas'}`);
      }
    });
  }

  mostrarEscena(visible, mode = 'taller') {
    this.activeScene = Boolean(visible);
    this.sceneMode = mode;
    const main = document.getElementById('main');
    if (main) main.classList.toggle('con-escena', this.activeScene);
    const camBar = document.getElementById('stage-cam-bar');
    if (camBar) camBar.classList.toggle('oculto', !this.activeScene);
    if (!visible) {
      this.hud.limpiar();
      this.setCascoAlpha(1);
      this.limpiarMapaEstres();
      document.getElementById('guia-colocacion')?.setAttribute('hidden', '');
      document.getElementById('estado-mision')?.setAttribute('hidden', '');
    } else {
      requestAnimationFrame(() => {
        this.sceneManager?.engine?.resize();
        if (this.sceneManager?.camera && window.BABYLON) {
          this.sceneManager.camera.viewport = new BABYLON.Viewport(0, 0, 1, 1);
        }
        this.hud.resize();
        this._actualizarReservasHud();
      });
    }
  }

  _clonarEstadoEnsamblaje() {
    return {
      variants: [...this.physics.config.variants],
      fuels: { ...this.physics.config.fuels },
      fuelLoads: { 0: 1, 3: 1, 5: 1, ...(this.physics.config.fuelLoads || {}) },
      assembled: [...this.physics.config.assembled],
      loose: Array.from(this.assembly3D?.looseParts?.entries() || [])
    };
  }

  pushHistory() {
    const snap = this._clonarEstadoEnsamblaje();
    this.history = this.history.slice(0, this.historyIdx + 1);
    this.history.push(snap);
    if (this.history.length > 35) this.history.shift();
    this.historyIdx = this.history.length - 1;
    this._guardarConfiguracion();
  }

  canUndo() { return this.historyIdx > 0; }
  canRedo() { return this.historyIdx < this.history.length - 1; }

  undo() {
    if (!this.canUndo()) return false;
    this.historyIdx--;
    this._aplicarSnapshotEnsamblaje(this.history[this.historyIdx]);
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.historyIdx++;
    this._aplicarSnapshotEnsamblaje(this.history[this.historyIdx]);
    return true;
  }

  _aplicarSnapshotEnsamblaje(snap) {
    if (!snap) return;
    if (this.physics.started) this.stopAndReset();
    this.physics.config.variants = [...snap.variants];
    this.physics.config.fuels = { ...snap.fuels };
    this.physics.config.fuelLoads = { ...snap.fuelLoads };
    this.physics.config.assembled = [...snap.assembled];
    this.assembly3D?.looseParts?.clear();
    for (const [k, v] of snap.loose || []) this.assembly3D?.looseParts?.set(k, v);
    this.physics.setConfig(this.physics.config);
    this.applyConfigTo3D();
    this._guardarConfiguracion();
    this._onUIUpdate?.('all');
  }

  _guardarConfiguracion() {
    try {
      almacen()?.setItem(CLAVE_CONFIG, JSON.stringify({
        variants: this.physics.config.variants,
        fuels: this.physics.config.fuels,
        fuelLoads: this.physics.config.fuelLoads,
        assembled: this.physics.config.assembled
      }));
    } catch { /* sin cuota */ }
  }

  _restaurarConfiguracion() {
    try {
      const raw = JSON.parse(almacen()?.getItem(CLAVE_CONFIG) ?? 'null');
      if (raw && Array.isArray(raw.variants) && raw.variants.length === 9) {
        this.physics.setConfig(raw);
      }
    } catch { /* usar defecto */ }
  }

  _cargarAjustes() {
    const def = createDefaultSettings();
    try {
      const raw = JSON.parse(almacen()?.getItem(CLAVE_AJUSTES) ?? 'null');
      return raw && typeof raw === 'object' ? { ...def, ...raw } : def;
    } catch {
      return def;
    }
  }

  guardarAjustes(nuevo) {
    this.settings = nuevo ? { ...createDefaultSettings(), ...nuevo } : createDefaultSettings();
    try {
      if (nuevo) almacen()?.setItem(CLAVE_AJUSTES, JSON.stringify(this.settings));
      else almacen()?.removeItem(CLAVE_AJUSTES);
    } catch { /* ok */ }
    this.physics.setParams({
      gravity: Number(this.settings.gravity) || 9.81,
      atmosphereDensity: Number(this.settings.atmosphereDensity) ?? 1.0,
      windSpeed: Number(this.settings.windSpeed) || 0,
      ambientTempK: Number(this.settings.ambientTempK) || 293
    });
    this.aplicarClima(this.settings.clima);
  }

  aplicarClima(clima = 'despejado') {
    this.settings.clima = clima;
    const sc = this.sceneManager?.scene;
    if (!sc) return;
    if (clima === 'nocturno') {
      sc.clearColor?.set(0.015, 0.03, 0.07, 1);
      if (this.sceneManager.ambientLight) this.sceneManager.ambientLight.intensity = 0.32;
      if (this.sceneManager.sunLight) this.sceneManager.sunLight.intensity = 0.55;
    } else if (clima === 'nublado') {
      sc.clearColor?.set(0.09, 0.14, 0.21, 1);
      if (this.sceneManager.ambientLight) this.sceneManager.ambientLight.intensity = 0.72;
      if (this.sceneManager.sunLight) this.sceneManager.sunLight.intensity = 0.9;
    } else {
      this.sceneManager.updateAtmosphere?.((this.physics.s1?.altitude || 0));
      if (this.sceneManager.ambientLight) this.sceneManager.ambientLight.intensity = 0.65;
      if (this.sceneManager.sunLight) this.sceneManager.sunLight.intensity = 1.65;
    }
  }

  applyConfigTo3D() {
    if (!this.saturn || this.physics.started) return;
    const cfg = this.physics.config;
    this.saturn.rocketRoot.setEnabled(true);
    this.saturn.parts.forEach((part, i) => {
      const assembled = cfg.assembled[i];
      const loose = !assembled ? this.assembly3D?.looseParts?.get(i) : null;
      const v = variantFor(cfg, i);
      this.saturn.applyVariant(i, {
        family: v.family,
        scale: v.scale,
        color: { A: '#e5edf4', B: '#55c9e8', C: '#f4b45e' }[v.family],
        engines: [0, 3].includes(i) ? v.engines : null
      });
      part.node.rotation.set(0, 0, 0);
      part.node.rotationQuaternion = null;
      if (assembled) {
        part.node.setEnabled(true);
        part.node.position.set(0, part.targetY, 0);
        part.currentY = part.targetY;
        part.isSnapped = true;
        this.assembly3D?._setLooseHighlight(part, false);
      } else if (loose) {
        part.node.setEnabled(true);
        part.node.position.set(loose.x, loose.y, loose.z ?? 0);
        part.currentY = loose.y;
        part.isSnapped = false;
        this.assembly3D?._setLooseHighlight(part, true);
      } else {
        part.node.setEnabled(false);
        part.node.position.set(0, part.targetY, 0);
        part.currentY = part.targetY;
        part.isSnapped = false;
        this.assembly3D?._setLooseHighlight(part, false);
      }
    });
    this.setCascoAlpha(this.hullAlpha);
    const anyMissing = cfg.assembled.some((a) => !a) || (this.assembly3D?.looseParts?.size || 0) > 0;
    if (this.activeRoute === 'ensamblaje') this.assembly3D?.showSnapGuides(-1, anyMissing);
    else this.assembly3D?.hideSnapGuides();
  }

  setCascoAlpha(alpha = 1) {
    this.hullAlpha = Number(alpha) < 0.95 ? 0.36 : 1.0;
    this.saturn?.parts?.forEach((part, idx) => {
      part.node.getChildMeshes().forEach((mesh) => {
        if (!mesh.material) return;
        const n = (mesh.name || '').toLowerCase();
        const isHull = [1, 3, 5, 6].includes(idx) && !n.includes('glow') && !n.includes('nozzle');
        if (isHull) {
          mesh.material.alpha = this.hullAlpha;
          mesh.material.transparencyMode = this.hullAlpha < 0.95 ? 2 : 0;
        }
      });
    });
  }

  toggleHullXRay() {
    this.setCascoAlpha(this.hullAlpha < 0.95 ? 1 : 0.36);
    this.aviso(this.hullAlpha < 0.95 ? 'Vista rayos X del fuselaje activada (tecla X).' : 'Fuselaje opaco restaurado.');
    this._onUIUpdate?.('hud');
  }

  aplicarMapaEstres(razones = []) {
    if (!this.saturn || !window.BABYLON) return;
    this.limpiarMapaEstres();
    this.saturn.rocketRoot.setEnabled(true);
    this._stressMaterials = [];
    this.saturn.parts.forEach((part, idx) => {
      part.node.setEnabled(true);
      const colHex = colorPorRazon(razones[idx] ?? 0.25);
      const c3 = BABYLON.Color3.FromHexString(colHex);
      part.node.getChildMeshes().forEach((mesh, mIdx) => {
        if (!mesh.metadata) mesh.metadata = {};
        if (!mesh.metadata.stressOrigMat) mesh.metadata.stressOrigMat = mesh.material;
        const sm = new BABYLON.StandardMaterial(`StressMat_${idx}_${mIdx}`, this.sceneManager.scene);
        sm.diffuseColor = c3;
        sm.emissiveColor = c3.scale(0.35);
        sm.specularColor = new BABYLON.Color3(0.15, 0.15, 0.15);
        this._stressMaterials.push(sm);
        mesh.material = sm;
      });
    });
  }

  limpiarMapaEstres() {
    if (!this.saturn) return;
    this.saturn.parts.forEach((part) => {
      part.node.getChildMeshes().forEach((mesh) => {
        if (mesh.metadata?.stressOrigMat) {
          mesh.material = mesh.metadata.stressOrigMat;
          delete mesh.metadata.stressOrigMat;
        }
      });
    });
    if (this._stressMaterials) {
      this._stressMaterials.forEach((m) => m.dispose?.());
      this._stressMaterials = null;
    }
    this.applyConfigTo3D();
  }

  setVariant(slotIndex, family) {
    if (this.physics.started) this.stopAndReset();
    this.assembly3D?.looseParts?.delete(slotIndex);
    this.physics.config.variants[slotIndex] = family;
    this.physics.config.assembled[slotIndex] = true;
    this.physics.setConfig(this.physics.config);
    this.pushHistory();
    this.applyConfigTo3D();
    this.assembly3D?.triggerLockFeedback(slotIndex);
    this._onUIUpdate?.('all');
  }

  setFamilyAll(family) {
    if (this.physics.started) this.stopAndReset();
    this.assembly3D?.looseParts?.clear();
    this.physics.config.variants = Array(9).fill(family);
    this.physics.config.assembled = Array(9).fill(true);
    const fuelByFam = { A: 'KEROLOX', B: 'METLOX', C: 'HYDROLOX' };
    this.physics.config.fuels[0] = fuelByFam[family];
    this.physics.config.fuels[3] = family === 'B' ? 'METLOX' : 'HYDROLOX';
    this.physics.config.fuels[5] = family === 'B' ? 'METLOX' : 'HYDROLOX';
    this.physics.config.fuelLoads = { 0: 1, 3: 1, 5: 1 };
    this.physics.setConfig(this.physics.config);
    this.pushHistory();
    this.applyConfigTo3D();
    this.aviso(`Familia ${family} instalada (9/9 piezas y combustibles compatibles).`, 'ok');
    this._onUIUpdate?.('all');
  }

  toggleAssembled(slotIndex, assembled) {
    if (this.physics.started) this.stopAndReset();
    this.assembly3D?.looseParts?.delete(slotIndex);
    this.physics.config.assembled[slotIndex] = Boolean(assembled);
    this.physics.setConfig(this.physics.config);
    this.pushHistory();
    this.applyConfigTo3D();
    this.audio?.playSnap?.();
    this._onUIUpdate?.('all');
  }

  updateFuel(stageSlot, fuelKey, loadFraction) {
    if (this.physics.started) this.stopAndReset();
    if (fuelKey) this.physics.config.fuels[stageSlot] = fuelKey;
    if (loadFraction !== undefined) {
      this.physics.config.fuelLoads = { 0: 1, 3: 1, 5: 1, ...(this.physics.config.fuelLoads || {}), [stageSlot]: Math.max(0, Math.min(1, Number(loadFraction) || 0)) };
    }
    this.physics.setConfig(this.physics.config);
    this.pushHistory();
    this._onUIUpdate?.('all');
  }

  matchFuels() {
    if (this.physics.started) this.stopAndReset();
    const cfg = this.physics.config;
    cfg.fuels[0] = variantFor(cfg, 1)?.fuel || variantFor(cfg, 0)?.fuel || 'KEROLOX';
    cfg.fuels[3] = variantFor(cfg, 3)?.fuel || 'HYDROLOX';
    cfg.fuels[5] = variantFor(cfg, 5)?.fuel || 'HYDROLOX';
    cfg.fuelLoads = { 0: 1, 3: 1, 5: 1 };
    this.physics.setConfig(cfg);
    this.pushHistory();
    this.aviso('Combustibles emparejados y cargados al 100 %.', 'ok');
    this._onUIUpdate?.('all');
  }

  loadScenarioPreset(presetId, { keepRocketConfig = false } = {}) {
    const preset = SANDBOX_PRESETS[presetId];
    if (!preset) return;
    this.activeScenarioId = presetId;
    this.stopAndReset();
    if (keepRocketConfig) {
      this.physics.setParams(preset.params);
    } else {
      this.assembly3D?.looseParts?.clear();
      this.physics.importScenario({ config: preset.config, params: preset.params });
      this.pushHistory();
    }
    this.applyConfigTo3D();
    this._onUIUpdate?.('all');
    this.aviso(`Escenario cargado: ${preset.name}`);
  }

  startFlight({ timeScale = 5, manual = false } = {}) {
    this.manualMode = Boolean(manual);
    this.audio?.ensureContext?.();
    this.physics.timeScale = Number(timeScale) || 5;
    const wasStarted = this.physics.started;
    if (!this.physics.start()) return false;

    if (!wasStarted) {
      this.samples = [];
      this.chartPoints = [];
      this._lastSampleTime = -1;
      this.resultado = null;
      const warnings = this.physics.preflightWarnings([...(this.assembly3D?.looseParts?.keys() || [])]);
      this.flightModel?.configure(this.physics.config, this.saturn, {
        forceModular: warnings.length > 0,
        looseParts: this.assembly3D?.looseParts
      });
      if (this.flightModel && !this.flightModel.modularMode) {
        this.saturn?.rocketRoot?.setEnabled(false);
        this.flightModel.setFinish(this.colorAcabado, this.plumaIntensidad);
      }
      this.assembly3D?.hideSnapGuides();
      this.tower?.retractSwingArms();
      this.setCameraMode('FULL');
      if (warnings.length > 0) {
        this.aviso(`⚠ Despegando con ${warnings.length} advertencia(s): riesgo de explosión RUD.`, 'warn');
      } else {
        this.aviso('🚀 ¡Ignición! Misión en progreso.', 'ok');
      }
    }
    this._onUIUpdate?.('flight');
    return true;
  }

  pauseFlight() {
    this.physics.pause();
    this.audio?.stopAll?.();
    this._onUIUpdate?.('flight');
  }

  separateStage() {
    const ok = this.physics.triggerStageSeparation();
    if (ok) {
      this.audio?.playSnap?.();
      this.aviso('Separación de etapas ejecutada.');
    } else {
      this.audio?.playSparks?.();
    }
    this._onUIUpdate?.('flight');
    return ok;
  }

  deployLegsManual() {
    if (!this.physics.started) return;
    this.physics.s1.legsDeployed = !this.physics.s1.legsDeployed;
    this.aviso(`Patas de aterrizaje: ${this.physics.s1.legsDeployed ? 'Desplegadas' : 'Retraídas'}`);
  }

  stopAndReset() {
    this.physics.reset();
    this.audio?.stopAll?.();
    this.effects?.clear?.();
    this.samples = [];
    this.chartPoints = [];
    this._lastSampleTime = -1;
    this.flightModel?.resetPositions?.();
    this.tower?.resetSwingArms?.();
    this.sceneManager?.updateAtmosphere?.(0);
    if (this.sceneManager?.camera && window.BABYLON) {
      this.sceneManager.setCameraFocus('FULL');
    }
    const rud = document.getElementById('rud-modal');
    if (rud) rud.hidden = true;
    this.applyConfigTo3D();
    this._onUIUpdate?.('flight');
  }

  setCameraMode(mode) {
    let targetPos = null;
    if (this.physics?.started && this.flightModel && window.BABYLON) {
      if (mode === 'STAGE2') {
        targetPos = this.flightModel.rootNodeS2.position.add(new BABYLON.Vector3(0, 8, 0));
      } else if (mode === 'STAGE1' || mode === 'FULL') {
        const useS2 = mode === 'FULL' && this.physics.params?.missionMode === 'lunar' && this.physics.isSeparated && this.physics.s1.hasLanded;
        const baseNode = useS2 ? this.flightModel.rootNodeS2 : this.flightModel.rootNodeS1;
        targetPos = baseNode.position.add(new BABYLON.Vector3(0, useS2 ? 8 : 16, 0));
      }
      if (targetPos) this.flightModel._camTarget?.copyFrom(targetPos);
    }
    this.sceneManager?.setCameraFocus(mode, targetPos);
    document.querySelectorAll('#stage-cam-bar button').forEach((b) => {
      b.classList.toggle('activo', b.dataset.cam === mode);
    });
  }

  siguienteCamara() {
    const modos = ['FULL', 'STAGE1', 'STAGE2', 'PAD', 'SHIP', 'MOON'];
    const actual = this.sceneManager?.viewFocus || 'FULL';
    const next = modos[(modos.indexOf(actual) + 1) % modos.length];
    this.setCameraMode(next);
  }

  setTimeScale(scale) {
    this.physics.timeScale = Number(scale) || 1;
    this._onUIUpdate?.('flight');
  }

  setDemoMode(enabled) {
    this.demoMode = Boolean(enabled);
    try { almacen()?.setItem('cohete_demo_mode', this.demoMode ? '1' : '0'); } catch { /* ok */ }
    this._onUIUpdate?.('all');
  }

  registrarBitacora(tipo, resumen, detalle = {}, nota = '') {
    return agregarEntradaBitacora(almacen(), tipo, resumen, detalle, nota);
  }

  obtenerBitacora() { return cargarBitacora(almacen()); }
  editarNotaBitacora(id, nota) { return actualizarNotaBitacora(almacen(), id, nota); }
  limpiarBitacora() { return borrarBitacora(almacen()); }

  obtenerExpediciones() { return cargarExpediciones(almacen()); }
  limpiarExpediciones() { return borrarExpediciones(almacen()); }

  abrirLibro(id, paginaTitulo = null) {
    this._libroPendiente = { id, paginaTitulo };
    location.hash = '#/libros';
  }

  previewArt(color, plume = 1) {
    this.colorAcabado = color || '#e5edf4';
    this.plumaIntensidad = Number(plume) || 1;
    this.flightModel?.setFinish?.(this.colorAcabado, this.plumaIntensidad);
  }

  setLanguageCode(code) {
    setLanguage(code);
    this._onUIUpdate?.('lang');
  }

  getLanguageCode() {
    return language();
  }

  aviso(texto, tipo = 'info') {
    const cont = document.getElementById('toasts');
    if (!cont) return;
    const tEl = document.createElement('div');
    tEl.className = `toast ${tipo === 'error' ? 'error' : tipo === 'crit' ? 'crit' : tipo === 'warn' ? 'warn' : tipo === 'ok' ? 'ok' : ''}`;
    tEl.textContent = texto;
    cont.append(tEl);
    while (cont.children.length > 4) cont.firstChild.remove();
    setTimeout(() => tEl.remove(), 4200);
  }

  _frame(dt) {
    if (!this.activeScene) return;

    this.assembly3D?.update(dt);
    if (this.activeRoute === 'pruebas' || this.physics.isRunning) {
      const wasResult = this.physics.result;
      if (this.manualMode) this.physics.params.throttle = this.manualThrottle;
      this.physics.step(dt);

      if (this.physics.started) {
        this.flightModel?.update(this.physics);
      }

      while (this.physics.fxQueue.length > 0) {
        const fx = this.physics.fxQueue.shift();
        const pos = new BABYLON.Vector3(
          (fx.downrange ?? this.physics.s1.downrange) / 250,
          Math.max(0.5, (fx.altitude ?? this.physics.s1.altitude) / 250 + (fx.slot ? fx.slot * 3 : 6)),
          (fx.crossrange ?? this.physics.s1.crossrange) / 250
        );
        this.effects?.triggerBurst(fx.type, pos);
        if (fx.type === 'sparks') this.audio?.playSparks?.();
      }

      const rocketPos = this.flightModel?.rootNodeS1?.position || new BABYLON.Vector3(0, 6, 0);
      this.effects?.update(dt, this.physics, rocketPos);

      const activeBody = this.physics.isSeparated && !this.physics.s1.hasLanded
        ? this.physics.s1
        : (this.physics.isSeparated ? this.physics.s2 : this.physics.s1);
      const anyThrust = this.physics.s1.throttle > 0.01
        ? this.physics.s1.throttle
        : (this.physics.isSeparated ? this.physics.s2.throttle : 0);
      this.audio?.updateContinuous?.(
        anyThrust, activeBody.altitude, this.physics.s1.leakRate,
        this.physics.isRunning && !this.physics.result
      );

      if (this.physics.started && this.physics.time - this._lastSampleTime >= 0.4) {
        const a = this.physics.s1;
        const b = this.physics.s2;
        this.chartPoints.push({
          t: this.physics.time,
          alt1: a.altitude,
          alt2: b.altitude,
          v1: a.velocity,
          v2: b.velocity,
          a1: a.acceleration,
          a2: b.acceleration,
          f1: (a.fuel / Math.max(1, a.fuelCapacity)) * 100,
          f2: (b.fuel / Math.max(1, b.fuelCapacity)) * 100,
          qKpa: (this.telemetryQ() / 1000)
        });
        if (this.chartPoints.length > 600) this.chartPoints.shift();
        this.samples.push(this.physics.snapshot());
        if (this.samples.length > 600) this.samples.shift();
        this._lastSampleTime = this.physics.time;
      }

      if (this.activeRoute === 'pruebas') {
        this.hud.dibujar(this.physics, { mostrarDatos: this.settings.mostrarDatos, camara: this.camaraActual || 'FULL' });
      } else {
        this.hud.limpiar();
      }

      if (!wasResult && this.physics.result) {
        this._onMissionFinished(this.physics.result);
      }

      if (this.physics.isRunning) {
        this._onUIUpdate?.('tick');
      }
    }
  }

  telemetryQ() {
    return this.physics.telemetry?.dynamicPressureQ || 0;
  }

  _onMissionFinished(res) {
    const sc = this.datos?.scenarios?.find((s) => s.id === this.activeScenarioId) || { id: this.activeScenarioId, titulo: 'Simulación orbital' };
    const altMaxKm = Math.max(
      (this.physics.s1.altitude || 0) / 1000,
      (this.physics.s2.altitude || 0) / 1000,
      ...this.chartPoints.map((p) => Math.max(p.alt1, p.alt2) / 1000)
    );
    const maxQKpa = (this.physics.telemetry?.maxQValue || 0) / 1000;
    const issues = compatibilityIssues(this.physics.config);

    const checks = [
      {
        texto: 'Integridad y configuración del cohete',
        ok: !this.physics.hasExploded && !this.physics.collapsed && issues.length === 0,
        detalle: issues.length ? issues[0].message : `Vehículo estable (${this.physics.s1.integrity.toFixed(0)} % integridad).`
      },
      {
        texto: 'Paso por zona Max-Q sin colapso',
        ok: this.physics.failureReason !== 'failure.structure' && this.physics.failureReason !== 'failure.overheat',
        detalle: `Max-Q pico: ${maxQKpa.toFixed(1)} kPa · Temp. máx. tobera: ${this.physics.s1.wallK.toFixed(0)} K.`
      },
      {
        texto: this.physics.params.missionMode === 'lunar' ? 'Sobrevuelo lunar y retorno' : 'Órbita / Trayectoria Etapa 2',
        ok: this.physics.params.missionMode === 'lunar' ? Boolean(res.success) : Boolean(this.physics.s2.inOrbit || res.success),
        detalle: `Apogeo ${(this.physics.s2.apoapsis || 0).toFixed(1)} km · Perigeo ${(this.physics.s2.periapsis || 0).toFixed(1)} km.`
      },
      {
        texto: this.physics.params.reusableReturn === false ? 'Separación limpia S1/S2' : 'Retorno en barcaza ASDS (<= 0.15 m/s)',
        ok: this.physics.params.reusableReturn === false ? this.physics.isSeparated : (this.physics.s1.hasLanded && (this.physics.s1.touchdownVelocity ?? 99) <= 0.15),
        detalle: this.physics.params.reusableReturn === false
          ? 'Modo sin retorno reutilizable activo.'
          : `Contacto: ${(this.physics.s1.touchdownVelocity || 0).toFixed(3)} m/s · error ${(this.physics.s1.landingError || 0).toFixed(1)} m.`
      }
    ];

    this.resultado = {
      aprobado: Boolean(res.success),
      escenario: sc,
      resumen: {
        duracionS: this.physics.time,
        altitudMaxKm: altMaxKm,
        maxQKpa,
        maxQPa: this.physics.telemetry?.maxQValue || 0,
        velTouchdownMs: this.physics.s1.touchdownVelocity || 0,
        apoapsisKm: this.physics.s2.apoapsis || 0,
        periapsisKm: this.physics.s2.periapsis || 0,
        wallMaxK: this.physics.s1.wallK || 293,
        message: res.message
      },
      checks,
      result: res,
      prediccion: this.prediccionPrueba ? { ...this.prediccionPrueba } : null,
      series: [...this.chartPoints]
    };

    registrarExpedicion(almacen(), {
      escenario: sc.titulo,
      aprobado: res.success,
      duracionS: this.physics.time,
      altitudMaxKm: altMaxKm,
      maxQKpa,
      velTouchdownMs: this.physics.s1.touchdownVelocity || 0,
      razon: res.message
    });
    this.registrarBitacora(
      res.success ? 'mision-exitosa' : 'fallo-rud',
      `${sc.titulo}: ${res.success ? 'APROBADA' : 'FALLO'} (${altMaxKm.toFixed(1)} km · ${maxQKpa.toFixed(1)} kPa)`,
      { duracionS: this.physics.time, maxQKpa, apoapsis: this.physics.s2.apoapsis }
    );

    if (!res.success && this.stage) {
      this.stage.classList.remove('choque');
      void this.stage.offsetWidth;
      this.stage.classList.add('choque');
      this._mostrarModalRud(res);
    } else {
      this.aviso('🎯 ¡Misión completada! Puedes revisar Estrés o Resultados.', 'ok');
    }
    this._onUIUpdate?.('flight');
  }

  _mostrarModalRud(res) {
    const modal = document.getElementById('rud-modal');
    if (!modal) return;
    modal.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'rud-card';
    card.innerHTML = `
      <h3 id="rud-title">💥 Explosión RUD / Fallo Crítico</h3>
      <p>${res.message || 'Anomalía estructural o de propulsión detectada.'}</p>
      <div class="rud-stats">
        <div><span class="tenue">Tiempo:</span> <b>T+${this.physics.time.toFixed(1)} s</b></div>
        <div><span class="tenue">Max-Q:</span> <b>${((this.physics.telemetry?.maxQValue || 0) / 1000).toFixed(1)} kPa</b></div>
        <div><span class="tenue">Presión S1:</span> <b>${this.physics.s1.pressureBar.toFixed(1)} bar</b></div>
        <div><span class="tenue">Temp. Tobera:</span> <b>${this.physics.s1.wallK.toFixed(0)} K</b></div>
      </div>
      <div class="acciones">
        <button type="button" class="btn primario" id="rud-btn-reset">↻ Reiniciar en plataforma</button>
        <button type="button" class="btn secundario" id="rud-btn-res">📊 Ver Resultados</button>
        <button type="button" class="btn secundario" id="rud-btn-close">Cerrar</button>
      </div>
    `;
    modal.append(card);
    modal.hidden = false;
    card.querySelector('#rud-btn-reset').onclick = () => { modal.hidden = true; this.stopAndReset(); };
    card.querySelector('#rud-btn-res').onclick = () => { modal.hidden = true; location.hash = '#/resultados'; };
    card.querySelector('#rud-btn-close').onclick = () => { modal.hidden = true; };
  }
}
