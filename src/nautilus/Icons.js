// Iconos SVG en src/assets/icons/*.svg para DOM (<img>) y Canvas 2D (Image).
import { h } from './dom.js';

const cache = new Map();
const RUTA_BASE = './src/assets/icons';

export const icono = (nombre, tam = 20, clase = 'icono') => h('img', {
  src: `${RUTA_BASE}/${nombre}.svg`,
  alt: '',
  width: tam,
  height: tam,
  class: clase,
  draggable: 'false'
});

export function imagen(nombre) {
  if (!cache.has(nombre)) {
    const img = new Image();
    img.src = `${RUTA_BASE}/${nombre}.svg`;
    cache.set(nombre, img);
  }
  return cache.get(nombre);
}

export const imagenLista = (im) => !!im && im.complete && im.naturalWidth > 0;

export function dibujarIcono(g, nombre, x, y, w, hPx) {
  const im = imagen(nombre);
  if (!imagenLista(im)) return false;
  try {
    g.drawImage(im, x, y, w, hPx);
    return true;
  } catch {
    return false;
  }
}

export const precargar = (nombres) => nombres.forEach((n) => imagen(n));
