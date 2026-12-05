// Registro persistente de vuelos e intentos del simulador (localStorage).
export const CLAVE_EXPEDICIONES = 'aether.expediciones';
const MAX_EXPEDICIONES = 40;

export function cargarExpediciones(alm) {
  try {
    const raw = JSON.parse(alm?.getItem(CLAVE_EXPEDICIONES) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function guardarExpediciones(alm, lista) {
  try {
    alm?.setItem(CLAVE_EXPEDICIONES, JSON.stringify(lista.slice(-MAX_EXPEDICIONES)));
    return true;
  } catch {
    return false;
  }
}

export function registrarExpedicion(alm, entrada) {
  const lista = cargarExpediciones(alm);
  lista.push({
    id: `exp-${Date.now()}`,
    fecha: new Date().toISOString(),
    escenario: entrada.escenario || 'Vuelo libre',
    aprobado: Boolean(entrada.aprobado),
    duracionS: Number(entrada.duracionS) || 0,
    altitudMaxKm: Number(entrada.altitudMaxKm) || 0,
    maxQKpa: Number(entrada.maxQKpa) || 0,
    velTouchdownMs: Number(entrada.velTouchdownMs) || 0,
    razon: entrada.razon || ''
  });
  guardarExpediciones(alm, lista);
  return lista;
}

export function borrarExpediciones(alm) {
  try {
    alm?.removeItem(CLAVE_EXPEDICIONES);
    return true;
  } catch {
    return false;
  }
}

export function estadisticasExpediciones(lista = []) {
  return {
    total: lista.length,
    exitosas: lista.filter((x) => x.aprobado).length,
    altitudMaxKm: lista.reduce((m, x) => Math.max(m, Number(x.altitudMaxKm) || 0), 0),
    maxQKpa: lista.reduce((m, x) => Math.max(m, Number(x.maxQKpa) || 0), 0),
    tiempoTotalS: lista.reduce((s, x) => s + (Number(x.duracionS) || 0), 0)
  };
}
