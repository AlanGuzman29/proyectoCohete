/**
 * Controlador de Interacción 3D por Arrastre (Drag-and-Drop 3D Assembly)
 * Permite seleccionar, arrastrar con el puntero/ratón y encajar magnéticamente cada pieza.
 * Incluye deslizador de vista explosionada (despiece) y animación de despegue.
 * Proyecto: Simulación y Ensamblaje 3D de Cohete Orbital (Equipo 9)
 */

import { t } from '../ui/i18n.js';
export class DragAssemblyController {
  constructor(scene, saturnModel, launchTower, onProgressCallback) {
    this.scene = scene;
    this.saturn = saturnModel;
    this.tower = launchTower;
    this.onProgress = onProgressCallback;

    this.activeDraggingPart = null;
    this.dragPlane = null;
    this.isLaunching = false;
    this.launchTime = 0;

    this.initPointerDragInteraction();
    this.initUIControls();
  }

  initPointerDragInteraction() {
    let startingPoint = null;
    let currentMesh = null;

    const getGroundPosition = () => {
      if (!this.activeDraggingPart || !this.scene.activeCamera) return null;
      const origin = this.activeDraggingPart.node.getAbsolutePosition();
      const normal = this.scene.activeCamera.position.subtract(origin);
      normal.y = 0;
      normal.normalize();
      const plane = BABYLON.Plane.FromPositionAndNormal(origin, normal);
      const ray = this.scene.createPickingRay(this.scene.pointerX, this.scene.pointerY,
        BABYLON.Matrix.Identity(), this.scene.activeCamera);
      const distance = ray.intersectsPlane(plane);
      return distance === null ? null : ray.origin.add(ray.direction.scale(distance));
    };

    // Crear un plano invisible vertical de proyección para el arrastre en Y
    const plane = BABYLON.MeshBuilder.CreatePlane("DragHelperPlane", { size: 400 }, this.scene);
    plane.position.set(0, 40, 0);
    plane.rotation.y = Math.PI / 2; // Orientado de frente
    plane.isVisible = false;
    this.dragPlane = plane;

    this.scene.onPointerObservable.add((pointerInfo) => {
      if (this.isLaunching || this.educationLocked) return;

      switch (pointerInfo.type) {
        case BABYLON.PointerEventTypes.POINTERDOWN:
          if (pointerInfo.pickInfo.hit && pointerInfo.pickInfo.pickedMesh) {
            const picked = pointerInfo.pickInfo.pickedMesh;
            const part = this.findPartByMesh(picked);
            if (part && this.onSelectionChanged) this.onSelectionChanged(part);

            if (part && part.id !== "part_base_s1") { // La base permanece anclada a la plataforma
              this.activeDraggingPart = part;
              currentMesh = part.node;
              this.dragPlane.position.z = part.node.position.z;

              // Desactivar temporalmente la cámara orbital para permitir el arrastre suave
              if (this.scene.activeCamera) {
                this.scene.activeCamera.detachControl(this.scene.getEngine().getRenderingCanvas());
              }

              startingPoint = getGroundPosition();
              this.highlightPart(part, true);
              this.showPartInfo(part.name, "Arrastrando... Acércalo a su posición para encajar.");
            }
          }
          break;

        case BABYLON.PointerEventTypes.POINTERMOVE:
          if (!this.activeDraggingPart || !currentMesh) return;

          const currentPoint = getGroundPosition();
          if (!currentPoint || !startingPoint) return;

          const diffY = currentPoint.y - startingPoint.y;
          startingPoint = currentPoint;

          // Mover pieza verticalmente
          currentMesh.position.y += diffY;
          this.activeDraggingPart.currentY = currentMesh.position.y;

          // Verificar si está cerca de la posición de encaje (Snap magnético)
          const distToTarget = Math.abs(currentMesh.position.y - this.activeDraggingPart.targetY);
          if (distToTarget < 2.8) {
            this.showPartInfo(this.activeDraggingPart.name, "¡ZONA DE ENCAJE! Suelta para conectar.");
          }
          break;

        case BABYLON.PointerEventTypes.POINTERUP:
          if (this.activeDraggingPart) {
            const part = this.activeDraggingPart;
            const dist = Math.abs(part.node.position.y - part.targetY);

            // Si está dentro del umbral de 3 metros, hacer SNAP magnético
            if (dist < 3.0) {
              part.node.position.y = part.targetY;
              part.currentY = part.targetY;
              part.isSnapped = true;
              this.triggerSnapEffect(part);
              this.showPartInfo(part.name, "✓ ¡PIEZA ENCAJADA CON ÉXITO!");
            } else {
              part.isSnapped = false;
              this.showPartInfo(part.name, "Pieza desacoplada.");
            }

            this.highlightPart(part, !!this.onSelectionChanged);
            this.activeDraggingPart = null;
            currentMesh = null;

            // Reactivar control de cámara orbital
            if (this.scene.activeCamera) {
              this.scene.activeCamera.attachControl(this.scene.getEngine().getRenderingCanvas(), true);
            }

            this.updateProgress();
          }
          break;
      }
    });
  }

  findPartByMesh(mesh) {
    let curr = mesh;
    while (curr) {
      const found = this.saturn.parts.find(p => p.node === curr || p.id === curr.name);
      if (found) return found;
      curr = curr.parent;
    }
    return null;
  }

  highlightPart(part, isHighlighted) {
    // Iluminación sutil de selección
    const children = part.node.getChildMeshes();
    children.forEach(m => {
      if (m.material) {
        if (isHighlighted) {
          m.renderOutline = true;
          m.outlineColor = new BABYLON.Color3(0, 0.9, 1.0);
          m.outlineWidth = 0.08;
        } else {
          m.renderOutline = false;
        }
      }
    });
  }

  triggerSnapEffect(part) {
    // Destello de encaje exitoso
    const children = part.node.getChildMeshes();
    children.forEach(m => {
      m.renderOverlay = true;
      m.overlayColor = new BABYLON.Color3(0.1, 1.0, 0.3);
      m.overlayAlpha = 0.5;
    });

    setTimeout(() => {
      children.forEach(m => {
        m.renderOverlay = false;
      });
    }, 350);
  }

  showPartInfo(name, status) {
    const elName = document.getElementById('selected-part-name');
    const elStatus = document.getElementById('selected-part-status');
    const pill = document.getElementById('part-info-pill');
    if (elName) elName.textContent = name;
    if (elStatus) elStatus.textContent = status;
    if (pill) pill.classList.add('visible');
  }

  updateProgress() {
    if (this.onPartsChanged) this.onPartsChanged();
    const assembledCount = this.saturn.getAssembledCount();
    const totalParts = this.saturn.parts.length;
    if (this.onProgress) {
      this.onProgress(assembledCount, totalParts);
    }

    const counter = document.getElementById('assembly-counter');
    if (counter) counter.textContent = `${assembledCount} / ${totalParts}`;

    const btnLaunch = document.getElementById('btn-launch-rocket');
    if (btnLaunch) {
      const issues = this.getLaunchIssues ? this.getLaunchIssues() : [];
      btnLaunch.disabled = assembledCount !== totalParts || this.isLaunching || issues.length > 0;
      if (issues.length) {
        btnLaunch.classList.add('disabled');
        btnLaunch.title = `Incompatibilidades: ${issues.join(' ')}`;
      } else if (assembledCount === totalParts) {
        btnLaunch.classList.remove('disabled');
        btnLaunch.title = "¡Cohete completamente ensamblado! Listo para el despegue.";
      } else {
        btnLaunch.classList.add('disabled');
        btnLaunch.title = `Faltan ${totalParts - assembledCount} piezas por ensamblar.`;
      }
    }
  }

  initUIControls() {
    // 1. Deslizador de Vista Explosionada (Exploded View Slider)
    const slider = document.getElementById('exploded-slider');
    if (slider) {
      slider.addEventListener('input', (e) => {
        if (this.isLaunching || this.educationLocked) return;
        const val = parseFloat(e.target.value) / 100.0;
        this.saturn.setExplosionProgress(val);
        this.updateProgress();

        const label = document.getElementById('exploded-label');
        if (label) {
          label.textContent = val === 0 ? "Ensamblado" : val === 1 ? "Despiece 100%" : `Despiece ${(val * 100).toFixed(0)}%`;
        }
      });
    }

    // 2. Botón "Desarmar para Montaje Manual" (Puzzle 3D)
    const btnDisassemble = document.getElementById('btn-disassemble-manual');
    if (btnDisassemble) {
      btnDisassemble.addEventListener('click', () => {
        if (this.isLaunching || this.educationLocked) return;
        if (!window.confirm(t('confirm.disassemble'))) return;
        this.saturn.disassembleForManualAssembly();
        this.updateProgress();
        if (slider) slider.value = 50;
        this.showPartInfo("Montaje Manual Activado", "Haz clic en cada pieza y arrástrala hacia abajo para ensamblarla.");
      });
    }

    // 3. Botón "Auto-Ensamblar Todo"
    const btnAssembleAll = document.getElementById('btn-assemble-all');
    if (btnAssembleAll) {
      btnAssembleAll.addEventListener('click', () => {
        if (this.isLaunching || this.educationLocked) return;
        this.saturn.assembleAllInstantly();
        this.updateProgress();
        if (slider) slider.value = 0;
        const label = document.getElementById('exploded-label');
        if (label) label.textContent = "Ensamblado";
        this.showPartInfo("Cohete Ensamblado", "Las nueve piezas están colocadas. Revisa el diagnóstico de compatibilidad antes del despegue.");
      });
    }

    // 4. Botón "Lanzar Cohete" (Retrae brazos de la torre roja y despega)
    const btnLaunch = document.getElementById('btn-launch-rocket');
    if (btnLaunch) {
      btnLaunch.addEventListener('click', () => {
        this.startLaunchSequence();
      });
    }

    this.updateProgress();
  }

  startLaunchSequence() {
    if (this.onLaunch) return this.onLaunch();
    if (this.isLaunching) return;
    if (this.saturn.getAssembledCount() !== this.saturn.parts.length) return;
    const issues = this.getLaunchIssues ? this.getLaunchIssues() : [];
    if (issues.length) {
      this.showPartInfo('Despegue bloqueado', issues[0]);
      return;
    }

    // Asegurar ensamble total antes de despegar
    this.saturn.assembleAllInstantly();
    this.updateProgress();

    this.isLaunching = true;
    ['exploded-slider', 'btn-disassemble-manual', 'btn-assemble-all'].forEach(id => {
      const control = document.getElementById(id);
      if (control) control.disabled = true;
    });
    this.updateProgress();
    this.launchTime = 0;

    // 1. Retracción de los brazos móviles de la torre roja
    if (this.tower) {
      this.tower.retractSwingArms();
    }

    this.showPartInfo("SECUENCIA DE LANZAMIENTO", "Retracción de brazos de la torre e ignición de los motores seleccionados.");

    // 2. Crear gran llamarada y nube de escape en el foso de la plataforma
    this.createLaunchPlumes();

    // 3. Animación de ascenso
    const engine = this.scene.getEngine();
    const launchObserver = this.scene.onBeforeRenderObservable.add(() => {
      const dt = engine.getDeltaTime() / 1000.0;
      this.launchTime += dt;

      if (this.launchTime > 2.5) {
        // Despegue (Liftoff)
        const accel = (this.launchTime - 2.5) * 8.0;
        this.saturn.rocketRoot.position.y += accel * dt;

        // Seguir con la cámara
        if (this.scene.activeCamera) {
          this.scene.activeCamera.target.y = this.saturn.rocketRoot.position.y + 35.0;
        }

        if (this.saturn.rocketRoot.position.y > 350) {
          this.scene.onBeforeRenderObservable.remove(launchObserver);
          this.showPartInfo("MISIÓN EN CURSO", "El vehículo ha abandonado con éxito la torre de lanzamiento.");
        }
      }
    });
  }

  createLaunchPlumes() {
    // Generador de llamarada y humo de ignición en la base del cohete
    const dynTex = new BABYLON.DynamicTexture("PlumeTex", { width: 64, height: 64 }, this.scene, false);
    const ctx = dynTex.getContext();
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.3, "rgba(255, 180, 20, 0.9)");
    grad.addColorStop(0.8, "rgba(255, 60, 5, 0.5)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    dynTex.update();

    const fire = new BABYLON.ParticleSystem("SaturnLaunchFire", 2000, this.scene);
    fire.particleTexture = dynTex;
    fire.emitter = this.saturn.rocketRoot;
    fire.minEmitBox = new BABYLON.Vector3(-3.5, 0, -3.5);
    fire.maxEmitBox = new BABYLON.Vector3(3.5, 0, 3.5);
    fire.color1 = new BABYLON.Color4(1.0, 0.7, 0.1, 1.0);
    fire.color2 = new BABYLON.Color4(1.0, 0.2, 0.05, 0.85);
    if (this.launchFuel === 'METLOX') {
      fire.color1 = new BABYLON.Color4(0.15, 0.65, 1, 1);
      fire.color2 = new BABYLON.Color4(0.3, 0.85, 1, 0.8);
    } else if (this.launchFuel === 'HYDROLOX') {
      fire.color1 = new BABYLON.Color4(0.7, 0.9, 1, 0.7);
      fire.color2 = new BABYLON.Color4(0.4, 0.65, 1, 0.35);
    }
    fire.colorDead = new BABYLON.Color4(0.2, 0.2, 0.2, 0.0);
    fire.minSize = 2.0;
    fire.maxSize = 8.0;
    fire.minLifeTime = 0.4;
    fire.maxLifeTime = 1.2;
    fire.emitRate = 1200;
    fire.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    fire.direction1 = new BABYLON.Vector3(-4, -28, -4);
    fire.direction2 = new BABYLON.Vector3(4, -38, 4);
    fire.start();
  }
}
