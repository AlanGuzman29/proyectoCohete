import { CATALOG, FUELS, defaultConfiguration, variantFor, compatibilityIssues } from '../simulation/assemblyCatalog.js';
import { createPartImage, partThumbnail } from './partThumbnails.js';

export class ModularWorkshop {
  constructor(controller, menu) {
    this.controller = controller;
    this.menu = menu;
    this.config = defaultConfiguration();
    this.canvas = controller.scene.getEngine().getRenderingCanvas();
    this.dragged = null;
    const intro = document.querySelector('.parts-intro');
    intro.textContent = 'Toca la imagen de una parte y arrastra una de sus tres variantes al cohete. También puedes usar Montar.';
    const fuels = document.createElement('section');
    fuels.className = 'fuel-selectors';
    const fuelOptions = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = 'Combustible por etapa';
    fuelOptions.append(heading);
    fuels.append(fuelOptions);
    this.fuelSelects = [0, 3, 5].map((slot, i) => {
      const label = document.createElement('label');
      label.textContent = `Etapa ${i + 1}`;
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Combustible de la etapa ${i + 1}`);
      for (const [value, name] of Object.entries(FUELS)) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = name;
        select.append(option);
      }
      select.value = this.config.fuels[slot];
      select.addEventListener('change', () => {
        if (controller.isLaunching) return;
        this.config.fuels[slot] = select.value;
        controller.launchFuel = this.config.fuels[0];
        controller.updateProgress();
      });
      label.append(select);
      fuelOptions.append(label);
      return select;
    });
    this.diagnostics = document.createElement('div');
    this.diagnostics.className = 'compatibility-report';
    this.diagnostics.setAttribute('aria-live', 'polite');
    this.diagnostics.setAttribute('role', 'status');
    fuels.append(this.diagnostics);
    const note = document.createElement('p');
    note.className = 'workshop-note';
    note.textContent = 'Familias conceptuales para experimentar con el montaje. Las reglas de compatibilidad son didácticas.';
    fuels.append(note);
    document.getElementById('parts-category').after(fuels);
    this.cards = document.createElement('div');
    this.cards.className = 'variant-cards';
    document.querySelector('.part-menu-actions').before(this.cards);
    this.dropHint = document.createElement('div');
    this.dropHint.className = 'drop-hint';
    this.dropHint.hidden = true;
    this.dropHint.setAttribute('role', 'status');
    document.getElementById('app-container').append(this.dropHint);
    const oldRefresh = menu.refresh.bind(menu);
    menu.refresh = () => { oldRefresh(); this.refresh(); };
    controller.getLaunchIssues = () => compatibilityIssues(this.config).map(issue => issue.message);
    for (let i = 0; i < 9; i++) controller.saturn.applyVariant(i, variantFor(this.config, i));
    this.canvas.addEventListener('dragover', event => {
      if (!this.dragged || controller.isLaunching) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      this.previewTarget(event.clientX, event.clientY);
    });
    this.canvas.addEventListener('drop', event => {
      event.preventDefault();
      if (this.dragged) this.drop(this.dragged, event.clientX, event.clientY);
      this.endDrag();
    });
    document.addEventListener('dragend', () => this.endDrag());
    this.refresh();
    controller.updateProgress();
  }

  targetAt(x, y) {
    if (document.elementFromPoint(x, y) !== this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    const pick = this.controller.scene.pick(x - rect.left, y - rect.top,
      mesh => !!this.controller.findPartByMesh(mesh));
    return pick?.hit ? this.controller.findPartByMesh(pick.pickedMesh) : null;
  }

  previewTarget(x, y) {
    const part = this.targetAt(x, y);
    const valid = part === this.controller.saturn.parts[this.dragged.slot];
    this.dropHint.textContent = valid ? `Suelta para montar: ${this.dragged.title}` : 'Arrastra sobre la parte resaltada del cohete';
    this.dropHint.classList.toggle('valid', valid);
  }

  drop(variant, x, y) {
    if (this.controller.isLaunching) return false;
    if (this.targetAt(x, y) !== this.controller.saturn.parts[variant.slot]) {
      this.controller.showPartInfo('Montaje rechazado', 'Suelta la variante sobre su parte correspondiente del cohete.');
      return false;
    }
    this.install(variant);
    return true;
  }

  install(variant) {
    if (this.controller.isLaunching) return;
    const part = this.controller.saturn.parts[variant.slot];
    this.config.variants[variant.slot] = variant.family;
    this.controller.saturn.applyVariant(variant.slot, variant);
    part.node.position.y = part.targetY;
    part.currentY = part.targetY;
    part.isSnapped = true;
    this.menu.select(part);
    this.controller.triggerSnapEffect(part);
    this.controller.updateProgress();
    const issues = compatibilityIssues(this.config).filter(issue => issue.slots.includes(variant.slot));
    this.controller.showPartInfo(variant.title, issues.length ? 'Montada con incompatibilidades. Consulta el diagnóstico del menú.' : 'Variante montada y compatible.');
    this.menu.focus();
  }

  beginDrag(variant) {
    document.body?.classList.add('catalog-dragging');
    this.dragged = variant;
    this.menu.focus();
    this.dropHint.hidden = false;
    this.dropHint.textContent = 'Suelta sobre la parte resaltada del cohete';
    this.canvas.classList.add('accepts-part');
  }

  endDrag() {
    document.body?.classList.remove('catalog-dragging');
    this.dragged = null;
    this.dropHint.hidden = true;
    this.canvas.classList.remove('accepts-part');
  }

  refresh() {
    const launching = this.controller.isLaunching;
    this.fuelSelects.forEach(select => { select.disabled = launching; });
    const issues = compatibilityIssues(this.config);
    this.diagnostics.replaceChildren();
    const summary = document.createElement('strong');
    summary.textContent = issues.length ? `${issues.length} incompatibilidades · Despegue bloqueado` : 'Configuración compatible';
    this.diagnostics.classList.toggle('has-errors', issues.length > 0);
    this.diagnostics.append(summary);
    const details = document.createElement('details');
    if (issues.length) {
      const title = document.createElement('summary');
      title.textContent = 'Ver causas y soluciones';
      const list = document.createElement('ul');
      issues.forEach(issue => {
        const item = document.createElement('li');
        item.textContent = issue.message;
        list.append(item);
      });
      details.append(title, list);
      this.diagnostics.append(details);
    }
    this.menu.rows.forEach((row, i) => {
      row.image.src = partThumbnail(i, this.config.variants[i]);
      row.image.alt = `${row.title}, familia ${this.config.variants[i]}`;
      const errors = issues.some(issue => issue.slots.includes(i));
      row.button.classList.toggle('incompatible', errors);
      row.status.textContent = `${this.config.variants[i]} · ${row.part.isSnapped ? 'Acoplada' : 'Separada'}${errors ? ' · Incompatible' : ''}`;
    });
    this.cards.replaceChildren();
    if (!this.menu.selected) return;
    const index = this.controller.saturn.parts.indexOf(this.menu.selected);
    const installed = variantFor(this.config, index);
    document.getElementById('menu-part-description').textContent = `${installed.title} · Familia ${installed.family}. Las uniones requieren la misma familia a ambos lados.`;
    document.getElementById('menu-part-status').textContent = launching ? 'Lanzamiento en curso' : `${this.menu.selected.isSnapped ? 'Acoplada' : 'Separada'} · ${issues.some(issue => issue.slots.includes(index)) ? 'Incompatible: revisa el diagnóstico' : 'Compatible'}`;
    CATALOG[index].forEach(variant => {
      const card = document.createElement('div');
      card.className = 'variant-card';
      card.draggable = !launching;
      card.style.setProperty('--variant-color', variant.color);
      card.title = `${variant.title} · Familia ${variant.family}`;
      const image = createPartImage(index, variant.family, variant.title);
      const badge = document.createElement('span');
      badge.className = 'variant-family-badge';
      badge.textContent = variant.family;
      const info = document.createElement('small');
      info.textContent = `Familia ${variant.family} · ${variant.scale === 1 ? 'Estándar' : variant.scale < 1 ? 'Compacta' : 'Ancha'}${variant.fuel ? ` · ${FUELS[variant.fuel]}` : ''}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-action btn-secondary';
      button.textContent = this.config.variants[index] === variant.family && this.menu.selected.isSnapped ? 'Montada · Volver a montar' : 'Montar';
      button.setAttribute('aria-label', `Montar ${variant.title}, familia ${variant.family}`);
      button.disabled = launching;
      button.addEventListener('click', () => this.install(variant));
      card.append(image, badge, info, button);
      card.addEventListener('dragstart', event => {
        if (launching) { event.preventDefault(); return; }
        event.dataTransfer.setData('text/plain', variant.id);
        event.dataTransfer.effectAllowed = 'copy';
        this.beginDrag(variant);
      });
      // Arrastre táctil sin depender del drag-and-drop nativo del navegador móvil.
      let touch = null;
      card.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || launching || event.target.closest('button')) return;
        touch = { x: event.clientX, y: event.clientY, moving: false };
        card.setPointerCapture(event.pointerId);
      });
      card.addEventListener('pointermove', event => {
        if (!touch) return;
        if (!touch.moving && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 10) {
          touch.moving = true;
          this.beginDrag(variant);
        }
        if (touch.moving) this.previewTarget(event.clientX, event.clientY);
      });
      card.addEventListener('pointerup', event => {
        if (touch?.moving) this.drop(variant, event.clientX, event.clientY);
        touch = null;
        this.endDrag();
      });
      card.addEventListener('pointercancel', () => { touch = null; this.endDrag(); });
      this.cards.append(card);
    });
  }
}
