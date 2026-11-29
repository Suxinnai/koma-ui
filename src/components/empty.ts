import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

/** A quiet no-data message. Optional actions remain the consumer's native DOM. */
export class KomaEmpty extends KomaElement {
  static observedAttributes = ['heading', 'description', 'label', 'size', 'motion', 'hidden'];
  private policyObserver?: MutationObserver;
  private visibilityObserver?: IntersectionObserver;
  private inView = false;
  private appearancePending = true;
  protected override styles = `
    :host { display: block; }
    .empty { display: flex; flex-direction: column; align-items: center; min-inline-size: 0; max-inline-size: 100%; padding: var(--koma-space-6, 32px) var(--koma-space-4, 16px); text-align: center; }
    .illustration { display: block; flex: none; inline-size: 112px; max-inline-size: 100%; block-size: auto; aspect-ratio: 112 / 88; margin-block-end: 17px; overflow: visible; color: var(--_ink); }
    .back { fill: color-mix(in srgb, var(--_muted) 4%, var(--_paper)); stroke: color-mix(in srgb, var(--_ink) 38%, var(--_line)); stroke-width: 1; stroke-linejoin: round; }
    .sheet { fill: var(--_paper); stroke: currentColor; stroke-width: 1.3; stroke-linejoin: round; }
    .fold { fill: color-mix(in srgb, var(--_muted) 7%, var(--_paper)); stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; }
    .rule { fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: square; }
    .perforation { stroke-dasharray: 2 3; opacity: .3; }
    .tab { fill: var(--_accent); stroke: var(--_on-accent); stroke-width: 1; stroke-linejoin: round; }
    .tab-ink { fill: none; stroke: var(--_on-accent); stroke-width: 1; }
    .blank { fill: none; stroke: currentColor; stroke-width: 1.3; stroke-dasharray: 1; }
    h2 { margin: 0; max-inline-size: 36ch; color: var(--_ink); font: inherit; font-size: 16px; font-weight: 650; letter-spacing: -.02em; overflow-wrap: anywhere; }
    p { max-inline-size: 43ch; margin: 7px 0 0; color: color-mix(in srgb, var(--_muted) 85%, var(--_ink)); font-size: var(--_font); overflow-wrap: anywhere; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--koma-space-3, 12px); max-inline-size: 100%; margin-block-start: 19px; }
    ::slotted(*) { max-inline-size: 100%; overflow-wrap: anywhere; }
    ::slotted(button) { appearance: none; min-block-size: 36px; padding: 7px 13px; border: 1px solid var(--_ink); border-radius: 3px 8px 3px 3px; background: var(--_accent); color: var(--_on-accent); box-shadow: 2px 2px 0 var(--_ink); font: inherit; font-weight: 650; cursor: pointer; }
    ::slotted(button:hover:not(:disabled)) { box-shadow: 3px 3px 0 var(--_ink); }
    ::slotted(button:disabled) { opacity: .5; box-shadow: none; cursor: not-allowed; }
    ::slotted(a) { padding-block: 5px; color: var(--_ink); font: inherit; font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
    ::slotted(button:focus-visible), ::slotted(a:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 4px; }
    :host([size="sm"]) .empty { padding-block: 20px; }
    :host([size="sm"]) .illustration { inline-size: 84px; margin-block-end: 12px; }
    :host([size="sm"]) h2 { font-size: 14px; }
    :host([size="lg"]) .empty { padding-block: 40px; }
    :host([size="lg"]) .illustration { inline-size: 132px; }
    :host([size="lg"]) h2 { font-size: 20px; }
  `;

  protected override render(): string {
    return '<section class="empty" part="empty" aria-labelledby="heading" aria-describedby="description"><svg class="illustration" part="illustration" viewBox="0 0 112 88" aria-hidden="true" focusable="false"><path class="back" d="m19 24 54-5 5 56-54 5z"/><path class="rule perforation" d="m25 31 4 42"/><g class="paper"><path class="sheet" d="M34 7h38l14 14v51H34z"/><path class="fold" d="M72 7v14h14"/><path class="rule perforation" d="M40 26v39"/><path class="blank" pathLength="1" d="M47 36h26m-26 8h19"/><path class="rule" opacity=".32" d="M47 60h11m5 0h10"/></g><path class="tab" d="m14 17 26-4 2 13-26 4z"/><path class="tab-ink" d="m21 19 1 6m3-7 1 6m3-7 1 6"/><path class="rule" opacity=".38" d="M13 72v7h7m70-43h7v7m-9 24 6-6m-4 10 6-6M44 80h35"/></svg><h2 id="heading" part="heading"></h2><p id="description" part="description"></p><div class="actions" part="actions" hidden><slot></slot></div></section>';
  }

  protected override bind(): void {
    this.listen(this.query('slot'), 'slotchange', () => this.sync());
    this.listen(document, 'koma:motionchange', () => { cancelMotion(this.root); this.syncVisibility(); });
    this.listen(document, 'visibilitychange', () => this.syncVisibility());
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => { cancelMotion(this.root); this.syncVisibility(); });
    this.policyObserver.observe(this, { attributes: true, attributeFilter: ['data-koma-motion', 'class', 'style'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden', 'class', 'style', 'open'] });
    }
    this.visibilityObserver?.disconnect();
    this.inView = false;
    this.visibilityObserver = new IntersectionObserver(entries => {
      this.inView = entries.some(entry => entry.isIntersecting);
      this.syncVisibility();
    });
    this.visibilityObserver.observe(this);
  }

  protected override sync(): void {
    cancelMotion(this.root);
    const section = this.query('.empty');
    this.query('#heading').textContent = this.getAttribute('heading')?.trim() || 'No items yet';
    const description = this.getAttribute('description') ?? 'Items will appear here when they are available.';
    const paragraph = this.query('#description');
    paragraph.textContent = description;
    paragraph.hidden = !description.trim();
    if (description.trim()) section.setAttribute('aria-describedby', 'description');
    else section.removeAttribute('aria-describedby');
    const label = this.getAttribute('label')?.trim();
    if (label) {
      section.setAttribute('aria-label', label);
      section.removeAttribute('aria-labelledby');
    } else {
      section.removeAttribute('aria-label');
      section.setAttribute('aria-labelledby', 'heading');
    }
    const nodes = this.query<HTMLSlotElement>('slot').assignedNodes({ flatten: true });
    this.query('.actions').hidden = !nodes.some(node => node.nodeType === Node.ELEMENT_NODE || Boolean(node.textContent?.trim()));
    this.syncVisibility();
  }

  private syncVisibility(): void {
    const rendered = this.isConnected && !this.closest('[hidden]') && this.getClientRects().length > 0 && getComputedStyle(this).visibility === 'visible';
    if (!rendered) {
      this.appearancePending = true;
      cancelMotion(this.root);
      return;
    }
    if (!this.inView || document.hidden) {
      cancelMotion(this.root);
      return;
    }
    if (!this.appearancePending) return;
    this.appearancePending = false;
    if (!motionEnabled(this)) return;
    const full = richMotion(this) && !this.closest('[data-koma-motion="subtle"]');
    animateMotion(this, this.query('.illustration'), full ? [
      { transform: 'translateY(4px)', opacity: .4 },
      { transform: 'none', opacity: 1 },
    ] : [
      { opacity: .55 },
      { opacity: 1 },
    ], { duration: full ? 320 : 150, easing: 'cubic-bezier(.2,.65,.2,1)' });
    if (full) animateMotion(this, this.query('.blank'), [
      { strokeDashoffset: '1', opacity: .2 },
      { strokeDashoffset: '0', opacity: 1 },
    ], { duration: 250, easing: 'ease-out' });
  }

  override disconnectedCallback(): void {
    this.policyObserver?.disconnect();
    this.visibilityObserver?.disconnect();
    this.appearancePending = true;
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}

define('koma-empty', KomaEmpty);
