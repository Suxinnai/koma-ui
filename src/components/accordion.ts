import { KomaElement, define } from '../core/element.js';
import { feedback } from '../core/motion.js';

let accordionSequence = 0;

interface AccordionItem {
  panel: HTMLElement;
  wrapper: HTMLElement;
  button: HTMLButtonElement;
  label: HTMLSpanElement;
  region: HTMLElement;
  slot: HTMLSlotElement;
  originalSlot: string | null;
  value: string;
}

export class KomaAccordion extends KomaElement {
  static observedAttributes = ['multiple', 'label', 'aria-label', 'disabled', 'size'];
  private readonly idPrefix = `koma-accordion-${++accordionSequence}`;
  private sequence = 0;
  private items: AccordionItem[] = [];
  private expanded = new Set<HTMLElement>();
  private requestedValues?: string[];
  private initialized = false;
  private observer?: MutationObserver;

  protected override styles = `
    :host { display: block; width: 100%; }
    .accordion { border: 1.5px solid var(--_ink); border-radius: var(--_radius); overflow: clip; background: var(--_paper); }
    .item + .item { border-top: 1px solid var(--_line); }
    h3 { margin: 0; font: inherit; }
    button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: var(--_height); padding: 13px 16px; border: 0; background: transparent; text-align: start; font-weight: 650; cursor: pointer; }
    button:hover:not(:disabled) { background: color-mix(in srgb, var(--_accent) 30%, transparent); }
    button:focus-visible { position: relative; outline-offset: -4px; }
    button:disabled { color: var(--_muted); opacity: .55; }
    .label { flex: 1; overflow-wrap: anywhere; }
    .indicator { display: grid; place-items: center; flex: none; width: 24px; height: 24px; border: 1px solid var(--_line); border-radius: 6px; font-size: 18px; line-height: 1; }
    button[aria-expanded="true"] .indicator { border-color: var(--_accent); background: var(--_accent); color: var(--_on-accent); }
    .region { padding: 0 16px 16px; overflow-wrap: anywhere; }
    ::slotted(section) { display: block; margin: 0; }
  `;

  protected override render(): string {
    return '<div class="accordion" part="surface" role="group"></div>';
  }

  protected override bind(): void {
    const container = this.query('.accordion');
    this.listen(container, 'click', event => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button');
      const item = this.items.find(candidate => candidate.button === button);
      if (!item || item.button.disabled) return;
      if (this.expanded.has(item.panel)) this.expanded.delete(item.panel);
      else {
        if (!this.multiple) this.expanded.clear();
        this.expanded.add(item.panel);
      }
      this.requestedValues = undefined;
      this.applyExpanded();
      feedback(this, 'sweep', item.button);
      this.emit('change', { values: this.value });
    });
    this.listen(container, 'keydown', event => {
      const keyboard = event as KeyboardEvent;
      const current = this.items.findIndex(item => item.button === keyboard.target);
      if (current < 0 || this.items[current].button.disabled) return;
      let direction: number;
      let next = current;
      if (keyboard.key === 'ArrowDown') direction = 1;
      else if (keyboard.key === 'ArrowUp') direction = -1;
      else if (keyboard.key === 'Home') { next = -1; direction = 1; }
      else if (keyboard.key === 'End') { next = 0; direction = -1; }
      else return;
      keyboard.preventDefault();
      for (let visited = 0; visited < this.items.length; visited++) {
        next = (next + direction + this.items.length) % this.items.length;
        if (!this.items[next].button.disabled) { this.items[next].button.focus(); break; }
      }
    });
    this.observer = new MutationObserver(records => {
      const changes = records.filter(record => record.target === this || record.target.parentNode === this);
      if (!changes.length) return;
      this.reconcile();
      for (const record of changes) {
        if (record.type !== 'attributes' || record.attributeName !== 'open') continue;
        const item = this.items.find(candidate => candidate.panel === record.target);
        if (!item || item.button.disabled) continue;
        if (item.panel.hasAttribute('open')) {
          if (!this.multiple) this.expanded.clear();
          this.expanded.add(item.panel);
        } else this.expanded.delete(item.panel);
      }
      this.applyExpanded();
    });
    this.observer.observe(this, { childList: true });
    for (const item of this.items) this.observePanel(item.panel);
  }

  protected override sync(): void {
    this.label(this.query('.accordion'), '折叠面板');
    this.reconcile();
  }

  private observePanel(panel: HTMLElement): void {
    this.observer?.observe(panel, { attributes: true, attributeFilter: ['value', 'label', 'open', 'disabled'] });
  }

  private reconcile(): void {
    const container = this.query('.accordion');
    const panels = Array.from(this.children).filter((child): child is HTMLElement => child instanceof HTMLElement && child.localName === 'section');
    const previous = new Map(this.items.map(item => [item.panel, item]));
    const focused = this.root.activeElement;
    const added: AccordionItem[] = [];
    this.items = panels.map((panel, index) => {
      let item = previous.get(panel);
      if (!item) {
        const id = `${this.idPrefix}-${++this.sequence}`;
        const wrapper = document.createElement('div');
        wrapper.className = 'item';
        wrapper.setAttribute('part', 'item');
        const heading = document.createElement('h3');
        const button = document.createElement('button');
        button.type = 'button';
        button.id = `${id}-heading`;
        button.setAttribute('part', 'trigger');
        button.setAttribute('aria-controls', `${id}-region`);
        const label = document.createElement('span');
        label.className = 'label';
        const indicator = document.createElement('span');
        indicator.className = 'indicator';
        indicator.setAttribute('aria-hidden', 'true');
        button.append(label, indicator);
        heading.append(button);
        const region = document.createElement('div');
        region.id = `${id}-region`;
        region.className = 'region';
        region.setAttribute('part', 'panel');
        region.setAttribute('role', 'region');
        region.setAttribute('aria-labelledby', button.id);
        const slot = document.createElement('slot');
        slot.name = `${id}-content`;
        region.append(slot);
        wrapper.append(heading, region);
        item = { panel, wrapper, button, label, region, slot, originalSlot: panel.getAttribute('slot'), value: '' };
        added.push(item);
        this.observePanel(panel);
      }
      previous.delete(panel);
      if (panel.slot !== item.slot.name) panel.slot = item.slot.name;
      item.value = panel.getAttribute('value') ?? String(index);
      item.label.textContent = panel.getAttribute('label') || item.value || `第 ${index + 1} 项`;
      item.button.disabled = this.disabled || panel.hasAttribute('disabled');
      if (item.button.disabled) this.expanded.delete(panel);
      const existing = container.children[index];
      if (existing !== item.wrapper) container.insertBefore(item.wrapper, existing || null);
      return item;
    });
    for (const item of previous.values()) {
      item.wrapper.remove();
      this.expanded.delete(item.panel);
      if (item.panel.slot === item.slot.name) {
        if (item.originalSlot === null) item.panel.removeAttribute('slot');
        else item.panel.setAttribute('slot', item.originalSlot);
      }
    }
    if (this.requestedValues !== undefined) {
      this.expanded.clear();
      for (const item of this.items) {
        if (!item.button.disabled && this.requestedValues.includes(item.value)) {
          this.expanded.add(item.panel);
          if (!this.multiple) break;
        }
      }
      if (this.items.length) { this.requestedValues = undefined; this.initialized = true; }
    } else if (!this.initialized && this.items.length) {
      const defaults = this.items.filter(item => !item.button.disabled && item.panel.hasAttribute('open'));
      const initial = defaults.length ? defaults : this.items.filter(item => !item.button.disabled).slice(0, 1);
      for (const item of initial) {
        this.expanded.add(item.panel);
        if (!this.multiple) break;
      }
      this.initialized = true;
    } else {
      for (const item of added) {
        if (!item.button.disabled && item.panel.hasAttribute('open')) {
          if (!this.multiple) this.expanded.clear();
          this.expanded.add(item.panel);
        }
      }
    }
    this.applyExpanded();
    if (focused instanceof HTMLElement && focused.isConnected && this.root.activeElement !== focused) focused.focus();
  }

  private applyExpanded(): void {
    let retained = false;
    for (const item of this.items) {
      if (!this.multiple && this.expanded.has(item.panel)) {
        if (retained) this.expanded.delete(item.panel);
        else retained = true;
      }
      const expanded = this.expanded.has(item.panel);
      item.button.setAttribute('aria-expanded', String(expanded));
      item.button.querySelector('.indicator')!.textContent = expanded ? '−' : '+';
      item.region.hidden = !expanded;
    }
  }

  get multiple(): boolean { return this.hasAttribute('multiple'); }
  set multiple(value: boolean) { this.toggleAttribute('multiple', Boolean(value)); }
  get value(): string[] {
    if (!this.mounted && this.requestedValues !== undefined) return [...this.requestedValues];
    return this.items.filter(item => this.expanded.has(item.panel)).map(item => item.value);
  }
  set value(values: string[]) {
    this.requestedValues = Array.isArray(values) ? [...new Set(values.map(String))] : [];
    if (this.mounted) this.reconcile();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    super.disconnectedCallback();
  }
}

define('koma-accordion', KomaAccordion);
