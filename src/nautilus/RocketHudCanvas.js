// HUD aeroespacial nativo en Canvas 2D sobre #hud (RNF-07).
import { dibujarIcono } from './Icons.js';
import { instrumentosPorDefecto, chipsVisibles, nivelesCohete } from './HudConfig.js';

const AZUL = '#d8eaff';
const TENUE = '#8fa8c8';

export class RocketHudCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.w = 0;
    this.h = 0;
    this._ultimoDibujo = 0;
    this.instrumentos = instrumentosPorDefecto();
    this.reservas = [];
  }

  _despejar(x, y, w, hPx) {
    for (let i = 0; i < 6; i++) {
      const r = (this.reservas || []).find((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + hPx > q.y);
      if (!r) break;
      y = r.y + r.h + 6;
    }
    return y;
  }

  setInstrumentos(inst) {
    this.instrumentos = { ...instrumentosPorDefecto(), ...(inst || {}) };
    this._ultimoDibujo = 0;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const rect = this.canvas.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._ultimoDibujo = 0;
  }

  limpiar() {
    if (this.w > 0 && this.h > 0) this.g.clearRect(0, 0, this.w, this.h);
    this._ultimoDibujo = 0;
  }

  static alertas(phys) {
    if (!phys) return [];
    const s1 = phys.s1 || {};
    const out = [];
    if (phys.hasExploded || phys.collapsed) {
      out.push({ nivel: 'critica', texto: phys.failureReason === 'failure.overpressure' ? 'RUPTURA CRIOGÉNICA RUD' : 'FALLO ESTRUCTURAL RUD' });
    } else {
      if ((s1.pressureBar || 0) >= (phys.params?.tankPressureLimitBar || 65) * 0.85) out.push({ nivel: 'critica', texto: 'SOBREPRESIÓN EN TANQUE' });
      if ((s1.wallK || 0) >= 850) out.push({ nivel: 'critica', texto: 'SOBRECALENTAMIENTO DE TOBERA' });
      if (s1.shortCircuit) out.push({ nivel: 'critica', texto: 'CORTOCIRCUITO BUS 28V' });
      if ((phys.telemetry?.dynamicPressureQ || 0) >= 34000) out.push({ nivel: 'aviso', texto: 'ZONA MAX-Q ALTA PRESIÓN' });
      if (phys.started && !s1.hasLanded && s1.fuelCapacity > 0 && s1.fuel / s1.fuelCapacity < 0.08) {
        out.push({ nivel: 'aviso', texto: 'RESERVA CRÍTICA DE PROPELENTE' });
      }
    }
    return out;
  }

  _etapaActiva(phys, ctx) {
    const s1 = phys.s1 || {};
    const s2 = phys.s2 || {};
    const cam = ctx?.camara || 'FULL';
    const isLunar = phys.params?.missionMode === 'lunar';
    const focusS2 = Boolean(
      phys.isSeparated && (
        cam === 'STAGE2' ||
        (cam !== 'STAGE1' && (s1.hasLanded || (isLunar && s2.phase !== 'PRE_LAUNCH')))
      )
    );
    return { active: focusS2 ? s2 : s1, other: focusS2 ? s1 : s2, label: focusS2 ? 'S2' : 'S1', otherLabel: focusS2 ? 'S1' : 'S2' };
  }

  dibujar(phys, ctx = { mostrarDatos: true }) {
    const ahora = performance.now();
    if (ahora - this._ultimoDibujo < 45) return;
    this._ultimoDibujo = ahora;
    this.limpiar();
    if (!ctx.mostrarDatos || !phys || !(this.w > 80 && this.h > 80)) return;

    const { active } = this._etapaActiva(phys, ctx);
    const g = this.g;
    this._estado(g, phys, ctx);
    this._alertas(g, RocketHudCanvas.alertas(phys));

    const esc = Math.min(1, this.w / 780);
    const base = this.h - 76 * esc - 10;
    let slot = 0;
    const cx = () => 74 * esc + 14 + 124 * esc * slot++;

    if (this.instrumentos.horizonte) {
      this._horizonte(g, cx(), base, 52 * esc, active.pitch ?? 90);
    }
    if (this.instrumentos.brujula) {
      this._apogeoDial(g, cx(), base, 52 * esc, phys, active);
    }
    if (this.instrumentos.escalaAltitud && this.w > 460) {
      this._escalaAltitud(g, cx() - 48 * esc, base - 64 * esc, 22, 128 * esc, phys, active);
    }
    if (this.instrumentos.radar && this.w > 540) {
      this._radarTrayectoria(g, this.w - 76 * esc - 14, base, 58 * esc, phys);
    }
  }

  _chip(g, x, y, ic, texto, nivel) {
    const col = nivel?.id === 'critico' ? '#ff7a6a' : nivel?.id === 'aviso' ? '#ffb020' : AZUL;
    g.fillStyle = 'rgba(5, 19, 34, 0.78)';
    g.beginPath();
    g.roundRect(x, y, 186, 28, 8);
    g.fill();
    if (nivel?.id && nivel.id !== 'normal') {
      g.strokeStyle = col;
      g.lineWidth = 1.4;
      g.stroke();
    }
    dibujarIcono(g, ic, x + 7, y + 5, 18, 18);
    g.fillStyle = col;
    g.font = '600 12.5px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(texto, x + 31, y + 18);
    if (nivel?.texto) {
      g.font = '700 9px system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillText(nivel.texto, x + 179, y + 17);
      g.textAlign = 'left';
    }
  }

  _estado(g, phys, ctx) {
    const { active, other, label, otherLabel } = this._etapaActiva(phys, ctx);
    const niv = nivelesCohete(phys, active);
    const fuelPct = active.fuelCapacity > 0 ? Math.max(0, Math.min(1, active.fuel / active.fuelCapacity)) : 0;
    const machVal = active.mach ?? phys.telemetry?.mach ?? 0;
    const qKpaVal = ((active.dynamicPressureQ ?? phys.telemetry?.dynamicPressureQ) || 0) / 1000;

    const filas = {
      altitud: () => ['rocket', `Alt ${(active.altitude / 1000).toFixed(2)} km · ${otherLabel} ${(other.altitude / 1000).toFixed(1)}`],
      velocidad: () => ['velocidad', `${Math.round(active.velocity || 0)} m/s · M${machVal.toFixed(1)}`],
      presion: () => ['presion', `Q ${qKpaVal.toFixed(1)} kPa · ${(active.pressureBar || 0).toFixed(1)} bar`],
      termometro: () => ['termometro', `Tobera ${Math.round(active.wallK || 293)} K`],
      bus: () => ['electricidad', `Bus ${(active.voltageV || 28).toFixed(1)}V · ${Math.round(active.currentA || 0)}A`]
    };

    let y = this._despejar(12, 12, 186, 28);
    for (const id of chipsVisibles(this.instrumentos)) {
      if (id === 'combustible') {
        const n = niv.combustible;
        const col = n.id === 'aviso' ? '#ffb020' : AZUL;
        g.fillStyle = 'rgba(5, 19, 34, 0.78)';
        g.beginPath();
        g.roundRect(12, y, 186, 28, 8);
        g.fill();
        dibujarIcono(g, 'combustible', 19, y + 5, 18, 18);
        g.fillStyle = col;
        g.font = '600 11px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(label, 41, y + 18);
        g.fillStyle = 'rgba(160,190,230,.24)';
        g.fillRect(60, y + 10, 84, 8);
        g.fillStyle = fuelPct < 0.2 ? '#ffb020' : '#43c9e7';
        g.fillRect(60, y + 10, 84 * fuelPct, 8);
        g.fillStyle = AZUL;
        g.font = '600 11px system-ui, sans-serif';
        g.fillText(`${Math.round(fuelPct * 100)}%`, 150, y + 18);
      } else if (filas[id]) {
        const [ic, txt] = filas[id]();
        this._chip(g, 12, y, ic, txt, niv[id]);
      }
      y = this._despejar(12, y + 34, 186, 28);
    }
  }

  _alertas(g, list) {
    if (!list.length) return;
    let y = 58;
    for (const a of list.slice(0, 3)) {
      const col = a.nivel === 'critica' ? '#ff5a5a' : '#ffb020';
      g.fillStyle = a.nivel === 'critica' ? 'rgba(65, 12, 16, .88)' : 'rgba(52, 34, 4, .88)';
      const x = Math.max(212, this.w - 254);
      g.beginPath();
      g.roundRect(x, y, 240, 26, 7);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 1.4;
      g.stroke();
      dibujarIcono(g, 'alerta', x + 7, y + 4, 18, 18);
      g.fillStyle = '#fff';
      g.font = '700 11.5px system-ui, sans-serif';
      g.textAlign = 'left';
      g.fillText(a.texto, x + 31, y + 17);
      y += 32;
    }
  }

  _horizonte(g, cx, cy, r, pitchDeg) {
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(6, 20, 40, 0.8)';
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    const tilt = ((90 - pitchDeg) * Math.PI) / 180;
    g.translate(cx, cy);
    g.rotate(tilt);
    g.fillStyle = 'rgba(18, 66, 94, 0.65)';
    g.fillRect(-r * 1.5, 0, r * 3, r * 1.5);
    g.strokeStyle = '#43c9e7';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r, 0);
    g.stroke();
    g.restore();

    g.strokeStyle = 'rgba(112, 190, 220, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = TENUE;
    g.font = '700 10px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(`PITCH ${Math.round(pitchDeg)}°`, cx, cy + r - 8);
  }

  _apogeoDial(g, cx, cy, r, phys, activeStage) {
    const s2 = activeStage || phys.s2 || {};
    const rawApo = Number.isFinite(s2.apoapsis) ? Math.max(0, s2.apoapsis) : 384400;
    const apoTxt = rawApo >= 10000 ? `${(rawApo / 1000).toFixed(1)} Mm` : `${Math.round(rawApo)} km`;
    g.save();
    g.fillStyle = 'rgba(6, 20, 40, 0.78)';
    g.strokeStyle = 'rgba(112, 190, 220, 0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const frac = Math.min(1, Math.max(0, rawApo / 300));
    g.strokeStyle = phys.s2?.inOrbit ? '#3ddc84' : '#43c9e7';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, r - 8, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5);
    g.stroke();
    g.fillStyle = '#e8f6ff';
    g.font = '700 11px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('APOGEO', cx, cy - 8);
    g.font = '700 13px system-ui, sans-serif';
    g.fillText(apoTxt, cx, cy + 9);
    g.fillStyle = TENUE;
    g.font = '600 9.5px system-ui, sans-serif';
    g.fillText(phys.s2?.inOrbit ? 'ÓRBITA OK' : `T+${(phys.time || 0).toFixed(1)}s`, cx, cy + 24);
    g.restore();
  }

  _escalaAltitud(g, x, y, w, hPx, phys, activeStage) {
    const altKm = Math.max(0, ((activeStage?.altitude ?? phys.s2?.altitude ?? phys.s1?.altitude) || 0) / 1000);
    const maxKm = phys.params?.missionMode === 'lunar' ? 250 : 220;
    const pct = Math.min(1, altKm / maxKm);
    g.fillStyle = 'rgba(6, 20, 40, 0.76)';
    g.fillRect(x, y, w, hPx);
    g.strokeStyle = 'rgba(112, 190, 220, 0.45)';
    g.strokeRect(x, y, w, hPx);
    const fillH = pct * hPx;
    g.fillStyle = '#43c9e7';
    g.fillRect(x + 3, y + hPx - fillH, w - 6, fillH);
    g.fillStyle = AZUL;
    g.font = '700 10px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(`${Math.round(altKm)}k`, x + w / 2, y - 5);
  }

  _radarTrayectoria(g, cx, cy, r, phys) {
    g.save();
    g.fillStyle = 'rgba(5, 22, 34, 0.82)';
    g.strokeStyle = 'rgba(112, 190, 220, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Eje PAD -> Barcaza ASDS (40 km) -> S2
    const shipX = cx + r * 0.45;
    g.strokeStyle = 'rgba(112, 190, 220, 0.25)';
    g.beginPath();
    g.moveTo(cx - r * 0.75, cy + r * 0.42);
    g.lineTo(cx + r * 0.75, cy + r * 0.42);
    g.stroke();

    // Barcaza ASDS
    g.fillStyle = '#3ddc84';
    g.fillRect(shipX - 6, cy + r * 0.39, 12, 4);

    // Luna si está en misión lunar
    if (phys.params?.missionMode === 'lunar') {
      g.fillStyle = '#ffe599';
      g.beginPath();
      g.arc(cx + r * 0.62, cy - r * 0.46, 7, 0, Math.PI * 2);
      g.fill();
    }

    // Posición Booster S1
    const scaleX = (r * 1.2) / 100000;
    const scaleY = (r * 0.9) / 160000;
    const bx = Math.max(cx - r * 0.75, Math.min(cx + r * 0.75, cx - r * 0.65 + (phys.s1?.downrange || 0) * scaleX));
    const by = Math.max(cy - r * 0.72, Math.min(cy + r * 0.42, cy + r * 0.42 - (phys.s1?.altitude || 0) * scaleY));
    g.fillStyle = '#43c9e7';
    g.beginPath();
    g.arc(bx, by, 4, 0, Math.PI * 2);
    g.fill();

    // Posición S2
    const s2x = Math.max(cx - r * 0.75, Math.min(cx + r * 0.75, cx - r * 0.65 + (phys.s2?.downrange || 0) * scaleX * 0.25));
    const s2y = Math.max(cy - r * 0.78, Math.min(cy + r * 0.4, cy + r * 0.42 - (phys.s2?.altitude || 0) * scaleY));
    g.fillStyle = '#ffb020';
    g.beginPath();
    g.arc(s2x, s2y, 3.5, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = TENUE;
    g.font = '700 9px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('RADAR TRAYECTORIA', cx, cy + r + 13);
    g.restore();
  }
}
