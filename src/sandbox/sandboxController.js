import { SandboxPhysicsEngine, SANDBOX_PRESETS } from './sandboxPhysics.js';
import { SandboxAudioEngine } from './sandboxAudio.js';
import { SandboxEffectsManager } from './sandboxEffects.js';
import { SandboxAssembly3D } from './sandboxAssembly3D.js';
import { SandboxUI } from './sandboxUI.js';
import { TelemetryChartRenderer } from '../ui/telemetryCharts.js';
import { variantFor } from '../simulation/assemblyCatalog.js';

export class SandboxController {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.physics = new SandboxPhysicsEngine();
    this.audio = new SandboxAudioEngine();
    this.effects = new SandboxEffectsManager(app.sceneManager.scene);
    this.assembly3D = new SandboxAssembly3D(this);
    this.ui = new SandboxUI(this);
    this.charts = this.ui.chartCanvas ? new TelemetryChartRenderer(this.ui.chartCanvas) : null;
    this._lastSample = -1;
    this._samples = [];

    this.physics.onEvent = (ev) => {
      this.ui.renderConsole();
      if (ev.severity === 'CRIT' || ev.severity === 'FAIL') {
        this.ui.showToast(ev.message, ev.severity.toLowerCase());
      }
    };
    this.physics.onFailure = (result) => {
      this.audio.stopAll();
      if (result.type === 'explosion') this.audio.playExplosion();
      else this.audio.playSparks();
      this.ui.renderStaging();
      this.ui.updateHUD();
      this.ui.showMissionResult(result);
    };
    this.physics.onComplete = (result) => {
      if (result?.success) {
        this.audio.stopAll();
        this.ui.renderStaging();
        this.ui.updateHUD();
        this.ui.showMissionResult(result);
      }
    };
  }

  setAppMode(mode) {
    const isSandbox = mode === 'sandbox';
    this.active = isSandbox;
    this.app.appMode = mode;

    if (this.app.controller) {
      this.app.controller.educationLocked = isSandbox;
    }

    if (isSandbox) {
      this.app.physics.isRunning = false;
      this.app.physics.reset();
      this.applyConfigTo3D();
      this.app.sceneManager.camera.viewport = new BABYLON.Viewport(0, 0, 1, 1);
      this.app.sceneManager.setCameraFocus('FULL');
      this.app.sceneManager.camera.radius = 128;
      this.charts?.resizeCanvas();
      this.charts?.render();
      this.ui.renderPartsPalette();
      this.ui.updateHUD();
    } else {
      this.physics.pause();
      this.audio.stopAll();
      this.effects.clear();
      this.assembly3D.looseParts.clear();
      this.assembly3D.hideSnapGuides();
      this.app.flightModel?.resetPositions();
      this.physics.reset();
      this.ui.hideMissionResult();
      this.app.saturn.parts.forEach((p, i) => {
        p.node.setEnabled(true);
        p.node.position.set(0, p.targetY, 0);
        p.node.rotation.set(0, 0, 0);
        p.currentY = p.targetY;
        p.isSnapped = true;
        this.assembly3D._setLooseHighlight(p, false);
        this.app.saturn.applyVariant(i, this.app.variant(i));
      });
      this.app.resetView();
      this.app.fitViewport?.();
    }

    this.ui.setActive(isSandbox);
    try { localStorage.setItem('cohete_app_mode', mode); } catch {}
  }

  applyConfigTo3D() {
    if (!this.active || this.physics.started) return;
    const cfg = this.physics.config;
    this.app.saturn.rocketRoot.setEnabled(true);
    this.app.saturn.parts.forEach((part, i) => {
      const assembled = cfg.assembled[i];
      const loose = !assembled ? this.assembly3D?.looseParts?.get(i) : null;
      const variant = variantFor(cfg, i);
      this.app.saturn.applyVariant(i, variant);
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
  }

  updateSlotVariant(slotIndex, family) {
    if (this.physics.started) this.stopAndReset();
    this.assembly3D.looseParts.delete(slotIndex);
    this.physics.config.variants[slotIndex] = family;
    this.physics.config.assembled[slotIndex] = true;
    this.physics.setConfig(this.physics.config);
    this.applyConfigTo3D();
    this.assembly3D.triggerLockFeedback(slotIndex);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.updateHUD();
  }

  toggleSlotAssembled(slotIndex, isAssembled) {
    if (this.physics.started) this.stopAndReset();
    if (isAssembled) this.assembly3D.looseParts.delete(slotIndex);
    else this.assembly3D.looseParts.delete(slotIndex);
    this.physics.config.assembled[slotIndex] = Boolean(isAssembled);
    this.physics.setConfig(this.physics.config);
    this.applyConfigTo3D();
    if (isAssembled) {
      this.assembly3D.triggerLockFeedback(slotIndex);
    } else {
      this.audio.playSnap();
    }
    const anyMissing = this.physics.config.assembled.some(a => !a) || this.assembly3D.looseParts.size > 0;
    this.assembly3D.showSnapGuides(-1, anyMissing);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.updateHUD();
  }

  updateStageFuel(slot, fuelKey) {
    if (this.physics.started) this.stopAndReset();
    this.physics.config.fuels[slot] = fuelKey;
    this.physics.setConfig(this.physics.config);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.updateHUD();
  }

  updateStageFuelLoad(slot, fraction01) {
    if (this.physics.started) this.stopAndReset();
    this.physics.config.fuelLoads = {
      0: 1, 3: 1, 5: 1,
      ...(this.physics.config.fuelLoads || {}),
      [slot]: Math.max(0, Math.min(1, Number(fraction01) || 0))
    };
    this.physics.setConfig(this.physics.config);
    this.ui.updateHUD();
  }

  fillAllStageFuels(fraction01 = 1) {
    if (this.physics.started) this.stopAndReset();
    const v = Math.max(0, Math.min(1, Number(fraction01)));
    this.physics.config.fuelLoads = { 0: v, 3: v, 5: v };
    this.physics.setConfig(this.physics.config);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.updateHUD();
    this.ui.showToast(v > 0.05 ? '⛽ Tanques cargados al 100%.' : '⛽ Tanques vaciados al 0%.');
  }

  matchCompatibleFuels() {
    if (this.physics.started) this.stopAndReset();
    const cfg = this.physics.config;
    cfg.fuels[0] = variantFor(cfg, 1)?.fuel || variantFor(cfg, 0)?.fuel || 'KEROLOX';
    cfg.fuels[3] = variantFor(cfg, 3)?.fuel || 'HYDROLOX';
    cfg.fuels[5] = variantFor(cfg, 5)?.fuel || 'HYDROLOX';
    cfg.fuelLoads = { 0: 1, 3: 1, 5: 1 };
    this.physics.setConfig(cfg);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.updateHUD();
    this.ui.showToast('⛽ Combustibles ajustados y llenados al 100% según tus piezas actuales.');
  }

  triggerFault(faultType) {
    if (!this.active) return;
    if (!this.physics.started) this.startOrResume();
    this.physics.injectFault(faultType);
    this.ui.renderConsole();
    this.ui.updateHUD();
  }

  loadPreset(presetId) {
    const preset = SANDBOX_PRESETS[presetId];
    if (!preset) return;
    this.stopAndReset();
    this.assembly3D.looseParts.clear();
    this.physics.importScenario({ config: preset.config, params: preset.params });
    this.physics.log('INFO', 'PRESET_LOADED', `Escenario cargado: ${preset.name}`);
    this.applyConfigTo3D();
    this.assembly3D.hideSnapGuides();
    if (this.ui?.presetSelect) this.ui.presetSelect.value = presetId;
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.syncParamsFromPhysics();
    this.ui.renderStaging();
    this.ui.updateHUD();
    this.ui.showToast(`Escenario: ${preset.name}`);
  }

  startOrResume() {
    if (!this.active) return;
    this.audio.ensureContext();
    const wasStarted = this.physics.started;
    if (!this.physics.start()) return;

    if (!wasStarted) {
      this.ui.hideMissionResult();
      this.assembly3D.hideSnapGuides();
      const warnings = this.physics.preflightWarnings([...this.assembly3D.looseParts.keys()]);
      this.app.flightModel.configure(this.physics.config, this.app.saturn, {
        forceModular: warnings.length > 0,
        looseParts: this.assembly3D.looseParts
      });
      if (!this.app.flightModel.modularMode) {
        this.app.saturn.rocketRoot.setEnabled(false);
        this.app.flightModel.setFinish('#eef3f8', 1.15);
      }
      this.app.tower.retractSwingArms();
      this.setCameraMode('FULL');
      this.app.sceneManager.camera.radius = 96;
      if (warnings.length > 0) {
        this.ui.showToast(`⚠ ¡Lanzando con ${warnings.length} advertencia(s)! Riesgo crítico de explosión RUD.`, 'crit');
      } else {
        this.ui.showToast('¡Ignición! Simulación física en tiempo real activa.');
      }
    }
    this.ui.renderStaging();
    this.ui.updateHUD();
  }

  pause() {
    this.physics.pause();
    this.audio.stopAll();
    this.ui.updateHUD();
  }

  stopAndReset() {
    this.physics.reset();
    this.audio.stopAll();
    this.effects.clear();
    this._lastSample = -1;
    this._samples = [];
    this.charts?.clear();
    this.charts?.render();
    this.ui.hideMissionResult();
    this.app.flightModel?.resetPositions();
    this.app.tower?.resetSwingArms();
    this.app.sceneManager.updateAtmosphere?.(0);
    this.app.sceneManager.viewFocus = 'FULL';
    this.app.sceneManager.camera.setTarget(new BABYLON.Vector3(0, 38, 0));
    this.app.sceneManager.camera.radius = 128;
    this.applyConfigTo3D();
    const anyMissing = this.physics.config.assembled.some(a => !a) || this.assembly3D.looseParts.size > 0;
    this.assembly3D.showSnapGuides(-1, anyMissing);
    this.ui.renderPartsPalette();
    this.ui.renderFuelsEditor();
    this.ui.renderStaging();
    this.ui.renderConsole();
    this.ui.updateHUD();
  }

  separateStage() {
    if (this.physics.triggerStageSeparation()) {
      this.audio.playSnap();
      this.ui.renderStaging();
      this.ui.showToast('Separación de etapas ejecutada.');
    } else {
      this.audio.playSparks();
    }
  }

  setCameraMode(mode) {
    this.app.sceneManager.setCameraFocus(mode);
    if (mode === 'STAGE1' && this.physics.started) {
      this.app.sceneManager.camera.radius = this.physics.s1.hasLanded ? 55 : 92;
    } else if (mode === 'STAGE2' && this.physics.started) {
      this.app.sceneManager.camera.radius = 65;
    }
    this.ui.syncCameraButtons(mode);
  }

  setTimeScale(scale) {
    this.physics.timeScale = scale;
    document.querySelectorAll('.sb-speed-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.speed) === scale);
    });
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    const btn = document.getElementById('sb-btn-mute');
    if (btn) btn.textContent = this.audio.muted ? '🔇' : '🔊';
  }

  exportTelemetry() {
    const data = {
      schema: 'data/telemetry.schema.json',
      samples: this._samples.length ? this._samples : [this.physics.snapshot()]
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `telemetria-sandbox-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  saveScenarioToFile() {
    const data = this.physics.exportScenario();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `escenario-sandbox-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.physics.log('INFO', 'SCENARIO_SAVED', 'Escenario exportado a JSON.');
    this.ui.showToast('Escenario guardado en formato .json');
  }

  async loadScenarioFromFile(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      this.stopAndReset();
      this.physics.importScenario(data);
      this.applyConfigTo3D();
      this.ui.renderPartsPalette();
      this.ui.renderFuelsEditor();
      this.ui.syncParamsFromPhysics();
      this.ui.renderStaging();
      this.ui.updateHUD();
      this.ui.showToast('Escenario .json cargado correctamente.');
    } catch (err) {
      this.physics.log('CRIT', 'SCENARIO_LOAD_ERR', `Error al cargar escenario: ${err.message}`);
    }
  }

  frame(dt) {
    if (!this.active) return;

    this.physics.step(dt);
    this.assembly3D.update(dt);

    if (this.physics.started) {
      this.app.flightModel.update(this.physics);
    }

    while (this.physics.fxQueue.length > 0) {
      const fx = this.physics.fxQueue.shift();
      const pos = new BABYLON.Vector3(
        (fx.downrange ?? this.physics.s1.downrange) / 250,
        Math.max(0.5, (fx.altitude ?? this.physics.s1.altitude) / 250 + (fx.slot ? fx.slot * 3 : 6)),
        (fx.crossrange ?? this.physics.s1.crossrange) / 250
      );
      this.effects.triggerBurst(fx.type, pos);
      if (fx.type === 'sparks') this.audio.playSparks();
    }

    const rocketPos = this.app.flightModel.rootNodeS1?.position || new BABYLON.Vector3(0, 6, 0);
    this.effects.update(dt, this.physics, rocketPos);

    const activeBody = this.physics.isSeparated && !this.physics.s1.hasLanded ? this.physics.s1 : (this.physics.isSeparated ? this.physics.s2 : this.physics.s1);
    const anyThrust = this.physics.s1.throttle > 0.01 ? this.physics.s1.throttle : (this.physics.isSeparated ? this.physics.s2.throttle : 0);
    this.audio.updateContinuous(
      anyThrust,
      activeBody.altitude,
      this.physics.s1.leakRate,
      this.physics.isRunning && !this.physics.result
    );
    if (this.physics.isRunning && !this.physics.result && (this.physics.s1.overheated || this.physics.s1.shortCircuit || this.physics.s1.pressureBar > this.physics.params.tankPressureLimitBar * 0.85)) {
      this.audio.playAlarm();
    }

    if (this.physics.started && this.physics.time - this._lastSample >= 0.5) {
      const a = this.physics.s1;
      const b = this.physics.s2;
      this.charts?.addPoint({
        t: this.physics.time,
        alt1: a.altitude,
        alt2: b.altitude,
        v1: a.velocity,
        v2: b.velocity,
        a1: a.acceleration,
        a2: b.acceleration,
        f1: (a.fuel / a.fuelCapacity) * 100,
        f2: (b.fuel / b.fuelCapacity) * 100
      });
      this._samples.push(this.physics.snapshot());
      if (this._samples.length > 4000) this._samples.shift();
      this._lastSample = this.physics.time;
    }
    this.charts?.render();

    this.ui.updateHUD();
  }
}
