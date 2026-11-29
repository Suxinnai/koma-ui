import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

interface ListItem {
  element: HTMLElement;
  wrapper: HTMLDivElement;
  slot: HTMLSlotElement;
  focusMark: HTMLSpanElement;
  originalSlot: string | null;
}

let listSequence = 0;

/** A named, non-interactive list of consumer-owned, slotted elements. */
export class KomaList extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'loading', 'loading-label', 'empty-label', 'size', 'motion', 'hidden'];
  private observer?: MutationObserver;
  private readonly entries = new Map<HTMLElement, ListItem>();
  private readonly slotPrefix = `koma-list-${++listSequence}`;
  private sequence = 0;
  private restoringFocus = false;
  protected override styles = `
    :host { display: block; min-width: 0; }
    .list { position: relative; border: 1.5px solid var(--_ink); border-radius: 4px var(--_radius) 6px 5px; background: var(--_paper); box-shadow: 2px 2px 0 var(--_ink); overflow: clip; }
    .list::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 24px; border-inline-start: 1px solid var(--_line); pointer-events: none; }
    .item { position: relative; min-width: 0; padding: 12px 16px; padding-inline-start: 39px; text-align: start; overflow-wrap: anywhere; }
    .item:not([hidden]) ~ .item:not([hidden]) { border-top: 1px solid var(--_line); }
    .item::before { content: ''; position: absolute; inset-inline-start: 11px; top: 21px; width: 7px; border-top: 1.5px solid var(--_muted); pointer-events: none; }
    .focus-mark { position: absolute; inset-inline-start: 23px; top: 12px; bottom: 12px; width: 3px; min-height: 14px; background: var(--_ink); opacity: 0; transform-origin: center top; pointer-events: none; }
    .item:focus-within > .focus-mark { opacity: 1; }
    ::slotted(*) { display: block; min-width: 0; margin: 0; }
    ::slotted([hidden]) { display: none !important; }
    ::slotted(button), ::slotted(a[href]) { width: 100%; min-height: var(--_height); padding: 8px 11px; border: 1px solid var(--_ink); border-radius: 3px 7px 4px 5px; background: var(--_paper); color: var(--_ink); font: inherit; font-weight: 650; text-align: start; text-decoration-thickness: 1px; text-underline-offset: 3px; cursor: pointer; }
    ::slotted(button:not(:disabled):hover), ::slotted(a[href]:hover) { background: color-mix(in srgb, var(--_accent) 24%, var(--_paper)); }
    ::slotted(button:not(:disabled):active), ::slotted(a[href]:active) { background: var(--_accent); color: var(--_on-accent); }
    ::slotted(button:disabled) { opacity: .5; cursor: not-allowed; }
    ::slotted(:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 3px; }
    .unassigned { display: none; }
    .status { display: grid; grid-template-columns: 32px minmax(0, 1fr); align-items: center; gap: 13px; margin: 10px 0 0; padding: 15px 16px; border: 1px dashed var(--_line); border-radius: 3px 9px 5px 4px; background: var(--_paper); color: var(--_muted); font-size: .92em; }
    .status[data-empty="true"] { margin-top: 0; min-height: 92px; border-color: var(--_muted); }
    .status-mark { width: 32px; height: 36px; color: var(--_ink); overflow: visible; }
    .status-mark path { fill: none; stroke: currentColor; stroke-width: 1.25; stroke-linecap: round; stroke-linejoin: round; }
    .status-mark .sheet { fill: var(--_paper); }
    .status-mark .rule { opacity: .45; }
    .status-mark .pending { display: none; }
    :host([loading]) .status-mark .pending { display: initial; }
    :host([loading]) .status-mark .empty-rule { display: none; }
    .status-text { min-width: 0; overflow-wrap: anywhere; }
    :host([size="sm"]) .item { padding-block: 9px; }
    :host([size="sm"]) .item::before { top: 18px; }
    :host([size="lg"]) .item { padding-block: 16px; }
    :host([size="lg"]) .item::before { top: 26px; }
  `;
  get loading(): boolean { return this.hasAttribute('loading'); }
  set loading(value: boolean) { this.toggleAttribute('loading', Boolean(value)); }
  protected override render(): string {
    return '<div class="list" role="list" part="list"></div><slot class="unassigned" hidden></slot><p class="status" role="status" hidden><svg class="status-mark" viewBox="0 0 32 36" aria-hidden="true"><path class="pending" d="M6 5H2v27h23v-3"/><path class="sheet" d="M8 2h14l7 7v23H8Z"/><path d="M22 2v7h7"/><path class="rule" d="M12 15h12M12 19h8"/><path class="empty-rule" d="M15 25h7"/><path class="pending" d="m13 27 2-4m3 4 2-4m3 4 2-4"/></svg><span class="status-text"></span></p>';
  }
  protected override bind(): void {
    this.listen(this.root, 'slotchange', () => this.sync());
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(this, 'focusout', () => cancelMotion(this.root));
    this.listen(this, 'focusin', event => {
      if (this.restoringFocus) return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('button, a[href], input, select, textarea, summary, [tabindex], [contenteditable="true"]')) return;
      let item: ListItem | undefined;
      for (const entry of this.entries.values()) {
        if (entry.element !== target && !entry.element.contains(target)) continue;
        item = entry;
        break;
      }
      if (!item) return;
      const full = richMotion(this);
      animateMotion(this, item.focusMark, [
        { opacity: .35, transform: `scaleY(${full ? .2 : 1})` },
        { opacity: 1, transform: 'scaleY(1)' },
      ], { duration: full ? 170 : 100, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    this.observer?.disconnect();
    this.observer = new MutationObserver(records => {
      cancelMotion(this.root);
      if (records.some(record => record.target === this || record.target.parentNode === this)) this.sync();
    });
    this.observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'slot', 'role'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.observer.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden', 'class', 'style', 'open'] });
    }
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.observer?.disconnect();
    for (const item of this.entries.values()) this.release(item);
    this.entries.clear();
    super.disconnectedCallback();
  }
  private release(item: ListItem): void {
    item.wrapper.remove();
    if (item.element.getAttribute('slot') !== item.slot.name) return;
    if (item.originalSlot === null) item.element.removeAttribute('slot');
    else item.element.setAttribute('slot', item.originalSlot);
  }
  protected override sync(): void {
    if (!this.isConnected) return;
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    const focused = document.activeElement;
    const retainedFocus = focused instanceof HTMLElement && focused !== this && this.contains(focused) ? focused : null;
    const list = this.query('.list');
    this.applyAriaLabel(list, 'List');
    list.setAttribute('aria-busy', String(this.loading));
    for (const [element, item] of this.entries) {
      if (element.parentNode === this && element.getAttribute('slot') === item.slot.name) continue;
      this.release(item);
      this.entries.delete(element);
    }
    const elements = Array.from(this.children).filter((element): element is HTMLElement => element instanceof HTMLElement && (!element.slot || this.entries.has(element)));
    let position = 0;
    for (const element of elements) {
      let item = this.entries.get(element);
      if (!item) {
        const wrapper = document.createElement('div');
        wrapper.className = 'item';
        const focusMark = document.createElement('span');
        focusMark.className = 'focus-mark';
        focusMark.setAttribute('aria-hidden', 'true');
        const slot = document.createElement('slot');
        slot.name = `${this.slotPrefix}-${++this.sequence}`;
        wrapper.append(focusMark, slot);
        item = { element, wrapper, slot, focusMark, originalSlot: element.getAttribute('slot') };
        this.entries.set(element, item);
        element.slot = slot.name;
      }
      item.wrapper.setAttribute('role', element.getAttribute('role') === 'listitem' || (element.localName === 'li' && !element.hasAttribute('role')) ? 'presentation' : 'listitem');
      item.wrapper.hidden = element.hidden;
      if (list.children[position] !== item.wrapper) list.insertBefore(item.wrapper, list.children[position] || null);
      position++;
    }
    const empty = !elements.some(element => !element.hidden);
    list.hidden = empty;
    const status = this.query('.status');
    status.hidden = !this.loading && !empty;
    status.dataset.empty = String(empty);
    this.query('.status-text').textContent = this.loading ? this.getAttribute('loading-label') || 'Loading…' : empty ? this.getAttribute('empty-label') || 'No items.' : '';
    if (retainedFocus?.isConnected && document.activeElement !== retainedFocus && !retainedFocus.closest('[hidden], [inert]')) {
      this.restoringFocus = true;
      try { retainedFocus.focus({ preventScroll: true }); }
      finally { this.restoringFocus = false; }
    }
  }
}

define('koma-list', KomaList);
