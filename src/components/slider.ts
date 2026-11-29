import { define, formAttributes, KomaFormElement, numberAttribute } from '../core/element.js';
import { feedback } from '../core/motion.js';

export class KomaSlider extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'min', 'max', 'step', 'unit'];
  private currentValue?: number;
  protected override styles = `
    :host { width: 280px; }
    .heading { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
    label { min-width: 0; overflow-wrap: anywhere; }
    output { flex-shrink: 0; font-variant-numeric: tabular-nums; font-weight: 750; }
    input { display: block; appearance: none; width: 100%; height: var(--_height); margin: 4px 0 0; background: transparent; cursor: pointer; --fill: 50%; }
    input::-webkit-slider-runnable-track { height: 8px; border: 1px solid var(--_ink); border-radius: 9px; background: linear-gradient(to right, var(--_accent) 0 var(--fill), var(--_line) var(--fill) 100%); }
    input::-moz-range-track { height: 6px; border: 1px solid var(--_ink); border-radius: 9px; background: var(--_line); }
    input::-moz-range-progress { height: 6px; border-radius: 9px; background: var(--_accent); }
    input::-webkit-slider-thumb { appearance: none; height: 24px; width: 24px; margin-top: -9px; border: 1.5px solid var(--_ink); border-radius: 7px; background: var(--_paper); box-shadow: 2px 2px 0 var(--_ink); }
    input::-moz-range-thumb { height: 22px; width: 22px; border: 1.5px solid var(--_ink); border-radius: 7px; background: var(--_paper); box-shadow: 2px 2px 0 var(--_ink); }
    .field:has(input:disabled) { opacity: .55; }
    :host([disabled]) .field { opacity: 1; }
  `;

  get value(): number {
    const min = numberAttribute(this, 'min', 0);
    const max = Math.max(min, numberAttribute(this, 'max', 100));
    const value = this.currentValue ?? numberAttribute(this, 'value', min + (max - min) / 2);
    let result = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min + (max - min) / 2));
    if (this.getAttribute('step') !== 'any') {
      const suppliedStep = numberAttribute(this, 'step', 1);
      const step = suppliedStep > 0 ? suppliedStep : 1;
      const base = this.hasAttribute('min') ? min : numberAttribute(this, 'value', 0);
      const lower = Math.ceil((min - base) / step);
      const upper = Math.floor((max - base) / step);
      if (lower <= upper) result = base + Math.min(upper, Math.max(lower, Math.round((result - base) / step))) * step;
    }
    return Number(result.toPrecision(15));
  }
  set value(value: number) { this.currentValue = Number(value); if (this.mounted) this.sync(); }

  override attributeChangedCallback(name?: string): void {
    if (name === 'value') this.currentValue = undefined;
    super.attributeChangedCallback();
  }

  protected render(): string {
    return '<div class="field" part="field"><div class="heading"><label for="range" part="label"></label><output for="range" part="value"></output></div><input id="range" part="control" type="range"></div>';
  }

  protected override bind(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentValue = input.valueAsNumber;
      this.sync();
      this.emit(type, { value: this.value });
      if (type === 'change') feedback(this, 'sweep', this.query('.field'));
    });
  }

  protected sync(): void {
    const input = this.query<HTMLInputElement>('input');
    for (const name of ['min', 'max', 'step']) {
      const value = this.getAttribute(name);
      if (value === null) input.removeAttribute(name);
      else input.setAttribute(name, value);
    }
    // The native value attribute also determines the step base, but never the live value.
    const defaultValue = this.getAttribute('value');
    if (defaultValue === null) input.removeAttribute('value');
    else input.setAttribute('value', defaultValue);
    input.value = String(this.value);
    this.currentValue = input.valueAsNumber;
    input.disabled = this.disabled;
    this.label(input, '数值');
    const unit = this.getAttribute('unit') || '';
    const formatted = `${input.value}${unit}`;
    input.setAttribute('aria-valuetext', formatted);
    this.query('label').textContent = this.getAttribute('label') || this.getAttribute('aria-label') || '数值';
    this.query('output').textContent = formatted;
    const min = numberAttribute(this, 'min', 0);
    const max = Math.max(min, numberAttribute(this, 'max', 100));
    input.style.setProperty('--fill', `${max === min ? 0 : (input.valueAsNumber - min) / (max - min) * 100}%`);
    this.formValue(input.value, input.value);
    this.validate(input.validity, input.validationMessage, input);
  }

  formResetCallback(): void { this.currentValue = undefined; if (this.mounted) this.sync(); }
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = Number(state);
  }
}

define('koma-slider', KomaSlider);
