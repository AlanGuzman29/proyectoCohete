// Teclas de vuelo y cámara personalizables para AETHER. Lógica pura (sin DOM).
export const CLAVE_TECLAS = 'aether.teclas';

export const ACCIONES_VUELO = [
  { id: 'despegar', etiqueta: 'Lanzar / reanudar', defecto: 'KeyW' },
  { id: 'frenar', etiqueta: 'Reducir empuje', defecto: 'KeyS' },
  { id: 'separar', etiqueta: 'Separar etapa', defecto: 'Space' },
  { id: 'patas', etiqueta: 'Patas aterrizaje', defecto: 'KeyG' },
  { id: 'aletas', etiqueta: 'Aletas de rejilla', defecto: 'KeyF' },
  { id: 'camara', etiqueta: 'Cambiar cámara', defecto: 'KeyV' },
  { id: 'cascoX', etiqueta: 'Fuselaje rayos X', defecto: 'KeyX' },
  { id: 'reiniciar', etiqueta: 'Reiniciar en pad', defecto: 'KeyR' }
];

export const porDefectoTeclas = () => Object.fromEntries(ACCIONES_VUELO.map((a) => [a.id, a.defecto]));

export function nombreTecla(code) {
  if (code === 'Space') return 'Espacio';
  return String(code ?? '').replace(/^Key|^Digit/, '');
}

export function cargarTeclas(alm) {
  const def = porDefectoTeclas();
  try {
    const raw = JSON.parse(alm?.getItem(CLAVE_TECLAS) ?? 'null');
    if (raw && typeof raw === 'object') {
      for (const a of ACCIONES_VUELO) {
        if (typeof raw[a.id] === 'string' && /^(Key[A-Z]|Digit[0-9]|Space)$/.test(raw[a.id])) {
          def[a.id] = raw[a.id];
        }
      }
    }
  } catch { /* mantener por defecto */ }
  return def;
}

export function guardarTeclas(alm, mapa) {
  try {
    alm?.setItem(CLAVE_TECLAS, JSON.stringify(mapa));
    return true;
  } catch {
    return false;
  }
}
