// Modelo puro de estrés estructural longitudinal para las 9 secciones del cohete (sin DOM).
import { variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';

export const SECCIONES_COHETE = [
  { id: 0, etiqueta: '#1 Motores S1', rol: 'Compresión axial + empuje' },
  { id: 1, etiqueta: '#2 Tanque S1', rol: 'Presión criogénica + pandeo' },
  { id: 2, etiqueta: '#3 Interetapa', rol: 'Acople estructural S1-S2' },
  { id: 3, etiqueta: '#4 Etapa 2', rol: 'Tanque + motores S-II' },
  { id: 4, etiqueta: '#5 Transición', rol: 'Aletas rejilla + adaptador' },
  { id: 5, etiqueta: '#6 Etapa 3', rol: 'Tanque S-IVB / TLI' },
  { id: 6, etiqueta: '#7 Cofia', rol: 'Presión dinámica Max-Q' },
  { id: 7, etiqueta: '#8 Servicio', rol: 'Bus 28V + radiación solar' },
  { id: 8, etiqueta: '#9 Cápsula LES', rol: 'Aerodinámica de punta' }
];

export function colorPorRazon(ratio) {
  const t = Math.max(0, Math.min(1, Number(ratio) || 0));
  if (t < 0.25) return '#0055ff';
  if (t < 0.5) return '#00b8d4';
  if (t < 0.75) return '#2cb468';
  if (t < 0.95) return '#ffaa00';
  return '#ff4242';
}

export function presionDinamicaEnAltitud(altKm, mach = 1.6, densityScale = 1) {
  const hM = Math.max(0, Number(altKm) || 0) * 1000;
  const rho = 1.225 * Math.max(0, Number(densityScale) || 1) * Math.exp(-hM / 7200);
  const vMs = Math.max(120, Number(mach) * 320);
  return 0.5 * rho * vMs * vMs; // Pa
}

export function calcularEstresCohete({ config, params = {}, altKm = 12, mach = 1.6, pressureBar = 28 } = {}) {
  const variants = config?.variants || Array(9).fill('A');
  const assembled = config?.assembled || Array(9).fill(true);
  const rein = Math.max(0.3, Math.min(2, Number(params.structuralReinforcement) || 1));
  const atmo = Number(params.atmosphereDensity ?? 1);
  const wind = Math.abs(Number(params.windSpeed) || 0);
  const qPa = presionDinamicaEnAltitud(altKm, mach, atmo);
  const issues = compatibilityIssues({ variants, fuels: config?.fuels || { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' } });

  const mismatchSet = new Set();
  for (const iss of issues) iss.slots.forEach((s) => mismatchSet.add(s));

  const razones = SECCIONES_COHETE.map((sec, idx) => {
    const fam = variantFor({ variants }, idx)?.family || 'A';
    const famFactor = fam === 'C' ? 0.85 : fam === 'B' ? 1.04 : 1.0;
    const pesoZona = [0.78, 0.72, 1.15, 0.88, 1.08, 0.76, 1.18, 0.68, 0.92][idx];
    const aeroTerm = (qPa / 46000) * pesoZona * (1 + wind * 0.012);
    const pressureTerm = [1, 3, 5].includes(idx) ? Math.max(0, pressureBar - 15) / 60 : 0.12;
    const penalty = (!assembled[idx] ? 0.55 : 0) + (mismatchSet.has(idx) ? 0.38 : 0);
    return Number(Math.max(0.08, Math.min(1.35, (aeroTerm * 0.62 + pressureTerm * 0.44 + penalty) * famFactor / rein)).toFixed(3));
  });

  const maxRatio = Math.max(...razones);
  const criticalIndex = razones.indexOf(maxRatio);
  const membraneMpa = (pressureBar * 1e5 * 2.4) / 0.008 / 1e6;
  const safetyFactor = maxRatio > 0 ? (1.25 / maxRatio) : 9.99;

  return {
    altKm,
    qPa,
    qKpa: qPa / 1000,
    membraneMpa,
    safetyFactor,
    razones,
    maxRatio,
    criticalSection: SECCIONES_COHETE[criticalIndex],
    estado: maxRatio >= 1 ? 'falla' : maxRatio >= 0.78 ? 'aviso' : 'ok',
    modoFalla: qPa > 34000 ? 'Pandeo aerodinámico en Max-Q' : 'Tensión circunferencial criogénica'
  };
}

export function crearDatosTrazadoCoheteSvg(razones = []) {
  const width = 760;
  const height = 210;
  const startX = 48;
  const usableW = 640;
  const step = usableW / 9;
  const widths = [64, 118, 42, 86, 40, 68, 66, 60, 96];
  const scale = usableW / widths.reduce((a, b) => a + b, 0);
  let cursor = startX;
  const segmentos = SECCIONES_COHETE.map((sec, idx) => {
    const w = widths[idx] * scale;
    const ratio = Number(razones[idx] ?? 0.25);
    const seg = {
      index: idx + 1,
      label: sec.etiqueta,
      x: Number(cursor.toFixed(1)),
      width: Number(w.toFixed(1)),
      ratio,
      color: colorPorRazon(ratio)
    };
    cursor += w;
    return seg;
  });
  return {
    width,
    height,
    segmentos,
    maxRatio: Math.max(0, ...razones.map((r) => Number(r) || 0)),
    step
  };
}
