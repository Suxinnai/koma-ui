import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export class KomaDivider extends KomaElement {
  static observedAttributes = ['orientation', 'motion', 'hidden', 'disabled'];
  private orientation?: string;
  protected override styles = `
    :host { display: block; inline-size: 100%; min-inline-size: 0; }
    .line { position: relative; inline-size: 100%; block-size: 1px; background: var(--_line); }
    .line::before { content: ''; position: absolute; inset-inline-start: 0; inset-block-start: -1px; inline-size: min(28px, 40%); block-size: 3px; border-inline-start: 7px solid var(--_ink); background: var(--_accent); }
    .line::after { content: ''; position: absolute; inset-inline-end: 0; inset-block-start: -2px; inline-size: 5px; block-size: 5px; border-inline-end: 1px solid var(--_muted); }
    :host([orientation="vertical"]) { display: inline-flex; inline-size: 1px; block-size: var(--koma-divider-length, 1.5em); align-self: stretch; }
    :host([orientation="vertical"]) .line { inline-size: 1px; block-size: 100%; }
    :host([orientation="vertical"]) .line::before { inset-inline-start: -1px; inset-block-start: 0; inline-size: 3px; block-size: min(20px, 60%); border-inline-start: 0; border-block-start: 5px solid var(--_ink); }
    :host([orientation="vertical"]) .line::after { inset-inline-end: -2px; inset-block-start: auto; inset-block-end: 0; inline-size: 5px; block-size: 5px; border-inline-end: 0; border-block-end: 1px solid var(--_muted); }
  `;
  protected override render(): string { return '<div class="line" part="line" role="separator" aria-orientation="horizontal"></div>'; }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    const orientation = this.getAttribute('orientation') === 'vertical' ? 'vertical' : 'horizontal';
    const line = this.query('.line');
    line.setAttribute('aria-orientation', orientation);
    if (this.orientation !== undefined && this.orientation !== orientation && !this.disabled && !this.hidden && !document.hidden) {
      const rtl = getComputedStyle(this).direction === 'rtl';
      animateMotion(this, line, richMotion(this) ? [
        { clipPath: orientation === 'vertical' ? 'inset(0 -3px 100% -3px)' : rtl ? 'inset(-3px 0 -3px 100%)' : 'inset(-3px 100% -3px 0)', opacity: .4 },
        { clipPath: 'inset(-3px -3px -3px -3px)', opacity: 1 },
      ] : [{ opacity: .4 }, { opacity: 1 }], { duration: richMotion(this) ? 230 : 120, easing: 'ease-out' });
    }
    this.orientation = orientation;
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.orientation = undefined;
    super.disconnectedCallback();
  }
}

define('koma-divider', KomaDivider);
