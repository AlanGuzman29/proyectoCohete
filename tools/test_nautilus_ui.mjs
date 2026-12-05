import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from '../src/nautilus/Router.js';
import { calcularEstresCohete, crearDatosTrazadoCoheteSvg, colorPorRazon } from '../src/nautilus/StressSvgTrace.js';
import { calcularMetricasCohete, evaluarPrediccionCohete } from '../src/nautilus/SteamCycle.js';
import { agregarEntradaBitacora, cargarBitacora, construirExportacionBitacora } from '../src/nautilus/BitacoraAprendizaje.js';
import { registrarExpedicion, estadisticasExpediciones } from '../src/nautilus/ExpedicionLog.js';
import { cargarHudConfig, guardarHudConfig, chipsVisibles } from '../src/nautilus/HudConfig.js';
import { cargarTeclas, guardarTeclas } from '../src/nautilus/KeyBindings.js';

const memStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
};

test('Router resolves routes cleanly and fires unmount/mount lifecycle', async () => {
  const log = [];
  const r = new Router({
    inicio: { mount: () => log.push('m:inicio'), unmount: () => log.push('u:inicio') },
    ensamblaje: { mount: () => log.push('m:ensamblaje'), unmount: () => log.push('u:ensamblaje') },
    pruebas: { mount: () => log.push('m:pruebas') }
  });
  await r.resolver('inicio');
  await r.resolver('ensamblaje');
  await r.resolver('inexistente');
  assert.deepEqual(log, ['m:inicio', 'u:inicio', 'm:ensamblaje', 'u:ensamblaje', 'm:inicio']);
});

test('StressSvgTrace computes 9 aerospace sections and valid SVG segments', () => {
  const baseCfg = { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) };
  const nominal = calcularEstresCohete({ config: baseCfg, altKm: 12, mach: 1.8, pressureBar: 25 });
  assert.equal(nominal.razones.length, 9);
  assert.ok(nominal.qKpa > 20, 'Presión dinámica en Max-Q > 20 kPa');

  const rota = calcularEstresCohete({ config: { ...baseCfg, assembled: [true, false, true, true, true, true, true, true, true] }, altKm: 12, mach: 2.2, pressureBar: 62 });
  assert.ok(rota.maxRatio > nominal.maxRatio, 'Pieza faltante + sobrepresión aumenta estrés');
  const svgData = crearDatosTrazadoCoheteSvg(rota.razones);
  assert.equal(svgData.segmentos.length, 9);
  assert.match(colorPorRazon(0.99), /^#[0-9a-f]{6}$/i);
});

test('SteamCycle estimates orbital TWR/DeltaV and evaluates predictions', () => {
  const metrics = calcularMetricasCohete({
    variants: Array(9).fill('A'),
    fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' },
    assembled: Array(9).fill(true),
    fuelLoads: { 0: 1, 3: 1, 5: 1 }
  });
  assert.ok(metrics.totalDv > 7000, 'Delta-v multietapa supera 7000 m/s');
  assert.ok(metrics.twr0 > 1.2, 'TWR inicial > 1.2');

  const cmp = evaluarPrediccionCohete(
    { aprueba: 'si', maxQKpa: 32 },
    { success: true },
    { maxQPa: 34000 }
  );
  assert.equal(cmp.apruebaOk, true);
  assert.ok(cmp.errorPct < 10);
});

test('Bitacora, Expediciones, HUD Config and KeyBindings persist cleanly', () => {
  const alm = memStorage();
  agregarEntradaBitacora(alm, 'mision-exitosa', 'Órbita LEO completada');
  assert.equal(cargarBitacora(alm).length, 1);
  const expJson = construirExportacionBitacora({ manifest: { name: 'AETHER' }, entradas: cargarBitacora(alm), tasks: [], progreso: {} });
  assert.equal(expJson.proyecto, 'AETHER');

  const lista = registrarExpedicion(alm, { escenario: 'Nominal', aprobado: true, duracionS: 95, altitudMaxKm: 204, maxQKpa: 33 });
  const st = estadisticasExpediciones(lista);
  assert.equal(st.exitosas, 1);
  assert.equal(st.altitudMaxKm, 204);

  guardarHudConfig(alm, { altitud: true, bus: false });
  const hud = cargarHudConfig(alm);
  assert.equal(hud.bus, false);
  assert.ok(!chipsVisibles(hud).includes('bus'));

  guardarTeclas(alm, { separar: 'KeyK' });
  const tk = cargarTeclas(alm);
  assert.equal(tk.separar, 'KeyK');
});

test('Books, scenarios, SVG icons and cover image exist as valid JSON/SVG assets', () => {
  for (const rel of [
    'manifest.json',
    'data/scenarios.json',
    'data/books/libro-piezas.json',
    'data/books/libro-materiales.json',
    'data/books/libro-ciencia.json',
    'data/i18n/es.json',
    'data/i18n/en.json'
  ]) {
    const raw = JSON.parse(fs.readFileSync(rel, 'utf-8'));
    assert.ok(raw && typeof raw === 'object', `${rel} debe ser JSON válido`);
  }
  assert.ok(fs.existsSync('src/assets/images/cohete-portada.svg'));
  for (const ic of ['ok', 'alerta', 'pieza', 'libro', 'fuego', 'velocidad', 'termometro', 'presion', 'combustible', 'electricidad', 'rocket', 'luna']) {
    assert.ok(fs.existsSync(path.join('src/assets/icons', `${ic}.svg`)), `Falta icono ${ic}.svg`);
  }
  for (let s = 0; s < 9; s++) {
    for (const f of ['A', 'B', 'C']) {
      assert.ok(fs.existsSync(path.join('src/assets/parts', `part-${s}-${f}.svg`)), `Falta pieza part-${s}-${f}.svg`);
    }
  }
});
