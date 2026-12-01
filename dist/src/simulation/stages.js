/**
 * Catálogo modular de componentes y propulsores aeroespaciales
 * Permite el ensamblaje por partes en el VAB (Vehicle Assembly Building)
 * y define las propiedades físicas, cinemáticas y químicas para el cálculo de fallos.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

// Tipos de Propelentes y Química de Combustión
export const FUEL_TYPES = {
  KEROLOX: {
    id: 'KEROLOX',
    name: 'RP-1 + Oxígeno Líquido (Kerolox)',
    density: 1030,          // kg/m^3
    ispSeaLevel: 282,       // s
    ispVac: 311,            // s
    description: 'Kerosene refinado de alta densidad. Excelente empuje a nivel del mar y confiabilidad probada.',
    isCompatible: true,
    burnRateMod: 1.0,
    flameColor: '#ff7700',
    smokeDensity: 1.0
  },
  METLOX: {
    id: 'METLOX',
    name: 'Metano Líquido + LOX (Metlox)',
    density: 830,           // kg/m^3
    ispSeaLevel: 327,       // s
    ispVac: 363,            // s
    description: 'Combustión limpia sin residuos de hollín. Ideal para motores reutilizables de ciclo cerrado.',
    isCompatible: true,
    burnRateMod: 1.15,
    flameColor: '#00bfff',
    smokeDensity: 0.35
  },
  HYDROLOX: {
    id: 'HYDROLOX',
    name: 'Hidrógeno Líquido + LOX (Hydrolox)',
    density: 360,           // kg/m^3 (muy baja densidad, requiere tanques voluminosos)
    ispSeaLevel: 366,       // s
    ispVac: 452,            // s
    description: 'Máximo impulso específico químico en vacío. Tanques muy grandes y baja densidad.',
    isCompatible: true,
    burnRateMod: 0.9,
    flameColor: '#e0f7fa',
    smokeDensity: 0.2
  },
  INCOMPATIBLE_MIX: {
    id: 'INCOMPATIBLE_MIX',
    name: 'RP-1 + Hidrógeno Sin Oxidante (INCOMPATIBLE)',
    density: 700,
    ispSeaLevel: 50,
    ispVac: 60,
    description: '¡PELIGRO! Mezcla sin oxidante estequiométrico adecuado. Provoca detonación catastrófica.',
    isCompatible: false,
    causesExplosion: true,
    flameColor: '#ff2200',
    smokeDensity: 2.5
  },
  OFF_STOICHIOMETRIC: {
    id: 'OFF_STOICHIOMETRIC',
    name: 'Mezcla Pobre Descalibrada (Exceso de Combustible)',
    density: 950,
    ispSeaLevel: 140,
    ispVac: 160,
    description: 'Combustión incompleta con pérdida del 65% del empuje y severo desgaste térmico.',
    isCompatible: true,
    thrustLoss: 0.65,
    flameColor: '#552200',
    smokeDensity: 2.0
  }
};

// Componentes de Etapa 1 (Booster)
export const STAGE1_PARTS = {
  tanks: {
    STANDARD: {
      id: 'STANDARD',
      name: 'Tanque Estándar Reutilizable (395 t)',
      dryMass: 25600,       // kg
      fuelCapacity: 395000, // kg
      height: 26.0,         // m
      diameter: 3.7,        // m
      description: 'Capacidad balanceada de propelente con reserva para maniobras de retorno.'
    },
    EXTENDED: {
      id: 'EXTENDED',
      name: 'Tanque Extendido Heavy-Lift (510 t)',
      dryMass: 33000,
      fuelCapacity: 510000,
      height: 33.0,
      diameter: 3.7,
      description: 'Mayor capacidad de carga pero eleva drásticamente la masa al despegue.'
    },
    COMPACT: {
      id: 'COMPACT',
      name: 'Tanque Compacto Ágil (230 t)',
      dryMass: 17000,
      fuelCapacity: 230000,
      height: 18.0,
      diameter: 3.7,
      description: 'Ligero y de alta aceleración, pero con reserva de combustible reducida.'
    }
  },
  engines: {
    MERLIN_9X: {
      id: 'MERLIN_9X',
      name: '9x Motores Kerolox (Octaweb 7.6 MN)',
      count: 9,
      seaLevelThrust: 7607000, // N
      vacuumThrust: 8227000,
      mass: 4700,              // kg
      optimalFuel: 'KEROLOX',
      description: 'Configuración estándar tipo Merlin 1D+. Empuje equilibrado y fiable.'
    },
    RAPTOR_9X: {
      id: 'RAPTOR_9X',
      name: '9x Motores Metlox de Ciclo Cerrado (8.8 MN)',
      count: 9,
      seaLevelThrust: 8820000,
      vacuumThrust: 9700000,
      mass: 5400,
      optimalFuel: 'METLOX',
      description: 'Motores de combustión por etapas de flujo completo. Gran empuje y rendimiento.'
    },
    HYDRO_4X: {
      id: 'HYDRO_4X',
      name: '4x Motores Criogénicos Hydrolox (5.1 MN)',
      count: 4,
      seaLevelThrust: 5120000,
      vacuumThrust: 6200000,
      mass: 5800,
      optimalFuel: 'HYDROLOX',
      description: 'Excelente impulso específico pero bajo empuje inicial al nivel del mar.'
    },
    UNDERPOWERED_3X: {
      id: 'UNDERPOWERED_3X',
      name: '3x Motores Insuficientes (2.5 MN - TWR < 1)',
      count: 3,
      seaLevelThrust: 2535000,
      vacuumThrust: 2740000,
      mass: 1600,
      optimalFuel: 'KEROLOX',
      description: '¡ADVERTENCIA! Empuje insuficiente para la masa del cohete. Provoca fallo de despegue.'
    }
  },
  gridFins: {
    TITANIUM: {
      id: 'TITANIUM',
      name: '4x Aletas de Rejilla de Titanio Forjado',
      mass: 1200, // kg
      hasGridFins: true,
      stabilityBonus: 1.0,
      description: 'Permiten control aerodinámico hipersónico y guiado de precisión en reentrada.'
    },
    NONE: {
      id: 'NONE',
      name: 'Sin Aletas de Rejilla (Desechable)',
      mass: 0,
      hasGridFins: false,
      stabilityBonus: 0.1,
      description: 'Ahorro de peso, pero imposibilita el guiado de retorno; riesgo de desintegración por volteo.'
    }
  },
  legs: {
    DEPLOYABLE: {
      id: 'DEPLOYABLE',
      name: '4x Patas Retráctiles de Fibra de Carbono',
      mass: 2100, // kg
      hasLegs: true,
      description: 'Amortiguadores neumáticos y patas desplegables para aterrizaje suave en barcaza.'
    },
    NONE: {
      id: 'NONE',
      name: 'Sin Patas de Aterrizaje (Desechable)',
      mass: 0,
      hasLegs: false,
      description: 'Sin mecanismo de soporte. Si desciende sobre la barcaza, impactará y colapsará.'
    }
  }
};

// Componentes de Etapa 2 (Orbital)
export const STAGE2_PARTS = {
  tanks: {
    STANDARD: {
      id: 'STANDARD',
      name: 'Tanque Orbital Estándar (92 t)',
      dryMass: 4500,
      fuelCapacity: 92000,
      height: 8.0,
      description: 'Volumen óptimo para inserción en órbita LEO circular (200-300 km).'
    },
    COMPACT: {
      id: 'COMPACT',
      name: 'Tanque Orbital Compacto (55 t)',
      dryMass: 3200,
      fuelCapacity: 55000,
      height: 5.5,
      description: 'Menor peso pero reduce el delta-V disponible en órbitas altas.'
    }
  },
  engines: {
    MVAC_KEROLOX: {
      id: 'MVAC_KEROLOX',
      name: 'Motor de Vacío MVac (981 kN)',
      vacuumThrust: 981000,
      optimalFuel: 'KEROLOX',
      mass: 900,
      description: 'Campana de expansión extendida de niobio optimizada para vacío espacial.'
    },
    RAPTOR_VAC: {
      id: 'RAPTOR_VAC',
      name: 'Motor Raptor Vacuum (1.15 MN)',
      vacuumThrust: 1150000,
      optimalFuel: 'METLOX',
      mass: 1200,
      description: 'Altísima eficiencia en vacío con propelente metano.'
    },
    WEAK_ENGINE: {
      id: 'WEAK_ENGINE',
      name: 'Motor Subdimensionado Pequeño (150 kN)',
      vacuumThrust: 150000,
      optimalFuel: 'KEROLOX',
      mass: 300,
      description: '¡PELIGRO! Empuje insuficiente para acelerar a tiempo antes de la caída gravitatoria.'
    }
  },
  payloads: {
    DINSAR_SATELLITE: {
      id: 'DINSAR_SATELLITE',
      name: 'Satélite Radar DInSAR Constelación LEO (5.5 t)',
      mass: 5500,
      fairingMass: 1750,
      fairingJettisonAlt: 110000,
      description: 'Misión radar científica según especificación Burroni & Servidia. Carga balanceada nominal.'
    },
    HEAVY_COMMSAT: {
      id: 'HEAVY_COMMSAT',
      name: 'Satélite Pesado de Telecomunicaciones GEO (9.2 t)',
      mass: 9200,
      fairingMass: 1900,
      fairingJettisonAlt: 110000,
      description: 'Carga útil pesada. Requiere máximo delta-V de la segunda etapa.'
    },
    OVERLOAD_MASS: {
      id: 'OVERLOAD_MASS',
      name: 'Carga Excesiva Descalibrada (32.0 t)',
      mass: 32000,
      fairingMass: 2200,
      fairingJettisonAlt: 110000,
      description: '¡SOBREPESO! Excede la capacidad orbital del lanzador; no logrará velocidad orbital.'
    }
  }
};
