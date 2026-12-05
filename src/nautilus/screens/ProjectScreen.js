// Ficha del Proyecto STEAM AETHER: portada, autores Equipo 9, objetivos evaluables y enlace a proyectos.html.
import { h, limpiar } from '../dom.js';

export function ProjectScreen(app) {
  return {
    async mount() {
      app.mostrarEscena(false);
      const m = app.datos?.manifest || {};
      const obj = app.datos?.objectives?.objectives || [];
      const steam = Object.entries(m.steam_mapping || {});
      const scoreRows = Object.fromEntries((app.progress?.score?.() || []).map((r) => [r.objective, r]));
      const cont = h('section', { class: 'st-pagina' });

      const card = h('article', { class: 'st-card st-proyecto' },
        h('img', { src: m.portada || './src/assets/images/cohete-portada.svg', alt: 'Ilustración de cohete orbital reutilizable AETHER' }),
        h('div', { class: 'st-cuerpo' },
          h('p', { class: 'st-tag' }, `PROYECTO · ${m.proyecto_id || 'cohete-steam'}`),
          h('h2', {}, m.name || 'Cohete STEAM · AETHER'),
          h('p', {}, m.descripcion || ''),
          h('div', { class: 'st-chips' }, steam.map(([k, v]) => h('span', { title: v }, `${k} · ${v}`))),
          h('h3', {}, 'Autores · Equipo 9'),
          h('ul', {}, (m.autores || []).map((a) => h('li', {}, h('strong', {}, a.nombre), ` — ${a.rol}`))),
          h('h3', {}, 'Objetivos evaluables'),
          h('ul', {}, obj.map((o) => {
            const sc = scoreRows[o.id];
            return h('li', {},
              h('strong', {}, `${o.id} (Fase ${o.phase}): `),
              o.description?.es || o.description?.en || '',
              sc ? h('span', { class: 'tenue' }, ` · ${sc.score}/${sc.max} pts`) : null
            );
          })),
          h('div', { class: 'acciones', style: { marginTop: '14px' } },
            h('a', { class: 'btn primario', href: '#/ensamblaje' }, 'Abrir ensamblador 3D'),
            h('a', { class: 'btn secundario', href: '#/ruta' }, 'Ir a Ruta STEAM'),
            h('a', { class: 'btn secundario', href: './proyectos.html' }, 'Catálogo de proyectos')
          )
        )
      );

      cont.append(card);
      limpiar(app.panel).append(cont);
    },
    unmount() {}
  };
}
