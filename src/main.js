// Punto de entrada AETHER · Simulador de Cohete Orbital Reutilizable (patrón multipantalla NAUTILUS v14).
import { Router } from './nautilus/Router.js';
import { iconoNav } from './nautilus/NavIcons.js';
import { precargar } from './nautilus/Icons.js';
import { AetherAppBridge } from './nautilus/appBridge.js';
import { HomeScreen } from './nautilus/screens/HomeScreen.js';
import { AssemblyScreen } from './nautilus/screens/AssemblyScreen.js';
import { TrialsScreen } from './nautilus/screens/TrialsScreen.js';
import { StressScreen } from './nautilus/screens/StressScreen.js';
import { ResultsScreen } from './nautilus/screens/ResultsScreen.js';
import { BooksScreen } from './nautilus/screens/BooksScreen.js';
import { LibraryScreen } from './nautilus/screens/LibraryScreen.js';
import { RouteScreen } from './nautilus/screens/RouteScreen.js';
import { ProjectScreen } from './nautilus/screens/ProjectScreen.js';
import { BitacoraScreen } from './nautilus/screens/BitacoraScreen.js';
import { SettingsScreen } from './nautilus/screens/SettingsScreen.js';

const SECCIONES_NAV = [
  ['NAVEGACIÓN', [['inicio', 'Inicio', 'nav.inicio']]],
  ['SIMULADOR', [
    ['ensamblaje', 'Ensamblaje 3D', 'nav.ensamblaje'],
    ['pruebas', 'Pruebas y simulación', 'nav.pruebas'],
    ['estres', 'Estrés estructural', 'nav.estres'],
    ['resultados', 'Resultados', 'nav.resultados'],
    ['libros', 'Libros', 'nav.libros']
  ]],
  ['APRENDIZAJE', [
    ['biblioteca', 'Biblioteca STEAM', 'nav.biblioteca'],
    ['ruta', 'Ruta STEAM', 'nav.ruta'],
    ['proyecto', 'Proyecto STEAM', 'nav.proyecto'],
    ['bitacora', 'Bitácora', 'nav.bitacora']
  ]],
  ['SISTEMA', [['configuracion', 'Configuración', 'nav.config']]]
];

const TITULOS = {
  inicio: ['CENTRO ESPACIAL AETHER', 'Inicio'],
  ensamblaje: ['SIMULADOR · PASO 1', 'Ensamblaje 3D del Cohete'],
  pruebas: ['SIMULADOR · PASO 2', 'Pruebas Orbitales y Pilotaje'],
  estres: ['ANÁLISIS ESTRUCTURAL', 'Estrés Longitudinal y Térmico'],
  resultados: ['SIMULADOR · PASO 3', 'Resultados y Gráficas Canvas 2D'],
  libros: ['DOCUMENTACIÓN TÉCNICA', 'Libros Aeroespaciales'],
  biblioteca: ['APRENDIZAJE', 'Biblioteca de Módulos STEAM'],
  ruta: ['APRENDIZAJE', 'Ruta STEAM Secuencial'],
  proyecto: ['EQUIPO 9', 'Proyecto Cohete Orbital'],
  bitacora: ['REGISTRO', 'Bitácora de Ingeniería y Equipo'],
  configuracion: ['SISTEMA', 'Configuración de Simulación']
};

const PASO_RUTA = { ensamblaje: 1, pruebas: 2, resultados: 3 };

function renderSidebar(router, app) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  nav.innerHTML = '';
  for (const [sec, items] of SECCIONES_NAV) {
    const lbl = document.createElement('div');
    lbl.className = 'nx-nav-label';
    lbl.textContent = sec;
    nav.append(lbl);
    for (const [id, fallback, key] of items) {
      const a = document.createElement('a');
      a.href = `#/${id}`;
      a.dataset.ruta = id;
      a.innerHTML = `${iconoNav(id)}<span>${app.t(key, fallback)}</span>`;
      a.addEventListener('click', () => {
        if (window.innerWidth <= 900) {
          document.getElementById('app')?.classList.add('sidebar-oculto');
        }
        document.getElementById('app')?.classList.remove('menu-inmersivo-abierto');
      });
      nav.append(a);
    }
  }
}

function renderPasos(rutaId) {
  const el = document.getElementById('pasos');
  if (!el) return;
  const pasoActual = PASO_RUTA[rutaId] || 0;
  if (!pasoActual) {
    el.classList.add('oculto');
    return;
  }
  el.classList.remove('oculto');
  const pasos = [
    [1, 'Ensamblar cohete', 'ensamblaje'],
    [2, 'Probar y volar', 'pruebas'],
    [3, 'Ver resultados', 'resultados']
  ];
  el.innerHTML = pasos.map(([n, txt, r]) => {
    const cls = n === pasoActual ? 'paso activo' : n < pasoActual ? 'paso hecho' : 'paso';
    return `<a class="${cls}" href="#/${r}"><span class="paso-num">${n < pasoActual ? '✓' : n}</span><span>${txt}</span></a>`;
  }).join('');
}

function setupShellControles(app) {
  const root = document.getElementById('app');
  const btnSidebar = document.getElementById('btn-sidebar');
  const btnFs = document.getElementById('btn-fullscreen');
  const immBar = document.getElementById('controles-inmersivos');
  const btnImmMenu = document.getElementById('btn-menu-inmersivo');
  const btnImmExit = document.getElementById('btn-salir-inmersivo');
  const btnCloseMob = document.getElementById('btn-cerrar-menu-inmersivo');
  const langSel = document.getElementById('language-select');

  if (btnSidebar) {
    btnSidebar.onclick = () => {
      const oculto = root.classList.toggle('sidebar-oculto');
      btnSidebar.setAttribute('aria-expanded', String(!oculto));
      btnSidebar.querySelector('span').textContent = oculto ? 'Mostrar menú' : 'Ocultar menú';
      app.sceneManager?.engine?.resize();
    };
  }
  if (btnCloseMob) {
    btnCloseMob.onclick = () => {
      root.classList.remove('menu-inmersivo-abierto');
      if (window.innerWidth <= 900) root.classList.add('sidebar-oculto');
    };
  }

  const syncImm = () => {
    const activo = root.classList.contains('modo-pantalla-completa');
    const barraEl = document.getElementById('barra');
    if (barraEl) barraEl.hidden = activo;
    if (immBar) immBar.hidden = !activo;
    if (btnFs) {
      btnFs.setAttribute('aria-pressed', String(activo));
      btnFs.querySelector('span').textContent = activo ? 'Salir pantalla completa' : 'Pantalla completa';
    }
    app.sceneManager?.engine?.resize();
    app.hud?.resize();
  };

  const toggleFullscreen = () => {
    const activo = root.classList.contains('modo-pantalla-completa');
    if (!activo) {
      root.classList.add('modo-pantalla-completa');
      syncImm();
      if (!navigator.webdriver && !document.fullscreenElement) {
        try { Promise.resolve(document.documentElement.requestFullscreen?.()).catch(() => {}); } catch { /* CSS fallback */ }
      }
    } else {
      root.classList.remove('modo-pantalla-completa', 'menu-inmersivo-abierto');
      syncImm();
      if (document.fullscreenElement) {
        try { Promise.resolve(document.exitFullscreen?.()).catch(() => {}); } catch { /* ok */ }
      }
    }
  };

  if (btnFs) btnFs.onclick = toggleFullscreen;
  if (btnImmExit) btnImmExit.onclick = toggleFullscreen;
  if (btnImmMenu) {
    btnImmMenu.onclick = () => {
      const open = root.classList.toggle('menu-inmersivo-abierto');
      btnImmMenu.setAttribute('aria-expanded', String(open));
    };
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && root.classList.contains('modo-pantalla-completa')) {
      root.classList.remove('modo-pantalla-completa', 'menu-inmersivo-abierto');
      syncImm();
    }
  });

  if (langSel) {
    langSel.value = app.getLanguageCode();
    langSel.onchange = (e) => {
      app.setLanguageCode(e.target.value);
      renderSidebar(null, app);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
  }
}

async function boot() {
  window.__progreso?.(5, 'Preparando módulos AETHER…');
  precargar(['ok', 'alerta', 'pieza', 'libro', 'fuego', 'velocidad', 'termometro', 'presion', 'combustible', 'electricidad', 'rocket', 'luna', 'viento', 'engrane']);

  const app = new AetherAppBridge();
  window.__AETHER_APP = app;

  try {
    await app.init((p, txt) => window.__progreso?.(p, txt));

    const rutas = {
      inicio: HomeScreen(app),
      ensamblaje: AssemblyScreen(app),
      pruebas: TrialsScreen(app),
      estres: StressScreen(app),
      resultados: ResultsScreen(app),
      libros: BooksScreen(app),
      biblioteca: LibraryScreen(app),
      ruta: RouteScreen(app),
      proyecto: ProjectScreen(app),
      bitacora: BitacoraScreen(app),
      configuracion: SettingsScreen(app)
    };

    const router = new Router(rutas, {
      alCambiar(id) {
        app.activeRoute = id;
        const root = document.getElementById('app');
        if (root) {
          root.dataset.ruta = id;
          if (id !== 'pruebas' && id !== 'ensamblaje' && id !== 'estres') {
            root.classList.remove('modo-pantalla-completa', 'menu-inmersivo-abierto');
            const imm = document.getElementById('controles-inmersivos');
            if (imm) imm.hidden = true;
            const barraEl = document.getElementById('barra');
            if (barraEl) barraEl.hidden = false;
            const btnFs = document.getElementById('btn-fullscreen');
            if (btnFs) {
              btnFs.setAttribute('aria-pressed', 'false');
              const sp = btnFs.querySelector('span');
              if (sp) sp.textContent = 'Pantalla completa';
            }
          }
        }
        const [sup, tit] = TITULOS[id] || TITULOS.inicio;
        const elSup = document.getElementById('barra-sup');
        const elTit = document.getElementById('barra-titulo');
        if (elSup) elSup.textContent = sup;
        if (elTit) elTit.textContent = tit;

        document.querySelectorAll('#nav a').forEach((a) => {
          const act = a.dataset.ruta === id;
          a.classList.toggle('nx-active', act);
          if (act) a.setAttribute('aria-current', 'page');
          else a.removeAttribute('aria-current');
        });
        renderPasos(id);
      }
    });

    renderSidebar(router, app);
    setupShellControles(app);
    await router.resolver();

    const cargando = document.getElementById('cargando');
    if (cargando) cargando.classList.add('oculto');
    if (window.__cgTips) clearInterval(window.__cgTips);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then((reg) => reg?.update?.()).catch(() => {});
    }
  } catch (err) {
    console.error('Error al iniciar AETHER:', err);
    const cargando = document.getElementById('cargando');
    const estado = document.getElementById('cg-estado');
    if (cargando) cargando.classList.add('error');
    if (estado) estado.textContent = `No se pudo iniciar: ${err.message}. Recarga la página o revisa el servidor local.`;
  }
}

boot();
