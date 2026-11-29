import { KomaElement, define } from '../core/element.js';
import { motionEnabled } from '../core/motion.js';

export class KomaSkeleton extends KomaElement {
  static observedAttributes = ['variant', 'lines', 'animated', 'label', 'motion'];
  protected override styles = `
    :host { display: block; width: 100%; }
    :host([variant="avatar"]) { width: 40px; flex: 0 0 40px; }
    .skeleton { display: grid; gap: 9px; }
    .shape { position: relative; display: block; overflow: hidden; border: 1px solid color-mix(in srgb, var(--_muted) 9%, transparent); border-radius: 3px 4px 3px 4px; background: repeating-linear-gradient(135deg, transparent 0 5px, color-mix(in srgb, var(--_muted) 6%, transparent) 5px 6px), color-mix(in srgb, var(--_muted) 13%, var(--_paper)); }
    .line { width: 100%; height: 12px; }
    .line:nth-child(3n + 2) { width: 89%; }
    .line:last-child { width: 64%; }
    :host([variant="card"]) .shape { height: 112px; border: 1px solid var(--_line); border-radius: var(--_radius); }
    :host([variant="avatar"]) .shape { width: 40px; height: 40px; border-radius: 50%; }
    :host([animated]:not([data-koma-still]):not([motion="off"])) .shape::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, color-mix(in srgb, var(--_paper) 52%, transparent) 50%, transparent 80%); animation: shimmer calc(2.4s / var(--koma-motion-rate, 1)) ease-in-out infinite; }
    @keyframes shimmer { 0%, 15% { transform: translateX(-100%); } 70%, 100% { transform: translateX(100%); } }
    @media (prefers-reduced-motion: reduce) { .shape::after { animation: none !important; display: none; } }
  `;
  protected override render(): string { return '<div class="skeleton" role="status"><span class="shape"></span></div>'; }
  protected override bind(): void {}
  protected override sync(): void {
    const root = this.query<HTMLElement>('.skeleton');
    const variant = this.getAttribute('variant') || 'text';
    const label = this.getAttribute('label') || '正在加载';
    root.setAttribute('aria-label', label);
    const count = variant === 'text' ? Math.max(1, Math.min(20, Number.parseInt(this.getAttribute('lines') || '3', 10) || 3)) : 1;
    while (root.children.length > count) root.lastElementChild?.remove();
    while (root.children.length < count) {
      const shape = document.createElement('span');
      shape.setAttribute('aria-hidden', 'true');
      root.append(shape);
    }
    for (const shape of root.children) shape.className = `shape${variant === 'text' ? ' line' : ''}`;
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
  }
}
define('koma-skeleton', KomaSkeleton);
