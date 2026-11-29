import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

// Original, deliberately small 24-unit stroke drawings; never fetched from a font or CDN.
const drawings = {
  search: 'M16.8 10.4a6.4 6.4 0 1 1-12.8 0 6.4 6.4 0 0 1 12.8 0ZM15 15l5.2 5.2',
  check: 'm4.5 12 4.8 5L20 6.5',
  close: 'm5.5 5.5 13 13m0-13-13 13',
  'chevron-up': 'm5.5 15 6.5-6 6.5 6',
  'chevron-right': 'm9 5.5 6 6.5-6 6.5',
  'chevron-down': 'm5.5 9 6.5 6 6.5-6',
  'chevron-left': 'm15 5.5-6 6.5 6 6.5',
  'arrow-up': 'M12 20V4m-6 6 6-6 6 6',
  'arrow-right': 'M4 12h16m-6-6 6 6-6 6',
  'arrow-down': 'M12 4v16m-6-6 6 6 6-6',
  'arrow-left': 'M20 12H4m6-6-6 6 6 6',
  file: 'M5.5 3.5H14l4.5 4.7v12.3h-13Zm8.5 0v5h4.5M9 13h6m-6 4h4',
  calendar: 'M4 6h16v14H4ZM8 3.5v5m8-5v5M4 10.5h16M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v6m0-10v.2',
  edit: 'm14.5 4.5 5 5M4 20l1.3-5.3L16 4a1.6 1.6 0 0 1 2.3 0L20 5.7a1.6 1.6 0 0 1 0 2.3L9.3 18.7Zm1.3-5.3 4 4',
  menu: 'M4.5 6h15m-15 6h15m-15 6h15',
} as const;

export type KomaIconName = keyof typeof drawings;

export class KomaIcon extends KomaElement {
  static observedAttributes = ['name', 'label', 'size', 'motion', 'hidden', 'disabled'];
  private drawing?: string;
  protected override styles = `
    :host { display: inline-flex; flex: none; inline-size: var(--koma-icon-size, 1.25em); block-size: var(--koma-icon-size, 1.25em); vertical-align: -.2em; }
    :host([size="sm"]) { inline-size: var(--koma-icon-size, 16px); block-size: var(--koma-icon-size, 16px); }
    :host([size="lg"]) { inline-size: var(--koma-icon-size, 28px); block-size: var(--koma-icon-size, 28px); }
    svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; fill: none; stroke: currentColor; stroke-width: var(--koma-icon-stroke, 1.8); stroke-linecap: round; stroke-linejoin: round; }
    path { vector-effect: non-scaling-stroke; }
  `;
  protected override render(): string {
    return '<svg part="icon" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path pathLength="1"></path></svg>';
  }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    const name = this.getAttribute('name') || 'info';
    const drawing = Object.prototype.hasOwnProperty.call(drawings, name) ? drawings[name as KomaIconName] : drawings.info;
    const changed = this.drawing !== undefined && this.drawing !== drawing;
    this.drawing = drawing;
    const path = this.root.querySelector('path')!;
    path.setAttribute('d', drawing);
    if (changed && !this.disabled && !this.hidden && !document.hidden) animateMotion(this, path, richMotion(this) ? [
      { strokeDasharray: '1', strokeDashoffset: '1', opacity: .35 },
      { strokeDasharray: '1', strokeDashoffset: '0', opacity: 1 },
    ] : [{ opacity: .55 }, { opacity: 1 }], { duration: richMotion(this) ? 260 : 130, easing: 'cubic-bezier(.2,.65,.2,1)' });
    const svg = this.root.querySelector('svg')!;
    const label = this.getAttribute('label')?.trim();
    if (label) {
      svg.removeAttribute('aria-hidden');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else {
      svg.setAttribute('aria-hidden', 'true');
      svg.removeAttribute('role');
      svg.removeAttribute('aria-label');
    }
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.drawing = undefined;
    super.disconnectedCallback();
  }
}

define('koma-icon', KomaIcon);
