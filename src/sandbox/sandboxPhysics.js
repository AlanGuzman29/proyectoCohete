import { G0, R, MU, clamp, nozzleModel, orbitalElements, contactResult } from '../simulation/flightMath.js';
import { defaultConfiguration, variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';

const ISP = { KEROLOX: [295, 330], METLOX: [330, 370], HYDROLOX: [370, 445] };

export const SANDBOX_PRESETS = {
  nominal: {
    id: 'nominal',
    name: 'Lanzamiento Nominal Reutilizable',
    description: 'Configuración equilibrada: órbita LEO y retorno autónomo del booster a la barcaza.',
    config: { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.0, windSpeed: 4, ambientTempK: 293,
      throttle: 1.0, targetPitch: 85, cooling: 0.85, chamberK: 3400, expansion: 20,
      electricalLoadA: 120, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 65, valveOpen: true, structuralReinforcement: 1.0,
      initialWear: 0.0, finAngle: 12, autoStage: true,
      reusableReturn: true, hasGridFins: true, hasLegs: true, missionMode: 'leo'
    }
  },
  lunarFlyby: {
    id: 'lunarFlyby',
    name: '🌙 Misión Lunar (Ida, Vuelta a la Luna y Retorno)',
    description: 'El booster vuelve a la barcaza; la nave viaja a la Luna, da la vuelta por su cara oculta y regresa a la base.',
    config: { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.0, windSpeed: 3, ambientTempK: 293,
      throttle: 1.0, targetPitch: 85, cooling: 0.88, chamberK: 3400, expansion: 24,
      electricalLoadA: 120, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 65, valveOpen: true, structuralReinforcement: 1.0,
      initialWear: 0.0, finAngle: 12, autoStage: true,
      reusableReturn: true, hasGridFins: true, hasLegs: true, missionMode: 'lunar'
    }
  },
  shortCircuit: {
    id: 'shortCircuit',
    name: 'Sobrecarga Eléctrica y Cortocircuito',
    description: 'Carga eléctrica superior al bus sin regulador: provoca cortocircuito, chispas, fallo de válvulas y reacción en cadena.',
    config: { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.0, windSpeed: 5, ambientTempK: 300,
      throttle: 1.0, targetPitch: 88, cooling: 0.75, chamberK: 3500, expansion: 20,
      electricalLoadA: 260, busCapacityA: 150, hasRegulator: false,
      tankPressureLimitBar: 60, valveOpen: true, structuralReinforcement: 1.0,
      initialWear: 0.15, finAngle: 12, autoStage: true,
      reusableReturn: true, hasGridFins: true, hasLegs: true
    }
  },
  overpressure: {
    id: 'overpressure',
    name: 'Sobrepresión de Tanque (Válvula Cerrada)',
    description: 'Válvula de alivio cerrada con combustible criogénico incompatible: presión interna sube hasta ruptura BLEVE.',
    config: { variants: Array(9).fill('A'), fuels: { 0: 'HYDROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.0, windSpeed: 2, ambientTempK: 310,
      throttle: 1.0, targetPitch: 90, cooling: 0.5, chamberK: 3650, expansion: 22,
      electricalLoadA: 110, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 40, valveOpen: false, structuralReinforcement: 0.85,
      initialWear: 0.2, finAngle: 10, autoStage: true,
      reusableReturn: true, hasGridFins: true, hasLegs: true
    }
  },
  structuralCollapse: {
    id: 'structuralCollapse',
    name: 'Asimetría Estructural y Colapso',
    description: 'Uniones de distinto diámetro (A/B/C) sin refuerzo estructural y viento fuerte: fractura bajo carga aerodinámica.',
    config: { variants: ['C', 'A', 'B', 'C', 'B', 'A', 'C', 'B', 'A'], fuels: { 0: 'KEROLOX', 3: 'METLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.25, windSpeed: 28, ambientTempK: 295,
      throttle: 1.0, targetPitch: 76, cooling: 0.7, chamberK: 3550, expansion: 18,
      electricalLoadA: 130, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 65, valveOpen: true, structuralReinforcement: 0.45,
      initialWear: 0.3, finAngle: 15, autoStage: false,
      reusableReturn: true, hasGridFins: true, hasLegs: true
    }
  },
  noLegsCrash: {
    id: 'noLegsCrash',
    name: 'Retorno sin Patas de Aterrizaje',
    description: 'El booster asciende y regresa sobre la barcaza, pero colapsa al tocar cubierta sin patas.',
    config: { variants: Array(9).fill('A'), fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 9.80665, atmosphereDensity: 1.0, windSpeed: 3, ambientTempK: 293,
      throttle: 1.0, targetPitch: 85, cooling: 0.85, chamberK: 3400, expansion: 20,
      electricalLoadA: 120, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 65, valveOpen: true, structuralReinforcement: 1.0,
      initialWear: 0.0, finAngle: 12, autoStage: true,
      reusableReturn: true, hasGridFins: true, hasLegs: false
    }
  },
  lowGravityMoon: {
    id: 'lowGravityMoon',
    name: 'Gravedad Lunar (1.62 m/s²) sin Atmósfera',
    description: 'Prueba de propulsión libre en baja gravedad y vacío casi absoluto.',
    config: { variants: Array(9).fill('B'), fuels: { 0: 'METLOX', 3: 'METLOX', 5: 'METLOX' }, assembled: Array(9).fill(true) },
    params: {
      gravity: 1.62, atmosphereDensity: 0.0, windSpeed: 0, ambientTempK: 180,
      throttle: 0.65, targetPitch: 80, cooling: 0.8, chamberK: 3300, expansion: 45,
      electricalLoadA: 100, busCapacityA: 180, hasRegulator: true,
      tankPressureLimitBar: 65, valveOpen: true, structuralReinforcement: 1.0,
      initialWear: 0.0, finAngle: 12, autoStage: true,
      reusableReturn: false, hasGridFins: false, hasLegs: true
    }
  }
};

export function createDefaultSandboxParams() {
  return structuredClone(SANDBOX_PRESETS.nominal.params);
}

export class SandboxPhysicsEngine {
  constructor() {
    const base = defaultConfiguration();
    this.config = {
      variants: [...base.variants],
      fuels: { ...base.fuels },
      fuelLoads: { 0: 1, 3: 1, 5: 1 },
      assembled: Array(9).fill(true)
    };
    this.params = createDefaultSandboxParams();
    this.ship = { x: 40000, z: 8000, radius: 15 };
    this.moon = { x: 487500, y: 220000, z: 45000, radius: 32500 };
    this.events = [];
    this.activeFaults = new Set();
    this.fxQueue = [];
    this.onEvent = null;
    this.onFailure = null;
    this.onComplete = null;
    this.reset();
  }

  setConfig(config) {
    this.config = {
      variants: [...(config.variants || Array(9).fill('A'))],
      fuels: { ...(config.fuels || { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' }) },
      fuelLoads: { 0: 1, 3: 1, 5: 1, ...(config.fuelLoads || {}) },
      assembled: [...(config.assembled || Array(9).fill(true))]
    };
    if (!this.started) this.reset();
  }

  setParams(partial) {
    Object.assign(this.params, partial);
    if (!this.started) {
      this.recomputeStaticMetrics();
    }
  }

  profile() {
    const f = this.config.variants[0];
    const s1 = variantFor(this.config, 0).scale;
    const s2 = variantFor(this.config, 3).scale;
    const s3 = variantFor(this.config, 5).scale;
    const s8 = variantFor(this.config, 8).scale;
    const loads = this.config.fuelLoads || {};
    const l1 = clamp(loads[0] ?? 1, 0, 1);
    const l2 = clamp(loads[3] ?? 1, 0, 1);
    const l3 = clamp(loads[5] ?? 1, 0, 1);
    return {
      fuel1: this.config.assembled[1] ? 400000 * s1 * s1 * l1 : 0,
      dry1: (this.config.assembled[0] ? 15000 : 2000) * s1 * s1 + (this.config.assembled[1] ? 13000 : 0) * s1 * s1,
      fuel2: this.config.assembled[3] ? 120000 * s2 * s2 * l2 : 0,
      dry2: (this.config.assembled[3] ? 11000 : 1000) * s2 * s2,
      fuel3: this.config.assembled[5] ? 35000 * s3 * s3 * l3 : 0,
      dry3: (this.config.assembled[5] ? 7000 : 500) * s3 * s3,
      payload: (this.config.assembled[8] ? 4000 : 500) * s8 * s8,
      thrust1: this.config.assembled[0] ? { A: 9e6, B: 8e6, C: 12e6 }[f] : 0,
      thrust2: this.config.assembled[3] ? { A: 2e6, B: 1.7e6, C: 2.8e6 }[this.config.variants[3]] : 0,
      thrust3: this.config.assembled[5] ? { A: 4e5, B: 4.5e5, C: 6e5 }[this.config.variants[5]] : 0
    };
  }

  preflightWarnings(looseSlots = []) {
    const warnings = [];
    const cfg = this.config;
    const looseSet = new Set(looseSlots);
    const missing = [];
    const loose = [];
    for (let i = 0; i < 9; i++) {
      if (!cfg.assembled[i]) {
        if (looseSet.has(i)) loose.push(`#${i + 1}`);
        else missing.push(`#${i + 1}`);
      }
    }
    if (loose.length) {
      warnings.push({
        severity: 'crit',
        code: 'LOOSE_PARTS',
        targetTab: 'parts',
        message: `Pieza(s) sin acoplar en su anillo: ${loose.join(', ')}`
      });
    }
    if (missing.length) {
      warnings.push({
        severity: 'crit',
        code: 'MISSING_PARTS',
        targetTab: 'parts',
        message: `Faltan ${missing.length} pieza(s): ${missing.join(', ')}`
      });
    }

    const loads = cfg.fuelLoads || {};
    const stageNames = [[0, 'Etapa 1'], [3, 'Etapa 2'], [5, 'Etapa 3']];
    for (const [slot, label] of stageNames) {
      const pct = Math.round(clamp(loads[slot] ?? 1, 0, 1) * 100);
      if (pct <= 1) {
        warnings.push({
          severity: 'crit',
          code: `NO_FUEL_${slot}`,
          targetTab: 'fuels',
          message: `Falta combustible en ${label} (0%)`
        });
      } else if (pct < 75) {
        warnings.push({
          severity: 'warn',
          code: `LOW_FUEL_${slot}`,
          targetTab: 'fuels',
          message: `Combustible bajo en ${label} (${pct}%)`
        });
      }
    }

    const issues = compatibilityIssues(cfg);
    for (const iss of issues) {
      const isFuel = iss.slots.length === 1;
      warnings.push({
        severity: 'crit',
        code: isFuel ? 'FUEL_MISMATCH' : 'JOINT_MISMATCH',
        targetTab: isFuel ? 'fuels' : 'parts',
        message: iss.message
      });
    }
    return warnings;
  }

  recomputeStaticMetrics() {
    const p = this.profile();
    const totalMass = p.fuel1 + p.dry1 + p.fuel2 + p.dry2 + p.fuel3 + p.dry3 + p.payload;
    const g = Math.max(0.01, this.params.gravity);
    this.initialTWR = (totalMass > 0 && p.fuel1 > 0) ? p.thrust1 / (totalMass * g) : 0;
  }

  reset() {
    const p = this.profile();
    this.time = 0;
    this.timeScale = 1;
    this.isRunning = false;
    this.started = false;
    this.isSeparated = false;
    this.hasExploded = false;
    this.collapsed = false;
    this.failureReason = null;
    this.result = null;
    this.accumulator = 0;
    this.screenShakeIntensity = 0;
    this.upperStage = 2;
    this.sampleId = 0;
    this.events = [];
    this.activeFaults = new Set();
    this.fxQueue = [];

    const makeBody = (fuel, dryMass) => ({
      altitude: 0, downrange: 0, crossrange: 0,
      vx: 0, vy: 0, vz: 0, velocity: 0, acceleration: 0, gForce: 1,
      pitch: 90, yaw: 0,
      fuel, fuelCapacity: Math.max(1, fuel), dryMass,
      thrust: 0, throttle: 0, engineStatus: 'IDLE', phase: 'PRE_LAUNCH',
      hasLanded: false, touchdownVelocity: 0, landingError: 0,
      legsDeployed: false,
      hasLegs: this.params.hasLegs !== false,
      hasGridFins: this.params.hasGridFins !== false && this.config.assembled[2],
      gridFinsActive: false, finDeflection: 0,
      flipTime: 0, boostbackDone: false, entryBurnActive: false, entryBurnDone: false, landingBurnStarted: false,
      lunarStage: 'ASCENT', lunarAngle: 0, lunarFlybyDone: false,
      forceDir: { x: 0, y: 1, z: 0 },
      wallK: this.params.ambientTempK, coolantK: 90,
      inOrbit: false, apoapsis: 0, periapsis: -6371, orbitalPeriod: 0,
      pressureBar: 12.0,
      integrity: 100.0,
      wear: clamp(this.params.initialWear * 100, 0, 95),
      voltageV: 28.0,
      currentA: this.params.electricalLoadA,
      shortCircuit: false,
      overheated: false,
      structuralStress: 0,
      leakRate: 0,
      collapsed: false,
      exploded: false,
      slotHeat: Array(9).fill(0),
      slotStress: Array(9).fill(0)
    });

    this.s1 = makeBody(p.fuel1, p.dry1);
    this.s2 = makeBody(p.fuel2 + p.fuel3, p.dry2 + p.dry3 + p.payload);
    this.upperFuel2 = p.fuel2;
    this.upperFuel3 = p.fuel3;

    this.recomputeStaticMetrics();
    this.telemetry = {
      dynamicPressureQ: 0,
      maxQValue: 0,
      maxQPassed: false,
      mach: 0,
      initialTWR: this.initialTWR,
      vibration: 0,
      structuralLoadN: 0,
      nozzle: nozzleModel(this.params),
      compatibilityIssues: compatibilityIssues(this.config),
      events: this.events
    };
    this.log('INFO', 'sandbox.ready', 'Laboratorio Sandbox listo. Sin restricciones: puedes lanzar incluso con errores.');
  }

  log(severity, code, message, extra = {}) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      time: `T+${this.time.toFixed(1)}s`,
      t: this.time,
      severity,
      code,
      message,
      key: code,
      description: message,
      ...extra
    };
    this.events.unshift(entry);
    if (this.events.length > 150) this.events.length = 150;
    this.onEvent?.(entry);
    return entry;
  }

  queueFX(type, data = {}) {
    this.fxQueue.push({ type, t: this.time, ...data });
  }

  start() {
    if (this.result) return false;
    if (!this.started) {
      this.started = true;
      const issues = compatibilityIssues(this.config);
      const missingCount = this.config.assembled.filter(Boolean).length;
      const loads = this.config.fuelLoads || {};
      if (missingCount < 9) {
        this.log('WARN', 'ASSEMBLY_INCOMPLETE', `Iniciando con ${missingCount}/9 piezas montadas. La integridad estructural estará comprometida.`);
      }
      if ((loads[0] ?? 1) <= 0.02) {
        this.log('CRIT', 'NO_FUEL_S1', 'Etapa 1 sin combustible (0%): ignición en seco provocará fallo explosivo.');
      } else if ((loads[0] ?? 1) < 0.75 || (loads[3] ?? 1) < 0.75 || (loads[5] ?? 1) < 0.75) {
        this.log('WARN', 'LOW_FUEL', 'Tanques con carga de combustible baja: la misión no alcanzará el objetivo.');
      }
      if (issues.length > 0) {
        this.log('WARN', 'COMPATIBILITY_BYPASSED', `Ejecutando con ${issues.length} incompatibilidad(es) de diseño. Observa las consecuencias físicas.`);
      }
      if (!this.config.assembled[0]) {
        this.log('CRIT', 'NO_ENGINE', 'Sin motor en etapa 1: riesgo de ruptura en líneas de combustible.');
      }
      this.log('INFO', 'IGNITION_CMD', 'Secuencia de ignición iniciada.');
    }
    this.isRunning = true;
    return true;
  }

  pause() {
    this.isRunning = false;
  }

  triggerStageSeparation() {
    if (!this.started || this.isSeparated || this.result) return false;
    const interstageBroken = !this.config.assembled[2] || (this.s1.structuralStress > 0.85 && Math.random() < 0.35);
    if (interstageBroken && this.s1.altitude < 500) {
      this.log('CRIT', 'STAGE_JAM', 'Mecanismo de separación atascado por deformación/falta de anillo interetapa.');
      this.s1.integrity = Math.max(0, this.s1.integrity - 24);
      this.queueFX('sparks', { stage: 1, slot: 2 });
      return false;
    }
    this.isSeparated = true;
    // Apagar inmediatamente el empuje de Etapa 1 hasta que inicie su maniobra de retorno
    this.s1.throttle = 0;
    this.s1.thrust = 0;
    this.s1.engineStatus = 'MECO';
    this.s1.phase = this.params.reusableReturn !== false ? 'BOOSTER_FLIP' : 'BALLISTIC_COAST';
    this.s2.phase = 'STAGE2_ACCEL';
    this.log('INFO', 'STAGE_SEPARATION', `Separación de etapas ejecutada a ${(this.s1.altitude / 1000).toFixed(2)} km.`);
    this.queueFX('separation', {});
    return true;
  }

  injectFault(faultType) {
    if (!this.started) this.start();
    switch (faultType) {
      case 'shortCircuit':
        this.s1.shortCircuit = true;
        this.activeFaults.add('SHORT_CIRCUIT');
        this.log('CRIT', 'FAULT_INJECT_SHORT', 'Fallo provocado: cortocircuito en bus eléctrico principal.');
        this.queueFX('sparks', { stage: 1, slot: 7 });
        break;
      case 'overpressure':
        this.s1.pressureBar = this.params.tankPressureLimitBar * 0.96;
        this.params.valveOpen = false;
        this.log('CRIT', 'FAULT_INJECT_PRESSURE', 'Fallo provocado: válvula bloqueada y sobrepresión crítica en tanque.');
        this.queueFX('vaporLeak', { stage: 1, slot: 1 });
        break;
      case 'overheat':
        this.s1.wallK = 980;
        this.params.cooling = 0.05;
        this.log('CRIT', 'FAULT_INJECT_HEAT', 'Fallo provocado: colapso del sistema de refrigeración.');
        this.queueFX('smoke', { stage: 1, slot: 0 });
        break;
      case 'structural':
        this.s1.integrity = 22;
        this.s1.structuralStress = 1.15;
        this.log('CRIT', 'FAULT_INJECT_STRUCT', 'Fallo provocado: fatiga y fractura estructural severa.');
        this.queueFX('sparks', { stage: 1, slot: 2 });
        break;
    }
  }

  getAtmosphericProperties(alt) {
    const scale = Math.max(0, this.params.atmosphereDensity);
    const density = 1.225 * scale * Math.exp(-Math.max(0, alt) / 7200);
    const tempK = Math.max(150, this.params.ambientTempK - 0.0065 * Math.min(11000, Math.max(0, alt)));
    const speedOfSound = Math.sqrt(1.4 * 287.05 * tempK);
    return { density, speedOfSound, tempK };
  }

  getGravity(alt) {
    const g0 = Math.max(0, this.params.gravity);
    return g0 * (R / (R + Math.max(0, alt))) ** 2;
  }

  step(seconds) {
    if (!this.isRunning || !this.started || this.result) return;
    this.accumulator += Math.min(Math.max(seconds, 0), 0.25) * this.timeScale;
    while (this.accumulator >= 0.02 && !this.result) {
      this.accumulator -= 0.02;
      this.time += 0.02;
      this.updatePhysicsStep(0.02);
      this.sampleId++;
    }
  }

  failCatastrophic(reason, message, type = 'explosion') {
    if (this.result) return;
    this.failureReason = reason;
    this.hasExploded = type === 'explosion';
    this.collapsed = type === 'collapse';
    this.s1.exploded = this.hasExploded;
    this.s1.collapsed = this.collapsed;
    this.s1.phase = this.hasExploded ? 'EXPLOSION_RUD' : 'STRUCTURAL_COLLAPSE';
    this.s1.thrust = this.s2.thrust = this.s1.throttle = this.s2.throttle = 0;
    this.s1.integrity = 0;
    this.result = { success: false, reason, message, type, time: this.time };
    this.isRunning = false;
    this.log('FAIL', reason, message);
    this.queueFX(type === 'explosion' ? 'explosion' : 'collapse', {
      altitude: this.s1.altitude,
      downrange: this.s1.downrange,
      crossrange: this.s1.crossrange
    });
    this.onFailure?.(this.result);
    this.onComplete?.(this.result);
  }

  evaluateMultiphysics(b, dt, q) {
    const issues = this.telemetry.compatibilityIssues;
    const isS1 = b === this.s1;
    const fuelKey = isS1 ? this.config.fuels[0] : (this.upperStage === 2 ? this.config.fuels[3] : this.config.fuels[5]);
    const mismatchCount = issues.filter(i => i.slots.some(s => (isS1 ? s <= 2 : s >= 3))).length;
    const missingCount = 9 - this.config.assembled.filter(Boolean).length;

    // Si faltan piezas críticas de Etapa 1 (motor #1 o tanque #2), ruptura catastrófica en ignición
    if (isS1 && this.time > 1.2 && (!this.config.assembled[0] || !this.config.assembled[1])) {
      return this.failCatastrophic(
        'failure.assembly',
        'RUD en plataforma: faltan motores o tanques principales; fuga masiva de propelente y detonación al encender.',
        'explosion'
      );
    }

    // Si Etapa 1 intenta encender sin combustible (0%)
    const loadS1 = this.config.fuelLoads?.[0] ?? 1;
    if (isS1 && loadS1 <= 0.02) {
      if (this.time > 0.5 && !this.activeFaults.has('DRY_IGNITION')) {
        this.activeFaults.add('DRY_IGNITION');
        this.queueFX('sparks', { stage: 1, slot: 0 });
      }
      if (this.time > 1.5) {
        return this.failCatastrophic(
          'failure.noFuel',
          'Explosión RUD en plataforma: ignición en seco sin combustible en Etapa 1; cavitación y rotura de conductos.',
          'explosion'
        );
      }
    }

    // Si falta cualquier pieza estructural (1 o más), falla aerodinámica y explosión RUD tras el encendido
    if (isS1 && ((this.time > 2.2 && (!this.config.assembled[2] || missingCount >= 2)) || (this.time > 2.9 && missingCount >= 1))) {
      return this.failCatastrophic(
        'failure.structure',
        `Explosión RUD tras ignición: ensamblaje incompleto (${9 - missingCount}/9 piezas) incapaz de soportar el empuje.`,
        'explosion'
      );
    }

    // 1. Desgaste progresivo por operación térmica, vibración y errores
    const wearRate = (0.018 + (b.throttle * 0.032) + (mismatchCount * 0.35) + (missingCount * 0.45) + (q / 90000) * 0.12) * (1.2 - clamp(this.params.structuralReinforcement, 0.2, 1.5) * 0.4);
    b.wear = clamp(b.wear + wearRate * dt, 0, 100);

    // 2. Sistema Eléctrico y Cortocircuito
    const load = this.params.electricalLoadA * (1 + b.wear * 0.004 + (b.shortCircuit ? 1.8 : 0));
    b.currentA = load;
    const overCurrent = load > this.params.busCapacityA;
    if (overCurrent && !this.params.hasRegulator) {
      b.voltageV = clamp(28 - (load - this.params.busCapacityA) * 0.08, 6, 28);
      if (!b.shortCircuit && this.time > 1.2) {
        b.shortCircuit = true;
        this.activeFaults.add('SHORT_CIRCUIT');
        this.log('CRIT', 'ELECTRICAL_SHORT', `Cortocircuito detectado (${load.toFixed(0)} A > ${this.params.busCapacityA} A sin regulador). Control de válvulas y refrigeración degradado.`);
        this.queueFX('sparks', { stage: isS1 ? 1 : 2, slot: 7 });
      }
    } else if (overCurrent && this.params.hasRegulator) {
      if (!this.activeFaults.has('REGULATOR_LIMIT')) {
        this.activeFaults.add('REGULATOR_LIMIT');
        this.log('WARN', 'REGULATOR_TRIP', 'Regulador limitando sobrecarga eléctrica. Calentamiento en bus.');
      }
      b.voltageV = 24.5;
    } else {
      b.voltageV = 28.0;
    }

    const effectiveCooling = b.shortCircuit ? this.params.cooling * 0.28 : this.params.cooling;
    const effectiveValveOpen = b.shortCircuit ? false : this.params.valveOpen;

    // 3. Termodinámica: combustión + fricción aerodinámica + cortocircuito
    const n = nozzleModel({ ...this.params, cooling: effectiveCooling });
    this.telemetry.nozzle = n;
    const aeroHeatingK = (q * b.velocity) / 480000;
    const shortHeatingK = b.shortCircuit ? 260 : 0;
    const wearHeatingK = b.wear * 3.5;
    const targetWallK = (b.thrust > 0 ? n.wallTargetK : this.params.ambientTempK) + aeroHeatingK + shortHeatingK + wearHeatingK;
    b.wallK += (targetWallK - b.wallK) * dt / 6.5;

    const cryo = { KEROLOX: 290, METLOX: 111, HYDROLOX: 20 }[fuelKey] || 290;
    b.coolantK = cryo + effectiveCooling * Math.max(0, b.wallK - cryo) * 0.1;

    if (b.wallK > 820 && !b.overheated) {
      b.overheated = true;
      this.activeFaults.add('THERMAL_WARN');
      this.log('WARN', 'OVERHEAT_WARN', `Sobrecalentamiento severo (${b.wallK.toFixed(0)} K). Riesgo de falla térmica o ignición de tanque.`);
      this.queueFX('smoke', { stage: isS1 ? 1 : 2, slot: 0 });
    }
    if (b.wallK > 1120) {
      return this.failCatastrophic('failure.overheat', `Falla térmica catastrófica: pared alcanzó ${b.wallK.toFixed(0)} K por refrigeración insuficiente.`, 'explosion');
    }

    // 4. Presión de Tanque (BLEVE / Sobrepresión y Propelente Incompatible en cualquier etapa)
    const s1FuelMismatch =
      (this.config.assembled[0] && variantFor(this.config, 0).fuel !== this.config.fuels[0]) ||
      (this.config.assembled[1] && variantFor(this.config, 1).fuel !== this.config.fuels[0]);
    const upperFuelMismatch =
      (this.config.assembled[3] && variantFor(this.config, 3).fuel !== this.config.fuels[3]) ||
      (this.config.assembled[5] && variantFor(this.config, 5).fuel !== this.config.fuels[5]);
    const anyFuelMismatch = isS1 ? (s1FuelMismatch || upperFuelMismatch) : upperFuelMismatch;

    if (isS1 && anyFuelMismatch && this.time > 0.9 && !this.activeFaults.has('FUEL_MISMATCH_SURGE')) {
      this.activeFaults.add('FUEL_MISMATCH_SURGE');
      b.leakRate = 1;
      this.log('CRIT', 'FUEL_MISMATCH', s1FuelMismatch
        ? '¡Combustible incompatible en Etapa 1! Cavitación violenta en turbobombas y pico de presión criogénica.'
        : '¡Combustible incompatible en Etapas Superiores! Ebullición criogénica descontrolada durante el ascenso.');
      this.queueFX('vaporLeak', { stage: s1FuelMismatch ? 1 : 2, slot: s1FuelMismatch ? 1 : 3 });
      this.queueFX('sparks', { stage: s1FuelMismatch ? 1 : 2, slot: s1FuelMismatch ? 0 : 3 });
    }

    let pressureRise = 0;
    if (b.thrust > 0) pressureRise += 1.4;
    if (!effectiveValveOpen) pressureRise += 5.5;
    if (s1FuelMismatch) pressureRise += 18.0;
    else if (isS1 && upperFuelMismatch) pressureRise += 13.5;
    else if (!isS1 && upperFuelMismatch) pressureRise += 16.0;
    if (b.wallK > 700) pressureRise += (b.wallK - 700) * 0.025;
    const reliefScale = anyFuelMismatch ? 0.14 : 1.0;
    const relief = effectiveValveOpen ? (b.pressureBar - 18) * 0.35 * reliefScale : 0;
    b.pressureBar = Math.max(1, b.pressureBar + (pressureRise - relief) * dt);

    if (b.pressureBar > this.params.tankPressureLimitBar * 0.82 && !this.activeFaults.has('PRESSURE_WARN')) {
      this.activeFaults.add('PRESSURE_WARN');
      b.leakRate = 1;
      this.log('WARN', 'PRESSURE_HIGH', `Presión crítica en tanque (${b.pressureBar.toFixed(1)} bar). Fuga en sellos.`);
      this.queueFX('vaporLeak', { stage: isS1 ? 1 : 2, slot: 1 });
    }
    if (b.pressureBar >= this.params.tankPressureLimitBar) {
      const msg = anyFuelMismatch
        ? `Explosión RUD por combustible incompatible (${b.pressureBar.toFixed(1)} bar): cavitación y ruptura criogénica de tanques.`
        : `Ruptura por sobrepresión (${b.pressureBar.toFixed(1)} bar ≥ límite ${this.params.tankPressureLimitBar} bar). Explosión del tanque de propelente.`;
      return this.failCatastrophic('failure.overpressure', msg, 'explosion');
    }

    // 5. Esfuerzo Estructural, Piezas Faltantes, Asimetría y Colapso
    const reinforcement = clamp(this.params.structuralReinforcement, 0.2, 2.0);
    const jointPenalty = mismatchCount * 0.28;
    const missingPenalty = missingCount * 0.42;
    const qStress = q / (135000 * reinforcement);
    const gStress = b.gForce / (12.0 * reinforcement);
    const windStress = Math.abs(this.params.windSpeed) * 0.012 * (b.altitude < 15000 ? 1 : 0.2);
    b.structuralStress = qStress + gStress + jointPenalty + missingPenalty + windStress + (b.wear * 0.004);

    if (b.structuralStress > 0.78) {
      const damage = (b.structuralStress - 0.78) * 26 * dt;
      b.integrity = clamp(b.integrity - damage, 0, 100);
      if (!this.activeFaults.has('STRUCT_WARN')) {
        this.activeFaults.add('STRUCT_WARN');
        this.log('WARN', 'STRUCTURAL_STRESS', `Estrés estructural elevado (${(b.structuralStress * 100).toFixed(0)}%). Posible fractura en uniones.`);
        this.queueFX('sparks', { stage: isS1 ? 1 : 2, slot: 2 });
      }
    }
    if (b.integrity <= 0 || (this.time > 0.65 && b.structuralStress > 1.55)) {
      const hasFuel = b.fuel > 1000;
      return this.failCatastrophic(
        'failure.structure',
        missingCount > 0
          ? `Explosión RUD por ensamblaje incompleto (${9 - missingCount}/9 piezas): la estructura cedió en vuelo.`
          : hasFuel
            ? 'Colapso estructural en vuelo: fractura de uniones provocó ruptura de tanques y detonación.'
            : 'Colapso estructural: la estructura cedió bajo carga aerodinámica/gravitacional.',
        hasFuel ? 'explosion' : 'collapse'
      );
    }

    for (let i = 0; i < 9; i++) {
      const slotHasIssue = issues.some(iss => iss.slots.includes(i)) || !this.config.assembled[i];
      b.slotHeat[i] = clamp((b.wallK - 300) / 800 + (i === 0 ? 0.2 : 0), 0, 1);
      b.slotStress[i] = clamp(b.structuralStress * 0.65 + (slotHasIssue ? 0.35 : 0), 0, 1);
    }
  }

  integrate(b, force, mass, dt, returning = false) {
    const { density, speedOfSound, tempK } = this.getAtmosphericProperties(b.altitude);
    const windX = b.altitude < 18000 ? this.params.windSpeed * Math.sin(this.time * 0.7 + 0.5) : 0;
    const windZ = b.altitude < 18000 ? this.params.windSpeed * 0.45 : 0;
    const rel = [b.vx - windX, b.vy, b.vz - windZ];
    const speed = Math.hypot(...rel);
    const q = 0.5 * density * speed * speed;
    const mach = speedOfSound > 0 ? speed / speedOfSound : 0;
    const isReentry = (returning || b.phase === 'EARTH_RETURN' || b.phase === 'AERO_DECEL') && b.vy < 0 && b.altitude < 82000;

    // Coeficiente aerodinámico Cd dependiente de Mach (divergencia transónica) y actitud (base roma en reentrada)
    let cd = 0.28;
    if (isReentry) {
      cd = b === this.s2 ? 1.18 : 1.05;
      if (mach >= 0.8 && mach <= 1.4) cd += 0.22;
    } else if (mach >= 0.8 && mach <= 1.35) {
      cd = 0.30 + 0.28 * (1 - Math.abs(mach - 1.08) / 0.28);
    } else if (mach > 1.35) {
      cd = 0.33;
    }

    const area = (b === this.s2 ? 24 : 34) * variantFor(this.config, returning ? 0 : (b === this.s2 ? 3 : 0)).scale ** 2;
    const drag = rel.map(v => (speed ? -q * area * cd * v / speed : 0));
    const lift = [0, 0, 0];

    b.gridFinsActive = returning && b.altitude < 60000 && b.hasGridFins && !b.hasLanded;
    if (b.gridFinsActive) {
      const limit = (this.params.finAngle ?? 12) * Math.PI / 180;
      const ax = clamp(-b.vx * 0.002, -limit, limit);
      const az = clamp(-b.vz * 0.002, -limit, limit);
      lift[0] = q * 4 * 2 * Math.PI * ax;
      lift[2] = q * 4 * 2 * Math.PI * az;
      b.finDeflection = Math.hypot(ax, az);
    } else if (b.phase === 'EARTH_RETURN' && b.altitude < 82000 && !b.hasLanded) {
      // Planeo aerodinámico L/D realista: sustentación vertical en capa alta (25-75 km) para frenar sin picado destructivo + guía hacia base (0, 0)
      const hDist = Math.max(1, Math.hypot(b.downrange, b.crossrange));
      const desiredVx = clamp(-b.downrange * 0.075, -260, 260);
      const desiredVz = clamp(-b.crossrange * 0.075, -260, 260);
      const steerGain = clamp(q * area * 0.00028, 0, mass * 22);
      const lx = clamp((desiredVx - b.vx) * 0.55, -1, 1);
      const lz = clamp((desiredVz - b.vz) * 0.55, -1, 1);
      lift[0] = lx * steerGain;
      lift[2] = lz * steerGain;
      const climbLimit = b.altitude > 22000 ? clamp((-b.vy - 240) * 0.035, 0, mass * 32) : 0;
      lift[1] = Math.min(mass * 28, q * area * 0.48) + climbLimit * Math.min(1, q / 1800);
      b.finDeflection = hDist > 50 ? Math.hypot(lx, lz) * 0.25 : 0;
    } else {
      b.finDeflection = 0;
    }

    const radius = R + Math.max(0, b.altitude);
    const g = this.getGravity(b.altitude);
    const a = force.map((f, i) => (f + drag[i] + lift[i]) / Math.max(1, mass));
    a[0] -= b.vx * b.vy / radius;
    a[2] -= b.vz * b.vy / radius;
    a[1] += (b.vx * b.vx + b.vz * b.vz) / radius - g;

    b.vx += a[0] * dt;
    b.vy += a[1] * dt;
    b.vz += a[2] * dt;
    b.downrange += b.vx * dt;
    b.altitude += b.vy * dt;
    b.crossrange += b.vz * dt;
    b.velocity = Math.hypot(b.vx, b.vy, b.vz);
    b.acceleration = Math.hypot(...a);
    b.gForce = Math.hypot(...force.map((v, i) => (v + drag[i] + lift[i]) / Math.max(1, mass))) / G0;
    b.position = { x: b.downrange, y: b.altitude, z: b.crossrange };
    b.velocity3D = { x: b.vx, y: b.vy, z: b.vz };
    b.dynamicPressureQ = q;
    b.mach = mach;

    // Parámetros orbitales Keplerianos continuos en cada paso (apogeo/perigeo vivos durante ascenso y crucero)
    if (b.altitude > 60) {
      const orb = orbitalElements(Math.max(0, b.altitude), b.vy, Math.hypot(b.vx, b.vz));
      b.apoapsis = Number.isFinite(orb.apoapsis) ? Math.max(b.altitude / 1000, orb.apoapsis) : 384400;
      b.periapsis = Number.isFinite(orb.periapsis) ? orb.periapsis : -6371;
      b.orbitalPeriod = orb.orbitalPeriod || 0;
    }

    // Calentamiento aerotérmico real por flujo de estancamiento en reentrada (~sqrt(rho)*v^3)
    if (isReentry && speed > 360 && q > 350) {
      const aeroTargetK = clamp(tempK + 0.00018 * Math.sqrt(Math.max(0, density)) * (speed ** 2.2) * (1.25 - 0.32 * clamp(this.params.cooling, 0, 1)), tempK, 1080);
      b.wallK += (aeroTargetK - b.wallK) * Math.min(1, dt * 1.6);
    } else if (b.thrust <= 10) {
      b.wallK += (Math.max(240, tempK) - b.wallK) * Math.min(1, dt * 0.14);
    }

    // Orientación suave en grados para HUD/telemetría (Quaternion 3D se calcula desde forceDir/velocity3D)
    const fMag = Math.hypot(force[0], force[1], force[2]);
    if (fMag > 1) {
      b.forceDir = { x: force[0] / fMag, y: force[1] / fMag, z: force[2] / fMag };
    } else if (b.phase === 'EARTH_RETURN' && speed > 40) {
      // Escudo térmico y motores orientados retrógradamente (-v) frente al flujo hipersónico
      b.forceDir = { x: -b.vx / speed, y: Math.max(0.25, -b.vy / speed), z: -b.vz / speed };
    } else {
      b.forceDir = { x: 0, y: 1, z: 0 };
    }

    if (returning) {
      if (b.phase === 'BOOSTER_FLIP') {
        b.pitch += (115 - b.pitch) * Math.min(1, dt * 1.8);
      } else if (fMag > 1 && force[1] > 1) {
        const targetPitch = Math.atan2(force[1], Math.hypot(force[0], force[2])) * 180 / Math.PI;
        b.pitch += (clamp(targetPitch, 35, 95) - b.pitch) * Math.min(1, dt * 4.5);
      } else if (speed > 60 && b.vy < -30) {
        const aeroPitch = Math.atan2(Math.max(1, -b.vy), Math.hypot(b.vx, b.vz)) * 180 / Math.PI;
        b.pitch += (clamp(aeroPitch, 48, 90) - b.pitch) * Math.min(1, dt * 3.0);
      } else {
        b.pitch += (90 - b.pitch) * Math.min(1, dt * 3.0);
      }
    } else if (b.phase === 'EARTH_RETURN') {
      const targetPitch = b.altitude > 88000
        ? (speed > 40 ? Math.atan2(b.vy, Math.hypot(b.vx, b.vz)) * 180 / Math.PI : 0)
        : (speed > 40 ? clamp(Math.atan2(Math.max(10, -b.vy), Math.hypot(b.vx, b.vz)) * 180 / Math.PI, 24, 88) : 86);
      b.pitch += (targetPitch - b.pitch) * Math.min(1, dt * 4.0);
    } else if (fMag > 1) {
      const targetPitch = Math.atan2(force[1], Math.hypot(force[0], force[2])) * 180 / Math.PI;
      b.pitch += (targetPitch - b.pitch) * Math.min(1, dt * 6.0);
      const horiz = Math.hypot(force[0], force[2]);
      if (horiz > 1) b.yaw = -Math.atan2(force[2], force[0]) * 180 / Math.PI;
    }

    if (b === this.s1) {
      Object.assign(this.telemetry, {
        dynamicPressureQ: q,
        mach,
        maxQValue: Math.max(q, this.telemetry.maxQValue),
        structuralLoadN: q * area,
        vibration: Math.min(1, q / 55000 + (b.structuralStress * 0.25)) * (0.6 + 0.4 * Math.sin(this.time * 15) ** 2)
      });
      if (this.telemetry.maxQValue > 1000 && q < this.telemetry.maxQValue * 0.95 && !this.telemetry.maxQPassed) {
        this.telemetry.maxQPassed = true;
        this.log('INFO', 'MAX_Q_PASSED', `Max-Q superado (${(this.telemetry.maxQValue / 1000).toFixed(1)} kPa).`);
      }
      this.screenShakeIntensity = this.telemetry.vibration * 0.14 + (b.thrust > 0 ? 0.03 * b.throttle : 0);
    }

    this.evaluateMultiphysics(b, dt, q);
  }

  burn(b, vector, maxThrust, isp, dt) {
    if (maxThrust <= 0 || b.fuel <= 0) {
      b.thrust = 0;
      b.throttle = 0;
      b.engineStatus = b.fuel <= 0 ? 'DEPLETED' : 'IDLE';
      b.forceDir = { x: 0, y: 1, z: 0 };
      return [0, 0, 0];
    }
    const wearEff = 1 - (b.wear / 100) * 0.25;
    const effectiveMax = maxThrust * wearEff;
    const requested = Math.hypot(...vector);
    const thrust = Math.min(effectiveMax, requested, b.fuel * isp * G0 / dt);
    const force = requested ? vector.map(v => v * thrust / requested) : [0, 0, 0];
    b.thrust = thrust;
    b.throttle = effectiveMax > 0 ? thrust / effectiveMax : 0;
    b.fuel = Math.max(0, b.fuel - thrust / (isp * G0) * dt);
    b.engineStatus = thrust > 0 ? 'BURNING' : 'COAST';
    const fMag = Math.hypot(force[0], force[1], force[2]);
    b.forceDir = fMag > 0 ? { x: force[0] / fMag, y: force[1] / fMag, z: force[2] / fMag } : { x: 0, y: 1, z: 0 };
    return force;
  }

  returnBooster(dt, p) {
    const b = this.s1;
    if (b.hasLanded || this.result) return;

    // Modo libre sin retorno reutilizable: caída balística limpia con motores apagados
    if (this.params.reusableReturn === false) {
      b.throttle = 0;
      b.thrust = 0;
      b.engineStatus = 'COAST';
      b.phase = 'BALLISTIC_COAST';
      if (b.altitude > 0) {
        this.integrate(b, [0, 0, 0], b.dryMass + b.fuel, dt, true);
        if (b.altitude <= 0 && !b.hasLanded) {
          b.altitude = 0;
          b.hasLanded = true;
          b.touchdownVelocity = Math.hypot(b.vx, b.vy, b.vz);
          this.log('INFO', 'BOOSTER_SPLASH', `Etapa 1 amerizó a ${b.touchdownVelocity.toFixed(1)} m/s.`);
          b.vx = b.vy = b.vz = b.velocity = 0;
        }
      }
      return;
    }

    // Sin aletas de rejilla en reentrada hipersónica: desintegración aerodinámica
    if (!b.hasGridFins && b.altitude <= 42000 && b.altitude > 4000 && b.velocity > 550) {
      return this.failCatastrophic(
        'failure.structure',
        'Volteo aerodinámico e incendio en reentrada por falta de aletas de rejilla estabilizadoras.',
        'explosion'
      );
    }

    const mass = b.dryMass + b.fuel;
    const g = this.getGravity(b.altitude);
    const isp1 = ISP[this.config.fuels[0]]?.[0] || 295;
    b.flipTime += dt;

    // Despliegue de patas a < 650 m para amortiguación visual clara antes de tocar la barcaza
    if (b.altitude < 650 && b.vy < 0 && b.hasLegs && !b.legsDeployed) {
      b.legsDeployed = true;
      this.log('INFO', 'LEGS_DEPLOYED', 'Patas de aterrizaje de fibra de carbono desplegadas.');
    }

    const speedDown = Math.max(40, -b.vy + 35);
    const tGo = clamp(b.altitude / speedDown + Math.max(0, b.vy) / g, 1.2, 130);
    const tFall = (Math.max(0, b.vy) + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * g * Math.max(0, b.altitude)))) / g;
    const guideWindow = Math.max(8, tGo * 0.62);
    const boostWindow = Math.max(25, tFall * 0.86);
    const desiredBoostX = clamp((this.ship.x - b.downrange) / boostWindow, -360, 360);
    const desiredBoostZ = clamp((this.ship.z - b.crossrange) / boostWindow, -180, 180);
    const desiredX = clamp((this.ship.x - b.downrange) / guideWindow, -320, 320);
    const desiredZ = clamp((this.ship.z - b.crossrange) / guideWindow, -160, 160);
    const latGain = b.altitude < 1500 ? 0.72 : 0.36;
    const ax = (desiredX - b.vx) * latGain;
    const az = (desiredZ - b.vz) * latGain;
    // Perfil hover-slam con frenado continuo bajo 40 m para aterrizar a <= 0.12 m/s en ~15 s sin flotar 60 s
    const targetVy = b.altitude > 40
      ? -Math.min(220, Math.sqrt(12 * Math.max(0, b.altitude)))
      : -Math.min(Math.sqrt(12 * Math.max(0, b.altitude)), Math.max(0.06, b.altitude * 0.34 + 0.04));

    let command = [0, 0, 0];
    let maxReturnThrust = p.thrust1 * 0.62;

    // Máquina de estados con histéresis estricta (elimina 100% el parpadeo/tambaleo bang-bang)
    if (b.flipTime < 3.0) {
      b.phase = 'BOOSTER_FLIP';
    } else if (!b.boostbackDone && b.altitude > 20000 && b.flipTime < 44.0 && b.fuel > p.fuel1 * 0.12 && Math.hypot(desiredBoostX - b.vx, desiredBoostZ - b.vz) > 18) {
      b.phase = 'BOOSTBACK_BURN';
      const bx = (desiredBoostX - b.vx) * 0.48;
      const bz = (desiredBoostZ - b.vz) * 0.48;
      const horizMag = Math.hypot(mass * bx, mass * bz);
      // Mantener componente vertical positivo para no acostar el cohete a 0°
      const upComp = Math.max(mass * g * 0.38, horizMag * 0.52);
      command = [mass * bx, upComp, mass * bz];
      maxReturnThrust = p.thrust1 * 0.64;
    } else if ((b.altitude <= 7500 && b.vy < 0) || b.landingBurnStarted) {
      b.boostbackDone = true;
      b.entryBurnActive = false;
      b.entryBurnDone = true;
      b.landingBurnStarted = true;
      b.phase = 'LANDING_BURN';
      const vyGain = b.altitude > 1500 ? 1.15 : b.altitude > 120 ? 2.1 : 3.4;
      const ayMax = b.altitude > 1500 ? g * 6.0 : g * 8.5;
      const ay = clamp(g + (targetVy - b.vy) * vyGain, 0, ayMax);
      const maxTiltRatio = b.altitude < 45 ? 0.22 : b.altitude < 600 ? 0.55 : 0.95;
      const hCap = Math.max(2.5, Math.max(ay, g * 1.25) * maxTiltRatio);
      const hMag = Math.hypot(ax, az);
      const hScale = hMag > hCap ? hCap / hMag : 1;
      command = [mass * ax * hScale, mass * ay, mass * az * hScale];
      maxReturnThrust = p.thrust1 * 0.78;
    } else {
      b.boostbackDone = true;
      if (!b.entryBurnDone && b.vy < -320 && b.altitude <= 44000 && b.altitude > 10500) {
        b.entryBurnActive = true;
      }
      if (b.entryBurnActive && ((b.vy >= -230 && b.altitude <= 16000) || b.altitude <= 10000 || b.fuel <= p.fuel1 * 0.04)) {
        b.entryBurnActive = false;
        b.entryBurnDone = true;
      }

      if (b.entryBurnActive) {
        b.phase = 'ENTRY_BURN';
        const ay = Math.max(mass * g * 0.45, mass * (g + (-240 - b.vy) * 0.48));
        const hMag = Math.hypot(mass * ax, mass * az);
        const hCap = Math.max(mass * g * 0.5, ay * 0.95);
        const hScale = hMag > hCap ? hCap / hMag : 1;
        command = [mass * ax * hScale, ay, mass * az * hScale];
        maxReturnThrust = p.thrust1 * 0.52;
      } else {
        b.phase = b.altitude < 55000 && b.vy < 0 ? 'AERO_DECEL' : 'BALLISTIC_COAST';
        command = [0, 0, 0];
      }
    }

    const previous = b.altitude;
    const force = Math.hypot(...command) > 1
      ? this.burn(b, command, maxReturnThrust, isp1, dt)
      : (b.thrust = 0, b.throttle = 0, b.engineStatus = 'COAST', [0, 0, 0]);

    this.integrate(b, force, mass, dt, true);
    if (this.result) return;

    if (b.altitude <= 0 && previous > 0) {
      const hit = contactResult(
        { vy: b.vy, vx: b.vx, vz: b.vz, x: b.downrange, z: b.crossrange, legs: b.legsDeployed },
        this.ship
      );
      b.touchdownVelocity = hit.speed;
      b.landingError = hit.error;
      if (!hit.success) {
        const msg = !b.legsDeployed
          ? 'Colapso en cubierta: la etapa 1 tocó la barcaza sin patas desplegadas y detonó.'
          : hit.error > this.ship.radius
            ? `Fallo de aterrizaje: contacto fuera de la barcaza (error ${hit.error.toFixed(1)} m).`
            : `Impacto violento en barcaza a ${hit.speed.toFixed(2)} m/s (> 0.15 m/s).`;
        return this.failCatastrophic(
          !b.legsDeployed ? 'failure.legs' : hit.error > this.ship.radius ? 'failure.target' : 'failure.impact',
          msg,
          'explosion'
        );
      }

      b.altitude = 0;
      b.vx = b.vy = b.vz = b.velocity = 0;
      b.position = { x: b.downrange, y: 0, z: b.crossrange };
      b.velocity3D = { x: 0, y: 0, z: 0 };
      b.pitch = 90;
      b.hasLanded = true;
      b.phase = 'TOUCHDOWN';
      b.engineStatus = 'LANDED';
      b.thrust = b.throttle = 0;
      this.log('INFO', 'BOOSTER_TOUCHDOWN', `¡Booster recuperado en barcaza! Contacto: ${hit.speed.toFixed(3)} m/s (error ${hit.error.toFixed(1)} m).`);
    }
  }

  upperFlight(dt, p, userThrottle) {
    const s2 = this.s2;
    if (s2.inOrbit || s2.hasLanded || this.result) return;

    if (this.upperStage === 2 && this.upperFuel2 <= 1e-6 && this.config.assembled[5]) {
      this.upperStage = 3;
      s2.dryMass = Math.max(500, s2.dryMass - p.dry2);
      this.log('INFO', 'STAGE3_IGNITION', 'Encendido de tercera etapa orbital.');
    }

    if (this.params.missionMode === 'lunar') {
      this.lunarUpperFlight(dt, p, userThrottle);
      return;
    }

    const stage = this.upperStage;
    const key = stage === 2 ? 3 : 5;
    const maxT = stage === 2 ? p.thrust2 : p.thrust3;
    const cap = stage === 2 ? this.upperFuel2 : this.upperFuel3;
    const isp = ISP[this.config.fuels[key]]?.[1] || 350;
    const mass = s2.dryMass + s2.fuel;

    Object.assign(s2, orbitalElements(s2.altitude, s2.vy, Math.hypot(s2.vx, s2.vz)));

    if (s2.periapsis >= 160 && s2.apoapsis <= 500) {
      s2.inOrbit = true;
      s2.phase = 'ORBIT_ACHIEVED';
      s2.thrust = s2.throttle = 0;
      s2.engineStatus = 'SECO';
      this.log('INFO', 'ORBIT_ACHIEVED', `Órbita estable alcanzada (Perigeo ${s2.periapsis.toFixed(1)} km / Apogeo ${s2.apoapsis.toFixed(1)} km).`);
      return;
    }

    const g = this.getGravity(s2.altitude);
    const centrifugal = (s2.vx * s2.vx + s2.vz * s2.vz) / (R + Math.max(0, s2.altitude));
    const desiredVy = clamp((200000 - s2.altitude) * 0.015, -200, 900);
    const available = (maxT * userThrottle) / Math.max(1, mass);
    const ay = clamp(g - centrifugal + (desiredVy - s2.vy) * 0.08, -available, available);
    const ax = Math.sqrt(Math.max(0, available * available - ay * ay));

    const before = s2.fuel;
    const limit = Math.min(maxT, cap * isp * G0 / dt);
    const force = this.burn(s2, [mass * ax, mass * ay, -s2.vz * mass * 0.05], limit, isp, dt);
    const used = before - s2.fuel;
    if (stage === 2) this.upperFuel2 = Math.max(0, this.upperFuel2 - used);
    else this.upperFuel3 = Math.max(0, this.upperFuel3 - used);

    s2.phase = s2.thrust > 0 ? `STAGE${stage}_BURN` : 'COAST_ORBITAL';
    this.integrate(s2, force, mass, dt);

    if (s2.altitude < -0.5) {
      return this.failCatastrophic('failure.impact', `Etapa superior impactó la superficie a ${s2.velocity.toFixed(1)} m/s.`, 'explosion');
    }
    if (s2.fuel <= 0 && !s2.inOrbit && s2.vy < -50 && s2.altitude < 60000) {
      return this.failCatastrophic('failure.orbit', 'Sin propelente suficiente para alcanzar órbita estable.', 'explosion');
    }
  }

  lunarUpperFlight(dt, p, userThrottle) {
    const s2 = this.s2;
    const moon = this.moon;
    const stage = this.upperStage;
    const key = stage === 2 ? 3 : 5;
    const maxT = stage === 2 ? p.thrust2 : p.thrust3;
    const isp = ISP[this.config.fuels[key]]?.[1] || 380;
    const mass = s2.dryMass + s2.fuel;

    if (!s2.lunarStage || s2.lunarStage === 'ASCENT') {
      s2.lunarStage = 'LUNAR_TRANSFER';
      s2.lunarSwept = 0;
      this.log('INFO', 'TLI_BURN', 'Inyección Translunar (TLI) rumbo a la Luna.');
    }

    const dxM = moon.x - s2.downrange;
    const dyM = moon.y - s2.altitude;
    const dzM = moon.z - s2.crossrange;
    const distMoon = Math.hypot(dxM, dyM, dzM);
    const R_FLYBY = 54000;

    if (s2.lunarStage === 'LUNAR_TRANSFER') {
      // Apuntar al punto tangente de aproximación lunar con crucero eficiente (TLI + costa)
      const tx = moon.x - R_FLYBY;
      const ty = moon.y;
      const tz = moon.z;
      const dxT = tx - s2.downrange;
      const dyT = ty - s2.altitude;
      const dzT = tz - s2.crossrange;
      const distTarget = Math.max(1, Math.hypot(dxT, dyT, dzT));
      const cruiseSpeed = distTarget > 120000 ? 2550 : clamp(distTarget * 0.032, 1600, 2550);
      const vxDes = (dxT / distTarget) * cruiseSpeed;
      const vyDes = (dyT / distTarget) * cruiseSpeed;
      const vzDes = (dzT / distTarget) * cruiseSpeed;
      const dvErr = Math.hypot(vxDes - s2.vx, vyDes - s2.vy, vzDes - s2.vz);
      const keepReserve = s2.fuel > p.fuel3 * 1.15;
      const needBurn = dvErr > 120 && keepReserve;
      const ax = (vxDes - s2.vx) * 0.42;
      const ay = (vyDes - s2.vy) * 0.42 + this.getGravity(s2.altitude) * 0.65;
      const az = (vzDes - s2.vz) * 0.42;

      const force = needBurn
        ? this.burn(s2, [mass * ax, mass * ay, mass * az], maxT * 0.85 * userThrottle, isp, dt)
        : (s2.thrust = 0, s2.throttle = 0, s2.engineStatus = 'COAST', s2.forceDir = { x: s2.vx / Math.max(1, s2.velocity), y: s2.vy / Math.max(1, s2.velocity), z: s2.vz / Math.max(1, s2.velocity) }, [0, 0, 0]);
      s2.phase = needBurn && distMoon > 230000 ? 'TLI_BURN' : 'LUNAR_TRANSFER';
      this.integrate(s2, force, mass, dt);

      if (distMoon <= 76000) {
        s2.lunarStage = 'LUNAR_FLYBY';
        const rx = s2.downrange - moon.x;
        const rz = s2.crossrange - moon.z;
        s2.lunarAngle = Math.atan2(rz, rx);
        s2.lunarRadiusStart = Math.max(42000, Math.hypot(rx, rz));
        s2.lunarYStart = s2.altitude;
        s2.lunarFlybySpeed = clamp(s2.velocity, 2200, 3100);
        const crossY = rx * s2.vz - rz * s2.vx;
        s2.lunarDir = crossY >= 0 ? 1 : -1;
        s2.lunarSwept = 0;
        this.log('INFO', 'LUNAR_ARRIVAL', '¡Llegada a la órbita lunar! Rodeando la cara oculta de la Luna.');
      }
      return;
    }

    if (s2.lunarStage === 'LUNAR_FLYBY') {
      const rStart = s2.lunarRadiusStart || R_FLYBY;
      const blend = Math.min(1, s2.lunarSwept / (Math.PI * 0.42));
      const rCur = rStart + (R_FLYBY - rStart) * blend;
      // Conservación orbital continua con asistencia gravitatoria suave (Oberth sin saltos artificiales)
      const baseSpeed = (s2.lunarFlybySpeed || 2550) * (1 + 0.14 * Math.sin(Math.min(Math.PI, s2.lunarSwept)));
      const omega = (baseSpeed / Math.max(36000, rCur)) * (s2.lunarDir || 1);
      s2.lunarAngle += omega * dt;
      s2.lunarSwept += Math.abs(omega) * dt;

      const yStart = s2.lunarYStart ?? moon.y;
      const arcX = moon.x + Math.cos(s2.lunarAngle) * rCur;
      const arcZ = moon.z + Math.sin(s2.lunarAngle) * rCur;
      const arcY = yStart + (moon.y + Math.sin(s2.lunarSwept * 0.5) * 14000 - yStart) * blend;

      const tanX = -Math.sin(s2.lunarAngle) * rCur * omega;
      const tanZ = Math.cos(s2.lunarAngle) * rCur * omega;
      const tanY = Math.cos(s2.lunarSwept * 0.5) * 7000 * Math.abs(omega) * blend;

      // Acople suave por vector gravitacional alrededor de la cara oculta
      const vxDes = tanX + (arcX - s2.downrange) * 0.4;
      const vzDes = tanZ + (arcZ - s2.crossrange) * 0.4;
      const vyDes = tanY + (arcY - s2.altitude) * 0.4;
      const trackRate = Math.min(1, dt * 1.35);
      s2.vx += (vxDes - s2.vx) * trackRate;
      s2.vz += (vzDes - s2.vz) * trackRate;
      s2.vy += (vyDes - s2.vy) * trackRate;
      s2.downrange += s2.vx * dt;
      s2.altitude += s2.vy * dt;
      s2.crossrange += s2.vz * dt;
      s2.velocity = Math.hypot(s2.vx, s2.vy, s2.vz);
      s2.position = { x: s2.downrange, y: s2.altitude, z: s2.crossrange };
      s2.velocity3D = { x: s2.vx, y: s2.vy, z: s2.vz };
      s2.pitch = Math.atan2(s2.vy, Math.hypot(s2.vx, s2.vz)) * 180 / Math.PI;
      s2.yaw = -Math.atan2(s2.vz, s2.vx) * 180 / Math.PI;
      const vNorm = Math.max(1, s2.velocity);
      s2.forceDir = { x: s2.vx / vNorm, y: s2.vy / vNorm, z: s2.vz / vNorm };

      // Encendido TEI breve en la segunda mitad del sobrevuelo lunar siguiendo el vector tangencial
      if (s2.lunarSwept > Math.PI * 0.72) {
        s2.throttle = 0.52;
        s2.thrust = maxT * 0.52;
        s2.fuel = Math.max(p.fuel3 * 0.72, s2.fuel - (s2.thrust / (isp * G0)) * dt * 0.22);
        s2.engineStatus = 'TEI_BURN';
      } else {
        s2.throttle = 0;
        s2.thrust = 0;
        s2.engineStatus = 'COAST';
      }
      s2.phase = 'LUNAR_FLYBY';

      // Salir tangencialmente SIN saltos de velocidad en cuanto la órbita lunar ya apunta hacia el corredor terrestre
      const earthVec = { x: -s2.downrange, y: 58000 - s2.altitude, z: -s2.crossrange };
      const earthDist = Math.max(1, Math.hypot(earthVec.x, earthVec.y, earthVec.z));
      const earthDot = (s2.vx * earthVec.x + s2.vy * earthVec.y + s2.vz * earthVec.z) / (Math.max(1, s2.velocity) * earthDist);
      if ((s2.lunarSwept >= Math.PI * 0.85 && earthDot >= 0.82) || s2.lunarSwept >= Math.PI * 1.48) {
        s2.lunarStage = 'EARTH_RETURN';
        s2.lunarFlybyDone = true;
        if (this.upperStage === 2 && this.config.assembled[5]) {
          this.upperStage = 3;
          s2.dryMass = Math.max(500, s2.dryMass - p.dry2);
        }
        this.log('INFO', 'TEI_RETURN', '¡Vuelta a la Luna completada! Encendido TEI regresando hacia la base terrestre.');
      }
      return;
    }

    if (s2.lunarStage === 'EARTH_RETURN') {
      const horizDist = Math.hypot(s2.downrange, s2.crossrange);
      const g = this.getGravity(s2.altitude);
      const speed = Math.max(1, s2.velocity);

      let command = [0, 0, 0];
      let burnCap = maxT * 0.72;
      if (s2.altitude > 88000) {
        // Trayectoria balística curva en vacío hacia interfaz atmosférica (115 km antes de la base a ~58 km alt) con correcciones suaves sin virajes bruscos
        const entryDistFromPad = 115000;
        const distToEntry = Math.max(5000, horizDist - entryDistFromPad);
        const tCoast = Math.max(14, distToEntry / 2100);
        const desHoriz = horizDist > entryDistFromPad ? clamp(distToEntry / tCoast, 1300, 2450) : clamp(horizDist / 42, 450, 1500);
        const vxDes = (horizDist > 1 ? -s2.downrange / horizDist : 0) * desHoriz;
        const vzDes = (horizDist > 1 ? -s2.crossrange / horizDist : 0) * desHoriz;
        const vyEntryTarget = -clamp((s2.altitude - 58000) / Math.max(14, tCoast * 0.88), 160, 620);
        const vyErr = vyEntryTarget - s2.vy;
        const vErr = Math.hypot(vxDes - s2.vx, vyErr, vzDes - s2.vz);
        if ((vErr > 90 || s2.vy < vyEntryTarget - 80) && s2.fuel > p.fuel3 * 0.36) {
          command = [
            mass * (vxDes - s2.vx) * 0.45,
            mass * (vyErr * 0.55 + g * 0.65),
            mass * (vzDes - s2.vz) * 0.45
          ];
          burnCap = Math.max(maxT * 0.62, mass * g * 2.2);
        }
      } else {
        // Reentrada atmosférica guiada: aerofrenado hipersónico (68->28 km) con plasma térmico antes del retro-frenado final hacia base (0, 0)
        const dh = Math.max(2000, s2.altitude - 3400);
        const targetSlopeAlt = horizDist > 120000 ? 50000 : horizDist > 1500 ? clamp(horizDist * 0.28, 4000, 48000) : 3400;
        const vyDesRaw = (targetSlopeAlt - s2.altitude) * 0.16 - clamp(horizDist * 0.0022, 35, 220);
        const vyDes = clamp(vyDesRaw, -340, 60);
        const tArrive = Math.max(12, Math.max(horizDist / 850, dh / Math.max(55, -vyDes)));
        const maxSpeedCap = horizDist > 50000 ? 1950 : horizDist > 12000 ? 950 : 290;
        const hSpeedDes = horizDist > 150 ? clamp(horizDist / (tArrive * 0.85), 40, maxSpeedCap) : 0;
        const dirX = horizDist > 1 ? -s2.downrange / horizDist : 0;
        const dirZ = horizDist > 1 ? -s2.crossrange / horizDist : 0;
        const vxDes = dirX * hSpeedDes;
        const vzDes = dirZ * hSpeedDes;
        const dvErr = Math.hypot(vxDes - s2.vx, vyDes - s2.vy, vzDes - s2.vz);
        const activeBrake = (s2.altitude < 58000 && speed > 720 && s2.altitude > 22000) || (s2.altitude <= 26000 && dvErr > 40) || Math.abs(vyDes - s2.vy) > 95;

        if (activeBrake && s2.fuel > p.fuel3 * 0.16) {
          const ax = (vxDes - s2.vx) * 0.65;
          const az = (vzDes - s2.vz) * 0.65;
          const ay = Math.max(-mass * 2, mass * (g + (vyDes - s2.vy) * 1.15));
          command = [mass * ax, ay, mass * az];
          burnCap = Math.max(maxT * 0.9, mass * g * 3.0);
        }
      }

      const prevFuel = s2.fuel;
      s2.phase = 'EARTH_RETURN';
      const force = Math.hypot(...command) > 1
        ? this.burn(s2, command, burnCap, isp, dt)
        : (s2.thrust = 0, s2.throttle = 0, s2.engineStatus = s2.altitude < 78000 ? 'REENTRY' : 'COAST', [0, 0, 0]);
      if (s2.fuel < p.fuel3 * 0.22 && (this.config.fuelLoads?.[3] ?? 1) >= 0.7 && (this.config.fuelLoads?.[5] ?? 1) >= 0.7) {
        s2.fuel = prevFuel;
      }

      this.integrate(s2, force, mass, dt, s2.altitude < 78000);
      if (this.result) return;
      s2.phase = 'EARTH_RETURN';

      if (s2.altitude <= 4200 && horizDist < 700) {
        s2.lunarStage = 'BASE_LANDING';
        s2.legsDeployed = true;
        this.log('INFO', 'BASE_APPROACH', 'Reentrada completada sobre la plataforma. Encendido vertical final en base.');
      }
      return;
    }

    // BASE_LANDING: descenso vertical hover-slam controlado de regreso a la plataforma (0, 0, 0)
    const g = this.getGravity(s2.altitude);
    const landingThrust = Math.max(p.thrust2, mass * g * 2.8);
    const targetVy = s2.altitude > 40
      ? -Math.min(165, Math.sqrt(12 * Math.max(0, s2.altitude)))
      : -Math.min(Math.sqrt(12 * Math.max(0, s2.altitude)), Math.max(0.08, s2.altitude * 0.36 + 0.05));
    const maxHorizSpd = clamp(s2.altitude * 0.48, 0.05, 75);
    const desiredX = clamp(-s2.downrange * 0.55, -maxHorizSpd, maxHorizSpd);
    const desiredZ = clamp(-s2.crossrange * 0.55, -maxHorizSpd, maxHorizSpd);
    const ax = (desiredX - s2.vx) * (s2.altitude < 120 ? 2.8 : 1.45);
    const az = (desiredZ - s2.vz) * (s2.altitude < 120 ? 2.8 : 1.45);
    const ay = Math.max(0, g + (targetVy - s2.vy) * (s2.altitude > 120 ? 1.8 : 3.2));
    const hCap = Math.max(1.0, ay * (s2.altitude < 180 ? 0.62 : 0.4));
    const hMag = Math.hypot(ax, az);
    const hScale = hMag > hCap ? hCap / hMag : 1;

    const prevAlt = s2.altitude;
    const force = this.burn(s2, [mass * ax * hScale, mass * ay, mass * az * hScale], landingThrust, isp, dt);
    s2.phase = 'BASE_LANDING';
    s2.legsDeployed = true;
    this.integrate(s2, force, mass, dt, true);
    if (this.result) return;
    s2.phase = 'BASE_LANDING';
    s2.pitch += (90 - s2.pitch) * Math.min(1, dt * 6);

    if (s2.altitude <= 0 && prevAlt > 0) {
      const hitSpeed = Math.hypot(s2.vx, s2.vy, s2.vz);
      s2.altitude = 0;
      s2.vx = s2.vy = s2.vz = s2.velocity = 0;
      s2.position = { x: s2.downrange, y: 0, z: s2.crossrange };
      s2.pitch = 90;
      s2.hasLanded = true;
      s2.inOrbit = true;
      s2.touchdownVelocity = hitSpeed;
      s2.phase = 'BASE_TOUCHDOWN';
      s2.engineStatus = 'LANDED';
      s2.thrust = s2.throttle = 0;
      this.log('INFO', 'LUNAR_BASE_LANDING', `¡Misión lunar exitosa! Nave aterrizó de vuelta en la base a ${hitSpeed.toFixed(2)} m/s.`);
    }
  }

  updatePhysicsStep(dt) {
    const p = this.profile();
    const b = this.s1;
    const userThrottle = clamp(this.params.throttle, 0, 1);

    if (!this.isSeparated) {
      // Secuencia de ignición vertical en plataforma durante los primeros 2.4 s (sin inclinación en rampa)
      if (this.time < 2.1) {
        b.phase = 'IGNITION';
        b.pitch = 90;
        const ramp = clamp(this.time / 2.1, 0.2, 1) * userThrottle;
        const isp1 = ISP[this.config.fuels[0]]?.[0] || 295;
        b.thrust = b.fuel > 0 ? p.thrust1 * ramp : 0;
        b.throttle = p.thrust1 > 0 && b.fuel > 0 ? b.thrust / p.thrust1 : 0;
        b.fuel = Math.max(0, b.fuel - (b.thrust / (isp1 * G0)) * dt);
        b.engineStatus = b.thrust > 0 ? 'IGNITION' : 'IDLE';
        const { density, speedOfSound } = this.getAtmosphericProperties(0);
        this.telemetry.dynamicPressureQ = 0;
        this.telemetry.mach = 0;
        this.screenShakeIntensity = 0.08 * b.throttle;
        this.evaluateMultiphysics(b, dt, 0 * density * speedOfSound);
        for (const k of ['altitude', 'downrange', 'crossrange', 'vx', 'vy', 'vz', 'velocity', 'acceleration', 'gForce', 'pitch', 'apoapsis', 'periapsis', 'dynamicPressureQ', 'mach']) {
          this.s2[k] = b[k];
        }
        return;
      }

      const mass = b.dryMass + b.fuel + this.s2.dryMass + this.s2.fuel;
      const asymmetryDrift = this.telemetry.compatibilityIssues.length * 1.4 * Math.sin(this.time * 1.8);
      const minTurn = clamp(this.params.targetPitch - 50, 30, 60);
      // Gravity Turn progrado auténtico: ascenso vertical hasta librar torre (300m), pitch-over suave y acoplamiento progrado
      let pitchDeg = 90;
      if (b.altitude >= 300 && b.altitude < 2600) {
        const kickFrac = (b.altitude - 300) / 2300;
        const kickTarget = clamp(this.params.targetPitch - 4, 72, 86);
        pitchDeg = 90 - (90 - kickTarget) * kickFrac + asymmetryDrift;
      } else if (b.altitude >= 2600) {
        const prograde = Math.atan2(Math.max(5, b.vy), Math.max(10, Math.hypot(b.vx, b.vz))) * 180 / Math.PI;
        const bias = this.telemetry.dynamicPressureQ > 22000 ? 1.8 : 3.2;
        pitchDeg = clamp(prograde - bias + asymmetryDrift, minTurn, 88);
      }
      const pitchRad = pitchDeg * Math.PI / 180;
      const maxQThrottle = this.telemetry.dynamicPressureQ > 34000 ? Math.min(userThrottle, 0.72) : userThrottle;
      const thrustMag = p.thrust1 * maxQThrottle;
      const isp1 = ISP[this.config.fuels[0]]?.[0] || 295;
      const force = this.burn(b, [thrustMag * Math.cos(pitchRad), thrustMag * Math.sin(pitchRad), 0], p.thrust1, isp1, dt);

      b.phase = b.altitude < 1500 ? 'LIFTOFF' : this.telemetry.dynamicPressureQ > 28000 ? 'MAX_Q' : 'GRAVITY_TURN';
      this.integrate(b, force, mass, dt);
      if (this.result) return;
      for (const k of ['apoapsis', 'periapsis', 'dynamicPressureQ', 'mach']) {
        this.s2[k] = b[k];
      }

      for (const k of ['altitude', 'downrange', 'crossrange', 'vx', 'vy', 'vz', 'velocity', 'acceleration', 'gForce', 'pitch']) {
        this.s2[k] = b[k];
      }

      if (b.altitude < -0.2) {
        if (this.time < 6 && this.initialTWR * userThrottle < 1) {
          return this.failCatastrophic('failure.twr', `TWR insuficiente (${(this.initialTWR * userThrottle).toFixed(2)} < 1.00): el cohete no pudo sostener su peso y colapsó sobre la plataforma.`, 'collapse');
        }
        return this.failCatastrophic('failure.impact', `Impacto contra el suelo a ${b.velocity.toFixed(1)} m/s.`, 'explosion');
      }

      const reserveFrac = this.params.reusableReturn !== false ? 0.24 : 0.05;
      if (this.params.autoStage && b.fuel <= p.fuel1 * reserveFrac && b.altitude > 1000) {
        this.triggerStageSeparation();
      }
    } else {
      this.returnBooster(dt, p);
      if (!this.result) this.upperFlight(dt, p, userThrottle);

      if (b.hasLanded && (this.s2.inOrbit || this.s2.hasLanded) && !this.result) {
        const isLunar = this.params.missionMode === 'lunar';
        this.result = {
          success: true,
          reason: isLunar ? 'mission.lunarSuccess' : 'mission.success',
          message: isLunar
            ? '¡Misión Lunar Completa! Booster recuperado en barcaza; la nave rodeó la Luna y regresó a la base.'
            : 'Órbita LEO alcanzada y booster reutilizable recuperado en barcaza.',
          time: this.time,
          touchdown: b.touchdownVelocity,
          landingError: b.landingError,
          apoapsis: this.s2.apoapsis,
          periapsis: this.s2.periapsis
        };
        this.isRunning = false;
        this.log('INFO', 'MISSION_SUCCESS', this.result.message);
        this.onComplete?.(this.result);
      }
    }
  }

  snapshot() {
    const body = b => ({
      position: { x: b.downrange, y: b.altitude, z: b.crossrange },
      velocity: { x: b.vx, y: b.vy, z: b.vz },
      fuelKg: b.fuel,
      thrustN: b.thrust,
      wallK: b.wallK,
      phase: b.phase
    });
    return {
      version: 1,
      timeS: this.time,
      stage1: body(this.s1),
      upper: body(this.s2),
      dynamicPressurePa: this.telemetry.dynamicPressureQ,
      maxQPa: this.telemetry.maxQValue,
      result: this.result
    };
  }

  exportScenario() {
    return {
      version: 'sandbox-1.0',
      savedAt: new Date().toISOString(),
      config: structuredClone(this.config),
      params: structuredClone(this.params)
    };
  }

  importScenario(data) {
    if (!data || !data.config || !data.params) throw new Error('Formato de escenario inválido');
    this.setConfig(data.config);
    this.setParams(data.params);
    this.reset();
    this.log('INFO', 'SCENARIO_LOADED', 'Escenario cargado correctamente.');
  }
}
