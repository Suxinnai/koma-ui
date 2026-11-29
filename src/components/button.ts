import { KomaFormElement, define } from '../core/element.js';
import { feedback } from '../core/motion.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonType = 'button' | 'submit' | 'reset';

export class KomaButton extends KomaFormElement {
  static observedAttributes = ['disabled', 'required', 'name', 'value', 'label', 'aria-label', 'variant', 'type', 'loading', 'size'];

  private doneState = false;
  private completionTimer?: number;
  protected override styles = `
    :host { display: inline-block; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      position: relative; min-height: var(--_height); min-width: var(--_height); padding: 8px 17px;
      border: 1px solid var(--_ink); border-radius: var(--_radius); cursor: pointer;
      background: var(--_accent); color: var(--_on-accent); box-shadow: 3px 3px 0 var(--_ink);
      font-weight: 650; transition: transform .14s ease, box-shadow .14s ease, background .14s ease;
    }
    button:hover:not(:disabled) { transform: translate(-1px, -1px); box-shadow: 4px 4px 0 var(--_ink); }
    button:active:not(:disabled) { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--_ink); }
    button[data-variant="secondary"] { background: var(--_paper); color: var(--_ink); }
    button[data-variant="ghost"] { background: transparent; color: var(--_ink); box-shadow: none; }
    button[data-variant="danger"] { background: var(--_danger); border-color: var(--_danger); color: var(--koma-danger-ink, #fff); }
    button:disabled { box-shadow: none; opacity: .55; }
    button[aria-busy="true"] { cursor: progress; opacity: .8; }
    .spinner { width: 14px; height: 14px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    button[data-done="true"] { background: var(--_ink); color: var(--_paper); }
    .result { font-size: .85em; font-weight: 600; }
    .result:empty { display: none; }
  `;

  protected override render(): string {
    return '<button part="control" type="button"><span class="spinner" aria-hidden="true" hidden></span><slot name="icon"></slot><slot></slot><span class="result" aria-live="polite"></span></button>';
  }

  protected override bind(): void {
    const button = this.query<HTMLButtonElement>('button');
    this.listen(this.query('slot[name="icon"]'), 'slotchange', () => this.sync());
    this.listen(button, 'pointerdown', () => { if (!this.disabled && !this.loading) this.reset(); });
    this.listen(button, 'click', (event) => {
      if (this.disabled || this.loading) {
        event.preventDefault();
        return;
      }
      feedback(this, this.variant === 'primary' ? 'impact' : 'pop', button);
      // Microtasks can run between native listeners; wait for the entire event dispatch.
      setTimeout(() => {
        if (event.defaultPrevented || !this.isConnected || this.disabled || this.loading) return;
        const form = this.form;
        if (!form || this.type === 'button') return;
        // A control named/id="reset" or "requestSubmit" can shadow the form's methods.
        if (this.type === 'submit') HTMLFormElement.prototype.requestSubmit.call(form);
        else HTMLFormElement.prototype.reset.call(form);
      }, 0);
    });
  }

  protected override sync(): void {
    const button = this.query<HTMLButtonElement>('button');
    button.disabled = this.disabled || this.loading;
    button.setAttribute('aria-busy', String(this.loading));
    this.query('.spinner').hidden = !this.loading;
    const icon = this.query<HTMLSlotElement>('slot[name="icon"]');
    icon.hidden = this.loading || icon.assignedNodes().length === 0;
    button.type = 'button';
    button.dataset.variant = this.variant;
    button.dataset.done = String(this.doneState);
    const label = this.getAttribute('aria-label') || this.getAttribute('label');
    if (label) button.setAttribute('aria-label', label);
    else button.removeAttribute('aria-label');
    button.setAttribute('aria-disabled', String(button.disabled));
    this.query('.result').textContent = this.doneState ? '✓ 已完成' : '';
  }

  get variant(): ButtonVariant {
    const value = this.getAttribute('variant');
    return value === 'secondary' || value === 'ghost' || value === 'danger' ? value : 'primary';
  }
  set variant(value: ButtonVariant) { this.setAttribute('variant', value); }

  get type(): ButtonType {
    const value = this.getAttribute('type');
    return value === 'submit' || value === 'reset' ? value : 'button';
  }
  set type(value: ButtonType) { this.setAttribute('type', value); }

  get loading(): boolean { return this.hasAttribute('loading'); }
  set loading(value: boolean) { this.toggleAttribute('loading', Boolean(value)); }

  done(hold = 1800): void {
    clearTimeout(this.completionTimer);
    this.doneState = true;
    if (this.mounted) this.sync();
    if (hold > 0) this.completionTimer = window.setTimeout(() => this.reset(), hold);
  }

  reset(): void {
    clearTimeout(this.completionTimer);
    this.completionTimer = undefined;
    this.doneState = false;
    if (this.mounted) this.sync();
  }

  formResetCallback(): void { this.reset(); }

  override disconnectedCallback(): void {
    clearTimeout(this.completionTimer);
    this.completionTimer = undefined;
    this.doneState = false;
    super.disconnectedCallback();
  }
}

define('koma-button', KomaButton);
