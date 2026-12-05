// Libros técnicos interactivos (Piezas, Materiales/Combustibles y Física Orbital).
import { h, limpiar } from '../dom.js';
import { BookViewer } from '../BookViewer.js';

export function BooksScreen(app) {
  let tabActiva = 'piezas';

  return {
    async mount() {
      app.mostrarEscena(false);
      if (app._libroPendiente) {
        if (app._libroPendiente.id && app.datos.libros[app._libroPendiente.id]) {
          tabActiva = app._libroPendiente.id;
        }
      }

      const cont = h('section', { class: 'pantalla' });
      const tabs = h('div', { class: 'tabs' });
      const visorCont = h('div');

      const librosMeta = [
        ['piezas', '1 · Piezas del Cohete'],
        ['materiales', '2 · Materiales y Combustibles'],
        ['ciencia', '3 · Física Orbital y Max-Q']
      ];

      let viewer = null;
      const mostrarLibro = (id, paginaTitulo = null) => {
        tabActiva = id;
        tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('activo', b.dataset.book === id));
        const data = app.datos.libros[id];
        viewer = new BookViewer(data, {
          alIrA: (ruta) => { location.hash = ruta; }
        });
        if (paginaTitulo) viewer.irATitulo(paginaTitulo);
        limpiar(visorCont).append(viewer.el);
      };

      for (const [id, label] of librosMeta) {
        tabs.append(h('button', {
          type: 'button',
          dataset: { book: id },
          class: `tab${id === tabActiva ? ' activo' : ''}`,
          onclick: () => mostrarLibro(id)
        }, label));
      }

      cont.append(
        h('h2', {}, 'Libros Técnicos Aeroespaciales'),
        h('p', { class: 'tenue' }, 'Guías interactivas sobre arquitectura de 9 secciones, aleaciones criogénicas y astrodinámica.'),
        tabs,
        visorCont
      );
      limpiar(app.panel).append(cont);

      const pend = app._libroPendiente;
      app._libroPendiente = null;
      mostrarLibro(tabActiva, pend?.paginaTitulo || null);
    },
    unmount() {}
  };
}
