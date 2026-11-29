import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

export class KomaCheckbox extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'checked'];
  private currentChecked?: boolean;
  private currentValue?: string;
  protected override styles = `
    label { display: inline-flex; align-items: center; gap: 10px; min-height: var(--_height); cursor: pointer; }
    .box { position: relative; display: inline-flex; width: 24px; height: 24px; flex: 0 0 24px; }
    input { position: absolute; inset: 0; margin: 0; width: 100%; height: 100%; opacity: 0; cursor: inherit; }
    .mark { width: 100%; border: 1.5px solid var(--_ink); border-radius: 5px; background: var(--_paper); box-shadow: 2px 2px 0 var(--_ink); pointer-events: none; }
    .mark::after { content: ''; position: absolute; left: 8px; top: 4px; width: 7px; height: 12px; border: solid var(--_on-accent); border-width: 0 2px 2px 0; transform: rotate(45deg); opacity: 0; }
    input:checked + .mark { background: var(--_accent); }
    input:checked + .mark::after { opacity: 1; }
    input:focus-visible + .mark { outline: 2px solid var(--_ink); outline-offset: 3px; }
    label:has(input:disabled) { cursor: not-allowed; opacity: .55; }
    :host([disabled]) label { opacity: 1; }
    .text { min-width: 0; overflow-wrap: anywhere; }
  `;

  get checked(): boolean { return this.currentChecked ?? this.hasAttribute('checked'); }
  set checked(value: boolean) { this.currentChecked = Boolean(value); if (this.mounted) this.sync(); }
  get value(): string { return this.currentValue ?? this.getAttribute('value') ?? 'on'; }
  set value(value: string) { this.currentValue = String(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'checked') this.currentChecked = this.hasAttribute('checked');
    if (name === 'value') this.currentValue = this.getAttribute('value') ?? 'on';
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<label part="label"><span class="box"><input part="control" type="checkbox"><span class="mark" part="mark"></span></span><span class="text" part="text"><slot><span class="fallback"></span></slot></span></label>';
  }

  protected override bind(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentChecked = input.checked;
      this.sync();
      this.emit(type, { checked: this.checked, value: this.value });
      if (type === 'change') feedback(this, 'pop', this.query('.box'));
    });
  }

  protected sync(): void {
    const input = this.query<HTMLInputElement>('input');
    input.checked = this.checked;
    input.value = this.value;
    input.disabled = this.disabled;
    input.required = this.required;
    const label = this.getAttribute('aria-label') || this.getAttribute('label');
    if (label) input.setAttribute('aria-label', label);
    else input.removeAttribute('aria-label');
    this.query('.fallback').textContent = label || '复选框';
    this.formValue(this.checked ? this.value : null, this.checked ? 'checked' : 'unchecked');
    this.validate(input.validity, input.validationMessage, input);
  }

  formResetCallback(): void {
    this.currentChecked = this.hasAttribute('checked');
    this.currentValue = this.getAttribute('value') ?? 'on';
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.checked = state === 'checked';
  }
}

define('koma-checkbox', KomaCheckbox);
