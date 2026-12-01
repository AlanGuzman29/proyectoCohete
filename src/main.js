/**
 * Punto de entrada principal - Simulador y Ensamblador 3D de Cohete Orbital
 * Recrea fielmente el cohete multietapa Saturn V / Apolo junto a la torre roja (LUT).
 * Permite arrastrar piezas interactivamente en 3D para montarlo y ver despiece completo.
 * Proyecto: Simulación y Ensamblaje 3D de Cohete Orbital (Equipo 9)
 */

import { Scene3DManager } from './rendering/scene3D.js';
import { LaunchTowerManager } from './rendering/launchTower.js';
import { SaturnRocketModel } from './rendering/saturnModel.js';
import { DragAssemblyController } from './interaction/dragAssembly.js';
import { PartsMenu } from './ui/partsMenu.js';
import { ModularWorkshop } from './ui/modularWorkshop.js';

class RocketAssemblyApp {
  constructor() {
    console.log("Iniciando Simulador y Ensamblador 3D de Cohete...");

    const renderCanvas = document.getElementById('renderCanvas');
    this.sceneManager = new Scene3DManager(renderCanvas);

    // Esperar a que la escena de Babylon.js esté lista
    const initTimer = setInterval(() => {
      if (this.sceneManager.scene && window.BABYLON) {
        clearInterval(initTimer);
        this.setupScene();
      }
    }, 80);
  }

  setupScene() {
    const scene = this.sceneManager.scene;

    // 1. Construir la Torre de Lanzamiento Roja (LUT) y Plataforma de la foto
    this.tower = new LaunchTowerManager(scene);

    // 2. Construir el Cohete Multietapa en 9 piezas realistas
    this.saturn = new SaturnRocketModel(scene);

    // 3. Controlador de arrastre 3D y encaje magnético
    this.controller = new DragAssemblyController(
      scene,
      this.saturn,
      this.tower,
      (assembled, total) => {
        const pct = (assembled / total) * 100;
        const bar = document.getElementById('assembly-progress-bar');
        if (bar) bar.style.width = `${pct}%`;
      }
    );

    this.partsMenu = new PartsMenu(this.controller);
    this.workshop = new ModularWorkshop(this.controller, this.partsMenu);

    // 4. Configuración inicial de cámara apuntando a la nave completa
    if (this.sceneManager.camera) {
      this.sceneManager.camera.setTarget(new BABYLON.Vector3(0, 38, 0));
      this.sceneManager.camera.radius = 95;
      this.sceneManager.camera.alpha = Math.PI / 2.3;
      this.sceneManager.camera.beta = Math.PI / 2.6;
    }

    // 5. Botones de Presets de Cámara
    this.bindCameraPresets();
  }

  bindCameraPresets() {
    const presets = [
      { id: 'cam-full', target: new BABYLON.Vector3(0, 38, 0), radius: 95, beta: Math.PI / 2.6 },
      { id: 'cam-capsule', target: new BABYLON.Vector3(0, 72, 0), radius: 30, beta: Math.PI / 2.5 },
      { id: 'cam-engines', target: new BABYLON.Vector3(0, 5, 0), radius: 35, beta: Math.PI / 2.3 },
      { id: 'cam-tower', target: new BABYLON.Vector3(-12, 45, 0), radius: 75, beta: Math.PI / 2.7 }
    ];

    presets.forEach(p => {
      const btn = document.getElementById(p.id);
      if (btn) {
        btn.addEventListener('click', () => {
          presets.forEach(x => {
            const b = document.getElementById(x.id);
            if (b) b.classList.remove('active');
          });
          btn.classList.add('active');

          if (this.sceneManager.camera) {
            BABYLON.Animation.CreateAndStartAnimation("CamTarg", this.sceneManager.camera, "target", 30, 25, this.sceneManager.camera.target, p.target, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
            BABYLON.Animation.CreateAndStartAnimation("CamRad", this.sceneManager.camera, "radius", 30, 25, this.sceneManager.camera.radius, p.radius, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
            BABYLON.Animation.CreateAndStartAnimation("CamBeta", this.sceneManager.camera, "beta", 30, 25, this.sceneManager.camera.beta, p.beta, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
          }
        });
      }
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new RocketAssemblyApp();
});
