// Biblioteca STEAM: módulos teóricos de lecciones.json con evaluación interactiva.
import { h, limpiar } from '../dom.js';

export function LibraryScreen(app) {
  let cont = null;
  let modActivaIdx = null;

  function renderLista(lang) {
    const modules = app.datos?.lessons?.modules || [];
    const detalle = cont.querySelector('#bib-detalle');
    const grid = cont.querySelector('#bib-modulos');
    limpiar(grid);

    modules.forEach((m, idx) => {
      const done = Boolean(app.progress?.state?.quizzes?.[m.id]);
      grid.append(h('article', { class: 'st-card' },
        h('div', { class: 'st-tag' }, `FASE ${m.phase} · ${done ? '✓ Aprobado' : 'Disponible'}`),
        h('h2', {}, m.title?.[lang] || m.title?.es || m.id),
        h('p', {}, (m.content?.[lang] || m.content?.es || '').slice(0, 120) + '…'),
        h('p', { class: 'tenue pequeno' }, `${m.questions?.length || 0} pregunta(s) de evaluación`),
        h('button', {
          type: 'button',
          class: `btn ${modActivaIdx === idx ? 'secundario' : 'primario'}`,
          onclick: () => {
            modActivaIdx = idx;
            renderDetalle(m, lang);
            detalle.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, modActivaIdx === idx ? 'Abierto abajo' : 'Estudiar módulo')
      ));
    });
  }

  function renderDetalle(m, lang) {
    const detalle = cont.querySelector('#bib-detalle');
    limpiar(detalle);
    if (!m) return;

    const form = h('form', { class: 'st-card st-quiz' },
      h('p', { class: 'st-tag' }, `MÓDULO ${m.phase} · ${m.id}`),
      h('h2', {}, m.title?.[lang] || m.title?.es),
      h('p', {}, m.content?.[lang] || m.content?.es),
      h('h3', {}, 'Comprueba lo aprendido'),
      (m.questions || []).map((q, j) => h('div', { class: 'st-pregunta' },
        h('strong', {}, `${j + 1}. ${q.prompt?.[lang] || q.prompt?.es}`),
        (q.options?.[lang] || q.options?.es || []).map((op, k) => h('label', { class: 'st-opcion' },
          h('input', { type: 'radio', name: `q${j}`, value: String(k) }),
          ` ${op}`
        )),
        h('p', { id: `bib-fb-${j}`, class: 'tenue' })
      )),
      h('div', { class: 'acciones' },
        h('button', { type: 'submit', class: 'btn primario' }, 'Evaluar respuestas'),
        h('a', { class: 'btn secundario', href: '#/ruta' }, 'Ir a Ruta STEAM →')
      ),
      h('p', { id: 'bib-score', class: 'tenue', 'aria-live': 'polite' })
    );

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let correct = 0;
      const answers = [];
      (m.questions || []).forEach((q, j) => {
        const sel = form.querySelector(`input[name="q${j}"]:checked`);
        const val = sel ? Number(sel.value) : -1;
        answers.push(val);
        const ok = val === q.correct;
        if (ok) correct++;
        const fb = form.querySelector(`#bib-fb-${j}`);
        fb.textContent = ok ? '✓ Respuesta correcta.' : `✗ Revisa el texto anterior (correcta: ${(q.options?.[lang] || q.options?.es)[q.correct]}).`;
        fb.className = ok ? 'st-ok' : 'tenue';
      });
      const total = (m.questions || []).length;
      const pct = total ? Math.round((correct / total) * 100) : 100;
      const scoreEl = form.querySelector('#bib-score');
      scoreEl.textContent = `Resultado: ${correct} / ${total} (${pct} %).`;

      if (correct === total) {
        if (app.progress.unlocked(m.phase)) {
          app.progress.submitQuiz(m.id, answers);
        } else {
          app.progress.state.quizzes[m.id] = true;
          app.progress.save();
        }
        app.registrarBitacora('biblioteca-quiz', `Módulo ${m.title?.es || m.id} aprobado (${pct} %).`);
        app.aviso(`✓ Módulo ${m.title?.es || m.id} aprobado (${pct} %).`, 'ok');
        renderLista(lang);
      }
    });

    detalle.append(form);
  }

  return {
    async mount() {
      app.mostrarEscena(false);
      const lang = app.getLanguageCode() === 'en' ? 'en' : 'es';
      cont = h('section', { class: 'st-pagina' },
        h('h2', {}, 'Biblioteca de Aprendizaje STEAM'),
        h('p', { class: 'st-intro' },
          'Módulos teóricos de Tsiolkovsky, toberas, compatibilidad estructural, guiado y diseño orbital. Para desbloquear logros secuenciales abre la ',
          h('a', { href: '#/ruta' }, 'Ruta STEAM de 5 fases →'),
          '.'
        ),
        h('div', { id: 'bib-modulos', class: 'st-grid' }),
        h('section', { id: 'bib-detalle', style: { marginTop: '18px' } })
      );
      limpiar(app.panel).append(cont);
      renderLista(lang);
    },
    unmount() { cont = null; }
  };
}
