import { KomaElement, define } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export class KomaLink extends KomaElement {
  static observedAttributes = ['href', 'target', 'rel', 'download', 'disabled', 'tabindex', 'aria-label', 'aria-current', 'size', 'motion', 'hidden'];
  private enabledTabIndex: string | null | undefined;
  protected override styles = `
    :host { display: inline; overflow-wrap: anywhere; }
    a { color: inherit; font: inherit; font-weight: 650; text-decoration-line: underline; text-decoration-color: var(--_ink); text-decoration-thickness: 1.5px; text-underline-offset: .23em; text-decoration-skip-ink: auto; overflow-wrap: anywhere; border-radius: 1px 3px 2px 1px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
    a[href] { cursor: pointer; }
    a[href]:hover { background: var(--_accent); color: var(--_on-accent); text-decoration-color: currentColor; text-decoration-thickness: 2px; }
    a[href]:active { text-underline-offset: .12em; text-decoration-style: double; }
    a[aria-current]:not([aria-current="false"]) { text-decoration-style: double; }
    a:focus-visible { outline: 2px solid var(--_ink); outline-offset: 4px; background: var(--_accent); color: var(--_on-accent); text-decoration-color: currentColor; }
    a[aria-disabled="true"] { color: var(--_muted); cursor: not-allowed; text-decoration-color: currentColor; text-decoration-style: dotted; }
    @media (forced-colors: active) { a[href] { color: LinkText; } a[aria-disabled="true"] { color: GrayText; } }
  `;
  protected override render(): string { return '<a part="link"><slot></slot></a>'; }
  protected override bind(): void {
    const anchor = this.query<HTMLAnchorElement>('a');
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    this.listen(document, 'visibilitychange', () => { if (document.hidden) cancelMotion(this.root); });
    this.listen(anchor, 'pointerenter', () => this.underline(false));
    this.listen(anchor, 'pointerdown', event => {
      if (event instanceof PointerEvent && event.button === 0 && event.isPrimary) this.underline(true);
    });
    this.listen(anchor, 'keydown', event => {
      if (event instanceof KeyboardEvent && event.key === 'Enter' && !event.repeat) this.underline(true);
    });
    this.listen(anchor, 'pointercancel', () => cancelMotion(this.root));
    this.listen(anchor, 'blur', () => cancelMotion(this.root));
    for (const type of ['click', 'auxclick', 'pointerdown']) this.listen(this, type, event => {
      if (this.disabled) event.preventDefault();
    });
  }
  private underline(pressed: boolean): void {
    cancelMotion(this.root);
    if (this.disabled || this.hidden || document.hidden || !this.hasAttribute('href') || !motionEnabled(this)) return;
    const anchor = this.query<HTMLAnchorElement>('a');
    const style = getComputedStyle(anchor);
    // Only the ink moves. Native activation and the inline text geometry never wait.
    animateMotion(this, anchor, pressed ? [
      { textUnderlineOffset: style.textUnderlineOffset, textDecorationThickness: style.textDecorationThickness },
      { textUnderlineOffset: '.09em', textDecorationThickness: richMotion(this) ? '3px' : '2px', offset: .35 },
      { textUnderlineOffset: style.textUnderlineOffset, textDecorationThickness: style.textDecorationThickness },
    ] : [
      { textUnderlineOffset: '.1em' },
      { textUnderlineOffset: style.textUnderlineOffset },
    ], { duration: pressed ? 210 : 150, easing: 'cubic-bezier(.2,.65,.2,1)' });
  }
  protected override sync(): void {
    cancelMotion(this.root);
    const anchor = this.query<HTMLAnchorElement>('a');
    for (const name of ['target', 'download', 'aria-label', 'aria-current']) {
      const value = this.getAttribute(name);
      if (value === null) anchor.removeAttribute(name);
      else anchor.setAttribute(name, value);
    }
    const rel = new Set((this.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
    if (anchor.target.toLowerCase() === '_blank') {
      // Explicit rel="opener" must not undo the safe default for a new browsing context.
      for (const token of rel) if (token.toLowerCase() === 'opener') rel.delete(token);
      rel.add('noopener');
      rel.add('noreferrer');
    }
    if (rel.size) anchor.rel = [...rel].join(' ');
    else anchor.removeAttribute('rel');
    const href = this.getAttribute('href');
    if (this.disabled) {
      anchor.removeAttribute('href');
      anchor.setAttribute('role', 'link');
      anchor.setAttribute('aria-disabled', 'true');
      const tabIndex = this.getAttribute('tabindex');
      if (this.enabledTabIndex === undefined || tabIndex !== '-1') this.enabledTabIndex = tabIndex;
      if (tabIndex !== '-1') this.setAttribute('tabindex', '-1');
      // An anchor without href or tabindex is not focusable, even by script.
      anchor.blur();
      this.blur();
    } else {
      if (href === null) anchor.removeAttribute('href');
      else anchor.setAttribute('href', href);
      anchor.removeAttribute('role');
      anchor.removeAttribute('aria-disabled');
      if (this.enabledTabIndex !== undefined) {
        const tabIndex = this.enabledTabIndex;
        this.enabledTabIndex = undefined;
        if (tabIndex === null) this.removeAttribute('tabindex');
        else this.setAttribute('tabindex', tabIndex);
      }
    }
  }
  override focus(options?: FocusOptions): void {
    if (!this.disabled) this.root.querySelector<HTMLAnchorElement>('a')?.focus(options);
  }
  override click(): void {
    if (!this.disabled) this.root.querySelector<HTMLAnchorElement>('a')?.click();
  }
  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }
}

define('koma-link', KomaLink);
