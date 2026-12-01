COHETE STEAM — ENTREGA INTEGRADA

INICIO
Extrae todo el ZIP y ejecuta iniciar_simulador.bat.
No abras index.html directamente: los módulos y los datos necesitan el servidor local.
La aplicación usa archivos locales y no requiere conexión a Internet.
El servidor puede mantenerse funcionando sin conexión. Tras una primera carga completa,
el service worker también permite recargar desde la caché del navegador.

RECORRIDO DEL ALUMNO
M: calcula Δv y TWR con los valores indicados. Se admite un error relativo del 2 %.
Pulsa Comprobar cálculos para pasar a Ciencia.
S: ejecuta dos experimentos distintos de tobera/enfriamiento y pulsa Completar fase y continuar.
Los ajustes del laboratorio se aplican al modelo de vuelo.
E: abre el taller, selecciona una imagen y monta una variante arrastrándola al modelo
o con Montar. Verifica que las nueve partes estén acopladas y sean compatibles.
Los combustibles están en el desplegable Combustible por etapa.
T: agrega y ordena bloques, ajusta condiciones y acciones, prueba el programa y
responde las preguntas. El programa guardado controla el retorno de la misión.
A: aplica un color, ajusta la intensidad visual de la pluma y escribe una justificación.
Pulsa Aplicar diseño y terminar para habilitar el lanzamiento.
Cada fase tiene una sección Teoría y preguntas para la evaluación. Los seis módulos
cuentan para la calificación. El avance entre fases depende de completar la práctica.
El avance, los cuestionarios, el programa y la configuración se guardan localmente
en el navegador. Cambiar de navegador, puerto o borrar sus datos crea otra sesión.

SIMULACIÓN
Iniciar/reanudar: aplica las mismas verificaciones que el botón Despegar.
Pausar: congela el tiempo de simulación.
Reiniciar: restaura el vehículo en la plataforma; conserva el avance del curso.
Velocidad: 1x, 2x, 5x y 20x. La integración física mantiene pasos de 0.02 segundos.
Separar etapas: disponible después de despegar y alcanzar al menos 1 km.
La separación también se produce automáticamente al alcanzar la reserva de combustible.
Las cámaras Completo, Cápsula, Motores y Torre permiten revisar la escena.
Atajos fuera de formularios y diálogos: Espacio inicia/pausa, R reinicia, S separa.
En celular usa Vista 3D, Piezas o Datos para alternar los paneles.

TELEMETRÍA Y EVALUACIÓN
El panel derecho muestra altura, velocidad, G, combustible, Q, Max-Q, cargas,
vibración, temperatura y posición/velocidad XYZ. Sus gráficas se actualizan en vivo.
Bitácora y equipo muestra eventos, evaluación por objetivos y responsables propuestos.
Exportar evidencia descarga avance, resultados, configuración y rúbrica en JSON.
Exportar telemetría descarga un contenedor con muestras. Cada elemento de samples
cumple data/telemetry.schema.json; el contenedor no es una muestra individual.
El registro se limita a 4,000 muestras para controlar el uso de memoria.
Idioma permite usar español o inglés, incluidos módulos y preguntas.

FÍSICA Y ALCANCE
Modelo educativo de masa puntual con tres grados de libertad traslacionales.
Integra altura y dos desplazamientos tangenciales con velocidades XYZ, gravedad
variable, términos de curvatura, viento, arrastre y fuerzas de aletas según deflexión.
Los coeficientes aerodinámicos y los límites estructurales son parámetros didácticos.
No resuelve seis grados de libertad, flexión estructural, dinámica de fluidos ni química
real de combustión. Las vibraciones son una señal visual ligada a la presión dinámica.
La tobera usa expansión isentrópica de gas ideal; el enfriamiento es un modelo térmico
concentrado. Se muestran temperatura del escape, pared y refrigerante aproximadas.
Las piezas A/B/C son familias conceptuales; sus nombres no certifican vehículos reales.
La primera etapa es recuperable dentro de esta actividad, aunque la forma del taller
recuerda al Saturn V histórico, cuyas etapas no aterrizaban de esta manera.

ATERRIZAJE Y ÓRBITA
El guiado busca velocidad cero. La validación admite velocidad total de contacto
menor o igual a 0.15 m/s, patas desplegadas y error de posición de hasta 15 m.
No se promete cero exacto en integración numérica: primero se mide el contacto,
y solo tras aceptarlo se aplica la condición de reposo sobre la superficie.
La órbita se valida por perigeo mínimo de 160 km y apogeo máximo de 500 km.
El ascenso superior usa dos encendidos: etapa 2 y etapa 3, con combustibles separados.
La misión termina con éxito al cumplir órbita y recuperación; los fallos muestran su causa.
La prueba corta de bloques inicia a 500 m y -30 m/s. No garantiza éxito en cualquier vuelo.

MODELOS Y VISUALES
El taller mantiene sus nueve piezas y 27 miniaturas SVG.
El vuelo carga etapa1_booster.gltf y etapa2_orbital.gltf; cohete_completo.gltf se carga
como contenedor de referencia. Los modelos tienen su geometría embebida en el archivo.
Se agregaron materiales con paneles generados localmente, patas, aletas, partículas,
animación de los brazos de la torre y una barcaza visible en la zona de recuperación.
La visualización amplía los vehículos para legibilidad y reduce las distancias: no es
una representación a escala única de las distancias y tamaños reales.
Las variantes de vuelo reutilizan mallas base con ajustes de diámetro y acabado;
el refinamiento artístico individual de las 27 mallas está listado para el equipo.

ENTREGABLES
manifest.json
Los seis módulos de data/lecciones.json
Objetivos, rúbrica y esquema de telemetría dentro de data
Traducciones en data/i18n
Un wireframe: docs/wireframe.png
Un mockup: docs/mockup.png
Pendientes y responsables: docs/pendientes-responsables.txt
Verificaciones: docs/verificacion.txt

COMPROBACIONES PARA DESARROLLO
npm test: pruebas automáticas de catálogo, física y avance STEAM.
npm run build: actualiza la caché offline y genera dist con código, datos y dependencias.
La app puede ejecutarse sin instalar npm; los archivos de Babylon ya están incluidos.
