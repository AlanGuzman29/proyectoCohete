// Configuración general del simulador AETHER: entorno, gravedad, clima, idioma y exportaciones.
import { h, limpiar } from '../dom.js';
import { estadisticasExpediciones } from '../ExpedicionLog.js';

const GRAVEDADES = [
  ['9.81', '9.81 m/s² (Tierra estándar)'],
  ['9.78', '9.78 m/s² (Ecuador / Cabo Cañaveral)'],
  ['1.62', '1.62 m/s² (Superficie Lunar)'],
  ['3.71', '3.71 m/s² (Marte)']
];

const CLIMAS = [
  ['despejado', 'Despejado · lanzamiento nominal'],
  ['nublado', 'Nublado · atenuación solar'],
  ['nocturno', 'Nocturno · cielo orbital oscuro']
];

export function SettingsScreen(app) {
  let borrador = null;
  let confirmReset = false;

  const sel = (opts, val, onChange) => h('select', { onchange: (e) => onChange(e.target.value) },
    opts.map(([v, txt]) => h('option', { value: v, selected: String(v) === String(val) }, txt))
  );

  return {
    async mount() {
      app.mostrarEscena(false);
      borrador = { ...app.settings };
      const exp = estadisticasExpediciones(app.obtenerExpediciones());
      const cont = h('section', { class: 'pantalla' },
        h('h2', {}, 'Configuración del Simulador AETHER'),
        h('p', { class: 'tenue' }, 'Ajusta parámetros ambientales, visualización HUD y respaldos locales sin conexión.'),
        h('div', { class: 'grid3' },
          h('div', { class: 'tarjeta' },
            h('h4', {}, 'Entorno físico'),
            h('label', {}, 'Gravedad del cuerpo celeste', sel(GRAVEDADES, borrador.gravity, (v) => { borrador.gravity = Number(v); })),
            h('label', {}, 'Densidad atmosférica (escala)', h('input', {
              type: 'number', min: 0, max: 2, step: 0.1, value: borrador.atmosphereDensity ?? 1,
              onchange: (e) => { borrador.atmosphereDensity = Number(e.target.value); }
            })),
            h('label', {}, 'Viento lateral (m/s)', h('input', {
              type: 'number', min: 0, max: 50, step: 1, value: borrador.windSpeed ?? 6,
              onchange: (e) => { borrador.windSpeed = Number(e.target.value); }
            }))
          ),
          h('div', { class: 'tarjeta' },
            h('h4', {}, 'Visualización e idioma'),
            h('label', {}, 'Iluminación / clima', sel(CLIMAS, borrador.clima, (v) => { borrador.clima = v; })),
            h('label', {}, 'Idioma / Language', sel([['es', 'Español'], ['en', 'English']], app.getLanguageCode(), (v) => { app.setLanguageCode(v); })),
            h('label', { class: 'toggle' },
              h('span', {}, 'Mostrar HUD aeroespacial 2D'),
              h('input', { type: 'checkbox', checked: borrador.mostrarDatos !== false, onchange: (e) => { borrador.mostrarDatos = e.target.checked; } })
            )
          ),
          h('div', { class: 'tarjeta' },
            h('h4', {}, 'Estado y registros locales'),
            h('p', { class: 'tenue' }, `Vuelos registrados: ${exp.total} (${exp.exitosas} exitosos). Altitud máx.: ${exp.altitudMaxKm.toFixed(1)} km.`),
            h('button', {
              type: 'button',
              class: 'btn secundario',
              onclick: () => {
                if (!confirmReset) { confirmReset = true; app.aviso('Pulsa de nuevo para borrar historial y reiniciar ajustes.', 'warn'); return; }
                confirmReset = false;
                app.limpiarExpediciones();
                app.guardarAjustes(null);
                app.aviso('Ajustes e historial restablecidos.', 'ok');
                this.mount();
              }
            }, 'Restablecer datos locales')
          )
        ),
        h('div', { class: 'acciones' },
          h('button', {
            type: 'button',
            class: 'btn primario',
            onclick: () => {
              app.guardarAjustes(borrador);
              app.aviso('Configuración aplicada al simulador 3D.', 'ok');
            }
          }, 'Guardar configuración'),
          h('button', {
            type: 'button',
            class: 'btn secundario',
            onclick: () => { app.guardarAjustes(null); app.aviso('Valores por defecto restaurados.'); this.mount(); }
          }, 'Valores por defecto')
        )
      );
      limpiar(app.panel).append(cont);
    },
    unmount() {}
  };
}
