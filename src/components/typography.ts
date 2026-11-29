import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, richMotion } from '../core/motion.js';

export class KomaTypography extends KomaElement {
  static observedAttributes = ['level', 'variant', 'size', 'motion', 'hidden', 'disabled'];
  private composition?: string;
  protected override styles = `
    :host { display: block; min-inline-size: 0; }
    .text { margin: 0; font: inherit; line-height: 1.75; letter-spacing: -.005em; overflow-wrap: anywhere; text-wrap: pretty; }
    .text[data-variant="lead"] { max-inline-size: 56ch; font-size: 1.25em; font-weight: 500; line-height: 1.65; letter-spacing: -.015em; }
    .text[data-variant="caption"] { color: var(--_muted); font-size: .8em; line-height: 1.55; letter-spacing: .015em; }
    .text[data-variant="overline"] { color: var(--_muted); font-size: .74em; line-height: 1.5; font-weight: 750; letter-spacing: .13em; text-transform: uppercase; }
    .text[data-variant="heading"] { font-weight: 760; line-height: 1.15; text-wrap: balance; letter-spacing: -.04em; }
    h1[data-variant="heading"] { font-size: 2.75em; }
    h2[data-variant="heading"] { font-size: 2.1em; }
    h3[data-variant="heading"] { font-size: 1.65em; }
    h4[data-variant="heading"] { font-size: 1.35em; }
    h5[data-variant="heading"] { font-size: 1.12em; }
    h6[data-variant="heading"] { font-size: 1em; letter-spacing: -.02em; }
    .editorial-mark { display: none; pointer-events: none; }
    [data-variant="heading"] .editorial-mark { display: block; inline-size: 1.3em; max-inline-size: 100%; block-size: 3px; margin-block-start: .32em; border-inline-start: .3em solid var(--_ink); border-radius: 0 1px 2px 0; background: var(--_accent); }
    [data-variant="overline"] .editorial-mark { display: inline-block; vertical-align: .22em; inline-size: min(22px, 35%); block-size: 2px; margin-inline-start: min(10px, 5%); background: var(--_ink); box-shadow: 0 3px 0 var(--_accent); }
    ::slotted(strong), ::slotted(b) { font-weight: 750; }
    ::slotted(mark) { padding-inline: .14em; border-radius: 2px 4px 1px 2px; background: var(--_accent); color: var(--_on-accent); box-decoration-break: clone; -webkit-box-decoration-break: clone; }
    ::slotted(code) { padding: .08em .25em; border-block-end: 1px solid var(--_line); background: color-mix(in srgb, var(--_ink) 4%, var(--_paper)); font-family: var(--koma-font-mono, ui-monospace, monospace); font-size: .88em; }
  `;
  protected override render(): string { return '<p class="text" part="text"><slot></slot><span class="editorial-mark" aria-hidden="true"></span></p>'; }
  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    const level = this.getAttribute('level') || '';
    const heading = /^[1-6]$/.test(level);
    const requested = this.getAttribute('variant');
    const variant = requested && ['body', 'lead', 'caption', 'overline', 'heading'].includes(requested)
      ? requested : heading ? 'heading' : 'body';
    const tag = heading ? `h${level}` : variant === 'heading' ? 'h2' : 'p';
    let text = this.query('.text');
    if (text.localName !== tag) {
      const replacement = document.createElement(tag);
      replacement.className = 'text';
      replacement.setAttribute('part', 'text');
      // Only the semantic wrapper changes. The slot and every consumer node survive.
      replacement.append(...text.childNodes);
      text.replaceWith(replacement);
      text = replacement;
    }
    text.dataset.variant = variant;
    const size = this.getAttribute('size');
    const composition = `${tag}:${variant}:${size === 'sm' || size === 'lg' ? size : ''}`;
    if (this.composition !== undefined && this.composition !== composition && !this.disabled && !this.hidden && !document.hidden && (variant === 'heading' || variant === 'overline')) {
      const rtl = getComputedStyle(this).direction === 'rtl';
      animateMotion(this, this.query('.editorial-mark'), richMotion(this) ? [
        { clipPath: rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', opacity: .5 },
        { clipPath: 'inset(0 0 0 0)', opacity: 1 },
      ] : [{ opacity: .55 }, { opacity: 1 }], { duration: richMotion(this) ? 220 : 110, easing: 'ease-out' });
    }
    this.composition = composition;
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    this.composition = undefined;
    super.disconnectedCallback();
  }
}

define('koma-typography', KomaTypography);
