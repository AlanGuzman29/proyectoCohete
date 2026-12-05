/**
 * Sistema de Armado Tangible 3D para Modo Sandbox.
 * - Registra sombras sobre la plataforma sin degradar los materiales PBR de alta fidelidad.
 * - Crea anillos magnéticos 3D interactivos (snap rings) para encajar piezas con precisión.
 * - Permite arrastrar piezas desde la paleta al cohete 3D o mover/acomodar piezas sobre el modelo.
 * - Solicita confirmación antes de desarmar todo cuando el cohete tiene piezas montadas.
 */
import { variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';
import { t } from '../ui/i18n.js';

export class SandboxAssembly3D {
  constructor(controller) {
    this.ctrl = controller;
    this.app = controller.app;
    this.scene = this.app.sceneManager.scene;
    this.saturn = this.app.saturn;
    this.canvas = this.scene.getEngine().getRenderingCanvas();

    this.snapRings = [];
    this.padVentSys = null;
    this.snapBurstSys = null;
    this.activePaletteDrag = null; // { slot, family, materialized, ... }
    this.draggingPart = null;
    this.dragStartPoint = null;
    this.looseParts = new Map(); // slot -> { x, y, z }
    this.springAnims = []; // { part, fromY, toY, t }
    this._dragChip = null;

    this.registerShadowCasters();
    this.createSnapRings();
    this.createAssemblyParticles();
    this.bind3DInteraction();
  }

  _setLooseHighlight(part, enabled) {
    part.node.getChildMeshes().forEach((m) => {
      if (enabled) {
        m.renderOutline = true;
        m.outlineColor = new BABYLON.Color3(1.0, 0.65, 0.12);
        m.outlineWidth = 0.12;
      } else {
        m.renderOutline = false;
      }
    });
  }

  _projectClientToRocketPlane(clientX, clientY, anchorY) {
    const cam = this.scene?.activeCamera;
    if (!cam || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const anchor = new BABYLON.Vector3(0, anchorY, 0);
    const normal = cam.position.subtract(anchor);
    normal.y = 0;
    if (normal.lengthSquared() < 1e-6) normal.z = 1;
    normal.normalize();
    const plane = BABYLON.Plane.FromPositionAndNormal(anchor, normal);
    const ray = this.scene.createPickingRay(x, y, BABYLON.Matrix.Identity(), cam);
    const dist = ray.intersectsPlane(plane);
    return dist === null ? null : ray.origin.add(ray.direction.scale(dist));
  }

  _isPointerOverFreeCanvas(clientX, clientY) {
    if (!this.canvas) return false;
    const rect = this.canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return false;
    const hitEl = document.elementFromPoint(clientX, clientY);
    if (!hitEl) return false;
    if (hitEl === this.canvas) return true;
    return !hitEl.closest('.sb-drawer:not(.collapsed), .sb-topbar, .sb-bottom-wrap, .header-bar, .steam-bar, dialog, .sb-result-modal');
  }

  registerShadowCasters() {
    if (!window.BABYLON || !this.saturn) return;
    this.saturn.parts.forEach((part) => {
      part.node.getChildMeshes().forEach((mesh) => {
        mesh.receiveShadows = true;
        this.app.sceneManager?.addShadowCaster?.(mesh);
      });
    });
  }

  createSnapRings() {
    if (!window.BABYLON || !this.saturn) return;
    this.snapRings = this.saturn.parts.map((part, idx) => {
      const diameter = idx <= 2 ? 7.6 : idx <= 4 ? 6.9 : idx <= 6 ? 5.2 : 3.8;
      const ring = BABYLON.MeshBuilder.CreateTorus(`SandboxSnapRing_${idx}`, {
        diameter,
        thickness: 0.24,
        tessellation: 40
      }, this.scene);
      ring.position.set(0, part.targetY, 0);
      const mat = new BABYLON.StandardMaterial(`SnapRingMat_${idx}`, this.scene);
      mat.emissiveColor = new BABYLON.Color3(0.05, 0.78, 1.0);
      mat.diffuseColor = new BABYLON.Color3(0.05, 0.78, 1.0);
      mat.alpha = 0.0;
      mat.disableLighting = true;
      ring.material = mat;
      ring.isPickable = false;
      ring.setEnabled(false);
      return { ring, mat, slot: idx, targetY: part.targetY };
    });
  }

  createAssemblyParticles() {
    if (!window.BABYLON || !this.scene) return;
    const softTex = this.ctrl.effects.createSoftTexture('PadVentSoftTex', 'rgba(235,245,255,0.65)', 'rgba(210,230,255,0)');

    this.padVentSys = new BABYLON.ParticleSystem('PadCryoVent', 180, this.scene);
    this.padVentSys.particleTexture = softTex;
    this.padVentSys.emitter = new BABYLON.Vector3(3.2, 18, 0);
    this.padVentSys.minEmitBox = new BABYLON.Vector3(-0.3, -1.5, -0.3);
    this.padVentSys.maxEmitBox = new BABYLON.Vector3(0.3, 1.5, 0.3);
    this.padVentSys.minSize = 1.0;
    this.padVentSys.maxSize = 3.6;
    this.padVentSys.minLifeTime = 1.6;
    this.padVentSys.maxLifeTime = 3.2;
    this.padVentSys.color1 = new BABYLON.Color4(0.88, 0.94, 1.0, 0.16);
    this.padVentSys.color2 = new BABYLON.Color4(0.75, 0.86, 0.98, 0.09);
    this.padVentSys.colorDead = new BABYLON.Color4(0.8, 0.9, 1.0, 0);
    this.padVentSys.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    this.padVentSys.direction1 = new BABYLON.Vector3(2.2, 0.8, -0.8);
    this.padVentSys.direction2 = new BABYLON.Vector3(4.5, 2.4, 1.2);
    this.padVentSys.emitRate = 0;
    this.padVentSys.start();

    const sparkTex = this.ctrl.effects.createSoftTexture('SnapSparkTex', 'rgba(130,255,210,1)', 'rgba(0,210,255,0)');
    this.snapBurstSys = new BABYLON.ParticleSystem('SnapLockBurst', 120, this.scene);
    this.snapBurstSys.particleTexture = sparkTex;
    this.snapBurstSys.emitter = new BABYLON.Vector3(0, 10, 0);
    this.snapBurstSys.minSize = 0.22;
    this.snapBurstSys.maxSize = 0.65;
    this.snapBurstSys.minLifeTime = 0.25;
    this.snapBurstSys.maxLifeTime = 0.55;
    this.snapBurstSys.color1 = new BABYLON.Color4(0.2, 1.0, 0.78, 1);
    this.snapBurstSys.color2 = new BABYLON.Color4(0.1, 0.75, 1.0, 1);
    this.snapBurstSys.colorDead = new BABYLON.Color4(0.1, 0.75, 1.0, 0);
    this.snapBurstSys.direction1 = new BABYLON.Vector3(-7, -1, -7);
    this.snapBurstSys.direction2 = new BABYLON.Vector3(7, 3, 7);
    this.snapBurstSys.emitRate = 0;
    this.snapBurstSys.start();
  }

  showSnapGuides(activeSlot = -1, showEmptySlots = false) {
    const assembled = this.ctrl.physics.config.assembled;
    const issues = compatibilityIssues(this.ctrl.physics.config);
    this.snapRings.forEach(({ ring, mat, slot }) => {
      const isTarget = slot === activeSlot;
      const isMissing = !assembled[slot];
      const visible = this.ctrl.active && !this.ctrl.physics.started && (isTarget || (showEmptySlots && isMissing));
      ring.setEnabled(visible);
      if (!visible) return;
      const hasIssue = issues.some(i => i.slots.includes(slot));
      if (isTarget) {
        mat.emissiveColor.set(hasIssue ? 1.0 : 0.1, hasIssue ? 0.65 : 0.98, hasIssue ? 0.1 : 0.72);
        mat.alpha = 0.9;
        ring.scaling.set(1.08, 1.08, 1.08);
      } else {
        mat.emissiveColor.set(0.1, 0.65, 1.0);
        mat.alpha = 0.38;
        ring.scaling.set(1.0, 1.0, 1.0);
      }
    });
  }

  hideSnapGuides() {
    this.snapRings.forEach(({ ring }) => ring.setEnabled(false));
  }

  triggerLockFeedback(slotIndex) {
    const part = this.saturn.parts[slotIndex];
    if (!part) return;
    this.springAnims = this.springAnims.filter(a => a.part !== part);
    part.node.position.x = 0;
    part.node.position.z = 0;
    this.springAnims.push({ part, fromY: part.targetY + 3.2, toY: part.targetY, t: 0 });

    if (this.snapBurstSys) {
      this.snapBurstSys.emitter = new BABYLON.Vector3(0, part.targetY, 0);
      this.snapBurstSys.manualEmitCount = 48;
    }

    const meshes = part.node.getChildMeshes();
    meshes.forEach(m => {
      m.renderOverlay = true;
      m.overlayColor = new BABYLON.Color3(0.12, 0.95, 0.62);
      m.overlayAlpha = 0.35;
    });
    setTimeout(() => meshes.forEach(m => { m.renderOverlay = false; }), 260);
    this.ctrl.audio.playSnap();
  }

  beginPaletteDrag(slot, family) {
    if (!this.ctrl.active || this.ctrl.physics.started) return;
    this.activePaletteDrag = { slot, family };
    this.showSnapGuides(slot, true);
    this.focusCameraOnSlot(slot);
    this.canvas.classList.add('accepts-part');
  }

  endPaletteDrag() {
    this.activePaletteDrag = null;
    this.canvas.classList.remove('accepts-part');
    const anyMissing = this.ctrl.physics.config.assembled.some(a => !a) || this.looseParts.size > 0;
    this.showSnapGuides(-1, anyMissing);
  }

  startCardDrag(slot, family, clientX, clientY) {
    if (!this.ctrl.active || this.ctrl.physics.started) return;
    const cfg = this.ctrl.physics.config;
    const part = this.saturn.parts[slot];
    if (!part) return;

    const dragState = {
      slot,
      family,
      prevAssembled: cfg.assembled[slot],
      prevVariant: cfg.variants[slot],
      prevLoose: this.looseParts.get(slot) ? { ...this.looseParts.get(slot) } : null,
      materialized: false
    };
    this.activePaletteDrag = dragState;
    this.showSnapGuides(slot, true);
    this.focusCameraOnSlot(slot);
    this.canvas.classList.add('accepts-part');

    if (!this._dragChip) {
      const chip = document.createElement('div');
      chip.className = 'sb-drag-chip';
      document.body.append(chip);
      this._dragChip = chip;
    }
    const vInfo = variantFor({ variants: Object.assign([...cfg.variants], { [slot]: family }) }, slot);
    this._dragChip.textContent = `🧩 #${slot + 1} ${vInfo.name} — Arrastra al cohete 3D`;
    this._dragChip.style.left = `${clientX + 14}px`;
    this._dragChip.style.top = `${clientY - 12}px`;
    this._dragChip.hidden = false;

    const onMove = (e) => {
      if (this._dragChip) {
        this._dragChip.style.left = `${e.clientX + 14}px`;
        this._dragChip.style.top = `${e.clientY - 12}px`;
      }
      const inCanvas = this._isPointerOverFreeCanvas(e.clientX, e.clientY);
      if (!inCanvas) {
        if (this._dragChip) this._dragChip.hidden = false;
        return;
      }
      if (this._dragChip) this._dragChip.hidden = true;

      if (!dragState.materialized) {
        dragState.materialized = true;
        this.scene.activeCamera?.detachControl(this.canvas);
        cfg.variants[slot] = family;
        cfg.assembled[slot] = false;
        this.saturn.applyVariant(slot, variantFor(cfg, slot));
        part.node.setEnabled(true);
        part.isSnapped = false;
        this.springAnims = this.springAnims.filter(a => a.part !== part);
      }

      const pt = this._projectClientToRocketPlane(e.clientX, e.clientY, part.targetY);
      if (!pt) return;
      const px = Math.max(-24, Math.min(24, pt.x));
      const pz = Math.max(-24, Math.min(24, pt.z));
      const py = Math.max(1.5, Math.min(92, pt.y));
      part.node.position.set(px, py, pz);
      part.currentY = py;

      const dist = Math.hypot(px, py - part.targetY, pz);
      const ringObj = this.snapRings[slot];
      const aligned = dist < 4.8;
      if (ringObj) {
        ringObj.mat.emissiveColor.set(aligned ? 0.08 : 0.15, aligned ? 1.0 : 0.72, aligned ? 0.58 : 1.0);
        ringObj.mat.alpha = aligned ? 0.96 : 0.6;
      }
      this._setLooseHighlight(part, !aligned);
      if (aligned) {
        this.ctrl.ui.showToast(`✓ ¡Alineada! Suelta para encajar #${slot + 1} en su anillo`);
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (this._dragChip) this._dragChip.hidden = true;
      this.scene.activeCamera?.attachControl(this.canvas, true);
    };

    const onCancel = () => {
      cleanup();
      cfg.variants[slot] = dragState.prevVariant;
      cfg.assembled[slot] = dragState.prevAssembled;
      if (dragState.prevLoose) this.looseParts.set(slot, dragState.prevLoose);
      else this.looseParts.delete(slot);
      this.ctrl.applyConfigTo3D();
      this.endPaletteDrag();
    };

    const onUp = (e) => {
      cleanup();
      if (!dragState.materialized) {
        const inCanvas = this._isPointerOverFreeCanvas(e.clientX, e.clientY);
        if (!inCanvas) {
          onCancel();
          return;
        }
        // Dropped directly inside canvas from edge click
        cfg.variants[slot] = family;
        const pt = this._projectClientToRocketPlane(e.clientX, e.clientY, part.targetY);
        if (pt) {
          part.node.position.set(Math.max(-24, Math.min(24, pt.x)), Math.max(1.5, Math.min(92, pt.y)), Math.max(-24, Math.min(24, pt.z)));
        }
      }

      const pos = part.node.position;
      const dist = Math.hypot(pos.x, pos.y - part.targetY, pos.z);
      if (dist < 4.8) {
        this.looseParts.delete(slot);
        cfg.variants[slot] = family;
        cfg.assembled[slot] = true;
        this.ctrl.physics.setConfig(cfg);
        this.ctrl.applyConfigTo3D();
        this.triggerLockFeedback(slot);
        this.ctrl.physics.log('INFO', 'PART_SNAPPED', `Pieza #${slot + 1} (${variantFor(cfg, slot).name}) acoplada manualmente.`);
        this.ctrl.ui.showToast(`✓ Pieza #${slot + 1} (${family}) encajada en su anillo.`);
      } else {
        this.looseParts.set(slot, { x: pos.x, y: pos.y, z: pos.z });
        cfg.variants[slot] = family;
        cfg.assembled[slot] = false;
        this.ctrl.physics.setConfig(cfg);
        this.ctrl.applyConfigTo3D();
        this.ctrl.ui.showToast(`Pieza #${slot + 1} colocada en escena sin encajar — muévela hasta el anillo luminoso.`, 'warn');
      }

      this.ctrl.ui.renderPartsPalette();
      this.ctrl.ui.updateHUD();
      this.endPaletteDrag();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  spawnLoosePartForPlacement(slot, family) {
    if (!this.ctrl.active || this.ctrl.physics.started) return;
    const part = this.saturn.parts[slot];
    if (!part) return;
    const cfg = this.ctrl.physics.config;
    const side = slot % 2 === 0 ? 11 : -11;
    const spawnY = Math.max(4, Math.min(85, part.targetY + 1.5));

    cfg.variants[slot] = family;
    cfg.assembled[slot] = false;
    this.looseParts.set(slot, { x: side, y: spawnY, z: 0 });
    this.ctrl.physics.setConfig(cfg);
    this.ctrl.applyConfigTo3D();
    this.showSnapGuides(slot, true);
    this.focusCameraOnSlot(slot);
    this.ctrl.ui.renderPartsPalette();
    this.ctrl.ui.updateHUD();
    this.ctrl.ui.showToast(`🧩 Pieza #${slot + 1} (${family}) materializada junto al cohete — arrástrala al anillo para acoplarla.`);
  }

  dropFromPalette(clientX, clientY, slot, family) {
    if (!this.ctrl.active || this.ctrl.physics.started) return false;
    const rect = this.canvas.getBoundingClientRect();
    const insideCanvas = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    if (!insideCanvas) return false;

    const part = this.saturn.parts[slot];
    const pt = this._projectClientToRocketPlane(clientX, clientY, part?.targetY ?? 20);
    const dist = pt && part ? Math.hypot(pt.x, pt.y - part.targetY, pt.z) : 0;
    if (pt && part && dist >= 4.8) {
      this.ctrl.physics.config.variants[slot] = family;
      this.ctrl.physics.config.assembled[slot] = false;
      this.looseParts.set(slot, { x: Math.max(-20, Math.min(20, pt.x)), y: Math.max(1.5, pt.y), z: Math.max(-20, Math.min(20, pt.z)) });
      this.ctrl.physics.setConfig(this.ctrl.physics.config);
      this.ctrl.applyConfigTo3D();
      this.ctrl.ui.renderPartsPalette();
      this.ctrl.ui.updateHUD();
      this.ctrl.ui.showToast(`Pieza #${slot + 1} materializada sin encajar — acércala al anillo.`, 'warn');
      this.endPaletteDrag();
      return true;
    }

    this.looseParts.delete(slot);
    this.ctrl.physics.config.variants[slot] = family;
    this.ctrl.physics.config.assembled[slot] = true;
    this.ctrl.physics.setConfig(this.ctrl.physics.config);
    this.ctrl.applyConfigTo3D();
    this.triggerLockFeedback(slot);
    this.ctrl.ui.renderPartsPalette();
    this.ctrl.ui.updateHUD();
    this.ctrl.physics.log('INFO', 'PART_SNAPPED', `Pieza #${slot + 1} (${variantFor(this.ctrl.physics.config, slot).name}) acoplada magnéticamente.`);
    this.ctrl.ui.showToast(`✓ Pieza #${slot + 1} montada en su anillo.`);
    this.endPaletteDrag();
    return true;
  }

  focusCameraOnSlot(slotIndex) {
    const part = this.saturn.parts[slotIndex];
    if (!part || !this.app.sceneManager.camera) return;
    const cam = this.app.sceneManager.camera;
    cam.setTarget(new BABYLON.Vector3(0, part.targetY, 0));
    if (cam.radius > 110) cam.radius = 85;
  }

  bind3DInteraction() {
    if (!this.scene) return;

    const projectPointerToPlane = (anchorPos) => {
      const cam = this.scene.activeCamera;
      if (!cam) return null;
      const normal = cam.position.subtract(anchorPos);
      normal.y = 0;
      normal.normalize();
      const plane = BABYLON.Plane.FromPositionAndNormal(anchorPos, normal);
      const ray = this.scene.createPickingRay(this.scene.pointerX, this.scene.pointerY, BABYLON.Matrix.Identity(), cam);
      const dist = ray.intersectsPlane(plane);
      return dist === null ? null : ray.origin.add(ray.direction.scale(dist));
    };

    this.canvas.addEventListener('dragover', (e) => {
      if (!this.ctrl.active || !this.activePaletteDrag || this.ctrl.physics.started) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    this.canvas.addEventListener('drop', (e) => {
      if (!this.ctrl.active || !this.activePaletteDrag || this.ctrl.physics.started) return;
      e.preventDefault();
      const { slot, family } = this.activePaletteDrag;
      this.dropFromPalette(e.clientX, e.clientY, slot, family);
    });

    this.scene.onPointerObservable.add((pointerInfo) => {
      if (!this.ctrl.active || this.ctrl.physics.started) return;

      if (pointerInfo.type === BABYLON.PointerEventTypes.POINTERDOWN) {
        if (pointerInfo.pickInfo?.hit && pointerInfo.pickInfo.pickedMesh) {
          const part = this.app.controller.findPartByMesh(pointerInfo.pickInfo.pickedMesh);
          if (!part) return;
          const slot = this.saturn.parts.indexOf(part);
          if (slot < 0) return;

          this.draggingPart = { part, slot };
          this.dragStartPoint = projectPointerToPlane(part.node.getAbsolutePosition());
          this.scene.activeCamera?.detachControl(this.canvas);
          this.app.controller.highlightPart(part, true);
          this.showSnapGuides(slot, true);
          this.ctrl.ui.showToast(`Arrastrando #${slot + 1}: ${part.name} — Acerca al anillo para encajar o sepárala para desacoplar.`);
        }
      } else if (pointerInfo.type === BABYLON.PointerEventTypes.POINTERMOVE) {
        if (!this.draggingPart || !this.dragStartPoint) return;
        const { part, slot } = this.draggingPart;
        const curr = projectPointerToPlane(part.node.getAbsolutePosition());
        if (!curr) return;
        const dy = curr.y - this.dragStartPoint.y;
        const dx = curr.x - this.dragStartPoint.x;
        const dz = curr.z - this.dragStartPoint.z;
        this.dragStartPoint = curr;

        part.node.position.y = Math.max(1.5, Math.min(92, part.node.position.y + dy));
        part.node.position.x = Math.max(-24, Math.min(24, part.node.position.x + dx));
        part.node.position.z = Math.max(-24, Math.min(24, part.node.position.z + dz));
        part.currentY = part.node.position.y;

        const dist = Math.hypot(part.node.position.y - part.targetY, part.node.position.x, part.node.position.z);
        const aligned = dist < 4.8;
        const ringObj = this.snapRings[slot];
        if (ringObj) {
          ringObj.mat.emissiveColor.set(aligned ? 0.08 : 0.95, aligned ? 1.0 : 0.6, aligned ? 0.58 : 0.15);
          ringObj.mat.alpha = aligned ? 0.96 : 0.65;
        }
        if (aligned) {
          this.ctrl.ui.showToast(`✓ ¡Alineada! Suelta para acoplar #${slot + 1}`);
        }
      } else if (pointerInfo.type === BABYLON.PointerEventTypes.POINTERUP) {
        if (!this.draggingPart) return;
        const { part, slot } = this.draggingPart;
        const pos = part.node.position;
        const dist = Math.hypot(pos.y - part.targetY, pos.x, pos.z);
        const radial = Math.hypot(pos.x, pos.z);

        if (dist < 4.8) {
          this.looseParts.delete(slot);
          part.node.position.set(0, part.targetY, 0);
          part.currentY = part.targetY;
          part.isSnapped = true;
          this.ctrl.physics.config.assembled[slot] = true;
          this._setLooseHighlight(part, false);
          this.triggerLockFeedback(slot);
          this.ctrl.ui.showToast(`✓ Pieza #${slot + 1} encajada en su posición.`);
        } else if (radial > 20) {
          this.looseParts.delete(slot);
          part.node.position.set(0, part.targetY, 0);
          part.node.setEnabled(false);
          part.isSnapped = false;
          this.ctrl.physics.config.assembled[slot] = false;
          this._setLooseHighlight(part, false);
          this.ctrl.ui.showToast(`Pieza #${slot + 1} retirada al menú del taller.`);
        } else {
          this.looseParts.set(slot, { x: pos.x, y: pos.y, z: pos.z });
          part.isSnapped = false;
          this.ctrl.physics.config.assembled[slot] = false;
          this._setLooseHighlight(part, true);
          this.ctrl.ui.showToast(`Pieza #${slot + 1} suelta sin acoplar — riesgo de explosión al lanzar.`, 'warn');
        }

        this.ctrl.physics.setConfig(this.ctrl.physics.config);
        this.draggingPart = null;
        this.dragStartPoint = null;
        this.scene.activeCamera?.attachControl(this.canvas, true);

        const anyMissing = this.ctrl.physics.config.assembled.some(a => !a) || this.looseParts.size > 0;
        this.showSnapGuides(-1, anyMissing);
        this.ctrl.ui.renderPartsPalette();
        this.ctrl.ui.updateHUD();
      }
    });
  }

  clearRocketToPad() {
    if ((this.ctrl.physics.config.assembled.some(Boolean) || this.looseParts.size > 0) && !window.confirm(t('confirm.disassemble'))) {
      return;
    }
    if (this.ctrl.physics.started) this.ctrl.stopAndReset();
    this.looseParts.clear();
    this.ctrl.physics.config.assembled = Array(9).fill(false);
    this.ctrl.physics.config.fuelLoads = { 0: 0, 3: 0, 5: 0 };
    this.ctrl.physics.setConfig(this.ctrl.physics.config);
    this.ctrl.applyConfigTo3D();
    this.showSnapGuides(-1, true);
    this.ctrl.ui.renderPartsPalette();
    this.ctrl.ui.renderFuelsEditor();
    this.ctrl.ui.updateHUD();
    this.ctrl.ui.showToast('Plataforma y tanques vacíos: arrastra piezas al cohete 3D y carga combustible en Propulsores.');
  }

  disassembleExploded3D() {
    if (this.ctrl.physics.config.assembled.filter(Boolean).length > 1 && !window.confirm(t('confirm.disassemble'))) {
      return;
    }
    if (this.ctrl.physics.started) this.ctrl.stopAndReset();
    this.looseParts.clear();
    this.ctrl.physics.config.assembled = Array(9).fill(true);
    this.ctrl.physics.setConfig(this.ctrl.physics.config);
    this.ctrl.applyConfigTo3D();
    this.saturn.disassembleForManualAssembly();
    this.saturn.parts.forEach((p, idx) => {
      if (idx > 0) {
        this.ctrl.physics.config.assembled[idx] = false;
        this.looseParts.set(idx, { x: p.node.position.x, y: p.node.position.y, z: p.node.position.z });
        this._setLooseHighlight(p, true);
      }
    });
    this.ctrl.physics.setConfig(this.ctrl.physics.config);
    this.showSnapGuides(-1, true);
    this.ctrl.ui.renderPartsPalette();
    this.ctrl.ui.updateHUD();
    this.ctrl.ui.showToast('Despiece 3D activo: arrastra cada pieza hacia su anillo luminoso para acoplarla.');
  }

  assembleAllInstant() {
    if (this.ctrl.physics.started) this.ctrl.stopAndReset();
    this.looseParts.clear();
    this.ctrl.physics.config.assembled = Array(9).fill(true);
    this.ctrl.physics.setConfig(this.ctrl.physics.config);
    this.ctrl.applyConfigTo3D();
    this.saturn.parts.forEach((p) => {
      p.node.position.set(0, p.targetY, 0);
      p.isSnapped = true;
      this._setLooseHighlight(p, false);
    });
    this.hideSnapGuides();
    this.ctrl.audio.playSnap();
    this.ctrl.ui.renderPartsPalette();
    this.ctrl.ui.updateHUD();
    const emptyFuel = Object.values(this.ctrl.physics.config.fuelLoads || {}).some(v => v <= 0.02);
    this.ctrl.ui.showToast(
      emptyFuel
        ? '9/9 piezas acopladas. ¡Atención: falta cargar combustible en Propulsores!'
        : 'Las 9 piezas están acopladas y listas para el lanzamiento.',
      emptyFuel ? 'warn' : 'info'
    );
  }

  update(dt) {
    for (let i = this.springAnims.length - 1; i >= 0; i--) {
      const a = this.springAnims[i];
      a.t = Math.min(1, a.t + dt * 5.2);
      const inv = 1 - a.t;
      const ease = 1 - inv * inv * inv;
      a.part.node.position.y = a.fromY + (a.toY - a.fromY) * ease;
      if (a.t >= 1) {
        a.part.node.position.y = a.toY;
        this.springAnims.splice(i, 1);
      }
    }

    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.035;
    this.snapRings.forEach(({ ring }) => {
      if (ring.isEnabled()) {
        ring.scaling.x = pulse;
        ring.scaling.z = pulse;
      }
    });

    if (this.padVentSys) {
      const onPadWithTank = this.ctrl.active && !this.ctrl.physics.started && this.ctrl.physics.config.assembled[1];
      this.padVentSys.emitRate = onPadWithTank ? 18 : 0;
    }
  }
}
