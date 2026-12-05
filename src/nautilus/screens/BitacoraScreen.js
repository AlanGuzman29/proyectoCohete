// Bitácora técnica y de aprendizaje + Kanban Equipo 9 + exportación de evidencia.
import { h, limpiar } from '../dom.js';
import { construirExportacionBitacora } from '../BitacoraAprendizaje.js';

function descargarJson(nombre, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BitacoraScreen(app) {
  let cont = null;
  let confirmClear = false;

  function pintar() {
    if (!cont) return;
    const entradas = app.obtenerBitacora();
    const tasks = app.datos?.tasks?.tasks || [];
    const autores = app.datos?.manifest?.autores || [];
    const inputNota = h('textarea', {
      rows: 2,
      maxlength: 280,
      class: 'st-texto',
      placeholder: 'Registra aquí una observación de prueba, cálculo Δv o ajuste en taller (máx. 280 caracteres)...'
    });

    limpiar(cont).append(...[
      h('h2', {}, 'Bitácora de Ingeniería y Equipo 9'),
      h('p', { class: 'tenue' }, 'Historial automático de misiones, anotaciones del estudiante, tablero Kanban de tareas y acceso al PDF de 100 páginas.'),
      h('div', { class: 'tarjeta' },
        h('h4', {}, 'Nueva nota de bitácora'),
        inputNota,
        h('div', { class: 'acciones', style: { marginTop: '8px' } },
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              if (!inputNota.value.trim()) {
                app.aviso('Escribe una nota antes de guardar.', 'warn');
                return;
              }
              app.registrarBitacora('nota-usuario', inputNota.value.trim());
              app.aviso('Nota guardada en bitácora.', 'ok');
              pintar();
            }
          }, 'Guardar nota'),
          h('button', {
            type: 'button',
            class: 'btn secundario',
            onclick: () => descargarJson('bitacora-equipo9.json', construirExportacionBitacora({
              manifest: app.datos?.manifest,
              entradas,
              tasks,
              progreso: app.progress?.state
            }))
          }, '⬇ Exportar bitácora y evidencia JSON'),
          h('a', {
            class: 'btn secundario',
            href: './Bitacora_Equipo9_Cohete_Orbital_100_Paginas.pdf',
            target: '_blank',
            rel: 'noopener'
          }, '📄 Abrir Bitácora PDF (100 pág.)')
        )
      ),
      h('div', { class: 'tarjeta' },
        h('h4', {}, `Registro de eventos (${entradas.length})`),
        !entradas.length
          ? h('p', { class: 'tenue' }, 'Sin eventos todavía. Ensambla, completa fases STEAM o lanza un vuelo para poblar la bitácora.')
          : h('ul', { class: 'checks' }, entradas.slice(-25).reverse().map((e) => {
            const fecha = new Date(e.fecha);
            const horaStr = Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
            return h('li', { class: e.tipo === 'fallo-rud' ? 'no' : 'ok' },
              h('span', { class: 'marca' }, e.tipo === 'fallo-rud' ? '!' : '✓'),
              h('div', {},
                h('strong', {}, `[${e.tipo}] ${e.resumen}`),
                h('div', { class: 'tenue pequeno' }, horaStr)
              )
            );
          })),
        entradas.length ? h('button', {
          type: 'button',
          class: 'btn secundario',
          style: { marginTop: '10px' },
          onclick: () => {
            if (!confirmClear) { confirmClear = true; pintar(); return; }
            confirmClear = false;
            app.limpiarBitacora();
            app.aviso('Registros de bitácora borrados.');
            pintar();
          }
        }, confirmClear ? 'Confirmar borrado' : 'Limpiar registros locales') : null
      ),
      h('div', { class: 'tarjeta' },
        h('h4', {}, 'Project Managers y Equipo 9'),
        h('ul', {}, autores.map((a) => h('li', {}, h('strong', {}, a.nombre), ` · ${a.rol}`)))
      ),
      h('div', { class: 'tarjeta' },
        h('h4', {}, 'Tablero Kanban · Tareas del Proyecto'),
        h('div', { class: 'tabla-scroll' },
          h('table', { class: 'tabla-expediciones' },
            h('thead', {}, h('tr', {}, ['Prioridad', 'Tarea', 'Responsable', 'Estado'].map((c) => h('th', {}, c)))),
            h('tbody', {}, tasks.map((t) => h('tr', {},
              h('td', {}, t.priority),
              h('td', {}, t.task),
              h('td', {}, t.owner),
              h('td', {}, t.status)
            )))
          )
        )
      )
    ].filter(Boolean));
  }

  return {
    async mount() {
      app.mostrarEscena(false);
      cont = h('section', { class: 'pantalla' });
      limpiar(app.panel).append(cont);
      pintar();
    },
    unmount() { cont = null; }
  };
}
