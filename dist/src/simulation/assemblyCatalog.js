// Reglas didácticas del constructor. Las familias son diseños conceptuales,
// no certificaciones de compatibilidad de vehículos reales.
export const FUELS = {
  KEROLOX: 'RP-1 + oxígeno líquido',
  METLOX: 'Metano + oxígeno líquido',
  HYDROLOX: 'Hidrógeno + oxígeno líquido'
};
export const FAMILIES = {
  A: { name: 'Clásica A', scale: 1, color: '#f8fafc' },
  B: { name: 'Compacta B', scale: 0.84, color: '#55c9e8' },
  C: { name: 'Pesada C', scale: 1.18, color: '#f4b45e' }
};
const NAMES = [
  ['5 motores F-1', '3 motores de metano', '4 motores criogénicos'],
  ['Tanque RP-1 / LOX', 'Tanque de metano / LOX', 'Tanque de hidrógeno / LOX'],
  ['Anillo estándar', 'Anillo compacto', 'Anillo reforzado'],
  ['S-II de hidrógeno', 'Etapa de metano', 'Etapa criogénica pesada'],
  ['Transición estándar', 'Transición compacta', 'Transición reforzada'],
  ['S-IVB de hidrógeno', 'Etapa orbital de metano', 'Etapa orbital pesada'],
  ['Cofia Apolo', 'Cofia compacta', 'Cofia de carga pesada'],
  ['Servicio estándar', 'Servicio compacto', 'Servicio de larga duración'],
  ['Cápsula Apolo + LES', 'Cápsula compacta + LES', 'Cápsula pesada + LES']
];
export const CATALOG = NAMES.map((names, index) => Object.keys(FAMILIES).map((family, v) => ({
  id: `${index}-${family}`, slot: index, family,
  ...FAMILIES[family],
  name: names[v],
  title: names[v],
  fuel: [0, 1, 3, 5].includes(index)
    ? (family === 'B' ? 'METLOX' : family === 'C' || index > 1 ? 'HYDROLOX' : 'KEROLOX') : null,
  engines: index === 0 ? [5, 3, 4][v] : index === 3 ? [5, 3, 4][v] : null
})));

export function defaultConfiguration() {
  return { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' } };
}

export function variantFor(config, index) {
  return CATALOG[index]?.find(variant => variant.family === config.variants[index]);
}

export function compatibilityIssues(config) {
  const issues = [];
  for (let i = 0; i < 8; i++) {
    const lower = variantFor(config, i), upper = variantFor(config, i + 1);
    if (lower.family !== upper.family) issues.push({
      slots: [i, i + 1],
      message: `Unión ${i + 1}–${i + 2}: conectores ${lower.family} y ${upper.family} de distinto diámetro. Usa la misma familia en ambos lados.`
    });
  }
  for (const index of [0, 1, 3, 5]) {
    const variant = variantFor(config, index);
    const stage = index === 1 ? 0 : index;
    if (variant.fuel !== config.fuels[stage]) issues.push({
      slots: [index],
      message: `Pieza ${index + 1} (${variant.title}): requiere ${FUELS[variant.fuel]}; combustible seleccionado: ${FUELS[config.fuels[stage]]}.`
    });
  }
  return issues;
}
