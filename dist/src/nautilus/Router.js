// Enrutador por hash (#/ruta) sin recargar la página.
export class Router {
  constructor(rutas, { alCambiar } = {}) {
    this.rutas = rutas;
    this.actual = null;
    this.id = 'inicio';
    this.alCambiar = alCambiar;
    if (typeof addEventListener === 'function') {
      addEventListener('hashchange', () => this.resolver());
    }
  }

  ir(id) {
    if (typeof location !== 'undefined') {
      if (location.hash === `#/${id}`) return this.resolver();
      location.hash = `#/${id}`;
      return undefined;
    }
    return this.resolver(id);
  }

  async resolver(forcedId = null) {
    const raw = forcedId ?? (typeof location !== 'undefined' ? location.hash.replace(/^#\/?/, '') : 'inicio');
    const id = raw || 'inicio';
    const ruta = this.rutas[id] ?? this.rutas.inicio;
    const rid = this.rutas[id] ? id : 'inicio';
    if (this.actual?.unmount) {
      try {
        this.actual.unmount();
      } catch (e) {
        console.error(e);
      }
    }
    this.actual = ruta;
    this.id = rid;
    this.alCambiar?.(rid, ruta);
    if (ruta?.mount) await ruta.mount();
    return rid;
  }
}
