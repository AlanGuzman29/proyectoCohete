# Simulación y Ensamblador 3D de Cohete Orbital (Saturn V / Apolo)
**Proyecto:** Prototipo Interactivo y Modelo 3D Armable por Piezas con Torre de Lanzamiento (LUT)  
**Equipo:** 9  
**Product Manager:** Ángel Emmanuel Ornelas Vázquez  
**Integrantes:**
- Alan Enrique Guzmán Velázquez (Modelado 3D & Babylon.js)
- Hugo Alberto Montoya Guerrero (Front-End & Telemetría Canvas 2D)
- Ángel Emmanuel Ornelas Vázquez (Product Manager & Kanban)
- Axel Joakim Martínez Castro (Simulación Física & Dinámica Orbital)

---

## Enlaces Oficiales
- **Tablero Trello (Kanban):** [https://trello.com/invite/b/6adbb65f5600fd5586de4c56/ATTIca19c9508c4605e03d1a6222692ac2b33BF51C5B/proyectocohete](https://trello.com/invite/b/6adbb65f5600fd5586de4c56/ATTIca19c9508c4605e03d1a6222692ac2b33BF51C5B/proyectocohete)
- **Repositorio GitHub:** [https://github.com/AlanGuzman29/proyectoCohete](https://github.com/AlanGuzman29/proyectoCohete)

---

## Cómo Ejecutar el Proyecto

### Opción 1: Ejecución Directa con un Solo Clic (Recomendado en Windows)
Haga doble clic en el archivo:
```text
iniciar_simulador.bat
```
Esto levantará el servidor web local en `http://127.0.0.1:8080/` y abrirá automáticamente su navegador predeterminado.

---

### Opción 2: Servidor Local Nativo con PowerShell
Abra PowerShell en la carpeta del proyecto y ejecute:
```powershell
powershell -ExecutionPolicy Bypass -File .\servidor_local.ps1
```
Luego ingrese en su navegador a `http://127.0.0.1:8080/`.

---

### Opción 3: Servidor Python
```bash
python servidor.py
```

---

## Características Principales del Prototipo 3D

1. **Réplica Exacta de la Imagen de Referencia:**
   - **Torre de Lanzamiento Roja (LUT - Launch Umbilical Tower):** 76 metros de celosía de acero roja, tuberías verticales criogénicas, grúa martillo superior verde oliva y brazos móviles de servicio abatibles (*Swing Arms* y *White Room*).
   - **Plataforma Móvil (MLP):** Pedestales de acero con foso central de escape de llamas.
   - **Saturn V en 9 Piezas Modulares:**
     1. Base de Propulsión S-IC con 5 motores F-1 gigantes, 4 aletas exteriores y carenados con marcas rojas USA.
     2. Fuselaje principal S-IC con patrón de giro en damero blanco y negro (*Roll Pattern*), canalizaciones y rótulo UNITED STATES.
     3. Anillo inter-etapas 1-2 corrugado con retrocohetes (*ullage rockets*).
     4. Etapa 2 (S-II) con 5 motores J-2 criogénicos.
     5. Adaptador cónico de transición inter-etapas 2-3 con anillo de descompresión.
     6. Etapa 3 (S-IVB) con motor J-2 de vacío y Anillo de Instrumentación (IU).
     7. Adaptador Cónico SLA de 4 paneles para el Módulo Lunar.
     8. Módulo de Servicio (SM) plateado pulido con tobera SPS y 4 bloques de propulsores RCS.
     9. Módulo de Mando (CM) con escudo térmico y Torre de Celosía de Escape (LES) con motor y aguja aerodinámica.

2. **Montaje 3D Interactivo por Arrastre (Drag-and-Drop 3D):**
   - Haga clic sobre cualquier pieza y arrástrela verticalmente en el espacio 3D.
   - **Encaje Magnético (Snap):** Al aproximar la pieza a menos de 3 metros de su posición, se acopla automáticamente con destello holográfico verde.
   - Modo *"Desarmar (Arrastrar Piezas)"*: eleva y desordena las piezas para armar el cohete paso a paso.
   - Botón *"Ensamblar Todo"*: monta el vehículo completo de inmediato.

3. **Vista Explosionada (Despiece Progresivo):**
   - Deslizador de rango (0% a 100%) para separar o unir gradualmente todas las piezas a lo largo del eje vertical.

4. **Secuencia de Despegue Cinemática:**
   - Botón *"¡Despegar!"*: retrae los brazos de la torre roja, enciende los 5 motores F-1 con pluma de fuego y humo volumétrico y eleva el cohete hacia la atmósfera siguiendo el ascenso con la cámara.

5. **Cámaras de Inspección Rápida:**
   - Botones para enfocar: Cohete Completo, Cápsula/Torre LES, Base de Motores F-1 o Torre LUT.

---

## Estructura del Proyecto

```text
proyecto-cohete-orbital/
├── package.json                   # Configuración npm y scripts de ejecución (RNF-09)
├── index.html                     # Punto de entrada HTML5 nativo (RNF-01)
├── BITACORA_TECNICA.md            # Bitácora cronológica y trazabilidad Kanban (RF-07, RNF-11)
├── README.md                      # Manual técnico del proyecto
├── servidor_local.ps1             # Servidor web local sin dependencias externas
├── iniciar_simulador.bat          # Lanzador automático de un clic
├── src/
│   ├── main.js                    # Orquestador Vanilla JS con ES6 Modules (RNF-02)
│   ├── simulation/
│   │   ├── stages.js              # Parámetros físicos de Etapa 1 y Etapa 2
│   │   └── rocketPhysics.js       # Ecuaciones orbitales, arrastre y perfiles de vuelo
│   ├── rendering/
│   │   ├── scene3D.js             # Entorno 3D, iluminación y cámara en Babylon.js (RNF-05)
│   │   └── rocketModel.js         # Animación de separación de etapas y partículas
│   ├── ui/
│   │   ├── telemetryCharts.js     # Gráficos dinámicos en HTML5 Canvas 2D puro (RNF-07)
│   │   ├── telemetryHUD.js        # Panel digital de telemetría a 60 FPS (RF-04)
│   │   ├── controls.js            # Controles interactivos con SVG nativo (RF-06, RNF-08)
│   │   └── bitacoraModal.js       # Ventana modal de la bitácora y tablero Kanban (RF-07)
│   └── assets/
│       ├── models/                # Modelos 3D exclusivamente en formato .gltf (RNF-06)
│       │   ├── etapa1_booster.gltf
│       │   ├── etapa2_orbital.gltf
│       │   └── cohete_completo.gltf
│       ├── icons/                 # Iconografía 100% vectorial SVG (RNF-08)
│       │   ├── play.svg, pause.svg, reset.svg, rocket.svg, etc.
│       └── styles/
│           └── main.css           # Estilos visuales nativos CSS3 sin frameworks (RNF-01, RNF-04)
├── dist/                          # Carpeta final de distribución lista para desplegar (RNF-10)
│   ├── index.html
│   └── src/ (activos, módulos y modelos empaquetados)
└── tools/
    ├── generate_models.ps1        # Generador C#/.NET de modelos glTF 2.0
    ├── bundle.js                  # Empaquetador Node.js para /dist
    └── build_dist.ps1             # Constructor de distribución en PowerShell
```

---

## Verificación de Requisitos

- **RF-01 (Modelo 3D):** Renderizado en Babylon.js 9+ con iluminación direccional y sombras.
- **RF-02 (2 Etapas Desacoplables):** Visualización ensamblada y separación en vuelo; la Etapa 1 realiza *Boostback*, *Entry Burn* y *Landing Burn* sobre la barcaza, mientras la Etapa 2 acelera hacia la órbita LEO.
- **RF-03 (Cámara 3D):** Control orbital 360° con ratón/táctil, zoom, paneo y botones de enfoque rápido.
- **RF-04 (Telemetría en Vivo):** Panel digital con altitud, velocidad, aceleración, propelente restante en toneladas y porcentaje, estado de motores, presión dinámica y elementos orbitales.
- **RF-05 (Gráficos Dinámicos):** Trazado en tiempo real con la API nativa de HTML5 Canvas 2D en vista dividida 4x o gráficos individuales.
- **RF-06 (Controles de Simulación):** Botones con iconografía vectorial `.svg` para Play, Pause, Reset, 1x/2x/5x, Separación y enfoque de cámara.
- **RF-07 (Bitácora Técnica):** Módulo interactivo modal en la interfaz y archivo de bitácora detallada con decisiones cronológicas.
- **RNF-01 a RNF-11:** Cumplimiento del 100% verificado contra la especificación oficial.
