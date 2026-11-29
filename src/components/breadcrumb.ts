import { KomaElement, define } from '../core/element.js';

interface Crumb { item: HTMLLIElement; slot: HTMLSlotElement; originalSlot: string | null }

export class KomaBreadcrumb extends KomaElement {
  static observedAttributes = ['label', 'aria-label'];
  private readonly crumbs = new Map<HTMLElement, Crumb>();
  private observer?: MutationObserver;
  private sequence = 0;
  protected override styles = `
    :host { display: block; min-width: 0; }
    nav { min-width: 0; color: var(--_muted); font-size: var(--_font); }
    ol { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 0; margin: 0; padding: 0; list-style: none; }
    li { display: flex; min-width: 0; max-width: 100%; align-items: baseline; overflow-wrap: anywhere; }
    .separator { padding: 0 9px; color: var(--_muted); }
    li:first-child .separator { display: none; }
    ::slotted(a) { color: var(--_muted); text-decoration: none; overflow-wrap: anywhere; min-width: 0; }
    ::slotted(a:hover) { color: var(--_ink); text-decoration: underline; text-underline-offset: 4px; }
    ::slotted([aria-current="page"]) { color: var(--_ink); font-weight: 600; }
  `;
  protected override render(): string { return '<nav part="nav"><ol part="list"></ol></nav>'; }
  protected override bind(): void {
    this.observer = new MutationObserver(() => this.sync());
    this.observer.observe(this, { childList: true });
  }
  protected override sync(): void {
    this.label(this.query('nav'), '当前位置');
    const children = Array.from(this.children).filter((element): element is HTMLElement => element instanceof HTMLElement && element.tagName !== 'SCRIPT');
    const list = this.query('ol');
    for (const [child, crumb] of this.crumbs) {
      if (children.includes(child)) continue;
      crumb.item.remove();
      if (crumb.originalSlot === null) child.removeAttribute('slot');
      else child.slot = crumb.originalSlot;
      this.crumbs.delete(child);
    }
    children.forEach((child, index) => {
      let crumb = this.crumbs.get(child);
      if (!crumb) {
        const item = document.createElement('li');
        const separator = document.createElement('span');
        separator.className = 'separator';
        separator.setAttribute('aria-hidden', 'true');
        separator.textContent = '/';
        const slot = document.createElement('slot');
        slot.name = `crumb-${++this.sequence}`;
        crumb = { item, slot, originalSlot: child.getAttribute('slot') };
        item.append(separator, slot);
        this.crumbs.set(child, crumb);
      }
      child.slot = crumb.slot.name;
      if (list.children[index] !== crumb.item) list.insertBefore(crumb.item, list.children[index] || null);
    });
  }
  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }
}
define('koma-breadcrumb', KomaBreadcrumb);
