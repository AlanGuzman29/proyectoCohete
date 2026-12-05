// Catálogo de proyectos STEAM (consulta /api/proyectos o usa respaldo estático manifest.json sin servidor Node).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function tarjetaProyecto(p, rutas = []) {
  const steam = Object.keys(p.mapeo_steam || p.steam_mapping || {});
  const mapa = p.mapeo_steam || p.steam_mapping || {};
  return `<article class="tarjeta ${p.activo !== false ? 'activa' : ''}" data-proyecto="${esc(p.id || p.slug)}">
    ${p.portada ? `<img src="${esc(p.portada)}" alt="Portada: ${esc(p.nombre || p.name)}" loading="lazy">` : ''}
    <div class="cuerpo">
      <span class="estado">${p.activo !== false ? 'ACTIVO' : 'INACTIVO'} · v${esc(p.version)}</span>
      <h2>${esc(p.nombre || p.name)}</h2>
      <p class="tenue">${esc(p.descripcion || p.description)}</p>
      <div class="chips">${steam.map((k) => `<span title="${esc(mapa[k])}">${esc(k)}</span>`).join('')}</div>
      ${rutas.length ? `<ol class="fases">${rutas.map((r) => `<li>${esc(r.titulo)}</li>`).join('')}</ol>` : ''}
      <p class="tenue">${(p.objetivos || p.objectives || []).length} objetivos evaluables · ${esc(p.modulos ?? '5')} módulos</p>
      <a class="btn" href="${esc(p.url || './index.html')}">Abrir proyecto</a>
    </div>
  </article>`;
}

async function iniciar() {
  const cont = document.getElementById('catalogo');
  if (!cont) return;
  try {
    let proyectos = null;
    try {
      const r = await fetch('/api/proyectos');
      if (r.ok) {
        const j = await r.json();
        proyectos = j.proyectos;
      }
    } catch { /* fallback local estático */ }

    if (proyectos?.length) {
      const detalles = await Promise.all(
        proyectos.map((p) => fetch(`/api/proyectos/${encodeURIComponent(p.slug)}`).then((x) => (x.ok ? x.json() : p)).catch(() => p))
      );
      cont.innerHTML = detalles.map((p) => tarjetaProyecto(p, p.rutas)).join('');
    } else {
      const m = await (await fetch('./manifest.json')).json();
      const rutas = [
        { titulo: 'M · Ecuación de Tsiolkovsky y TWR' },
        { titulo: 'S · Toberas y Max-Q' },
        { titulo: 'E · Ensamblaje Modular 9/9' },
        { titulo: 'T · Controlador Autónomo ASDS' },
        { titulo: 'A · Diseño Visual y Bitácora' }
      ];
      cont.innerHTML = tarjetaProyecto({ ...m, activo: true, url: './index.html' }, rutas);
    }
    cont.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.remove()));
  } catch (e) {
    cont.innerHTML = `<p class="aviso">No se pudo leer el catálogo (${esc(e.message)}).</p>`;
  }
}

if (typeof document !== 'undefined') iniciar();
