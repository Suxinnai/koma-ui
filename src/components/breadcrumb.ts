import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

interface Crumb { item: HTMLLIElement; slot: HTMLSlotElement; ink: HTMLSpanElement; originalSlot: string | null }

export class KomaBreadcrumb extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'motion'];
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
    .link { position: relative; min-width: 0; }
    .ink { position: absolute; left: 0; right: 0; bottom: -3px; height: 1.5px; border-radius: 35% 10% 45% 15%; background: var(--_ink); transform: scaleX(0); transform-origin: left center; pointer-events: none; }
    [data-link] .link:hover .ink, [data-link] .link:focus-within .ink { transform: scaleX(1); }
    ::slotted(a) { color: var(--_muted); text-decoration: none; overflow-wrap: anywhere; min-width: 0; }
    ::slotted(a:hover), ::slotted(a:active) { color: var(--_ink); }
    ::slotted(a:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 5px; border-radius: 1px; }
    ::slotted([aria-current="page"]) { color: var(--_ink); font-weight: 700; letter-spacing: .01em; text-decoration: none; }
  `;
  protected override render(): string { return '<nav part="nav"><ol part="list"></ol></nav>'; }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    const underline = (event: Event, entering: boolean): void => {
      const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && this.crumbs.has(node) && node.hasAttribute('href') && node.getAttribute('aria-current') !== 'page');
      if (!link) return;
      const related = event instanceof MouseEvent || event instanceof FocusEvent ? event.relatedTarget : null;
      if (related instanceof Node && link.contains(related)) return;
      const ink = this.crumbs.get(link)!.ink;
      if (!entering && link.matches(':hover, :focus-within')) { cancelMotion(ink); return; }
      const full = richMotion(this);
      animateMotion(this, ink, [
        { transform: `scaleX(${entering ? 0 : 1})` },
        { transform: `scaleX(${entering ? 1 : 0})` },
      ], { duration: full ? 180 : 90, easing: 'cubic-bezier(.2,.7,.25,1)' });
    };
    this.listen(this, 'pointerover', event => underline(event, true));
    this.listen(this, 'pointerout', event => underline(event, false));
    this.listen(this, 'focusin', event => underline(event, true));
    this.listen(this, 'focusout', event => underline(event, false));
    const press = (event: Event): void => {
      if (event instanceof KeyboardEvent && event.key !== 'Enter') return;
      if (event instanceof PointerEvent && event.button !== 0) return;
      const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && this.crumbs.has(node) && node.hasAttribute('href') && node.getAttribute('aria-current') !== 'page');
      if (!link) return;
      const full = richMotion(this);
      animateMotion(this, this.crumbs.get(link)!.ink, [
        { transform: `scaleX(${full ? .25 : .8})`, opacity: .6 },
        { transform: 'scaleX(1)', opacity: 1 },
      ], { duration: full ? 170 : 90, easing: 'ease-out' });
    };
    this.listen(this, 'pointerdown', press);
    this.listen(this, 'keydown', press);
    this.observer = new MutationObserver(() => this.sync());
    this.observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'aria-current'] });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    this.applyAriaLabel(this.query('nav'), '当前位置');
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
        const body = document.createElement('span');
        body.className = 'link';
        const ink = document.createElement('span');
        ink.className = 'ink';
        ink.setAttribute('aria-hidden', 'true');
        body.append(slot, ink);
        crumb = { item, slot, ink, originalSlot: child.getAttribute('slot') };
        item.append(separator, body);
        this.crumbs.set(child, crumb);
      }
      child.slot = crumb.slot.name;
      crumb.item.toggleAttribute('data-link', child instanceof HTMLAnchorElement && child.hasAttribute('href') && child.getAttribute('aria-current') !== 'page');
      if (list.children[index] !== crumb.item) list.insertBefore(crumb.item, list.children[index] || null);
    });
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.observer?.disconnect();
    super.disconnectedCallback();
  }
}
define('koma-breadcrumb', KomaBreadcrumb);
