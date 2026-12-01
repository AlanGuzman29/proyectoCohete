/**
 * Módulo de Bitácora Técnica e Histórica y Tablero Kanban del Proyecto (RF-07, RNF-11)
 * Registra cronológicamente decisiones de arquitectura, avances por integrante y trazabilidad Kanban.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

export class BitacoraModal {
  constructor() {
    this.modalEl = document.getElementById('bitacora-modal');
    this.closeBtn = document.getElementById('btn-close-bitacora');
    this.init();
  }

  init() {
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.hide());
    }

    if (this.modalEl) {
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) {
          this.hide();
        }
      });
    }

    // Pestañas internas de la bitácora: Cronología, Tablero Kanban, Fundamentos Teóricos, Integrantes
    const tabs = [
      { btnId: 'tab-b-crono', contentId: 'b-content-crono' },
      { btnId: 'tab-b-kanban', contentId: 'b-content-kanban' },
      { btnId: 'tab-b-teoria', contentId: 'b-content-teoria' },
      { btnId: 'tab-b-team', contentId: 'b-content-team' }
    ];

    tabs.forEach(({ btnId, contentId }) => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener('click', () => {
          tabs.forEach(t => {
            const b = document.getElementById(t.btnId);
            const c = document.getElementById(t.contentId);
            if (b) b.classList.remove('active');
            if (c) c.classList.remove('active');
          });
          btn.classList.add('active');
          const content = document.getElementById(contentId);
          if (content) content.classList.add('active');
        });
      }
    });
  }

  show() {
    if (this.modalEl) {
      this.modalEl.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  hide() {
    if (this.modalEl) {
      this.modalEl.classList.remove('active');
      document.body.style.overflow = '';
    }
  }
}
