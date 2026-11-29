import { define, formAttributes, KomaFormElement } from '../core/element.js';
import { animateMotion, cancelMotion, motionEnabled, richMotion } from '../core/motion.js';

export class KomaCheckbox extends KomaFormElement {
  static observedAttributes = [...formAttributes, 'checked', 'motion'];
  private currentChecked?: boolean;
  private currentValue?: string;
  protected override styles = `
    label { display: inline-flex; align-items: center; gap: 10px; min-height: var(--_height); cursor: pointer; }
    .box { position: relative; display: inline-flex; width: 24px; height: 24px; flex: 0 0 24px; }
    input { position: absolute; z-index: 1; inset: 0; margin: 0; width: 100%; height: 100%; opacity: 0; cursor: inherit; }
    .mark { position: absolute; inset: 0; border: 1.5px solid var(--_ink); border-radius: 5px 6px 4px 5px; background: var(--_paper); box-shadow: 2px 2px 0 var(--_ink); color: var(--_ink); transform-origin: 20% 85%; pointer-events: none; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
    .ink { fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; }
    .corner { fill: none; stroke: currentColor; stroke-width: 1; opacity: .22; }
    input:checked + .mark { background: var(--_accent); color: var(--_on-accent); }
    input:checked + .mark .ink { stroke-dashoffset: 0; opacity: 1; }
    label:has(input:not(:disabled)):hover .mark { box-shadow: 3px 3px 0 var(--_ink); border-color: var(--_ink); }
    input:focus-visible + .mark { outline: 2px solid var(--_ink); outline-offset: 4px; }
    label:has(input:disabled) { cursor: not-allowed; opacity: .58; }
    label:has(input:disabled) .mark { box-shadow: 1px 1px 0 var(--_muted); }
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
    return '<label part="label"><span class="box"><input part="control" type="checkbox"><span class="mark" part="mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="corner" d="M17.5 2.5 21.5 6.5h-4z"/><path class="ink short" pathLength="1" d="M5.8 12.1Q8 14 10.1 16.3"/><path class="ink long" pathLength="1" d="M10.1 16.3Q13.6 11.6 18.2 6.8"/></svg></span></span><span class="text" part="text"><slot><span class="fallback"></span></slot></span></label>';
  }

  protected override bind(): void {
    this.listen(document, 'koma:motionchange', () => cancelMotion(this.root));
    const input = this.query<HTMLInputElement>('input');
    for (const type of ['input', 'change']) this.listen(input, type, (event) => {
      event.stopPropagation();
      if (this.disabled) return;
      this.currentChecked = input.checked;
      this.sync();
      if (type === 'change') this.drawCheck();
      this.emit(type, { checked: this.checked, value: this.value });
    });
  }

  override disconnectedCallback(): void {
    cancelMotion(this.root);
    super.disconnectedCallback();
  }

  private drawCheck(): void {
    const paths = this.root.querySelectorAll<SVGPathElement>('.ink');
    if (!this.checked) {
      for (const path of paths) animateMotion(this, path, [
        { strokeDashoffset: '0', opacity: 1 },
        { strokeDashoffset: '1', opacity: 0 },
      ], { duration: 115, easing: 'ease-out' });
      return;
    }
    const full = richMotion(this);
    for (const [index, path] of Array.from(paths).entries()) animateMotion(this, path, [
      { strokeDashoffset: '1', opacity: 1 },
      { strokeDashoffset: '0', opacity: 1 },
    ], { duration: full ? (index ? 170 : 90) : 110, delay: full ? index * 55 : 0, fill: 'backwards', easing: 'cubic-bezier(.2,.65,.2,1)' });
    if (full) animateMotion(this, this.query('.mark'), [
      { transform: 'skewX(-4deg) scale(.96,1.02)', boxShadow: '1px 1px 0 var(--_ink)' },
      { transform: 'skewX(1deg) scale(1.02,.98)', offset: .65 },
      { transform: 'none', boxShadow: '2px 2px 0 var(--_ink)' },
    ], { duration: 260, easing: 'ease-out' });
  }

  protected sync(): void {
    cancelMotion(this.root);
    this.toggleAttribute('data-koma-still', !motionEnabled(this));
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
