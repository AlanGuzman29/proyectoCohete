import {t} from './i18n.js';
/**
 * Motor de gráficos dinámicos de telemetría 2D en tiempo real
 * Implementado EXCLUSIVAMENTE con la API nativa de HTML5 Canvas 2D (RNF-07)
 * Sin dependencias de frameworks ni librerías externas (RNF-03, RNF-04)
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

export class TelemetryChartRenderer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext('2d');
    
    // Buffer de datos históricos de telemetría
    this.history = [];
    this.maxDataPoints = 300; // ventana deslizante de puntos
    this.activeChart = 'ALL'; // 'ALL', 'ALTITUDE', 'VELOCITY', 'ACCEL', 'FUEL'

    // Paleta de colores temáticos aeroespaciales
    this.colors = {
      grid: 'rgba(255, 255, 255, 0.08)',
      gridSub: 'rgba(255, 255, 255, 0.03)',
      text: '#94a3b8',
      textHighlight: '#f8fafc',
      altitude: '#06b6d4',       // Cyan brillante
      altitudeGrad: 'rgba(6, 182, 212, 0.15)',
      velocity: '#10b981',       // Verde esmeralda
      velocityGrad: 'rgba(16, 185, 129, 0.15)',
      accel: '#f59e0b',          // Ámbar
      accelGrad: 'rgba(245, 158, 11, 0.15)',
      fuelS1: '#ec4899',         // Rosa neón
      fuelS2: '#8b5cf6',         // Púrpura orbital
      eventLine: 'rgba(239, 68, 68, 0.6)' // Rojo evento
    };

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = (rect.width || 600) * dpr;
    this.canvas.height = (rect.height || 260) * dpr;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width || 600;
    this.height = rect.height || 260;
  }

  setActiveChart(chartType) {
    this.activeChart = chartType;
  }

  addPoint(point) {
    // point: { t, alt1, alt2, v1, v2, a1, a2, f1, f2, event }
    this.history.push(point);
    if (this.history.length > this.maxDataPoints) {
      this.history.shift();
    }
  }

  clear() {
    this.history = [];
  }

  render() {
    if (!this.ctx || !this.width || !this.height) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Limpiar fondo
    ctx.clearRect(0, 0, w, h);

    if (this.history.length < 2) {
      this.drawEmptyState(ctx, w, h);
      return;
    }

    if (this.activeChart === 'ALL') {
      this.renderSplitGrid(ctx, w, h);
    } else {
      this.renderSingleGraph(ctx, w, h, this.activeChart);
    }
  }

  drawEmptyState(ctx, w, h) {
    ctx.fillStyle = '#64748b';
    ctx.font = '12px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t("ESPERANDO TELEMETRÍA EN TIEMPO REAL..."), w / 2, h / 2);
  }

  renderSplitGrid(ctx, w, h) {
    const pad = 8;
    const cellW = (w - pad * 3) / 2;
    const cellH = (h - pad * 3) / 2;

    // Cuadrante 1: Altitud (km vs t)
    this.drawSubChart(ctx, pad, pad, cellW, cellH, 'ALTITUD (km)', 
      (p) => Math.max(p.alt1, p.alt2) / 1000.0, this.colors.altitude, this.colors.altitudeGrad, 'km');

    // Cuadrante 2: Velocidad (m/s vs t)
    this.drawSubChart(ctx, pad * 2 + cellW, pad, cellW, cellH, 'VELOCIDAD (m/s)', 
      (p) => Math.max(p.v1, p.v2), this.colors.velocity, this.colors.velocityGrad, 'm/s');

    // Cuadrante 3: Aceleración (Gs vs t)
    this.drawSubChart(ctx, pad, pad * 2 + cellH, cellW, cellH, 'ACELERACIÓN (Gs)', 
      (p) => p.a1 / 9.80665, this.colors.accel, this.colors.accelGrad, 'G');

    // Cuadrante 4: Combustible restante (% vs t)
    this.drawSubChart(ctx, pad * 2 + cellW, pad * 2 + cellH, cellW, cellH, 'COMBUSTIBLE (%)', 
      (p) => p.f1, this.colors.fuelS1, 'rgba(236, 72, 153, 0.12)', '%', (p) => p.f2, this.colors.fuelS2);
  }

  drawSubChart(ctx, x, y, cw, ch, title, valSelector, strokeColor, fillColor, unit, val2Selector = null, stroke2Color = null) {
    // Fondo de la tarjeta del gráfico
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Título y valor actual
    ctx.font = '10px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = this.colors.text;
    ctx.textAlign = 'left';
    ctx.fillText(t(title), x + 10, y + 16);

    const lastPoint = this.history[this.history.length - 1];
    const currVal = valSelector(lastPoint);
    ctx.textAlign = 'right';
    ctx.fillStyle = strokeColor;
    ctx.fillText(`${currVal.toFixed(1)} ${unit}`, x + cw - 10, y + 16);

    // Dimensiones internas de la gráfica
    const gx = x + 35;
    const gy = y + 26;
    const gw = cw - 45;
    const gh = ch - 38;

    // Rango mínimo y máximo
    let minVal = 0;
    let maxVal = -Infinity;
    for (const p of this.history) {
      const v = valSelector(p);
      if (v > maxVal) maxVal = v;
      if (val2Selector) {
        const v2 = val2Selector(p);
        if (v2 > maxVal) maxVal = v2;
      }
    }
    if (maxVal <= 0) maxVal = 10;
    maxVal = maxVal * 1.15; // 15% de margen superior

    // Líneas de cuadrícula horizontal
    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const lineY = gy + (gh * i) / 3;
      ctx.moveTo(gx, lineY);
      ctx.lineTo(gx + gw, lineY);

      // Etiquetas Y
      const gridVal = maxVal - (maxVal * i) / 3;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '8px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(gridVal > 999 ? (gridVal/1000).toFixed(1) + 'k' : gridVal.toFixed(0), gx - 4, lineY + 3);
    }
    ctx.stroke();

    // Función para calcular coordenadas (px, py)
    const n = this.history.length;
    const getCoords = (idx, selector) => {
      const px = gx + (idx / (n - 1)) * gw;
      const v = selector(this.history[idx]);
      const py = gy + gh - ((v - minVal) / (maxVal - minVal)) * gh;
      return { px, py };
    };

    // Trazar curva 1 con relleno degradado
    ctx.beginPath();
    const firstCoord = getCoords(0, valSelector);
    ctx.moveTo(firstCoord.px, firstCoord.py);
    for (let i = 1; i < n; i++) {
      const pt = getCoords(i, valSelector);
      ctx.lineTo(pt.px, pt.py);
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Relleno bajo la curva
    ctx.lineTo(gx + gw, gy + gh);
    ctx.lineTo(gx, gy + gh);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Si hay una segunda serie (ej. combustible Etapa 2)
    if (val2Selector && stroke2Color) {
      ctx.beginPath();
      const firstCoord2 = getCoords(0, val2Selector);
      ctx.moveTo(firstCoord2.px, firstCoord2.py);
      for (let i = 1; i < n; i++) {
        const pt = getCoords(i, val2Selector);
        ctx.lineTo(pt.px, pt.py);
      }
      ctx.strokeStyle = stroke2Color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  renderSingleGraph(ctx, w, h, chartType) {
    const pad = 12;
    const gx = pad + 55;
    const gy = pad + 35;
    const gw = w - gx - pad - 10;
    const gh = h - gy - pad - 25;

    let title = '';
    let valSelector = null;
    let strokeColor = '';
    let fillColor = '';
    let unit = '';

    switch (chartType) {
      case 'ALTITUDE':
        title = 'TELEMETRÍA DE ALTITUD EN TIEMPO REAL';
        valSelector = (p) => Math.max(p.alt1, p.alt2) / 1000.0;
        strokeColor = this.colors.altitude;
        fillColor = this.colors.altitudeGrad;
        unit = 'km';
        break;
      case 'VELOCITY':
        title = 'TELEMETRÍA DE VELOCIDAD ORBITAL';
        valSelector = (p) => Math.max(p.v1, p.v2);
        strokeColor = this.colors.velocity;
        fillColor = this.colors.velocityGrad;
        unit = 'm/s';
        break;
      case 'ACCEL':
        title = 'ACELERACIÓN Y FUERZAS G';
        valSelector = (p) => p.a1 / 9.80665;
        strokeColor = this.colors.accel;
        fillColor = this.colors.accelGrad;
        unit = 'G';
        break;
      case 'FUEL':
        title = 'NIVEL DE PROPELENTE POR ETAPA (%)';
        valSelector = (p) => p.f1;
        strokeColor = this.colors.fuelS1;
        fillColor = 'rgba(236, 72, 153, 0.15)';
        unit = '%';
        break;
    }

    // Cabecera
    ctx.fillStyle = this.colors.textHighlight;
    ctx.font = '12px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(t(title), pad + 10, pad + 18);

    const last = this.history[this.history.length - 1];
    ctx.textAlign = 'right';
    ctx.fillStyle = strokeColor;
    ctx.fillText(`${valSelector(last).toFixed(2)} ${unit}`, w - pad - 10, pad + 18);

    let maxVal = -Infinity;
    for (const p of this.history) {
      const v = valSelector(p);
      if (v > maxVal) maxVal = v;
    }
    if (maxVal <= 0) maxVal = 10;
    maxVal = maxVal * 1.15;

    // Cuadrícula y ejes
    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const ly = gy + (gh * i) / 5;
      ctx.beginPath();
      ctx.moveTo(gx, ly);
      ctx.lineTo(gx + gw, ly);
      ctx.stroke();

      const v = maxVal - (maxVal * i) / 5;
      ctx.fillStyle = this.colors.text;
      ctx.font = '10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(1) + ' ' + unit, gx - 8, ly + 4);
    }

    // Trazar curva principal
    const n = this.history.length;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = gx + (i / (n - 1)) * gw;
      const v = valSelector(this.history[i]);
      const py = gy + gh - (v / maxVal) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Relleno
    ctx.lineTo(gx + gw, gy + gh);
    ctx.lineTo(gx, gy + gh);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Si es combustible, trazar también Etapa 2
    if (chartType === 'FUEL') {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const px = gx + (i / (n - 1)) * gw;
        const v = this.history[i].f2;
        const py = gy + gh - (v / maxVal) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = this.colors.fuelS2;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Leyenda
      ctx.fillStyle = this.colors.fuelS1;
      ctx.fillText(t("■ Etapa 1 (Booster)"), gx + 30, gy - 8);
      ctx.fillStyle = this.colors.fuelS2;
      ctx.fillText(t("■ Etapa 2 (Orbital)"), gx + 170, gy - 8);
    }
  }
}
