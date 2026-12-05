// Pruebas y simulación estilo NAUTILUS: laboratorio en 4 pasos, lanzamiento orbital/lunar 3D, piloto manual y Canvas HUD.
import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import { SANDBOX_PRESETS } from '../../sandbox/sandboxPhysics.js';
import { calcularMetricasCohete } from '../SteamCycle.js';
import { INSTRUMENTOS_HUD, cargarHudConfig, guardarHudConfig } from '../HudConfig.js';
import { ACCIONES_VUELO, nombreTecla, porDefectoTeclas, guardarTeclas } from '../KeyBindings.js';

const stored = () => { try { return localStorage; } catch { return null; } };

export function TrialsScreen(app) {
  let cont = null;
  let hudBox = null;
  let estadoMisionEl = null;
  let mantenerCohete = true;
  let speedScale = 5;
  let ajustarAbierto = false;
  let capturaAccion = null;

  function actualizarControlesEscena() {
    const camBar = document.getElementById('stage-cam-bar');
    if (camBar) {
      camBar.innerHTML = '';
      [['FULL', 'Completo'], ['STAGE1', 'Booster S1'], ['STAGE2', 'Etapa 2'], ['PAD', 'Torre LUT'], ['SHIP', 'Barcaza'], ['MOON', 'Luna']].forEach(([m, label]) => {
        camBar.append(h('button', {
          type: 'button',
          dataset: { cam: m },
          class: (app.sceneManager?.viewFocus || 'FULL') === m ? 'activo' : '',
          onclick: () => app.setCameraMode(m)
        }, label));
      });
    }

    const asegurarBtn = (id, text, onClick) => {
      let el = document.getElementById(id);
      if (!el && app.stage) {
        el = h('button', { id, type: 'button' }, text);
        app.stage.append(el);
      }
      if (el) {
        el.hidden = false;
        el.textContent = text;
        el.onclick = onClick;
      }
      return el;
    };

    const btnHud = asegurarBtn('btn-hud', app.settings.mostrarDatos ? 'HUD: Visible' : 'HUD: Oculto', () => {
      app.settings.mostrarDatos = !app.settings.mostrarDatos;
      app.hud.setInstrumentos(cargarHudConfig(stored()));
      if (!app.settings.mostrarDatos) app.hud.limpiar();
      btnHud.setAttribute('aria-pressed', String(app.settings.mostrarDatos));
      btnHud.textContent = app.settings.mostrarDatos ? 'HUD: Visible' : 'HUD: Oculto';
    });
    btnHud?.setAttribute('aria-pressed', String(app.settings.mostrarDatos));

    asegurarBtn('btn-ajustes-piloto', '⚙ Instrumentos', () => {
      ajustarAbierto = !ajustarAbierto;
      pintarPanelAjustes();
    });

    const btnPausa = asegurarBtn('btn-pausa', app.physics.isRunning ? '⏸ Pausar' : '▶ Reanudar', () => {
      if (app.physics.isRunning) app.pauseFlight();
      else app.startFlight({ timeScale: speedScale, manual: app.manualMode });
      actualizarBotonesEstado();
    });
    btnPausa?.setAttribute('aria-pressed', String(!app.physics.isRunning && app.physics.started));

    asegurarBtn('btn-clima', `Clima: ${app.settings.clima}`, () => {
      const orden = ['despejado', 'nublado', 'nocturno'];
      const sig = orden[(orden.indexOf(app.settings.clima) + 1) % orden.length];
      app.aplicarClima(sig);
      const b = document.getElementById('btn-clima');
      if (b) b.textContent = `Clima: ${sig}`;
    });

    asegurarBtn('btn-sonido', app.audio?.muted ? '🔇 Audio: OFF' : '🔊 Audio: ON', () => {
      app.audio?.setMuted?.(!app.audio.muted);
      const b = document.getElementById('btn-sonido');
      if (b) b.textContent = app.audio?.muted ? '🔇 Audio: OFF' : '🔊 Audio: ON';
    });

    app._actualizarReservasHud();
  }

  function pintarPanelAjustes() {
    if (!hudBox && app.stage) {
      hudBox = h('div', { id: 'ajustes-piloto', hidden: true });
      app.stage.append(hudBox);
    }
    if (!hudBox) return;
    hudBox.hidden = !ajustarAbierto;
    if (!ajustarAbierto) return;

    const inst = cargarHudConfig(stored());
    limpiar(hudBox).append(
      h('fieldset', { id: 'hud-instrumentos' },
        h('legend', {}, 'Instrumentos HUD'),
        INSTRUMENTOS_HUD.map((item) => h('label', {},
          h('input', {
            type: 'checkbox',
            checked: inst[item.id] !== false,
            onchange: (e) => {
              inst[item.id] = e.target.checked;
              guardarHudConfig(stored(), inst);
              app.hud.setInstrumentos(inst);
            }
          }),
          ` ${item.nombre}`
        ))
      ),
      h('fieldset', { id: 'ajustes-teclas' },
        h('legend', {}, 'Controles de vuelo'),
        ACCIONES_VUELO.map((a) => h('button', {
          type: 'button',
          dataset: { capturando: String(capturaAccion === a.id) },
          onclick: () => {
            capturaAccion = a.id;
            pintarPanelAjustes();
            const onKey = (ev) => {
              ev.preventDefault();
              window.removeEventListener('keydown', onKey, true);
              if (/^(Key[A-Z]|Digit[0-9]|Space)$/.test(ev.code)) {
                app.teclas[a.id] = ev.code;
                guardarTeclas(stored(), app.teclas);
              }
              capturaAccion = null;
              pintarPanelAjustes();
            };
            window.addEventListener('keydown', onKey, true);
          }
        }, `${a.etiqueta}: [${nombreTecla(app.teclas[a.id])}]`)),
        h('button', {
          type: 'button',
          id: 'teclas-restablecer',
          onclick: () => {
            app.teclas = porDefectoTeclas();
            guardarTeclas(stored(), app.teclas);
            pintarPanelAjustes();
          }
        }, 'Restablecer teclas')
      )
    );
  }

  function actualizarBotonesEstado() {
    const p = app.physics;
    const btnP = document.getElementById('btn-pausa');
    if (btnP) {
      btnP.textContent = p.isRunning ? '⏸ Pausar' : p.started ? '▶ Reanudar' : '▶ Listo';
      btnP.setAttribute('aria-pressed', String(!p.isRunning && p.started));
    }
    const est = document.getElementById('estado-mision');
    estadoMisionEl = est;
    if (est) {
      if (!p.started) {
        est.setAttribute('hidden', '');
      } else {
        est.removeAttribute('hidden');
        const active = p.isSeparated && !p.s1.hasLanded ? p.s1 : p.s2;
        const rawPhase = p.isSeparated ? (p.s2.phase || p.s1.phase) : (p.s1.phase || 'PRE_LAUNCH');
        const phaseTxt = app.t(rawPhase, rawPhase);
        est.dataset.estado = p.result ? (p.result.success ? 'completada' : 'fallida') : 'activa';
        est.textContent = `T+${p.time.toFixed(1)} s · ${phaseTxt}\nS1 ${(p.s1.altitude / 1000).toFixed(1)} km | S2 ${(p.s2.altitude / 1000).toFixed(1)} km · ${Math.round(active.velocity)} m/s`;
      }
      app._actualizarReservasHud();
    }
    const tickEl = cont?.querySelector('#tri-live-tel');
    if (tickEl) {
      tickEl.innerHTML = '';
      const qKpa = (p.telemetry?.dynamicPressureQ || 0) / 1000;
      tickEl.append(
        h('div', {}, h('span', {}, 'Altitud S1 / S2'), h('strong', {}, `${fmt(p.s1.altitude / 1000, 1)} / ${fmt(p.s2.altitude / 1000, 1)} km`)),
        h('div', {}, h('span', {}, 'Presión Q / Tobera'), h('strong', {}, `${fmt(qKpa, 1)} kPa · ${Math.round(p.s1.wallK)} K`)),
        h('div', {}, h('span', {}, 'Apogeo / Perigeo'), h('strong', {}, `${Math.round(p.s2.apoapsis)} / ${Math.round(p.s2.periapsis)} km`))
      );
    }
  }

  function pintar() {
    if (!cont) return;
    const scList = app.datos?.scenarios || [];
    const scActual = scList.find((x) => x.id === app.activeScenarioId) || scList[0];
    const stats = calcularMetricasCohete(app.physics.config, app.physics.params);
    const warnings = app.physics.preflightWarnings([...(app.assembly3D?.looseParts?.keys() || [])]);
    const p = app.physics;

    const guardarPrediccion = () => {
      const sel = cont.querySelector('input[name="tri-pred-ok"]:checked');
      const vMaxQ = Number(cont.querySelector('#tri-pred-maxq')?.value);
      app.prediccionPrueba = (sel || (Number.isFinite(vMaxQ) && vMaxQ > 0))
        ? {
            esc: app.activeScenarioId,
            aprueba: sel?.value || null,
            maxQKpa: Number.isFinite(vMaxQ) && vMaxQ > 0 ? vMaxQ : null,
            maxQEstKpa: stats.maxQEstKpa
          }
        : null;
    };

    const step01 = h('div', { class: 'tarjeta lab-config' },
      h('div', { class: 'lab-seccion-titulo' },
        h('span', { class: 'lab-numero' }, '01'),
        h('div', {}, h('h3', {}, 'Tipo de ensayo o misión'), h('p', { class: 'tenue pequeno' }, 'Selecciona lanzamiento orbital LEO, sobrevuelo lunar o estudio de fallos.'))
      ),
      h('div', { class: 'campo-selector' },
        h('select', {
          class: 'selector-prueba',
          'aria-label': 'Escenario de prueba',
          onchange: (e) => {
            app.loadScenarioPreset(e.target.value, { keepRocketConfig: mantenerCohete });
            pintar();
          }
        }, scList.map((s) => h('option', { value: s.id, selected: s.id === app.activeScenarioId }, s.titulo)))
      ),
      scActual ? h('p', { class: 'lab-descripcion' }, `${scActual.objetivo} — ${scActual.recomendacion}`) : null,
      h('label', { class: 'toggle', style: { marginTop: '8px', marginBottom: 0 } },
        h('span', {}, 'Conservar mi cohete personalizado del taller'),
        h('input', { type: 'checkbox', checked: mantenerCohete, onchange: (e) => { mantenerCohete = e.target.checked; } })
      )
    );

    const step02 = h('div', { class: 'tarjeta lab-config' },
      h('div', { class: 'lab-seccion-titulo' },
        h('span', { class: 'lab-numero' }, '02'),
        h('div', {}, h('h3', {}, 'Parámetros orbitales y modo de vuelo'), h('p', { class: 'tenue pequeno' }, 'Ajusta gravedad, ángulo, retorno reutilizable, trayectoria lunar y velocidad 1x–20x.'))
      ),
      h('div', { class: 'lab-campos' },
        h('label', { class: 'campo-cond' },
          icono('velocidad', 18),
          h('span', { class: 'cond-nombre' }, 'Ángulo inclinación (°)'),
          h('input', {
            type: 'number', min: 65, max: 90, step: 1, value: p.params.targetPitch ?? 84,
            onchange: (e) => { p.setParams({ targetPitch: Number(e.target.value) }); }
          })
        ),
        h('label', { class: 'campo-cond' },
          icono('presion', 18),
          h('span', { class: 'cond-nombre' }, 'Gravedad (m/s²)'),
          h('input', {
            type: 'number', min: 1.6, max: 25, step: 0.01, value: p.params.gravity ?? 9.81,
            onchange: (e) => { p.setParams({ gravity: Number(e.target.value) }); pintar(); }
          })
        ),
        h('label', { class: 'campo-cond' },
          icono('viento', 18),
          h('span', { class: 'cond-nombre' }, 'Viento lateral (m/s)'),
          h('input', {
            type: 'number', min: 0, max: 45, step: 1, value: p.params.windSpeed ?? 6,
            onchange: (e) => { p.setParams({ windSpeed: Number(e.target.value) }); }
          })
        ),
        h('label', { class: 'campo-cond' },
          icono('termometro', 18),
          h('span', { class: 'cond-nombre' }, 'Enfriamiento (0–1)'),
          h('input', {
            type: 'number', min: 0, max: 1, step: 0.05, value: p.params.cooling ?? 0.9,
            onchange: (e) => { p.setParams({ cooling: Number(e.target.value) }); }
          })
        )
      ),
      h('div', { class: 'acciones' },
        h('button', {
          type: 'button',
          class: `btn secundario${p.params.missionMode !== 'lunar' ? ' activo' : ''}`,
          onclick: () => { p.setParams({ missionMode: 'orbit' }); pintar(); }
        }, '🛰 Órbita LEO + Barcaza'),
        h('button', {
          type: 'button',
          class: `btn secundario${p.params.missionMode === 'lunar' ? ' activo' : ''}`,
          onclick: () => { p.setParams({ missionMode: 'lunar' }); app.setCameraMode('FULL'); pintar(); }
        }, '🌕 Misión Lunar (Ida y vuelta)'),
        h('button', {
          type: 'button',
          class: `btn secundario${p.params.reusableReturn !== false ? ' activo' : ''}`,
          onclick: () => { p.setParams({ reusableReturn: p.params.reusableReturn === false }); pintar(); }
        }, p.params.reusableReturn !== false ? '♻ Retorno ASDS: SÍ' : '♻ Retorno ASDS: NO'),
        h('button', {
          type: 'button',
          class: `btn secundario${app.manualMode ? ' activo' : ''}`,
          onclick: () => { app.manualMode = !app.manualMode; pintar(); }
        }, app.manualMode ? '🕹 Piloto Manual (W/S/Espacio)' : '🤖 Piloto Automático')
      ),
      h('div', { class: 'acciones', style: { marginTop: '8px' } },
        [1, 2, 5, 10, 20].map((sp) => h('button', {
          type: 'button',
          class: `btn secundario${speedScale === sp ? ' activo' : ''}`,
          style: { padding: '5px 10px' },
          onclick: () => { speedScale = sp; app.setTimeScale(sp); pintar(); }
        }, `${sp}x`))
      )
    );

    const step03 = h('div', { class: 'tarjeta lab-config' },
      h('div', { class: 'lab-seccion-titulo' },
        h('span', { class: 'lab-numero' }, '03'),
        h('div', {}, h('h3', {}, 'Diagnóstico previo e inyección de fallos'), h('p', { class: 'tenue pequeno' }, 'Inyecta anomalías reales en tiempo de vuelo o corrige antes de encender.'))
      ),
      warnings.length
        ? h('div', { class: 'aviso-caja tarjeta', style: { padding: '10px', marginBottom: '10px' } },
            h('strong', {}, icono('alerta', 16), ` ${warnings.length} advertencia(s) activas — el cohete fallará si despegas así:`),
            h('ul', {}, warnings.map((w) => h('li', {}, w.message))),
            h('div', { class: 'acciones' },
              h('button', { type: 'button', class: 'btn secundario', onclick: () => app.matchFuels() }, '⛽ Emparejar combustibles'),
              h('button', { type: 'button', class: 'btn secundario', onclick: () => app.assembly3D?.assembleAllInstant() }, '🔩 Ensamblar 9/9')
            )
          )
        : h('p', { class: 'texto-ok' }, '✓ Vehículo completo y propelentes compatibles.'),
      h('div', { class: 'fault-grid' },
        h('button', { type: 'button', class: 'btn peligro', onclick: () => app.physics.injectFault('shortCircuit') }, '⚡ Cortocircuito 28V'),
        h('button', { type: 'button', class: 'btn peligro', onclick: () => app.physics.injectFault('overpressure') }, '💥 Sobrepresión >65 bar'),
        h('button', { type: 'button', class: 'btn peligro', onclick: () => app.physics.injectFault('overheat') }, '🔥 Fallo térmico tobera'),
        h('button', { type: 'button', class: 'btn peligro', onclick: () => app.physics.injectFault('structural') }, '🔧 Fractura estructural')
      )
    );

    const prevP = app.prediccionPrueba?.esc === app.activeScenarioId ? app.prediccionPrueba : null;
    const step04 = h('div', { class: 'tarjeta lab-config', id: 'mision-prediccion' },
      h('div', { class: 'lab-seccion-titulo' },
        h('span', { class: 'lab-numero' }, '04'),
        h('div', {}, h('h3', {}, 'Predice Max-Q y resultado (STEAM)'), h('p', { class: 'tenue pequeno' }, `Estimación teórica con TWR ${fmt(stats.twr0, 2)} y Δv ${fmt(stats.totalDv, 0)} m/s.`))
      ),
      h('div', { class: 'acciones' },
        h('label', { class: 'opcion-inline' }, h('input', { type: 'radio', name: 'tri-pred-ok', value: 'si', checked: prevP?.aprueba === 'si', onchange: guardarPrediccion }), ' Aprobará la misión'),
        h('label', { class: 'opcion-inline' }, h('input', { type: 'radio', name: 'tri-pred-ok', value: 'no', checked: prevP?.aprueba === 'no', onchange: guardarPrediccion }), ' Ocurrirá fallo RUD')
      ),
      h('label', { class: 'campo-cond' },
        h('span', { class: 'cond-nombre' }, 'Max-Q esperado (kPa)'),
        h('input', { id: 'tri-pred-maxq', type: 'number', min: 1, max: 120, step: 0.5, value: prevP?.maxQKpa ?? '', placeholder: `ej. ${fmt(stats.maxQEstKpa, 1)}`, onchange: guardarPrediccion }),
        h('span', { class: 'tenue' }, 'kPa')
      ),
      h('div', { class: 'lab-resumen', id: 'tri-live-tel' },
        h('div', {}, h('span', {}, 'Altitud S1 / S2'), h('strong', {}, `${fmt(p.s1.altitude / 1000, 1)} / ${fmt(p.s2.altitude / 1000, 1)} km`)),
        h('div', {}, h('span', {}, 'Presión Q / Tobera'), h('strong', {}, `${fmt((p.telemetry?.dynamicPressureQ || 0) / 1000, 1)} kPa · ${Math.round(p.s1.wallK)} K`)),
        h('div', {}, h('span', {}, 'Apogeo / Perigeo'), h('strong', {}, `${Math.round(p.s2.apoapsis)} / ${Math.round(p.s2.periapsis)} km`))
      )
    );

    const launchBar = h('div', { class: 'tarjeta lab-ejecutar' },
      h('button', {
        type: 'button',
        class: 'btn primario grande',
        id: 'tri-btn-launch',
        onclick: () => {
          guardarPrediccion();
          if (p.isRunning) app.pauseFlight();
          else app.startFlight({ timeScale: speedScale, manual: app.manualMode });
          pintar();
        }
      }, p.isRunning ? '⏸ Pausar simulación' : p.started ? '▶ Reanudar vuelo' : '🚀 Lanzar Misión'),
      h('button', {
        type: 'button',
        class: 'btn secundario',
        disabled: !p.started || p.isSeparated,
        onclick: () => { app.separateStage(); pintar(); }
      }, '⚡ Separar etapa (Espacio)'),
      h('button', {
        type: 'button',
        class: 'btn secundario',
        onclick: () => { app.stopAndReset(); pintar(); }
      }, '↻ Reiniciar en pad'),
      p.manualMode ? h('button', {
        type: 'button',
        class: 'btn secundario',
        onclick: () => app.deployLegsManual()
      }, `🦵 Patas (G)`) : null,
      h('button', { type: 'button', class: 'btn secundario', onclick: () => { location.hash = '#/estres'; } }, '📐 Ver Estrés'),
      h('button', { type: 'button', class: 'btn secundario', onclick: () => { location.hash = '#/resultados'; } }, '📊 Ver Resultados')
    );

    limpiar(cont).append(
      h('div', { class: 'laboratorio-cabecera' },
        h('div', {}, h('h2', {}, 'Laboratorio de Pruebas y Vuelo'), h('p', { class: 'tenue' }, 'Configura escenario, observa el HUD orbital en vivo y registra resultados.')),
        h('span', { class: 'lab-indicador' }, `Δv ${Math.round(stats.totalDv)} m/s`)
      ),
      step01,
      step02,
      step03,
      step04,
      launchBar
    );
  }

  return {
    async mount() {
      app.mostrarEscena(true, 'pruebas');
      cont = h('section', { class: 'pantalla compacta laboratorio-pruebas' });
      limpiar(app.panel).append(cont);
      actualizarControlesEscena();
      app.applyConfigTo3D();
      app._onUIUpdate = (ev) => {
        if (ev === 'tick') actualizarBotonesEstado();
        else if (ev === 'flight' || ev === 'all' || ev === 'fuels') {
          pintar();
          actualizarBotonesEstado();
        }
      };
      pintar();
      actualizarBotonesEstado();
    },
    unmount() {
      app._onUIUpdate = null;
      ajustarAbierto = false;
      if (hudBox) hudBox.hidden = true;
      ['btn-hud', 'btn-ajustes-piloto', 'btn-pausa', 'btn-clima', 'btn-sonido'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.hidden = true;
      });
      const est = document.getElementById('estado-mision');
      if (est) est.setAttribute('hidden', '');
    }
  };
}
