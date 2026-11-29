import { KomaElement, define, numberAttribute } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

let tabsSequence = 0;
interface TabItem { panel: HTMLElement; tab: HTMLButtonElement; wrapper: HTMLElement; slot: HTMLSlotElement; marker: HTMLElement; originalSlot: string | null; }

export class KomaTabs extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'selected', 'disabled', 'size', 'motion'];
  private selectedIndex = 0;
  private requestedValue = '';
  private observer?: MutationObserver;
  private items: TabItem[] = [];
  private readonly idPrefix = `koma-tabs-${++tabsSequence}`;
  private sequence = 0;
  protected override styles = `
    :host { display: block; width: 100%; }
    .tablist { display: flex; gap: 6px; padding: 5px 3px 0; border-bottom: 1px solid var(--_line); overflow-x: auto; }
    [role="tab"] { position: relative; min-height: var(--_height); padding: 9px 14px 12px; border: 0; background: transparent; color: var(--_muted); cursor: pointer; white-space: nowrap; }
    [role="tab"]:disabled { opacity: .4; }
    [role="tab"][aria-selected="true"] { color: var(--_ink); font-weight: 700; }
    .marker { position: absolute; left: 10px; right: 10px; bottom: 2px; height: 3px; background: var(--_accent); border-bottom: 1px solid var(--_ink); border-radius: 60% 12% 35% 18%; transform-origin: left center; pointer-events: none; visibility: hidden; }
    [aria-selected="true"] .marker { visibility: visible; }
    .panels { padding-top: 18px; }
    [role="tabpanel"] { min-height: 1px; }
    [role="tabpanel"][hidden] { display: none; }
  `;

  protected override render(): string {
    return `<div class="tablist" role="tablist" aria-orientation="horizontal"></div><div class="panels"></div>`;
  }

  protected override bind(): void {
    const tablist = this.query<HTMLElement>('.tablist');
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(tablist, 'click', (event) => {
      const target = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('button[role="tab"]') : null;
      if (!target) return;
      const index = Number(target.dataset.index);
      this.select(index, true);
    });
    this.listen(tablist, 'keydown', (event) => {
      const keyboard = event as KeyboardEvent;
      const target = keyboard.target instanceof HTMLElement ? keyboard.target.closest<HTMLButtonElement>('button[role="tab"]') : null;
      if (!target || !this.items.length || this.disabled) return;
      let next = Number(target.dataset.index);
      let direction: number;
      if (keyboard.key === 'ArrowRight') direction = 1;
      else if (keyboard.key === 'ArrowLeft') direction = -1;
      else if (keyboard.key === 'Home') { next = -1; direction = 1; }
      else if (keyboard.key === 'End') { next = 0; direction = -1; }
      else return;
      for (let checked = 0; checked < this.items.length; checked++) {
        next = (next + direction + this.items.length) % this.items.length;
        if (!this.items[next].tab.disabled) break;
      }
      if (this.items[next].tab.disabled) return;
      keyboard.preventDefault();
      this.select(next, true);
      this.items[next]?.tab.focus();
    });
    this.observer = new MutationObserver((records) => {
      if (records.some(record => record.target === this || (record.type === 'attributes' && record.target.parentNode === this))) this.rebuild();
    });
    this.observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['value', 'label', 'disabled'] });
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.observer?.disconnect();
    this.observer = undefined;
    super.disconnectedCallback();
  }
  override attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (name === 'selected' && oldValue !== newValue) {
      const next = Math.trunc(numberAttribute(this, 'selected', 0));
      this.selectedIndex = Math.max(0, next);
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  protected override sync(): void { this.rebuild(); }

  private rebuild(): void {
    if (!this.mounted) return;
    cancelMotion(this.root);
    const panels = Array.from(this.children).filter((child): child is HTMLElement => child instanceof HTMLElement && child.tagName !== 'SCRIPT');
    const selectedPanel = this.items[this.selectedIndex]?.panel;
    const previous = new Map(this.items.map(item => [item.panel, item]));
    const tablist = this.query<HTMLElement>('.tablist');
    const panelRoot = this.query<HTMLElement>('.panels');
    const focused = this.root.activeElement;
    this.items = panels.map((panel, index) => {
      let item = previous.get(panel);
      if (!item) {
        const id = `${this.idPrefix}-${++this.sequence}`;
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.id = `${id}-tab`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', `${id}-panel`);
        const marker = document.createElement('span');
        marker.className = 'marker';
        marker.setAttribute('aria-hidden', 'true');
        const wrapper = document.createElement('div');
        wrapper.id = `${id}-panel`;
        wrapper.setAttribute('role', 'tabpanel');
        wrapper.tabIndex = 0;
        wrapper.setAttribute('aria-labelledby', tab.id);
        const slot = document.createElement('slot');
        slot.name = `${id}-content`;
        wrapper.append(slot);
        item = { panel, tab, wrapper, slot, marker, originalSlot: panel.getAttribute('slot') };
      }
      previous.delete(panel);
      item.tab.dataset.index = String(index);
      item.tab.disabled = this.disabled || panel.hasAttribute('disabled');
      const label = panel.getAttribute('label') || panel.getAttribute('value') || `Tab ${index + 1}`;
      if (item.tab.firstChild?.textContent !== label) item.tab.replaceChildren(document.createTextNode(label), item.marker);
      panel.slot = item.slot.name;
      if (tablist.children[index] !== item.tab) tablist.insertBefore(item.tab, tablist.children[index] || null);
      if (panelRoot.children[index] !== item.wrapper) panelRoot.insertBefore(item.wrapper, panelRoot.children[index] || null);
      return item;
    });
    for (const item of previous.values()) {
      item.tab.remove();
      item.wrapper.remove();
      if (item.panel.slot === item.slot.name) {
        if (item.originalSlot === null) item.panel.removeAttribute('slot');
        else item.panel.slot = item.originalSlot;
      }
    }
    if (!this.items.length) {
      this.selectedIndex = 0;
      return;
    }
    const retained = this.requestedValue
      ? this.items.findIndex(item => item.panel.getAttribute('value') === this.requestedValue)
      : this.items.findIndex(item => item.panel === selectedPanel);
    if (retained >= 0) this.selectedIndex = retained;
    this.requestedValue = '';
    this.selectedIndex = Math.max(0, Math.min(this.selectedIndex, this.items.length - 1));
    if (this.items[this.selectedIndex].panel.hasAttribute('disabled')) {
      const available = this.items.findIndex(item => !item.panel.hasAttribute('disabled'));
      if (available >= 0) this.selectedIndex = available;
    }
    this.applySelection();
    this.applyAriaLabel(tablist, 'Tabs');
    if (focused instanceof HTMLElement && focused.isConnected && this.root.activeElement !== focused) focused.focus();
  }

  private applySelection(): void {
    this.items.forEach((item, index) => {
      const selected = index === this.selectedIndex;
      if (!selected && item.panel.contains(document.activeElement)) this.items[this.selectedIndex]?.tab.focus();
      item.tab.tabIndex = selected && !item.tab.disabled ? 0 : -1;
      item.tab.setAttribute('aria-selected', String(selected));
      item.wrapper.hidden = !selected;
      item.wrapper.inert = !selected;
    });
  }

  private select(index: number, user: boolean): void {
    if (!this.items.length) return;
    const next = Math.max(0, Math.min(index, this.items.length - 1));
    if ((user && this.disabled) || this.items[next].panel.hasAttribute('disabled')) return;
    const previous = this.selectedIndex;
    const origin = user ? this.items[previous]?.marker.getBoundingClientRect() : undefined;
    cancelMotion(this.root);
    if (next === previous) { this.applySelection(); return; }
    this.selectedIndex = next;
    this.applySelection();
    const item = this.items[next];
    if (user) {
      if (motionEnabled(this) && origin) {
        const destination = item.marker.getBoundingClientRect();
        const direction = Math.sign(next - previous);
        const full = richMotion(this);
        const distance = origin.left - destination.left;
        const width = Math.max(1, destination.width);
        const stretchLeft = Math.min(origin.left, destination.left) - destination.left;
        const stretchWidth = Math.max(origin.right, destination.right) - Math.min(origin.left, destination.left);
        animateMotion(this, item.marker, full ? [
          { transform: `translateX(${distance}px) scaleX(${origin.width / width})` },
          { transform: `translateX(${stretchLeft}px) scaleX(${stretchWidth / width})`, offset: .42 },
          { transform: 'translateX(0) scaleX(1)' },
        ] : [
          { transform: `translateX(${-direction * 5}px) scaleX(.88)` },
          { transform: 'translateX(0) scaleX(1)' },
        ], { duration: full ? 280 : 140, easing: 'cubic-bezier(.22,.72,.24,1)' });
        animateMotion(this, item.wrapper, [
          { opacity: full ? .72 : .9, transform: `translateX(${direction * (full ? 7 : 2)}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ], { duration: full ? 210 : 120, easing: 'ease-out' });
      }
      this.emit('change', { index: next, value: this.value, label: item.tab.textContent || '' });
    }
  }

  get selected(): number { return this.selectedIndex; }
  set selected(value: number) {
    cancelMotion(this.root);
    this.requestedValue = '';
    const next = Number.isFinite(value) ? Math.trunc(value) : 0;
    if (this.items.length) this.select(next, false);
    else {
      this.selectedIndex = Math.max(0, next);
      if (this.mounted) this.rebuild();
    }
  }

  get value(): string {
    return this.items[this.selectedIndex]?.panel.getAttribute('value') ?? this.requestedValue;
  }
  set value(value: string) {
    cancelMotion(this.root);
    if (!this.items.length) { this.requestedValue = String(value); return; }
    const index = this.items.findIndex((item) => item.panel.getAttribute('value') === value);
    if (index >= 0) this.select(index, false);
  }
}


define('koma-tabs', KomaTabs);
