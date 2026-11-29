import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export class KomaBadge extends KomaElement {
  static observedAttributes = ['variant', 'size', 'dot', 'motion'];
  private variant?: string;
  protected override styles = `
    :host { display: inline-flex; vertical-align: middle; }
    .badge { display: inline-flex; align-items: center; gap: 6px; min-height: 24px; padding: 3px 9px; border: 1px solid var(--_line); border-radius: 5px 7px 6px 5px; background: var(--_paper); color: var(--_ink); font-size: 11px; font-weight: 600; line-height: 1.25; }
    :host([size="sm"]) .badge { min-height: 20px; padding-inline: 7px; font-size: 10px; }
    :host([size="lg"]) .badge { min-height: 30px; padding-inline: 11px; font-size: 13px; }
    :host([variant="success"]) .badge { border-color: color-mix(in srgb, var(--_success) 48%, var(--_paper)); background: color-mix(in srgb, var(--_success) 8%, var(--_paper)); color: var(--_success); }
    :host([variant="warning"]) .badge { border-color: color-mix(in srgb, var(--_warning) 48%, var(--_paper)); background: color-mix(in srgb, var(--_warning) 8%, var(--_paper)); color: var(--_warning); }
    :host([variant="danger"]) .badge { border-color: color-mix(in srgb, var(--_danger) 48%, var(--_paper)); background: color-mix(in srgb, var(--_danger) 8%, var(--_paper)); color: var(--_danger); }
    :host([variant="accent"]) .badge { border-color: var(--_accent); background: var(--_accent); color: var(--_on-accent); }
    .dot { display: none; width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; background: currentColor; }
    :host([dot]) .dot { display: block; }
  `;
  protected override render(): string { return '<span class="badge" part="badge"><span class="dot" aria-hidden="true"></span><slot></slot></span>'; }
  protected override bind(): void { this.listen(document, 'koma:motionchange', () => cancelMotion(this.root)); }
  protected override sync(): void {
    const variant = this.getAttribute('variant') || 'neutral';
    const changed = this.variant !== undefined && this.variant !== variant;
    this.variant = variant;
    cancelMotion(this.root);
    if (changed) animateMotion(this, this.query('.badge'), [
      { opacity: .5, transform: richMotion(this) ? 'translateY(3px)' : 'none' },
      { opacity: 1, transform: 'none' },
    ], { duration: 180, easing: 'ease-out' });
  }
  override disconnectedCallback(): void { cancelMotion(this.root); super.disconnectedCallback(); }
}
define('koma-badge', KomaBadge);
