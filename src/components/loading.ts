import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, motionRate, richMotion } from '../core/motion.js';

/** Indeterminate busy status. The consumer owns when the operation begins and ends. */
export class KomaLoading extends KomaElement {
  static observedAttributes = ['label', 'aria-label', 'inline', 'size', 'motion', 'hidden'];
  private policyObserver?: MutationObserver;
  private visibilityObserver?: IntersectionObserver;
  private inView = true;
  private activeMotion?: 'full' | 'subtle';
  private activeRate?: number;
  protected override styles = `
    :host { display: block; }
    :host([inline]) { display: inline-block; }
    .layout { display: flex; flex-direction: column; align-items: center; gap: var(--koma-space-3, 12px); max-inline-size: 100%; padding: var(--koma-space-4, 16px); }
    .status { display: inline-flex; align-items: center; gap: 11px; max-inline-size: 100%; min-inline-size: 0; color: var(--_ink); }
    .label { min-inline-size: 0; overflow-wrap: anywhere; font-weight: 550; }
    .mark { display: block; flex: 0 0 auto; inline-size: 32px; block-size: 28px; overflow: visible; color: var(--_ink); }
    .back { fill: var(--_accent); stroke: var(--_on-accent); stroke-width: 1; stroke-linejoin: round; }
    .paper { fill: var(--_paper); stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; }
    .fold, .rule { fill: none; stroke: currentColor; stroke-width: 1; }
    .rule { opacity: .26; }
    .impression { fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: square; stroke-dasharray: 1; }
    :host([inline]) .layout { display: inline-flex; flex-direction: row; flex-wrap: wrap; padding: 0; }
    :host([size="sm"]) .mark { inline-size: 26px; block-size: 23px; }
    :host([size="lg"]) .mark { inline-size: 40px; block-size: 35px; }
    ::slotted(*) { max-inline-size: 100%; overflow-wrap: anywhere; }
  `;

  protected override render(): string {
    return '<div class="layout" part="layout"><div class="status" part="status" role="status" aria-live="polite" aria-atomic="true"><svg class="mark" part="indicator" viewBox="0 0 32 28" fill="none" aria-hidden="true" focusable="false"><path class="back" d="m8 4 21 2-2 20-21-2z"/><path class="paper" d="M3 2h18l5 5v16H3z"/><path class="fold" d="M21 2v5h5"/><path class="rule" d="M7 18h15M7 20h10"/><g class="ink"><path class="impression" pathLength="1" d="m8 13 2-5"/><path class="impression" pathLength="1" d="m13 14 2-6"/><path class="impression" pathLength="1" d="m18 14 2-4"/></g></svg><span class="label" part="label"></span></div><slot></slot></div>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => this.syncMotion());
    this.listen(document, 'visibilitychange', () => this.syncMotion());
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => this.syncMotion());
    this.policyObserver.observe(this, { attributes: true, attributeFilter: ['data-koma-motion', 'class', 'style'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden', 'class', 'style', 'open'] });
    }
    this.visibilityObserver?.disconnect();
    this.inView = true;
    this.visibilityObserver = new IntersectionObserver(entries => {
      this.inView = entries.some(entry => entry.isIntersecting);
      this.syncMotion();
    });
    this.visibilityObserver.observe(this);
  }

  protected override sync(): void {
    const label = this.getAttribute('label')?.trim() || 'Loading';
    this.query('.label').textContent = label;
    this.query('.status').setAttribute('aria-label', this.getAttribute('aria-label')?.trim() || label);
    this.syncMotion();
  }

  private syncMotion(): void {
    const visible = this.isConnected && !document.hidden && this.inView && !this.closest('[hidden]') && this.getClientRects().length > 0 && getComputedStyle(this).visibility === 'visible';
    const policy = visible && motionEnabled(this) ? richMotion(this) && !this.closest('[data-koma-motion="subtle"]') ? 'full' : 'subtle' : undefined;
    const rate = policy ? motionRate(this) : undefined;
    this.toggleAttribute('data-koma-still', !policy);
    if (policy === this.activeMotion && rate === this.activeRate) return;
    cancelMotion(this.root);
    this.activeMotion = policy;
    this.activeRate = rate;
    if (policy === 'full') {
      // Each short nib impression is made, held, then lifted. Nothing accumulates.
      for (const [index, impression] of Array.from(this.root.querySelectorAll('.impression')).entries()) {
        animateMotion(this, impression, [
          { strokeDashoffset: '1', opacity: .3 },
          { strokeDashoffset: '0', opacity: 1, offset: .25 },
          { strokeDashoffset: '0', opacity: 1, offset: .65 },
          { strokeDashoffset: '-1', opacity: .3 },
        ], { duration: 1500, delay: index * 180, iterations: Infinity, fill: 'backwards', easing: 'cubic-bezier(.4,0,.2,1)' });
      }
    } else if (policy === 'subtle') {
      animateMotion(this, this.query('.ink'), [
        { opacity: 1 },
        { opacity: .35 },
        { opacity: 1 },
      ], { duration: 2100, iterations: Infinity, easing: 'ease-in-out' });
    }
  }

  override disconnectedCallback(): void {
    this.policyObserver?.disconnect();
    this.visibilityObserver?.disconnect();
    cancelMotion(this.root);
    this.activeMotion = undefined;
    super.disconnectedCallback();
    this.activeRate = undefined;
  }
}

define('koma-loading', KomaLoading);
