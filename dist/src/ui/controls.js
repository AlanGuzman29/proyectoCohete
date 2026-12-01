/**
 * Manejador de controles interactivos y atajos de teclado (RF-06)
 * Iconografía vectorial SVG nativa y enlace de eventos a prueba de fallos.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

export class SimulationControls {
  constructor(physicsEngine, sceneManager, chartRenderer, openBitacoraCallback, openVABCallback) {
    this.physics = physicsEngine;
    this.sceneManager = sceneManager;
    this.charts = chartRenderer;
    this.openBitacora = openBitacoraCallback;
    this.openVAB = openVABCallback;

    this.bindEvents();
  }

  bindEvents() {
    // Botón Iniciar / Reanudar (Play)
    const btnPlay = document.getElementById('btn-play');
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        this.physics.isRunning = true;
        this.updatePlayState(true);
      });
    }

    // Botón Pausar
    const btnPause = document.getElementById('btn-pause');
    if (btnPause) {
      btnPause.addEventListener('click', () => {
        this.physics.isRunning = false;
        this.updatePlayState(false);
      });
    }

    // Botón Reiniciar
    const btnReset = document.getElementById('btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.physics.reset();
        this.charts.clear();
        this.updatePlayState(false);
      });
    }

    // Multiplicador de velocidad (1x, 2x, 5x)
    const btnSpeed = document.getElementById('btn-speed');
    if (btnSpeed) {
      const speeds = [1.0, 2.0, 5.0];
      let speedIdx = 0;
      btnSpeed.addEventListener('click', () => {
        speedIdx = (speedIdx + 1) % speeds.length;
        const currentSpeed = speeds[speedIdx];
        this.physics.timeScale = currentSpeed;
        const speedLabel = document.getElementById('speed-label');
        if (speedLabel) speedLabel.textContent = `${currentSpeed}x`;
      });
    }

    // Disparador manual de separación de etapas
    const btnSeparate = document.getElementById('btn-separate');
    if (btnSeparate) {
      btnSeparate.addEventListener('click', () => {
        this.physics.triggerStageSeparation();
      });
    }

    // Vistas de Cámara
    const focusButtons = [
      { id: 'btn-view-full', mode: 'FULL' },
      { id: 'btn-view-s1', mode: 'STAGE1' },
      { id: 'btn-view-s2', mode: 'STAGE2' },
      { id: 'btn-view-pad', mode: 'PAD' }
    ];

    focusButtons.forEach(({ id, mode }) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          focusButtons.forEach(b => {
            const el = document.getElementById(b.id);
            if (el) el.classList.remove('active');
          });
          btn.classList.add('active');
          this.sceneManager.setCameraFocus(mode);
        });
      }
    });

    // Pestañas de gráficos 2D
    const chartTabs = [
      { id: 'tab-chart-all', type: 'ALL' },
      { id: 'tab-chart-alt', type: 'ALTITUDE' },
      { id: 'tab-chart-vel', type: 'VELOCITY' },
      { id: 'tab-chart-acc', type: 'ACCEL' },
      { id: 'tab-chart-fuel', type: 'FUEL' }
    ];

    chartTabs.forEach(({ id, type }) => {
      const tab = document.getElementById(id);
      if (tab) {
        tab.addEventListener('click', () => {
          chartTabs.forEach(t => {
            const el = document.getElementById(t.id);
            if (el) el.classList.remove('active');
          });
          tab.classList.add('active');
          this.charts.setActiveChart(type);
        });
      }
    });

    // Botón Bitácora Técnica y Kanban
    const btnBitacora = document.getElementById('btn-bitacora');
    if (btnBitacora && this.openBitacora) {
      btnBitacora.addEventListener('click', () => this.openBitacora());
    }

    // Botón Taller de Ensamblaje VAB
    const btnVAB = document.getElementById('btn-open-vab');
    if (btnVAB && this.openVAB) {
      btnVAB.addEventListener('click', () => this.openVAB());
    }

    // Botón Mostrar/Ocultar Gráficos
    const btnToggleCharts = document.getElementById('btn-toggle-charts');
    const chartsDrawer = document.getElementById('charts-drawer');
    if (btnToggleCharts && chartsDrawer) {
      btnToggleCharts.addEventListener('click', () => {
        chartsDrawer.classList.toggle('active');
        btnToggleCharts.classList.toggle('active');
      });
    }

    const btnCloseCharts = document.getElementById('btn-close-charts');
    if (btnCloseCharts && chartsDrawer) {
      btnCloseCharts.addEventListener('click', () => {
        chartsDrawer.classList.remove('active');
        if (btnToggleCharts) btnToggleCharts.classList.remove('active');
      });
    }

    // Modo Cinemático (Ocultar/Mostrar todo el HUD con tecla H)
    const btnToggleHUD = document.getElementById('btn-toggle-hud');
    if (btnToggleHUD) {
      btnToggleHUD.addEventListener('click', () => {
        document.body.classList.toggle('cinematic-mode');
      });
    }

    // Atajos de teclado completos
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.physics.isRunning = !this.physics.isRunning;
        this.updatePlayState(this.physics.isRunning);
      } else if (e.code === 'KeyR') {
        this.physics.reset();
        this.charts.clear();
        this.updatePlayState(false);
      } else if (e.code === 'KeyS') {
        this.physics.triggerStageSeparation();
      } else if (e.code === 'KeyH') {
        document.body.classList.toggle('cinematic-mode');
      } else if (e.code === 'Digit1') {
        const b = document.getElementById('btn-view-full');
        if (b) b.click();
      } else if (e.code === 'Digit2') {
        const b = document.getElementById('btn-view-s1');
        if (b) b.click();
      } else if (e.code === 'Digit3') {
        const b = document.getElementById('btn-view-s2');
        if (b) b.click();
      } else if (e.code === 'Digit4') {
        const b = document.getElementById('btn-view-pad');
        if (b) b.click();
      } else if (e.code === 'KeyV') {
        if (this.openVAB) this.openVAB();
      }
    });
  }

  updatePlayState(isPlaying) {
    const playBtn = document.getElementById('btn-play');
    if (playBtn) {
      if (isPlaying) {
        playBtn.classList.add('running');
      } else {
        playBtn.classList.remove('running');
      }
    }

    const badge = document.getElementById('hud-phase-badge');
    if (badge && !isPlaying && this.physics.time === 0) {
      badge.textContent = 'LISTO PARA DESPEGUE (PLAY)';
    }
  }
}
