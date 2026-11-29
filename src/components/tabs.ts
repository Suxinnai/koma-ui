import { KomaElement, define, numberAttribute } from '../core/element.js';
import { feedback } from '../core/motion.js';

interface TabItem { panel: HTMLElement; tab: HTMLButtonElement; index: number; }

export class KomaTabs extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'selected', 'disabled', 'size'];
  private selectedIndex = 0;
  private requestedValue = '';
  private observer?: MutationObserver;
  private items: TabItem[] = [];
  protected override styles = `
    :host { display: block; width: 100%; }
    .tablist { display: flex; gap: 6px; padding: 5px 3px 0; border-bottom: 1px solid var(--_line); overflow-x: auto; }
    [role="tab"] { min-height: var(--_height); padding: 9px 14px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--_muted); cursor: pointer; white-space: nowrap; }
    [role="tab"]:disabled { opacity: .4; }
    [role="tab"][aria-selected="true"] { border-color: var(--_accent); color: var(--_ink); font-weight: 700; }
    .panels { padding-top: 18px; }
    [role="tabpanel"] { min-height: 1px; }
    [role="tabpanel"][hidden] { display: none; }
  `;

  protected override render(): string {
    return `<div class="tablist" role="tablist" aria-orientation="horizontal"></div><div class="panels"></div>`;
  }

  protected override bind(): void {
    const tablist = this.query<HTMLElement>('.tablist');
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
    const panels = Array.from(this.children).filter((child): child is HTMLElement => child instanceof HTMLElement && child.tagName !== 'SCRIPT');
    const previousSelection = this.selectedIndex;
    const oldValue = this.value;
    if (!this.items.length) this.selectedIndex = Math.trunc(numberAttribute(this, 'selected', previousSelection));
    const tablist = this.query<HTMLElement>('.tablist');
    const panelRoot = this.query<HTMLElement>('.panels');
    const focused = this.root.activeElement?.getAttribute('data-index');
    tablist.textContent = '';
    panelRoot.textContent = '';
    this.items = panels.map((panel, index) => {
      const id = `${this.id || 'koma-tabs'}-tab-${index}`;
      const panelId = `${this.id || 'koma-tabs'}-panel-${index}`;
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.id = id;
      tab.setAttribute('role', 'tab');
      tab.dataset.index = String(index);
      tab.disabled = this.disabled || panel.hasAttribute('disabled');
      tab.textContent = panel.getAttribute('label') || panel.getAttribute('value') || `Tab ${index + 1}`;
      tab.setAttribute('aria-controls', panelId);
      const wrapper = document.createElement('div');
      wrapper.id = panelId;
      wrapper.setAttribute('role', 'tabpanel');
      wrapper.tabIndex = 0;
      wrapper.setAttribute('aria-labelledby', id);
      const slot = document.createElement('slot');
      slot.name = `panel-${index}`;
      panel.slot = slot.name;
      wrapper.append(slot);
      tablist.append(tab);
      panelRoot.append(wrapper);
      return { panel, tab, index };
    });
    if (!this.items.length) {
      this.selectedIndex = 0;
      return;
    }
    const retained = oldValue ? this.items.findIndex((item) => item.panel.getAttribute('value') === oldValue) : -1;
    if (retained >= 0) this.selectedIndex = retained;
    this.requestedValue = '';
    this.selectedIndex = Math.max(0, Math.min(this.selectedIndex, this.items.length - 1));
    if (this.items[this.selectedIndex].panel.hasAttribute('disabled')) {
      const available = this.items.findIndex(item => !item.panel.hasAttribute('disabled'));
      if (available >= 0) this.selectedIndex = available;
    }
    this.applySelection();
    this.label(tablist, 'Tabs');
    if (focused !== null && focused !== undefined) {
      const tab = this.items[Number(focused)]?.tab;
      if (tab && !tab.disabled) tab.focus();
    }
  }

  private applySelection(): void {
    this.items.forEach((item, index) => {
      const selected = index === this.selectedIndex;
      item.tab.tabIndex = selected && !item.tab.disabled ? 0 : -1;
      item.tab.setAttribute('aria-selected', String(selected));
      const panel = item.tab.getAttribute('aria-controls');
      this.query<HTMLElement>(`#${CSS.escape(panel || '')}`).hidden = !selected;
    });
  }

  private select(index: number, user: boolean): void {
    if (!this.items.length) return;
    const next = Math.max(0, Math.min(index, this.items.length - 1));
    if ((user && this.disabled) || this.items[next].panel.hasAttribute('disabled')) return;
    if (next === this.selectedIndex) {
      this.applySelection();
      return;
    }
    this.selectedIndex = next;
    this.applySelection();
    const item = this.items[next];
    if (user) {
      feedback(this, 'sweep', item.tab);
      this.emit('change', { index: next, value: this.value, label: item.tab.textContent || '' });
    }
  }

  get selected(): number { return this.selectedIndex; }
  set selected(value: number) {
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
    if (!this.items.length) { this.requestedValue = String(value); return; }
    const index = this.items.findIndex((item) => item.panel.getAttribute('value') === value);
    if (index >= 0) this.select(index, false);
  }
}


define('koma-tabs', KomaTabs);
