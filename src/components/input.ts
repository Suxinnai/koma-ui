import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

const inputTypes: Record<string, true> = { text: true, email: true, password: true, search: true, url: true, tel: true };

export class KomaInput extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'type', 'placeholder', 'minlength', 'maxlength', 'pattern', 'readonly', 'autocomplete', 'inputmode', 'motion'];
  private currentValue?: string;
  private touched = false;
  private supportMotion = false;
  protected override styles = `
    :host { width: 280px; }
    label { display: grid; gap: 8px; }
    .caption { font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .field { position: relative; display: flex; align-items: center; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: border-color calc(140ms / var(--koma-motion-rate, 1)), box-shadow calc(140ms / var(--koma-motion-rate, 1)); }
    .field:has(input:not(:disabled)):hover { border-color: var(--_muted); }
    .field:focus-within { border-color: var(--_ink); box-shadow: 0 2px 0 color-mix(in srgb, var(--_ink) 12%, transparent); }
    .rule { position: absolute; inset-inline: 12px; bottom: -1.5px; height: 2px; border-radius: 2px; background: var(--_ink); opacity: 0; transform: scaleX(.1); transform-origin: 0 50%; pointer-events: none; }
    .field:focus-within .rule { opacity: 1; transform: none; }
    .field::before { content: ''; position: absolute; inset-inline-end: 8px; top: -1.5px; width: 9px; height: 5px; border-block-start: 1.5px solid var(--_ink); border-inline-end: 1.5px solid var(--_ink); border-start-end-radius: 3px; opacity: .28; pointer-events: none; }
    input { width: 100%; min-width: 0; min-height: var(--_height); padding: 10px 13px; border: 0; border-radius: inherit; outline: none; background: transparent; }
    input:focus-visible { outline: none; }
    .field:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; }
    input::placeholder { color: var(--_muted); opacity: 1; }
    label:has(input:disabled) { opacity: .58; cursor: not-allowed; }
    label:has(input:disabled) .field { border-style: dashed; box-shadow: none; }
    :host([disabled]) label { opacity: 1; }
    input:read-only { color: color-mix(in srgb, var(--_ink) 70%, var(--_muted)); }
    .field[data-invalid] { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 3%, var(--_paper)); }
    .field[data-invalid] .rule { background: var(--_danger); }
    .field[data-invalid]:has(input:focus-visible) { outline-color: var(--_danger); }
    .message { color: color-mix(in srgb, var(--_ink) 65%, var(--_muted)); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
    .message[data-invalid] { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; }
  `;

  get value(): string { return this.currentValue ?? this.getAttribute('value') ?? ''; }
  set value(value: string) {
    this.currentValue = String(value);
    if (this.mounted) this.sync();
  }

  override attributeChangedCallback(name?: string): void {
    this.supportMotion = this.mounted && (name === 'helper' || name === 'error');
    if (name === 'value') this.currentValue = this.getAttribute('value') ?? '';
    super.attributeChangedCallback();
    this.supportMotion = false;
  }

  protected render(): string {
    return '<label part="label"><span class="caption"></span><span class="field" part="field"><input part="control" aria-describedby="message"><span class="rule" aria-hidden="true"></span></span><span id="message" class="message" part="message" aria-live="polite" hidden></span></label>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentValue = input.value;
      this.sync();
      this.emit(type, { value: this.value });
    });
    this.listen(input, 'focus', () => {
      if (this.disabled) return;
      animateMotion(this, this.query('.rule'), [
        { opacity: .25, transform: richMotion(this) ? 'scaleX(.08)' : 'scaleX(.85)' },
        { opacity: 1, transform: 'none' },
      ], { duration: richMotion(this) ? 230 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    this.listen(input, 'blur', () => {
      this.touched = true;
      this.supportMotion = true;
      this.sync();
      this.supportMotion = false;
      if (!this.disabled) animateMotion(this, this.query('.rule'), [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scaleX(.85)' },
      ], { duration: 110, easing: 'ease-out' });
    });
    this.listen(this, 'invalid', () => {
      this.touched = true;
      this.supportMotion = true;
      this.sync();
      this.supportMotion = false;
    });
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

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

  protected sync(): void {
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    const input = this.query<HTMLInputElement>('input');
    const type = this.getAttribute('type') || 'text';
    const nativeType = inputTypes[type] === true ? type : 'text';
    if (input.type !== nativeType) input.type = nativeType;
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
    this.applyAriaLabel(input, '文本输入');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '文本输入';
    const error = this.getAttribute('error');
    input.setCustomValidity(error === null ? '' : error || '请检查此字段。');
    const invalid = input.willValidate && (error !== null || (this.touched && !input.validity.valid));
    input.setAttribute('aria-invalid', String(invalid));
    this.query('.field').toggleAttribute('data-invalid', invalid);
    const message = this.query('.message');
    const previousMessage = message.textContent;
    const wasHidden = message.hidden;
    const text = invalid ? `! ${input.validationMessage}` : this.getAttribute('helper') || '';
    if (previousMessage !== text) message.textContent = text;
    message.hidden = !message.textContent;
    message.toggleAttribute('data-invalid', invalid);
    if (this.supportMotion && !this.disabled && !message.hidden && (wasHidden || previousMessage !== message.textContent)) animateMotion(this, message, [
      { opacity: .25, transform: richMotion(this) ? 'translateY(-2px)' : 'none' },
      { opacity: 1, transform: 'none' },
    ], { duration: 160, easing: 'ease-out' });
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
