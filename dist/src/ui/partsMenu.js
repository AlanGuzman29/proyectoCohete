import { createPartImage } from './partThumbnails.js';

const PART_DETAILS = [
  ['propulsion', 'Base y motores F-1', 'Conjunto de cinco motores y aletas de la primera etapa. La base permanece anclada a la plataforma.', 24],
  ['propulsion', 'Tanques de la primera etapa', 'Fuselaje S-IC con tanques de combustible y oxígeno líquido.', 36],
  ['stages', 'Anillo de separación 1–2', 'Conecta la primera etapa con la segunda y permite su separación.', 20],
  ['stages', 'Segunda etapa S-II', 'Etapa criogénica equipada con cinco motores J-2.', 30],
  ['stages', 'Adaptador entre etapas 2–3', 'Transición cónica entre la segunda y la tercera etapa.', 20],
  ['stages', 'Tercera etapa S-IVB', 'Etapa superior con motor J-2 y anillo de instrumentación.', 24],
  ['apollo', 'Adaptador de carga SLA', 'Cubierta que conecta los módulos Apolo con la etapa superior.', 20],
  ['apollo', 'Módulo de servicio', 'Sistemas de soporte, motor SPS y propulsores de maniobra orbital.', 18],
  ['apollo', 'Cápsula y torre de escape', 'Módulo de mando de la tripulación y sistema de escape LES.', 28]
];

export class PartsMenu {
  constructor(controller) {
    this.controller = controller;
    this.parts = controller.saturn.parts;
    this.selected = null;
    this.category = document.getElementById('parts-category');
    this.list = document.getElementById('parts-list');
    this.focusButton = document.getElementById('btn-focus-part');
    this.toggleButton = document.getElementById('btn-toggle-part');
    this.rows = this.parts.map((part, index) => {
      const [category, title, description, radius] = PART_DETAILS[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'part-option';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', title);
      button.title = title;
      const number = document.createElement('span');
      number.className = 'part-number';
      number.textContent = String(index + 1).padStart(2, '0');
      const text = document.createElement('span');
      text.className = 'part-option-text';
      const image = createPartImage(index, 'A', title);
      const status = document.createElement('small');
      text.append(status);
      button.append(number, image, text);
      button.addEventListener('click', () => this.select(part, true));
      this.list.append(button);
      return { part, category, title, description, radius, button, status, image };
    });
    this.category.addEventListener('change', () => this.refresh());
    this.focusButton.addEventListener('click', () => this.focus());
    this.toggleButton.addEventListener('click', () => {
      if (!this.selected || controller.isLaunching) return;
      const part = this.selected;
      if (part.id === 'part_base_s1') return;
      part.node.position.y = part.isSnapped ? part.explodedY : part.targetY;
      part.currentY = part.node.position.y;
      part.isSnapped = !part.isSnapped;
      if (part.isSnapped) controller.triggerSnapEffect(part);
      controller.updateProgress();
      controller.showPartInfo(part.name, part.isSnapped ? 'Pieza acoplada.' : 'Pieza separada. Puedes arrastrarla o acoplarla desde el menú.');
      this.focus();
    });
    document.getElementById('btn-toggle-parts').addEventListener('click', event => {
      const body = document.getElementById('parts-panel-body');
      body.hidden = !body.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!body.hidden));
      event.currentTarget.textContent = body.hidden ? 'Mostrar' : 'Ocultar';
    });
    controller.onSelectionChanged = part => this.select(part);
    controller.onPartsChanged = () => this.refresh();
    this.refresh();
  }

  select(part, focus = false) {
    if (this.controller.isLaunching) return;
    if (this.selected) this.controller.highlightPart(this.selected, false);
    this.selected = part;
    const row = this.rows.find(row => row.part === part);
    if (this.category.value !== 'all' && this.category.value !== row.category) this.category.value = 'all';
    this.controller.highlightPart(part, true);
    this.controller.showPartInfo(part.name, part.isSnapped ? 'Pieza acoplada al cohete.' : 'Pieza separada del cohete.');
    this.refresh();
    if (focus) {
      this.focus();
      document.querySelector('.variant-cards')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    }
  }

  focus() {
    if (!this.selected || this.controller.isLaunching) return;
    const camera = this.controller.scene.activeCamera;
    if (!camera) return;
    const row = this.rows.find(row => row.part === this.selected);
    camera.setTarget(this.selected.node.getAbsolutePosition().clone());
    camera.radius = row.radius;
    document.querySelectorAll('.btn-cam.active').forEach(button => button.classList.remove('active'));
  }

  refresh() {
    const launching = this.controller.isLaunching;
    this.rows.forEach(row => {
      row.button.hidden = this.category.value !== 'all' && this.category.value !== row.category;
      row.button.disabled = launching;
      row.button.setAttribute('aria-pressed', String(row.part === this.selected));
      row.status.textContent = row.part.id === 'part_base_s1' ? 'Base fija · Acoplada' : row.part.isSnapped ? 'Acoplada' : 'Separada';
      row.status.className = row.part.isSnapped ? 'part-attached' : 'part-detached';
    });
    this.focusButton.disabled = !this.selected || launching;
    this.toggleButton.disabled = !this.selected || this.selected.id === 'part_base_s1' || launching;
    if (!this.selected) return;
    const row = this.rows.find(row => row.part === this.selected);
    document.getElementById('menu-part-name').textContent = row.title;
    document.getElementById('menu-part-description').textContent = row.description;
    document.getElementById('menu-part-status').textContent = launching ? 'Lanzamiento en curso' : this.selected.id === 'part_base_s1' ? 'Base fija en la plataforma' : this.selected.isSnapped ? 'Acoplada al cohete' : 'Separada del cohete';
    this.toggleButton.textContent = this.selected.isSnapped ? 'Separar pieza' : 'Acoplar pieza';
  }
}
