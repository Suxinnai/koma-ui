import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { feedback } from '../core/motion.js';

export class KomaTextarea extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'placeholder', 'rows', 'minlength', 'maxlength', 'readonly', 'counter'];

  private currentValue?: string;

  protected override styles = `
    :host { width: 340px; }
    .caption { display: block; margin-bottom: 8px; font-size: .92em; font-weight: 650; overflow-wrap: anywhere; }
    .field { display: flex; min-width: 0; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: box-shadow 140ms, border-color 140ms; }
    textarea { display: block; width: 100%; min-width: 0; min-height: var(--_height); padding: 12px 14px; border: 0; border-radius: inherit; background: transparent; color: var(--_ink); font: inherit; line-height: 1.65; resize: vertical; }
    textarea::placeholder { color: var(--_muted); opacity: 1; }
    textarea:focus { outline: none; }
    .field:has(textarea:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; border-color: var(--_ink); }
    .field:has(textarea:not(:disabled)):not(:focus-within):hover { border-color: var(--_muted); }
    .field:has(textarea[aria-invalid="true"]) { border-color: var(--_danger); }
    .field:has(textarea[aria-invalid="true"]:focus-visible) { outline-color: var(--_danger); }
    .field:has(textarea:disabled) { opacity: .5; }
    :host([disabled]) .field { opacity: 1; }
    textarea:disabled { cursor: not-allowed; resize: none; }
    textarea:read-only { background: color-mix(in srgb, var(--_line) 18%, transparent); }
    .meta { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    .helper, .counter, .error { margin: 7px 0 0; font-size: .85em; line-height: 1.5; }
    .helper { min-width: 0; color: var(--_muted); overflow-wrap: anywhere; }
    .counter { margin-inline-start: auto; flex: 0 0 auto; color: var(--_muted); font-variant-numeric: tabular-nums; }
    .counter[data-exceeded] { color: var(--_danger); }
    .error { color: var(--_danger); overflow-wrap: anywhere; }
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
    if (name === 'value' && oldValue !== newValue) this.currentValue = this.getAttribute('value') ?? '';
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><textarea id="control" rows="4" part="control"></textarea></div><div class="meta"><p id="helper" class="helper" part="helper" hidden></p><span id="counter" class="counter" part="counter" hidden></span></div><p id="error" class="error" part="error" role="alert" hidden></p>';
  }

  protected override bind(): void {
    const control = this.query<HTMLTextAreaElement>('textarea');
    for (const type of ['input', 'change']) {
      this.listen(control, type, (event) => {
        event.stopPropagation();
        if (this.disabled || control.readOnly) return;
        this.currentValue = control.value;
        this.sync();
        this.emit(type, { value: control.value });
        if (type === 'change') feedback(this, 'sweep', this.query('.field'));
      });
    }
  }

  protected sync(): void {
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
    this.label(control, '多行文本');
    this.query('.caption').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '多行文本';

    const helper = this.getAttribute('helper') || '';
    const error = this.getAttribute('error') || '';
    const helperElement = this.query('#helper');
    const errorElement = this.query('#error');
    if (helperElement.textContent !== helper) helperElement.textContent = helper;
    if (errorElement.textContent !== error) errorElement.textContent = error;
    helperElement.hidden = !helper;
    errorElement.hidden = !error;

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
