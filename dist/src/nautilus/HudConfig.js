// Visibilidad de los instrumentos del HUD aeroespacial en Canvas 2D.
export const INSTRUMENTOS_HUD = [
  { id: 'altitud', nombre: 'Altitud S1 / S2', chip: true },
  { id: 'velocidad', nombre: 'Velocidad y Mach', chip: true },
  { id: 'presion', nombre: 'Presión Q y tanque', chip: true },
  { id: 'termometro', nombre: 'Temp. tobera (K)', chip: true },
  { id: 'bus', nombre: 'Bus eléctrico 28 V', chip: true },
  { id: 'combustible', nombre: 'Nivel de propelente', chip: true },
  { id: 'horizonte', nombre: 'Horizonte artificial', chip: false },
  { id: 'brujula', nombre: 'Indicador de apogeo', chip: false },
  { id: 'escalaAltitud', nombre: 'Escala de altitud', chip: false },
  { id: 'radar', nombre: 'Radar Barcaza / Luna', chip: false }
];

export const CLAVE_HUD = 'aether.hud';
export const instrumentosPorDefecto = () => Object.fromEntries(INSTRUMENTOS_HUD.map((i) => [i.id, true]));
export const CHIPS_ORDEN = INSTRUMENTOS_HUD.filter((i) => i.chip).map((i) => i.id);
export const chipsVisibles = (inst) => CHIPS_ORDEN.filter((id) => inst[id] !== false);

export function cargarHudConfig(alm) {
  const base = instrumentosPorDefecto();
  try {
    const raw = JSON.parse(alm?.getItem(CLAVE_HUD) ?? 'null');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(base)) {
        if (typeof raw[k] === 'boolean') base[k] = raw[k];
      }
    }
  } catch { /* fallback a defecto */ }
  return base;
}

export function guardarHudConfig(alm, mapa) {
  try {
    alm?.setItem(CLAVE_HUD, JSON.stringify(mapa));
    return true;
  } catch {
    return false;
  }
}

export function nivelesCohete(phys, stage = null) {
  const s1 = stage || phys?.s1 || {};
  const qKpa = ((s1.dynamicPressureQ ?? phys?.telemetry?.dynamicPressureQ) || 0) / 1000;
  const limitBar = phys?.params?.tankPressureLimitBar || 65;
  const presPct = (s1.pressureBar || 0) / limitBar;
  const fuelPct = s1.fuelCapacity > 0 ? (s1.fuel / s1.fuelCapacity) : 0;
  return {
    altitud: { id: 'normal', texto: '' },
    velocidad: { id: 'normal', texto: '' },
    presion: presPct >= 0.9 ? { id: 'critico', texto: 'CRÍTICO' } : qKpa >= 36 ? { id: 'aviso', texto: 'MAX-Q' } : { id: 'normal', texto: '' },
    termometro: (s1.wallK || 0) >= 950 ? { id: 'critico', texto: 'CALOR' } : (s1.wallK || 0) >= 780 ? { id: 'aviso', texto: 'ALTO' } : { id: 'normal', texto: '' },
    bus: s1.shortCircuit ? { id: 'critico', texto: 'CORTO' } : (s1.voltageV || 28) < 25 ? { id: 'aviso', texto: 'CARGA' } : { id: 'normal', texto: '' },
    combustible: fuelPct <= 0.05 ? { id: 'aviso', texto: 'RESERVA' } : { id: 'normal', texto: '' }
  };
}
