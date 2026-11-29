import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export class KomaTextarea extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'placeholder', 'rows', 'minlength', 'maxlength', 'readonly', 'counter', 'motion'];

  private currentValue?: string;
  private supportMotion = false;

  protected override styles = `
    :host { width: 340px; }
    .caption { display: block; margin-bottom: 8px; font-size: .92em; font-weight: 650; overflow-wrap: anywhere; }
    .field { position: relative; display: flex; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: box-shadow calc(160ms / var(--koma-motion-rate, 1)), border-color calc(140ms / var(--koma-motion-rate, 1)); }
    .field:focus-within { border-color: var(--_ink); box-shadow: 2px 2px 0 color-mix(in srgb, var(--_ink) 12%, transparent); }
    .binding { position: absolute; inset-block: 12px; inset-inline-start: -1.5px; width: 2px; border-radius: 2px; background: var(--_ink); opacity: 0; transform: scaleY(.1); transform-origin: 50% 0; pointer-events: none; }
    .field:focus-within .binding { opacity: 1; transform: none; }
    .field::after { content: ''; position: absolute; top: 6px; inset-inline-end: 7px; width: 6px; height: 8px; border-block-start: 1px solid var(--_ink); border-inline-end: 1px solid var(--_ink); border-start-end-radius: 3px; opacity: .22; pointer-events: none; }
    textarea { display: block; width: 100%; min-width: 0; min-height: var(--_height); padding: 12px 14px; border: 0; border-radius: inherit; background: transparent; color: var(--_ink); font: inherit; line-height: 1.65; resize: vertical; }
    textarea::placeholder { color: var(--_muted); opacity: 1; }
    textarea:focus { outline: none; }
    .field:has(textarea:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; border-color: var(--_ink); }
    .field:has(textarea:not(:disabled)):not(:focus-within):hover { border-color: var(--_muted); }
    .field:has(textarea[aria-invalid="true"]) { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 3%, var(--_paper)); }
    .field:has(textarea[aria-invalid="true"]) .binding { background: var(--_danger); }
    .field:has(textarea[aria-invalid="true"]:focus-visible) { outline-color: var(--_danger); }
    .field:has(textarea:disabled) { opacity: .58; border-style: dashed; box-shadow: none; }
    :host([disabled]) .field { opacity: 1; }
    textarea:disabled { cursor: not-allowed; resize: none; }
    textarea:read-only { background: color-mix(in srgb, var(--_line) 18%, transparent); }
    .meta { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    .helper, .counter, .error { margin: 7px 0 0; font-size: .85em; line-height: 1.5; }
    .helper { min-width: 0; color: color-mix(in srgb, var(--_ink) 65%, var(--_muted)); overflow-wrap: anywhere; }
    .counter { margin-inline-start: auto; flex: 0 0 auto; color: color-mix(in srgb, var(--_ink) 65%, var(--_muted)); font-variant-numeric: tabular-nums; }
    .counter[data-exceeded] { color: var(--_danger); }
    .error { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; overflow-wrap: anywhere; }
  `;

  get value(): string {
    if (this.mounted) return this.query<HTMLTextAreaElement>('textarea').value;
    return this.currentValue ?? this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.currentValue = String(value);
    if (this.mounted) this.sync();
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    this.supportMotion = this.mounted && (name === 'helper' || name === 'error') && oldValue !== newValue;
    if (name === 'value' && oldValue !== newValue) this.currentValue = this.getAttribute('value') ?? '';
    super.attributeChangedCallback(name, oldValue, newValue);
    this.supportMotion = false;
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><textarea id="control" rows="4" part="control"></textarea><span class="binding" aria-hidden="true"></span></div><div class="meta"><p id="helper" class="helper" part="helper" hidden></p><span id="counter" class="counter" part="counter" hidden></span></div><p id="error" class="error" part="error" role="alert" hidden></p>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    const control = this.query<HTMLTextAreaElement>('textarea');
    for (const type of ['input', 'change']) {
      this.listen(control, type, (event) => {
        event.stopPropagation();
        if (this.disabled || control.readOnly) return;
        this.currentValue = control.value;
        this.sync();
        this.emit(type, { value: control.value });
      });
    }
    this.listen(control, 'focus', () => {
      if (this.disabled) return;
      animateMotion(this, this.query('.binding'), [
        { opacity: .2, transform: richMotion(this) ? 'scaleY(.08)' : 'scaleY(.85)' },
        { opacity: 1, transform: 'none' },
      ], { duration: richMotion(this) ? 260 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    this.listen(control, 'blur', () => {
      if (this.disabled) return;
      animateMotion(this, this.query('.binding'), [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scaleY(.9)' },
      ], { duration: 120, easing: 'ease-out' });
    });
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

  protected sync(): void {
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
    const control = this.query<HTMLTextAreaElement>('textarea');
    for (const name of ['placeholder', 'minlength', 'maxlength']) {
      const value = this.getAttribute(name);
      if (value === null) {
        if (control.hasAttribute(name)) control.removeAttribute(name);
      } else if (control.getAttribute(name) !== value) control.setAttribute(name, value);
    }
    const rows = this.getAttribute('rows') ?? '4';
    if (control.getAttribute('rows') !== rows) control.setAttribute('rows', rows);
    control.disabled = this.disabled;
    control.required = this.required;
    control.readOnly = this.hasAttribute('readonly');
    control.name = this.name;
    const value = this.currentValue ?? this.getAttribute('value') ?? '';
    // Avoid assigning the live value during native edits: selection and IME stay native.
    if (control.value !== value) control.value = value;
    this.currentValue = control.value;
    this.applyAriaLabel(control, '多行文本');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '多行文本';

    const helper = this.getAttribute('helper') || '';
    const error = this.getAttribute('error') || '';
    const helperElement = this.query('#helper');
    const errorElement = this.query('#error');
    const helperChanged = helperElement.textContent !== helper || helperElement.hidden;
    const errorChanged = errorElement.textContent !== error || errorElement.hidden;
    if (helperElement.textContent !== helper) helperElement.textContent = helper;
    if (errorElement.textContent !== error) errorElement.textContent = error;
    helperElement.hidden = !helper;
    errorElement.hidden = !error;
    if (this.supportMotion && !this.disabled) {
      for (const message of [helperChanged ? helperElement : null, errorChanged ? errorElement : null]) {
        if (!message || message.hidden) continue;
        animateMotion(this, message, [
          { opacity: .25, transform: richMotion(this) ? 'translateY(-2px)' : 'none' },
          { opacity: 1, transform: 'none' },
        ], { duration: 170, easing: 'ease-out' });
      }
    }

    const counter = this.query('#counter');
    const showCounter = this.hasAttribute('counter');
    counter.hidden = !showCounter;
    if (showCounter) {
      const length = control.value.length;
      const max = control.maxLength;
      const count = max >= 0 ? `${length} / ${max}` : `${length} 字`;
      if (counter.textContent !== count) counter.textContent = count;
      counter.setAttribute('aria-label', max >= 0 ? `已输入 ${length} 个字符，最多 ${max} 个字符` : `已输入 ${length} 个字符`);
      counter.toggleAttribute('data-exceeded', max >= 0 && length > max);
    }
    const descriptions = [helper ? 'helper' : '', error ? 'error' : '', showCounter ? 'counter' : ''].filter(Boolean).join(' ');
    if (descriptions) control.setAttribute('aria-describedby', descriptions);
    else control.removeAttribute('aria-describedby');
    control.setCustomValidity(error);
    const canValidate = control.willValidate;
    control.setAttribute('aria-invalid', String(canValidate && !control.validity.valid));
    this.formValue(control.value, control.value);
    this.validate(canValidate ? control.validity : {}, canValidate ? control.validationMessage : '', control);
  }

  formResetCallback(): void {
    this.currentValue = this.getAttribute('value') ?? '';
    if (this.mounted) this.sync();
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }
}

define('koma-textarea', KomaTextarea);
