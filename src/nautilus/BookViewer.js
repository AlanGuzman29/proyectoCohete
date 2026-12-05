// Visor de libros interactivo: páginas definidas en JSON (data/books/*.json).
import { h, limpiar } from './dom.js';

export class BookViewer {
  constructor(libro, { alIrA } = {}) {
    this.libro = libro;
    this.i = 0;
    this.alIrA = alIrA;
    this.cuerpo = h('div', { class: 'libro-cuerpo' });
    this.indice = h('nav', { class: 'libro-indice', 'aria-label': 'Índice del libro' });
    this.el = h('div', { class: 'libro' }, this.indice, this.cuerpo);
    this.render();
  }

  ir(n) {
    this.i = Math.max(0, Math.min(this.libro.paginas.length - 1, n));
    this.render();
  }

  irATitulo(titulo) {
    const norm = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const t = norm(titulo);
    const k = this.libro.paginas.findIndex((pg) => norm(pg.titulo).includes(t) || t.includes(norm(pg.titulo)));
    if (k < 0) return false;
    this.ir(k);
    return true;
  }

  render() {
    const paginas = this.libro?.paginas || [];
    const p = paginas[this.i];
    if (!p) return;

    limpiar(this.indice);
    paginas.forEach((pg, k) => {
      this.indice.append(h('button', {
        type: 'button',
        class: `indice-item${k === this.i ? ' activo' : ''}`,
        onclick: () => this.ir(k)
      }, `${k + 1}. ${pg.titulo}`));
    });

    limpiar(this.cuerpo);
    this.cuerpo.append(h('h3', {}, p.titulo));
    if (p.dimension) {
      this.cuerpo.append(h('p', { class: 'tenue pequeno libro-dimension' }, `Dimensión STEAM: ${p.dimension}`));
    }
    for (const parrafo of p.parrafos ?? []) {
      this.cuerpo.append(h('p', {}, parrafo));
    }
    if (p.pasos?.length) {
      this.cuerpo.append(h('ol', { class: 'pasos' }, p.pasos.map((x) => h('li', {}, x))));
    }
    if (p.tabla) {
      this.cuerpo.append(h('div', { class: 'tabla-scroll' },
        h('table', { class: 'tabla' },
          h('thead', {}, h('tr', {}, p.tabla.columnas.map((c) => h('th', {}, c)))),
          h('tbody', {}, p.tabla.filas.map((f) => h('tr', {}, f.map((c) => h('td', {}, c)))))
        )
      ));
    }
    if (p.consejos?.length) {
      this.cuerpo.append(h('div', { class: 'consejo' },
        h('strong', {}, 'Consejos de ingeniería'),
        h('ul', {}, p.consejos.map((c) => h('li', {}, c)))
      ));
    }
    if (p.pregunta) {
      this.cuerpo.append(h('div', { class: 'consejo libro-pregunta' },
        h('strong', {}, 'Pregunta de reflexión: '),
        p.pregunta
      ));
    }
    if (p.pruebalo?.length && this.alIrA) {
      this.cuerpo.append(h('div', { class: 'libro-pruebalo' },
        h('strong', {}, 'Pruébalo en AETHER: '),
        p.pruebalo.map((x) => h('button', {
          type: 'button',
          class: 'btn secundario',
          onclick: () => this.alIrA(x.ruta)
        }, x.texto))
      ));
    }

    this.cuerpo.append(h('div', { class: 'libro-nav' },
      h('button', {
        type: 'button',
        class: 'btn secundario',
        disabled: this.i === 0,
        onclick: () => this.ir(this.i - 1)
      }, '← Anterior'),
      h('span', { class: 'tenue' }, `Página ${this.i + 1} de ${paginas.length}`),
      h('button', {
        type: 'button',
        class: 'btn secundario',
        disabled: this.i === paginas.length - 1,
        onclick: () => this.ir(this.i + 1)
      }, 'Siguiente →')
    ));
  }
}
