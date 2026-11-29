import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

const inputTypes: Record<string, true> = { text: true, email: true, password: true, search: true, url: true, tel: true };

export class KomaInput extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'type', 'placeholder', 'minlength', 'maxlength', 'pattern', 'readonly', 'autocomplete', 'inputmode'];
  private currentValue?: string;
  private touched = false;
  protected override styles = `
    :host { width: 280px; }
    label { display: grid; gap: 8px; }
    .caption { font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .field { display: flex; align-items: center; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: border-color .15s, box-shadow .15s; }
    .field:hover { border-color: var(--_muted); }
    .field:focus-within { border-color: var(--_ink); }
    input { width: 100%; min-width: 0; min-height: var(--_height); padding: 10px 13px; border: 0; border-radius: inherit; outline: none; background: transparent; }
    input:focus-visible { outline: none; }
    .field:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; }
    input::placeholder { color: var(--_muted); opacity: 1; }
    label:has(input:disabled) { opacity: .55; cursor: not-allowed; }
    :host([disabled]) label { opacity: 1; }
    .field[data-invalid] { border-color: var(--_danger); }
    .field[data-invalid]:has(input:focus-visible) { outline-color: var(--_danger); }
    .message { color: var(--_muted); font-size: 12px; line-height: 1.6; }
    .message[data-invalid] { color: var(--_danger); }
  `;

  get value(): string { return this.currentValue ?? this.getAttribute('value') ?? ''; }
  set value(value: string) {
    this.currentValue = String(value);
    if (this.mounted) this.sync();
  }

  override attributeChangedCallback(name?: string): void {
    if (name === 'value') this.currentValue = this.getAttribute('value') ?? '';
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<label part="label"><span class="caption"></span><span class="field" part="field"><input part="control" aria-describedby="message"></span><span id="message" class="message" part="message" aria-live="polite" hidden></span></label>';
  }

  protected override bind(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentValue = input.value;
      this.sync();
      this.emit(type, { value: this.value });
      if (type === 'change' && input.validity.valid) feedback(this, 'spark', this.query('.field'));
    });
    this.listen(input, 'blur', () => { this.touched = true; this.sync(); });
    this.listen(this, 'invalid', () => { this.touched = true; this.sync(); });
    this.listen(input, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (key.key !== 'Enter' || key.isComposing || this.disabled) return;
      // Shadow inputs have no outer form owner. Defer until consumers can cancel the key.
      setTimeout(() => {
        const form = this.form;
        if (!key.defaultPrevented && this.isConnected && !this.disabled && form) HTMLFormElement.prototype.requestSubmit.call(form);
      }, 0);
    });
  }

  protected sync(): void {
    const input = this.query<HTMLInputElement>('input');
    const type = this.getAttribute('type') || 'text';
    input.type = inputTypes[type] === true ? type : 'text';
    for (const name of ['placeholder', 'minlength', 'maxlength', 'pattern', 'autocomplete', 'inputmode']) {
      const value = this.getAttribute(name);
      if (value === null) input.removeAttribute(name);
      else input.setAttribute(name, value);
    }
    input.disabled = this.disabled;
    input.required = this.required;
    input.readOnly = this.hasAttribute('readonly');
    if (input.value !== this.value) input.value = this.value;
    this.currentValue = input.value;
    this.label(input, '文本输入');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '文本输入';
    const error = this.getAttribute('error');
    input.setCustomValidity(error === null ? '' : error || '请检查此字段。');
    const invalid = input.willValidate && (error !== null || (this.touched && !input.validity.valid));
    input.setAttribute('aria-invalid', String(invalid));
    this.query('.field').toggleAttribute('data-invalid', invalid);
    const message = this.query('.message');
    message.textContent = invalid ? `! ${input.validationMessage}` : this.getAttribute('helper') || '';
    message.hidden = !message.textContent;
    message.toggleAttribute('data-invalid', invalid);
    this.formValue(this.value, this.value);
    this.validate(input.willValidate ? input.validity : {}, input.willValidate ? input.validationMessage : '', input);
  }

  formResetCallback(): void {
    this.touched = false;
    this.currentValue = this.getAttribute('value') ?? '';
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }
}

define('koma-input', KomaInput);
