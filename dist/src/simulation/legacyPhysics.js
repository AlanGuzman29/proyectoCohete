/**
 * Motor de física orbital y dinámica de fallos realistas
 * Incorpora cálculo cinemático de TWR, leyes de Tsiolkovsky, arrastre barométrico,
 * y modos de fallo derivados del ensamblaje del cohete (VAB) y tipo de propelente.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

import { FUEL_TYPES, STAGE1_PARTS, STAGE2_PARTS } from './stages.js';

export const FLIGHT_PHASES = {
  PRE_LAUNCH: 'PRE_LAUNCH',
  IGNITION: 'IGNITION',
  LIFTOFF: 'LIFTOFF',
  GRAVITY_TURN: 'GRAVITY_TURN',
  MAX_Q: 'MAX_Q',
  MECO: 'MECO',
  STAGE_SEPARATION: 'STAGE_SEPARATION',

  // Fases de Etapa 2
  STAGE2_IGNITION: 'STAGE2_IGNITION',
  STAGE2_ACCEL: 'STAGE2_ACCEL',
  FAIRING_SEP: 'FAIRING_SEP',
  ORBITAL_INSERTION: 'ORBITAL_INSERTION',
  SECO: 'SECO',
  ORBIT_ACHIEVED: 'ORBIT_ACHIEVED',

  // Fases de Etapa 1
  BOOSTER_FLIP: 'BOOSTER_FLIP',
  BOOSTBACK_BURN: 'BOOSTBACK_BURN',
  BALLISTIC_COAST: 'BALLISTIC_COAST',
  ENTRY_BURN: 'ENTRY_BURN',
  AERO_DECEL: 'AERO_DECEL',
  LANDING_BURN: 'LANDING_BURN',
  LEGS_DEPLOY: 'LEGS_DEPLOY',
  TOUCHDOWN: 'TOUCHDOWN',

  // Modos de Fallo
  STUCK_ON_PAD: 'STUCK_ON_PAD',
  EXPLOSION_RUD: 'EXPLOSION_RUD',
  AERO_BREAKUP: 'AERO_BREAKUP',
  DRONE_SHIP_CRASH: 'DRONE_SHIP_CRASH',
  ORBIT_DECAY_FALL: 'ORBIT_DECAY_FALL'
};

export class RocketPhysicsEngine {
  constructor(config = null) {
    this.config = config || this.getDefaultConfig();
    this.reset();
  }

  getDefaultConfig() {
    return {
      fuelType: 'KEROLOX',
      s1Tank: 'STANDARD',
      s1Engine: 'MERLIN_9X',
      s1GridFins: 'TITANIUM',
      s1Legs: 'DEPLOYABLE',
      s2Tank: 'STANDARD',
      s2Engine: 'MVAC_KEROLOX',
      s2Payload: 'DINSAR_SATELLITE'
    };
  }

  setConfig(newConfig) {
    this.config = Object.assign({}, this.config, newConfig);
    this.reset();
  }

  reset() {
    this.time = 0;
    this.dt = 0.05;
    this.timeScale = 1.0;
    this.isRunning = false;
    this.isSeparated = false;
    this.hasExploded = false;
    this.failureReason = null;
    this.screenShakeIntensity = 0;

    // Obtener referencias de componentes seleccionados
    const fuel = FUEL_TYPES[this.config.fuelType] || FUEL_TYPES.KEROLOX;
    const s1Tank = STAGE1_PARTS.tanks[this.config.s1Tank] || STAGE1_PARTS.tanks.STANDARD;
    const s1Engine = STAGE1_PARTS.engines[this.config.s1Engine] || STAGE1_PARTS.engines.MERLIN_9X;
    const s1GridFins = STAGE1_PARTS.gridFins[this.config.s1GridFins] || STAGE1_PARTS.gridFins.TITANIUM;
    const s1Legs = STAGE1_PARTS.legs[this.config.s1Legs] || STAGE1_PARTS.legs.DEPLOYABLE;

    const s2Tank = STAGE2_PARTS.tanks[this.config.s2Tank] || STAGE2_PARTS.tanks.STANDARD;
    const s2Engine = STAGE2_PARTS.engines[this.config.s2Engine] || STAGE2_PARTS.engines.MVAC_KEROLOX;
    const s2Payload = STAGE2_PARTS.payloads[this.config.s2Payload] || STAGE2_PARTS.payloads.DINSAR_SATELLITE;

    // Calcular masas iniciales
    const s1Dry = s1Tank.dryMass + s1Engine.mass + s1GridFins.mass + s1Legs.mass;
    const s2Dry = s2Tank.dryMass + s2Engine.mass + s2Payload.mass + s2Payload.fairingMass;

    this.s1 = {
      altitude: 0,
      downrange: 0,
      vx: 0,
      vy: 0,
      velocity: 0,
      acceleration: 0,
      gForce: 1.0,
      pitch: 90.0,
      fuel: s1Tank.fuelCapacity,
      fuelCapacity: s1Tank.fuelCapacity,
      dryMass: s1Dry,
      thrust: 0,
      throttle: 0,
      engineStatus: 'IDLE',
      phase: FLIGHT_PHASES.PRE_LAUNCH,
      legsDeployed: false,
      gridFinsActive: false,
      hasLanded: false,
      touchdownVelocity: 0,
      hasGridFins: s1GridFins.hasGridFins,
      hasLegs: s1Legs.hasLegs
    };

    this.s2 = {
      altitude: 0,
      downrange: 0,
      vx: 0,
      vy: 0,
      velocity: 0,
      acceleration: 0,
      gForce: 1.0,
      pitch: 90.0,
      fuel: s2Tank.fuelCapacity,
      fuelCapacity: s2Tank.fuelCapacity,
      dryMass: s2Dry,
      fairingMass: s2Payload.fairingMass,
      thrust: 0,
      throttle: 0,
      engineStatus: 'IDLE',
      phase: FLIGHT_PHASES.PRE_LAUNCH,
      fairingSeparated: false,
      inOrbit: false,
      apoapsis: 0,
      periapsis: 0,
      orbitalPeriod: 0
    };

    // Parámetros derivados y verificación previa de TWR
    const totalMass = this.s1.dryMass + this.s1.fuel + this.s2.dryMass + this.s2.fuel;
    const liftoffThrust = s1Engine.seaLevelThrust * (fuel.thrustLoss ? (1 - fuel.thrustLoss) : 1.0);
    this.initialTWR = liftoffThrust / (totalMass * 9.80665);

    this.telemetry = {
      dynamicPressureQ: 0,
      maxQValue: 0,
      maxQPassed: false,
      mach: 0,
      initialTWR: this.initialTWR,
      events: []
    };
  }

  logEvent(description) {
    const timeStr = `T+${this.time.toFixed(1)}s`;
    this.telemetry.events.unshift({ time: timeStr, description });
    if (this.telemetry.events.length > 50) this.telemetry.events.pop();
  }

  getAtmosphericProperties(alt) {
    if (alt < 0) alt = 0;
    const density = 1.225 * Math.exp(-alt / 7200);
    const T = Math.max(216.65, 288.15 - 0.0065 * Math.min(alt, 11000));
    const speedOfSound = Math.sqrt(1.4 * 287.05 * T);
    return { density, speedOfSound };
  }

  getGravity(alt) {
    const r = 6371000 + alt;
    return (3.986004418e14) / (r * r);
  }

  triggerStageSeparation() {
    if (this.isSeparated || this.s1.altitude < 1000 || this.hasExploded) return;
    this.isSeparated = true;
    this.s1.phase = FLIGHT_PHASES.STAGE_SEPARATION;
    this.s2.phase = FLIGHT_PHASES.STAGE2_IGNITION;
    this.s1.engineStatus = 'MECO';
    this.s1.throttle = 0;
    this.s1.thrust = 0;
    this.logEvent("SEPARACIÓN DE ETAPAS CONFIRMADA (MECO ejecutado)");
  }

  step(deltaRealSeconds) {
    if (!this.isRunning) return;

    const simDt = Math.min(deltaRealSeconds * this.timeScale, 0.5);
    const subSteps = 4;
    const dt = simDt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      this.time += dt;
      this.updatePhysicsStep(dt);
    }

    if (this.screenShakeIntensity > 0) {
      this.screenShakeIntensity = Math.max(0, this.screenShakeIntensity - deltaRealSeconds * 1.5);
    }
  }

  updatePhysicsStep(dt) {
    const fuel = FUEL_TYPES[this.config.fuelType] || FUEL_TYPES.KEROLOX;

    // --- REPERCUSIÓN 1: DETONACIÓN CATASTRÓFICA (RUD) POR COMBUSTIBLE INCOMPATIBLE ---
    if (fuel.causesExplosion && this.time >= 1.4 && !this.hasExploded) {
      this.hasExploded = true;
      this.s1.phase = FLIGHT_PHASES.EXPLOSION_RUD;
      this.s2.phase = FLIGHT_PHASES.EXPLOSION_RUD;
      this.s1.engineStatus = 'DETONACIÓN CATASTRÓFICA (RUD)';
      this.s2.engineStatus = 'DETONACIÓN CATASTRÓFICA (RUD)';
      this.s1.throttle = 0;
      this.s2.throttle = 0;
      this.s1.thrust = 0;
      this.s2.thrust = 0;
      this.screenShakeIntensity = 1.0;
      this.failureReason = 'RUD: Reacción hipergólica descontrolada en cámaras de combustión por incompatibilidad química.';
      this.logEvent("¡FALLO CRÍTICO! DETONACIÓN CATASTRÓFICA EN PLATAFORMA (RUD)");
      return;
    }

    if (this.hasExploded) return;

    if (!this.isSeparated) {
      this.simulateAscentFullStack(dt);
    } else {
      this.simulateStage1Return(dt);
      this.simulateStage2Orbital(dt);
    }
  }

  simulateAscentFullStack(dt) {
    const alt = this.s1.altitude;
    const g = this.getGravity(alt);
    const { density, speedOfSound } = this.getAtmosphericProperties(alt);
    const fuel = FUEL_TYPES[this.config.fuelType] || FUEL_TYPES.KEROLOX;
    const s1Engine = STAGE1_PARTS.engines[this.config.s1Engine] || STAGE1_PARTS.engines.MERLIN_9X;
    const totalMass = this.s1.dryMass + this.s1.fuel + this.s2.dryMass + this.s2.fuel;

    // Manejo de secuencia T-0
    if (this.time < 3.0) {
      this.s1.phase = FLIGHT_PHASES.IGNITION;
      this.s1.engineStatus = 'IGNITION (SECUENCIA T-0)';
      this.s1.throttle = 0.85;
      this.s1.thrust = s1Engine.seaLevelThrust * 0.85;
      this.s1.vx = 0;
      this.s1.vy = 0;
      this.s1.altitude = 0;
      this.screenShakeIntensity = 0.3;
      return;
    }

    // --- REPERCUSIÓN 2: TWR INSUFICIENTE (TWR < 1.0) ---
    // El cohete no puede despegar: quema combustible pero la gravedad lo aplasta contra la plataforma
    const thrustLossFactor = fuel.thrustLoss ? (1.0 - fuel.thrustLoss) : 1.0;
    const currentMaxThrust = s1Engine.seaLevelThrust * thrustLossFactor;
    const currentTWR = currentMaxThrust / (totalMass * g);

    if (currentTWR < 0.99 && alt <= 0.5) {
      this.s1.phase = FLIGHT_PHASES.STUCK_ON_PAD;
      this.s1.engineStatus = 'TWR < 1.0 (INCAPAZ DE DESPEGAR)';
      this.s1.throttle = 1.0;
      this.s1.thrust = currentMaxThrust;
      this.s1.vx = 0;
      this.s1.vy = 0;
      this.s1.altitude = 0;
      this.screenShakeIntensity = 0.5;

      // Consumir combustible hasta agotarse
      const mDot = currentMaxThrust / (fuel.ispSeaLevel * 9.80665);
      this.s1.fuel = Math.max(0, this.s1.fuel - mDot * dt);
      if (this.s1.fuel <= 0) {
        this.s1.throttle = 0;
        this.s1.thrust = 0;
        this.failureReason = 'MISIÓN FALLIDA: TWR insuficiente. El cohete quemó todo el combustible sin lograr despegar de la plataforma.';
        this.logEvent("MISIÓN FALLIDA: Propelente agotado en la plataforma de lanzamiento.");
      }
      return;
    }

    // DESPEGUE CONFIRMADO (TWR >= 1.0)
    if (this.time < 8.0) {
      if (this.s1.phase !== FLIGHT_PHASES.LIFTOFF) {
        this.s1.phase = FLIGHT_PHASES.LIFTOFF;
        this.s1.engineStatus = 'BURNING (LIFTOFF)';
        this.logEvent("¡DESPEGUE CONFIRMADO! El vehículo abandona la plataforma.");
      }
      this.s1.throttle = 1.0;
      this.s1.pitch = 90.0;
      this.screenShakeIntensity = 0.6;
    } else {
      if (this.s1.phase === FLIGHT_PHASES.LIFTOFF) {
        this.s1.phase = FLIGHT_PHASES.GRAVITY_TURN;
        this.logEvent("INICIO DE CABECEO POR GRAVEDAD (Gravity Turn)");
      }
      const targetPitch = Math.max(22.0, 90.0 - (alt / 65000.0) * 68.0);
      this.s1.pitch += (targetPitch - this.s1.pitch) * 0.05;
    }

    // Cálculo de empuje con transición atmosférica a vacío
    const vacFactor = Math.min(1.0, alt / 45000.0);
    const nominalThrust = s1Engine.seaLevelThrust * (1 - vacFactor) + s1Engine.vacuumThrust * vacFactor;
    const currentThrust = nominalThrust * thrustLossFactor * this.s1.throttle;
    this.s1.thrust = currentThrust;

    // Consumo de propelente
    const isp = fuel.ispSeaLevel * (1 - vacFactor) + fuel.ispVac * vacFactor;
    const mDot = currentThrust / (isp * 9.80665);
    this.s1.fuel = Math.max(0, this.s1.fuel - mDot * dt);

    const rad = (this.s1.pitch * Math.PI) / 180.0;
    const vMag = Math.sqrt(this.s1.vx * this.s1.vx + this.s1.vy * this.s1.vy);

    // Arrastre aerodinámico y presión dinámica
    const dragForce = 0.5 * density * (vMag * vMag) * 0.32 * 10.75;
    const dragX = vMag > 0 ? (this.s1.vx / vMag) * dragForce : 0;
    const dragY = vMag > 0 ? (this.s1.vy / vMag) * dragForce : 0;

    const Q = 0.5 * density * (vMag * vMag);
    this.telemetry.dynamicPressureQ = Q;
    if (Q > this.telemetry.maxQValue) this.telemetry.maxQValue = Q;

    if (Q > 28000 && !this.telemetry.maxQPassed) {
      this.telemetry.maxQPassed = true;
      this.s1.phase = FLIGHT_PHASES.MAX_Q;
      this.logEvent(`MÁXIMA PRESIÓN DINÁMICA: ${(Q / 1000).toFixed(1)} kPa`);
    }

    // Aceleración F = m * a
    const thrustX = currentThrust * Math.cos(rad);
    const thrustY = currentThrust * Math.sin(rad);

    const ax = (thrustX - dragX) / totalMass;
    const ay = (thrustY - dragY) / totalMass - g;

    this.s1.vx += ax * dt;
    this.s1.vy += ay * dt;
    this.s1.altitude += this.s1.vy * dt;
    this.s1.downrange += this.s1.vx * dt;

    this.s1.acceleration = Math.sqrt(ax * ax + ay * ay);
    this.s1.gForce = this.s1.acceleration / 9.80665;
    this.s1.velocity = Math.sqrt(this.s1.vx * this.s1.vx + this.s1.vy * this.s1.vy);
    this.telemetry.mach = vMag / speedOfSound;

    // Etapa 2 sigue montada sobre Etapa 1
    this.s2.altitude = this.s1.altitude;
    this.s2.downrange = this.s1.downrange;
    this.s2.vx = this.s1.vx;
    this.s2.vy = this.s1.vy;
    this.s2.velocity = this.s1.velocity;
    this.s2.acceleration = this.s1.acceleration;
    this.s2.gForce = this.s1.gForce;
    this.s2.pitch = this.s1.pitch;

    // Separación automática por agotamiento de reserva de ascenso
    if (this.s1.fuel <= 42000 || this.time >= 152.0) {
      this.triggerStageSeparation();
    }
  }

  simulateStage1Return(dt) {
    const s1 = this.s1;
    if (s1.hasLanded || this.hasExploded) return;

    const g = this.getGravity(s1.altitude);
    const { density } = this.getAtmosphericProperties(s1.altitude);
    const fuel = FUEL_TYPES[this.config.fuelType] || FUEL_TYPES.KEROLOX;
    const mass = s1.dryMass + s1.fuel;

    // --- REPERCUSIÓN 3: SIN ALETAS DE REJILLA (TUMBLE & BREAKUP) ---
    // Si no tiene aletas de rejilla, al entrar a la atmósfera densa (< 45 km) a alta velocidad, se desestabiliza
    if (!s1.hasGridFins && s1.altitude <= 45000 && s1.altitude > 8000 && s1.velocity > 600) {
      this.hasExploded = true;
      s1.phase = FLIGHT_PHASES.AERO_BREAKUP;
      s1.engineStatus = 'DESINTEGRACIÓN AERODINÁMICA (Sin Grid Fins)';
      this.failureReason = 'FALLO ESTRUCTURAL: Desintegración aerodinámica a Mach 3.4 por falta de aletas de rejilla estabilizadoras.';
      this.logEvent("¡DESINTEGRACIÓN EN REENTRADA! Volteo violento por ausencia de Grid Fins.");
      this.screenShakeIntensity = 0.8;
      return;
    }

    if (s1.phase === FLIGHT_PHASES.STAGE_SEPARATION) {
      s1.pitch += (-15.0 - s1.pitch) * 0.15;
      s1.throttle = 0;
      s1.thrust = 0;
      if (Math.abs(s1.pitch - (-15.0)) < 5.0) {
        s1.phase = FLIGHT_PHASES.BOOSTBACK_BURN;
        s1.engineStatus = 'BOOSTBACK BURN';
        s1.throttle = 0.9;
        this.logEvent("INICIO DE ENCENDIDO DE RETORNO (Boostback Burn)");
      }
    } else if (s1.phase === FLIGHT_PHASES.BOOSTBACK_BURN) {
      s1.pitch = 170.0;
      if (s1.vx > -90.0 && s1.fuel > 18000) {
        s1.throttle = 0.85;
      } else {
        s1.phase = FLIGHT_PHASES.BALLISTIC_COAST;
        s1.engineStatus = 'INERCIA BALÍSTICA';
        s1.throttle = 0;
        s1.thrust = 0;
        this.logEvent("FIN DE BOOSTBACK - TRAYECTORIA BALÍSTICA");
      }
    } else if (s1.phase === FLIGHT_PHASES.BALLISTIC_COAST) {
      s1.gridFinsActive = s1.hasGridFins;
      if (s1.vy < 0 && s1.altitude <= 65000) {
        s1.phase = FLIGHT_PHASES.ENTRY_BURN;
        s1.engineStatus = 'ENTRY BURN';
        s1.throttle = 0.75;
        this.logEvent("ENCENDIDO DE ENTRADA ATMOSFÉRICA A 65 KM");
      }
    } else if (s1.phase === FLIGHT_PHASES.ENTRY_BURN) {
      s1.pitch = 85.0;
      if (s1.altitude <= 40000 || s1.fuel <= 8000) {
        s1.phase = FLIGHT_PHASES.AERO_DECEL;
        s1.engineStatus = s1.hasGridFins ? 'GUIADO CON ALETAS DE TITANIO' : 'DESCENSO BALÍSTICO';
        s1.throttle = 0;
        s1.thrust = 0;
      }
    } else if (s1.phase === FLIGHT_PHASES.AERO_DECEL) {
      s1.pitch = 88.0;
      if (s1.altitude <= 2800) {
        s1.phase = FLIGHT_PHASES.LANDING_BURN;
        s1.engineStatus = 'LANDING BURN (SUICIDE BURN)';
        s1.throttle = 0.85;
        this.logEvent("ENCENDIDO FINAL DE ATERRIZAJE SOBRE BARCAZA");
      }
    } else if (s1.phase === FLIGHT_PHASES.LANDING_BURN) {
      s1.pitch = 90.0;
      if (s1.altitude <= 90 && s1.hasLegs && !s1.legsDeployed) {
        s1.legsDeployed = true;
        this.logEvent("PATAS DE ATERRIZAJE DESPLEGADAS");
      }

      // Regulación de velocidad terminal
      const targetSpeed = Math.max(1.2, (s1.altitude / 30.0) * 4.0);
      if (-s1.vy > targetSpeed && s1.fuel > 0) {
        s1.throttle = Math.min(1.0, s1.throttle + 0.05);
      } else {
        s1.throttle = Math.max(0.35, s1.throttle - 0.03);
      }

      // --- REPERCUSIÓN 4: IMPACTO EN BARCAZA SIN PATAS O SIN COMBUSTIBLE ---
      if (s1.altitude <= 0.6) {
        s1.altitude = 0;
        s1.touchdownVelocity = Math.abs(s1.vy);

        if (!s1.hasLegs || s1.touchdownVelocity > 4.5 || s1.fuel <= 0) {
          this.hasExploded = true;
          s1.hasLanded = false;
          s1.phase = FLIGHT_PHASES.DRONE_SHIP_CRASH;
          s1.engineStatus = 'COLISIÓN Y EXPLOSIÓN EN BARCAZA';
          this.failureReason = !s1.hasLegs 
            ? 'COLAPSO EN BARCAZA: Sin patas de aterrizaje, el booster volcó e impactó los motores.'
            : `IMPACTO VIOLENTO: Velocidad de contacto excesiva (${s1.touchdownVelocity.toFixed(1)} m/s).`;
          this.logEvent("¡COLISIÓN EN BARCAZA! El booster explotó al tocar la superficie.");
          this.screenShakeIntensity = 0.9;
          return;
        }

        // Aterrizaje exitoso
        s1.hasLanded = true;
        s1.phase = FLIGHT_PHASES.TOUCHDOWN;
        s1.engineStatus = 'ATERRIZAJE EXITOSO EN BARCAZA';
        s1.throttle = 0;
        s1.thrust = 0;
        s1.vx = 0;
        s1.vy = 0;
        this.logEvent(`¡TOUCHDOWN PERFECTO! Velocidad: ${s1.touchdownVelocity.toFixed(2)} m/s.`);
        return;
      }
    }

    // Empuje de motores de etapa 1 en retorno
    const s1Engine = STAGE1_PARTS.engines[this.config.s1Engine] || STAGE1_PARTS.engines.MERLIN_9X;
    const currentThrust = s1Engine.seaLevelThrust * s1.throttle;
    s1.thrust = currentThrust;

    if (s1.throttle > 0 && s1.fuel > 0) {
      const mDot = currentThrust / (fuel.ispSeaLevel * 9.80665);
      s1.fuel = Math.max(0, s1.fuel - mDot * dt);
    }

    const rad = (s1.pitch * Math.PI) / 180.0;
    const thrustX = -currentThrust * Math.cos(rad);
    const thrustY = currentThrust * Math.sin(rad);

    const vMag = Math.sqrt(s1.vx * s1.vx + s1.vy * s1.vy);
    const cd = s1.gridFinsActive ? 0.75 : 0.35;
    const dragForce = 0.5 * density * (vMag * vMag) * cd * 10.75;
    const dragX = vMag > 0 ? -(s1.vx / vMag) * dragForce : 0;
    const dragY = vMag > 0 ? -(s1.vy / vMag) * dragForce : 0;

    const ax = (thrustX + dragX) / mass;
    const ay = (thrustY + dragY) / mass - g;

    s1.vx += ax * dt;
    s1.vy += ay * dt;
    s1.altitude = Math.max(0, s1.altitude + s1.vy * dt);
    s1.downrange += s1.vx * dt;

    s1.acceleration = Math.sqrt(ax * ax + ay * ay);
    s1.gForce = s1.acceleration / 9.80665;
    s1.velocity = Math.sqrt(s1.vx * s1.vx + s1.vy * s1.vy);
  }

  simulateStage2Orbital(dt) {
    const s2 = this.s2;
    if (s2.inOrbit || this.hasExploded) return;

    const g = this.getGravity(s2.altitude);
    const fuel = FUEL_TYPES[this.config.fuelType] || FUEL_TYPES.KEROLOX;
    const s2Engine = STAGE2_PARTS.engines[this.config.s2Engine] || STAGE2_PARTS.engines.MVAC_KEROLOX;
    const mass = s2.dryMass + s2.fuel;

    if (s2.phase === FLIGHT_PHASES.STAGE2_IGNITION) {
      s2.phase = FLIGHT_PHASES.STAGE2_ACCEL;
      s2.engineStatus = 'VACUUM BURN (SES-1)';
      s2.throttle = 1.0;
      this.logEvent("ENCENDIDO DE MOTOR DE VACÍO (SES-1)");
    }

    if (s2.altitude >= 110000 && !s2.fairingSeparated) {
      s2.fairingSeparated = true;
      s2.dryMass -= s2.fairingMass;
      this.logEvent("SEPARACIÓN DE COFIA AERODINÁMICA CONFIRMADA");
    }

    const targetPitch = Math.max(0.5, 20.0 - ((s2.altitude - 70000) / 150000.0) * 20.0);
    s2.pitch += (targetPitch - s2.pitch) * 0.08;

    const currentThrust = s2Engine.vacuumThrust * s2.throttle;
    s2.thrust = currentThrust;

    if (s2.throttle > 0 && s2.fuel > 0) {
      const mDot = currentThrust / (fuel.ispVac * 9.80665);
      s2.fuel = Math.max(0, s2.fuel - mDot * dt);
    }

    const rad = (s2.pitch * Math.PI) / 180.0;
    const thrustX = currentThrust * Math.cos(rad);
    const thrustY = currentThrust * Math.sin(rad);

    const ax = thrustX / mass;
    const ay = thrustY / mass - g;

    s2.vx += ax * dt;
    s2.vy += ay * dt;
    s2.altitude += s2.vy * dt;
    s2.downrange += s2.vx * dt;

    s2.acceleration = Math.sqrt(ax * ax + ay * ay);
    s2.gForce = s2.acceleration / 9.80665;
    s2.velocity = Math.sqrt(s2.vx * s2.vx + s2.vy * s2.vy);

    // Parámetros orbitales
    const r = 6371000 + s2.altitude;
    const mu = 3.986004418e14;
    const specificEnergy = (s2.velocity * s2.velocity) / 2.0 - (mu / r);
    const semiMajorAxis = -mu / (2.0 * specificEnergy);

    if (semiMajorAxis > 0) {
      const hMomentum = r * s2.vx;
      const eccTerm = 1.0 + (2.0 * specificEnergy * hMomentum * hMomentum) / (mu * mu);
      const eccentricity = Math.sqrt(Math.max(0, eccTerm));
      s2.periapsis = ((semiMajorAxis * (1.0 - eccentricity) - 6371000) / 1000.0);
      s2.apoapsis = ((semiMajorAxis * (1.0 + eccentricity) - 6371000) / 1000.0);
      s2.orbitalPeriod = (2.0 * Math.PI * Math.sqrt((semiMajorAxis * semiMajorAxis * semiMajorAxis) / mu)) / 60.0;
    }

    // --- REPERCUSIÓN 5: ETAPA 2 SIN COMBUSTIBLE / CARGA EXCESIVA (CAÍDA EN EL OCÉANO) ---
    if (s2.fuel <= 0 && s2.velocity < 7600) {
      s2.phase = FLIGHT_PHASES.ORBIT_DECAY_FALL;
      s2.engineStatus = 'PROPELENTE AGOTADO - VELOCIDAD INSUFICIENTE';
      this.failureReason = `ÓRBITA NO ALCANZADA: Carga útil excesiva o motor débil. Velocidad máxima ${s2.velocity.toFixed(0)} m/s < 7800 m/s requeridos. Caída balística en el océano.`;
      this.logEvent("MISIÓN FALLIDA: Inyección orbital frustrada; la nave caerá en el océano.");
      return;
    }

    // INSERCIÓN ORBITAL EXITOSA
    if (s2.velocity >= 7780) {
      s2.inOrbit = true;
      s2.throttle = 0;
      s2.thrust = 0;
      s2.phase = FLIGHT_PHASES.ORBIT_ACHIEVED;
      s2.engineStatus = 'SECO - ÓRBITA LEO ESTABLE';
      this.logEvent(`¡ÓRBITA LEO ESTABLE ALCANZADA! Apogeo: ${s2.apoapsis.toFixed(1)} km, Perigeo: ${s2.periapsis.toFixed(1)} km.`);
    }
  }
}
