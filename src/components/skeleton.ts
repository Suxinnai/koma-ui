import { KomaElement, define } from '../core/element.js';
import { motionEnabled } from '../core/motion.js';

export class KomaSkeleton extends KomaElement {
  static observedAttributes = ['variant', 'lines', 'animated', 'label'];
  protected override styles = `
    :host { display: block; width: 100%; }
    :host([variant="avatar"]) { width: 40px; flex: 0 0 40px; }
    .skeleton { display: grid; gap: 9px; }
    .shape { display: block; overflow: hidden; border-radius: 4px; background: color-mix(in srgb, var(--_muted) 18%, var(--_paper)); }
    .line { width: 100%; height: 12px; }
    .line:last-child { width: 72%; }
    :host([variant="card"]) .shape { height: 112px; border: 1px solid var(--_line); border-radius: var(--_radius); }
    :host([variant="avatar"]) .shape { width: 40px; height: 40px; border-radius: 50%; }
    :host([animated]:not([data-koma-still]):not([motion="off"])) .shape { background-image: linear-gradient(100deg, transparent 25%, color-mix(in srgb, var(--_paper) 75%, transparent) 50%, transparent 75%); background-size: 200% 100%; animation: shimmer 1.5s linear infinite; }
    @keyframes shimmer { to { background-position-x: -200%; } }
    @media (prefers-reduced-motion: reduce) { .shape { animation: none !important; } }
  `;
  protected override render(): string { return '<div class="skeleton" role="status"><span class="shape"></span></div>'; }
  protected override bind(): void {}
  protected override sync(): void {
    const root = this.query<HTMLElement>('.skeleton');
    const variant = this.getAttribute('variant') || 'text';
    const label = this.getAttribute('label') || '正在加载';
    root.setAttribute('aria-label', label);
    const count = variant === 'text' ? Math.max(1, Math.min(20, Number.parseInt(this.getAttribute('lines') || '3', 10) || 3)) : 1;
    root.replaceChildren(...Array.from({ length: count }, () => {
      const shape = document.createElement('span');
      shape.className = `shape${variant === 'text' ? ' line' : ''}`;
      shape.setAttribute('aria-hidden', 'true');
      return shape;
    }));
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
  }
}
define('koma-skeleton', KomaSkeleton);
