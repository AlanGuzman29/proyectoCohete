# Bitácora Técnica e Histórica del Proyecto

**Proyecto:** Simulación y Telemetría de Cohete Orbital Reutilizable  
**Equipo:** 9  
**Metodología de Gestión (Fase 1):** Kanban  
**Product Manager:** Ángel Emmanuel Ornelas Vázquez  
**Tablero Trello Oficial:** [https://trello.com/invite/b/6adbb65f5600fd5586de4c56/ATTIca19c9508c4605e03d1a6222692ac2b33BF51C5B/proyectocohete](https://trello.com/invite/b/6adbb65f5600fd5586de4c56/ATTIca19c9508c4605e03d1a6222692ac2b33BF51C5B/proyectocohete)  
**Repositorio GitHub:** [https://github.com/AlanGuzman29/proyectoCohete](https://github.com/AlanGuzman29/proyectoCohete)  

---

## 1. Integrantes del Equipo y Asignación de Roles

| Integrante | Rol en el Proyecto | Responsabilidades Principales |
|---|---|---|
| **Ángel Emmanuel Ornelas Vázquez** | Product Manager (PM) & Arquitecto de Software | Gestión del flujo Kanban (RNF-11), supervisión de la matriz de requisitos (RF-01 a RF-07, RNF-01 a RNF-11), trazabilidad con el tablero de Trello, arquitectura global del software y bitácora técnica. |
| **Axel Joakim Martínez Castro** | Ingeniero de Simulación & Dinámica Orbital | Formulación matemática de las leyes de vuelo, ecuaciones de Tsiolkovsky, arrastre barométrico exponencial, dinámica de separación de etapas, maniobra Boostback y encendido de aterrizaje en barcaza marina (*drone ship*). |
| **Alan Enrique Guzmán Velázquez** | Desarrollador 3D & Motor Gráfico | Modelado 3D procedural, generación de activos exclusivamente en formato glTF 2.0 (RNF-06), configuración del motor Babylon.js 9+ (RNF-05), materiales PBR, sistemas de partículas de empuje y control de cámara. |
| **Hugo Alberto Montoya Guerrero** | Desarrollador Front-End & Telemetría | Maquetación responsiva con HTML5 y CSS3 nativos (RNF-01, RNF-04), programación del motor de gráficos dinámicos con la API nativa de HTML5 Canvas 2D (RNF-07), diseño de iconografía vectorial SVG (RNF-08) y HUD aeroespacial. |

---

## 2. Cronología de Pasos y Decisiones Técnicas

### Sprint 0: Definición de Requisitos, Restricciones y Arquitectura
- **Fecha:** Inicio del proyecto
- **Responsable:** Ángel Emmanuel Ornelas Vázquez (PM)
- **Decisiones Técnicas:**
  1. Se formalizaron los requerimientos funcionales (RF-01 a RF-07) y no funcionales (RNF-01 a RNF-11).
  2. **Prohibición estricta de TypeScript y jQuery (RNF-03):** Se acordó utilizar JavaScript estándar Vanilla JS organizado en módulos ES6 nativos (`import`/`export`).
  3. **Prohibición de Frameworks de Front-End y CSS (RNF-04):** Se descartó el uso de React, Angular, Vue, Tailwind y Bootstrap. El diseño se construyó con CSS3 puro utilizando variables temáticas (`:root`), Flexbox, CSS Grid y efectos de desenfoque de fondo (*glassmorphism*).
  4. **Motor 3D Babylon.js (RNF-05):** Selección de Babylon.js como motor WebGL de alto rendimiento para el entorno espacial interactivo.
  5. **Formato 3D glTF/GLB (RNF-06):** Prohibición absoluta del formato obsoleto `.obj` a favor de `.gltf` / `.glb` con buffers binarios PBR.
  6. **Gráficos 2D sobre Canvas nativo (RNF-07):** Se prohibieron librerías como Chart.js o D3; los gráficos de telemetría se dibujan directamente con llamadas 2D (`ctx.beginPath()`, `ctx.moveTo()`, etc.).
  7. **Iconografía SVG nativa (RNF-08):** Todos los iconos se incorporaron como vectores escalables `.svg`, eliminando cualquier imagen ráster o fuente de iconos externa.

---

### Sprint 1: Modelado Tridimensional y Estructura en 2 Etapas (RF-01, RF-02, RNF-06)
- **Responsable:** Alan Enrique Guzmán Velázquez
- **Decisiones Técnicas:**
  1. Diseño del Cohete en 2 etapas físicas desacoplables:
     - **Etapa 1 (Booster Reutilizable):** Fuselaje cilíndrico de 26 m de altura y 3.7 m de diámetro, inter-etapas de fibra de carbono, 4 aletas de rejilla de titanio (*grid fins*) en la parte superior, racor octaweb con 9 toberas de motor en la base y 4 patas retráctiles de aterrizaje.
     - **Etapa 2 (Nave Orbital):** Tanque de combustible criogénico, tobera de motor de vacío con campana de gran relación de expansión, y cofia aerodinámica protectora con satélite DInSAR / radar de apertura sintética en su interior.
  2. Implementación de un generador procedural glTF 2.0 que exporta la geometría con buffers empaquetados en base64:
     - `etapa1_booster.gltf` (46.5 KB)
     - `etapa2_orbital.gltf` (28.7 KB)
     - `cohete_completo.gltf` (58.9 KB)
  3. Configuración de escena en Babylon.js con cielo estrellado de 1200 unidades, Sol direccional, luz hemisférica espacial, plataforma de lanzamiento con torre umbilical y barcaza marítima autónoma (*Autonomous Spaceport Drone Ship*) con diana circular de aterrizaje.

---

### Sprint 2: Dinámica de Vuelo, Ecuaciones Orbitales y Separación (RF-02, RF-04)
- **Responsable:** Axel Joakim Martínez Castro
- **Fundamentación Teórica:** Basada en las tesis y papers proporcionados:
  - *Mariana Sá (2020):* Mecánica orbital de 2 cuerpos, consumo continuo de masa según la ecuación del cohete de Tsiolkovsky:
    $$\dot{m}(t) = -\frac{T}{I_{sp} \cdot g_0}$$
    Aceleración con gravedad newtoniana variable:
    $$g(r) = \frac{\mu_\oplus}{(R_\oplus + h)^2}$$
    Arrastre atmosférico barométrico exponencial:
    $$\rho(h) = \rho_0 \cdot \exp\left(-\frac{h}{H_s}\right), \quad F_D = \frac{1}{2} \rho(h) v^2 C_D A$$
    Presión dinámica instantánea y cálculo de Max-Q:
    $$Q = \frac{1}{2} \rho(h) v^2$$
  - *Husain Cerruti (2022) & Servidia & España (2020):* Arquitectura de máquina de estados de vuelo con patrón *Event Notification Pattern* (ENP):
    1. `LIFTOFF`: Despegue vertical con empuje al 100% (7.6 MN, TWR inicial 1.47).
    2. `GRAVITY_TURN`: Cabeceo continuo por gravedad hacia el vector velocidad orbital.
    3. `MAX_Q`: Punto de máxima solicitación aerodinámica (~30 kPa a ~12 km de altitud).
    4. `MECO` (Main Engine Cutoff): Apagado de motores de la Etapa 1 a 68 km de altitud tras agotar el propelente de ascenso.
    5. `STAGE_SEPARATION`: Desacople físico de etapas y encendido del motor de vacío (SES-1) de la Etapa 2.
    6. **Retorno de Etapa 1:**
       - Giro de cabeceo (*Flip maneuver*) mediante propulsores RCS.
       - *Boostback Burn* para invertir el vector de velocidad horizontal hacia la barcaza.
       - *Ballistic Coast* (caída libre hasta 65 km con estabilización por aletas de rejilla).
       - *Entry Burn* a 65 km para frenar antes de ingresar en la atmósfera densa.
       - *Suicide Landing Burn* en los últimos 2.8 km con despliegue de patas a 80 metros y contacto suave a $v \le 1.5$ m/s sobre la diana de la barcaza.
    7. **Inserción de Etapa 2:**
       - Aceleración continua en vacío ($I_{sp} = 348$ s).
       - Eyección de la cofia protectora a $h \ge 110$ km.
       - Inyección orbital LEO a $v \approx 7780$ m/s y corte de motor (SECO).

---

### Sprint 3: Gráficos 2D Canvas y Telemetría en Tiempo Real (RF-04, RF-05, RNF-07, RNF-08)
- **Responsable:** Hugo Alberto Montoya Guerrero
- **Decisiones Técnicas:**
  1. Creación de la clase `TelemetryChartRenderer` utilizando **únicamente la API nativa de HTML5 Canvas 2D**:
     - Subdivisión en cuadrícula de 4 subgráficos (Altitud vs Tiempo, Velocidad vs Tiempo, Aceleración vs Tiempo, Combustible vs Tiempo).
     - Modos de visualización individual y vista combinada 4x.
     - Auto-escalado dinámico según valores máximos registrados.
     - Trazado de curvas con rellenos degradados luminosos (`createLinearGradient`) y cuadrículas métricas etiquetadas.
  2. Implementación del panel HUD de telemetría a 60 FPS con lectura digital de altitud, velocidad, Mach, aceleración, G-force, nivel porcentual y masa de propelente por etapa, estado de motores y elementos orbitales calculados (apogeo, perigeo, periodo).
  3. Controles interactivos con iconos vectoriales SVG nativos: Iniciar, Pausar, Reiniciar, Modificador de Velocidad (1x, 2x, 5x), Disparador de Separación de Etapas y Selectores de Cámara (Completo, Etapa 1, Etapa 2, Plataforma).

---

### Sprint 5: Taller Modular VAB, Desaturación de Interfaz y Física de Fallos Realistas
- **Responsables:** Equipo 9 (Ángel Ornelas, Axel Martínez, Alan Guzmán, Hugo Montoya)
- **Decisiones Técnicas:**
  1. **Rediseño No Saturado (Clean Cinematic HUD):** Se eliminaron los paneles laterales invasivos fijos a favor de indicadores minimalistas flotantes y cajones deslizables (*Slide Drawers*) para el taller VAB y la telemetría detallada.
  2. **Taller de Ensamblaje Modular (VAB):** Selección interactiva de componentes por etapas (tanques estándar/extendido/compacto, 9x Merlin/9x Raptor/4x Hydrolox/3x insuficiente, aletas de rejilla de titanio o sin aletas, patas de aterrizaje retráctiles o desechables, cargas útiles DInSAR/GEO/Sobrecarga).
  3. **Química de Propelentes y Repercusiones de Ingeniería:**
     - *TWR < 1.0:* El cohete no puede despegar; quema propelente en la plataforma sin ganar altitud.
     - *Incompatibilidad Química:* Detonación catastrófica en plataforma (*RUD*) en T+1.4s con sacudida de pantalla y desintegración.
     - *Sin Aletas de Rejilla (Grid Fins):* Volteo descontrolado (*tumble*) en reentrada atmosférica a Mach 3.4 y pérdida del vehículo.
     - *Sin Patas de Aterrizaje:* El booster frena nominalmente pero colapsa y explota al impactar contra la barcaza en el océano.
     - *Exceso de Carga Útil en Etapa 2:* No alcanza la velocidad orbital LEO (7,800 m/s); reentrada y caída en el océano.
     - *Configuración Nominal Óptima:* Misión 100% exitosa con inyección orbital LEO y recuperación del booster.

---

## 3. Matriz de Cumplimiento de Requisitos

| Código | Requisito | Estado | Evidencia de Implementación |
|---|---|---|---|
| **RF-01** | Visualización del Modelo 3D | **Cumplido** | Renderizado en Babylon.js 9+ con iluminación PBR, estrellas, atmósfera y plataforma. |
| **RF-02** | Diseño en 2 Etapas (Separación/Ensamblaje) | **Cumplido** | Etapa 1 Booster con patas y aletas; Etapa 2 Orbital con motor de vacío; separación animada y perfiles de retorno/inserción. |
| **RF-03** | Control de Cámara 3D | **Cumplido** | `ArcRotateCamera` con rotación, zoom, desplazamiento y presets de enfoque (Completo, S1, S2, Pad). |
| **RF-04** | Panel de Telemetría en Tiempo Real | **Cumplido** | Lecturas de altitud, velocidad, aceleración, combustible por etapa, estado de motores e inclinación. |
| **RF-05** | Gráficos Dinámicos de Telemetría | **Cumplido** | Gráficos en tiempo real de altitud vs tiempo, velocidad vs tiempo, aceleración y combustible. |
| **RF-06** | Controles de Simulación | **Cumplido** | Botones interactivos con iconografía SVG nativa (Play, Pause, Reset, 1x/2x/5x, Separación, Vistas). |
| **RF-07** | Bitácora Técnica e Histórica | **Cumplido** | Módulo modal interactivo integrado en la UI y documento formal `BITACORA_TECNICA.md`. |
| **RNF-01** | Estándares Web Nativos | **Cumplido** | Construcción exclusiva con HTML5 y CSS3 nativos. |
| **RNF-02** | Lenguaje JavaScript Puro (Vanilla JS) | **Cumplido** | Módulos ES6 puros (`import` / `export`) sin transpiladores ni frameworks. |
| **RNF-03** | Prohibición de TypeScript y jQuery | **Cumplido** | Cero archivos `.ts`; cero llamadas `$()` o librerías DOM externas. |
| **RNF-04** | Restricción de Frameworks Adicionales | **Cumplido** | Sin React, Angular, Vue, Svelte, Tailwind ni Bootstrap. |
| **RNF-05** | Motor de Renderizado Babylon.js | **Cumplido** | Implementación completa sobre Babylon.js (v9.0+). |
| **RNF-06** | Formato de Modelos 3D (.glb / .gltf) | **Cumplido** | Archivos `etapa1_booster.gltf`, `etapa2_orbital.gltf` y `cohete_completo.gltf` generados; prohibido `.obj`. |
| **RNF-07** | Gráficos 2D en Canvas Nativo | **Cumplido** | Motor `TelemetryChartRenderer` implementado 100% sobre HTML5 Canvas 2D sin Chart.js. |
| **RNF-08** | Iconografía Vectorial SVG Exclusiva | **Cumplido** | Todos los iconos son `.svg` vectoriales nativos; prohibido PNG/JPG o fuentes de iconos. |
| **RNF-09** | Entorno Node.js y Empaquetador | **Cumplido** | Configurado `package.json` con scripts de ejecución y empaquetado. |
| **RNF-10** | Entregable de Distribución (/dist) | **Cumplido** | Carpeta `/dist` generada y verificada con todos los activos listos para desplegar. |
| **RNF-11** | Gestión Kanban (PM Ángel Ornelas) | **Cumplido** | Trazabilidad completa con el tablero de Trello e integración visual en la bitácora. |
