// Pantalla de inicio AETHER con estética NAUTILUS v14: hero espacial, acciones rápidas y tarjetas STEAM.
const PLANTILLA = `
<div class="nx-home">
  <header class="nx-top">
    <div>
      <span class="nx-eyebrow">CENTRO ESPACIAL AETHER · EQUIPO 9</span>
      <h1>Panel de misión orbital</h1>
      <p>Ensambla el lanzador multietapa, valida combustibles y recupera la primera etapa.</p>
    </div>
    <a class="nx-pill" href="#/ruta">✦ Continuar ruta STEAM</a>
  </header>

  <section class="nx-hero">
    <div class="nx-hero-copy">
      <span class="nx-tag"><i></i> SIMULACIÓN AEROESPACIAL EDUCATIVA · 3DOF</span>
      <h2>Diseña. Construye.<br><em>Despega.</em></h2>
      <p>Experimenta con ingeniería orbital reutilizable en 3D. Combina 9 secciones y 3 familias técnicas (Clásica RP-1, Compacta Metano, Pesada Hidrógeno), analiza Max-Q y vuela rumbo a órbita LEO o la Luna.</p>
      <div class="nx-actions">
        <a class="nx-btn nx-primary" href="#/ensamblaje">Abrir ensamblador 3D <b>→</b></a>
        <a class="nx-btn nx-secondary" href="#/pruebas">Ir a pruebas y vuelo</a>
      </div>
      <div class="nx-quick">
        <button type="button" class="nx-link" data-accion="fam-b">Cargar cohete Familia B (Metano)</button>
        <button type="button" class="nx-link" data-accion="fam-c">Cargar cohete Familia C (Pesado)</button>
        <a class="nx-link" href="#/libros">Leer libros técnicos de piezas y física</a>
      </div>
      <div class="nx-trust">
        <span>✓ Motor Babylon.js 9.35 local</span>
        <span>✓ Gráficas Canvas 2D y análisis Max-Q</span>
        <span>✓ 100 % operativo sin internet</span>
      </div>
    </div>

    <div class="nx-visual">
      <div class="nx-depth nx-d1">Max-Q · 12 km</div>
      <div class="nx-depth nx-d2">Órbita LEO · 200 km / 🌕 Luna</div>
      <div class="nx-ring"></div>
      <div class="nx-ring nx-r2"></div>
      <svg viewBox="0 0 740 340" role="img" aria-label="Ilustración técnica de cohete orbital reutilizable AETHER">
        <defs>
          <linearGradient id="nxBody" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stop-color="#f2f7fb"/>
            <stop offset="55%" stop-color="#76c7db"/>
            <stop offset="100%" stop-color="#143d52"/>
          </linearGradient>
          <linearGradient id="nxFlame" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffbb33" stop-opacity="0"/>
            <stop offset="65%" stop-color="#ff8833" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="#fff4c4"/>
          </linearGradient>
        </defs>
        <g opacity=".22" stroke="#8ad9e9" stroke-dasharray="4 10">
          <path d="M30 60H710M30 280H710M110 25V315M630 25V315"/>
        </g>
        <!-- Órbita curva hacia la Luna -->
        <path d="M110 265 Q 370 110 645 95" fill="none" stroke="#43c9e7" stroke-width="2.5" stroke-dasharray="7 6" opacity=".65"/>
        <circle cx="650" cy="86" r="34" fill="#9fb0bf" stroke="#e4eef5" stroke-width="2" opacity=".9"/>
        <circle cx="640" cy="78" r="7" fill="#6f7f8c"/>
        <circle cx="660" cy="96" r="5" fill="#7c8d9c"/>
        <!-- Flama de escape horizontal estilizada -->
        <path d="M62 178 Q125 164 168 178 Q125 192 62 178 Z" fill="url(#nxFlame)"/>
        <!-- Silueta cohete orbital horizontal -->
        <g transform="translate(0, 6)">
          <!-- Patas / Aletas base -->
          <path d="M180 144 L158 124 L216 144 Z M180 200 L158 220 L216 200 Z" fill="#17455c" stroke="#75c5d9" stroke-width="2.5"/>
          <!-- Toberas S1 -->
          <path d="M168 153 L184 150 L184 194 L168 191 Z" fill="#23485c" stroke="#8ee0ef" stroke-width="2"/>
          <!-- Etapa 1 -->
          <rect x="184" y="144" width="166" height="56" rx="4" fill="url(#nxBody)" stroke="#75c5d9" stroke-width="2.5"/>
          <rect x="200" y="144" width="28" height="56" fill="#0f2334" opacity=".65"/>
          <!-- Anillo Interetapa y Aletas de rejilla -->
          <rect x="350" y="146" width="26" height="52" fill="#0b1f30" stroke="#43c9e7" stroke-width="2"/>
          <!-- Etapa 2 y 3 -->
          <rect x="376" y="149" width="112" height="46" rx="3" fill="url(#nxBody)" stroke="#75c5d9" stroke-width="2.5"/>
          <!-- Cofia y Cápsula + LES -->
          <path d="M488 149 L548 157 L548 187 L488 195 Z" fill="#d9eef7" stroke="#75c5d9" stroke-width="2.5"/>
          <path d="M548 161 L596 172 L548 183 Z" fill="#43c9e7" stroke="#c4f4ff" stroke-width="2"/>
          <path d="M596 172 L626 172" stroke="#ffcf5a" stroke-width="4" stroke-linecap="round"/>
          <!-- Franja de telemetría -->
          <line x1="234" y1="172" x2="478" y2="172" stroke="#081c2b" stroke-width="2" opacity=".45"/>
        </g>
        <g fill="#9de8f4" opacity=".85">
          <circle cx="145" cy="70" r="3"/><circle cx="485" cy="52" r="2.5"/><circle cx="590" cy="260" r="4"/><circle cx="230" cy="270" r="2.5"/>
        </g>
      </svg>
      <div class="nx-float-card">
        <small>TELEMETRÍA DE PLATAFORMA</small>
        <b><i></i> 9 secciones · 3 familias · Listo</b>
      </div>
    </div>
  </section>

  <section class="nx-overview">
    <div class="nx-section-title">
      <div>
        <span class="nx-eyebrow">TU HOJA DE RUTA</span>
        <h2>Del taller de ensamblaje a la órbita terrestre y lunar</h2>
        <p>Elige un flujo paso a paso o entra directo al simulador 3D.</p>
      </div>
      <span class="nx-counter" id="nx-progress">0 / 5 fases STEAM</span>
    </div>
    <div class="nx-cards">
      <a class="nx-card" href="#/ruta">
        <span class="nx-number">01</span>
        <span class="nx-ico nx-cyan">∑</span>
        <h3>Ruta STEAM (M·S·E·T·A)</h3>
        <p>Calcula Δv (Tsiolkovsky), experimenta con toberas, construye el vehículo y programa el aterrizaje.</p>
        <b>Continuar ruta <span>→</span></b>
      </a>
      <a class="nx-card" href="#/ensamblaje">
        <span class="nx-number">02</span>
        <span class="nx-ico nx-blue">⚒</span>
        <h3>Ensamblaje 3D y Combustibles</h3>
        <p>Arrastra piezas al cohete 3D, alterna Familias A/B/C, inspecciona en rayos X (X) y carga tanques.</p>
        <b>Abrir taller 3D <span>→</span></b>
      </a>
      <a class="nx-card" href="#/pruebas">
        <span class="nx-number">03</span>
        <span class="nx-ico nx-green">🚀</span>
        <h3>Pruebas, Estrés y Resultados</h3>
        <p>Lanza misiones LEO reutilizables en barcaza ASDS o vuela a la Luna, analiza Max-Q y exporta gráficas.</p>
        <b>Abrir simulador <span>→</span></b>
      </a>
    </div>
  </section>

  <footer class="nx-footer">
    <span>AETHER · COHETE ORBITAL REUTILIZABLE · EQUIPO 9</span>
    <span>Babylon.js 9.35 local · Canvas 2D HUD · 100 % Offline</span>
  </footer>
</div>
`;

export function HomeScreen(app) {
  return {
    async mount() {
      app.mostrarEscena(false);
      app.panel.innerHTML = PLANTILLA;
      app.panel.scrollTop = 0;

      const comp = app.progress?.state?.completed?.length || 0;
      const badge = app.panel.querySelector('#nx-progress');
      if (badge) badge.textContent = `${comp} / 5 fases STEAM`;

      app.panel.querySelector('[data-accion="fam-b"]')?.addEventListener('click', () => {
        app.setFamilyAll('B');
        location.hash = '#/ensamblaje';
      });
      app.panel.querySelector('[data-accion="fam-c"]')?.addEventListener('click', () => {
        app.setFamilyAll('C');
        location.hash = '#/ensamblaje';
      });
    },
    unmount() {}
  };
}
