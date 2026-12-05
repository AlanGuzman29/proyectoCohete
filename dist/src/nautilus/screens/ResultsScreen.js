// Resultados del vuelo, comparación STEAM, gráficas Canvas 2D (4 cuadrantes) e historial de expediciones.
import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import { TelemetryChartRenderer } from '../../ui/telemetryCharts.js';
import { evaluarPrediccionCohete } from '../SteamCycle.js';
import { estadisticasExpediciones } from '../ExpedicionLog.js';

function descargarJson(nombre, obj) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ResultsScreen(app) {
  let activeChart = 'ALL';

  function tarjetaHistorial(confirmandoRef) {
    const caja = h('div', { class: 'tarjeta', id: 'historial-expediciones' });
    const pintarHist = () => {
      const lista = app.obtenerExpediciones();
      const st = estadisticasExpediciones(lista);
      limpiar(caja).append(...[
        h('h4', {}, 'Historial de vuelos espaciales'),
        !lista.length ? h('p', { class: 'tenue' }, 'Todavía no hay vuelos completados. Lanza una misión en Pruebas para registrar tu historial.') : null,
        lista.length ? h('p', { class: 'pequeno' }, `${st.total} misión(es) · ${st.exitosas} exitosa(s) · altitud pico ${fmt(st.altitudMaxKm, 1)} km · Max-Q máx. ${fmt(st.maxQKpa, 1)} kPa`) : null,
        lista.length ? h('div', { class: 'tabla-scroll' },
          h('table', { class: 'tabla-expediciones' },
            h('thead', {}, h('tr', {}, ['Fecha', 'Escenario', 'Resultado', 'Duración', 'Alt. máx.', 'Max-Q'].map((c) => h('th', {}, c)))),
            h('tbody', {}, lista.slice(-10).reverse().map((e) => {
              const f = new Date(e.fecha);
              return h('tr', {},
                h('td', {}, Number.isNaN(f.getTime()) ? '—' : f.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })),
                h('td', {}, e.escenario),
                h('td', {}, e.aprobado ? '✓ Aprobado' : '✖ Fallo'),
                h('td', {}, `${fmt(e.duracionS, 1)} s`),
                h('td', {}, `${fmt(e.altitudMaxKm, 1)} km`),
                h('td', {}, `${fmt(e.maxQKpa, 1)} kPa`)
              );
            }))
          )
        ) : null,
        lista.length ? h('button', {
          type: 'button',
          class: 'btn secundario',
          onclick: () => {
            if (!confirmandoRef.v) {
              confirmandoRef.v = true;
              pintarHist();
              return;
            }
            confirmandoRef.v = false;
            app.limpiarExpediciones();
            app.aviso('Historial de vuelos borrado.');
            pintarHist();
          }
        }, confirmandoRef.v ? 'Confirmar borrado' : 'Borrar historial') : null
      ].filter(Boolean));
    };
    pintarHist();
    return caja;
  }

  return {
    async mount() {
      app.mostrarEscena(false);
      const r = app.resultado;
      const cont = h('section', { class: 'pantalla' });
      limpiar(app.panel).append(cont);
      const confirmRef = { v: false };

      if (!r) {
        const livePts = app.chartPoints || [];
        const liveCanvas = livePts.length ? h('canvas', { class: 'grafica-quad', 'aria-label': 'Gráficas de telemetría en curso' }) : null;
        cont.append(...[
          h('h2', {}, 'Resultados y Telemetría Canvas 2D'),
          h('p', { class: 'tenue' }, livePts.length
            ? `Vuelo en progreso (${livePts.length} muestras registradas). Termina o completa la misión para el dictamen final.`
            : 'Todavía no hay una misión ejecutada en esta sesión. Lanza un vuelo en Pruebas para generar gráficas e informe.'),
          liveCanvas ? h('div', { class: 'tarjeta' }, h('h4', {}, 'Telemetría en curso'), liveCanvas) : null,
          h('div', { class: 'acciones' },
            h('a', { class: 'btn primario', href: '#/pruebas' }, '🚀 Ir a Pruebas y simulación'),
            h('a', { class: 'btn secundario', href: '#/ensamblaje' }, '🔧 Abrir Ensamblaje')
          ),
          tarjetaHistorial(confirmRef)
        ].filter(Boolean));
        if (liveCanvas) {
          const rdr = new TelemetryChartRenderer(liveCanvas);
          for (const pt of livePts) rdr.addPoint(pt);
          requestAnimationFrame(() => { rdr.resizeCanvas(); rdr.setActiveChart('ALL'); rdr.render(); });
        }
        return;
      }

      const s = r.resumen;
      const evalPred = r.prediccion ? evaluarPrediccionCohete(r.prediccion, r.result, s) : null;
      const canvasEl = h('canvas', { class: 'grafica-quad', 'aria-label': 'Gráficas de altitud, velocidad, aceleración y combustible' });

      const tabsChart = h('div', { class: 'tabs' },
        [['ALL', 'Todo (4 Cuadrantes)'], ['ALTITUDE', 'Altitud'], ['VELOCITY', 'Velocidad'], ['ACCEL', 'Aceleración'], ['FUEL', 'Combustible']].map(([k, txt]) => h('button', {
          type: 'button',
          class: `tab${activeChart === k ? ' activo' : ''}`,
          onclick: (e) => {
            activeChart = k;
            tabsChart.querySelectorAll('.tab').forEach((b) => b.classList.remove('activo'));
            e.currentTarget.classList.add('activo');
            renderer.setActiveChart(k);
          }
        }, txt))
      );

      cont.append(...[
        h('h2', {}, 'Resultados de Misión'),
        h('p', { class: 'tenue' }, `${r.escenario?.titulo || 'Ensayo orbital'} · Análisis post-vuelo y gráficas en tiempo real (RNF-07).`),
        h('div', { class: `veredicto ${r.aprobado ? 'aprobado' : 'fallo'}` },
          icono(r.aprobado ? 'ok' : 'alerta', 34),
          h('div', {},
            h('small', { class: 'tenue' }, 'DICTAMEN DE MISIÓN'),
            h('h3', {}, r.aprobado ? 'Misión Aprobada' : 'Fallo Crítico / RUD'),
            h('p', {}, s.message || (r.aprobado ? 'Vehículo orbital y recuperación validados.' : 'Revisa compatibilidad, Max-Q y combustible.'))
          )
        ),
        h('div', { class: 'tiles' },
          h('div', { class: 'tile' }, icono('rocket', 20), h('span', { class: 'tenue' }, 'Altitud Máxima'), h('strong', {}, `${fmt(s.altitudMaxKm, 1)} km`)),
          h('div', { class: 'tile' }, icono('presion', 20), h('span', { class: 'tenue' }, 'Max-Q Pico'), h('strong', {}, `${fmt(s.maxQKpa, 1)} kPa`)),
          h('div', { class: 'tile' }, icono('termometro', 20), h('span', { class: 'tenue' }, 'Temp. Máx. Tobera'), h('strong', {}, `${Math.round(s.wallMaxK || 293)} K`)),
          h('div', { class: 'tile' }, icono('velocidad', 20), h('span', { class: 'tenue' }, 'Contacto Barcaza / Duración'), h('strong', {}, `${fmt(s.velTouchdownMs, 2)} m/s · ${fmt(s.duracionS, 1)} s`))
        ),
        h('div', { class: 'tarjeta' },
          h('h4', {}, 'Criterios de verificación'),
          h('ul', { class: 'checks' },
            r.checks.map((c) => h('li', { class: c.ok ? 'ok' : 'no' },
              h('span', { class: 'marca' }, c.ok ? '✓' : '✗'),
              h('div', {}, h('strong', {}, c.texto), h('div', { class: 'tenue pequeno' }, c.detalle))
            ))
          )
        ),
        evalPred ? h('div', { class: 'tarjeta steam-resultados' },
          h('h4', {}, 'Comparación con tu predicción STEAM'),
          evalPred.lineas.map((l) => h('p', { class: 'pequeno' }, l))
        ) : null,
        h('div', { class: 'tarjeta' },
          h('h4', {}, 'Gráficas de Telemetría Canvas 2D (S1 vs Etapa Orbital)'),
          tabsChart,
          canvasEl
        ),
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => descargarJson('telemetria-aether.json', { schema: 'data/telemetry.schema.json', samples: app.samples })
          }, '⬇ Exportar telemetría JSON'),
          h('button', { type: 'button', class: 'btn secundario', onclick: () => { location.hash = '#/estres'; } }, '📐 Analizar en Estrés 3D'),
          h('button', { type: 'button', class: 'btn secundario', onclick: () => { location.hash = '#/pruebas'; } }, '↻ Repetir ensayo')
        ),
        tarjetaHistorial(confirmRef)
      ].filter(Boolean));

      const renderer = new TelemetryChartRenderer(canvasEl);
      for (const pt of r.series || []) renderer.addPoint(pt);
      requestAnimationFrame(() => {
        renderer.resizeCanvas();
        renderer.setActiveChart(activeChart);
        renderer.render();
      });
    },
    unmount() {}
  };
}
