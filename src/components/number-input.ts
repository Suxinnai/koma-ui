import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export class KomaNumberInput extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'min', 'max', 'step', 'readonly', 'motion'];

  private currentValue?: string;
  private readonly stepProbe = document.createElement('input');

  protected override styles = `
    :host { width: 240px; }
    .caption { display: block; margin-bottom: 8px; font-size: .92em; font-weight: 650; overflow-wrap: anywhere; }
    .field { display: flex; align-items: stretch; min-width: 0; min-height: var(--_height); overflow: hidden; border: 1.5px solid var(--_line); border-radius: var(--_radius); background: var(--_paper); transition: box-shadow calc(140ms / var(--koma-motion-rate, 1)), border-color calc(140ms / var(--koma-motion-rate, 1)); }
    .field:focus-within { border-color: var(--_ink); box-shadow: 0 2px 0 color-mix(in srgb, var(--_ink) 12%, transparent); }
    input { appearance: textfield; width: 100%; min-width: 0; min-height: var(--_height); padding: 9px 8px; border: 0; background: transparent; text-align: center; font-variant-numeric: tabular-nums; }
    input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { margin: 0; appearance: none; }
    input:focus { outline: none; }
    .field:has(input:focus-visible) { outline: 2px solid var(--_ink); outline-offset: 2px; border-color: var(--_ink); }
    .field:has(input:not(:disabled)):not(:focus-within):hover { border-color: var(--_muted); }
    .field:has(input[aria-invalid="true"]) { border-color: var(--_danger); background: color-mix(in srgb, var(--_danger) 3%, var(--_paper)); }
    .field:has(input[aria-invalid="true"]:focus-visible) { outline-color: var(--_danger); }
    .field:has(input:disabled) { opacity: .58; border-style: dashed; box-shadow: none; }
    :host([disabled]) .field { opacity: 1; }
    input:read-only { color: var(--_muted); }
    button { position: relative; flex: 0 0 var(--_height); width: var(--_height); min-height: var(--_height); padding: 0; border: 0; background: color-mix(in srgb, var(--_line) 22%, var(--_paper)); cursor: pointer; }
    .decrement { border-inline-end: 1px solid var(--_line); }
    .increment { border-inline-start: 1px solid var(--_line); }
    .glyph { position: absolute; top: calc(50% - 6px); left: calc(50% - 6px); width: 12px; height: 12px; pointer-events: none; }
    .glyph::before, .increment .glyph::after { content: ''; position: absolute; top: calc(50% - .75px); left: 0; width: 12px; height: 1.5px; border-radius: 1px; background: currentColor; }
    .increment .glyph::after { transform: rotate(90deg); }
    button:not(:disabled):hover { background: var(--_accent); color: var(--_on-accent); }
    button:not(:disabled):active { background: var(--_accent); color: var(--_on-accent); box-shadow: inset 0 2px 0 var(--_ink); }
    button:focus-visible { z-index: 1; outline: 2px solid var(--_ink); outline-offset: -5px; }
    button:disabled { background: transparent; color: var(--_muted); opacity: .55; cursor: not-allowed; }
    .helper, .error { margin: 7px 0 0; font-size: .85em; line-height: 1.5; overflow-wrap: anywhere; }
    .helper { color: color-mix(in srgb, var(--_ink) 65%, var(--_muted)); }
    .error { color: var(--_danger); padding-inline-start: 8px; border-inline-start: 2px solid currentColor; }
    @media (forced-colors: active) { .glyph::before, .increment .glyph::after { background: ButtonText; } }
  `;

  constructor() {
    super();
    this.stepProbe.type = 'number';
  }

  get value(): number | null {
    const control = this.mounted ? this.query<HTMLInputElement>('input') : this.stepProbe;
    if (!this.mounted) control.value = this.currentValue ?? this.getAttribute('value') ?? '';
    return Number.isFinite(control.valueAsNumber) ? control.valueAsNumber : null;
  }

  set value(value: number | null) {
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value))) {
      throw new TypeError('KomaNumberInput.value must be a finite number or null.');
    }
    this.writeValue(value === null ? '' : String(value));
  }

  override attributeChangedCallback(name?: string, oldValue?: string | null, newValue?: string | null): void {
    if (name === 'value' && oldValue !== newValue) {
      this.writeValue(this.getAttribute('value') ?? '');
      return;
    }
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  protected render(): string {
    return '<label class="caption" part="label" for="control"></label><div class="field" part="field"><button class="decrement" part="decrement" type="button" aria-label="减少数值" aria-controls="control"><span class="glyph" aria-hidden="true"></span></button><input id="control" type="number" part="control"><button class="increment" part="increment" type="button" aria-label="增加数值" aria-controls="control"><span class="glyph" aria-hidden="true"></span></button></div><p id="helper" class="helper" part="helper" hidden></p><p id="error" class="error" part="error" role="alert" hidden></p>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    const control = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) {
      this.listen(control, type, (event) => {
        event.stopPropagation();
        if (this.disabled || control.readOnly) return;
        this.currentValue = control.value;
        this.sync();
        this.emit(type, { value: this.value });
      });
    }
    this.listen(this.query('.decrement'), 'click', () => this.stepValue(-1));
    this.listen(this.query('.increment'), 'click', () => this.stepValue(1));
    this.listen(control, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (key.key !== 'Enter' || key.isComposing || this.disabled) return;
      // The shadow input has no outer form owner; honor consumer cancellation first.
      setTimeout(() => {
        const form = this.form;
        if (!key.defaultPrevented && this.isConnected && !this.disabled && form) {
          HTMLFormElement.prototype.requestSubmit.call(form);
        }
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
    const control = this.query<HTMLInputElement>('input');
    for (const name of ['min', 'max', 'step', 'value']) {
      const value = this.getAttribute(name);
      if (value === null) {
        if (control.hasAttribute(name)) control.removeAttribute(name);
        if (this.stepProbe.hasAttribute(name)) this.stepProbe.removeAttribute(name);
      } else {
        if (control.getAttribute(name) !== value) control.setAttribute(name, value);
        if (this.stepProbe.getAttribute(name) !== value) this.stepProbe.setAttribute(name, value);
      }
    }
    control.disabled = this.disabled;
    control.required = this.required;
    control.readOnly = this.hasAttribute('readonly');
    control.name = this.name;
    const value = this.currentValue ?? this.getAttribute('value') ?? '';
    // An empty value can still be a native badInput edit. Never reassign it while typing.
    if (control.value !== value) control.value = value;
    this.currentValue = control.value;
    const label = this.getAttribute('label') || this.getAttribute('aria-label') || '数值';
    this.applyAriaLabel(control, '数值');
    this.query('.caption').textContent = label;

    const decrement = this.query<HTMLButtonElement>('.decrement');
    const increment = this.query<HTMLButtonElement>('.increment');
    decrement.setAttribute('aria-label', `减少${label}`);
    increment.setAttribute('aria-label', `增加${label}`);
    const cannotStep = this.disabled || control.readOnly || control.step === 'any';
    decrement.disabled = cannotStep || !this.canStep(-1, control.value);
    increment.disabled = cannotStep || !this.canStep(1, control.value);

    const helper = this.getAttribute('helper') || '';
    const error = this.getAttribute('error') || '';
    const helperElement = this.query('#helper');
    const errorElement = this.query('#error');
    if (helperElement.textContent !== helper) helperElement.textContent = helper;
    if (errorElement.textContent !== error) errorElement.textContent = error;
    helperElement.hidden = !helper;
    errorElement.hidden = !error;
    const descriptions = [helper ? 'helper' : '', error ? 'error' : ''].filter(Boolean).join(' ');
    if (descriptions) control.setAttribute('aria-describedby', descriptions);
    else control.removeAttribute('aria-describedby');
    control.setCustomValidity(error);
    const canValidate = control.willValidate;
    control.setAttribute('aria-invalid', String(canValidate && !control.validity.valid));
    this.formValue(control.value, control.value);
    this.validate(canValidate ? control.validity : {}, canValidate ? control.validationMessage : '', control);
  }

  private canStep(direction: -1 | 1, value: string): boolean {
    this.stepProbe.value = value;
    try {
      if (direction > 0) this.stepProbe.stepUp();
      else this.stepProbe.stepDown();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'InvalidStateError') return false;
      throw error;
    }
    return this.stepProbe.value !== value;
  }

  private stepValue(direction: -1 | 1): void {
    const control = this.query<HTMLInputElement>('input');
    if (this.disabled || control.readOnly || control.step === 'any') return;
    const previous = control.value;
    try {
      if (direction > 0) control.stepUp();
      else control.stepDown();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'InvalidStateError') return;
      throw error;
    }
    if (control.value === previous) return;
    this.currentValue = control.value;
    this.sync();
    control.focus({ preventScroll: true });
    const full = richMotion(this);
    animateMotion(this, control, [
      { opacity: .5, transform: full ? `translateY(${-direction * 5}px)` : 'none' },
      { opacity: 1, transform: full ? `translateY(${direction}px)` : 'none', offset: .7 },
      { opacity: 1, transform: 'none' },
    ], { duration: full ? 210 : 110, easing: 'cubic-bezier(.2,.7,.2,1)' });
    const button = this.query(direction > 0 ? '.increment' : '.decrement');
    const glyph = button.querySelector('.glyph');
    if (glyph) animateMotion(this, glyph, full ? [
      { transform: `translateY(1px) rotate(${direction * -9}deg)` },
      { transform: `rotate(${direction * 3}deg)`, offset: .55 },
      { transform: 'none' },
    ] : [{ opacity: .5 }, { opacity: 1 }], { duration: full ? 220 : 110, easing: 'ease-out' });
    this.emit('input', { value: this.value });
    this.emit('change', { value: this.value });
  }

  private writeValue(value: string): void {
    this.currentValue = value;
    if (this.mounted) {
      this.query<HTMLInputElement>('input').value = value;
      this.sync();
    }
  }

  formResetCallback(): void {
    this.writeValue(this.getAttribute('value') ?? '');
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.writeValue(state);
  }
}

define('koma-number-input', KomaNumberInput);
