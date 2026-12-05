// Ensamblaje 3D estilo NAUTILUS: 9 secciones, 27 miniaturas SVG arrastrables al 3D, combustibles, historial y estadísticas.
import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import { CATALOG, FUELS, FAMILIES, compatibilityIssues } from '../../simulation/assemblyCatalog.js';
import { calcularMetricasCohete } from '../SteamCycle.js';

const NOMBRES_SECCION = [
  '1. Motores Etapa 1',
  '2. Tanque S1 y Patas',
  '3. Anillo Interetapa',
  '4. Segunda Etapa S-II',
  '5. Transición + Grid Fins',
  '6. Tercera Etapa S-IVB',
  '7. Cofia Aerodinámica',
  '8. Módulo de Servicio',
  '9. Cápsula y Torre LES'
];

const RUTA_PARTE = (slot, fam) => `./src/assets/parts/part-${slot}-${fam}.svg`;

export function AssemblyScreen(app) {
  let cont = null;
  let slotActivo = 0;
  let filtroFam = 'TODAS';

  function asegurarGuia(texto, estado = 'neutro') {
    const g = document.getElementById('guia-colocacion');
    if (!g) return;
    if (!texto) {
      g.setAttribute('hidden', '');
      return;
    }
    g.textContent = texto;
    g.dataset.estado = estado;
    g.removeAttribute('hidden');
  }

  function pintar() {
    if (!cont) return;
    const cfg = app.physics.config;
    const stats = calcularMetricasCohete(cfg, app.physics.params);
    const warnings = app.physics.preflightWarnings([...(app.assembly3D?.looseParts?.keys() || [])]);
    const selSlot = Math.max(0, Math.min(8, slotActivo));
    const variantesSlot = CATALOG[selSlot] || [];
    const famActual = cfg.variants[selSlot] || 'A';

    const thumbImg = (slot, fam, cls) => h('img', {
      src: RUTA_PARTE(slot, fam),
      alt: '',
      class: `mini-pieza ${cls}`,
      draggable: 'false'
    });

    // Barra superior de historial + acciones rápidas
    const acciones3D = h('div', { class: 'tarjeta' },
      h('div', { class: 'catalogo-cabecera' },
        h('div', {}, h('h4', {}, 'Taller 3D modular'), h('p', { class: 'tenue pequeno' }, 'Arrastra tarjetas al cohete 3D o usa familias A / B / C.')),
        h('span', { class: 'limite-piezas' }, `${stats.assembledCount} / 9 piezas`)
      ),
      h('div', { class: 'barra-progreso', title: `${stats.assembledCount} de 9 piezas acopladas` },
        h('div', { class: 'barra-progreso-relleno', style: { width: `${(stats.assembledCount / 9) * 100}%` } })
      ),
      h('div', { class: 'fam-pills' },
        ['A', 'B', 'C'].map((f) => h('button', {
          type: 'button',
          class: `fam-pill${cfg.variants.every((x) => x === f) ? ' activo' : ''}`,
          onclick: () => app.setFamilyAll(f)
        }, `${f} · ${FAMILIES[f].name.split(' ')[0]}`))
      ),
      h('div', { class: 'acciones-historial' },
        h('button', { type: 'button', class: 'btn secundario', disabled: !app.canUndo(), onclick: () => { if (app.undo()) pintar(); } }, '↩ Deshacer'),
        h('button', { type: 'button', class: 'btn secundario', disabled: !app.canRedo(), onclick: () => { if (app.redo()) pintar(); } }, '↪ Rehacer'),
        h('button', { type: 'button', class: 'btn secundario', onclick: () => app.assembly3D?.clearRocketToPad() }, 'Vaciar desde 0'),
        h('button', { type: 'button', class: 'btn secundario', onclick: () => app.assembly3D?.disassembleExploded3D() }, 'Despiece 3D'),
        h('button', { type: 'button', class: 'btn primario', onclick: () => app.assembly3D?.assembleAllInstant() }, 'Ensamblar 9/9')
      )
    );

    // Lista de las 9 secciones del cohete
    const listaSlots = h('div', { class: 'tarjeta' },
      h('h4', {}, '1 · Secciones del cohete'),
      h('div', { class: 'lista-piezas' },
        NOMBRES_SECCION.map((nombre, idx) => {
          const f = cfg.variants[idx] || 'A';
          const ok = Boolean(cfg.assembled[idx]);
          const loose = app.assembly3D?.looseParts?.has(idx);
          const hasIssue = stats.issues.some((i) => i.slots.includes(idx));
          return h('button', {
            type: 'button',
            class: `slot-item${idx === selSlot ? ' activo' : ''}${hasIssue ? ' alerta' : ''}`,
            onclick: () => {
              slotActivo = idx;
              app.assembly3D?.showSnapGuides(idx, true);
              app.assembly3D?.focusCameraOnSlot(idx);
              asegurarGuia(`✓ Seleccionada ${nombre}. Arrastra una variante hacia su anillo brillante.`, 'ok');
              pintar();
            }
          },
          thumbImg(idx, f, 'mini-slot'),
          h('span', { class: 'slot-nombre' }, nombre),
          h('span', { class: `slot-estado ${ok ? 'ok' : 'falta'}` }, ok ? `✓ ${f}` : loose ? '⚠ Suelta' : '—')
          );
        })
      )
    );

    // Selector de variantes (A, B, C) con drag directo a escena 3D
    const cartasVariantes = variantesSlot
      .filter((v) => filtroFam === 'TODAS' || v.family === filtroFam)
      .map((v) => {
        const activa = famActual === v.family && cfg.assembled[selSlot];
        const card = h('div', {
          class: `variante variante-grafica${activa ? ' activo' : ''}`,
          role: 'button',
          tabindex: '0',
          title: 'Arrastra hacia el cohete 3D para materializar y acoplar, o haz clic para instalar'
        },
        thumbImg(selSlot, v.family, 'mini-variante'),
        h('div', { class: 'variante-texto' },
          h('strong', {}, `${v.family} · ${v.name}`),
          h('span', { class: 'tenue pequeno' }, FAMILIES[v.family].name),
          h('span', { class: 'tenue micro' }, v.fuel ? `Propulsor: ${v.fuel}` : 'Estructural / Aerodinámica')
        ),
        h('span', { class: 'arrastrar-indicador', 'aria-hidden': 'true' }, '⇄')
        );
        card.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          const startX = e.clientX;
          const startY = e.clientY;
          let moved = false;
          const onM = (ev) => {
            if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 7) {
              moved = true;
              window.removeEventListener('pointermove', onM);
              window.removeEventListener('pointerup', onU);
              asegurarGuia(`⌖ Suelta ${v.name} sobre el anillo luminoso #${selSlot + 1}`, 'aviso');
              app.assembly3D?.startCardDrag(selSlot, v.family, ev.clientX, ev.clientY);
            }
          };
          const onU = () => {
            window.removeEventListener('pointermove', onM);
            window.removeEventListener('pointerup', onU);
            if (!moved) {
              app.setVariant(selSlot, v.family);
              asegurarGuia(`✓ ${v.name} acoplada en #${selSlot + 1}.`, 'ok');
            }
          };
          window.addEventListener('pointermove', onM);
          window.addEventListener('pointerup', onU);
        });
        return card;
      });

    const panelVariante = h('div', { class: 'tarjeta' },
      h('div', { class: 'catalogo-cabecera' },
        h('h4', {}, `2 · Variantes para ${NOMBRES_SECCION[selSlot]}`),
        h('div', { class: 'acciones' },
          ['TODAS', 'A', 'B', 'C'].map((f) => h('button', {
            type: 'button',
            class: `btn secundario${filtroFam === f ? ' activo' : ''}`,
            style: { padding: '4px 8px', fontSize: '11px' },
            onclick: () => { filtroFam = f; pintar(); }
          }, f))
        )
      ),
      h('p', { class: 'tenue pequeno' }, 'Haz clic para montar o arrastra la tarjeta directamente hacia el anillo magnético en el 3D.'),
      h('div', { class: 'variantes-graficas' }, cartasVariantes),
      h('div', { class: 'acciones' },
        h('button', {
          type: 'button',
          class: 'btn secundario',
          onclick: () => app.assembly3D?.spawnLoosePartForPlacement(selSlot, famActual)
        }, 'Materializar junto al cohete'),
        h('button', {
          type: 'button',
          class: 'btn secundario',
          onclick: () => app.toggleAssembled(selSlot, !cfg.assembled[selSlot])
        }, cfg.assembled[selSlot] ? 'Desacoplar sección' : 'Acoplar sección')
      )
    );

    // Combustibles por etapa
    const panelCombustibles = h('div', { class: 'tarjeta' },
      h('div', { class: 'catalogo-cabecera' },
        h('h4', {}, '3 · Combustibles por etapa'),
        h('button', { type: 'button', class: 'btn secundario', style: { padding: '5px 9px', fontSize: '11.5px' }, onclick: () => app.matchFuels() }, 'Emparejar 100 %')
      ),
      [[0, 'Etapa 1 (Booster S1)'], [3, 'Etapa 2 (S-II)'], [5, 'Etapa 3 (S-IVB / Lunar)']].map(([slot, label]) => {
        const load = Math.round(((cfg.fuelLoads?.[slot] ?? 1)) * 100);
        return h('div', { class: 'fuel-row' },
          h('div', { class: 'fuel-row-head' },
            h('span', {}, label),
            h('span', { class: 'fuel-pct' }, `${load} %`)
          ),
          h('select', {
            'aria-label': `Propelente ${label}`,
            value: cfg.fuels[slot] || 'KEROLOX',
            onchange: (e) => app.updateFuel(slot, e.target.value, undefined)
          }, Object.entries(FUELS).map(([k, nombre]) => h('option', { value: k, selected: cfg.fuels[slot] === k }, `${k} · ${nombre}`))),
          h('input', {
            type: 'range',
            min: 0,
            max: 100,
            step: 5,
            value: load,
            'aria-label': `Carga de propelente ${label}`,
            oninput: (e) => app.updateFuel(slot, undefined, Number(e.target.value) / 100)
          })
        );
      })
    );

    // Métricas y diagnóstico en vivo (no bloquea el lanzamiento; advierte de RUD)
    const panelStats = h('div', { class: 'detalle' },
      h('h4', {}, 'Diagnóstico orbital estimado'),
      h('div', { class: 'fila-stat' }, h('span', {}, 'Masa húmeda total'), h('strong', {}, `${fmt(stats.totalMassKg / 1000, 1)} t`)),
      h('div', { class: `fila-stat${stats.twr0 < 1.05 ? ' mal' : ''}` }, h('span', {}, 'Relación Empuje/Peso (TWR)'), h('strong', {}, fmt(stats.twr0, 2))),
      h('div', { class: `fila-stat${stats.totalDv < 7200 ? ' mal' : ''}` }, h('span', {}, 'Δv total (Tsiolkovsky)'), h('strong', {}, `${fmt(stats.totalDv, 0)} m/s`)),
      h('div', { class: 'fila-stat' }, h('span', {}, 'Max-Q estimado'), h('strong', {}, `${fmt(stats.maxQEstKpa, 1)} kPa`)),
      h('div', { class: `fila-stat${warnings.length ? ' mal' : ''}` }, h('span', {}, 'Estado de compatibilidad'),
        h('strong', {}, warnings.length ? `${warnings.length} advertencia(s)` : 'Listo para volar')),
      warnings.length ? h('div', { class: 'aviso-caja tarjeta', style: { marginTop: '10px', padding: '10px' } },
        h('strong', {}, icono('alerta', 16), ' Advertencias de prelanzamiento (provocarán fallo RUD si lanzas así):'),
        h('ul', {}, warnings.map((w) => h('li', {}, w.message)))
      ) : null,
      h('div', { class: 'steam-ensamblaje', style: { marginTop: '10px' } },
        h('p', { class: 'steam-formula pequeño' }, stats.formula),
        h('button', { type: 'button', class: 'btn secundario', onclick: () => app.abrirLibro('piezas', 'Mapa de las 9 secciones del lanzador') }, '📖 Ver Libro 1: Piezas')
      ),
      h('div', { class: 'acciones', style: { marginTop: '12px' } },
        h('button', { type: 'button', class: 'btn primario grande', onclick: () => { location.hash = '#/pruebas'; } }, '🚀 Ir a Pruebas y Despegar →')
      )
    );

    limpiar(cont).append(
      h('h2', {}, 'Ensamblaje 3D del Cohete'),
      h('p', { class: 'tenue' }, 'Construye sección por sección o combina familias; usa Rayos X (X) en la escena para inspeccionar tanques internos.'),
      acciones3D,
      listaSlots,
      panelVariante,
      panelCombustibles,
      panelStats
    );
  }

  function montarBotonesEscena() {
    const camBar = document.getElementById('stage-cam-bar');
    if (camBar) {
      camBar.innerHTML = '';
      [['FULL', 'Completo'], ['STAGE1', 'Motores'], ['STAGE2', 'Cápsula'], ['PAD', 'Torre LUT'], ['SHIP', 'Barcaza'], ['MOON', 'Luna']].forEach(([m, label]) => {
        const b = h('button', {
          type: 'button',
          dataset: { cam: m },
          class: (app.sceneManager?.viewFocus || 'FULL') === m ? 'activo' : '',
          onclick: () => app.setCameraMode(m)
        }, label);
        camBar.append(b);
      });
    }
    let btnCasco = document.getElementById('btn-casco');
    if (!btnCasco && app.stage) {
      btnCasco = h('button', { id: 'btn-casco', type: 'button' }, 'Fuselaje rayos X (X)');
      app.stage.append(btnCasco);
    }
    if (btnCasco) {
      btnCasco.hidden = false;
      btnCasco.setAttribute('aria-pressed', String(app.hullAlpha < 0.95));
      btnCasco.textContent = app.hullAlpha < 0.95 ? 'Fuselaje opaco (X)' : 'Fuselaje rayos X (X)';
      btnCasco.onclick = () => {
        app.toggleHullXRay();
        btnCasco.setAttribute('aria-pressed', String(app.hullAlpha < 0.95));
        btnCasco.textContent = app.hullAlpha < 0.95 ? 'Fuselaje opaco (X)' : 'Fuselaje rayos X (X)';
      };
    }
  }

  return {
    async mount() {
      app.stopAndReset();
      app.mostrarEscena(true, 'taller');
      montarBotonesEscena();
      cont = h('section', { class: 'pantalla compacta' });
      limpiar(app.panel).append(cont);
      app._onUIUpdate = (ev) => {
        if (ev === 'parts' || ev === 'fuels' || ev === 'all') pintar();
        if (ev === 'hud') {
          const btnCasco = document.getElementById('btn-casco');
          if (btnCasco) btnCasco.setAttribute('aria-pressed', String(app.hullAlpha < 0.95));
        }
      };
      app.applyConfigTo3D();
      pintar();
      asegurarGuia('Arrastra tarjetas de piezas hacia los anillos luminosos del cohete 3D o pulsa X para rayos X.', 'ok');
    },
    unmount() {
      app._onUIUpdate = null;
      const btnCasco = document.getElementById('btn-casco');
      if (btnCasco) btnCasco.hidden = true;
      asegurarGuia(null);
      app.assembly3D?.hideSnapGuides();
    }
  };
}
