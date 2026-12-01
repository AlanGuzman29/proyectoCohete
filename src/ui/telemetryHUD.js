/**
 * Panel de telemetría y HUD limpio, responsivo y no saturado (RF-04)
 * Muestra indicadores esenciales flotantes y alertas de repercusiones de ingeniería.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

export class TelemetryHUD {
  constructor() {
    this.initDOMRefs();
  }

  initDOMRefs() {
    this.elTime = document.getElementById('hud-mission-time');
    this.elPhase = document.getElementById('hud-phase-badge');

    // Indicadores esenciales compactos
    this.elAlt = document.getElementById('hud-mini-alt');
    this.elVel = document.getElementById('hud-mini-vel');
    this.elGForce = document.getElementById('hud-mini-g');
    this.elFuelBarS1 = document.getElementById('hud-mini-fuel-s1');
    this.elFuelTextS1 = document.getElementById('hud-mini-fuel-text-s1');
    this.elFuelBarS2 = document.getElementById('hud-mini-fuel-s2');
    this.elFuelTextS2 = document.getElementById('hud-mini-fuel-text-s2');

    // Banner dinámico de repercusiones y alertas
    this.elAlertBanner = document.getElementById('hud-alert-banner');
    this.elAlertTitle = document.getElementById('hud-alert-title');
    this.elAlertMsg = document.getElementById('hud-alert-msg');

    // Paneles desplegables
    this.drawerTelemetry = document.getElementById('telemetry-drawer');
    this.btnToggleTelem = document.getElementById('btn-toggle-telemetry');
    this.btnCloseTelem = document.getElementById('btn-close-telem-drawer');

    if (this.btnToggleTelem) {
      this.btnToggleTelem.addEventListener('click', () => {
        if (this.drawerTelemetry) this.drawerTelemetry.classList.toggle('active');
      });
    }
    if (this.btnCloseTelem) {
      this.btnCloseTelem.addEventListener('click', () => {
        if (this.drawerTelemetry) this.drawerTelemetry.classList.remove('active');
      });
    }

    // Referencias dentro del drawer de telemetría detallada
    this.elS1Alt = document.getElementById('det-s1-alt');
    this.elS1Vel = document.getElementById('det-s1-vel');
    this.elS1Acc = document.getElementById('det-s1-acc');
    this.elS1Thrust = document.getElementById('det-s1-thrust');
    this.elS1Status = document.getElementById('det-s1-status');
    this.elS1Pitch = document.getElementById('det-s1-pitch');

    this.elS2Alt = document.getElementById('det-s2-alt');
    this.elS2Vel = document.getElementById('det-s2-vel');
    this.elS2Acc = document.getElementById('det-s2-acc');
    this.elS2Apo = document.getElementById('det-s2-apo');
    this.elS2Peri = document.getElementById('det-s2-peri');
    this.elS2Status = document.getElementById('det-s2-status');

    this.elDynamicQ = document.getElementById('det-dynamic-q');
    this.elEventList = document.getElementById('det-event-feed');
  }

  formatTime(seconds) {
    const isNeg = seconds < 0;
    const absSec = Math.abs(seconds);
    const m = Math.floor(absSec / 60);
    const s = Math.floor(absSec % 60);
    const ms = Math.floor((absSec % 1) * 10);
    const prefix = isNeg ? 'T-' : 'T+';
    return `${prefix}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
  }

  update(physics) {
    const s1 = physics.s1;
    const s2 = physics.s2;
    const telem = physics.telemetry;

    // Reloj y fase
    if (this.elTime) {
      this.elTime.textContent = this.formatTime(physics.time);
    }
    if (this.elPhase) {
      this.elPhase.textContent = s1.phase.replace(/_/g, ' ');
    }

    // Indicadores compactos flotantes (no invasivos)
    const activeAlt = Math.max(s1.altitude, s2.altitude);
    const activeVel = Math.max(s1.velocity, s2.velocity);

    if (this.elAlt) {
      this.elAlt.textContent = activeAlt > 1000 ? `${(activeAlt / 1000).toFixed(2)} km` : `${activeAlt.toFixed(0)} m`;
    }
    if (this.elVel) {
      this.elVel.textContent = `${activeVel.toFixed(1)} m/s (Mach ${telem.mach.toFixed(1)})`;
    }
    if (this.elGForce) {
      this.elGForce.textContent = `${s1.gForce.toFixed(2)} G`;
    }

    // Barras compactas de combustible
    const s1Pct = Math.max(0, (s1.fuel / s1.fuelCapacity) * 100);
    if (this.elFuelBarS1) this.elFuelBarS1.style.width = `${s1Pct}%`;
    if (this.elFuelTextS1) this.elFuelTextS1.textContent = `${s1Pct.toFixed(0)}%`;

    const s2Pct = Math.max(0, (s2.fuel / s2.fuelCapacity) * 100);
    if (this.elFuelBarS2) this.elFuelBarS2.style.width = `${s2Pct}%`;
    if (this.elFuelTextS2) this.elFuelTextS2.textContent = `${s2Pct.toFixed(0)}%`;

    // BANNER DE REPERCUSIONES / FALLOS O ÉXITO
    if (this.elAlertBanner) {
      if (physics.hasExploded || physics.failureReason) {
        this.elAlertBanner.style.display = 'block';
        this.elAlertBanner.className = 'hud-alert-banner danger';
        if (this.elAlertTitle) this.elAlertTitle.textContent = '¡FALLO DE MISIÓN / REPERCUSIÓN DE INGENIERÍA!';
        if (this.elAlertMsg) this.elAlertMsg.textContent = physics.failureReason || 'Pérdida catastrófica del vehículo.';
      } else if (s1.phase === 'STUCK_ON_PAD') {
        this.elAlertBanner.style.display = 'block';
        this.elAlertBanner.className = 'hud-alert-banner warning';
        if (this.elAlertTitle) this.elAlertTitle.textContent = 'ADVERTENCIA: TWR < 1.0 (Sin despegue)';
        if (this.elAlertMsg) this.elAlertMsg.textContent = 'El empuje generado es menor al peso total. El cohete quema combustible sin despegar.';
      } else if (s2.inOrbit && s1.hasLanded) {
        this.elAlertBanner.style.display = 'block';
        this.elAlertBanner.className = 'hud-alert-banner success';
        if (this.elAlertTitle) this.elAlertTitle.textContent = '¡ÉXITO TOTAL DE LA MISIÓN!';
        if (this.elAlertMsg) this.elAlertMsg.textContent = 'Inyección orbital LEO perfecta y aterrizaje suave del Booster en la barcaza completado.';
      } else {
        this.elAlertBanner.style.display = 'none';
      }
    }

    // Telemetría detallada en el cajón desplegable (si está abierto)
    if (this.elS1Alt) this.elS1Alt.textContent = `${(s1.altitude / 1000).toFixed(2)} km`;
    if (this.elS1Vel) this.elS1Vel.textContent = `${s1.velocity.toFixed(1)} m/s`;
    if (this.elS1Acc) this.elS1Acc.textContent = `${s1.acceleration.toFixed(1)} m/s²`;
    if (this.elS1Thrust) this.elS1Thrust.textContent = `${(s1.thrust / 1000).toFixed(0)} kN`;
    if (this.elS1Status) this.elS1Status.textContent = s1.engineStatus;
    if (this.elS1Pitch) this.elS1Pitch.textContent = `${s1.pitch.toFixed(1)}°`;

    if (this.elS2Alt) this.elS2Alt.textContent = `${(s2.altitude / 1000).toFixed(2)} km`;
    if (this.elS2Vel) this.elS2Vel.textContent = `${s2.velocity.toFixed(1)} m/s`;
    if (this.elS2Acc) this.elS2Acc.textContent = `${s2.acceleration.toFixed(1)} m/s²`;
    if (this.elS2Apo) this.elS2Apo.textContent = s2.apoapsis > 0 ? `${s2.apoapsis.toFixed(1)} km` : '---';
    if (this.elS2Peri) this.elS2Peri.textContent = s2.periapsis > 0 ? `${s2.periapsis.toFixed(1)} km` : '---';
    if (this.elS2Status) this.elS2Status.textContent = s2.engineStatus;

    if (this.elDynamicQ) this.elDynamicQ.textContent = `${(telem.dynamicPressureQ / 1000).toFixed(1)} kPa`;

    // Lista de eventos
    if (this.elEventList && telem.events.length > 0) {
      let html = '';
      for (let i = 0; i < Math.min(5, telem.events.length); i++) {
        const ev = telem.events[i];
        html += `<div class="event-item"><span class="ev-time">${ev.time}</span> <span class="ev-desc">${ev.description}</span></div>`;
      }
      this.elEventList.innerHTML = html;
    }
  }
}
