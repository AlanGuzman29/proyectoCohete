/**
 * Módulo del Taller de Ensamblaje Modular (VAB - Vehicle Assembly Building)
 * Permite seleccionar componentes y propelentes, calculando repercusiones de ingeniería (TWR, Delta-V y riesgos).
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

import { FUEL_TYPES, STAGE1_PARTS, STAGE2_PARTS } from '../simulation/stages.js';

export class VABBuilder {
  constructor(physicsEngine, rocketModel, onConfigChanged) {
    this.physics = physicsEngine;
    this.rocketModel = rocketModel;
    this.onConfigChanged = onConfigChanged;

    this.drawer = document.getElementById('vab-drawer');
    this.openBtn = document.getElementById('btn-open-vab');
    this.closeBtn = document.getElementById('btn-close-vab');

    this.currentConfig = Object.assign({}, this.physics.config);
    this.initDOM();
  }

  initDOM() {
    if (this.openBtn) {
      this.openBtn.addEventListener('click', () => this.open());
    }
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.close());
    }

    // Botones de presets
    const btnPresetNominal = document.getElementById('vab-preset-nominal');
    if (btnPresetNominal) {
      btnPresetNominal.addEventListener('click', () => this.applyPreset('NOMINAL'));
    }

    const btnPresetFailTWR = document.getElementById('vab-preset-fail-twr');
    if (btnPresetFailTWR) {
      btnPresetFailTWR.addEventListener('click', () => this.applyPreset('FAIL_TWR'));
    }

    const btnPresetFailChem = document.getElementById('vab-preset-fail-chem');
    if (btnPresetFailChem) {
      btnPresetFailChem.addEventListener('click', () => this.applyPreset('FAIL_CHEM'));
    }

    const btnPresetFailLegs = document.getElementById('vab-preset-fail-legs');
    if (btnPresetFailLegs) {
      btnPresetFailLegs.addEventListener('click', () => this.applyPreset('FAIL_LEGS'));
    }

    // Vincular selectores
    this.bindSelect('vab-fuel', 'fuelType');
    this.bindSelect('vab-s1-tank', 's1Tank');
    this.bindSelect('vab-s1-engine', 's1Engine');
    this.bindSelect('vab-s1-fins', 's1GridFins');
    this.bindSelect('vab-s1-legs', 's1Legs');
    this.bindSelect('vab-s2-tank', 's2Tank');
    this.bindSelect('vab-s2-engine', 's2Engine');
    this.bindSelect('vab-s2-payload', 's2Payload');

    const btnApply = document.getElementById('vab-btn-apply');
    if (btnApply) {
      btnApply.addEventListener('click', () => {
        this.saveAndApply();
        this.close();
      });
    }

    this.updateStatsPreview();
  }

  bindSelect(elemId, configKey) {
    const sel = document.getElementById(elemId);
    if (!sel) return;

    sel.value = this.currentConfig[configKey];
    sel.addEventListener('change', () => {
      this.currentConfig[configKey] = sel.value;
      this.updateStatsPreview();
      // Actualizar vista previa visual inmediata
      this.saveAndApply();
    });
  }

  open() {
    if (this.drawer) {
      this.drawer.classList.add('active');
    }
  }

  close() {
    if (this.drawer) {
      this.drawer.classList.remove('active');
    }
  }

  applyPreset(presetType) {
    if (presetType === 'NOMINAL') {
      this.currentConfig = {
        fuelType: 'KEROLOX',
        s1Tank: 'STANDARD',
        s1Engine: 'MERLIN_9X',
        s1GridFins: 'TITANIUM',
        s1Legs: 'DEPLOYABLE',
        s2Tank: 'STANDARD',
        s2Engine: 'MVAC_KEROLOX',
        s2Payload: 'DINSAR_SATELLITE'
      };
    } else if (presetType === 'FAIL_TWR') {
      // Cohete sobrecargado con motor insuficiente
      this.currentConfig = {
        fuelType: 'KEROLOX',
        s1Tank: 'EXTENDED',
        s1Engine: 'UNDERPOWERED_3X',
        s1GridFins: 'TITANIUM',
        s1Legs: 'DEPLOYABLE',
        s2Tank: 'STANDARD',
        s2Engine: 'MVAC_KEROLOX',
        s2Payload: 'OVERLOAD_MASS'
      };
    } else if (presetType === 'FAIL_CHEM') {
      // Combustible incompatible con riesgo de explosión
      this.currentConfig = {
        fuelType: 'INCOMPATIBLE_MIX',
        s1Tank: 'STANDARD',
        s1Engine: 'MERLIN_9X',
        s1GridFins: 'TITANIUM',
        s1Legs: 'DEPLOYABLE',
        s2Tank: 'STANDARD',
        s2Engine: 'MVAC_KEROLOX',
        s2Payload: 'DINSAR_SATELLITE'
      };
    } else if (presetType === 'FAIL_LEGS') {
      // Sin aletas y sin patas (impacto en barcaza garantizado)
      this.currentConfig = {
        fuelType: 'METLOX',
        s1Tank: 'STANDARD',
        s1Engine: 'RAPTOR_9X',
        s1GridFins: 'NONE',
        s1Legs: 'NONE',
        s2Tank: 'STANDARD',
        s2Engine: 'RAPTOR_VAC',
        s2Payload: 'DINSAR_SATELLITE'
      };
    }

    this.syncSelects();
    this.updateStatsPreview();
    this.saveAndApply();
  }

  syncSelects() {
    const keys = [
      { id: 'vab-fuel', key: 'fuelType' },
      { id: 'vab-s1-tank', key: 's1Tank' },
      { id: 'vab-s1-engine', key: 's1Engine' },
      { id: 'vab-s1-fins', key: 's1GridFins' },
      { id: 'vab-s1-legs', key: 's1Legs' },
      { id: 'vab-s2-tank', key: 's2Tank' },
      { id: 'vab-s2-engine', key: 's2Engine' },
      { id: 'vab-s2-payload', key: 's2Payload' }
    ];
    keys.forEach(({ id, key }) => {
      const el = document.getElementById(id);
      if (el) el.value = this.currentConfig[key];
    });
  }

  updateStatsPreview() {
    const fuel = FUEL_TYPES[this.currentConfig.fuelType] || FUEL_TYPES.KEROLOX;
    const s1Tank = STAGE1_PARTS.tanks[this.currentConfig.s1Tank] || STAGE1_PARTS.tanks.STANDARD;
    const s1Engine = STAGE1_PARTS.engines[this.currentConfig.s1Engine] || STAGE1_PARTS.engines.MERLIN_9X;
    const s1GridFins = STAGE1_PARTS.gridFins[this.currentConfig.s1GridFins] || STAGE1_PARTS.gridFins.TITANIUM;
    const s1Legs = STAGE1_PARTS.legs[this.currentConfig.s1Legs] || STAGE1_PARTS.legs.DEPLOYABLE;

    const s2Tank = STAGE2_PARTS.tanks[this.currentConfig.s2Tank] || STAGE2_PARTS.tanks.STANDARD;
    const s2Engine = STAGE2_PARTS.engines[this.currentConfig.s2Engine] || STAGE2_PARTS.engines.MVAC_KEROLOX;
    const s2Payload = STAGE2_PARTS.payloads[this.currentConfig.s2Payload] || STAGE2_PARTS.payloads.DINSAR_SATELLITE;

    const totalMass = (s1Tank.dryMass + s1Engine.mass + s1GridFins.mass + s1Legs.mass + s1Tank.fuelCapacity)
                    + (s2Tank.dryMass + s2Engine.mass + s2Payload.mass + s2Payload.fairingMass + s2Tank.fuelCapacity);

    const thrustFactor = fuel.thrustLoss ? (1.0 - fuel.thrustLoss) : 1.0;
    const liftoffThrust = s1Engine.seaLevelThrust * thrustFactor;
    const twr = liftoffThrust / (totalMass * 9.80665);

    // Delta-V aproximado (Tsiolkovsky)
    const s1MassDry = totalMass - s1Tank.fuelCapacity;
    const dv1 = fuel.ispSeaLevel * 9.80665 * Math.log(totalMass / s1MassDry);
    const s2MassInitial = (s2Tank.dryMass + s2Engine.mass + s2Payload.mass + s2Tank.fuelCapacity);
    const s2MassDry = s2MassInitial - s2Tank.fuelCapacity;
    const dv2 = fuel.ispVac * 9.80665 * Math.log(s2MassInitial / s2MassDry);
    const totalDeltaV = dv1 + dv2;

    // Actualizar elementos DOM de la vista previa
    const elMass = document.getElementById('vab-stat-mass');
    const elThrust = document.getElementById('vab-stat-thrust');
    const elTWR = document.getElementById('vab-stat-twr');
    const elDeltaV = document.getElementById('vab-stat-deltav');
    const elRiskBadge = document.getElementById('vab-risk-badge');
    const elRiskDesc = document.getElementById('vab-risk-desc');

    if (elMass) elMass.textContent = `${(totalMass / 1000).toFixed(1)} t`;
    if (elThrust) elThrust.textContent = `${(liftoffThrust / 1000).toFixed(0)} kN`;
    
    if (elTWR) {
      elTWR.textContent = twr.toFixed(2);
      elTWR.style.color = twr < 1.0 ? '#ef4444' : twr < 1.2 ? '#f59e0b' : '#10b981';
    }

    if (elDeltaV) elDeltaV.textContent = `${totalDeltaV.toFixed(0)} m/s`;

    // Análisis de repercusiones
    if (elRiskBadge && elRiskDesc) {
      if (fuel.causesExplosion) {
        elRiskBadge.textContent = 'PELIGRO CRÍTICO (RUD)';
        elRiskBadge.className = 'vab-badge danger';
        elRiskDesc.textContent = 'Incompatibilidad química grave. El cohete explotará en la plataforma durante la ignición.';
      } else if (twr < 1.0) {
        elRiskBadge.textContent = 'INCAPAZ DE DESPEGAR';
        elRiskBadge.className = 'vab-badge danger';
        elRiskDesc.textContent = 'Relación Empuje/Peso < 1.0. El empuje es inferior a la gravedad terrestre; no abandonará la plataforma.';
      } else if (!s1GridFins.hasGridFins && !s1Legs.hasLegs) {
        elRiskBadge.textContent = 'BOOSTER DESECHABLE (100% IMPACTO)';
        elRiskBadge.className = 'vab-badge warning';
        elRiskDesc.textContent = 'Sin aletas ni patas. El booster no podrá orientarse ni sostenerse, colisionando en el mar o barcaza.';
      } else if (!s1Legs.hasLegs) {
        elRiskBadge.textContent = 'SIN TREN DE ATERRIZAJE';
        elRiskBadge.className = 'vab-badge warning';
        elRiskDesc.textContent = 'El booster frenará en la barcaza pero colapsará y explotará al carecer de patas.';
      } else if (s2Payload.mass > 25000) {
        elRiskBadge.textContent = 'SOBREPESO ORBITAL';
        elRiskBadge.className = 'vab-badge warning';
        elRiskDesc.textContent = 'La carga útil excede la capacidad de la etapa 2; no alcanzará los 7,800 m/s para órbita LEO.';
      } else {
        elRiskBadge.textContent = 'CONFIGURACIÓN NOMINAL ÓPTIMA';
        elRiskBadge.className = 'vab-badge success';
        elRiskDesc.textContent = 'Arquitectura balanceada y estable. Misión con alta probabilidad de éxito en órbita y recuperación.';
      }
    }
  }

  saveAndApply() {
    this.physics.setConfig(this.currentConfig);
    if (this.rocketModel) {
      this.rocketModel.rebuildRocket(this.currentConfig);
    }
    if (this.onConfigChanged) {
      this.onConfigChanged(this.currentConfig);
    }
  }
}
