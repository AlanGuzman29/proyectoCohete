// Ciclo STEAM (predecir -> observar -> comparar -> explicar) para vuelos orbitales y lunares.
import { deltaV, twr } from '../simulation/flightMath.js';
import { variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';

const ISP_TABLA = {
  KEROLOX: [295, 348],
  METLOX: [330, 378],
  HYDROLOX: [390, 452]
};

export function calcularMetricasCohete(config, params = {}) {
  const variants = config?.variants || Array(9).fill('A');
  const assembled = config?.assembled || Array(9).fill(true);
  const loads = config?.fuelLoads || { 0: 1, 3: 1, 5: 1 };
  const s1 = variantFor({ variants }, 0)?.scale || 1;
  const s2 = variantFor({ variants }, 3)?.scale || 1;
  const s3 = variantFor({ variants }, 5)?.scale || 1;
  const s8 = variantFor({ variants }, 8)?.scale || 1;

  const fuel1 = assembled[1] ? 400000 * s1 * s1 * Math.max(0, Math.min(1, loads[0] ?? 1)) : 0;
  const dry1 = (assembled[0] ? 15000 : 2000) * s1 * s1 + (assembled[1] ? 13000 : 0) * s1 * s1;
  const fuel2 = assembled[3] ? 120000 * s2 * s2 * Math.max(0, Math.min(1, loads[3] ?? 1)) : 0;
  const dry2 = (assembled[3] ? 11000 : 1000) * s2 * s2;
  const fuel3 = assembled[5] ? 35000 * s3 * s3 * Math.max(0, Math.min(1, loads[5] ?? 1)) : 0;
  const dry3 = (assembled[5] ? 7000 : 500) * s3 * s3;
  const payload = (assembled[8] ? 4000 : 500) * s8 * s8;

  const thrust1 = assembled[0] ? ({ A: 9e6, B: 8e6, C: 12e6 }[variants[0]] || 9e6) : 0;
  const isp1 = ISP_TABLA[config?.fuels?.[0] || 'KEROLOX']?.[0] || 295;
  const isp2 = ISP_TABLA[config?.fuels?.[3] || 'HYDROLOX']?.[1] || 380;
  const isp3 = ISP_TABLA[config?.fuels?.[5] || 'HYDROLOX']?.[1] || 420;

  const m0_1 = fuel1 + dry1 + fuel2 + dry2 + fuel3 + dry3 + payload;
  const mf_1 = dry1 + fuel2 + dry2 + fuel3 + dry3 + payload;
  const m0_2 = fuel2 + dry2 + fuel3 + dry3 + payload;
  const mf_2 = dry2 + fuel3 + dry3 + payload;
  const m0_3 = fuel3 + dry3 + payload;
  const mf_3 = dry3 + payload;

  const dv1 = fuel1 > 0 ? deltaV(isp1, m0_1, mf_1) : 0;
  const dv2 = fuel2 > 0 ? deltaV(isp2, m0_2, mf_2) : 0;
  const dv3 = fuel3 > 0 ? deltaV(isp3, m0_3, mf_3) : 0;
  const totalDv = dv1 + dv2 + dv3;
  const g = Math.max(0.1, Number(params.gravity) || 9.81);
  const twr0 = fuel1 > 0 && m0_1 > 0 ? twr(thrust1, m0_1) * (9.81 / g) : 0;
  const maxQEstKpa = Math.min(85, Math.max(4, 24 * twr0 * (Number(params.atmosphereDensity) ?? 1) * (1 + (Math.abs(Number(params.windSpeed) || 0) * 0.015))));
  const issues = compatibilityIssues({ variants, fuels: config?.fuels || { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' } });

  return {
    totalMassKg: m0_1,
    twr0,
    dv1,
    dv2,
    dv3,
    totalDv,
    maxQEstKpa,
    assembledCount: assembled.filter(Boolean).length,
    issues,
    formula: `Δv = Isp·g₀·ln(m₀/mf) · Isp S1=${isp1}s, S2=${isp2}s, S3=${isp3}s`
  };
}

export function evaluarPrediccionCohete(pred, result, telemetrySummary) {
  if (!pred) return null;
  const lineas = [];
  let apruebaOk = null;
  if (pred.aprueba) {
    const paso = Boolean(result?.success);
    const predijoOk = pred.aprueba === 'si';
    apruebaOk = predijoOk === paso;
    lineas.push(
      apruebaOk
        ? `Acertaste el resultado del vuelo (${paso ? 'misión aprobada' : 'fallo crítico'}).`
        : `Tu hipótesis difirió del resultado real (${paso ? 'la misión sí logró el objetivo' : 'ocurrió un fallo antes de completar'}).`
    );
  }
  const medidoMaxQKpa = (telemetrySummary?.maxQPa ?? telemetrySummary?.maxQValue ?? 0) / 1000;
  let errorPct = null;
  if (Number.isFinite(pred.maxQKpa) && pred.maxQKpa > 0) {
    const ref = medidoMaxQKpa > 0.5 ? medidoMaxQKpa : pred.maxQEstKpa || 0;
    if (ref > 0) {
      errorPct = Math.abs(pred.maxQKpa - ref) / ref * 100;
      lineas.push(`Max-Q predicho: ${pred.maxQKpa.toFixed(1)} kPa vs medido ${ref.toFixed(1)} kPa (error ${errorPct.toFixed(1)} %).`);
    }
  }
  return { apruebaOk, errorPct, medidoMaxQKpa, lineas };
}
