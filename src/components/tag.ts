import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

/** A category label. Closing hides the same element; show() restores its content. */
export class KomaTag extends KomaElement {
  static observedAttributes = ['removable', 'disabled', 'label', 'close-label', 'size', 'variant', 'motion', 'hidden'];
  private contentObserver?: MutationObserver;
  private policyObserver?: MutationObserver;
  private pressed = false;
  protected override styles = `
    :host { display: inline-flex; min-inline-size: 0; vertical-align: middle; }
    :host([disabled]) { opacity: 1; }
    .tag { position: relative; display: inline-flex; align-items: center; gap: 7px; max-inline-size: 100%; min-inline-size: 0; min-block-size: 29px; padding: 2px 8px 2px 12px; border: 1px solid var(--_ink); border-radius: 3px 8px 3px 3px; background: var(--_paper); color: var(--_ink); box-shadow: 1px 2px 0 color-mix(in srgb, var(--_ink) 28%, transparent); font-size: 12px; line-height: 1.4; }
    .tag::before { content: ''; position: absolute; inset-block: 5px; inset-inline-start: 5px; border-inline-start: 1px dashed currentColor; opacity: .35; pointer-events: none; }
    .content { min-inline-size: 0; overflow-wrap: anywhere; }
    :host([variant="accent"]) .tag { background: var(--_accent); color: var(--_on-accent); }
    :host([variant="outline"]) .tag { background: transparent; box-shadow: none; }
    :host([size="sm"]) .tag { min-block-size: 25px; padding-inline-end: 6px; font-size: 11px; }
    :host([size="lg"]) .tag { min-block-size: 35px; padding-inline-end: 10px; font-size: 14px; }
    button { appearance: none; display: grid; flex: 0 0 auto; place-items: center; inline-size: 26px; block-size: 24px; margin-inline: 1px -5px; padding: 0; border: 0; border-inline-start: 1px dashed color-mix(in srgb, currentColor 32%, transparent); border-radius: 0 5px 2px 0; background: transparent; color: inherit; cursor: pointer; }
    button:hover:not(:disabled) { background: color-mix(in srgb, currentColor 9%, transparent); }
    button:active:not(:disabled) { background: color-mix(in srgb, currentColor 16%, transparent); }
    button:focus-visible { outline-offset: 2px; }
    button:disabled { opacity: .4; }
    .close-mark { inline-size: 13px; block-size: 13px; overflow: visible; }
    .cut { stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-dasharray: 1; }
    @media (pointer: coarse) { button { inline-size: 32px; block-size: 32px; } }
  `;

  protected override render(): string {
    return '<span class="tag" part="tag"><span class="content" part="content"><slot></slot></span><button part="close" type="button" hidden><svg class="close-mark" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false"><path class="cut" pathLength="1" d="m4 4 6 6m0-6-6 6"/></svg></button></span>';
  }

  protected override bind(): void {
    const button = this.query<HTMLButtonElement>('button');
    this.listen(button, 'pointerdown', event => {
      if (event instanceof PointerEvent && event.button === 0 && event.isPrimary) this.press();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture', 'blur']) this.listen(button, type, () => this.stopMotion());
    this.listen(document, 'pointerup', () => { if (this.pressed) this.stopMotion(); });
    this.listen(window, 'blur', () => this.stopMotion());
    this.listen(button, 'keydown', event => {
      if (event instanceof KeyboardEvent && !event.repeat && (event.key === ' ' || event.key === 'Enter')) this.press();
    });
    this.listen(button, 'keyup', event => {
      if (event instanceof KeyboardEvent && (event.key === ' ' || event.key === 'Enter')) this.stopMotion();
    });
    this.listen(document, 'koma:motionchange', () => this.stopMotion());
    this.policyObserver?.disconnect();
    this.policyObserver = new MutationObserver(() => this.stopMotion());
    this.policyObserver.observe(this, { attributes: true, attributeFilter: ['data-koma-motion', 'class', 'style'] });
    for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.policyObserver.observe(ancestor, { attributes: true, attributeFilter: ['data-koma-motion', 'hidden', 'class', 'style'] });
    }
    this.listen(this.query('button'), 'click', () => this.close());
    this.listen(this.query('slot'), 'slotchange', () => this.sync());
    this.contentObserver?.disconnect();
    this.contentObserver = new MutationObserver(() => this.sync());
    this.contentObserver.observe(this, { childList: true, subtree: true, characterData: true });
  }

  protected override sync(): void {
    this.stopMotion();
    const button = this.query<HTMLButtonElement>('button');
    const slot = this.query<HTMLSlotElement>('slot');
    const content = slot.assignedNodes({ flatten: true }).map(node => node.textContent ?? '').join(' ').replace(/\s+/gu, ' ').trim();
    const label = this.getAttribute('label')?.trim() || content || 'tag';
    button.hidden = !this.removable;
    button.disabled = this.disabled;
    button.setAttribute('aria-label', this.getAttribute('close-label')?.trim() || `Remove ${label}`);
  }

  private stopMotion(): void {
    this.pressed = false;
    cancelMotion(this.root);
  }

  private press(): void {
    this.stopMotion();
    if (this.disabled || this.hidden || !this.removable || !motionEnabled(this)) return;
    this.pressed = true;
    const full = richMotion(this);
    animateMotion(this, this.query('.close-mark'), [
      { transform: 'none' },
      { transform: full ? 'translate(1px, 1px)' : 'translateY(1px)' },
    ], { duration: 100, easing: 'ease-out', fill: 'forwards' });
    if (full) animateMotion(this, this.query('.cut'), [
      { strokeDashoffset: '0' },
      { strokeDashoffset: '.18' },
    ], { duration: 100, easing: 'ease-out', fill: 'forwards' });
  }

  get removable(): boolean { return this.hasAttribute('removable'); }
  set removable(value: boolean) { this.toggleAttribute('removable', Boolean(value)); }

  /** Emits one cancelable close event, then immediately hides unless prevented. */
  close(): boolean {
    this.stopMotion();
    if (this.disabled || this.hidden || !this.removable) return false;
    const accepted = this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true, cancelable: true }));
    if (accepted) this.hidden = true;
    return accepted;
  }

  show(): void { this.stopMotion(); this.hidden = false; }

  override disconnectedCallback(): void {
    this.contentObserver?.disconnect();
    this.policyObserver?.disconnect();
    this.stopMotion();
    super.disconnectedCallback();
  }
}

define('koma-tag', KomaTag);
