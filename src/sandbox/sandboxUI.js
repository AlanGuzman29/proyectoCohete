import { SANDBOX_PRESETS } from './sandboxPhysics.js';
import { CATALOG, FUELS, FAMILIES, compatibilityIssues, variantFor } from '../simulation/assemblyCatalog.js';
import { partThumbnail } from '../ui/partThumbnails.js';

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'disabled' || k === 'checked' || k === 'hidden' || k === 'draggable') node[k] = Boolean(v);
    else node.setAttribute(k, v);
  }
  for (const c of children) {
    if (c !== null && c !== undefined) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export class SandboxUI {
  constructor(controller) {
    this.ctrl = controller;
    this.root = null;
    this.modeModal = null;
    this.paramInputs = {};
    this.hudNodes = {};
    this.consoleList = null;
    this.stagingList = null;
    this.chartCanvas = null;
    this.resultBanner = null;
    this.camButtons = [];
    this.selectedFamily = 'A';
    this.leftTab = 'parts';
    this.rightTab = 'telemetry';
    this.leftOpen = true;
    this.rightOpen = true;
    this.consoleOpen = false;
    this._toastTimer = null;

    this.buildModeSelector();
    this.buildSandboxHUD();
  }

  buildModeSelector() {
    const navBar = document.querySelector('.steam-bar');
    if (navBar) {
      const switchWrap = el('div', { class: 'mode-switcher', role: 'group', 'aria-label': 'Modo de simulación' },
        el('button', { id: 'btn-mode-guided', type: 'button', class: 'mode-pill', onclick: () => this.ctrl.setAppMode('guided') }, 'Modo Guiado'),
        el('button', { id: 'btn-mode-sandbox', type: 'button', class: 'mode-pill', onclick: () => this.ctrl.setAppMode('sandbox') }, 'Modo Sandbox')
      );
      navBar.prepend(switchWrap);
    }

    const modal = el('dialog', { id: 'mode-selector-modal', class: 'mode-modal', 'aria-labelledby': 'mode-modal-title' },
      el('div', { class: 'mode-modal-inner' },
        el('span', { class: 'mode-eyebrow' }, 'LABORATORIO AEROESPACIAL 3D'),
        el('h2', { id: 'mode-modal-title' }, 'Elige cómo quieres experimentar'),
        el('p', { class: 'mode-subtitle' }, 'Puedes alternar entre ambos modos en cualquier momento desde la barra superior.'),
        el('div', { class: 'mode-cards' },
          el('article', { class: 'mode-card mode-card-sandbox' },
            el('div', { class: 'mode-badge' }, 'SIMULACIÓN LIBRE'),
            el('h3', {}, 'Modo Sandbox'),
            el('p', {}, 'Armado tangible arrastrando piezas 3D hacia sus anillos magnéticos, cohete reutilizable con retorno a barcaza y fallos físicos si se arma mal.'),
            el('ul', {},
              el('li', {}, 'Arrastra y acopla piezas 3D o construye desde cero'),
              el('li', {}, 'Retorno reutilizable con aletas, patas y barcaza ASDS'),
              el('li', {}, 'Explosiones RUD si faltan piezas o fallan los sistemas')
            ),
            el('button', { id: 'btn-enter-sandbox', type: 'button', class: 'btn-mode-primary', onclick: () => this.enterMode('sandbox') }, 'Entrar a Modo Sandbox')
          ),
          el('article', { class: 'mode-card mode-card-guided' },
            el('div', { class: 'mode-badge' }, 'ACTIVIDAD STEAM'),
            el('h3', {}, 'Modo Guiado'),
            el('p', {}, 'Recorrido educativo con las 5 fases STEAM en orden (M, S, E, T, A), cuestionarios interactivos, programación por bloques y evaluación.'),
            el('ul', {},
              el('li', {}, 'Desbloqueo secuencial M → S → E → T → A'),
              el('li', {}, 'Laboratorio térmico, bloques de retorno y diseño visual'),
              el('li', {}, 'Bitácora, rúbrica y exportación de evidencias')
            ),
            el('button', { id: 'btn-enter-guided', type: 'button', class: 'btn-mode-secondary', onclick: () => this.enterMode('guided') }, 'Entrar a Modo Guiado')
          )
        )
      )
    );
    document.body.append(modal);
    this.modeModal = modal;
  }

  openModeSelector() {
    if (this.modeModal && !this.modeModal.open) this.modeModal.showModal();
  }

  enterMode(mode) {
    if (this.modeModal?.open) this.modeModal.close();
    this.ctrl.setAppMode(mode);
  }

  buildSandboxHUD() {
    const container = document.getElementById('app-container');
    if (!container) return;

    const root = el('div', { id: 'sandbox-workspace', class: 'sandbox-workspace', hidden: true });

    const camDefs = [
      ['FULL', 'Completo'],
      ['STAGE1', 'Booster'],
      ['STAGE2', 'Etapa 2'],
      ['SHIP', 'Barcaza'],
      ['MOON', '🌙 Luna']
    ];
    this.camButtons = camDefs.map(([mode, label]) => el('button', {
      type: 'button',
      class: `sb-cam-btn${mode === 'FULL' ? ' active' : ''}`,
      'data-cam': mode,
      onclick: () => this.ctrl.setCameraMode(mode)
    }, label));

    const topBar = el('div', { class: 'sb-topbar' },
      el('div', { class: 'sb-topbar-group' },
        el('span', { class: 'sb-tag' }, 'SANDBOX'),
        this.presetSelect = el('select', {
          id: 'sb-preset-select',
          'aria-label': 'Escenario preconfigurado',
          onchange: (e) => { if (e.target.value) this.ctrl.loadPreset(e.target.value); }
        }, ...Object.values(SANDBOX_PRESETS).map(p => el('option', { value: p.id }, p.name))),
        el('button', {
          id: 'sb-btn-lunar',
          type: 'button',
          class: 'sb-icon-btn',
          title: 'Cargar misión lunar (ir a la Luna, dar la vuelta y volver a la base)',
          onclick: () => this.ctrl.loadPreset('lunarFlyby')
        }, '🌙 Ir a la Luna')
      ),
      el('div', { class: 'sb-topbar-group' },
        el('button', { type: 'button', class: 'sb-icon-btn', title: 'Mostrar/ocultar taller de piezas', onclick: () => this.toggleDrawer('left') }, '🧩 Taller'),
        el('button', {
          id: 'sb-btn-fuels', type: 'button', class: 'sb-icon-btn', title: 'Elegir tipo y carga de combustible por etapa',
          onclick: () => { if (!this.leftOpen) this.toggleDrawer('left'); this.switchTab('left', 'fuels'); }
        }, '⛽ Combustible'),
        el('button', { type: 'button', class: 'sb-icon-btn', title: 'Mostrar/ocultar telemetría y física', onclick: () => this.toggleDrawer('right') }, '📊 Física'),
        el('button', { id: 'sb-btn-save', type: 'button', class: 'sb-icon-btn', title: 'Guardar escenario JSON', onclick: () => this.ctrl.saveScenarioToFile() }, '💾'),
        el('label', { class: 'sb-icon-btn', title: 'Cargar escenario JSON', tabindex: '0' }, '📂',
          el('input', {
            id: 'sb-input-load', type: 'file', accept: '.json,application/json', hidden: true,
            onchange: (e) => {
              const f = e.target.files?.[0];
              if (f) this.ctrl.loadScenarioFromFile(f);
              e.target.value = '';
            }
          })
        ),
        el('button', { id: 'sb-btn-mute', type: 'button', class: 'sb-icon-btn', title: 'Silenciar / activar audio', onclick: () => this.ctrl.toggleMute() }, '🔊')
      )
    );

    this.toastNode = el('div', { class: 'sb-toast', role: 'status', 'aria-live': 'polite', hidden: true });
    this.preflightBanner = el('div', { id: 'sb-preflight-banner', class: 'sb-preflight-banner', hidden: true, role: 'status', 'aria-live': 'polite' });

    this.resultBanner = el('section', { id: 'sb-mission-result', class: 'sb-result-modal', hidden: true, role: 'status', 'aria-live': 'polite' },
      this.resultTitle = el('h3', {}, ''),
      this.resultDesc = el('p', {}, ''),
      this.resultStats = el('div', { class: 'sb-result-stats' }),
      el('div', { class: 'sb-result-actions' },
        el('button', { type: 'button', class: 'sb-btn-launch', onclick: () => this.ctrl.stopAndReset() }, '↻ Reiniciar en plataforma'),
        el('button', { type: 'button', class: 'sb-ctl-btn', onclick: () => this.hideMissionResult() }, 'Cerrar aviso')
      )
    );

    this.leftDrawer = el('aside', { class: 'sb-drawer sb-left', 'aria-label': 'Taller de ensamblaje 3D' },
      el('div', { class: 'sb-drawer-tabs' },
        this.makeTabBtn('left', 'parts', 'Piezas 3D'),
        this.makeTabBtn('left', 'fuels', '⛽ Combustible'),
        this.makeTabBtn('left', 'faults', 'Fallos')
      ),
      this.leftBody = el('div', { class: 'sb-drawer-body' })
    );

    this.partsTabView = el('div', { class: 'sb-tab-pane' },
      el('div', { class: 'sb-quick-build' },
        el('button', { type: 'button', class: 'sb-chip-btn', title: 'Retira todas las piezas para armar desde cero', onclick: () => this.ctrl.assembly3D.clearRocketToPad() }, 'Vaciar (Desde 0)'),
        el('button', { type: 'button', class: 'sb-chip-btn', title: 'Separa las piezas en el aire para arrastrarlas', onclick: () => this.ctrl.assembly3D.disassembleExploded3D() }, 'Despiece 3D'),
        el('button', { type: 'button', class: 'sb-chip-btn primary', title: 'Acopla las 9 piezas', onclick: () => this.ctrl.assembly3D.assembleAllInstant() }, 'Ensamblar')
      ),
      el('div', { class: 'sb-family-bar', role: 'group', 'aria-label': 'Familia de piezas' },
        ...Object.entries(FAMILIES).map(([fam, info]) => el('button', {
          type: 'button',
          class: `sb-fam-pill${fam === 'A' ? ' active' : ''}`,
          'data-fam': fam,
          onclick: () => {
            this.selectedFamily = fam;
            this.partsTabView.querySelectorAll('.sb-fam-pill').forEach(b => b.classList.toggle('active', b.dataset.fam === fam));
            this.renderPartsPalette();
          }
        }, `${fam} · ${info.name.split(' ')[0]}`))
      ),
      this.fuelQuickBar = el('div', { class: 'sb-fuel-quickbar' }),
      el('p', { class: 'sb-micro-hint' }, 'Arrastra cualquier tarjeta directo al cohete 3D para materializarla y encajarla, o pulsa «Colocar» y muévela a su anillo.'),
      this.partsGrid = el('div', { class: 'sb-parts-grid' })
    );

    this.fuelsTabView = el('div', { class: 'sb-tab-pane', hidden: true },
      el('p', { class: 'sb-micro-hint' }, 'Carga combustible y elige el propelente correcto para cada etapa. Vacío o incompatible provocará explosión RUD.'),
      this.fuelsContainer = el('div', { class: 'sb-fuels-grid' })
    );

    this.faultsTabView = el('div', { class: 'sb-tab-pane', hidden: true },
      el('p', { class: 'sb-micro-hint' }, 'Inyecta un fallo físico en tiempo real para observar la reacción en cadena:'),
      el('div', { class: 'sb-fault-stack' },
        this.makeFaultCard('⚡ Cortocircuito en Bus', 'Dispara chispas, degrada refrigeración y traba válvulas.', () => this.ctrl.triggerFault('shortCircuit')),
        this.makeFaultCard('💥 Sobrepresión Crítica', 'Cierra la válvula de alivio y lleva el tanque al límite BLEVE.', () => this.ctrl.triggerFault('overpressure')),
        this.makeFaultCard('🔥 Fallo de Refrigeración', 'Anula el enfriamiento regenerativo y recalienta toberas.', () => this.ctrl.triggerFault('overheat')),
        this.makeFaultCard('🧱 Fractura Estructural', 'Reduce la integridad del fuselaje provocando pandeo o colapso.', () => this.ctrl.triggerFault('structural'))
      )
    );

    this.leftBody.append(this.partsTabView, this.fuelsTabView, this.faultsTabView);

    this.rightDrawer = el('aside', { class: 'sb-drawer sb-right', 'aria-label': 'Telemetría y parámetros físicos' },
      el('div', { class: 'sb-drawer-tabs' },
        this.makeTabBtn('right', 'telemetry', 'Telemetría'),
        this.makeTabBtn('right', 'physics', 'Física'),
        this.makeTabBtn('right', 'stages', 'Etapas')
      ),
      this.rightBody = el('div', { class: 'sb-drawer-body' })
    );

    this.chartCanvas = el('canvas', { id: 'sb-telemetry-chart', class: 'sb-chart-canvas', 'aria-label': 'Gráficas en vivo Sandbox' });

    this.telemetryTabView = el('div', { class: 'sb-tab-pane' },
      el('div', { class: 'sb-status-banner' },
        el('span', {}, 'Booster S1'),
        this.hudNodes.phase = el('span', { class: 'sb-phase-pill' }, 'LISTO')
      ),
      el('div', { class: 'sb-status-banner' },
        el('span', {}, 'Etapa Orbital'),
        this.hudNodes.s2phase = el('span', { class: 'sb-phase-pill' }, 'LISTO')
      ),
      el('div', { class: 'sb-hud-grid' },
        this.makeMetric('Altitud S1', 'alt1', '0.00 km'),
        this.makeMetric('Altitud S2', 'alt2', '0.00 km'),
        this.makeMetric('Velocidad', 'vel', '0 m/s'),
        this.makeMetric('TWR / Max-Q', 'twr', '0.00'),
        this.makeMetric('Presión Q', 'q', '0.0 kPa'),
        this.makeMetric('Órbita Apo/Peri', 'orbit', '0 / 0 km'),
        this.makeMetric('Bus Eléctrico', 'elec', '28V / 120A'),
        this.makeMetric('Desgaste', 'wear', '0%')
      ),
      el('div', { class: 'sb-bars-block' },
        this.makeHealthBar('Integridad Estructural', 'integ', '100%', '#10b981'),
        this.makeHealthBar('Presión del Tanque', 'press', '12 bar', '#38bdf8'),
        this.makeHealthBar('Temperatura de Pared', 'temp', '293 K', '#f59e0b')
      ),
      this.hudNodes.compatBadge = el('div', { class: 'sb-compat-pill' }, 'Diseño estructural equilibrado'),
      el('details', { class: 'sb-charts-details', open: true },
        el('summary', {}, 'Gráficas en vivo (Altitud / Velocidad / G / Fuel)'),
        this.chartCanvas,
        el('button', { type: 'button', class: 'sb-mini-btn', onclick: () => this.ctrl.exportTelemetry() }, 'Exportar telemetría JSON')
      )
    );

    this.physicsTabView = el('div', { class: 'sb-tab-pane', hidden: true },
      this.paramsContainer = el('div', { class: 'sb-params-list' })
    );

    this.stagesTabView = el('div', { class: 'sb-tab-pane', hidden: true },
      el('p', { class: 'sb-micro-hint' }, 'Secuencia de separación y recuperación activa durante el vuelo:'),
      this.stagingList = el('div', { class: 'sb-staging-list' })
    );

    this.rightBody.append(this.telemetryTabView, this.physicsTabView, this.stagesTabView);

    this.consoleDrawer = el('div', { class: 'sb-console-drawer', hidden: true, role: 'log', 'aria-live': 'polite' },
      el('div', { class: 'sb-console-head' },
        el('span', {}, 'CONSOLA DE EVENTOS Y FALLOS'),
        el('div', { class: 'sb-console-actions' },
          el('button', { type: 'button', class: 'sb-console-clear', onclick: () => { this.ctrl.physics.events = []; this.renderConsole(); } }, 'Limpiar'),
          el('button', { type: 'button', class: 'sb-console-clear', onclick: () => this.toggleConsole(false) }, '✕')
        )
      ),
      this.consoleList = el('div', { class: 'sb-console-body' })
    );

    const bottomPill = el('div', { class: 'sb-bottom-pill' },
      el('button', { id: 'sb-btn-play', type: 'button', class: 'sb-btn-launch', onclick: () => this.ctrl.startOrResume() }, '▶ Lanzar'),
      el('button', { id: 'sb-btn-pause', type: 'button', class: 'sb-ctl-btn', title: 'Pausar', onclick: () => this.ctrl.pause() }, '⏸'),
      el('button', { id: 'sb-btn-stop', type: 'button', class: 'sb-ctl-btn', title: 'Detener y reiniciar', onclick: () => this.ctrl.stopAndReset() }, '⏹'),
      el('button', { id: 'sb-btn-stage', type: 'button', class: 'sb-ctl-btn', title: 'Separar etapa', onclick: () => this.ctrl.separateStage() }, '🔀 Etapa'),
      el('div', { class: 'sb-divider' }),
      el('div', { class: 'sb-speed-group' },
        ...[0.5, 1, 2, 5, 10, 20].map(s => el('button', {
          type: 'button',
          class: `sb-speed-btn${s === 1 ? ' active' : ''}`,
          'data-speed': String(s),
          onclick: () => this.ctrl.setTimeScale(s)
        }, `${s}x`))
      ),
      el('div', { class: 'sb-divider' }),
      this.hudNodes.time = el('strong', { class: 'sb-mission-clock' }, 'T+0.0 s'),
      this.consoleToggleBtn = el('button', { type: 'button', class: 'sb-ctl-btn', onclick: () => this.toggleConsole() }, 'Consola (0)')
    );

    const bottomWrap = el('div', { class: 'sb-bottom-wrap' }, this.consoleDrawer, bottomPill);

    root.append(topBar, this.preflightBanner, this.toastNode, this.resultBanner, this.leftDrawer, this.rightDrawer, bottomWrap);
    container.append(root);
    this.root = root;

    this.renderPartsPalette();
    this.renderFuelsEditor();
    this.renderParamsEditor();
    this.renderStaging();
    this.renderConsole();
  }

  syncCameraButtons(mode) {
    this.camButtons.forEach((b) => b.classList.toggle('active', b.dataset.cam === mode));
  }

  showMissionResult(result) {
    if (!this.resultBanner || !result) return;
    const p = this.ctrl.physics;
    this.resultBanner.hidden = false;
    this.resultBanner.className = `sb-result-modal ${result.success ? 'ok' : 'fail'}`;
    this.resultTitle.textContent = result.success
      ? (p.params.missionMode === 'lunar' ? '✓ Misión Lunar Exitosa' : '✓ Misión Reutilizable Exitosa')
      : (p.hasExploded ? '💥 Explosión RUD / Fallo Crítico' : '⚠ Misión Fallida');
    this.resultDesc.textContent = result.message || result.reason;
    const baseDist = Math.hypot(p.s2.downrange, p.s2.crossrange);
    const stats = [
      `Tiempo: T+${result.time.toFixed(1)} s`,
      `Max-Q: ${(p.telemetry.maxQValue / 1000).toFixed(1)} kPa`,
      result.success
        ? `Contacto S1: ${p.s1.touchdownVelocity.toFixed(3)} m/s (error ${p.s1.landingError.toFixed(1)} m)`
        : `Integridad S1: ${p.s1.integrity.toFixed(0)}%`,
      p.s2.hasLanded
        ? `Retorno S2 en base: ${p.s2.touchdownVelocity.toFixed(2)} m/s (error ${baseDist.toFixed(1)} m)`
        : `Órbita S2: ${p.s2.periapsis.toFixed(0)} × ${Math.min(9999, p.s2.apoapsis).toFixed(0)} km`
    ];
    this.resultStats.replaceChildren(...stats.map(s => el('span', {}, s)));
  }

  hideMissionResult() {
    if (this.resultBanner) this.resultBanner.hidden = true;
  }

  makeTabBtn(side, tabKey, label) {
    const isActive = (side === 'left' ? this.leftTab : this.rightTab) === tabKey;
    return el('button', {
      type: 'button',
      class: `sb-tab-btn${isActive ? ' active' : ''}`,
      'data-tab': tabKey,
      onclick: () => this.switchTab(side, tabKey)
    }, label);
  }

  switchTab(side, tabKey) {
    if (side === 'left') {
      this.leftTab = tabKey;
      this.leftDrawer.querySelectorAll('.sb-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabKey));
      this.partsTabView.hidden = tabKey !== 'parts';
      this.fuelsTabView.hidden = tabKey !== 'fuels';
      this.faultsTabView.hidden = tabKey !== 'faults';
    } else {
      this.rightTab = tabKey;
      this.rightDrawer.querySelectorAll('.sb-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabKey));
      this.telemetryTabView.hidden = tabKey !== 'telemetry';
      this.physicsTabView.hidden = tabKey !== 'physics';
      this.stagesTabView.hidden = tabKey !== 'stages';
      if (tabKey === 'telemetry') {
        setTimeout(() => { this.ctrl.charts?.resizeCanvas(); this.ctrl.charts?.render(); }, 20);
      }
    }
  }

  toggleDrawer(side) {
    if (side === 'left') {
      this.leftOpen = !this.leftOpen;
      this.leftDrawer.classList.toggle('collapsed', !this.leftOpen);
    } else {
      this.rightOpen = !this.rightOpen;
      this.rightDrawer.classList.toggle('collapsed', !this.rightOpen);
    }
  }

  toggleConsole(force = null) {
    this.consoleOpen = force === null ? !this.consoleOpen : force;
    this.consoleDrawer.hidden = !this.consoleOpen;
  }

  showToast(message, severity = 'info') {
    if (!this.toastNode) return;
    this.toastNode.textContent = message;
    this.toastNode.className = `sb-toast sb-toast-${severity}`;
    this.toastNode.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this.toastNode.hidden = true; }, 3800);
  }

  makeFaultCard(title, desc, onClick) {
    return el('button', { type: 'button', class: 'sb-fault-card', onclick: onClick },
      el('strong', {}, title),
      el('span', {}, desc)
    );
  }

  makeMetric(label, key, initial) {
    const val = el('dd', {}, initial);
    this.hudNodes[key] = val;
    return el('div', { class: 'sb-metric' }, el('dt', {}, label), val);
  }

  makeHealthBar(label, key, initial, color) {
    const val = el('span', { class: 'sb-bar-val' }, initial);
    const fill = el('div', { class: 'sb-bar-fill', style: `width: 100%; background: ${color};` });
    this.hudNodes[key] = val;
    this.hudNodes[`${key}Bar`] = fill;
    return el('div', { class: 'sb-bar-row' },
      el('div', { class: 'sb-bar-head' }, el('span', {}, label), val),
      el('div', { class: 'sb-bar-track' }, fill)
    );
  }

  renderPartsPalette() {
    if (!this.partsGrid) return;
    const cfg = this.ctrl.physics.config;
    const fam = this.selectedFamily;
    const issues = compatibilityIssues(cfg);
    const looseMap = this.ctrl.assembly3D?.looseParts;

    if (this.fuelQuickBar) {
      const fuelShort = { KEROLOX: 'RP-1', METLOX: 'Metano', HYDROLOX: 'Hidrógeno' };
      const famFuel = fam === 'B' ? 'Metano' : fam === 'C' ? 'Hidrógeno' : 'RP-1 + Hidrógeno';
      const hasFuelIssue = issues.some(i => i.slots.length === 1) || Object.values(cfg.fuelLoads || {}).some(v => v <= 0.02);
      this.fuelQuickBar.className = `sb-fuel-quickbar${hasFuelIssue ? ' warn' : ' ok'}`;
      this.fuelQuickBar.replaceChildren(
        el('div', { class: 'sb-fq-text' },
          el('strong', {}, hasFuelIssue ? '⚠ Combustible incompatible o vacío' : `✓ Combustible listo (${fuelShort[cfg.fuels[0]] || cfg.fuels[0]})`),
          el('span', {}, `Familia ${fam} usa: ${famFuel}`)
        ),
        el('div', { class: 'sb-fq-btns' },
          el('button', { type: 'button', class: 'sb-mini-btn', onclick: () => this.switchTab('left', 'fuels') }, '⛽ Configurar'),
          hasFuelIssue ? el('button', { type: 'button', class: 'sb-mini-btn ok-btn', onclick: () => this.ctrl.matchCompatibleFuels() }, '⚡ Igualar') : null
        )
      );
    }

    this.partsGrid.replaceChildren(...CATALOG.map((variants, slot) => {
      const variant = variants.find(v => v.family === fam) || variants[0];
      const isMounted = cfg.assembled[slot];
      const isLoose = !isMounted && Boolean(looseMap?.has(slot));
      const mountedFam = cfg.variants[slot];
      const hasIssue = (isMounted || isLoose) && issues.some(i => i.slots.includes(slot));
      const fuelLabel = variant.fuel ? ({ KEROLOX: 'RP-1', METLOX: 'Metano', HYDROLOX: 'Hidrógeno' }[variant.fuel] || variant.fuel) : null;

      const stateLabel = isMounted
        ? `Montada (${mountedFam})`
        : isLoose
          ? `Suelta (${mountedFam})`
          : `Arrastrar (${fam})`;
      const btnLabel = isMounted && mountedFam === fam
        ? 'Foco'
        : isLoose && mountedFam === fam
          ? 'Encajar 3D'
          : 'Colocar';

      const card = el('div', {
        class: `sb-part-card${isMounted ? ' mounted' : ''}${isLoose ? ' loose' : ''}${hasIssue ? ' warn' : ''}`,
        title: `Arrastra directo al cohete 3D para materializar y acoplar: ${variant.name}`
      },
        el('div', { class: 'sb-part-top' },
          el('span', { class: 'sb-part-slot' }, `#${slot + 1}`),
          el('span', { class: `sb-part-state${isMounted ? ' on' : ''}${isLoose ? ' loose' : ''}` }, stateLabel)
        ),
        el('img', { class: 'sb-part-img', src: partThumbnail(slot, fam), alt: variant.name, draggable: false }),
        el('div', { class: 'sb-part-name' }, variant.name, fuelLabel ? el('span', { class: 'sb-part-fuel-tag' }, ` · ${fuelLabel}`) : null),
        el('div', { class: 'sb-part-actions' },
          el('button', {
            type: 'button', class: 'sb-mini-btn',
            onclick: (e) => {
              e.stopPropagation();
              if (isMounted && mountedFam === fam) {
                this.ctrl.assembly3D.focusCameraOnSlot(slot);
                this.ctrl.assembly3D.showSnapGuides(slot, true);
              } else if (isLoose && mountedFam === fam) {
                this.ctrl.assembly3D.focusCameraOnSlot(slot);
                this.ctrl.assembly3D.showSnapGuides(slot, true);
                this.showToast(`Arrastra la pieza #${slot + 1} en 3D hasta su anillo para acoplarla.`);
              } else {
                this.ctrl.assembly3D.spawnLoosePartForPlacement(slot, fam);
              }
            }
          }, btnLabel),
          (isMounted || isLoose) ? el('button', {
            type: 'button', class: 'sb-mini-btn danger', title: 'Retirar pieza',
            onclick: (e) => {
              e.stopPropagation();
              this.ctrl.assembly3D.looseParts.delete(slot);
              this.ctrl.toggleSlotAssembled(slot, false);
            }
          }, '✕') : null
        )
      );

      card.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target.closest('button') || this.ctrl.physics.started) return;
        const startX = e.clientX;
        const startY = e.clientY;
        let started = false;

        const onInitMove = (me) => {
          if (started) return;
          if (Math.hypot(me.clientX - startX, me.clientY - startY) > 6) {
            started = true;
            cleanupInit();
            card.classList.add('dragging');
            this.ctrl.assembly3D.startCardDrag(slot, fam, me.clientX, me.clientY);
            const clearDragCls = () => {
              card.classList.remove('dragging');
              window.removeEventListener('pointerup', clearDragCls);
              window.removeEventListener('pointercancel', clearDragCls);
            };
            window.addEventListener('pointerup', clearDragCls);
            window.addEventListener('pointercancel', clearDragCls);
          }
        };
        const cleanupInit = () => {
          window.removeEventListener('pointermove', onInitMove);
          window.removeEventListener('pointerup', onInitUp);
          window.removeEventListener('pointercancel', onInitUp);
        };
        const onInitUp = () => cleanupInit();

        window.addEventListener('pointermove', onInitMove);
        window.addEventListener('pointerup', onInitUp);
        window.addEventListener('pointercancel', onInitUp);
      });

      return card;
    }));
  }

  renderFuelsEditor() {
    if (!this.fuelsContainer) return;
    const cfg = this.ctrl.physics.config;
    const loads = cfg.fuelLoads || { 0: 1, 3: 1, 5: 1 };
    const stages = [
      [0, 'Etapa 1 (Booster)', [0, 1]],
      [3, 'Etapa 2 (S-II)', [3]],
      [5, 'Etapa 3 (Orbital)', [5]]
    ];

    const quickRow = el('div', { class: 'sb-quick-build' },
      el('button', { type: 'button', class: 'sb-chip-btn primary', onclick: () => this.ctrl.fillAllStageFuels(1) }, '⛽ Llenar todo (100%)'),
      el('button', { type: 'button', class: 'sb-chip-btn', onclick: () => this.ctrl.fillAllStageFuels(0) }, 'Vaciar tanques')
    );

    const cards = stages.map(([slot, title, checkSlots]) => {
      const selectedFuel = cfg.fuels[slot];
      const expectedSet = [...new Set(checkSlots.map(s => variantFor(cfg, s)?.fuel).filter(Boolean))];
      const mismatch = expectedSet.some(f => f !== selectedFuel);
      const pct = Math.round(Math.max(0, Math.min(1, loads[slot] ?? 1)) * 100);
      const empty = pct <= 1;

      const sel = el('select', {
        'aria-label': `Combustible ${title}`,
        onchange: (e) => this.ctrl.updateStageFuel(slot, e.target.value)
      }, ...Object.entries(FUELS).map(([k, name]) => el('option', { value: k }, name)));
      sel.value = selectedFuel;

      const pctLabel = el('span', { class: 'sb-param-val' }, `${pct}%`);
      const range = el('input', {
        type: 'range', min: 0, max: 100, step: 5, value: pct,
        'aria-label': `Nivel de carga ${title}`,
        oninput: (e) => {
          const val = Number(e.target.value);
          pctLabel.textContent = `${val}%`;
          this.ctrl.updateStageFuelLoad(slot, val / 100);
        }
      });
      range.value = pct;

      const reqNames = expectedSet.map(k => FUELS[k]?.split(' + ')[0] || k).join(' / ');
      const statusTxt = mismatch
        ? `🔥 Incompatible (pieza requiere ${reqNames}) — ¡Explotará!`
        : empty
          ? '⚠ Tanque vacío (0%) — Sin empuje al despegar'
          : pct < 75
            ? `⚠ Carga baja (${pct}%) — Puede no alcanzar órbita`
            : `✓ Compatible y cargado (${pct}%)`;

      return el('div', { class: `sb-fuel-card${mismatch || empty ? ' crit' : pct < 75 ? ' warn' : ' ok'}` },
        el('div', { class: 'sb-fuel-head' },
          el('strong', {}, title),
          el('button', {
            type: 'button', class: 'sb-mini-btn',
            onclick: () => {
              this.ctrl.updateStageFuelLoad(slot, 1);
              this.renderFuelsEditor();
            }
          }, 'Llenar 100%')
        ),
        sel,
        el('div', { class: 'sb-param-head' }, el('span', {}, 'Carga de propelente'), pctLabel),
        range,
        el('div', { class: 'sb-fuel-status' }, statusTxt)
      );
    });

    this.fuelsContainer.replaceChildren(quickRow, ...cards);
  }

  renderPreflightBanner(warnings = []) {
    if (!this.preflightBanner) return;
    const p = this.ctrl.physics;
    if (p.started || warnings.length === 0) {
      this.preflightBanner.hidden = true;
      return;
    }
    this.preflightBanner.hidden = false;
    const hasCrit = warnings.some(w => w.severity === 'crit');
    this.preflightBanner.className = `sb-preflight-banner ${hasCrit ? 'crit' : 'warn'}`;

    const summary = warnings.slice(0, 2).map(w => w.message).join(' · ');
    const more = warnings.length > 2 ? ` (+${warnings.length - 2} más)` : '';
    const needParts = warnings.some(w => w.targetTab === 'parts');
    const needFuel = warnings.some(w => w.targetTab === 'fuels');

    const actions = [];
    if (needParts) {
      actions.push(el('button', {
        type: 'button', class: 'sb-preflight-btn',
        onclick: () => {
          if (!this.leftOpen) this.toggleDrawer('left');
          this.switchTab('left', 'parts');
        }
      }, '🧩 Piezas'));
    }
    if (needFuel) {
      actions.push(el('button', {
        type: 'button', class: 'sb-preflight-btn',
        onclick: () => {
          if (!this.leftOpen) this.toggleDrawer('left');
          this.switchTab('left', 'fuels');
        }
      }, '⛽ Combustible'));
    }

    this.preflightBanner.replaceChildren(
      el('span', { class: 'sb-preflight-text' }, `⚠ ${summary}${more} — Si lanzas así explotará`),
      el('div', { class: 'sb-preflight-actions' }, ...actions)
    );
  }

  renderParamsEditor() {
    if (!this.paramsContainer) return;
    const specs = [
      ['throttle', 'Empuje (Throttle)', 0, 1, 0.05, v => `${Math.round(v * 100)}%`],
      ['targetPitch', 'Inclinación (°)', 20, 90, 1, v => `${v}°`],
      ['finAngle', 'Deflexión Aletas (°)', 0, 25, 1, v => `${v}°`],
      ['gravity', 'Gravedad (m/s²)', 0.5, 25, 0.1, v => `${v.toFixed(2)} m/s²`],
      ['atmosphereDensity', 'Atmósfera', 0, 2.5, 0.05, v => `${v.toFixed(2)}x`],
      ['windSpeed', 'Viento Lateral', -40, 40, 1, v => `${v} m/s`],
      ['cooling', 'Refrigeración', 0, 1, 0.05, v => `${Math.round(v * 100)}%`],
      ['tankPressureLimitBar', 'Límite Presión', 20, 120, 2, v => `${v} bar`],
      ['electricalLoadA', 'Carga Eléctrica', 40, 320, 10, v => `${v} A`],
      ['busCapacityA', 'Capacidad Bus', 80, 300, 10, v => `${v} A`],
      ['structuralReinforcement', 'Refuerzo Estructural', 0.25, 1.8, 0.05, v => `${Math.round(v * 100)}%`],
      ['initialWear', 'Desgaste Inicial', 0, 0.85, 0.05, v => `${Math.round(v * 100)}%`]
    ];

    this.paramsContainer.replaceChildren();
    this.paramInputs = {};

    for (const [key, label, min, max, step, fmt] of specs) {
      const val = this.ctrl.physics.params[key] ?? 0;
      const out = el('span', { class: 'sb-param-val' }, fmt(val));
      const input = el('input', {
        type: 'range', min, max, step, value: val,
        oninput: (e) => {
          const num = Number(e.target.value);
          out.textContent = fmt(num);
          this.ctrl.physics.setParams({ [key]: num });
        }
      });
      input.value = val;
      this.paramInputs[key] = { input, out, fmt };
      this.paramsContainer.append(el('label', { class: 'sb-param-row' },
        el('div', { class: 'sb-param-head' }, el('span', {}, label), out),
        input
      ));
    }

    const toggles = [
      ['reusableReturn', 'Retorno Reutilizable en Barcaza'],
      ['hasGridFins', 'Aletas de Rejilla de Titanio'],
      ['hasLegs', 'Patas de Aterrizaje Desplegables'],
      ['hasRegulator', 'Regulador Eléctrico Activo'],
      ['valveOpen', 'Válvula de Alivio Abierta'],
      ['autoStage', 'Separación Automática']
    ];
    for (const [key, label] of toggles) {
      const chk = el('input', {
        type: 'checkbox',
        checked: this.ctrl.physics.params[key] !== false,
        onchange: (e) => {
          this.ctrl.physics.setParams({ [key]: e.target.checked });
          if (!this.ctrl.physics.started) this.ctrl.physics.reset();
        }
      });
      this.paramInputs[key] = { chk };
      this.paramsContainer.append(el('label', { class: 'sb-toggle-row' }, chk, el('span', {}, label)));
    }

    const lunarChk = el('input', {
      type: 'checkbox',
      checked: this.ctrl.physics.params.missionMode === 'lunar',
      onchange: (e) => {
        const mode = e.target.checked ? 'lunar' : 'leo';
        this.ctrl.physics.setParams({ missionMode: mode });
        if (this.presetSelect) this.presetSelect.value = mode === 'lunar' ? 'lunarFlyby' : 'nominal';
        if (!this.ctrl.physics.started) this.ctrl.physics.reset();
      }
    });
    this.paramInputs.missionMode = { chk: lunarChk, isLunarMode: true };
    this.paramsContainer.append(el('label', { class: 'sb-toggle-row' }, lunarChk, el('span', {}, '🌙 Misión Lunar (Dar la vuelta a la Luna y volver)')));
  }

  syncParamsFromPhysics() {
    for (const [key, ref] of Object.entries(this.paramInputs)) {
      const val = this.ctrl.physics.params[key];
      if (ref.input) {
        ref.input.value = val;
        ref.out.textContent = ref.fmt(val);
      } else if (ref.isLunarMode && ref.chk) {
        ref.chk.checked = val === 'lunar';
      } else if (ref.chk) {
        ref.chk.checked = Boolean(val);
      }
    }
  }

  renderStaging() {
    if (!this.stagingList) return;
    const p = this.ctrl.physics;
    const isLunar = p.params.missionMode === 'lunar';
    const stages = [
      { id: 0, title: isLunar ? 'Etapa 0 · Retorno Lunar a Base' : 'Etapa 0 · Cápsula + LES', active: p.isSeparated && p.upperStage === 3 },
      { id: 1, title: isLunar ? 'Etapa 1 · Sobrevuelo Lunar (TLI)' : 'Etapa 1 · Orbital S-II / S-IVB', active: p.isSeparated && !p.s2.inOrbit && !p.s2.hasLanded },
      { id: 2, title: 'Etapa 2 · Booster Reutilizable', active: p.started && !p.s1.hasLanded }
    ];
    this.stagingList.replaceChildren(...stages.map(s =>
      el('div', { class: `sb-stage-item${s.active ? ' active' : ''}` },
        el('span', { class: 'sb-stage-num' }, String(s.id)),
        el('span', {}, s.title)
      )
    ));
  }

  renderConsole() {
    if (!this.consoleList) return;
    const events = this.ctrl.physics.events.slice(0, 45);
    if (this.consoleToggleBtn) {
      this.consoleToggleBtn.textContent = `Consola (${events.length})`;
    }
    this.consoleList.replaceChildren(...events.map(ev =>
      el('div', { class: `sb-log-line sb-sev-${ev.severity.toLowerCase()}` },
        el('span', { class: 'sb-log-time' }, ev.time),
        el('span', { class: 'sb-log-sev' }, ev.severity),
        el('span', { class: 'sb-log-msg' }, ev.message)
      )
    ));
  }

  updateHUD() {
    const p = this.ctrl.physics;
    const active = p.isSeparated && p.s1.hasLanded ? p.s2 : p.s1;
    this.hudNodes.time.textContent = `T+${p.time.toFixed(1)} s`;
    this.hudNodes.phase.textContent = p.result && !p.result.success
      ? (p.hasExploded ? 'EXPLOSIÓN RUD' : 'COLAPSO')
      : p.s1.phase;
    this.hudNodes.phase.className = `sb-phase-pill${p.result && !p.result.success ? ' fail' : p.activeFaults.size ? ' warn' : ''}`;

    this.hudNodes.s2phase.textContent = p.s2.phase;
    this.hudNodes.s2phase.className = `sb-phase-pill${p.s2.inOrbit ? '' : ''}`;

    this.hudNodes.alt1.textContent = `${(p.s1.altitude / 1000).toFixed(2)} km`;
    this.hudNodes.alt2.textContent = `${(p.s2.altitude / 1000).toFixed(2)} km`;
    this.hudNodes.vel.textContent = `${active.velocity.toFixed(0)} m/s`;
    this.hudNodes.twr.textContent = p.started
      ? `${(p.telemetry.maxQValue / 1000).toFixed(1)} kPa`
      : p.initialTWR.toFixed(2);
    this.hudNodes.twr.className = !p.started && p.initialTWR < 1 ? 'val-warn' : '';
    this.hudNodes.q.textContent = `${(p.telemetry.dynamicPressureQ / 1000).toFixed(1)} kPa`;
    const apoTxt = Number.isFinite(p.s2.apoapsis) ? p.s2.apoapsis.toFixed(0) : '∞';
    this.hudNodes.orbit.textContent = `${apoTxt} / ${p.s2.periapsis.toFixed(0)} km`;
    this.hudNodes.elec.textContent = `${p.s1.voltageV.toFixed(0)}V · ${p.s1.currentA.toFixed(0)}A`;
    this.hudNodes.elec.className = p.s1.shortCircuit ? 'val-crit' : '';
    this.hudNodes.wear.textContent = `${p.s1.wear.toFixed(0)}%`;

    const integPct = Math.max(0, Math.min(100, p.s1.integrity));
    this.hudNodes.integ.textContent = `${integPct.toFixed(0)}%`;
    this.hudNodes.integBar.style.width = `${integPct}%`;
    this.hudNodes.integBar.style.background = integPct < 40 ? '#ef4444' : integPct < 70 ? '#f59e0b' : '#10b981';

    const pressPct = Math.max(0, Math.min(100, (p.s1.pressureBar / p.params.tankPressureLimitBar) * 100));
    this.hudNodes.press.textContent = `${p.s1.pressureBar.toFixed(1)} / ${p.params.tankPressureLimitBar} bar`;
    this.hudNodes.pressBar.style.width = `${pressPct}%`;
    this.hudNodes.pressBar.style.background = pressPct > 80 ? '#ef4444' : pressPct > 60 ? '#f59e0b' : '#38bdf8';

    const tempPct = Math.max(0, Math.min(100, ((p.s1.wallK - 250) / 900) * 100));
    this.hudNodes.temp.textContent = `${p.s1.wallK.toFixed(0)} K`;
    this.hudNodes.tempBar.style.width = `${tempPct}%`;
    this.hudNodes.tempBar.style.background = p.s1.wallK > 820 ? '#ef4444' : p.s1.wallK > 600 ? '#f59e0b' : '#22d3ee';

    const mounted = p.config.assembled.filter(Boolean).length;
    const looseSlots = [...(this.ctrl.assembly3D?.looseParts?.keys() || [])];
    const warnings = p.preflightWarnings(looseSlots);
    this.renderPreflightBanner(warnings);

    if (warnings.length > 0) {
      this.hudNodes.compatBadge.textContent = `${mounted}/9 piezas · ${warnings.length} alerta(s) — riesgo de explosión RUD`;
      this.hudNodes.compatBadge.className = 'sb-compat-pill warn';
    } else {
      this.hudNodes.compatBadge.textContent = '9/9 piezas acopladas · Combustible y cohete listos';
      this.hudNodes.compatBadge.className = 'sb-compat-pill ok';
    }

    const playBtn = document.getElementById('sb-btn-play');
    if (playBtn) playBtn.textContent = p.isRunning ? '▶ En vuelo' : (p.started && !p.result ? '▶ Reanudar' : '▶ Lanzar');
  }

  setActive(active) {
    if (this.root) this.root.hidden = !active;
    document.body.dataset.appMode = active ? 'sandbox' : 'guided';
    document.getElementById('btn-mode-sandbox')?.classList.toggle('active', active);
    document.getElementById('btn-mode-guided')?.classList.toggle('active', !active);
  }
}
