// Estrés estructural 3D y trazado SVG longitudinal de las 9 secciones del cohete.
import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import {
  SECCIONES_COHETE,
  calcularEstresCohete,
  crearDatosTrazadoCoheteSvg
} from '../StressSvgTrace.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, text = null) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (text !== null) n.textContent = String(text);
  return n;
}

function renderTrazadoSvg(razones, altKm) {
  const data = crearDatosTrazadoCoheteSvg(razones);
  const svg = svgEl('svg', {
    viewBox: `0 0 ${data.width} ${data.height}`,
    class: 'stress-svg',
    role: 'img',
    'aria-label': `Mapa longitudinal de estrés del cohete a ${altKm} km de altitud`
  });
  svg.append(svgEl('title', {}, `Esfuerzo estructural por sección a ${altKm} km`));
  svg.append(svgEl('text', { x: 48, y: 20, class: 'stress-svg-label' }, 'BASE · MOTORES S1'));
  svg.append(svgEl('text', { x: 690, y: 20, 'text-anchor': 'end', class: 'stress-svg-label' }, 'PUNTA · CÁPSULA LES'));

  // Contorno del cohete horizontal (motores a la izquierda, ojiva a la derecha)
  svg.append(svgEl('polygon', {
    points: '26,76 48,66 48,144 26,134',
    fill: '#1b354b',
    stroke: '#8ca3bd',
    'stroke-width': 1.5
  }));
  const defs = svgEl('defs');
  const clip = svgEl('clipPath', { id: 'rocketStressClip' });
  clip.append(svgEl('path', { d: 'M 48 64 L 620 64 L 688 96 L 688 114 L 620 146 L 48 146 Z' }));
  defs.append(clip);
  svg.append(defs);

  svg.append(svgEl('path', {
    d: 'M 48 64 L 620 64 L 688 96 L 688 114 L 620 146 L 48 146 Z',
    fill: '#12273a',
    stroke: '#90abc6',
    'stroke-width': 2
  }));

  const grupo = svgEl('g', { 'clip-path': 'url(#rocketStressClip)' });
  for (const seg of data.segmentos) {
    const rect = svgEl('rect', {
      x: seg.x,
      y: 64,
      width: seg.width,
      height: 82,
      fill: seg.color,
      stroke: '#ffffff',
      'stroke-opacity': 0.32,
      'stroke-width': 0.8
    });
    rect.append(svgEl('title', {}, `${seg.label}: ${(seg.ratio * 100).toFixed(1)} % del límite`));
    grupo.append(rect);

    svg.append(svgEl('text', {
      x: seg.x + seg.width / 2,
      y: 166,
      'text-anchor': 'middle',
      class: 'stress-svg-label'
    }, `#${seg.index}`));
  }
  svg.append(grupo);

  // Eje central + lectura máxima
  svg.append(svgEl('path', { d: 'M 48 105 H 688', stroke: '#ffffff', 'stroke-opacity': 0.45, 'stroke-dasharray': '5 5' }));
  svg.append(svgEl('text', { x: 48, y: 192, class: 'stress-svg-label' }, '0 %'));
  svg.append(svgEl('text', { x: 690, y: 192, 'text-anchor': 'end', class: 'stress-svg-label' }, `Pico estructural: ${(data.maxRatio * 100).toFixed(1)} %`));
  return svg;
}

export function StressScreen(app) {
  let cont = null;
  let altKm = 12;
  let mach = 1.6;
  let pressureBar = 28;

  return {
    async mount() {
      app.pauseFlight();
      app.mostrarEscena(true, 'taller');
      app.flightModel?.resetPositions?.();
      app.setCameraMode('FULL');
      const r = app.resultado;
      if (r) {
        altKm = Math.max(0, Math.min(80, Math.round(r.resumen?.altitudMaxKm ? Math.min(25, r.resumen.altitudMaxKm) : 12)));
      }
      cont = h('section', { class: 'pantalla compacta' });
      limpiar(app.panel).append(cont);

      const info = h('div', { class: 'tarjeta' });
      const trace = h('div', { class: 'tarjeta stress-svg-card', role: 'img', 'aria-label': 'Trazado SVG longitudinal de estrés del cohete' });
      const msg = h('div', { class: 'mensaje-est' });
      const tabla = h('div', { class: 'tarjeta' });

      const sliderAlt = h('input', {
        type: 'range', min: 0, max: 80, step: 1, value: altKm,
        oninput: (e) => { altKm = Number(e.target.value); actualizar(); }
      });
      const sliderMach = h('input', {
        type: 'range', min: 0.3, max: 6.0, step: 0.1, value: mach,
        oninput: (e) => { mach = Number(e.target.value); actualizar(); }
      });
      const sliderPres = h('input', {
        type: 'range', min: 10, max: 75, step: 1, value: pressureBar,
        oninput: (e) => { pressureBar = Number(e.target.value); actualizar(); }
      });

      function actualizar() {
        const res = calcularEstresCohete({
          config: app.physics.config,
          params: app.physics.params,
          altKm,
          mach,
          pressureBar
        });

        app.aplicarMapaEstres(res.razones);
        limpiar(trace).append(renderTrazadoSvg(res.razones, altKm));

        limpiar(info).append(
          h('h4', {}, `Condiciones simuladas: ${altKm} km · Mach ${fmt(mach, 1)} · ${pressureBar} bar`),
          h('label', {}, `Altitud analizada (${altKm} km — zona Max-Q ~11–14 km)`, sliderAlt),
          h('label', {}, `Número de Mach (${fmt(mach, 1)})`, sliderMach),
          h('label', {}, `Presión interna de tanques (${pressureBar} bar)`, sliderPres),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Presión dinámica Q'), h('strong', {}, `${fmt(res.qKpa, 1)} kPa`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Tensión de membrana (tanque)'), h('strong', {}, `${fmt(res.membraneMpa, 0)} MPa`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Razón máxima / límite'), h('strong', {}, `${fmt(res.maxRatio * 100, 0)} %`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Sección crítica'), h('strong', {}, res.criticalSection?.etiqueta || '—')),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Factor de seguridad'), h('strong', {}, fmt(res.safetyFactor, 2))),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Modo dominante'), h('strong', {}, res.modoFalla))
        );

        const falla = res.estado === 'falla';
        const aviso = res.estado === 'aviso';
        limpiar(msg).append(
          icono(falla || aviso ? 'alerta' : 'ok', 28),
          h('div', {},
            h('strong', { class: falla ? 'texto-error' : aviso ? 'texto-aviso' : 'texto-ok' },
              falla ? 'Falla estructural / sobrepresión detectada' : aviso ? 'Margen estructural reducido' : 'Integridad estructural óptima'),
            h('p', { class: 'tenue pequeno' },
              falla ? `La sección ${res.criticalSection?.etiqueta} superó el 100 % de su límite de diseño bajo estas cargas.` :
                aviso ? 'Cerca del umbral de pandeo o fluencia; refuerza familia o reduce presión.' :
                  'Las nueve secciones del vehículo soportan Q y presión criogénica dentro del margen seguro.')
          )
        );

        limpiar(tabla).append(
          h('h4', {}, 'Detalle por sección (#1 a #9)'),
          h('div', { class: 'lista-verificacion' },
            SECCIONES_COHETE.map((s, idx) => {
              const pct = res.razones[idx] * 100;
              return h('div', { class: `fila-stat${pct >= 90 ? ' mal' : ''}` },
                h('span', {}, `${s.etiqueta}`),
                h('strong', {}, `${pct.toFixed(0)} %`)
              );
            })
          )
        );
      }

      cont.append(
        h('h2', {}, 'Estrés estructural y térmico'),
        h('p', { class: 'tenue' }, 'Explora el gradiente de esfuerzo longitudinal en tiempo real sobre el modelo 3D y el perfil SVG.'),
        h('div', { class: 'leyenda' }, h('span', {}, '0 % Seguro'), h('div', { class: 'gradiente' }), h('span', {}, '≥ 100 % Fallo')),
        info,
        trace,
        msg,
        tabla,
        h('div', { class: 'acciones' },
          h('button', { type: 'button', class: 'btn secundario', onclick: () => { location.hash = '#/pruebas'; } }, '← Volver a Pruebas'),
          h('button', { type: 'button', class: 'btn primario', onclick: () => { location.hash = '#/resultados'; } }, 'Ver Resultados →')
        )
      );

      actualizar();
    },
    unmount() {
      app.limpiarMapaEstres();
    }
  };
}
