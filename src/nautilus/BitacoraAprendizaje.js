// Bitácora cronológica de ingeniería y aprendizaje STEAM (offline-first).
export const CLAVE_BITACORA = 'aether.bitacora';
const MAX_ENTRADAS = 120;

export function cargarBitacora(alm) {
  try {
    const raw = JSON.parse(alm?.getItem(CLAVE_BITACORA) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function guardarBitacora(alm, lista) {
  try {
    alm?.setItem(CLAVE_BITACORA, JSON.stringify(lista.slice(-MAX_ENTRADAS)));
    return true;
  } catch {
    return false;
  }
}

export function agregarEntradaBitacora(alm, tipo, resumen, detalle = {}, nota = '') {
  const lista = cargarBitacora(alm);
  const entrada = {
    id: `bit-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    fecha: new Date().toISOString(),
    tipo,
    resumen,
    detalle,
    nota: String(nota || '').trim()
  };
  lista.push(entrada);
  guardarBitacora(alm, lista);
  return entrada;
}

export function actualizarNotaBitacora(alm, id, nota) {
  const lista = cargarBitacora(alm);
  const item = lista.find((x) => x.id === id);
  if (!item) return false;
  item.nota = String(nota || '').trim();
  guardarBitacora(alm, lista);
  return true;
}

export function borrarBitacora(alm) {
  try {
    alm?.removeItem(CLAVE_BITACORA);
    return true;
  } catch {
    return false;
  }
}

export function construirExportacionBitacora({ manifest, entradas, tasks, progreso }) {
  return {
    exportadoEn: new Date().toISOString(),
    proyecto: manifest?.name || 'Cohete STEAM · AETHER',
    autores: manifest?.autores || [],
    resumenProgreso: progreso || {},
    tareasEquipo9: tasks || [],
    bitacora: entradas || []
  };
}
