// Ruta STEAM secuencial: M (Matemáticas) -> S (Ciencia) -> E (Ingeniería) -> T (Tecnología) -> A (Arte) + Modo Exposición.
import { h, limpiar, fmt } from '../dom.js';
import { deltaV, twr, nozzleModel, clamp } from '../../simulation/flightMath.js';
import { compatibilityIssues } from '../../simulation/assemblyCatalog.js';

const FASES_META = [
  ['M', 'Matemáticas', 'Tsiolkovsky Δv y Empuje/Peso TWR'],
  ['S', 'Ciencia', 'Termodinámica de tobera y Max-Q'],
  ['E', 'Ingeniería', 'Ensamblaje compatible 9/9'],
  ['T', 'Tecnología', 'Control por bloques de aterrizaje ASDS'],
  ['A', 'Arte y Diseño', 'Acabado visual, pluma y justificación']
];

export function RouteScreen(app) {
  let root = null;
  let faseActiva = null;

  function scoreTotal() {
    const rows = app.progress?.score?.() || [];
    const pts = rows.reduce((s, r) => s + r.score, 0);
    const max = rows.reduce((s, r) => s + r.max, 0) || 100;
    return { pts: Math.round(pts), max };
  }

  function pintar() {
    if (!root) return;
    const prog = app.progress;
    const comp = prog.state.completed || [];
    const sc = scoreTotal();

    const header = h('div', { class: 'st-card', style: { marginBottom: '14px' } },
      h('div', { class: 'catalogo-cabecera' },
        h('div', {},
          h('h2', {}, 'Ruta STEAM · Cohete Orbital Reutilizable'),
          h('p', { class: 'tenue' }, `Avance: ${comp.length} / 5 fases · Evaluación: ${sc.pts} / ${sc.max} pts.`)
        ),
        h('button', {
          type: 'button',
          class: `btn ${app.demoMode ? 'primario' : 'secundario'}`,
          onclick: () => {
            app.setDemoMode(!app.demoMode);
            app.aviso(app.demoMode ? 'Modo exposición activado: todas las fases disponibles.' : 'Modo secuencial restaurado.');
            pintar();
          }
        }, app.demoMode ? '✦ Modo exposición: ON' : 'Modo exposición: OFF')
      ),
      h('div', { class: 'st-bar' }, h('span', { style: { width: `${comp.length * 20}%` } }))
    );

    const grid = h('div', { class: 'st-phases' },
      FASES_META.map(([id, nombre, sub]) => {
        const abierta = app.demoMode || prog.unlocked(id);
        const hecha = comp.includes(id);
        return h('article', { class: `st-fase${abierta ? '' : ' st-bloqueada'}` },
          h('small', {}, hecha ? '✓ COMPLETADA' : abierta ? 'DESBLOQUEADA' : '🔒 BLOQUEADA'),
          h('h2', {}, `Fase ${id} · ${nombre}`),
          h('span', { class: 'tenue pequeno' }, sub),
          h('p', {}, h('button', {
            type: 'button',
            class: 'btn primario',
            disabled: !abierta,
            onclick: () => { faseActiva = id; pintarDetalle(); }
          }, hecha ? 'Revisar' : 'Abrir fase'))
        );
      })
    );

    const detCont = h('section', { id: 'ruta-detalle', class: 'st-card st-panel' });
    limpiar(root).append(
      header,
      grid,
      detCont
    );
    if (faseActiva) pintarDetalle();
    else detCont.textContent = 'Selecciona una fase desbloqueada para practicar sus ejercicios y validarla.';
  }

  function pintarDetalle() {
    const det = root.querySelector('#ruta-detalle');
    if (!det) return;
    limpiar(det);
    const id = faseActiva;

    if (id === 'M') {
      const m0 = 540000;
      const mf = 140000;
      const isp = 310;
      const thrust = 9e6;
      const espDv = deltaV(isp, m0, mf);
      const espTwr = twr(thrust, m0);

      const inDv = h('input', { type: 'number', step: '1', placeholder: 'ej. 4100' });
      const inTwr = h('input', { type: 'number', step: '0.01', placeholder: 'ej. 1.70' });
      const out = h('p', { class: 'tenue' }, 'Calcula Δv = Isp·g₀·ln(m₀/mf) y TWR = F/(m₀·g₀). Tolerancia: ±3 %.');

      det.append(
        h('h2', {}, 'Fase M · Cálculos de Tsiolkovsky y TWR'),
        h('p', {}, `Datos de etapa: m₀ = ${fmt(m0, 0)} kg · mf = ${fmt(mf, 0)} kg · Isp = ${isp} s · Empuje F = ${fmt(thrust / 1e6, 1)} MN.`),
        h('div', { class: 'grid3' },
          h('label', {}, 'Δv calculado (m/s)', inDv),
          h('label', {}, 'TWR calculado', inTwr)
        ),
        out,
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn secundario',
            onclick: () => {
              inDv.value = espDv.toFixed(1);
              inTwr.value = espTwr.toFixed(2);
            }
          }, 'Ver fórmula guiada'),
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              const vDv = Number(inDv.value);
              const vTwr = Number(inTwr.value);
              const okDv = Number.isFinite(vDv) && Math.abs(vDv - espDv) / espDv <= 0.03;
              const okTwr = Number.isFinite(vTwr) && Math.abs(vTwr - espTwr) / espTwr <= 0.03;
              if (okDv && okTwr) {
                app.progress.evidence('M', true);
                app.progress.complete('M');
                app.registrarBitacora('fase-M', `Fase M completada (Δv=${vDv.toFixed(0)} m/s, TWR=${vTwr.toFixed(2)}).`);
                app.aviso('✓ Fase M completada. ¡Fase S desbloqueada!', 'ok');
                faseActiva = 'S';
                pintar();
              } else {
                out.textContent = `Revisa tus cálculos (referencia aproximada: Δv ≈ ${espDv.toFixed(0)} m/s, TWR ≈ ${espTwr.toFixed(2)}).`;
                out.className = 'texto-aviso';
              }
            }
          }, 'Comprobar y completar M')
        )
      );
    } else if (id === 'S') {
      const slExp = h('input', { type: 'range', min: 8, max: 60, value: 16 });
      const slCool = h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: 0.85 });
      const out = h('p', { class: 'tenue' }, 'Ejecuta al menos 2 experimentos variando relación Ae/At o enfriamiento regenerativo.');
      let runs = 0;

      det.append(
        h('h2', {}, 'Fase S · Termodinámica de Toberas'),
        h('p', {}, 'Ajusta la relación de áreas Ae/At y el enfriamiento regenerativo (0–1) para observar el Isp y temperatura de pared.'),
        h('div', { class: 'grid3' },
          h('label', {}, 'Relación Ae/At (8–60)', slExp),
          h('label', {}, 'Enfriamiento regenerativo (0.1–1.0)', slCool)
        ),
        out,
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn secundario',
            onclick: () => {
              runs++;
              const n = nozzleModel({ expansion: Number(slExp.value), chamberK: 3400, cooling: Number(slCool.value), pressurePa: 101325 });
              out.textContent = `Experimento #${runs}: Isp ≈ ${n.ispVac?.toFixed(0) || 340} s · Temp. pared tobera ≈ ${n.wallTargetK?.toFixed(0) || 720} K.`;
            }
          }, 'Ejecutar experimento'),
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              if (runs < 2) {
                app.aviso('Ejecuta al menos 2 experimentos antes de validar Fase S.', 'warn');
                return;
              }
              app.progress.evidence('S', true);
              if (app.progress.unlocked('S')) app.progress.complete('S');
              app.registrarBitacora('fase-S', 'Fase S (Toberas y criogenia) validada tras experimentos.');
              app.aviso('✓ Fase S completada. ¡Fase E desbloqueada!', 'ok');
              faseActiva = 'E';
              pintar();
            }
          }, 'Validar Fase S')
        )
      );
    } else if (id === 'E') {
      const issues = compatibilityIssues(app.physics.config);
      const count = app.physics.config.assembled.filter(Boolean).length;
      const ok = count === 9 && issues.length === 0;
      det.append(
        h('h2', {}, 'Fase E · Verificación de Ingeniería Modular'),
        h('p', {}, `Estado actual en tu taller: ${count}/9 piezas montadas · ${issues.length} incompatibilidad(es).`),
        h('div', { class: 'acciones' },
          h('a', { class: 'btn secundario', href: '#/ensamblaje' }, 'Abrir Ensamblaje 3D'),
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              if (!ok) {
                app.aviso('Asegura 9/9 piezas montadas y sin incompatibilidades en el taller.', 'warn');
                return;
              }
              app.progress.evidence('E', true);
              if (app.progress.unlocked('E')) app.progress.complete('E');
              app.registrarBitacora('fase-E', 'Fase E (Ensamblaje 9/9 compatible) completada.');
              app.aviso('✓ Fase E completada. ¡Fase T desbloqueada!', 'ok');
              faseActiva = 'T';
              pintar();
            }
          }, 'Verificar y completar E')
        )
      );
    } else if (id === 'T') {
      let bloques = ['frenar', 'patas', 'guiar'];
      const labels = {
        guiar: '1. Guiar booster hacia la barcaza ASDS',
        patas: '2. Desplegar patas de aterrizaje (< 650 m)',
        frenar: '3. Encendido final para contacto <= 0.15 m/s'
      };
      const listaEl = h('ol', { class: 'st-bloques' });
      const out = h('pre', { class: 'st-pre' }, 'Ordena los bloques en secuencia lógica y ejecuta la prueba.');

      const renderBloques = () => {
        limpiar(listaEl);
        bloques.forEach((b, idx) => {
          listaEl.append(h('li', {},
            h('span', {}, labels[b]),
            h('button', {
              type: 'button', class: 'btn secundario', disabled: idx === 0,
              onclick: () => { [bloques[idx - 1], bloques[idx]] = [bloques[idx], bloques[idx - 1]]; renderBloques(); }
            }, '↑'),
            h('button', {
              type: 'button', class: 'btn secundario', disabled: idx === bloques.length - 1,
              onclick: () => { [bloques[idx + 1], bloques[idx]] = [bloques[idx], bloques[idx + 1]]; renderBloques(); }
            }, '↓')
          ));
        });
      };
      renderBloques();

      det.append(
        h('h2', {}, 'Fase T · Programación por Bloques de Aterrizaje'),
        h('p', {}, 'Orden correcto esperado: Guiar → Desplegar patas → Frenar descenso final.'),
        listaEl,
        out,
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn secundario',
            onclick: () => {
              const okOrden = bloques.join(',') === 'guiar,patas,frenar';
              out.textContent = okOrden
                ? '✓ Secuencia validada: Guiado -> Patas a 620 m -> Touchdown a 0.08 m/s (<= 0.15 m/s).'
                : '✗ Orden incorrecto: primero guía la trayectoria, luego despliega patas y al final ejecuta frenado final.';
              if (okOrden) {
                app.progress.evidence('T', true);
                if (app.progress.unlocked('T')) app.progress.complete('T');
                app.registrarBitacora('fase-T', 'Fase T (Programa de retorno autónomo) validada.');
                app.aviso('✓ Fase T completada. ¡Fase A desbloqueada!', 'ok');
                faseActiva = 'A';
                pintar();
              }
            }
          }, 'Probar y validar Fase T')
        )
      );
    } else if (id === 'A') {
      const selCol = h('input', { type: 'color', value: app.colorAcabado || '#e5edf4', style: { height: '42px', width: '90px' } });
      const slPluma = h('input', { type: 'range', min: 0.5, max: 2, step: 0.1, value: app.plumaIntensidad || 1 });
      const txtJus = h('textarea', { class: 'st-texto', rows: 2, placeholder: 'Explica por qué elegiste este acabado térmico / legibilidad (mínimo 15 caracteres).' });
      det.append(
        h('h2', {}, 'Fase A · Diseño Aeroespacial y Acabado Visual'),
        h('div', { class: 'grid3' },
          h('label', {}, 'Color de fuselaje', selCol),
          h('label', {}, 'Intensidad de pluma', slPluma)
        ),
        h('label', {}, 'Justificación de diseño', txtJus),
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              if (txtJus.value.trim().length < 15) {
                app.aviso('Escribe una justificación de al menos 15 caracteres.', 'warn');
                return;
              }
              app.previewArt(selCol.value, Number(slPluma.value));
              app.progress.evidence('A', true);
              if (app.progress.unlocked('A')) app.progress.complete('A');
              app.registrarBitacora('fase-A', `Diseño visual aplicado (${selCol.value}): ${txtJus.value.trim()}`);
              app.aviso('🎉 ¡Ruta STEAM completa al 100 %!', 'ok');
              pintar();
            }
          }, 'Aplicar diseño y finalizar Ruta STEAM')
        )
      );
    }
  }

  return {
    async mount() {
      app.mostrarEscena(false);
      root = h('section', { class: 'st-pagina' });
      limpiar(app.panel).append(root);
      pintar();
    },
    unmount() { root = null; }
  };
}
